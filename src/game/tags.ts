import { cardHasAspect } from "./types"
import type { Rng } from "../engine/rng"
import { ASPECT_LABEL } from "../gen/lexicon"
import type { Aspect, Card, Lang, Loc } from "./types"

const L = (fr: string, en: string): Loc => ({ fr, en })

const FX_TAGS: Record<string, Loc> = {
  block: L("Armure", "Block"),
  push: L("Repousse", "Push"),
  pull: L("Attire", "Pull"),
  burn: L("Brûlure", "Burn"),
  fracture: L("Fracture", "Fracture"),
  stun: L("Étourdit", "Stun"),
  draw: L("Pioche", "Draw"),
  energy: L("Énergie", "Energy"),
  heal: L("Réparation", "Repair"),
  crystal: L("Cristal", "Crystal"),
  shatter: L("Éclats", "Shards"),
  combust: L("Combustion", "Combust"),
  move: L("Déplacement", "Move"),
  portal: L("Trou de ver", "Wormhole"),
  impact: L("Impact", "Impact"),
  echo: L("Réplique", "Replica"),
  hijack: L("Piratage", "Hijack"),
  absorb: L("Absorption", "Absorb"),
  execute: L("Exécution", "Execute"),
  voidify: L("Trou noir", "Black hole"),
  plasma: L("Plasma", "Plasma"),
  corrupt: L("Corruption", "Corruption"),
  lifesteal: L("Vol de vie", "Lifesteal"),
  chain: L("Chaîne", "Chain"),
  decrypt: L("Décryptage", "Decrypt"),
  swap: L("Échange", "Swap"),
  empower: L("Puissance", "Power"),
  selfdmg: L("Sacrifice", "Sacrifice"),
  summon: L("Invocation", "Summon"),
  weaken: L("Affaiblit", "Weaken"),
  spikes: L("Charge réactive", "Reactive Charge"),
  plunder: L("Pille", "Plunder"),
  irradiate: L("Irradiation", "Irradiate"),
  meltdown: L("Fusion", "Meltdown"),
}

export const ARCHETYPE: Record<string, Loc> = {
  dephase: L("Déphasage", "Dephase"),
  jump: L("Téléportation", "Teleport"),
  charge: L("Ruée", "Rush"),
  attack: L("Attaque", "Attack"),
  defense: L("Défense", "Defense"),
  heal: L("Réparation", "Repair"),
  status: L("Statut", "Status"),
  control: L("Contrôle", "Control"),
  summon: L("Invocation", "Summon"),
  terrain: L("Terrain", "Terrain"),
  tactic: L("Tactique", "Tactic"),
}

const ARCH_GROUP: Record<string, string> = {
  summon: "summon", activate: "summon", repair: "summon",
  crystal: "summon", voidify: "terrain", plasma: "terrain", wormhole: "terrain",
  dmg: "attack", blockdmg: "attack", fracturedmg: "attack", combust: "attack", execute: "attack", impact: "attack", shatter: "attack",
  block: "defense",
  heal: "heal", lifesteal: "heal",
  burn: "status", fracture: "status", stun: "status", hijack: "status", decrypt: "status", overheat: "status",
  push: "control", pull: "control", swap: "control",
  immerse: "attack", redline: "attack", ambush: "attack", resonance: "attack", geostrike: "attack", planet: "attack", discharge: "attack", dissolve: "attack", hatch: "attack",
  phaseshield: "defense", cloak: "defense",
  bleed: "status", acid: "status", snare: "status",
  siphon: "control", silence: "control", pulsar: "terrain",
  spill: "terrain", coolshell: "terrain", spore: "terrain", catalyze: "terrain",
  transfuse: "heal", nanoheal: "heal",
  bifurcate: "attack", snipe: "attack", recoil: "attack", photon: "attack", dazzle: "attack", antimatter: "attack", escalate: "attack",
  superpose: "defense", focus: "tactic", prism: "terrain", persist: "defense", protect: "defense",
  lockon: "status", bribe: "control",
  trap: "terrain", bomb: "terrain", blackhole: "terrain", sanctify: "terrain", kindle: "terrain",
  tremor: "attack", ripple: "attack", quakeshell: "attack",
  chill: "status", cryolance: "attack",
  centrifuge: "control", magnet: "control", impulse: "control",
  ricochet: "attack", hunt: "attack", finale: "attack", retaliate: "attack", cover: "defense", conserve: "tactic", recycle: "tactic", breach: "attack",
  recall: "control",
  dephase: "defense",
  loot: "control", salvage: "control", arsenal: "attack", hoard: "attack",
}

export function archetypeKey(card: Card): string {
  if (card.effects.some((e) => e.k === "dephase")) return "dephase"
  if (card.target.kind === "blink") return "jump"
  if (card.target.kind === "dash" && card.effects[0]?.k !== "dmg") return "charge"
  return ARCH_GROUP[card.effects[0]?.k ?? ""] ?? "tactic"
}

export const ALL_TAGS: string[] = [
  ...Object.keys(ARCHETYPE).map((k) => `arc:${k}`),
  ...Object.keys(FX_TAGS).map((k) => `fx:${k}`),
  ...Object.keys(ASPECT_LABEL)
    .filter((a) => a !== "neutral")
    .map((a) => `asp:${a}`),
  "cost0",
  "exhaust",
]

export function cardHasTag(card: Card, tag: string): boolean {
  const [type, val] = tag.split(":")
  switch (type) {
    case "arc":
      return archetypeKey(card) === val
    case "kind":
      return card.kind === val
    case "fx":
      return card.effects.some((e) => e.k === val)
    case "tg":
      return card.target.kind === val
    case "asp":
      return cardHasAspect(card, val)
    case "cost0":
      return card.cost === 0
    case "exhaust":
      return !!card.exhaust
    default:
      return false
  }
}

export function tagLabel(tag: string, lang: Lang): string {
  const [type, val] = tag.split(":")
  switch (type) {
    case "arc":
      return ARCHETYPE[val]?.[lang] ?? val
    case "kind":
      return ARCHETYPE[val]?.[lang] ?? val
    case "fx":
      return FX_TAGS[val]?.[lang] ?? val
    case "asp":
      return ASPECT_LABEL[val as Aspect]?.[lang] ?? val
    case "cost0":
      return lang === "fr" ? "coût 0" : "0 cost"
    case "exhaust":
      return lang === "fr" ? "Épuisable" : "Exhaust"
    default:
      return tag
  }
}

const isTutor = (c: Card) => c.effects.some((e) => e.k === "tutor")

export function pickTutorTag(rng: Rng, deck: Card[] | undefined, aspect: Aspect | "neutral"): string {
  const pool = (deck ?? []).filter((c) => !isTutor(c))
  if (pool.length) {
    const counts = ALL_TAGS.map((tag) => [tag, pool.filter((c) => cardHasTag(c, tag)).length] as const)
    const max = Math.max(...counts.map(([, n]) => n))
    const good = counts.filter(([tag, n]) => n >= 2 && n < pool.length)
    const usable = good.length ? good : counts.filter(([, n]) => n >= 1 && n <= max)
    if (usable.length) {
      return rng.weighted(usable.map(([tag, n]) => [tag, (tag === `asp:${aspect}` ? 3 : 1) * (1 + Math.min(n, 4))] as const))
    }
  }
  const broad = ["arc:attack", "arc:defense", "fx:block"]
  if (aspect !== "neutral") broad.push(`asp:${aspect}`, `asp:${aspect}`)
  return rng.pick(broad)
}
