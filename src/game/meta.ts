import { ALL_ASPECTS, BOSS_MECHS, type Aspect, type Loc, type RunState } from "./types"
import { BOSS_MECH } from "./text"
import { applyInsight, applyKills, applyVictory, BASE_ASPECT_LIST, nextReveal, nextTrophy, REVEALS, runInsight, syncPacks, TROPHIES } from "./unlocks"
import { MAX_DEPTH } from "./depth"
import { addCounts, EXTRA_FEATS } from "./feats"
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
  pickedAspects?: string[]
  nextReveal?: string
  nextTrophy?: string
  seenEvents?: string[]
  ultis?: Record<string, number>
  fx?: Record<string, number>
  events?: Record<string, number>
  god?: boolean
  godAdded?: string[]
  godPrev?: { wins: number; maxDepth: number; lineages?: number; base: number }
}

export const BASE_ASPECTS: Aspect[] = BASE_ASPECT_LIST

export interface Unlock {
  id: string
  name: Loc
  cond: Loc
  check: (run: RunState, won: boolean, meta: MetaState) => boolean
  group?: FeatGroup
  prog?: (meta: MetaState) => [number, number]
}

export const FEAT_GROUPS = ["feat", "challenge", "lineage", "guardian", "ulti", "effect", "event"] as const
export type FeatGroup = (typeof FEAT_GROUPS)[number]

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
  {
    id: "feat:act2",
    name: { fr: "Second souffle", en: "Second wind" },
    cond: { fr: "Atteindre l'acte 2.", en: "Reach act 2." },
    check: (r) => r.act >= 2,
  },
  {
    id: "feat:act4",
    name: { fr: "Au-delà du trône", en: "Beyond the throne" },
    cond: { fr: "Atteindre l'acte IV.", en: "Reach act IV." },
    check: (r) => r.act >= 4,
  },
  {
    id: "feat:sovereign",
    name: { fr: "Régicide", en: "Regicide" },
    cond: { fr: "Vaincre le Souverain du Vide.", en: "Defeat the Void Sovereign." },
    check: (r, w) => w && r.act >= 4,
  },
  {
    id: "feat:kills150",
    name: { fr: "Apocalypse", en: "Apocalypse" },
    cond: { fr: "Tuer 150 ennemis en une run.", en: "Kill 150 enemies in one run." },
    check: (r) => r.stats.kills >= 150,
  },
  {
    id: "feat:kills250",
    name: { fr: "Extinction", en: "Extinction" },
    cond: { fr: "Tuer 250 ennemis en une run.", en: "Kill 250 enemies in one run." },
    check: (r) => r.stats.kills >= 250,
  },
  {
    id: "feat:boss3",
    name: { fr: "Tueur de gardiens", en: "Guardian slayer" },
    cond: { fr: "Vaincre 3 gardiens en une run.", en: "Defeat 3 guardians in one run." },
    check: (r) => r.stats.bossesKilled >= 3,
  },
  {
    id: "feat:boss5",
    name: { fr: "Fossoyeur de gardiens", en: "Guardian gravedigger" },
    cond: { fr: "Vaincre 5 gardiens en une run.", en: "Defeat 5 guardians in one run." },
    check: (r) => r.stats.bossesKilled >= 5,
  },
  {
    id: "feat:elite6",
    name: { fr: "Traqueur", en: "Tracker" },
    cond: { fr: "Vaincre 6 élites en une run.", en: "Defeat 6 elites in one run." },
    check: (r) => (r.stats.elitesKilled ?? 0) >= 6,
  },
  {
    id: "feat:elite10",
    name: { fr: "Fléau des élites", en: "Bane of elites" },
    cond: { fr: "Vaincre 10 élites en une run.", en: "Defeat 10 elites in one run." },
    check: (r) => (r.stats.elitesKilled ?? 0) >= 10,
  },
  {
    id: "feat:flawless10",
    name: { fr: "Fantôme", en: "Ghost" },
    cond: { fr: "Gagner 10 combats sans perdre de PV en une run.", en: "Win 10 fights without losing HP in one run." },
    check: (r) => r.stats.flawless >= 10,
  },
  {
    id: "feat:cards12",
    name: { fr: "Tempête de cartes", en: "Card storm" },
    cond: { fr: "Jouer 12 cartes en un seul tour.", en: "Play 12 cards in a single turn." },
    check: (r) => r.stats.maxCardsInTurn >= 12,
  },
  {
    id: "feat:void20",
    name: { fr: "Horizon des événements", en: "Event horizon" },
    cond: { fr: "Précipiter 20 ennemis dans le vide en une run.", en: "Hurl 20 enemies into the void in one run." },
    check: (r) => r.stats.voidKills >= 20,
  },
  {
    id: "feat:ram15",
    name: { fr: "Boulet de canon", en: "Cannonball" },
    cond: { fr: "Tuer 15 ennemis par collision en une run.", en: "Kill 15 enemies with collisions in one run." },
    check: (r) => r.stats.bumpKills >= 15,
  },
  {
    id: "feat:puppet10",
    name: { fr: "Grand marionnettiste", en: "Grand puppeteer" },
    cond: { fr: "Faire tuer 10 ennemis par d'autres en une run.", en: "Make enemies kill 10 others in one run." },
    check: (r) => r.stats.friendlyKills >= 10,
  },
  {
    id: "feat:gold600",
    name: { fr: "Trésor de guerre", en: "War chest" },
    cond: { fr: "Posséder 600 or.", en: "Hold 600 gold." },
    check: (r) => r.gold >= 600,
  },
  {
    id: "feat:gold1000",
    name: { fr: "Dragon", en: "Dragon" },
    cond: { fr: "Posséder 1000 or.", en: "Hold 1000 gold." },
    check: (r) => r.gold >= 1000,
  },
  {
    id: "feat:passives15",
    name: { fr: "Musée", en: "Museum" },
    cond: { fr: "Posséder 15 passifs.", en: "Hold 15 passives." },
    check: (r) => r.passives.length >= 15,
  },
  {
    id: "feat:passives20",
    name: { fr: "Arche", en: "Ark" },
    cond: { fr: "Posséder 20 passifs.", en: "Hold 20 passives." },
    check: (r) => r.passives.length >= 20,
  },
  {
    id: "feat:alchemist15",
    name: { fr: "Distillateur", en: "Distiller" },
    cond: { fr: "Utiliser 15 consommables en une run.", en: "Use 15 consumables in one run." },
    check: (r) => r.stats.consumablesUsed >= 15,
  },
  {
    id: "feat:deck40",
    name: { fr: "Bibliothèque", en: "Library" },
    cond: { fr: "Avoir 40 cartes dans son deck.", en: "Have 40 cards in your deck." },
    check: (r) => r.deck.length >= 40,
  },
  {
    id: "feat:minimal",
    name: { fr: "Minimaliste", en: "Minimalist" },
    cond: { fr: "Gagner une run avec 8 cartes ou moins.", en: "Win a run with 8 cards or fewer." },
    check: (r, w) => w && r.deck.length <= 8,
  },
  {
    id: "feat:pristine",
    name: { fr: "Sans une rayure", en: "Not a scratch" },
    cond: { fr: "Gagner une run avec tous tes PV.", en: "Win a run at full HP." },
    check: (r, w) => w && r.hp >= r.maxHp,
  },
  {
    id: "feat:thread",
    name: { fr: "Un seul fil", en: "A single thread" },
    cond: { fr: "Gagner une run avec 1 PV.", en: "Win a run with 1 HP." },
    check: (r, w) => w && r.hp === 1,
  },
  {
    id: "feat:hull80",
    name: { fr: "Coque blindée", en: "Armored hull" },
    cond: { fr: "Atteindre 80 PV max.", en: "Reach 80 max HP." },
    check: (r) => r.maxHp >= 80,
  },
  {
    id: "feat:hull120",
    name: { fr: "Forteresse volante", en: "Flying fortress" },
    cond: { fr: "Atteindre 120 PV max.", en: "Reach 120 max HP." },
    check: (r) => r.maxHp >= 120,
  },
  {
    id: "feat:dmg2000",
    name: { fr: "Artillerie lourde", en: "Heavy artillery" },
    cond: { fr: "Infliger 2000 dégâts en une run.", en: "Deal 2000 damage in one run." },
    check: (r) => (r.stats.damageDealt ?? 0) >= 2000,
  },
  {
    id: "feat:dmg5000",
    name: { fr: "Supernova", en: "Supernova" },
    cond: { fr: "Infliger 5000 dégâts en une run.", en: "Deal 5000 damage in one run." },
    check: (r) => (r.stats.damageDealt ?? 0) >= 5000,
  },
  {
    id: "feat:soak",
    name: { fr: "Punching-ball", en: "Punching bag" },
    cond: { fr: "Encaisser 300 dégâts en une run et gagner.", en: "Take 300 damage in one run and win." },
    check: (r, w) => w && r.stats.damageTaken >= 300,
  },
  {
    id: "feat:fights20",
    name: { fr: "Briscard", en: "Old hand" },
    cond: { fr: "Gagner 20 combats en une run.", en: "Win 20 fights in one run." },
    check: (r) => (r.stats.combatsWon ?? 0) >= 20,
  },
  {
    id: "feat:fights30",
    name: { fr: "Légende du front", en: "Front-line legend" },
    cond: { fr: "Gagner 30 combats en une run.", en: "Win 30 fights in one run." },
    check: (r) => (r.stats.combatsWon ?? 0) >= 30,
  },
  {
    id: "feat:marathon",
    name: { fr: "Marathon", en: "Marathon" },
    cond: { fr: "Jouer 400 tours en une run.", en: "Play 400 turns in one run." },
    check: (r) => r.stats.turns >= 400,
  },
  {
    id: "feat:duo",
    name: { fr: "Duo", en: "Duo" },
    cond: { fr: "Gagner une run avec exactement 2 lignées.", en: "Win a run with exactly 2 lineages." },
    check: (r, w) => w && r.aspects.length === 2,
  },
  {
    id: "feat:trio",
    name: { fr: "Trinité", en: "Trinity" },
    cond: { fr: "Gagner une run avec 3 lignées.", en: "Win a run with 3 lineages." },
    check: (r, w) => w && r.aspects.length >= 3,
  },
  {
    id: "feat:depth5",
    name: { fr: "Fosse abyssale", en: "Abyssal trench" },
    cond: { fr: "Gagner une run en profondeur 5 ou plus.", en: "Win a run at depth 5 or more." },
    check: (r, w) => w && (r.depth ?? 0) >= 5,
  },
  {
    id: "feat:depth8",
    name: { fr: "Fond du gouffre", en: "Rock bottom" },
    cond: { fr: "Gagner une run en profondeur 8.", en: "Win a run at depth 8." },
    check: (r, w) => w && (r.depth ?? 0) >= 8,
  },
  {
    id: "feat:runs10",
    name: { fr: "Habitué", en: "Regular" },
    cond: { fr: "Terminer 10 runs.", en: "Finish 10 runs." },
    check: (_r, _w, m) => m.runs >= 10,
  },
  {
    id: "feat:runs100",
    name: { fr: "Obsédé", en: "Obsessed" },
    cond: { fr: "Terminer 100 runs.", en: "Finish 100 runs." },
    check: (_r, _w, m) => m.runs >= 100,
  },
  {
    id: "feat:wins5",
    name: { fr: "Conquérant", en: "Conqueror" },
    cond: { fr: "Remporter 5 runs.", en: "Win 5 runs." },
    check: (_r, _w, m) => m.wins >= 5,
  },
  {
    id: "feat:wins10",
    name: { fr: "Empereur", en: "Emperor" },
    cond: { fr: "Remporter 10 runs.", en: "Win 10 runs." },
    check: (_r, _w, m) => m.wins >= 10,
  },
  {
    id: "feat:wins25",
    name: { fr: "Mythe vivant", en: "Living myth" },
    cond: { fr: "Remporter 25 runs.", en: "Win 25 runs." },
    check: (_r, _w, m) => m.wins >= 25,
  },
  {
    id: "feat:kills250total",
    name: { fr: "Nettoyeur", en: "Cleaner" },
    cond: { fr: "Tuer 250 ennemis au total.", en: "Kill 250 enemies in total." },
    check: (_r, _w, m) => m.kills >= 250,
  },
  {
    id: "feat:kills5000",
    name: { fr: "Génocide galactique", en: "Galactic purge" },
    cond: { fr: "Tuer 5000 ennemis au total.", en: "Kill 5000 enemies in total." },
    check: (_r, _w, m) => m.kills >= 5000,
  },
  {
    id: "feat:allguardians",
    name: { fr: "Bestiaire complet", en: "Complete bestiary" },
    cond: { fr: "Vaincre chaque type de gardien au moins une fois.", en: "Defeat every kind of guardian at least once." },
    check: (r, _w, m) => BOSS_MECHS.every((b) => (m.bossWins?.[b] ?? 0) > 0 || (r.stats.bossMechs ?? []).includes(b)),
  },
  ...ALL_ASPECTS.map(
    (a): Unlock => ({
      id: `feat:win:${a}`,
      name: { fr: `Champion ${ASPECT_LABEL[a].fr}`, en: `${ASPECT_LABEL[a].en} champion` },
      cond: { fr: `Remporter une run avec la lignée ${ASPECT_LABEL[a].fr}.`, en: `Win a run with the ${ASPECT_LABEL[a].en} lineage.` },
      check: (r, w) => w && r.aspects.includes(a),
      group: "lineage",
    }),
  ),
  ...BOSS_MECHS.map(
    (b): Unlock => ({
      id: `feat:guardian:${b}`,
      get name() {
        const n = BOSS_MECH[b]?.name ?? { fr: b, en: b }
        return { fr: `Trophée : ${n.fr}`, en: `Trophy: ${n.en}` }
      },
      get cond() {
        const n = BOSS_MECH[b]?.name ?? { fr: b, en: b }
        return { fr: `Vaincre le gardien ${n.fr}.`, en: `Defeat the ${n.en} guardian.` }
      },
      check: (r) => (r.stats.bossMechs ?? []).includes(b),
      group: "guardian",
    }),
  ),
  ...ALL_ASPECTS.map(
    (a): Unlock => ({
      id: `feat:act3:${a}`,
      name: { fr: `Maître ${ASPECT_LABEL[a].fr}`, en: `${ASPECT_LABEL[a].en} master` },
      cond: { fr: `Finir l'acte III avec la lignée ${ASPECT_LABEL[a].fr}. La refaire ouvre l'acte IV.`, en: `Finish act III with the ${ASPECT_LABEL[a].en} lineage. Doing it again opens act IV.` },
      check: (r) => !!r.act3Done && r.aspects.includes(a),
      group: "lineage",
    }),
  ),
  ...EXTRA_FEATS,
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

