import { ASPECT_LABEL } from "../gen/lexicon"
import type { MetaState, Unlock } from "./meta"
import { ALL_ASPECTS, type Aspect, type Effect, type Loc, type RunState } from "./types"
import { ULTI } from "./ulti"

export const ULTI_FEAT = 20
export const FINAL_ACT = 4

type Feat = Omit<Unlock, "group">

const L = (fr: string, en: string): Loc => ({ fr, en })

const hadMutation = (r: RunState) => !!r.stats.mutations || r.mutations.length > 0
const hadBane = (r: RunState) => !!r.stats.banes || r.mutations.some((m) => !!m.bane)
const noJoker = (r: RunState) => !r.stats.jokers
const beatSovereign = (r: RunState, won: boolean) => won && r.act >= FINAL_ACT
const acts = (r: RunState) => r.stats.acts ?? []

const CHALLENGES: Feat[] = [
  { id: "feat:act:nohit", name: L("Acte immaculé", "Immaculate act"), cond: L("Finir un acte sans perdre de PV en combat.", "Finish an act without losing HP in combat."), check: (r) => acts(r).some((a) => !a.hurt) },
  { id: "feat:act3:nohit", name: L("Intangible", "Intangible"), cond: L("Finir l'acte III sans perdre de PV en combat.", "Finish act III without losing HP in combat."), check: (r) => acts(r).some((a) => a.act === 3 && !a.hurt) },
  { id: "feat:act:nojoker", name: L("Sans filet", "No safety net"), cond: L("Finir un acte sans utiliser de joker.", "Finish an act without using a joker."), check: (r) => acts(r).some((a) => !a.jokers) },
  { id: "feat:win:nojoker", name: L("Une seule prise", "One take"), cond: L("Gagner une run sans utiliser de joker.", "Win a run without using a joker."), check: (r, w) => w && noJoker(r) },
  { id: "feat:act4:nojoker", name: L("Funambule du vide", "Void tightrope walker"), cond: L("Vaincre le Souverain du Vide sans utiliser un seul joker de toute la run.", "Defeat the Void Sovereign without using a single joker all run."), check: (r, w) => beatSovereign(r, w) && noJoker(r) },
  { id: "feat:act2:nobane", name: L("Coque saine", "Sound hull"), cond: L("Finir l'acte II sans avoir subi de mutation néfaste.", "Finish act II without suffering a harmful mutation."), check: (r) => acts(r).some((a) => a.act === 2) && !hadBane(r) },
  { id: "feat:win:nobane", name: L("Incorruptible", "Incorruptible"), cond: L("Gagner une run sans subir de mutation néfaste.", "Win a run without suffering a harmful mutation."), check: (r, w) => w && !hadBane(r) },
  { id: "feat:act4:nobane", name: L("Âme de cristal", "Crystal soul"), cond: L("Vaincre le Souverain du Vide sans subir de mutation néfaste de toute la run.", "Defeat the Void Sovereign without suffering a harmful mutation all run."), check: (r, w) => beatSovereign(r, w) && !hadBane(r) },
  { id: "feat:act2:nomutation", name: L("Génome stable", "Stable genome"), cond: L("Finir l'acte II sans la moindre mutation.", "Finish act II without any mutation."), check: (r) => acts(r).some((a) => a.act === 2) && !hadMutation(r) },
  { id: "feat:win:nomutation", name: L("Modèle d'usine", "Factory model"), cond: L("Gagner une run sans la moindre mutation.", "Win a run without any mutation."), check: (r, w) => w && !hadMutation(r) },
  { id: "feat:win:banes5", name: L("Monstre de foire", "Freak show"), cond: L("Gagner une run avec 5 mutations néfastes ou plus.", "Win a run with 5 harmful mutations or more."), check: (r, w) => w && r.mutations.filter((m) => !!m.bane).length >= 5 },
  { id: "feat:win:purity", name: L("Pureté absolue", "Absolute purity"), cond: L("Gagner une run sans joker ni consommable ni mutation.", "Win a run with no joker and no consumable and no mutation."), check: (r, w) => w && noJoker(r) && !r.stats.consumablesUsed && !hadMutation(r) },
  { id: "feat:boss:nohit", name: L("Danse avec le gardien", "Dance with the guardian"), cond: L("Vaincre un gardien sans perdre de PV pendant le combat.", "Defeat a guardian without losing HP during the fight."), check: (r) => (r.stats.bossFlawless ?? 0) >= 1 },
  { id: "feat:boss:fast", name: L("Exécution sommaire", "Summary execution"), cond: L("Vaincre un gardien en 3 tours ou moins.", "Defeat a guardian in 3 turns or fewer."), check: (r) => (r.stats.bossFastest ?? 99) <= 3 },
  { id: "feat:blitz", name: L("Guerre éclair", "Blitzkrieg"), cond: L("Gagner un combat en un seul tour.", "Win a fight in a single turn."), check: (r) => (r.stats.blitz ?? 0) >= 1 },
  { id: "feat:burst4", name: L("Quadruplé", "Four of a kind"), cond: L("Tuer 4 ennemis en un seul tour.", "Kill 4 enemies in a single turn."), check: (r) => (r.stats.maxKillsInTurn ?? 0) >= 4 },
  { id: "feat:burst6", name: L("Nettoyage par le vide", "Clean sweep"), cond: L("Tuer 6 ennemis en un seul tour.", "Kill 6 enemies in a single turn."), check: (r) => (r.stats.maxKillsInTurn ?? 0) >= 6 },
  { id: "feat:nuke150", name: L("Surpuissance", "Overkill"), cond: L("Infliger 150 dégâts en un seul tour.", "Deal 150 damage in a single turn."), check: (r) => (r.stats.maxDamageInTurn ?? 0) >= 150 },
  { id: "feat:nuke400", name: L("Extinction de masse", "Mass extinction"), cond: L("Infliger 400 dégâts en un seul tour.", "Deal 400 damage in a single turn."), check: (r) => (r.stats.maxDamageInTurn ?? 0) >= 400 },
  { id: "feat:win:noshop", name: L("Autarcie", "Self-sufficient"), cond: L("Gagner une run sans entrer dans un bazar.", "Win a run without entering a bazaar."), check: (r, w) => w && !r.stats.shops },
  { id: "feat:win:norest", name: L("Insomnie", "Insomnia"), cond: L("Gagner une run sans faire de halte.", "Win a run without resting."), check: (r, w) => w && !r.stats.rests },
  { id: "feat:win:passives3", name: L("Le strict minimum", "Bare essentials"), cond: L("Gagner une run avec 3 passifs ou moins.", "Win a run with 3 passives or fewer."), check: (r, w) => w && r.passives.length <= 3 },
  { id: "feat:streak3", name: L("Série noire", "Winning streak"), cond: L("Gagner 3 runs d'affilée.", "Win 3 runs in a row."), check: (_r, w, m) => w && m.history.length >= 3 && m.history.slice(0, 3).every((h) => h.won) },
  { id: "feat:act4:solo", name: L("Seul contre le vide", "Alone against the void"), cond: L("Vaincre le Souverain du Vide avec une seule lignée.", "Defeat the Void Sovereign with a single lineage."), check: (r, w) => beatSovereign(r, w) && r.aspects.length === 1 },
  { id: "feat:act4:depth5", name: L("Au plus profond du voile", "Deepest beyond the veil"), cond: L("Vaincre le Souverain du Vide en profondeur 5 ou plus.", "Defeat the Void Sovereign at depth 5 or more."), check: (r, w) => beatSovereign(r, w) && (r.depth ?? 0) >= 5 },
  { id: "feat:win:alllineages", name: L("Arbre complet", "Complete family tree"), cond: L("Remporter une run avec chacune des lignées.", "Win a run with every single lineage."), check: (_r, _w, m) => ALL_ASPECTS.every((a) => m.unlocked.includes(`feat:win:${a}`)), prog: (m) => [ALL_ASPECTS.filter((a) => m.unlocked.includes(`feat:win:${a}`)).length, ALL_ASPECTS.length] },
]

