type Rec = Record<string, unknown>
type Map = Record<string, string>

export const OLD_ASPECTS: Map = {
  void: "gravitics", ember: "plasma", crystal: "refraction", entropy: "fission", echo: "chrono", eye: "psionics", hunger: "predation",
  forge: "robotics", tide: "hydraulics", sap: "biotech", blood: "hemotech", thunder: "ionics", rust: "fission", nanites: "fission", shadow: "stealth",
  choir: "frequency", moon: "terraforming", reactor: "terraforming", chance: "quantum", aim: "ballistics", rune: "photonics", matrix: "photonics", quake: "tectonics", frost: "cryogenics",
}

export const OLD_EFFECTS: Map = {
  stoke: "overheat", charm: "hijack", feast: "absorb", ember: "plasma", reveal: "decrypt", decay: "irradiate", inferno: "meltdown",
  undertow: "siphon", sow: "spore", nurture: "catalyze", harvest: "hatch", root: "snare", frenzy: "redline", vanish: "cloak",
  chord: "phaseshield", silver: "geostrike", moontide: "push", icelance: "cryolance", eclipse: "pulsar", moonward: "block",
  coin: "bifurcate", flip: "superpose", wheel: "fluctuate", loaded: "observe", runefire: "photon", runewater: "photon",
  runeearth: "prism", runeair: "photon", vectorfire: "photon", vectorcoolant: "photon", vectorearth: "prism", vectorair: "photon", wrath: "escalate", mend: "nanoheal", mark: "lockon", bulwark: "persist",
  waltz: "centrifuge", dice: "impulse", rewind: "recall", syncopate: "dephase",
  salvo: "geostrike", pulsewave: "push", coldshield: "block", blackout: "pulsar",
  flood: "spill", drown: "immerse", vectorwater: "photon", "summon:spring": "summon:leak",
}

const UNLOCK_FX: Map = { vectorair: "prism", runeair: "prism" }
const TPL: Map = { ...OLD_EFFECTS, shadowstep: "phasestep", quake: "seism", frost: "cryoray" }
const TERRAIN: Map = { ember: "plasma", seed: "spore", water: "coolant" }
const AUTO: Map = { spring: "leak" }
const DROPPED = new Set(["eclipse", "blackout"])
const TRAIT: Map = { veiled: "jammed" }
const TRIGGER: Map = { ghostPlayed: "temporalPlayed", charmed: "hijacked", passive: "always" }
const PASSIVE_FX: Map = { feast: "absorb" }
const STATUS: Map = { mark: "lockon" }
const NS: Record<string, Map> = { fx: OLD_EFFECTS, aspect: OLD_ASPECTS, terrain: TERRAIN, trait: TRAIT, passive: TRIGGER, relic: TRIGGER, card: TPL }

const ren = (m: Map, v: unknown) => (typeof v === "string" && m[v] ? m[v] : v)

export function renameTpl(id: unknown): unknown {
  if (typeof id !== "string") return id
  if (TPL[id]) return TPL[id]
  const i = id.indexOf("-")
  return i > 0 && OLD_ASPECTS[id.slice(0, i)] ? OLD_ASPECTS[id.slice(0, i)] + id.slice(i) : id
}
const renList = (m: Map, a: unknown[]) => [...new Set(a.map((x) => ren(m, x)))]
const renKeys = (m: Map, o: Rec) => {
  const out: Rec = {}
  for (const [k, v] of Object.entries(o)) {
    const nk = m[k] ?? k
    out[nk] = typeof v === "number" && typeof out[nk] === "number" ? (out[nk] as number) + v : v
  }
  return out
}
const MERGED = new Set(["nanites"])
const SYN_KEYS = ["synTurn", "synAcc", "synFired"]
const FEAT_PREFIX = /^feat:(win|act3|act4|ulti):/

function move(o: Rec, from: string, to: string): void {
  if (!(from in o)) return
  if (!(to in o)) o[to] = o[from]
  delete o[from]
}