export function slotAspects(meta: Pick<MetaState, "wins" | "lineages" | "unlocked" | "pickedAspects">): (Aspect | "")[] {
  const pool = unlockedAspects(meta.unlocked ?? [])
  const n = chosenLineages(meta)
  const out: (Aspect | "")[] = []
  for (let i = 0; i < n; i++) {
    const a = (meta.pickedAspects ?? [])[i] as Aspect | undefined
    out.push(a && pool.includes(a) && !out.includes(a) ? a : "")
  }
  return out
}

export function forcedFrom(slots: (Aspect | "")[]): Aspect[] {
  return slots.filter((a): a is Aspect => !!a)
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
  if (!meta.god) return recordRunReal(meta, run, won)
  const added = new Set(meta.godAdded ?? [])
  meta.unlocked = meta.unlocked.filter((u) => !added.has(u))
  const p = meta.godPrev
  if (p) {
    meta.wins = p.wins + Math.max(0, meta.wins - p.base)
    meta.maxDepth = p.maxDepth
  }
  const fresh = recordRunReal(meta, run, won)
  if (p) {
    p.maxDepth = meta.maxDepth ?? 0
    p.base = Math.max(meta.wins, 10)
    p.wins = meta.wins
    meta.wins = p.base
    meta.maxDepth = MAX_DEPTH
  }
  godRefill(meta)
  return fresh
}