const ultiCount = (m: MetaState, a: Aspect) => m.ultis?.[a] ?? 0
const ultiTotal = (m: MetaState) => Object.values(m.ultis ?? {}).reduce((s, n) => s + (n ?? 0), 0)

const ULTIS: Feat[] = [
  ...ALL_ASPECTS.map(
    (a): Feat => ({
      id: `feat:ulti:${a}`,
      name: L(`${ASPECT_LABEL[a].fr} ultime`, `Ultimate ${ASPECT_LABEL[a].en}`),
      cond: L(`Lancer ${ULTI_FEAT} fois l'ulti « ${ULTI[a].name.fr} » de la lignée ${ASPECT_LABEL[a].fr}.`, `Cast the ${ASPECT_LABEL[a].en} lineage ulti "${ULTI[a].name.en}" ${ULTI_FEAT} times.`),
      check: (_r, _w, m) => ultiCount(m, a) >= ULTI_FEAT,
      prog: (m) => [ultiCount(m, a), ULTI_FEAT],
    }),
  ),
  { id: "feat:ultis250", name: L("Feu d'artifice", "Fireworks"), cond: L("Lancer 250 ultis au total.", "Cast 250 ultis in total."), check: (_r, _w, m) => ultiTotal(m) >= 250, prog: (m) => [ultiTotal(m), 250] },
]

