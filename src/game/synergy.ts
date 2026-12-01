import type { Card, Relic } from "./types"

export type Need = "crystal" | "burn" | "fracture" | "ally" | "push" | "terrain" | "stun" | "charm" | "ghost" | "exhaust" | "move" | "zero" | "seed" | "veil" | "water"

export function cardNeeds(card: Card): Need[] {
  const out = new Set<Need>()
  for (const e of card.effects) {
    if (e.k === "shatter") out.add("crystal")
    if (e.k === "combust" || e.k === "stoke") out.add("burn")
    if (e.k === "fracturedmg") out.add("fracture")
    if (e.k === "activate" || e.k === "repair") out.add("ally")
    if (e.k === "nurture" || e.k === "harvest") out.add("seed")
    if (e.k === "ambush") out.add("veil")
    if (e.k === "drown") out.add("water")
  }
  return [...out]
}

export function cardProvides(card: Card): Need[] {
  const out = new Set<Need>()
  for (const e of card.effects) {
    if (e.k === "crystal") out.add("crystal").add("terrain")
    if (e.k === "burn" || e.k === "ember") out.add("burn")
    if (e.k === "ember" || e.k === "voidify" || e.k === "portal") out.add("terrain")
    if (e.k === "fracture") out.add("fracture")
    if (e.k === "summon") out.add("ally")
    if (e.k === "sow") out.add("seed").add("terrain")
    if (e.k === "vanish") out.add("veil")
    if (e.k === "flood") out.add("water").add("terrain")
    if (e.k === "trap" || e.k === "bomb") out.add("terrain")
    if (e.k === "push" || e.k === "pull" || e.k === "dice" || e.k === "magnet" || e.k === "waltz" || e.k === "runeair" || e.k === "undertow" || e.k === "moontide") out.add("push")
    if (e.k === "runefire") out.add("burn").add("terrain")
    if (e.k === "runewater") out.add("water").add("terrain")
    if (e.k === "stun") out.add("stun")
    if (e.k === "charm") out.add("charm")
    if (e.k === "echo" || e.k === "replay") out.add("ghost").add("exhaust").add("zero")
  }
  if (card.exhaust) out.add("exhaust")
  if (card.cost === 0) out.add("zero")
  if (card.target.kind === "blink" || card.target.kind === "dash" || card.effects.some((e) => e.k === "swap" || e.k === "rewind")) out.add("move")
  return [...out]
}

export function deckProvides(deck: Card[], except?: Card): Set<Need> {
  const out = new Set<Need>()
  for (const c of deck) if (c !== except) for (const p of cardProvides(c)) out.add(p)
  return out
}

export function cardSupported(card: Card, deck: Card[]): boolean {
  const needs = cardNeeds(card)
  if (!needs.length) return true
  const have = deckProvides(deck, card)
  return needs.every((n) => have.has(n))
}

const RELIC_NEEDS: Partial<Record<Relic["trigger"], Need>> = {
  crystalBreak: "crystal",
  burnTick: "burn",
  contagion: "burn",
  disintegrate: "fracture",
  summoned: "ally",
  push: "push",
  bump: "push",
  voidFall: "push",
  displaced: "push",
  terrainMade: "terrain",
  stunned: "stun",
  charmed: "charm",
  ghostPlayed: "ghost",
  exhaust: "exhaust",
  zeroCost: "zero",
}

export function relicNeeds(r: Relic): Need | null {
  if (r.effect.k === "stat" && r.effect.stat === "automatonPower") return "ally"
  if (r.effect.k === "stat" && r.effect.stat === "burnBonus") return "burn"
  if (r.effect.k === "stat" && r.effect.stat === "bumpBonus") return "push"
  return RELIC_NEEDS[r.trigger] ?? null
}

export function relicSupported(r: Relic, deck: Card[]): boolean {
  const n = relicNeeds(r)
  return !n || deckProvides(deck).has(n)
}
