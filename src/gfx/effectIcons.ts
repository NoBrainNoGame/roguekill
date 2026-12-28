import { Rng } from "../engine/rng"
import { ART_OF, paintArt } from "./cardArt"

export type Shape = (x: number, y: number) => boolean

const H = 7

const between = (v: number, a: number, b: number) => v >= a && v <= b

export interface MissileSpec {
  top: number
  body: number
  nose: number
  fin: number
  warhead?: number
  ox?: number
}

export function missile(m: MissileSpec): Shape {
  const ox = m.ox ?? 0
  return (x0, y) => {
    const x = Math.abs(x0 - ox)
    const noseEnd = m.top + m.nose
    if (between(y, m.top, noseEnd - 1)) {
      const t = (y - m.top + 1) / m.nose
      const w = m.warhead ? m.body + m.warhead * Math.sin(t * Math.PI * 0.85) : m.body * t
      return x < Math.max(0.6, w)
    }
    if (between(y, noseEnd, 11)) {
      if (x < m.body) return true
      const fy = y - (11 - m.fin)
      return fy >= 0 && x < m.body + 0.4 + fy * 0.9 && x > m.body - 0.4 + fy * 0.55
    }
    if (y === 12) return x < Math.max(0.6, m.body - 0.6)
    if (y === 13) return x < 0.6
    return false
  }
}

export function miniRocket(ox: number, top: number): Shape {
  return (x0, y) => {
    const x = Math.abs(x0 - ox)
    if (y >= top && y <= top + 2) return x < 0.6
    if (y === top + 3) return x < 1.6
    return false
  }
}

const swarm = (rockets: [number, number][]): Shape => {
  const parts = rockets.map(([ox, top]) => miniRocket(ox, top))
  return (x, y) => parts.some((f) => f(x, y))
}

const NOVA_SWARM = swarm([[0, 0], [0, 5], [0, 9], [3.5, 2], [3.5, 7], [6.5, 4], [6.5, 9]])
const ARC_SWARM = swarm([[0, 4], [3.5, 1], [3.5, 7]])

const rangeMax = (r?: number | [number, number]) => (Array.isArray(r) ? r[1] : r ?? 0)

export function missileFor(kind?: string, range?: number | [number, number], radius = 0, twin = false): Shape {
  const r = rangeMax(range)
  if (twin) {
    const top = r >= 4 ? 2 : 4
    const a = missile({ top, body: 1, nose: 2, fin: 1, ox: 2 })
    const b = missile({ top: top + 2, body: 1, nose: 2, fin: 1, ox: 5 })
    return (x, y) => a(x, y) || b(x, y)
  }
  if (kind === "nova") return NOVA_SWARM
  if (kind === "arc") return ARC_SWARM
  if (radius > 0 || kind === "cell") return missile({ top: Math.max(0, 3 - Math.round(r / 2)), body: 1.6, nose: 4, fin: 3, warhead: 1 + radius })
  if (kind === "adjacent") return missile({ top: 5, body: 2.2, nose: 2, fin: 2 })
  if (kind === "line" || kind === "beam") return missile({ top: Math.max(0, 4 - r), body: 1, nose: 4, fin: 2 })
  if (kind === "ranged") return missile({ top: Math.max(0, 6 - r), body: 1.6, nose: 3, fin: 3 })
  return missile({ top: 3, body: 1.6, nose: 3, fin: 3 })
}

