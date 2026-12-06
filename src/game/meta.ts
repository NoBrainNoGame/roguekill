import { ALL_ASPECTS, type Aspect, type Loc, type RunState } from "./types"
import { applyInsight, applyKills, applyVictory, BASE_ASPECT_LIST, nextReveal, nextTrophy, runInsight, syncPacks } from "./unlocks"
import { MAX_DEPTH } from "./depth"

export interface MetaState {
  version: number
  unlocked: string[]
  runs: number
  wins: number
  bestAct: number
  kills: number
  history: { seed: number; act: number; won: boolean; hero: Loc; date: number }[]
  insight?: number
  maxDepth?: number
  pantheon?: import("./types").PantheonEntry[]
  depth?: number
  victories?: number
  bossWins?: Record<string, number>
  seed?: number
  lineages?: number
  nextReveal?: string
  nextTrophy?: string
}

export const BASE_ASPECTS: Aspect[] = BASE_ASPECT_LIST

export interface Unlock {
  id: string
  name: Loc
  cond: Loc
  check: (run: RunState) => boolean
}

export const UNLOCKS: Unlock[] = [
  {
    id: "family:collision",
    name: { fr: "Reliques de Collision", en: "Collision relics" },
    cond: { fr: "Tuer un ennemi par collision.", en: "Kill an enemy with a collision." },
    check: (r) => r.stats.bumpKills >= 1,
  },
  {
    id: "family:discord",
    name: { fr: "Reliques de Discorde", en: "Discord relics" },
    cond: { fr: "Faire tuer un ennemi par un autre.", en: "Make an enemy kill another." },
    check: (r) => r.stats.friendlyKills >= 1,
  },
  {
    id: "door:rift",
    name: { fr: "Trous de ver", en: "Wormholes" },
    cond: { fr: "Précipiter 3 ennemis dans le vide en une run.", en: "Hurl 3 enemies into the void in one run." },
    check: (r) => r.stats.voidKills >= 3,
  },
  {
    id: "event:more",
    name: { fr: "Nouveaux événements", en: "New events" },
    cond: { fr: "Utiliser 3 consommables en une run.", en: "Use 3 consumables in one run." },
    check: (r) => r.stats.consumablesUsed >= 3,
  },
]

export const LINEAGE_WINS = [0, 1, 3]

export function maxLineages(meta: Pick<MetaState, "wins">): number {
  return LINEAGE_WINS.filter((w) => (meta.wins ?? 0) >= w).length
}

export function chosenLineages(meta: Pick<MetaState, "wins" | "lineages">): number {
  const max = maxLineages(meta)
  return Math.max(1, Math.min(max, meta.lineages ?? max))
}

export function newMeta(): MetaState {
  return { version: 4, unlocked: [], runs: 0, wins: 0, bestAct: 0, kills: 0, history: [], insight: 0, seed: newMetaSeed() }
}

export function newMetaSeed(): number {
  return (Math.floor(Math.random() * 0xffffffff) >>> 0) || 1
}

export function unlockedAspects(unlocked: string[]): Aspect[] {
  const out = [...BASE_ASPECTS]
  for (const u of unlocked) if (u.startsWith("aspect:") && (ALL_ASPECTS as readonly string[]).includes(u.slice(7))) out.push(u.slice(7) as Aspect)
  return out
}

export function unlockedFamilies(unlocked: string[]): string[] {
  return unlocked.filter((u) => u.startsWith("family:")).map((u) => u.slice(7))
}

export function checkUnlocks(meta: MetaState, run: RunState): string[] {
  const fresh: string[] = []
  for (const u of UNLOCKS) {
    if (meta.unlocked.includes(u.id)) continue
    if (u.check(run)) {
      meta.unlocked.push(u.id)
      fresh.push(u.id)
    }
  }
  return fresh
}

export function recordRun(meta: MetaState, run: RunState, won: boolean): string[] {
  meta.runs += 1
  const lineagesBefore = maxLineages(meta)
  if (won) meta.wins += 1
  meta.bestAct = Math.max(meta.bestAct, run.act)
  meta.kills += run.stats.kills
  for (const k of run.unlocked) if (k.startsWith("react:") && !meta.unlocked.includes(k)) meta.unlocked.push(k)
  meta.history.unshift({ seed: run.seed, act: run.act, won, hero: run.heroName, date: Date.now() })
  meta.history = meta.history.slice(0, 20)
  const fresh = [...checkUnlocks(meta, run), ...applyKills(meta).map((a) => `aspect:${a}`)]
  if (won) {
    meta.pantheon ??= []
    meta.pantheon.unshift({ name: run.heroName, sprite: run.heroSprite, aspects: [...run.aspects], depth: run.depth ?? 0, date: Date.now(), seed: run.seed, maxHp: run.maxHp, deck: JSON.parse(JSON.stringify(run.deck)), relics: JSON.parse(JSON.stringify(run.relics)) })
    meta.pantheon = meta.pantheon.slice(0, 30)
    fresh.push("pantheon")
    const lin = maxLineages(meta)
    if (lin > lineagesBefore) {
      fresh.push(`lineages:${lin}`)
      if ((meta.lineages ?? lineagesBefore) >= lineagesBefore) meta.lineages = lin
    }
    const vp = applyVictory(meta)
    if (vp) fresh.push(vp)
    const d = run.depth ?? 0
    if (d + 1 > (meta.maxDepth ?? 0) && d < MAX_DEPTH) {
      meta.maxDepth = d + 1
      fresh.push(`depth:${d + 1}`)
    }
  }
  const gained = runInsight(run, won, meta.bossWins)
  meta.bossWins ??= {}
  for (const m of run.stats.bossMechs ?? []) meta.bossWins[m] = (meta.bossWins[m] ?? 0) + 1
  run.insight = gained
  return [...fresh, ...applyInsight(meta, gained.total)]
}

export function migrateMeta(meta: MetaState): void {
  syncPacks(meta)
  nextReveal(meta)
  nextTrophy(meta)
  const v = meta.version ?? 1
  if (v >= 4) return
  if (meta.runs > 0) for (const a of ["void", "ember", "crystal", "entropy", "forge"]) if (!meta.unlocked.includes(`aspect:${a}`)) meta.unlocked.push(`aspect:${a}`)
  applyKills(meta)
  if (v < 2) {
    meta.insight = 0
    if (meta.runs > 0) applyInsight(meta, meta.runs * 6 + meta.wins * 10)
  }
  meta.version = 4
}
