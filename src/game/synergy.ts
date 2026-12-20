import type { Card, Passive } from "./types"
import { deckReactions } from "./reactions"

export type Need = "crystal" | "burn" | "fracture" | "ally" | "push" | "terrain" | "stun" | "hijack" | "temporal" | "exhaust" | "move" | "zero" | "spore" | "cloak" | "coolant" | "beam"

export function cardNeeds(card: Card): Need[] {
  const out = new Set<Need>()
  for (const e of card.effects) {
    if (e.k === "shatter") out.add("crystal")
    if (e.k === "combust" || e.k === "overheat") out.add("burn")
    if (e.k === "fracturedmg") out.add("fracture")
    if (e.k === "activate" || e.k === "repair") out.add("ally")
    if (e.k === "catalyze" || e.k === "hatch") out.add("spore")
    if (e.k === "ambush") out.add("cloak")
    if (e.k === "immerse") out.add("coolant")
    if (e.k === "geostrike") out.add("terrain")
    if (e.k === "focus" || e.k === "prism" || (e.k === "summon" && e.auto === "condenser")) out.add("beam")
  }
  return [...out]
}

export function cardProvides(card: Card): Need[] {
  const out = new Set<Need>()
  for (const e of card.effects) {
    if (e.k === "crystal") out.add("crystal").add("terrain")
    if (e.k === "burn" || e.k === "plasma") out.add("burn")
    if (e.k === "plasma" || e.k === "voidify" || e.k === "portal") out.add("terrain")
    if (e.k === "fracture") out.add("fracture")
    if (e.k === "summon") out.add("ally")
    if (e.k === "spore") out.add("spore").add("terrain")
    if (e.k === "cloak") out.add("cloak")
    if (e.k === "spill" || e.k === "coolshell") out.add("coolant").add("terrain")
    if (["trap", "bomb", "blackhole", "planet", "sanctify", "kindle", "pulsar", "prism"].includes(e.k)) out.add("terrain")
    if (e.k === "kindle") out.add("burn")
    if (e.k === "push" || e.k === "pull" || e.k === "impulse" || e.k === "magnet" || e.k === "centrifuge" || e.k === "siphon" || e.k === "planet") out.add("push")
    if (e.k === "stun") out.add("stun")
    if (e.k === "photon" || e.k === "dazzle") out.add("beam")
    if (e.k === "hijack") out.add("hijack")
    if (e.k === "echo" || e.k === "replay") out.add("temporal").add("exhaust").add("zero")
  }
  if (card.exhaust) out.add("exhaust")
  if (card.cost === 0) out.add("zero")
  if (card.target.kind === "blink" || card.target.kind === "dash" || card.effects.some((e) => e.k === "swap" || e.k === "recall")) out.add("move")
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

const PASSIVE_NEEDS: Partial<Record<Passive["trigger"], Need>> = {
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
  hijacked: "hijack",
  temporalPlayed: "temporal",
  exhaust: "exhaust",
  zeroCost: "zero",
}

export function passiveNeeds(r: Passive): Need | null {
  if (r.effect.k === "stat" && r.effect.stat === "automatonPower") return "ally"
  if (r.effect.k === "stat" && r.effect.stat === "burnBonus") return "burn"
  if (r.effect.k === "stat" && r.effect.stat === "bumpBonus") return "push"
  return PASSIVE_NEEDS[r.trigger] ?? null
}

export function passiveSupported(r: Passive, deck: Card[]): boolean {
  if (r.trigger === "reaction" && !deck.some((c) => deckReactions(c, deck).length)) return false
  const n = passiveNeeds(r)
  return !n || deckProvides(deck).has(n)
}
