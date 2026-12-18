import type { Hex } from "../engine/hex"
import { neighbors } from "../engine/hex"
import { affectedCells, cellAt, surgeReady, unitAt } from "./combat"
import type { Card, CombatState, ReactionId } from "./types"

export type Element = "shock" | "coolant" | "fire" | "spore" | "crystal" | "bleed" | "fracture" | "corrode" | "lockon" | "cloak" | "snare" | "trap" | "bomb"

const FX_ELEMENTS: Record<string, Element[]> = {
  zap: ["shock"], static: ["shock"], overload: ["shock"], discharge: ["shock"], magnet: ["shock"],
  spill: ["coolant"], coolshell: ["coolant"], immerse: ["coolant"], siphon: ["coolant"], vectorcoolant: ["coolant"],
  burn: ["fire"], plasma: ["fire"], combust: ["fire"], overheat: ["fire"], meltdown: ["fire"], vectorfire: ["fire"],
  spore: ["spore"], catalyze: ["spore"], hatch: ["spore"],
  crystal: ["crystal"], shatter: ["crystal"],
  bleed: ["bleed"], bloodlet: ["bleed"],
  fracture: ["fracture"], irradiate: ["fracture"], tremor: ["fracture"],
  acid: ["corrode"], dissolve: ["corrode"],
  lockon: ["lockon"],
  cloak: ["cloak"], ambush: ["cloak"],
  snare: ["snare"], vectorearth: ["snare"],
  trap: ["trap"], bomb: ["bomb"],
}

const AUTO_ELEMENTS: Record<string, Element[]> = { coil: ["shock"], spring: ["coolant"], salamander: ["fire"], bramble: ["snare"], golem: ["crystal"] }

export const REACTION_PAIRS: [Element, Element, ReactionId][] = [
  ["shock", "coolant", "electrocute"],
  ["fire", "coolant", "steam"],
  ["fire", "spore", "sporeflare"],
  ["shock", "crystal", "prism"],
  ["fire", "bleed", "cauterize"],
  ["fracture", "corrode", "collapse"],
  ["trap", "bomb", "mine"],
  ["crystal", "fire", "moltenglass"],
  ["snare", "coolant", "quagmire"],
  ["cloak", "lockon", "stalker"],
]

export function cardElements(card: Card): Set<Element> {
  const out = new Set<Element>()
  for (const e of card.effects) {
    for (const el of FX_ELEMENTS[e.k] ?? []) out.add(el)
    if (e.k === "summon") for (const el of AUTO_ELEMENTS[e.auto] ?? []) out.add(el)
  }
  return out
}

export function cardReactions(card: Card): ReactionId[] {
  const els = cardElements(card)
  return REACTION_PAIRS.filter(([a, b]) => els.has(a) && els.has(b)).map(([, , id]) => id)
}

export function deckReactions(card: Card, deck: Card[]): ReactionId[] {
  const mine = cardElements(card)
  const theirs = new Set<Element>()
  for (const c of deck) if (c.uid !== card.uid) for (const el of cardElements(c)) theirs.add(el)
  const out: ReactionId[] = []
  for (const [a, b, id] of REACTION_PAIRS) {
    if ((mine.has(a) && theirs.has(b)) || (mine.has(b) && theirs.has(a))) if (!out.includes(id)) out.push(id)
  }
  return out
}

export function predictReactions(cs: CombatState, card: Card, tgt: Hex | null): ReactionId[] {
  const els = cardElements(card)
  if (surgeReady(cs, card)) els.add("shock")
  else els.delete("shock")
  if (!els.size) return []
  const cells = affectedCells(cs, card, tgt)
  const out = new Set<ReactionId>()
  for (const h of cells) {
    const cl = cellAt(cs, h)
    const u = unitAt(cs, h)
    const enemy = u && cs.enemies.includes(u) ? u : undefined
    if (els.has("shock") && enemy && cl?.t === "coolant") out.add("electrocute")
    if (els.has("shock") && enemy && neighbors(h).some((n) => cellAt(cs, n)?.t === "crystal")) out.add("prism")
    if (els.has("coolant") && cl?.t === "plasma") out.add("steam")
    if (els.has("fire") && cl?.t === "coolant") out.add("steam")
    if (els.has("fire") && enemy && (enemy.bleed ?? 0) > 0) out.add("cauterize")
    if (els.has("bleed") && enemy && enemy.burn > 0) out.add("cauterize")
    if (els.has("fracture") && enemy && (enemy.corrode ?? 0) > 0 && !enemy.collapsed) out.add("collapse")
    if (els.has("corrode") && enemy && enemy.fracture > 0 && !enemy.collapsed) out.add("collapse")
    if (els.has("snare") && enemy && cl?.t === "coolant") out.add("quagmire")
    if (els.has("lockon") && enemy && (cs.cloak ?? 0) > 0) out.add("stalker")
    if (els.has("cloak") && enemy && enemy.lockon) out.add("stalker")
  }
  return [...out]
}