const ACT4: Feat[] = ALL_ASPECTS.map((a) => ({
  id: `feat:act4:${a}`,
  name: L(`Souverain ${ASPECT_LABEL[a].fr}`, `${ASPECT_LABEL[a].en} sovereign`),
  cond: L(`Finir l'acte IV avec la lignée ${ASPECT_LABEL[a].fr}.`, `Finish act IV with the ${ASPECT_LABEL[a].en} lineage.`),
  check: (r, w) => beatSovereign(r, w) && r.aspects.includes(a),
}))

const FX: [Effect["k"], number, Loc, Loc][] = [
  ["push", 200, L("Videur du vide", "Void bouncer"), L("Repousse", "Push")],
  ["pull", 100, L("Viens par ici", "Get over here"), L("Attire", "Pull")],
  ["burn", 200, L("Pyromane", "Pyromaniac"), L("Brûlure", "Burn")],
  ["fracture", 200, L("Casseur d'atomes", "Atom smasher"), L("Fracture", "Fracture")],
  ["bleed", 150, L("Sangsue", "Leech"), L("Saignement", "Bleed")],
  ["chill", 300, L("Blizzard", "Blizzard"), L("Givre", "Frost")],
  ["acid", 200, L("Rouille", "Rust"), L("Corrosion", "Corrode")],
  ["stun", 150, L("Anesthésiste", "Anesthetist"), L("Étourdit", "Stun")],
  ["summon", 200, L("Chef de chantier", "Foreman"), L("Invoque", "Summon")],
  ["photon", 100, L("Opticien", "Optician"), L("Rayon", "Beam")],
  ["planet", 100, L("Démiurge", "Demiurge"), L("Planète", "Planet")],
  ["antimatter", 40, L("Annihilation", "Annihilation"), L("Antimatière", "Antimatter")],
]

const EFFECTS: Feat[] = FX.map(([k, goal, name, word]) => ({
  id: `feat:fx:${k}`,
  name,
  cond: L(`Jouer ${goal} cartes avec l'effet ${word.fr}.`, `Play ${goal} cards with the ${word.en} effect.`),
  check: (_r, _w, m) => (m.fx?.[k] ?? 0) >= goal,
  prog: (m) => [m.fx?.[k] ?? 0, goal],
}))