export const SHAPES: Record<string, Shape> = {
  blade: missileFor(),
  multi: missileFor(undefined, 3, 0, true),
  shield: (x, y) => between(y, 2, 12) && x < 5.5 - Math.max(0, y - 7) * 0.95 && !(between(y, 4, 9) && x < 0.6),
  heart: (x, y) => Math.hypot(x - 2.6, y - 4.6) < 2.7 || (y >= 4.6 && x < 5.4 - (y - 4.6) * 0.85),
  flame: (x, y) => (Math.hypot(x, y - 9) < 4.2 && !(Math.hypot(x, y - 10) < 1.6)) || (y < 9 && y > 1 && x < (y - 1) * 0.5),
  crack: (x, y) => x + Math.abs(y - 7) * 0.6 < 4.6 && !(Math.abs(x - Math.abs(((y * 3) % 5) - 2) * 0.5) < 0.6 && between(y, 3, 11)),
  pushArrows: (x, y) => between(y, 1, 12) && ((y - Math.floor(x)) % 5 === 0 || (y - Math.floor(x)) % 5 === 1) && x < 5,
  pullArrows: (x, y) => between(y, 1, 12) && ((y + Math.floor(x)) % 5 === 0 || (y + Math.floor(x)) % 5 === 1) && x < 5,
  star: (x, y) => {
    const dy = y - 6.5
    const d = Math.hypot(x, dy)
    return d < 6.2 && (x < 0.9 || Math.abs(dy) < 0.9 || Math.abs(x - Math.abs(dy)) < 0.8 || d < 2)
  },
  book: (x, y) => between(y, 2, 11) && x < 5.5 && (x < 0.6 || y === 2 || y === 11 || x > 4.6 || (y % 2 === 0 && x > 1.4 && x < 4)),
  wing: (x, y) => x > 0.8 && x < 6.8 && between(y, 1, 12) && y - 1 >= x * 0.9 - 1.5 && y - 1 <= x * 0.9 + 4.5 && !(Math.floor(y - x * 0.9) % 3 === 2 && x > 2.5),
  gear: (x, y) => {
    const d = Math.hypot(x, y - 6.5)
    const ang = Math.atan2(y - 6.5, x)
    return d > 1.6 && (d < 4.2 || (Math.cos(ang * 8) > 0.3 && d < 5.8))
  },
  crystal: (x, y) => x + Math.abs(y - 7) * 0.55 < 4.6 && !(x < 0.6 && between(y, 4, 10)),
  eye: (x, y) => Math.abs(y - 6.5) < 3.4 - x * 0.55 && !(Math.hypot(x, y - 6.5) < 1.3),
  bolt: (x, y) => (between(y, 1, 2) && x < 1.6) || (between(y, 3, 12) && x < 3.6 && !(x < 2.4 && between(y, 4, 11))) || (between(y, 6, 9) && x < 1.2 && (y === 6 || y === 8)),
  core: (x, y) => {
    const d = Math.hypot(x, y - 6.5)
    return (d < 5.6 && d > 3.9) || d < 1.9 || (Math.abs(y - 6.5) < 0.6 && x < 5.6)
  },
  spikes: (x, y) => (between(y, 2, 11) && x < 5.6 && (y < 3.6 || y > 9.4 || x > 4.2)) || (x < 1.6 && between(y, 2, 11)) || (between(y, 5.5, 7.5) && x < 5.6 && x > 2.2),
  coin: (x, y) => {
    const d = Math.hypot(x, y - 6.5)
    return (d < 5.3 && d > 3.8) || (x < 0.7 && between(y, 4, 9))
  },
  skull: (x, y) => (Math.hypot(x, y - 5) < 4.6 && !(Math.hypot(x - 2, y - 5) < 1.2)) || (between(y, 9, 11) && x < 3 && Math.floor(x) % 2 === 0),
  ring: (x, y) => {
    const d = Math.hypot(x, y - 6.5)
    return d > 2.6 && d < 5.6
  },
  portal: (x, y) => {
    const d = Math.hypot(x * 1.5, y - 6.5)
    return d > 2.2 && d < 6.4 && !(d > 4 && d < 4.8)
  },
  chain: (x, y) => [3, 7, 11].some((cy) => Math.abs(Math.hypot(x, (y - cy) * 1.3) - 2) < 0.8),
  dash: (x, y) => (between(y, 1, 12) && x < 1) || (between(y, 1, 5) && Math.abs(x - (5 - y)) < 1),
  burst: (x, y) => {
    const d = Math.hypot(x, y - 6.5)
    return d < 2.2 || (d < 6.5 && Math.cos(Math.atan2(y - 6.5, x) * 6) > 0.6)
  },
  drop: (x, y) => (Math.hypot(x, y - 8.5) < 4.2 || (y < 8.5 && y > 1 && x < (y - 1) * 0.45)) && !(Math.hypot(x - 1.5, y - 8) < 1),
  leaf: (x, y) => (Math.abs(x - (12 - y) * 0.25) < 3.2 - Math.abs(y - 6) * 0.45 && between(y, 1, 11)) || (x < 0.6 && between(y, 8, 13)),
  moon: (x, y) => Math.hypot(x, y - 6.5) < 5.6 && !(Math.hypot(x - 0, y - 4.5) < 4.2),
  note: (x, y) => (between(y, 1, 10) && Math.abs(x - 2.5) < 0.6) || (Math.hypot(x - 1, y - 10.5) < 1.9) || (between(y, 1, 3) && x > 2 && x < 5),
  hand: (x, y) => (between(y, 6, 12) && x < 3.5) || (between(y, 1, 6) && Math.floor(x) % 2 === 0 && x < 3.5),
}

