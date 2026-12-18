import { foldEnergy } from "../gen/cards"
import { type MetaState, migrateMeta, newMeta, newMetaSeed } from "../game/meta"
import { renameIds } from "./migrate"
import type { Lang, RunState } from "../game/types"

export interface Settings {
  lang: Lang | null
  sound: boolean
  haptics: boolean
  extraTop: number
  showStats: boolean
  hue?: number | null
  scales?: (string | null)[]
}

const K_RUN = "roguekill.run.v1"
const K_META = "roguekill.meta.v1"
const K_SET = "roguekill.settings.v1"

function read<T>(k: string): T | null {
  try {
    const s = localStorage.getItem(k)
    return s ? (JSON.parse(s) as T) : null
  } catch {
    return null
  }
}

const lastWritten = new Map<string, string | null>()

function write(k: string, v: unknown): void {
  try {
    const s = v === null ? null : JSON.stringify(v)
    if (lastWritten.get(k) === s) return
    lastWritten.set(k, s)
    if (s === null) localStorage.removeItem(k)
    else localStorage.setItem(k, s)
  } catch {
    /* storage unavailable */
  }
}

let dbp: Promise<IDBDatabase | null> | null = null
function idb(): Promise<IDBDatabase | null> {
  dbp ??= new Promise((res) => {
    try {
      const q = indexedDB.open("roguekill", 1)
      q.onupgradeneeded = () => q.result.createObjectStore("kv")
      q.onsuccess = () => res(q.result)
      q.onerror = () => res(null)
      q.onblocked = () => res(null)
    } catch {
      res(null)
    }
  })
  return dbp
}

function idbGet(k: string): Promise<string | null | undefined> {
  return idb().then((d) => new Promise((res) => {
    if (!d) return res(undefined)
    try {
      const q = d.transaction("kv", "readonly").objectStore("kv").get(k)
      q.onsuccess = () => res(typeof q.result === "string" ? q.result : null)
      q.onerror = () => res(undefined)
    } catch {
      res(undefined)
    }
  }))
}

function idbPut(k: string, s: string | null): Promise<boolean> {
  return idb().then((d) => new Promise((res) => {
    if (!d) return res(false)
    try {
      const tx = d.transaction("kv", "readwrite")
      const st = tx.objectStore("kv")
      if (s === null) st.delete(k)
      else st.put(s, k)
      tx.oncomplete = () => res(true)
      tx.onerror = tx.onabort = () => res(false)
    } catch {
      res(false)
    }
  }))
}

let runPending: string | null | undefined
let runBusy = false
let runLast: string | null | undefined
function flushRun(): void {
  if (runBusy || runPending === undefined) return
  const s = runPending
  runPending = undefined
  runBusy = true
  void idbPut(K_RUN, s).then((ok) => {
    runBusy = false
    if (ok) {
      if (lastWritten.get(K_RUN) !== null) write(K_RUN, null)
    } else {
      lastWritten.delete(K_RUN)
      try {
        if (s === null) localStorage.removeItem(K_RUN)
        else localStorage.setItem(K_RUN, s)
      } catch {
        /* storage unavailable */
      }
    }
    flushRun()
  })
}

const fixAspect = (a: string) => (a === "rift" ? "void" : a)
function fixAspects<T extends { aspect?: string; aspects?: string[] }>(o: T): T {
  if (o.aspect) o.aspect = fixAspect(o.aspect)
  if (o.aspects) o.aspects = [...new Set(o.aspects.map(fixAspect))]
  return o
}
function fixBreach(c: { effects?: { k: string; n?: number }[] }): void {
  const fx = c.effects
  const i = fx?.findIndex((e) => e.k === "breach" && e.n !== undefined) ?? -1
  if (!fx || i < 0) return
  const n = fx[i].n!
  fx[i] = { k: "breach" }
  if (!fx.some((e) => e.k === "dmg")) fx.splice(i, 0, { k: "dmg", n })
}

function fixFortune(c: { effects?: { k: string; n?: number }[] }): void {
  const fx = c.effects as Record<string, unknown>[] | undefined
  fx?.forEach((e, i) => {
    if (e.k === "fortune") fx[i] = { k: "flip", heads: { k: "block", n: e.n ?? 6 }, tails: { k: "draw", n: 2 } }
  })
}

function fixCoin(c: { effects?: { k: string; n?: number }[] }): void {
  const fx = c.effects
  const i = fx?.findIndex((e) => e.k === "coin" && e.n !== undefined) ?? -1
  if (!fx || i < 0) return
  const n = fx[i].n!
  fx[i] = { k: "coin" }
  if (!fx.some((e) => e.k === "dmg")) fx.splice(i, 0, { k: "dmg", n })
}