export function renameUnlock(u: string): string {
  const i = u.indexOf(":")
  const m = i > 0 ? NS[u.slice(0, i)] : undefined
  if (FEAT_PREFIX.test(u)) {
    const j = u.lastIndexOf(":")
    return u.slice(j + 1) === "nanites" ? `${u.slice(0, j)}:fission` : u
  }
  if (!m) return u
  const ns = u.slice(0, i) === "relic" ? "passive" : u.slice(0, i)
  const rest = u.slice(i + 1)
  if (ns === "fx" && UNLOCK_FX[rest]) return `fx:${UNLOCK_FX[rest]}`
  return `${ns}:${m[rest] ?? rest}`
}

const dropped = (e: unknown) => !!e && typeof e === "object" && DROPPED.has((e as Rec).k as string)

const VECTOR_FX = new Set(["vectorfire", "vectorcoolant", "vectorair", "runefire", "runewater", "runeair", "vectorwater"])
const PRISM_FX = new Set(["vectorearth", "runeearth"])

function renEffect(e: unknown): void {
  if (!e || typeof e !== "object") return
  const r = e as Rec
  r.k = ren(OLD_EFFECTS, r.k)
  if (r.k === "prism") delete r.n
  if (r.k === "summon") r.auto = ren(AUTO, r.auto)
  if (r.k === "superpose") {
    move(r, "heads", "up")
    move(r, "tails", "down")
  }
}

function renCombat(r: Rec): void {
  delete r.moonOff
  delete r.reactorOff
  move(r, "veil", "cloak")
  move(r, "loaded", "observed")
  delete r.runes
  delete r.vectors
  move(r, "wrath", "escalation")
  move(r, "feast", "absorb")
  move(r, "accords", "synergies")
  if (Array.isArray(r.perks)) r.perks = renList(OLD_ASPECTS, r.perks)
  r.tyrant = ren(OLD_ASPECTS, r.tyrant)
  for (const k of ["aspectCounts", "turnAspects"]) if (r[k] && typeof r[k] === "object") r[k] = renKeys(OLD_ASPECTS, r[k] as Rec)
  for (const k of SYN_KEYS) if (r[k] && typeof r[k] === "object") r[k] = Object.fromEntries(Object.entries(r[k] as Rec).filter(([id]) => !id.split("+").some((a) => MERGED.has(a))))
  if (Array.isArray(r.synergies)) r.synergies = r.synergies.filter((s) => typeof s !== "string" || !s.split("+").some((a) => MERGED.has(a))).map((s) => (typeof s === "string" ? s.split("+").map((a) => OLD_ASPECTS[a] ?? a).join("+") : s))
  if (r.ulti && typeof r.ulti === "object" && !Array.isArray(r.ulti)) r.ulti = renKeys(OLD_ASPECTS, r.ulti as Rec)
  if (typeof r.snapshot === "string") {
    try {
      const snap = JSON.parse(r.snapshot)
      renameIds(snap)
      r.snapshot = JSON.stringify(snap)
    } catch {
      r.snapshot = null
    }
  }
}