const EFFECT_SHAPE: Record<string, string> = {
  dmg: "blade",
  blockdmg: "shield",
  fracturedmg: "crack",
  block: "shield",
  heal: "heart",
  lifesteal: "heart",
  burn: "flame",
  plasma: "flame",
  combust: "burst",
  overheat: "flame",
  meltdown: "flame",
  fracture: "crack",
  irradiate: "crack",
  push: "pushArrows",
  pull: "pullArrows",
  swap: "portal",
  stun: "star",
  draw: "book",
  tutor: "book",
  move: "wing",
  energy: "core",
  empower: "hand",
  summon: "gear",
  activate: "gear",
  repair: "gear",
  overclock: "gear",
  crystal: "crystal",
  shatter: "burst",
  hijack: "eye",
  decrypt: "eye",
  weaken: "crack",
  spikes: "spikes",
  plunder: "coin",
  execute: "skull",
  absorb: "skull",
  voidify: "ring",
  portal: "portal",
  impact: "burst",
  chain: "chain",
  echo: "chain",
  replay: "chain",
  corrupt: "skull",
  selfdmg: "heart",
  spill: "drop",
  coolshell: "drop",
  immerse: "drop",
  siphon: "pullArrows",
  spore: "leaf",
  catalyze: "leaf",
  hatch: "burst",
  snare: "chain",
  bleed: "drop",
  redline: "skull",
  transfuse: "heart",
  zap: "bolt",
  static: "bolt",
  overload: "bolt",
  discharge: "burst",
  acid: "drop",
  dissolve: "crack",
  cloak: "ring",
  ambush: "blade",
  resonance: "note",
  phaseshield: "note",
  crescendo: "note",
  warp: "wing",
  silence: "star",
  geostrike: "crack",
  planet: "orb",
  blackhole: "ring",
  pulsar: "burst",
  sanctify: "book",
  kindle: "flame",
  bifurcate: "coin",
  superpose: "coin",
  fluctuate: "gear",
  observe: "coin",
  snipe: "dash",
  recoil: "dash",
  photon: "blade",
  prism: "star",
  focus: "eye",
  dazzle: "star",
  antimatter: "ring",
  bribe: "coin",
  escalate: "blade",
  nanoheal: "heart",
  lockon: "eye",
  trap: "spikes",
  bomb: "burst",
  persist: "shield",
  protect: "shield",
  tremor: "crack",
  ripple: "crack",
  quakeshell: "boom",
  centrifuge: "pushArrows",
  magnet: "pullArrows",
  ricochet: "coin",
  impulse: "coin",
  hunt: "blade",
  finale: "burst",
  retaliate: "blade",
  cover: "shield",
  conserve: "core",
  recycle: "book",
  recall: "portal",
  breach: "crack",
  dephase: "wing",
  loot: "coin",
  salvage: "gear",
  arsenal: "blade",
  hoard: "coin",
  aftershock: "burst",
  chill: "crystal",
  cryolance: "blade",
}

const MINI: Record<string, string[]> = {
  blade: [".#.", ".#.", "#.#"],
  shield: ["###", "###", ".#."],
  heart: ["#.#", "###", ".#."],
  flame: [".#.", "###", "###"],
  crack: ["#..", ".#.", "#.#"],
  pushArrows: [".#.", "#.#", "..."],
  pullArrows: ["...", "#.#", ".#."],
  star: ["#.#", ".#.", "#.#"],
  book: ["###", "#.#", "###"],
  wing: ["..#", ".##", "###"],
  gear: ["#.#", ".#.", "#.#"],
  crystal: [".#.", "###", ".#."],
  eye: [".#.", "#.#", ".#."],
  bolt: [".##", ".#.", "##."],
  spikes: ["###", "###", "#.#"],
  coin: [".#.", "#.#", ".#."],
  skull: ["###", "#.#", ".#."],
  ring: ["###", "#.#", "###"],
  portal: ["#.#", "...", "#.#"],
  chain: ["#.#", "#.#", "#.#"],
  burst: ["#.#", ".#.", "#.#"],
  hand: ["#.#", "###", "###"],
  multi: ["#.#", "#.#", "###"],
  dash: ["#..", "##.", "#.."],
  drop: [".#.", "###", ".#."],
  leaf: [".##", "##.", "#.."],
  moon: ["##.", "#..", "##."],
  orb: [".#.", "###", "###"],
  core: ["#.#", "###", "#.#"],
  note: [".##", ".#.", "##."],
}