function legacyHolder(h: { aspects: string[]; deck: object[]; relics?: object[]; passives?: object[] }): void {
  h.aspects = [...new Set(h.aspects.map(fixAspect))]
  for (const c of h.deck) {
    fixAspects(c as { aspect?: string })
    fixBreach(c as { effects?: { k: string; n?: number }[] })
    fixCoin(c as { effects?: { k: string; n?: number }[] })
    fixFortune(c as { effects?: { k: string; n?: number }[] })
    fixSpill(c as { effects?: { k: string; n?: number }[] })
    const cc = c as { cost?: number; effects?: { k: string; n?: number }[] }
    if (typeof cc.cost === "number" && cc.effects) foldEnergy(cc as { cost: number; effects: { k: string; n?: number }[] })
  }
  for (const r of h.passives ?? h.relics ?? []) {
    fixAspects(r as { aspect?: string })
    const x = r as { trigger?: string; every?: number; effect?: { k: string; n?: number; auto?: string } }
    if (x.effect?.k === "summonAuto") {
      x.trigger = "summoned"
      x.every = undefined
      x.effect = { k: "block", n: 3 }
    }
    if (x.effect?.k === "gold" && (x.effect.n ?? 0) > 4) x.effect.n = 4
    if (x.effect?.k === "moves" && (x.effect.n ?? 0) > 1) x.effect.n = 1
  }
}

function fixSpill(c: { effects?: { k: string; n?: number; hits?: number }[]; target?: { kind?: string }; tpl?: string }): void {
  const fx = c.effects ?? []
  const i = fx.findIndex((e) => e.k === "spill" && e.n === undefined)
  if (i < 0) return
  const k = c.target?.kind === "cell" ? "coolshell" : "spill"
  if (k === "coolshell" && c.tpl === "spill") c.tpl = "coolshell"
  const d = fx[i + 1]
  if (d?.k === "dmg" && !d.hits) {
    fx[i] = { k, n: d.n ?? 0 }
    fx.splice(i + 1, 1)
  } else fx[i] = { k, n: 0 }
}

function fixTplSpecs(fx: Record<string, unknown>[]): void {
  const sp = fx.findIndex((x) => (x.fixed as { k?: string } | undefined)?.k === "spill")
  if (sp >= 0 && fx[sp + 1]?.s === "dmg") fx.splice(sp, 2, { s: "coolshell", w: 1 })
  for (let i = fx.length - 1; i >= 0; i--) {
    const sp = fx[i]
    const fixed = sp.fixed as { k?: string; n?: number } | undefined
    if (sp.s === "fortune" || fixed?.k === "fortune") fx[i] = { fixed: { k: "flip", heads: { k: "block", n: 6 }, tails: { k: "draw", n: 2 } } }
    else if (sp.s === "coin") {
      fx[i] = { fixed: { k: "coin" } }
      if (!fx.some((x) => x.s === "dmg")) fx.splice(i, 0, { s: "dmg", w: 0.8 })
    }
  }
}

function legacyDeep(o: unknown, seen = new Set<object>()): void {
  if (!o || typeof o !== "object" || seen.has(o)) return
  seen.add(o)
  if (Array.isArray(o)) {
    for (const x of o) legacyDeep(x, seen)
    return
  }
  const rec = o as Record<string, unknown>
  if (Array.isArray(rec.effects)) {
    const c = rec as { effects?: { k: string; n?: number }[] }
    fixBreach(c)
    fixCoin(c)
    fixFortune(c)
    fixSpill(c)
  }
  if (Array.isArray(rec.fx) && rec.fx.every((x) => x && typeof x === "object" && ("s" in x || "fixed" in x))) {
    fixTplSpecs(rec.fx as Record<string, unknown>[])
    if (rec.id === "fortune") rec.id = "flip"
    if (rec.id === "spill" && (rec.fx as { s?: string }[]).some((x) => x.s === "coolshell")) rec.id = "coolshell"
  }
  for (const v of Object.values(rec)) legacyDeep(v, seen)
}

export function migrateHolder(h: { aspects: string[]; deck: object[]; passives?: object[] }): void {
  legacyHolder(h)
  renameIds(h)
}

export function migrateDeep(o: unknown): void {
  legacyDeep(o)
  renameIds(o)
}

export async function loadRun(): Promise<RunState | null> {
  let r = read<RunState>(K_RUN)
  if (!r) {
    const s = await idbGet(K_RUN)
    try {
      if (typeof s === "string") r = JSON.parse(s) as RunState
    } catch {
      r = null
    }
  }
  if (r) {
    legacyHolder(r as unknown as Parameters<typeof legacyHolder>[0])
    migrateDeep(r)
  }
  return r
}
export function saveRun(r: RunState | null): void {
  let s: string | null
  try {
    s = r === null ? null : JSON.stringify(r)
  } catch {
    return
  }
  if (s === runLast) return
  runLast = s
  runPending = s
  flushRun()
}
export const loadMeta = (): MetaState => {
  const raw = read<MetaState>(K_META)
  const m = { ...newMeta(), ...(raw ?? {}) }
  if (!m.seed) m.seed = newMetaSeed()
  m.unlocked = m.unlocked.map((u) => (u === "hero:fourth" ? "hero:triple" : u === "fx:fortune" ? "fx:flip" : u)).filter((u) => u !== "aspect:rift")
  for (const p of m.pantheon ?? []) legacyHolder(p as unknown as Parameters<typeof legacyHolder>[0])
  migrateDeep(m)
  migrateMeta(m)
  if (raw && !raw.seed) write(K_META, m)
  return m
}
export const saveMeta = (m: MetaState) => write(K_META, m)
export const loadSettings = (): Settings => ({ lang: null, sound: true, haptics: true, extraTop: 0, showStats: true, ...(read<Settings>(K_SET) ?? {}) })
export const saveSettings = (s: Settings) => write(K_SET, s)
