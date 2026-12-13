import type { Behavior, Loc, RunState, Tier } from "./types"

const L = (fr: string, en: string): Loc => ({ fr, en })

export const RESOURCE_IDS = ["scrap", "bone", "ichor", "ash", "dust"] as const
export type ResourceId = (typeof RESOURCE_IDS)[number]

export const RESOURCES: Record<ResourceId, { name: Loc; desc: Loc }> = {
  scrap: { name: L("Ferraille", "Scrap"), desc: L("Plaques et rouages arrachés aux carapaces et aux boucliers.", "Plates and cogs torn from shells and shields.") },
  bone: { name: L("Os", "Bone"), desc: L("Ce qui reste des brutes et des chargeurs.", "What remains of brutes and chargers.") },
  ichor: { name: L("Ichor", "Ichor"), desc: L("Le sang épais des sorciers et des invocateurs.", "The thick blood of hexers and summoners.") },
  ash: { name: L("Cendre", "Ash"), desc: L("Résidu tiède des créatures de feu et des bombardiers.", "Warm residue of fire creatures and bombers.") },
  dust: { name: L("Poussière stellaire", "Stardust"), desc: L("Elle s'échappe des créatures en antigravité et de celles qui clignent dans l'espace.", "It drifts off antigravity creatures and those that blink through space.") },
}

export const KEY_IDS = ["key", "lantern", "vial", "mask", "compass", "heart", "die", "chisel", "seal", "quiver", "pouch", "powder", "anchor"] as const
export type KeyId = (typeof KEY_IDS)[number]

export interface KeyDef {
  name: Loc
  desc: Loc
  recipe?: Partial<Record<ResourceId, number>>
}

export const CONSUMED_KEYS: readonly KeyId[] = ["key", "vial", "heart", "seal", "quiver", "pouch", "powder", "anchor"]

export const KEYS: Record<KeyId, KeyDef> = {
  key: { name: L("Clé rouillée", "Rusty key"), desc: L("Ouvre les coffres scellés sans danger.", "Opens sealed chests safely."), recipe: { scrap: 7, bone: 3 } },
  lantern: { name: L("Lanterne sourde", "Hooded lantern"), desc: L("Éclaire ce que les oracles cachent. Ne s'use pas.", "Lights what oracles hide. Never wears out."), recipe: { ash: 7, scrap: 7 } },
  vial: { name: L("Fiole vide", "Empty vial"), desc: L("Recueille les liquides étranges des bassins et des nids.", "Collects the strange liquids of pools and nests."), recipe: { dust: 3, scrap: 2 } },
  mask: { name: L("Masque d'os", "Bone mask"), desc: L("Les statues et les pèlerins te prennent pour l'un des leurs.", "Statues and pilgrims mistake you for one of their own."), recipe: { bone: 14 } },
  compass: { name: L("Boussole brisée", "Broken compass"), desc: L("Elle pointe vers l'autre côté des trous de ver.", "It points to the other side of wormholes."), recipe: { dust: 7, scrap: 7 } },
  heart: { name: L("Cœur d'ichor", "Ichor heart"), desc: L("Bat encore. Les ermites et les marchands en raffolent.", "Still beating. Hermits and merchants crave it."), recipe: { ichor: 7, bone: 3 } },
  die: { name: L("Dé pipé", "Loaded die"), desc: L("Ne perd jamais aux jeux de hasard.", "Never loses at games of chance."), recipe: { bone: 7, dust: 4 } },
  chisel: { name: L("Burin d'os", "Bone chisel"), desc: L("Les graveurs s'en servent pour des chefs-d'œuvre.", "Engravers use it for masterpieces."), recipe: { bone: 7, scrap: 7 } },
  quiver: { name: L("Carquois de ferraille", "Scrap quiver"), desc: L("Dans la Brèche, ton vaisseau frappe deux fois plus vite.", "In the Rift, your ship strikes twice as fast."), recipe: { scrap: 5, ash: 3 } },
  pouch: { name: L("Sachet de cendre", "Ash pouch"), desc: L("Masque ton odeur : dans les Galeries, les chasseurs aveugles te pistent bien plus lentement.", "Masks your scent: in the Galleries, the blind hunters track you far more slowly."), recipe: { ash: 5, bone: 2 } },
  powder: { name: L("Poudre noire", "Black powder"), desc: L("Dans l'Arène, tes charges portent une case plus loin.", "In the Arena, your charges reach one tile further."), recipe: { ash: 4, dust: 3 } },
  anchor: { name: L("Ancre de poussière", "Dust anchor"), desc: L("Alourdit l'espace : dans la Dérive, les fragments dérivent bien plus lentement.", "Weighs down space: in the Drift, the fragments drift far more slowly."), recipe: { dust: 5, scrap: 3 } },
  seal: { name: L("Sceau du gardien", "Guardian's seal"), desc: L("Arraché à un gardien vaincu. Les autels et les forges le reconnaissent.", "Torn from a defeated guardian. Altars and forges recognize it.") },
}