export const EFFECT_KEYS = Object.keys(EFFECT_SHAPE)

export function shapeOf(k: string): string {
  return EFFECT_SHAPE[k] ?? "burst"
}

export function mainShape(effects: string[], targetKind?: string): string {
  if (targetKind === "blink" && !effects.some((k) => k === "impact")) return "wing"
  if (targetKind === "dash") return "wing"
  if (!effects.length) return "burst"
  if (effects[0] === "dmg" && effects.filter((k) => k === "dmg").length > 1) return "multi"
  return shapeOf(effects[0])
}

export function miniGlyph(shape: string): string[] {
  return MINI[shape] ?? MINI.burst
}

export interface IconCell {
  x: number
  y: number
  c: "paper" | "accent" | "shadow" | "dim" | "ink"
}

const ASPECT_TEXTURE: Record<string, { accent: number; holes?: number; ghost?: boolean; core?: boolean }> = {
  gravitics: { accent: 0.1, core: true },
  plasma: { accent: 0.35 },
  refraction: { accent: 0.2 },
  fission: { accent: 0.12, holes: 0.12 },
  chrono: { accent: 0.12, ghost: true },
  psionics: { accent: 0.2 },
  predation: { accent: 0.25, holes: 0.05 },
  robotics: { accent: 0.15 },
  neutral: { accent: 0.12 },
  hydraulics: { accent: 0.3 },
  biotech: { accent: 0.25 },
  hemotech: { accent: 0.3, holes: 0.04 },
  ionics: { accent: 0.3 },
  stealth: { accent: 0.08, ghost: true },
  frequency: { accent: 0.2 },
  terraforming: { accent: 0.15, core: true },
  quantum: { accent: 0.3 },
  ballistics: { accent: 0.15 },
  photonics: { accent: 0.35, core: true },
  tectonics: { accent: 0.2, holes: 0.06 },
  cryogenics: { accent: 0.2, core: true },
}

export function effectIconCells(seed: number, aspect: string, effects: string[], targetKind?: string, size = 14, range?: number | [number, number], radius?: number): IconCell[] {
  const rng = new Rng(seed)
  const tex = ASPECT_TEXTURE[aspect] ?? ASPECT_TEXTURE.neutral
  const main = mainShape(effects, targetKind)
  const shape = main === "blade" || main === "multi" ? missileFor(targetKind, range, radius, main === "multi") : (SHAPES[main] ?? SHAPES.burst)
  const half = size / 2
  const grid = new Map<string, IconCell["c"]>()
  const put = (x: number, y: number, c: IconCell["c"]) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return
    grid.set(`${x},${y}`, c)
  }
  const art = size === 14 && targetKind !== "blink" && targetKind !== "dash" && effects[0] ? (targetKind === "beam" && effects[0] === "dmg" ? "laser" : ART_OF[effects[0]]) : undefined
  if (!(art && paintArt(art, seed, put))) {
    const yOff = rng.int(0, 1) - (size > 12 ? 0 : 1)
    const mask = new Set<string>()
    for (let y = 0; y < size; y++)
      for (let x = 0; x < half; x++) {
        if (!shape(half - 1 - x + 0.5, y - yOff)) continue
        if (tex.holes && rng.chance(tex.holes)) continue
        mask.add(`${x},${y}`)
        mask.add(`${size - 1 - x},${y}`)
      }
    const has = (x: number, y: number) => mask.has(`${x},${y}`)
    for (const k of mask) {
      const [x, y] = k.split(",").map(Number)
      const lit = !has(x - 1, y) || !has(x, y - 1)
      const dark = !has(x + 1, y) || !has(x, y + 1)
      put(x, y, lit && !dark ? "paper" : dark && !lit ? "dim" : x < half ? "paper" : "accent")
    }
  }
  if (tex.core) {
    put(half - 1, Math.floor(size / 2), "ink")
    put(half, Math.floor(size / 2), "ink")
  }
  if (tex.ghost) {
    for (const [k, c] of [...grid]) {
      const [x, y] = k.split(",").map(Number)
      if (c !== "ink" && !grid.has(`${x + 1},${y + 1}`) && rng.chance(0.5)) put(x + 1, y + 1, "dim")
    }
  }
  const riders = effects.slice(1, 4)
  const spots: [number, number, boolean][] = [
    [0, 0, false],
    [size - 3, 0, true],
    [0, size - 3, false],
  ]
  riders.forEach((k, i) => {
    const g = miniGlyph(shapeOf(k))
    const [ox, oy, flip] = spots[i]
    g.forEach((row, gy) =>
      [...row].forEach((ch, gx) => {
        if (ch !== "#") return
        put(ox + (flip ? 2 - gx : gx), oy + gy, "accent")
      }),
    )
  })
  return [...grid].map(([k, c]) => {
    const [x, y] = k.split(",").map(Number)
    return { x, y, c }
  })
}