export function renameIds(o: unknown, seen = new Set<object>()): void {
  if (!o || typeof o !== "object" || seen.has(o)) return
  seen.add(o)
  if (Array.isArray(o)) {
    for (const x of o) renameIds(x, seen)
    return
  }
  const r = o as Rec
  move(r, "relics", "passives")
  move(r, "relicTaken", "passiveTaken")
  move(r, "relicsAll", "passivesAll")
  move(r, "relicCounters", "passiveCounters")
  if (r.relic && typeof r.relic === "object") move(r, "relic", "passive")
  if (r.kind === "relic" && "price" in r) r.kind = "passive"
  if (Array.isArray(r.effects)) {
    move(r, "ghost", "temporal")
    if (r.effects.some(dropped)) {
      r.effects = r.effects.filter((e) => !dropped(e))
      if (!(r.effects as unknown[]).length) r.effects = [{ k: "block", n: 4 }]
    }
    const kinds = (r.effects as Rec[]).map((e) => (e && typeof e === "object" ? e.k : undefined))
    if (r.target && typeof r.target === "object") {
      if (kinds.some((k) => PRISM_FX.has(k as string))) r.target = { kind: "cell", range: 4, needsEmpty: true }
      else if (kinds.some((k) => VECTOR_FX.has(k as string))) r.target = { kind: "photon" }
    }
    ;(r.effects as unknown[]).forEach(renEffect)
    r.tpl = renameTpl(r.tpl)
    const fx = r.effects as Rec[]
    const dz = fx.findIndex((e) => e && e.k === "dissolve" && typeof e.n !== "number")
    if (dz >= 0) {
      const mi = fx.findIndex((e) => e && e.k === "dmg" && typeof e.n === "number")
      fx[dz].n = mi >= 0 ? fx[mi].n : 4
      if (mi >= 0) fx.splice(mi, 1)
    }
    const di = fx.findIndex((e) => e && e.k === "dephase")
    if (di >= 0 && r.target && typeof r.target === "object") {
      const t = r.target as Rec
      if (t.kind !== "blink" || t.range !== 0) r.target = { kind: "blink", range: 0 }
      if (di > 0) fx.unshift(...fx.splice(di, 1))
      if ("kind" in r && typeof r.kind === "string") r.kind = "move"
    }
  }
  if ("hp" in r && "pos" in r) {
    move(r, "root", "snare")
    move(r, "mark", "lockon")
    move(r, "charm", "hijack")
    move(r, "revealed", "decrypted")
    if (typeof r.auto === "string") r.auto = ren(AUTO, r.auto)
  }
  if ("cells" in r && "hero" in r) renCombat(r)
  if ("q" in r && "r" in r && typeof r.t === "string") r.t = ren(TERRAIN, r.t)
  r.aspect = ren(OLD_ASPECTS, r.aspect)
  for (const k of ["aspects", "archetypes"]) if (Array.isArray(r[k])) r[k] = renList(OLD_ASPECTS, r[k] as unknown[])
  if (Array.isArray(r.traits)) r.traits = renList(TRAIT, r.traits)
  if (typeof r.trigger === "string" && r.effect && typeof r.effect === "object") {
    r.trigger = ren(TRIGGER, r.trigger)
    r.family = ren(OLD_ASPECTS, r.family)
    const fx = r.effect as Rec
    fx.k = ren(PASSIVE_FX, fx.k)
    fx.status = ren(STATUS, fx.status)
    if (fx.status === undefined) delete fx.status
  }
  if (Array.isArray(r.fx) && typeof r.id === "string") {
    r.id = renameTpl(r.id)
    r.fx = (r.fx as Rec[]).filter((sp) => !sp || typeof sp !== "object" || !dropped(sp.fixed))
    for (const sp of r.fx as Rec[]) {
      if (!sp || typeof sp !== "object") continue
      sp.s = ren(OLD_EFFECTS, sp.s)
      if (typeof sp.auto === "string") sp.auto = ren(AUTO, sp.auto)
      if (sp.s === undefined) delete sp.s
      renEffect(sp.fixed)
    }
  }
  if (Array.isArray(r.choices)) for (const c of r.choices as Rec[]) if (c && c.id === "relic") c.id = "passive"
  if (Array.isArray(r.pickedAspects)) {
    const seenA = new Set<unknown>()
    r.pickedAspects = r.pickedAspects.map((a) => {
      const v = ren(OLD_ASPECTS, a)
      if (!v || seenA.has(v)) return ""
      seenA.add(v)
      return v
    })
  }
  if (r.ultis && typeof r.ultis === "object" && !Array.isArray(r.ultis)) r.ultis = renKeys(OLD_ASPECTS, r.ultis as Rec)
  for (const k of ["unlocked", "newUnlocks"]) if (Array.isArray(r[k])) r[k] = [...new Set((r[k] as unknown[]).map((u) => (typeof u === "string" ? renameUnlock(u) : u)))]
  for (const k of ["nextReveal", "nextTrophy"]) if (typeof r[k] === "string") r[k] = renameUnlock(r[k] as string)
  for (const k of ["aspect", "tyrant", "family"]) if (r[k] === undefined) delete r[k]
  for (const v of Object.values(r)) renameIds(v, seen)
}
