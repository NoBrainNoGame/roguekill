import type { Aspect, Loc, RunState } from "./types"
import { applyInsight, runInsight } from "./unlocks"

export interface MetaState {
  version: number
  unlocked: string[]
  runs: number
  wins: number
  bestAct: number
  kills: number
  history: { seed: number; act: number; won: boolean; hero: Loc; date: number }[]
  insight?: number
}

export const BASE_ASPECTS: Aspect[] = ["void", "ember", "crystal", "rift", "entropy", "forge"]

export interface Unlock {
  id: string
  name: Loc
  cond: Loc
  check: (run: RunState) => boolean
}

export const UNLOCKS: Unlock[] = [
  {
    id: "aspect:echo",
    name: { fr: "Aspect Écho", en: "Echo aspect" },
    cond: { fr: "Jouer 5 cartes en un seul tour.", en: "Play 5 cards in a single turn." },
    check: (r) => r.stats.maxCardsInTurn >= 5,
  },
  {
    id: "aspect:eye",
    name: { fr: "Aspect Œil", en: "Eye aspect" },
    cond: { fr: "Gagner un combat sans perdre de PV.", en: "Win a combat without losing HP." },
    check: (r) => r.stats.flawless >= 1,
  },
  {
    id: "aspect:hunger",
    name: { fr: "Aspect Faim", en: "Hunger aspect" },
    cond: { fr: "Atteindre l'acte 2.", en: "Reach act 2." },
    check: (r) => r.act >= 2,
  },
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
    name: { fr: "Portes Faille", en: "Rift doors" },
    cond: { fr: "Précipiter 3 ennemis dans le vide en une run.", en: "Hurl 3 enemies into the void in one run." },
    check: (r) => r.stats.voidKills >= 3,
  },
  {
    id: "event:more",
    name: { fr: "Nouveaux événements", en: "New events" },
    cond: { fr: "Utiliser 3 consommables en une run.", en: "Use 3 consumables in one run." },
    check: (r) => r.stats.consumablesUsed >= 3,
  },
  {
    id: "hero:triple",
    name: { fr: "Héros à trois aspects", en: "Three-aspect heroes" },
    cond: { fr: "Vaincre un boss.", en: "Defeat a boss." },
    check: (r) => r.stats.bossesKilled >= 1,
  },
]

export function newMeta(): MetaState {
  return { version: 2, unlocked: [], runs: 0, wins: 0, bestAct: 0, kills: 0, history: [], insight: 0 }
}

export function unlockedAspects(unlocked: string[]): Aspect[] {
  const out = [...BASE_ASPECTS]
  for (const u of unlocked) if (u.startsWith("aspect:")) out.push(u.slice(7) as Aspect)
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
  if (won) meta.wins += 1
  meta.bestAct = Math.max(meta.bestAct, run.act)
  meta.kills += run.stats.kills
  meta.history.unshift({ seed: run.seed, act: run.act, won, hero: run.heroName, date: Date.now() })
  meta.history = meta.history.slice(0, 20)
  const fresh = checkUnlocks(meta, run)
  const gained = runInsight(run, won)
  run.insight = gained
  const packs = applyInsight(meta, gained.total)
  return [...fresh, ...packs.map((p) => p.id)]
}

export function migrateMeta(meta: MetaState): void {
  if ((meta.version ?? 1) < 2) {
    meta.version = 2
    meta.insight = 0
    if (meta.runs > 0) applyInsight(meta, meta.runs * 6 + meta.wins * 10)
  }
}
