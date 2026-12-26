import type { Behavior, Loc, RunState, Tier } from "./types"

const L = (fr: string, en: string): Loc => ({ fr, en })

export const RESOURCE_IDS = ["scrap", "bone", "ichor", "ash", "dust"] as const
export type ResourceId = (typeof RESOURCE_IDS)[number]

export const RESOURCES: Record<ResourceId, { name: Loc; desc: Loc }> = {
  scrap: { name: L("Ferraille", "Scrap"), desc: L("Plaques de blindage et rouages arrachés aux carapaces et aux boucliers.", "Armor plates and cogs torn from shells and shields.") },
  bone: { name: L("Chitine", "Chitin"), desc: L("Carapace arrachée aux brutes et aux chargeurs xénos.", "Shell torn from xeno brutes and chargers.") },
  ichor: { name: L("Ichor", "Ichor"), desc: L("Le sang acide des psions et des invocateurs aliens.", "The acid blood of alien psions and summoners.") },
  ash: { name: L("Scorie", "Slag"), desc: L("Résidu de plasma des créatures de feu et des bombardiers.", "Plasma residue of fire creatures and bombers.") },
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
  key: { name: L("Carte d'accès", "Access card"), desc: L("Ouvre les conteneurs scellés sans danger.", "Opens sealed containers safely."), recipe: { scrap: 7, bone: 3 } },
  lantern: { name: L("Projecteur tactique", "Tactical floodlight"), desc: L("Éclaire ce que les IA oracles cachent. Ne s'use pas.", "Lights what oracle AIs hide. Never wears out."), recipe: { ash: 7, scrap: 7 } },
  vial: { name: L("Capsule d'échantillon", "Sample capsule"), desc: L("Prélève les fluides étranges des cuves et des couvées.", "Samples the strange fluids of vats and broods."), recipe: { dust: 3, scrap: 2 } },
  mask: { name: L("Masque de chitine", "Chitin mask"), desc: L("Les clones et les soldats te prennent pour l'un des leurs.", "Clones and troopers mistake you for one of their own."), recipe: { bone: 14 } },
  compass: { name: L("Navigateur quantique", "Quantum navigator"), desc: L("Il calcule l'autre côté des trous de ver.", "It plots the other side of wormholes."), recipe: { dust: 7, scrap: 7 } },
  heart: { name: L("Cœur de ruche", "Hive heart"), desc: L("Bat encore. Les IA déchues et les contrebandiers en raffolent.", "Still beating. Fallen AIs and smugglers crave it."), recipe: { ichor: 7, bone: 3 } },
  die: { name: L("Dé quantique", "Quantum die"), desc: L("Ne perd jamais aux jeux de hasard.", "Never loses at games of chance."), recipe: { bone: 7, dust: 4 } },
  chisel: { name: L("Graveur laser", "Laser engraver"), desc: L("Les graveurs et les ferrailleurs s'en servent pour des chefs-d'œuvre.", "Engravers and scrappers use it for masterpieces."), recipe: { bone: 7, scrap: 7 } },
  quiver: { name: L("Chargeur rapide", "Rapid magazine"), desc: L("Dans la Brèche, ton vaisseau frappe deux fois plus vite.", "In the Rift, your ship strikes twice as fast."), recipe: { scrap: 5, ash: 3 } },
  pouch: { name: L("Leurre de scorie", "Slag decoy"), desc: L("Masque ton odeur : dans les Galeries, les chasseurs aveugles te pistent bien plus lentement.", "Masks your scent: in the Galleries, the blind hunters track you far more slowly."), recipe: { ash: 5, bone: 2 } },
  powder: { name: L("Plasma instable", "Unstable plasma"), desc: L("Dans l'Arène, tes charges portent une case plus loin.", "In the Arena, your charges reach one tile further."), recipe: { ash: 4, dust: 3 } },
  anchor: { name: L("Ancre gravitationnelle", "Gravity anchor"), desc: L("Alourdit l'espace : dans la Dérive, les fragments dérivent bien plus lentement.", "Weighs down space: in the Drift, the fragments drift far more slowly."), recipe: { dust: 5, scrap: 3 } },
  seal: { name: L("Insigne du gardien", "Guardian's insignia"), desc: L("Arraché à un gardien vaincu. Les monolithes et les forges le reconnaissent.", "Torn from a defeated guardian. Monoliths and forges recognize it.") },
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
  archer: "scrap", guardian: "scrap", harpooner: "scrap", caller: "scrap",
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
