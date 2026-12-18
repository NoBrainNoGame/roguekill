import { ALL_ASPECTS, type Aspect, type Loc, type RunState } from "./types"
import { applyInsight, applyKills, applyVictory, BASE_ASPECT_LIST, nextReveal, nextTrophy, runInsight, syncPacks } from "./unlocks"
import { MAX_DEPTH } from "./depth"
import { ASPECT_LABEL } from "../gen/lexicon"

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
  seenEvents?: string[]
}

export const BASE_ASPECTS: Aspect[] = BASE_ASPECT_LIST

export interface Unlock {
  id: string
  name: Loc
  cond: Loc
  check: (run: RunState, won: boolean, meta: MetaState) => boolean
}

export const UNLOCKS: Unlock[] = [
  {
    id: "family:collision",
    name: { fr: "Passifs de Collision", en: "Collision passives" },
    cond: { fr: "Tuer un ennemi par collision.", en: "Kill an enemy with a collision." },
    check: (r) => r.stats.bumpKills >= 1,
  },
  {
    id: "family:discord",
    name: { fr: "Passifs de Discorde", en: "Discord passives" },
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
  {
    id: "feat:firstblood",
    name: { fr: "Premier sang", en: "First blood" },
    cond: { fr: "Tuer un ennemi.", en: "Kill an enemy." },
    check: (r) => r.stats.kills >= 1,
  },
  {
    id: "feat:butcher",
    name: { fr: "Boucher du vide", en: "Void butcher" },
    cond: { fr: "Tuer 50 ennemis en une run.", en: "Kill 50 enemies in one run." },
    check: (r) => r.stats.kills >= 50,
  },
  {
    id: "feat:massacre",
    name: { fr: "Hécatombe", en: "Hecatomb" },
    cond: { fr: "Tuer 100 ennemis en une run.", en: "Kill 100 enemies in one run." },
    check: (r) => r.stats.kills >= 100,
  },
  {
    id: "feat:hunter",
    name: { fr: "Chasseur d'élites", en: "Elite hunter" },
    cond: { fr: "Vaincre 3 élites en une run.", en: "Defeat 3 elites in one run." },
    check: (r) => (r.stats.elitesKilled ?? 0) >= 3,
  },
  {
    id: "feat:guardian",
    name: { fr: "Briseur de gardiens", en: "Guardian breaker" },
    cond: { fr: "Vaincre un gardien.", en: "Defeat a guardian." },
    check: (r) => r.stats.bossesKilled >= 1,
  },
  {
    id: "feat:third",
    name: { fr: "Troisième cercle", en: "Third circle" },
    cond: { fr: "Atteindre l'acte 3.", en: "Reach act 3." },
    check: (r) => r.act >= 3,
  },
  {
    id: "feat:victory",
    name: { fr: "Au-delà du voile", en: "Beyond the veil" },
    cond: { fr: "Remporter une run.", en: "Win a run." },
    check: (_r, w) => w,
  },
  {
    id: "feat:untouched",
    name: { fr: "Intouchable", en: "Untouchable" },
    cond: { fr: "Gagner 5 combats sans perdre de PV en une run.", en: "Win 5 fights without losing HP in one run." },
    check: (r) => r.stats.flawless >= 5,
  },
  {
    id: "feat:frenzy",
    name: { fr: "Frénésie", en: "Frenzy" },
    cond: { fr: "Jouer 6 cartes en un seul tour.", en: "Play 6 cards in a single turn." },
    check: (r) => r.stats.maxCardsInTurn >= 6,
  },
  {
    id: "feat:trance",
    name: { fr: "Transe", en: "Trance" },
    cond: { fr: "Jouer 9 cartes en un seul tour.", en: "Play 9 cards in a single turn." },
    check: (r) => r.stats.maxCardsInTurn >= 9,
  },
  {
    id: "feat:abyss",
    name: { fr: "Gouffre affamé", en: "Hungry chasm" },
    cond: { fr: "Précipiter 10 ennemis dans le vide en une run.", en: "Hurl 10 enemies into the void in one run." },
    check: (r) => r.stats.voidKills >= 10,
  },
  {
    id: "feat:ram",
    name: { fr: "Bélier", en: "Battering ram" },
    cond: { fr: "Tuer 8 ennemis par collision en une run.", en: "Kill 8 enemies with collisions in one run." },
    check: (r) => r.stats.bumpKills >= 8,
  },
  {
    id: "feat:puppeteer",
    name: { fr: "Marionnettiste", en: "Puppeteer" },
    cond: { fr: "Faire tuer 5 ennemis par d'autres en une run.", en: "Make enemies kill 5 others in one run." },
    check: (r) => r.stats.friendlyKills >= 5,
  },
  {
    id: "feat:hoarder",
    name: { fr: "Thésauriseur", en: "Hoarder" },
    cond: { fr: "Posséder 300 or.", en: "Hold 300 gold." },
    check: (r) => r.gold >= 300,
  },
  {
    id: "feat:collector",
    name: { fr: "Reliquaire", en: "Reliquary" },
    cond: { fr: "Posséder 10 passifs.", en: "Hold 10 passives." },
    check: (r) => r.passives.length >= 10,
  },
  {
    id: "feat:alchemist",
    name: { fr: "Alchimiste", en: "Alchemist" },
    cond: { fr: "Utiliser 8 consommables en une run.", en: "Use 8 consumables in one run." },
    check: (r) => r.stats.consumablesUsed >= 8,
  },
  {
    id: "feat:ascetic",
    name: { fr: "Ascète", en: "Ascetic" },
    cond: { fr: "Gagner une run avec 12 cartes ou moins.", en: "Win a run with 12 cards or fewer." },
    check: (r, w) => w && r.deck.length <= 12,
  },
  {
    id: "feat:edge",
    name: { fr: "Sur le fil", en: "On the edge" },
    cond: { fr: "Gagner une run avec 5 PV ou moins.", en: "Win a run with 5 HP or less." },
    check: (r, w) => w && r.hp <= 5,
  },
  {
    id: "feat:sober",
    name: { fr: "Sobriété", en: "Sobriety" },
    cond: { fr: "Gagner une run sans utiliser de consommable.", en: "Win a run without using a consumable." },
    check: (r, w) => w && r.stats.consumablesUsed === 0,
  },
  {
    id: "feat:pure",
    name: { fr: "Sang pur", en: "Pure blood" },
    cond: { fr: "Gagner une run avec une seule lignée.", en: "Win a run with a single lineage." },
    check: (r, w) => w && r.aspects.length === 1,
  },
  {
    id: "feat:deep",
    name: { fr: "Abysse", en: "Abyss" },
    cond: { fr: "Gagner une run en profondeur 3 ou plus.", en: "Win a run at depth 3 or more." },
    check: (r, w) => w && (r.depth ?? 0) >= 3,
  },
  {
    id: "feat:veteran",
    name: { fr: "Vétéran", en: "Veteran" },
    cond: { fr: "Terminer 25 runs.", en: "Finish 25 runs." },
    check: (_r, _w, m) => m.runs >= 25,
  },
  {
    id: "feat:exterminator",
    name: { fr: "Exterminateur", en: "Exterminator" },
    cond: { fr: "Tuer 1000 ennemis au total.", en: "Kill 1000 enemies in total." },
    check: (_r, _w, m) => m.kills >= 1000,
  },
  ...ALL_ASPECTS.map(
    (a): Unlock => ({
      id: `feat:act3:${a}`,
      name: { fr: `Maître ${ASPECT_LABEL[a].fr}`, en: `${ASPECT_LABEL[a].en} master` },
      cond: { fr: `Finir l'acte III avec la lignée ${ASPECT_LABEL[a].fr}. La refaire ouvre l'acte IV.`, en: `Finish act III with the ${ASPECT_LABEL[a].en} lineage. Doing it again opens act IV.` },
      check: (r) => !!r.act3Done && r.aspects.includes(a),
    }),
  ),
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

export function checkUnlocks(meta: MetaState, run: RunState, won = false): string[] {
  const fresh: string[] = []
  for (const u of UNLOCKS) {
    if (meta.unlocked.includes(u.id)) continue
    if (u.check(run, won, meta)) {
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
  meta.seenEvents = [...new Set([...(meta.seenEvents ?? []), ...(run.knownEvents ?? [])])]
  for (const k of run.unlocked) if (k.startsWith("react:") && !meta.unlocked.includes(k)) meta.unlocked.push(k)
  meta.history.unshift({ seed: run.seed, act: run.act, won, hero: run.heroName, date: Date.now() })
  meta.history = meta.history.slice(0, 20)
  const fresh = [...checkUnlocks(meta, run, won), ...applyKills(meta).map((a) => `aspect:${a}`)]
  if (won) {
    meta.pantheon ??= []
    meta.pantheon.unshift({ name: run.heroName, sprite: run.heroSprite, aspects: [...run.aspects], depth: run.depth ?? 0, date: Date.now(), seed: run.seed, maxHp: run.maxHp, deck: JSON.parse(JSON.stringify(run.deck)), passives: JSON.parse(JSON.stringify(run.passives)) })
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
  if (meta.runs > 0) for (const a of ["gravitics", "plasma", "refraction", "fission", "robotics"]) if (!meta.unlocked.includes(`aspect:${a}`)) meta.unlocked.push(`aspect:${a}`)
  applyKills(meta)
  if (v < 2) {
    meta.insight = 0
    if (meta.runs > 0) applyInsight(meta, meta.runs * 6 + meta.wins * 10)
  }
  meta.version = 4
}
