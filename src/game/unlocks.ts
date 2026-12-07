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

export interface Unlockable {
  id: string
  aspect?: Aspect
}

export const REVEALS: Unlockable[] = [
  { id: "fx:move" },
  { id: "fx:tutor" },
  { id: "fx:empower" },
  { id: "relic:consumable" },
  { id: "fx:ember", aspect: "ember" },
  { id: "fx:combust", aspect: "ember" },
  { id: "fx:stoke", aspect: "ember" },
  { id: "relic:contagion", aspect: "ember" },
  { id: "fx:shatter", aspect: "crystal" },
  { id: "relic:crystalBreak", aspect: "crystal" },
  { id: "fx:summon:grapple", aspect: "forge" },
  { id: "fx:summon:repulsor", aspect: "forge" },
  { id: "fx:summon:aegis", aspect: "forge" },
  { id: "fx:portal", aspect: "void" },
  { id: "fx:impact", aspect: "void" },
  { id: "relic:riftUsed", aspect: "void" },
  { id: "fx:fracturedmg", aspect: "entropy" },
  { id: "relic:disintegrate", aspect: "entropy" },
  { id: "relic:voidFall", aspect: "void" },
  { id: "relic:bump" },
  { id: "fx:echo", aspect: "echo" },
  { id: "relic:ghostPlayed", aspect: "echo" },
  { id: "relic:zeroCost", aspect: "echo" },
  { id: "fx:charm", aspect: "eye" },
  { id: "relic:charmed", aspect: "eye" },
  { id: "relic:stunned", aspect: "eye" },
  { id: "fx:feast", aspect: "hunger" },
  { id: "fx:corrupt", aspect: "hunger" },
  { id: "fx:summon:mender", aspect: "forge" },
  { id: "fx:repair", aspect: "forge" },
  { id: "fx:summon:seismic", aspect: "forge" },
  { id: "fx:warp", aspect: "forge" },
  { id: "fx:forgetick", aspect: "forge" },
  { id: "fx:weaken" },
  { id: "fx:spikes" },
  { id: "fx:plunder" },
  { id: "relic:terrainMade" },
  { id: "fx:undertow", aspect: "tide" },
  { id: "fx:harvest", aspect: "sap" },
  { id: "fx:transfuse", aspect: "blood" },
  { id: "fx:discharge", aspect: "thunder" },
  { id: "fx:dissolve", aspect: "rust" },
  { id: "fx:ambush", aspect: "shadow" },
  { id: "fx:silence", aspect: "choir" },
  { id: "fx:eclipse", aspect: "moon" },
  { id: "fx:loaded", aspect: "chance" },
  { id: "fx:recoil", aspect: "aim" },
  { id: "fx:runeair", aspect: "rune" },
  { id: "fx:bulwark", aspect: "crystal" },
  { id: "fx:bomb", aspect: "ember" },
  { id: "fx:trap", aspect: "shadow" },
  { id: "fx:bribe", aspect: "hunger" },
  { id: "fx:wrath", aspect: "blood" },
  { id: "fx:mend", aspect: "sap" },
  { id: "fx:mark", aspect: "eye" },
  { id: "fx:aftershock", aspect: "quake" },
  { id: "fx:icelance", aspect: "frost" },
  { id: "terrain:ember" },
  { id: "enemy:pyro" },
  { id: "trait:pyrophore" },
  { id: "terrain:rift" },
  { id: "enemy:blinker" },
  { id: "trait:mirage" },
  { id: "trait:minelayer" },
  { id: "enemy:kamikaze" },
  { id: "trait:explosive" },
  { id: "enemy:leech" },
  { id: "trait:regen" },
  { id: "enemy:shover" },
  { id: "trait:thorns" },
  { id: "enemy:harpooner" },
  { id: "trait:berserk" },
  { id: "enemy:hexer" },
  { id: "trait:veiled" },
  { id: "enemy:healer" },
  { id: "trait:splitting" },
  { id: "terrain:sanctum" },
]

export const TROPHIES: Unlockable[] = [
  { id: "fx:replay", aspect: "echo" },
  { id: "relic:illusion", aspect: "eye" },
  { id: "fx:execute", aspect: "hunger" },
  { id: "fx:activate", aspect: "forge" },
  { id: "relic:reshuffle" },
  { id: "fx:voidify", aspect: "void" },
  { id: "relic:scale" },
  { id: "fx:decay", aspect: "entropy" },
  { id: "fx:overclock", aspect: "forge" },
  { id: "fx:inferno", aspect: "ember" },
]

