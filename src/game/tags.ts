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
  heal: L("Soin", "Heal"),
  crystal: L("Cristal", "Crystal"),
  shatter: L("Éclats", "Shards"),
  combust: L("Combustion", "Combust"),
  move: L("Déplacement", "Move"),
  portal: L("Faille", "Rift"),
  impact: L("Impact", "Impact"),
  echo: L("Réplique", "Replica"),
  charm: L("Emprise", "Thrall"),
  feast: L("Festin", "Feast"),
  execute: L("Exécution", "Execute"),
  voidify: L("Gouffre", "Chasm"),
  ember: L("Brasier", "Pyre"),
  corrupt: L("Corruption", "Corruption"),
  lifesteal: L("Vol de vie", "Lifesteal"),
  chain: L("Chaîne", "Chain"),
  reveal: L("Démasque", "Unmask"),
  swap: L("Échange", "Swap"),
  empower: L("Puissance", "Power"),
  selfdmg: L("Sacrifice", "Sacrifice"),
  summon: L("Invocation", "Summon"),
}

const TARGET_TAGS: Record<string, Loc> = {
  self: L("Soi", "Self"),
  adjacent: L("Adjacent", "Adjacent"),
  line: L("Ligne", "Line"),
  ranged: L("Portée", "Range"),
  arc: L("Arc", "Arc"),
  beam: L("Rayon", "Beam"),
  nova: L("Nova", "Nova"),
  cell: L("Zone", "Area"),
  blink: L("Saut", "Blink"),
  dash: L("Charge", "Charge"),
}

const KIND_TAGS: Record<string, Loc> = {
  attack: L("Attaque", "Attack"),
  skill: L("Technique", "Skill"),
  move: L("Mouvement", "Movement"),
}

export const ALL_TAGS: string[] = [
  ...Object.keys(KIND_TAGS).map((k) => `kind:${k}`),
  ...Object.keys(FX_TAGS).map((k) => `fx:${k}`),
  ...Object.keys(TARGET_TAGS).map((k) => `tg:${k}`),
  ...Object.keys(ASPECT_LABEL)
    .filter((a) => a !== "neutral")
    .map((a) => `asp:${a}`),
  "cost0",
  "exhaust",
]

export function cardHasTag(card: Card, tag: string): boolean {
  const [type, val] = tag.split(":")
  switch (type) {
    case "kind":
      return card.kind === val
    case "fx":
      return card.effects.some((e) => e.k === val)
    case "tg":
      return card.target.kind === val
    case "asp":
      return card.aspect === val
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
    case "kind":
      return KIND_TAGS[val]?.[lang] ?? val
    case "fx":
      return FX_TAGS[val]?.[lang] ?? val
    case "tg":
      return TARGET_TAGS[val]?.[lang] ?? val
    case "asp":
      return lang === "fr" ? `carte ${ASPECT_LABEL[val as Aspect]?.fr ?? val}` : `${ASPECT_LABEL[val as Aspect]?.en ?? val} card`
    case "cost0":
      return lang === "fr" ? "carte à 0" : "0-cost card"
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
    const good = counts.filter(([tag, n]) => n >= 2 && n < pool.length && !(tag === "tg:self" && n > 4))
    const usable = good.length ? good : counts.filter(([, n]) => n >= 1 && n <= max)
    if (usable.length) {
      return rng.weighted(usable.map(([tag, n]) => [tag, (tag === `asp:${aspect}` ? 3 : 1) * (1 + Math.min(n, 4))] as const))
    }
  }
  const broad = ["kind:attack", "fx:block", "tg:adjacent", "kind:move"]
  if (aspect !== "neutral") broad.push(`asp:${aspect}`, `asp:${aspect}`)
  return rng.pick(broad)
}