export const GEAR: Record<import("./types").ArcadeKind, KeyId> = { invaders: "quiver", maze: "pouch", bomber: "powder", rocks: "anchor" }

export interface Inventory {
  keys: KeyId[]
  res: Partial<Record<ResourceId, number>>
}

export function inventory(run: RunState): Inventory {
  run.inventory ??= { keys: [], res: {} }
  return run.inventory
}

export const hasKey = (run: RunState, k: KeyId) => inventory(run).keys.includes(k)

export function takeKey(run: RunState, k: KeyId): void {
  const inv = inventory(run)
  const i = inv.keys.indexOf(k)
  if (i >= 0) inv.keys.splice(i, 1)
}

export function addKey(run: RunState, k: KeyId): void {
  inventory(run).keys.push(k)
}

export function addRes(run: RunState, r: ResourceId, n: number): void {
  const inv = inventory(run)
  inv.res[r] = (inv.res[r] ?? 0) + n
}

export function canCraft(run: RunState, k: KeyId): boolean {
  const rec = KEYS[k].recipe
  if (!rec) return false
  const inv = inventory(run)
  if (!CONSUMED_KEYS.includes(k) && inv.keys.includes(k)) return false
  return (Object.keys(rec) as ResourceId[]).every((r) => (inv.res[r] ?? 0) >= rec[r]!)
}

export function craft(run: RunState, k: KeyId): boolean {
  if (!canCraft(run, k)) return false
  const rec = KEYS[k].recipe!
  const inv = inventory(run)
  for (const r of Object.keys(rec) as ResourceId[]) inv.res[r] = (inv.res[r] ?? 0) - rec[r]!
  inv.keys.push(k)
  return true
}

export const CRAFTABLE = KEY_IDS.filter((k) => KEYS[k].recipe)

const BEHAVIOR_RES: Partial<Record<Behavior, ResourceId>> = {
  brute: "bone", charger: "bone", shover: "bone", kamikaze: "ash",
  archer: "scrap", guardian: "scrap", harpooner: "scrap",
  mortar: "ash", pyro: "ash",
  summoner: "ichor", hexer: "ichor", leech: "ichor", healer: "ichor",
  blinker: "dust",
}

export function dropFor(behaviors: Behavior[], traits: string[], tier: Tier, roll: number): { res: ResourceId; n: number } | null {
  const chance = tier === "minion" ? 0.35 : tier === "normal" ? 0.75 : 1
  if (roll > chance) return null
  let res: ResourceId = BEHAVIOR_RES[behaviors[0]] ?? "scrap"
  if (traits.includes("flying") || traits.includes("mirage")) res = "dust"
  else if (traits.includes("shielded") && roll < 0.3) res = "scrap"
  const n = tier === "boss" ? 3 : tier === "elite" ? 2 : 1
  return { res, n }
}

export function resText(res: Partial<Record<ResourceId, number>>, lang: "fr" | "en"): string {
  return (Object.keys(res) as ResourceId[]).filter((r) => (res[r] ?? 0) > 0).map((r) => `${res[r]} ${RESOURCES[r].name[lang]}`).join(", ")
}