const LEGACY_PACKS: Record<string, string[]> = {
  "p-ember2": ["fx:ember", "fx:combust", "fx:stoke", "relic:contagion"],
  "p-crystal2": ["fx:shatter", "relic:crystalBreak"],
  "p-forge2": ["fx:summon:grapple", "fx:summon:repulsor", "fx:summon:aegis"],
  "p-rift2": ["fx:portal", "fx:impact", "relic:riftUsed"],
  "p-entropy2": ["fx:fracturedmg", "relic:disintegrate"],
  "p-void2": ["relic:voidFall", "relic:bump"],
  "p-echo2": ["fx:echo", "relic:ghostPlayed", "relic:zeroCost"],
  "p-eye2": ["fx:charm", "relic:charmed", "relic:stunned"],
  "p-hunger2": ["fx:feast", "fx:corrupt"],
  "p-forge3": ["fx:summon:mender", "fx:repair"],
  "p-tools": ["fx:move", "fx:tutor", "fx:empower", "relic:consumable"],
  "p-ruses": ["fx:weaken", "fx:spikes"],
  "p-greed": ["fx:plunder"],
  "p-convert": ["relic:terrainMade"],
  "p-tide2": ["fx:undertow"],
  "p-sap2": ["fx:harvest"],
  "p-blood2": ["fx:transfuse"],
  "p-thunder2": ["fx:discharge"],
  "p-rust2": ["fx:dissolve"],
  "p-shadow2": ["fx:ambush"],
  "p-choir2": ["fx:silence"],
  "p-moon2": ["fx:eclipse"],
  "p-chance2": ["fx:loaded"],
  "p-aim2": ["fx:recoil"],
  "p-rune2": ["fx:runeair"],
  "p-bastion3": ["fx:bulwark"],
  "p-ember3": ["fx:bomb"],
  "p-shadow3": ["fx:trap"],
  "p-greed3": ["fx:bribe"],
  "p-blood3": ["fx:wrath"],
  "p-sap3": ["fx:mend"],
  "p-dominion3": ["fx:mark"],
  "p-quake2": ["fx:aftershock"],
  "p-frost2": ["fx:icelance"],
  "p-pyro": ["terrain:ember", "enemy:pyro", "trait:pyrophore"],
  "p-blink": ["terrain:rift", "enemy:blinker", "trait:mirage"],
  "p-mines": ["trait:minelayer"],
  "p-kamikaze": ["enemy:kamikaze", "trait:explosive"],
  "p-leech": ["enemy:leech", "trait:regen"],
  "p-shover": ["enemy:shover", "trait:thorns"],
  "p-harpoon": ["enemy:harpooner", "trait:berserk"],
  "p-hexer": ["enemy:hexer", "trait:veiled"],
  "p-healer": ["enemy:healer", "trait:splitting"],
  "p-sanctum": ["terrain:sanctum"],
  "v-1": ["fx:replay", "relic:illusion"],
  "v-2": ["fx:execute", "fx:activate", "relic:reshuffle"],
  "v-3": ["fx:voidify", "relic:scale"],
  "v-4": ["fx:decay"],
  "v-5": ["fx:overclock"],
  "v-6": ["fx:inferno"],
}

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

export type Reveal = Unlockable

const itemOrder = (seed?: number) => seeded(REVEALS, seed, 0x9e37)
const trophyOrder = (seed?: number) => seeded(TROPHIES, seed, 0x7f4a)
export const revealOf = (id: string): Unlockable | undefined => REVEALS.find((r) => r.id === id) ?? TROPHIES.find((r) => r.id === id)
export const isTrophy = (id: string) => TROPHIES.some((r) => r.id === id)
export const revealAvailable = (unlocked: string[], r: Unlockable) => !r.aspect || aspectUnlockedIn(unlocked, r.aspect)

function pending(meta: OrderMeta, key: "nextReveal" | "nextTrophy", order: Reveal[]): Reveal | null {
  const ok = (r: Reveal) => !meta.unlocked.includes(r.id) && revealAvailable(meta.unlocked, r)
  const kept = order.find((r) => r.id === meta[key])
  if (kept && ok(kept)) return kept
  const r = order.find(ok) ?? null
  if (r) meta[key] = r.id
  else delete meta[key]
  return r
}

export const nextReveal = (meta: OrderMeta): Reveal | null => pending(meta, "nextReveal", itemOrder(meta.seed))
export const nextTrophy = (meta: OrderMeta): Reveal | null => pending(meta, "nextTrophy", trophyOrder(meta.seed))

export function applyVictory(meta: OrderMeta): string | null {
  const r = nextTrophy(meta)
  if (!r) return null
  meta.unlocked.push(r.id)
  nextTrophy(meta)
  return r.id
}

export const has = (unlocked: string[], id: string) => unlocked.includes(id)
export const fxUnlocked = (unlocked: string[], id: string, aspect: Aspect | "neutral") => (aspect === "neutral" || aspectUnlockedIn(unlocked, aspect)) && (!ADV_FX.has(id) || unlocked.includes(`fx:${id}`))
export const triggerUnlocked = (unlocked: string[], tr: Trigger | "passive") => tr === "passive" || !ADV_TRIGGERS.has(tr as Trigger) || unlocked.includes(`relic:${tr}`)
export const behaviorUnlocked = (unlocked: string[], b: Behavior) => BASE_BEHAVIORS.includes(b) || unlocked.includes(`enemy:${b}`)
export const traitUnlocked = (unlocked: string[], t: Trait) => BASE_TRAITS.includes(t) || unlocked.includes(`trait:${t}`)
export const terrainUnlocked = (unlocked: string[], t: Terrain) => BASE_TERRAINS.includes(t) || unlocked.includes(`terrain:${t}`)
export const aspectUnlockedIn = (unlocked: string[], a: Aspect) => BASE_ASPECT_LIST.includes(a) || unlocked.includes(`aspect:${a}`)

export function syncPacks(meta: { unlocked: string[] }): void {
  for (const [p, items] of Object.entries(LEGACY_PACKS)) if (meta.unlocked.includes(p)) for (const i of items) if (!meta.unlocked.includes(i)) meta.unlocked.push(i)
}

export const itemsDone = (unlocked: string[], list: Unlockable[] = REVEALS) => list.filter((r) => unlocked.includes(r.id)).length
export const itemsTotal = (list: Unlockable[] = REVEALS) => list.length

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
    meta.unlocked.push(r.id)
    out.push(r.id)
  }
  nextReveal(meta)
  return out
}