const TRIGGER_FRAME: Record<string, string> = {
  combatStart: "sun",
  turnStart: "ring",
  turnEnd: "ring",
  kill: "diamond",
  damaged: "shieldFrame",
  healed: "shieldFrame",
  move: "chevron",
  push: "chevron",
  bump: "chevron",
  riftUsed: "chevron",
  pulse: "diamond",
  cardsPlayed: "square",
  aspectPlayed: "square",
  temporalPlayed: "square",
  displaced: "chevron",
  reaction: "gem",
  zeroCost: "square",
  always: "gem",
}

export function passiveFrame(trigger: string): Shape {
  const f = TRIGGER_FRAME[trigger] ?? "ring"
  const c = 5.5
  return (x, y) => {
    const dy = y - c
    const d = Math.hypot(x, dy)
    switch (f) {
      case "sun":
        return (d > 3.6 && d < 4.8) || (d >= 4.8 && d < 6 && Math.cos(Math.atan2(dy, x) * 8) > 0.6)
      case "diamond":
        return x + Math.abs(dy) < 5.8 && x + Math.abs(dy) > 4.2
      case "shieldFrame":
        return between(y, 0, 11) && x < 5.6 - Math.max(0, y - 6) * 0.9 && !(x < 4.2 - Math.max(0, y - 6) * 0.9 && between(y, 2, 9))
      case "chevron":
        return (Math.abs(x - Math.abs(dy) * 0.4 - 3.6) < 1 && Math.abs(dy) < 5.5) || (Math.abs(dy) > 4.4 && Math.abs(dy) < 5.6 && x < 4)
      case "square":
        return (x < 5.6 && Math.abs(dy) < 5.6) && !(x < 4.4 && Math.abs(dy) < 4.4)
      case "gem":
        return x * 0.9 + Math.abs(dy) * 0.7 < 5 && !(x * 0.9 + Math.abs(dy) * 0.7 < 3.4)
      default:
        return d > 4 && d < 5.6
    }
  }
}

export function passivePayloadShape(k: string, stat?: string): string {
  if (k === "stat") {
    const m: Record<string, string> = { maxEnergy: "core", handSize: "book", freeMoves: "wing", hasteMoves: "wing", attackBonus: "blade", blockBonus: "shield", goldBonus: "coin", burnBonus: "flame", startBlock: "shield", backstabBonus: "blade", healBonus: "heart", lootBonus: "coin", doorChoices: "veiled" }
    return m[stat ?? ""] ?? "star"
  }
  const m: Record<string, string> = {
    block: "shield",
    draw: "book",
    nextDraw: "book",
    energy: "core",
    storeEnergy: "core",
    dmgAdjacent: "burst",
    dmgRandom: "blade",
    burnRandom: "flame",
    burnAll: "flame",
    fractureRandom: "crack",
    fractureAll: "crack",
    heal: "heart",
    thorns: "spikes",
    absorb: "skull",
    empower: "hand",
    moves: "wing",
    gold: "coin",
    afflict: "spikes",
  }
  return m[k] ?? "star"
}

export function potionShape(effects: string[], targetKind?: string): "round" | "tall" | "square" | "bomb" | "vial" {
  if (effects.includes("burn") || (targetKind === "cell" && effects.includes("dmg"))) return "bomb"
  if (effects.includes("heal")) return "round"
  if (effects.includes("energy") || effects.includes("draw")) return "tall"
  if (effects.includes("block")) return "square"
  return "vial"
}

export const ICON_H = H
