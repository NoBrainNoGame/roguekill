import { Rng } from "../engine/rng"
import { BOSS_MECH } from "./text"
import type { Aspect, Behavior, Loc, RunState, Terrain, Trait, Trigger } from "./types"

const L = (fr: string, en: string): Loc => ({ fr, en })

export const ADV_FX = new Set([
  "move", "tutor", "empower",
  "voidify",
  "ember", "combust", "stoke",
  "shatter",
  "portal", "impact",
  "fracturedmg",
  "echo", "replay",
  "summon:grapple", "summon:repulsor", "summon:aegis", "summon:mender", "summon:seismic", "warp", "forgetick", "activate", "repair",
  "charm",
  "feast", "execute", "corrupt",
  "weaken", "spikes", "plunder", "decay", "overclock", "inferno",
  "undertow", "harvest", "transfuse", "discharge", "dissolve", "ambush", "silence", "eclipse",
  "loaded", "recoil", "runeair", "bribe", "wrath", "mend", "mark", "trap", "bomb", "bulwark", "aftershock", "icelance",
])

export const ADV_TRIGGERS = new Set<Trigger>(["bump", "reshuffle", "zeroCost", "consumable", "stunned", "crystalBreak", "terrainMade", "voidFall", "illusion", "contagion", "disintegrate", "riftUsed", "ghostPlayed", "charmed"])
export const BASE_BEHAVIORS: Behavior[] = ["brute", "archer", "charger", "mortar", "guardian", "summoner"]
export const ADV_BEHAVIORS: Behavior[] = ["pyro", "blinker", "kamikaze", "leech", "shover", "harpooner", "hexer", "healer"]
export const BASE_TRAITS: Trait[] = ["shielded", "heavy", "swift", "flying"]
export const ADV_TRAITS: Trait[] = ["pyrophore", "minelayer", "mirage", "explosive", "regen", "thorns", "berserk", "veiled", "splitting"]
export const BASE_TERRAINS: Terrain[] = ["floor", "rock", "void", "crystal", "star", "pulsar"]
export const ADV_TERRAINS: Terrain[] = ["ember", "rift", "sanctum"]

export interface Pack {
  id: string
  name: Loc
  aspects?: Aspect[]
  items: string[]
}