function recordRunReal(meta: MetaState, run: RunState, won: boolean): string[] {
  meta.runs += 1
  const lineagesBefore = maxLineages(meta)
  if (won) meta.wins += 1
  meta.bestAct = Math.max(meta.bestAct, run.act)
  meta.kills += run.stats.kills
  meta.seenEvents = [...new Set([...(meta.seenEvents ?? []), ...(run.knownEvents ?? [])])]
  meta.ultis = addCounts(meta.ultis, run.stats.ultis)
  meta.fx = addCounts(meta.fx, run.stats.fx)
  meta.events = addCounts(meta.events, run.stats.events)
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

export function godIds(): string[] {
  return [...new Set([...ALL_ASPECTS.map((a) => `aspect:${a}`), ...REVEALS.map((r) => r.id), ...TROPHIES.map((r) => r.id), ...UNLOCKS.map((u) => u.id)])]
}

function godRefill(meta: MetaState): void {
  const have = new Set(meta.unlocked)
  const add = godIds().filter((id) => !have.has(id))
  meta.unlocked.push(...add)
  meta.godAdded = add
}

export function enableGod(meta: MetaState): void {
  if (meta.god) return
  meta.godPrev = { wins: meta.wins, maxDepth: meta.maxDepth ?? 0, lineages: meta.lineages, base: Math.max(meta.wins, 10) }
  godRefill(meta)
  meta.god = true
  meta.wins = meta.godPrev.base
  meta.maxDepth = MAX_DEPTH
}

export function disableGod(meta: MetaState): void {
  if (!meta.god) return
  const added = new Set(meta.godAdded ?? [])
  meta.unlocked = meta.unlocked.filter((u) => !added.has(u))
  const prev = meta.godPrev
  if (prev) {
    meta.wins = prev.wins + Math.max(0, meta.wins - prev.base)
    meta.maxDepth = prev.maxDepth
    if (prev.lineages === undefined) delete meta.lineages
    else meta.lineages = prev.lineages
  }
  meta.god = false
  delete meta.godAdded
  delete meta.godPrev
  if (meta.lineages !== undefined) meta.lineages = Math.min(meta.lineages, maxLineages(meta))
  migrateMeta(meta)
}

export function achievementIds(meta: Pick<MetaState, "unlocked" | "godAdded">): string[] {
  const hidden = new Set(meta.godAdded ?? [])
  return meta.unlocked.filter((u) => !hidden.has(u))
}