const EVENTS: [string, number, Loc, Loc][] = [
  ["altar", 3, L("Dévot du monolithe", "Monolith devotee"), L("un monolithe", "a monolith")],
  ["pool", 3, L("Curiste", "Spa regular"), L("une cuve", "a vat")],
  ["hermit", 3, L("Confident de l'IA", "Confidant of the AI"), L("l'IA déchue", "the Fallen AI")],
  ["merchant", 3, L("Client fidèle", "Loyal customer"), L("un contrebandier", "a smuggler")],
  ["dice", 3, L("Joueur invétéré", "Inveterate gambler"), L("un parieur", "a gambler")],
  ["oracle", 3, L("Consultation", "Consultation"), L("l'IA oracle", "the oracle AI")],
  ["surgeon", 3, L("Dossier médical", "Medical record"), L("le Médidroïde", "the Med-Droid")],
  ["engraver", 3, L("Apprenti graveur", "Engraver's apprentice"), L("l'atelier du graveur", "the engraver's workshop")],
  ["rift", 5, L("Spéléologue", "Spelunker"), L("un trou de ver instable", "an unstable wormhole")],
  ["throne", 3, L("Prétendant au trône", "Pretender to the throne"), L("le trône du Souverain", "the Sovereign's throne")],
]

const met = (m: MetaState, id: string) => m.events?.[id] ?? 0
const arcadesMet = (m: MetaState) => Object.entries(m.events ?? {}).reduce((s, [k, n]) => s + (k.startsWith("arcade_") ? n : 0), 0)
const kindsMet = (m: MetaState) => new Set([...(m.seenEvents ?? []), ...Object.keys(m.events ?? {})]).size

const ENCOUNTERS: Feat[] = [
  ...EVENTS.map(
    ([id, goal, name, what]): Feat => ({
      id: `feat:event:${id}`,
      name,
      cond: L(`Rencontrer ${goal} fois ${what.fr}.`, `Encounter ${what.en} ${goal} times.`),
      check: (_r, _w, m) => met(m, id) >= goal,
      prog: (m) => [met(m, id), goal],
    }),
  ),
  { id: "feat:event:arcade", name: L("Rat d'arcade", "Arcade rat"), cond: L("Rencontrer 10 bornes d'arcade.", "Encounter 10 arcade events."), check: (_r, _w, m) => arcadesMet(m) >= 10, prog: (m) => [arcadesMet(m), 10] },
  { id: "feat:events10", name: L("Curieux", "Curious"), cond: L("Rencontrer 10 événements différents.", "Encounter 10 different events."), check: (_r, _w, m) => kindsMet(m) >= 10, prog: (m) => [kindsMet(m), 10] },
  { id: "feat:events20", name: L("Cartographe de l'étrange", "Cartographer of the strange"), cond: L("Rencontrer 20 événements différents.", "Encounter 20 different events."), check: (_r, _w, m) => kindsMet(m) >= 20, prog: (m) => [kindsMet(m), 20] },
]

const grouped = (group: Unlock["group"], list: Feat[]): Unlock[] => list.map((f) => ({ ...f, group }))

export const EXTRA_FEATS: Unlock[] = [...grouped("challenge", CHALLENGES), ...grouped("lineage", ACT4), ...grouped("ulti", ULTIS), ...grouped("effect", EFFECTS), ...grouped("event", ENCOUNTERS)]

export function addCounts(into: Record<string, number> | undefined, from: Record<string, number> | undefined): Record<string, number> {
  const out = { ...(into ?? {}) }
  for (const [k, n] of Object.entries(from ?? {})) out[k] = (out[k] ?? 0) + n
  return out
}

export function closeAct(run: RunState): void {
  const s = run.stats
  const b = s.actBase
  ;(s.acts ??= []).push({ act: run.act, hurt: s.damageTaken - (b?.hurt ?? 0), jokers: (s.jokers ?? 0) - (b?.jokers ?? 0) })
  s.actBase = { hurt: s.damageTaken, jokers: s.jokers ?? 0 }
}