export const PACKS: Pack[] = [
  { id: "p-ember2", name: L("Braise : le feu qui se propage", "Ember: fire that spreads"), aspects: ["ember"], items: ["fx:ember", "fx:combust", "fx:stoke", "relic:contagion"] },
  { id: "p-crystal2", name: L("Bastion : la détonation", "Bastion: detonation"), aspects: ["crystal"], items: ["fx:shatter", "relic:crystalBreak"] },
  { id: "p-forge2", name: L("Ménagerie : nouveaux automates", "Menagerie: new automatons"), aspects: ["forge"], items: ["fx:summon:grapple", "fx:summon:repulsor", "fx:summon:aegis"] },
  { id: "p-rift2", name: L("Gravité : les trous de ver", "Gravity: wormholes"), aspects: ["void"], items: ["fx:portal", "fx:impact", "relic:riftUsed"] },
  { id: "p-entropy2", name: L("Fêlure : réactions en chaîne", "Fissure: chain reactions"), aspects: ["entropy"], items: ["fx:fracturedmg", "relic:disintegrate"] },
  { id: "p-void2", name: L("Gravité : les trous noirs", "Gravity: black holes"), aspects: ["void"], items: ["relic:voidFall", "relic:bump"] },
  { id: "p-echo2", name: L("Écho : les Répliques", "Echo: Replicas"), aspects: ["echo"], items: ["fx:echo", "relic:ghostPlayed", "relic:zeroCost"] },
  { id: "p-eye2", name: L("Emprise : l'Envoûtement", "Dominion: Thrall"), aspects: ["eye"], items: ["fx:charm", "relic:charmed", "relic:stunned"] },
  { id: "p-hunger2", name: L("Avidité : le Festin", "Greed: the Feast"), aspects: ["hunger"], items: ["fx:feast", "fx:corrupt"] },
  { id: "p-forge3", name: L("Ménagerie : la maintenance", "Menagerie: maintenance"), aspects: ["forge"], items: ["fx:summon:mender", "fx:repair"] },
  { id: "p-forge4", name: L("Ménagerie : la cadence", "Menagerie: cadence"), aspects: ["forge"], items: ["fx:summon:seismic", "fx:warp", "fx:forgetick"] },
  { id: "p-tools", name: L("Outils du vagabond", "Wanderer's tools"), items: ["fx:move", "fx:tutor", "fx:empower", "relic:consumable"] },
  { id: "p-ruses", name: L("Ruses du survivant", "Survivor's tricks"), items: ["fx:weaken", "fx:spikes"] },
  { id: "p-greed", name: L("L'avidité", "Greed"), items: ["fx:plunder"] },
  { id: "p-convert", name: L("Reliques de conversion", "Conversion relics"), items: ["relic:terrainMade"] },
  { id: "p-tide2", name: L("Marée : le Ressac", "Tide: the Undertow"), aspects: ["tide"], items: ["fx:undertow"] },
  { id: "p-sap2", name: L("Sève : la Récolte", "Sap: the Harvest"), aspects: ["sap"], items: ["fx:harvest"] },
  { id: "p-blood2", name: L("Sang : la Transfusion", "Blood: Transfusion"), aspects: ["blood"], items: ["fx:transfuse"] },
  { id: "p-thunder2", name: L("Tonnerre : la Décharge", "Thunder: Discharge"), aspects: ["thunder"], items: ["fx:discharge"] },
  { id: "p-rust2", name: L("Rouille : la Dissolution", "Rust: Dissolve"), aspects: ["rust"], items: ["fx:dissolve"] },
  { id: "p-shadow2", name: L("Ombre : l'Embuscade", "Shadow: Ambush"), aspects: ["shadow"], items: ["fx:ambush"] },
  { id: "p-choir2", name: L("Tempo : le Silence", "Tempo: Silence"), aspects: ["choir"], items: ["fx:silence"] },
  { id: "p-moon2", name: L("Lune : l'Éclipse", "Moon: the Eclipse"), aspects: ["moon"], items: ["fx:eclipse"] },
  { id: "p-chance2", name: L("Hasard : la pièce truquée", "Chance: the loaded coin"), aspects: ["chance"], items: ["fx:loaded"] },
  { id: "p-aim2", name: L("Visée : le tir de recul", "Aim: recoil shot"), aspects: ["aim"], items: ["fx:recoil"] },
  { id: "p-rune2", name: L("Rune : l'air", "Rune: air"), aspects: ["rune"], items: ["fx:runeair"] },
  { id: "p-bastion3", name: L("Bastion : le Rempart", "Bastion: the Bulwark"), aspects: ["crystal"], items: ["fx:bulwark"] },
  { id: "p-ember3", name: L("Braise : la poudre", "Ember: powder"), aspects: ["ember"], items: ["fx:bomb"] },
  { id: "p-shadow3", name: L("Ombre : les pièges", "Shadow: traps"), aspects: ["shadow"], items: ["fx:trap"] },
  { id: "p-greed3", name: L("Avidité : le pot-de-vin", "Greed: the bribe"), aspects: ["hunger"], items: ["fx:bribe"] },
  { id: "p-blood3", name: L("Sang : la Colère", "Blood: Wrath"), aspects: ["blood"], items: ["fx:wrath"] },
  { id: "p-sap3", name: L("Sève : le mot soignant", "Sap: mending word"), aspects: ["sap"], items: ["fx:mend"] },
  { id: "p-dominion3", name: L("Emprise : la Proie", "Dominion: Prey"), aspects: ["eye"], items: ["fx:mark"] },
  { id: "p-quake2", name: L("Séisme : les répliques", "Quake: aftershocks"), aspects: ["quake"], items: ["fx:aftershock"] },
  { id: "p-frost2", name: L("Givre : la Lance de glace", "Frost: the Ice lance"), aspects: ["frost"], items: ["fx:icelance"] },
  { id: "p-pyro", name: L("Les Brasiers et les pyromanes", "Pyres and pyromaniacs"), items: ["terrain:ember", "enemy:pyro", "trait:pyrophore"] },
  { id: "p-blink", name: L("Les Trous de ver et les rôdeurs", "Wormholes and stalkers"), items: ["terrain:rift", "enemy:blinker", "trait:mirage"] },
  { id: "p-mines", name: L("Les mineurs et les pulsars", "Minelayers and pulsars"), items: ["trait:minelayer"] },
  { id: "p-kamikaze", name: L("Les kamikazes", "Kamikazes"), items: ["enemy:kamikaze", "trait:explosive"] },
  { id: "p-leech", name: L("Les sangsues", "Leeches"), items: ["enemy:leech", "trait:regen"] },
  { id: "p-shover", name: L("Les cogneurs", "Shovers"), items: ["enemy:shover", "trait:thorns"] },
  { id: "p-harpoon", name: L("Les harponneurs", "Harpooners"), items: ["enemy:harpooner", "trait:berserk"] },
  { id: "p-hexer", name: L("Les sorciers voilés", "Veiled hexers"), items: ["enemy:hexer", "trait:veiled"] },
  { id: "p-healer", name: L("Les guérisseurs", "Healers"), items: ["enemy:healer", "trait:splitting"] },
  { id: "p-sanctum", name: L("Les sanctuaires", "Sanctums"), items: ["terrain:sanctum"] },
]

export const BASE_ASPECT_LIST: Aspect[] = []
export const ASPECT_ORDER: Aspect[] = ["void", "ember", "crystal", "entropy", "forge", "echo", "eye", "hunger", "tide", "sap", "blood", "thunder", "rust", "shadow", "choir", "moon", "chance", "aim", "rune", "quake", "frost"]

export function aspectKillThreshold(i: number): number {
  return Math.round(5 * Math.pow(i + 1, 1.45))
}

export interface OrderMeta {
  unlocked: string[]
  seed?: number
  nextReveal?: string
  nextTrophy?: string
}

const seeded = <T>(arr: readonly T[], seed: number | undefined, salt: number): T[] => (seed ? new Rng((seed ^ salt) >>> 0).shuffle([...arr]) : [...arr])

export const aspectOrder = (seed?: number): Aspect[] => seeded(ASPECT_ORDER, seed, 0x51a7)
export const packOrder = (seed?: number): Pack[] => seeded(PACKS, seed, 0x9e37)
export const victoryOrder = (seed?: number): Pack[] => seeded(VICTORY_PACKS, seed, 0x7f4a)

export function nextAspectByKills(meta: OrderMeta): { aspect: Aspect; at: number } | null {
  const order = aspectOrder(meta.seed)
  const got = order.filter((a) => meta.unlocked.includes(`aspect:${a}`)).length
  const a = order.find((x) => !meta.unlocked.includes(`aspect:${x}`))
  return a ? { aspect: a, at: aspectKillThreshold(got) } : null
}

export function applyKills(meta: OrderMeta & { kills: number }): Aspect[] {
  const out: Aspect[] = []
  for (;;) {
    const n = nextAspectByKills(meta)
    if (!n || meta.kills < n.at) break
    meta.unlocked.push(`aspect:${n.aspect}`)
    out.push(n.aspect)
  }
  return out
}

export const VICTORY_PACKS: Pack[] = [
  { id: "v-1", name: L("Trophée : l'écho du triomphe", "Trophy: echo of triumph"), aspects: ["echo", "crystal"], items: ["fx:replay", "relic:illusion"] },
  { id: "v-2", name: L("Trophée : le goût du sang", "Trophy: taste of blood"), aspects: ["hunger", "forge"], items: ["fx:execute", "fx:activate", "relic:reshuffle"] },
  { id: "v-3", name: L("Trophée : maîtrise du vide", "Trophy: mastery of the void"), aspects: ["void", "eye"], items: ["fx:voidify", "relic:scale"] },
  { id: "v-4", name: L("Trophée : la lente pourriture", "Trophy: the slow rot"), aspects: ["entropy", "void"], items: ["fx:decay"] },
  { id: "v-5", name: L("Trophée : les engrenages sacrés", "Trophy: sacred gears"), aspects: ["forge"], items: ["fx:overclock"] },
  { id: "v-6", name: L("Trophée : la fournaise", "Trophy: the inferno"), aspects: ["ember", "crystal"], items: ["fx:inferno"] },
]

export interface Reveal {
  id: string
  pack: Pack
}

const flatten = (packs: Pack[]): Reveal[] => packs.flatMap((p) => p.items.map((id) => ({ id, pack: p })))
const itemOrder = (seed?: number) => flatten(packOrder(seed))
const trophyOrder = (seed?: number) => flatten(victoryOrder(seed))
export const packOfItem = (id: string): Pack | undefined => allPacks().find((p) => p.items.includes(id))

function pending(meta: OrderMeta, key: "nextReveal" | "nextTrophy", order: Reveal[]): Reveal | null {
  const ok = (r: Reveal) => !meta.unlocked.includes(r.id) && !meta.unlocked.includes(r.pack.id) && packAvailable(meta.unlocked, r.pack)
  const kept = order.find((r) => r.id === meta[key])
  if (kept && ok(kept)) return kept
  const r = order.find(ok) ?? null
  if (r) meta[key] = r.id
  else delete meta[key]
  return r
}

function unlockItem(meta: OrderMeta, r: Reveal): void {
  meta.unlocked.push(r.id)
  if (r.pack.items.every((i) => meta.unlocked.includes(i)) && !meta.unlocked.includes(r.pack.id)) meta.unlocked.push(r.pack.id)
}

export const nextReveal = (meta: OrderMeta): Reveal | null => pending(meta, "nextReveal", itemOrder(meta.seed))
export const nextTrophy = (meta: OrderMeta): Reveal | null => pending(meta, "nextTrophy", trophyOrder(meta.seed))

export function applyVictory(meta: OrderMeta): string | null {
  const r = nextTrophy(meta)
  if (!r) return null
  unlockItem(meta, r)
  nextTrophy(meta)
  return r.id
}

export const allPacks = () => [...PACKS, ...VICTORY_PACKS]

export const has = (unlocked: string[], id: string) => unlocked.includes(id)
export const fxUnlocked = (unlocked: string[], id: string, aspect: Aspect | "neutral") => (aspect === "neutral" || aspectUnlockedIn(unlocked, aspect)) && (!ADV_FX.has(id) || unlocked.includes(`fx:${id}`))
export const triggerUnlocked = (unlocked: string[], tr: Trigger | "passive") => tr === "passive" || !ADV_TRIGGERS.has(tr as Trigger) || unlocked.includes(`relic:${tr}`)
export const behaviorUnlocked = (unlocked: string[], b: Behavior) => BASE_BEHAVIORS.includes(b) || unlocked.includes(`enemy:${b}`)
export const traitUnlocked = (unlocked: string[], t: Trait) => BASE_TRAITS.includes(t) || unlocked.includes(`trait:${t}`)
export const terrainUnlocked = (unlocked: string[], t: Terrain) => BASE_TERRAINS.includes(t) || unlocked.includes(`terrain:${t}`)
export const aspectUnlockedIn = (unlocked: string[], a: Aspect) => BASE_ASPECT_LIST.includes(a) || unlocked.includes(`aspect:${a}`)

export function packDone(unlocked: string[], p: Pack): boolean {
  return unlocked.includes(p.id) || p.items.every((i) => unlocked.includes(i))
}

export function syncPacks(meta: { unlocked: string[] }): void {
  for (const p of [...PACKS, ...VICTORY_PACKS]) if (meta.unlocked.includes(p.id)) for (const i of p.items) if (!meta.unlocked.includes(i)) meta.unlocked.push(i)
}

export const packAvailable = (unlocked: string[], p: Pack) => (p.aspects ?? []).every((a) => aspectUnlockedIn(unlocked, a))

export const itemsDone = (unlocked: string[], packs: Pack[] = PACKS) => packs.reduce((n, p) => n + (unlocked.includes(p.id) ? p.items.length : p.items.filter((i) => unlocked.includes(i)).length), 0)
export const itemsTotal = (packs: Pack[] = PACKS) => packs.reduce((n, p) => n + p.items.length, 0)

export function revealCost(unlocked: string[]): number {
  return 2 + Math.floor(itemsDone(unlocked) / 5)
}

export interface InsightBreakdown {
  total: number
  parts: { label: Loc; n: number }[]
}

export const BOSS_FIRST_INSIGHT = 6
export const BOSS_REPEAT_INSIGHT = 2

export function runInsight(run: RunState, won: boolean, bossWins: Record<string, number> = {}): InsightBreakdown {
  const steps = (run.act - 1) * 7 + run.step
  const parts: { label: Loc; n: number }[] = []
  if (steps) parts.push({ label: L("Salles traversées", "Rooms cleared"), n: steps })
  const elites = run.stats.elitesKilled ?? 0
  if (elites) parts.push({ label: L("Élites vaincues", "Elites defeated"), n: elites * 2 })
  if (run.stats.bossesKilled) parts.push({ label: L("Gardiens vaincus", "Guardians defeated"), n: run.stats.bossesKilled * 3 })
  const seen = new Set(Object.keys(bossWins).filter((m) => bossWins[m] > 0))
  let repeats = 0
  for (const m of run.stats.bossMechs ?? []) {
    if (seen.has(m)) repeats++
    else {
      seen.add(m)
      const nm = BOSS_MECH[m]?.name ?? L(m, m)
      parts.push({ label: L(`Nouvel archétype de boss : ${nm.fr}`, `New boss archetype: ${nm.en}`), n: BOSS_FIRST_INSIGHT })
    }
  }
  if (repeats) parts.push({ label: L("Archétypes de boss déjà vaincus", "Boss archetypes defeated again"), n: repeats * BOSS_REPEAT_INSIGHT })
  if (won) parts.push({ label: L("Victoire", "Victory"), n: 6 + 2 * (run.depth ?? 0) })
  if (!parts.length) parts.push({ label: L("Premier pas", "First step"), n: 1 })
  return { total: parts.reduce((s, p) => s + p.n, 0), parts }
}

export function applyInsight(meta: OrderMeta & { insight?: number }, gained: number): string[] {
  meta.insight = (meta.insight ?? 0) + gained
  const out: string[] = []
  for (;;) {
    const r = nextReveal(meta)
    if (!r) break
    const cost = revealCost(meta.unlocked)
    if (meta.insight < cost) break
    meta.insight -= cost
    unlockItem(meta, r)
    out.push(r.id)
  }
  nextReveal(meta)
  return out
}
