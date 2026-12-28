import { Rng } from "../engine/rng"
import { pickTutorTag } from "../game/tags"
import { AUTO } from "../game/automata"
import { cardNeeds, cardProvides, type Need } from "../game/synergy"
import { ALL_ASPECTS } from "../game/types"
import type { Aspect, AutoKind, Card, CardKind, Effect, Rarity, Targeting } from "../game/types"

type ScalKey =
  | "dmg"
  | "block"
  | "burn"
  | "fracture"
  | "push"
  | "pull"
  | "draw"
  | "heal"
  | "chain"
  | "energy"
  | "fracturedmg"
  | "empower"
  | "tutor"
  | "summon"
  | "repair"
  | "shatter"
  | "combust"
  | "overheat"
  | "impact"
  | "execute"
  | "move"
  | "weaken"
  | "spikes"
  | "plunder"
  | "irradiate"
  | "overclock"
  | "immerse"
  | "siphon"
  | "catalyze"
  | "hatch"
  | "bleed"
  | "redline"
  | "zap"
  | "discharge"
  | "acid"
  | "cloak"
  | "ambush"
  | "resonance"
  | "phaseshield"
  | "geostrike"
  | "planet"
  | "kindle"
  | "tremor"
  | "ripple"
  | "quakeshell"
  | "aftershock"
  | "snipe"
  | "recoil"
  | "photon"
  | "focus"
  | "dazzle"
  | "antimatter"
  | "escalate"
  | "nanoheal"
  | "lockon"
  | "centrifuge"
  | "magnet"
  | "ricochet"
  | "hunt"
  | "finale"
  | "retaliate"
  | "cover"
  | "recycle"
  | "arsenal"
  | "hoard"
  | "chill"
  | "cryolance"
  | "dissolve"
  | "spill"
  | "coolshell"

interface Scal {
  s: ScalKey
  w: number
  min?: number
  max?: number
  hits?: [number, number]
  auto?: AutoKind
}

export type FxSpec = Scal | { fixed: Effect }

interface Tpl {
  id: string
  aspect: Aspect | "neutral"
  kind: CardKind
  costs: number[]
  target: (rng: Rng) => Targeting
  fx: (rng: Rng) => FxSpec[]
  exhaust?: number
  minRarity?: Rarity
  aspects?: Aspect[]
}

const BASE: Record<number, number> = { 0: 4, 1: 7.5, 2: 12, 3: 16 }
const RARITY_MULT: Record<Rarity, number> = { common: 1, rare: 1.3, epic: 1.65, legendary: 2.1, cosmic: 2.65 }

const UNIT_EFFECTS = new Set(["chill", "cryolance", "dmg", "burn", "fracture", "push", "pull", "stun", "fracturedmg", "swap", "combust", "hijack", "execute", "weaken", "meltdown", "immerse", "bleed", "redline", "discharge", "acid", "dissolve", "spill", "coolshell", "snare", "ambush", "resonance", "geostrike", "bifurcate", "snipe", "recoil", "photon", "dazzle", "antimatter", "bribe", "escalate", "lockon", "tremor", "ripple", "quakeshell", "magnet", "ricochet", "hunt", "finale", "retaliate", "impulse", "breach", "arsenal", "hoard"])

function targetMult(t: Targeting): number {
  switch (t.kind) {
    case "self":
    case "adjacent":
    case "blink":
      return 1
    case "line":
      return 1.15
    case "ranged":
      return 1.25 + 0.04 * (t.range ?? 3)
    case "arc":
      return 1.9
    case "beam":
      return 1.6
    case "nova":
      return 2.4
    case "cell":
      return t.radius ? 2.3 : 1.2
    case "dash":
      return 1.25
    case "photon":
      return 1.9
  }
}

function inherentCost(t: Targeting): number {
  if (t.kind === "blink") return 1.5 + 0.6 * (t.range ?? 2)
  if (t.kind === "dash") return 1 + 0.5 * (t.range ?? 2)
  return 0
}

export const UNIT_COST: Record<ScalKey, number> = {
  dmg: 1,
  block: 1,
  burn: 1.1,
  fracture: 1.4,
  push: 1.6,
  pull: 1.6,
  draw: 3.5,
  heal: 2,
  chain: 2.2,
  energy: 5,
  fracturedmg: 2.5,
  empower: 1.1,
  tutor: 4,
  summon: 1,
  repair: 0.8,
  shatter: 1.4,
  combust: 4,
  overheat: 2.2,
  impact: 1.5,
  execute: 0.55,
  move: 3,
  weaken: 1.3,
  spikes: 0.45,
  plunder: 0.6,
  irradiate: 3.2,
  overclock: 2.6,
  immerse: 1.35,
  siphon: 4,
  catalyze: 2.8,
  hatch: 1.5,
  bleed: 1.15,
  redline: 1.05,
  zap: 2.1,
  discharge: 3,
  acid: 1.45,
  cloak: 2.2,
  ambush: 1.3,
  resonance: 1.2,
  phaseshield: 1.15,
  geostrike: 1.3,
  planet: 2.2,
  kindle: 2.2,
  tremor: 1.2,
  ripple: 1.1,
  quakeshell: 2.4,
  aftershock: 1.6,
  snipe: 1.0,
  recoil: 1.5,
  photon: 1,
  focus: 2.2,
  dazzle: 1.25,
  antimatter: 0.75,
  escalate: 0.85,
  nanoheal: 2.05,
  lockon: 2.2,
  centrifuge: 1.5,
  magnet: 1.6,
  ricochet: 1.6,
  hunt: 1.25,
  finale: 1.15,
  retaliate: 1.15,
  cover: 1.2,
  recycle: 1.8,
  arsenal: 1.25,
  hoard: 1.2,
  chill: 2.2,
  cryolance: 1.4,
  dissolve: 1.35,
  spill: 1,
  coolshell: 1.1,
}

function fixedCost(e: Effect, t: Targeting): number {
  const m = UNIT_EFFECTS.has(e.k) ? targetMult(t) : 1
  switch (e.k) {
    case "activate":
      return 5
    case "stun":
      return 5 * m
    case "crystal":
      return t.kind === "nova" ? 9 : t.kind === "arc" ? 4.5 : 2
    case "voidify":
      return 8
    case "portal":
      return 3.5
    case "echo":
      return 4
    case "replay":
      return 5
    case "hijack":
      return 6.5 * e.n * m
    case "absorb":
      return 2
    case "plasma":
      return t.kind === "arc" ? 4 : 2.5
    case "selfdmg":
      return -1.5 * e.n
    case "corrupt":
      return -2 * e.n
    case "blockdmg":
      return 5
    case "decrypt":
      return 0.5
    case "swap":
      return 3
    case "meltdown":
      return 5.5 * m * ((e.x ?? 2) - 1)
    case "spill":
      return 3
    case "spore":
      return 2.5
    case "snare":
      return 4 * m
    case "transfuse":
      return 3
    case "overload":
      return 4 * ((e.x ?? 2) - 1)
    case "static":
      return 1.5
    case "crescendo":
      return 1.5
    case "warp":
      return 1.5
    case "silence":
      return 6
    case "blackhole":
      return 3.5
    case "pulsar":
      return 3
    case "sanctify":
      return 2
    case "prism":
      return 3
    case "fluctuate":
      return 6
    case "observe":
      return 2
    case "bribe":
      return 3
    case "trap":
      return 3
    case "bomb":
      return 3.5
    case "conserve":
      return 2.5
    case "persist":
      return 3
    case "protect":
      return 10 * e.n
    case "impulse":
      return UNIT_COST.push * e.n * 1.8 * m
    case "recall":
      return 2.5
    case "dephase":
      return 3
    case "zap":
      return 1.6 * e.n
    case "loot":
      return 1.2 * e.n
    case "salvage":
      return 1.6 * e.n
    case "lifesteal":
      return 2
    case "breach":
      return 2.5 * m
    case "bifurcate":
      return 3 * m
    case "superpose":
      return (UNIT_COST[e.up.k] * e.up.n + UNIT_COST[e.down.k] * e.down.n) / 2 + 0.5
    case "push":
    case "pull":
      return UNIT_COST.push * e.n * m
    case "draw":
      return UNIT_COST.draw * e.n
    case "energy":
      return UNIT_COST.energy * e.n
    case "block":
      return e.n
    case "dmg":
      return e.n * (e.hits ?? 1) * m
    default:
      return 0
  }
}

const S = (s: ScalKey, w: number, min?: number, max?: number, hits?: [number, number]): Scal => ({ s, w, min, max, hits })
const SUM = (auto: AutoKind, w = 1, min = 1, max?: number): Scal => ({ s: "summon", w, min, max, auto })
const F = (e: Effect): FxSpec => ({ fixed: e })

export const TEMPLATES: Tpl[] = [
  { id: "strike", aspect: "neutral", kind: "attack", costs: [1], target: () => ({ kind: "adjacent", needsEnemy: true }), fx: () => [S("dmg", 1)] },
  { id: "guard", aspect: "neutral", kind: "skill", costs: [1], target: () => ({ kind: "self" }), fx: () => [S("block", 1)] },
  { id: "step", aspect: "neutral", kind: "move", costs: [0, 1], target: (r) => ({ kind: "blink", range: r.int(2, 3) }), fx: (r) => (r.chance(0.5) ? [S("block", 1)] : [S("draw", 1, 1, 1)]) },
]

type TK = "self" | "adjacent" | "line" | "ranged" | "arc" | "nova" | "beam" | "area" | "dash" | "blink" | "empty" | "portal" | "snipe" | "phase" | "shell" | "photon" | "prismcell" | "condcell" | "anti"

export interface TargetSpec {
  kind: Targeting["kind"]
  range?: [number, number]
  radius?: number
  needsEnemy?: boolean
  needsEmpty?: boolean
}

const TK_SPEC: Record<TK, TargetSpec> = {
  self: { kind: "self" },
  adjacent: { kind: "adjacent", needsEnemy: true },
  line: { kind: "line", range: [3, 5], needsEnemy: true },
  ranged: { kind: "ranged", range: [2, 5], needsEnemy: true },
  arc: { kind: "arc" },
  nova: { kind: "nova" },
  beam: { kind: "beam", range: [3, 5] },
  area: { kind: "cell", range: [3, 4], radius: 1 },
  dash: { kind: "dash", range: [2, 4] },
  blink: { kind: "blink", range: [2, 4] },
  empty: { kind: "cell", range: [2, 3], needsEmpty: true },
  portal: { kind: "cell", range: [3, 5], needsEmpty: true },
  snipe: { kind: "cell", range: [4, 6], needsEnemy: true },
  phase: { kind: "blink", range: [0, 0] },
  shell: { kind: "cell", range: [3, 4] },
  photon: { kind: "photon" },
  prismcell: { kind: "cell", range: [4, 4], needsEmpty: true },
  condcell: { kind: "cell", range: [3, 3], needsEmpty: true },
  anti: { kind: "ranged", range: [4, 4], needsEnemy: true },
}
const UNIT_TK = new Set<TK>(["adjacent", "line", "ranged", "arc", "nova", "beam", "area", "dash", "snipe", "shell", "photon", "anti"])

export interface FxDef {
  id: string
  aspect: Aspect | "neutral"
  kind: CardKind
  main?: { targets: TK[]; specs: (r: Rng) => FxSpec[]; costs?: number[]; minRarity?: Rarity; exhaust?: number }
  rider?: { needs: "unit" | "any" | "dmg" | "power"; spec: (r: Rng) => FxSpec }
}

const UNIT_ALL: TK[] = ["adjacent", "line", "ranged", "arc", "nova", "beam", "area", "dash"]

const SUPERPOSITIONS: Effect[] = [
  { k: "superpose", up: { k: "block", n: 9 }, down: { k: "draw", n: 2 } },
  { k: "superpose", up: { k: "energy", n: 2 }, down: { k: "block", n: 5 } },
  { k: "superpose", up: { k: "draw", n: 3 }, down: { k: "energy", n: 1 } },
  { k: "superpose", up: { k: "heal", n: 6 }, down: { k: "block", n: 6 } },
  { k: "superpose", up: { k: "empower", n: 3 }, down: { k: "draw", n: 2 } },
  { k: "superpose", up: { k: "move", n: 3 }, down: { k: "block", n: 7 } },
]

export const FX_DEFS: FxDef[] = [
  { id: "dmg", aspect: "neutral", kind: "attack", main: { targets: UNIT_ALL, specs: () => [S("dmg", 1)] }, rider: { needs: "unit", spec: () => S("dmg", 0.4) } },
  { id: "block", aspect: "neutral", kind: "skill", main: { targets: ["self"], specs: () => [S("block", 1)] }, rider: { needs: "any", spec: () => S("block", 0.4) } },
  { id: "draw", aspect: "neutral", kind: "skill", main: { targets: ["self"], specs: () => [S("draw", 1, 1, 3)], costs: [0, 1] }, rider: { needs: "any", spec: () => S("draw", 0.35, 1, 1) } },
  { id: "move", aspect: "neutral", kind: "move", main: { targets: ["self"], specs: () => [S("move", 1, 1, 1), S("draw", 1, 0, 1)], costs: [1], minRarity: "epic" } },
  { id: "tutor", aspect: "neutral", kind: "skill", main: { targets: ["self"], specs: () => [S("tutor", 1, 1, 2)], costs: [0, 1] }, rider: { needs: "any", spec: () => S("tutor", 0.4, 1, 1) } },
  { id: "empower", aspect: "neutral", kind: "skill", main: { targets: ["self"], specs: () => [S("empower", 1, 2)], costs: [0, 1] }, rider: { needs: "any", spec: () => S("empower", 0.4, 1) } },
  { id: "weaken", aspect: "neutral", kind: "skill", main: { targets: ["adjacent", "ranged", "arc"], specs: () => [S("weaken", 0.7, 2), S("block", 0.3, 0)] }, rider: { needs: "unit", spec: () => S("weaken", 0.4, 1, 3) } },
  { id: "spikes", aspect: "neutral", kind: "skill", main: { targets: ["self"], specs: () => [S("spikes", 0.6, 2), S("block", 0.4, 0)] }, rider: { needs: "any", spec: () => S("spikes", 0.35, 1) } },
  { id: "plunder", aspect: "neutral", kind: "attack", rider: { needs: "dmg", spec: () => S("plunder", 0.3, 2, 6) } },
  { id: "push", aspect: "gravitics", kind: "attack", main: { targets: ["adjacent", "line", "nova", "arc"], specs: (r) => [S("dmg", 0.55), F({ k: "push", n: r.int(1, 3) })] }, rider: { needs: "unit", spec: (r) => F({ k: "push", n: r.int(1, 2) }) } },
  { id: "pull", aspect: "gravitics", kind: "skill", main: { targets: ["ranged", "line"], specs: (r) => [F({ k: "pull", n: r.int(1, 3) }), S("dmg", 1, 0)] }, rider: { needs: "unit", spec: () => F({ k: "pull", n: 1 }) } },
  { id: "voidify", aspect: "gravitics", kind: "skill", main: { targets: ["empty"], specs: () => [F({ k: "voidify" })], costs: [2, 3], minRarity: "rare", exhaust: 1 } },
  { id: "burn", aspect: "plasma", kind: "skill", main: { targets: ["ranged", "arc", "area", "nova", "adjacent"], specs: () => [S("burn", 1)] }, rider: { needs: "unit", spec: () => S("burn", 0.4) } },
  { id: "plasma", aspect: "plasma", kind: "skill", main: { targets: ["arc", "area"], specs: () => [F({ k: "plasma" }), S("burn", 1, 0)] } },
  { id: "combust", aspect: "plasma", kind: "attack", main: { targets: ["ranged", "adjacent"], specs: () => [S("combust", 1, 1, 2)] } },
  { id: "meltdown", aspect: "plasma", kind: "skill", main: { targets: ["ranged", "adjacent"], specs: (r) => [F({ k: "meltdown" }), S("burn", 1, r.int(0, 1))], costs: [1, 2], minRarity: "rare" } },
  { id: "overheat", aspect: "plasma", kind: "skill", main: { targets: ["self"], specs: () => [S("overheat", 0.7, 1), S("block", 0.3, 0)], costs: [0, 1] } },
  { id: "crystal", aspect: "refraction", kind: "skill", main: { targets: ["empty", "empty", "arc", "nova"], specs: (r) => [F(r.chance(0.5) ? { k: "crystal" } : { k: "crystal", v: r.pick(["heal", "block"] as const) })], costs: [0, 1] } },
  { id: "blockdmg", aspect: "refraction", kind: "attack", main: { targets: ["adjacent", "ranged", "line"], specs: () => [S("block", 1), F({ k: "blockdmg" })] } },
  { id: "shatter", aspect: "refraction", kind: "attack", main: { targets: ["self"], specs: () => [S("shatter", 0.6, 1), S("block", 0.4, 0)], costs: [0, 1] } },
  { id: "blink", aspect: "gravitics", kind: "move", main: { targets: ["blink"], specs: (r) => [r.chance(0.5) ? S("block", 1, 0) : S("draw", 1, 0, 2)], costs: [0, 1] } },
  { id: "swap", aspect: "gravitics", kind: "move", main: { targets: ["ranged"], specs: () => [F({ k: "swap" }), S("dmg", 1, 0)] } },
  { id: "dash", aspect: "gravitics", kind: "attack", main: { targets: ["dash"], specs: () => [S("dmg", 0.7), F({ k: "push", n: 1 })] } },
  { id: "portal", aspect: "gravitics", kind: "skill", main: { targets: ["portal"], specs: (r) => [F({ k: "portal" }), r.chance(0.5) ? S("block", 1, 0) : S("draw", 1, 0, 1)] } },
  { id: "impact", aspect: "gravitics", kind: "attack", main: { targets: ["blink"], specs: () => [S("impact", 1)] } },
  { id: "fracture", aspect: "fission", kind: "skill", main: { targets: ["ranged", "nova", "area", "adjacent"], specs: () => [S("fracture", 1, 1)] }, rider: { needs: "unit", spec: () => S("fracture", 0.5, 1) } },
  { id: "multihit", aspect: "fission", kind: "attack", main: { targets: ["adjacent", "dash"], specs: () => [S("dmg", 1, 1, undefined, [2, 4])] } },
  { id: "irradiate", aspect: "fission", kind: "skill", main: { targets: ["self"], specs: () => [S("irradiate", 1, 1, 3)], costs: [1, 2], minRarity: "rare" } },
  { id: "fracturedmg", aspect: "fission", kind: "attack", main: { targets: ["adjacent"], specs: () => [S("fracturedmg", 1, 1, 4)], minRarity: "rare" } },
  { id: "chain", aspect: "chrono", kind: "skill", rider: { needs: "power", spec: () => S("chain", 0.4, 1, 3) } },
  { id: "echo", aspect: "chrono", kind: "skill", rider: { needs: "any", spec: () => F({ k: "echo" }) } },
  { id: "replay", aspect: "chrono", kind: "skill", main: { targets: ["self"], specs: () => [F({ k: "replay" })], minRarity: "rare" } },
  ...(["turret", "drone", "decoy", "grapple", "repulsor", "aegis", "mender", "seismic"] as AutoKind[]).map(
    (a): FxDef => ({ id: `summon:${a}`, aspect: "robotics", kind: "skill", main: { targets: ["empty"], specs: () => [SUM(a, 1, a === "grapple" ? 2 : a === "decoy" ? 4 : 1, a === "grapple" ? 3 : undefined)], costs: a === "drone" || a === "decoy" ? [0, 1] : a === "mender" ? [2] : [1, 2] } }),
  ),
  ...([["clone", "chrono"], ["salamander", "plasma"], ["golem", "refraction"], ["bramble", "biotech"], ["leak", "hydraulics"], ["coil", "ionics"], ["shade", "stealth"], ["singularity", "gravitics"], ["totem", "tectonics"], ["relay", "frequency"]] as [AutoKind, Aspect][]).map(
    ([a, asp]): FxDef => ({ id: `summon:${a}`, aspect: asp, kind: "skill", main: { targets: ["empty"], specs: () => [SUM(a, 1, 1)], costs: a === "golem" || a === "totem" || a === "singularity" ? [2] : [1, 2] } }),
  ),
  { id: "loot", aspect: "predation", kind: "attack", rider: { needs: "dmg", spec: () => F({ k: "loot", n: 1 }) } },
  { id: "salvage", aspect: "predation", kind: "skill", main: { targets: ["self"], specs: (r) => [F({ k: "salvage", n: r.int(1, 2) }), r.chance(0.5) ? S("block", 1, 0) : S("draw", 1, 0, 1)], costs: [0, 1] } },
  { id: "arsenal", aspect: "predation", kind: "attack", main: { targets: ["adjacent", "ranged"], specs: () => [S("arsenal", 1)] } },
  { id: "hoard", aspect: "predation", kind: "attack", main: { targets: ["adjacent", "ranged", "arc"], specs: () => [S("hoard", 1)] } },
  { id: "dephase", aspect: "frequency", kind: "move", main: { targets: ["phase"], specs: () => [F({ k: "dephase" }), S("draw", 1, 0, 1)], costs: [0, 1] } },
  { id: "breach", aspect: "fission", kind: "attack", main: { targets: ["adjacent", "ranged", "line"], specs: () => [S("dmg", 1), F({ k: "breach" })] }, rider: { needs: "dmg", spec: () => F({ k: "breach" }) } },
  { id: "warp", aspect: "robotics", kind: "skill", main: { targets: ["empty"], specs: () => [F({ k: "warp" }), F({ k: "crescendo" }), S("block", 1, 0)], costs: [0, 1] } },
  { id: "forgetick", aspect: "robotics", kind: "skill", rider: { needs: "any", spec: () => F({ k: "crescendo" }) } },
  { id: "activate", aspect: "robotics", kind: "skill", main: { targets: ["self"], specs: () => [F({ k: "activate" }), S("block", 1, 0)] } },
  { id: "overclock", aspect: "robotics", kind: "skill", main: { targets: ["self"], specs: () => [S("overclock", 0.7, 1, 3), S("draw", 0.3, 0, 1)], costs: [0, 1] } },
  { id: "repair", aspect: "robotics", kind: "skill", main: { targets: ["self"], specs: () => [S("repair", 1, 2)], costs: [0] } },
  { id: "stun", aspect: "psionics", kind: "skill", main: { targets: ["ranged"], specs: () => [F({ k: "stun" }), S("dmg", 1, 0)], costs: [1, 2] } },
  { id: "decrypt", aspect: "psionics", kind: "skill", rider: { needs: "unit", spec: () => F({ k: "decrypt" }) } },
  { id: "energy", aspect: "psionics", kind: "skill", main: { targets: ["self"], specs: () => [F({ k: "energy", n: 1 }), S("draw", 1, 1, 2)], costs: [1] }, rider: { needs: "any", spec: () => F({ k: "energy", n: 1 }) } },
  { id: "hijack", aspect: "psionics", kind: "skill", main: { targets: ["ranged"], specs: () => [F({ k: "hijack", n: 1 }), S("draw", 1, 0, 1)], costs: [1, 2] } },
  { id: "lifesteal", aspect: "predation", kind: "attack", rider: { needs: "dmg", spec: () => F({ k: "lifesteal" }) } },
  { id: "selfdmg", aspect: "predation", kind: "skill", rider: { needs: "any", spec: (r) => F({ k: "selfdmg", n: r.int(2, 4) }) } },
  { id: "corrupt", aspect: "predation", kind: "skill", rider: { needs: "any", spec: (r) => F({ k: "corrupt", n: r.int(1, 2) }) } },
  { id: "absorb", aspect: "predation", kind: "attack", rider: { needs: "dmg", spec: () => F({ k: "absorb" }) } },
  { id: "spill", aspect: "hydraulics", kind: "skill", main: { targets: ["nova"], specs: () => [S("spill", 1)], costs: [1] } },
  { id: "coolshell", aspect: "hydraulics", kind: "skill", main: { targets: ["area"], specs: () => [S("coolshell", 1)], costs: [1, 2] } },
  { id: "immerse", aspect: "hydraulics", kind: "attack", main: { targets: ["adjacent", "ranged", "line"], specs: () => [S("immerse", 1)] } },
  { id: "siphon", aspect: "hydraulics", kind: "skill", main: { targets: ["self"], specs: () => [S("siphon", 0.6, 1, 2), S("block", 0.4, 0)], costs: [1, 2] } },
  { id: "wave", aspect: "hydraulics", kind: "attack", main: { targets: ["beam"], specs: (r) => [S("dmg", 0.6), F({ k: "push", n: r.int(1, 2) })] } },
  { id: "spore", aspect: "biotech", kind: "skill", main: { targets: ["empty"], specs: () => [F({ k: "spore" }), S("block", 1, 0)], costs: [0, 1] } },
  { id: "catalyze", aspect: "biotech", kind: "skill", main: { targets: ["self"], specs: () => [S("catalyze", 0.6, 1, 2), S("draw", 0.4, 0, 1)], costs: [0, 1] } },
  { id: "hatch", aspect: "biotech", kind: "attack", main: { targets: ["self"], specs: () => [S("hatch", 1, 1)], costs: [1, 2] } },
  { id: "snare", aspect: "biotech", kind: "skill", main: { targets: ["ranged", "adjacent"], specs: () => [F({ k: "snare" }), S("dmg", 1, 0)] }, rider: { needs: "unit", spec: () => F({ k: "snare" }) } },
  { id: "bloodlet", aspect: "hemotech", kind: "attack", main: { targets: ["adjacent", "arc", "dash"], specs: (r) => [S("dmg", 1), F({ k: "selfdmg", n: r.int(2, 4) })] } },
  { id: "bleed", aspect: "hemotech", kind: "skill", main: { targets: ["adjacent", "ranged", "arc"], specs: () => [S("bleed", 1, 1)] }, rider: { needs: "unit", spec: () => S("bleed", 0.4, 1) } },
  { id: "transfuse", aspect: "hemotech", kind: "skill", main: { targets: ["self"], specs: () => [S("block", 1), F({ k: "transfuse" })], costs: [0, 1] } },
  { id: "redline", aspect: "hemotech", kind: "attack", main: { targets: ["adjacent", "dash"], specs: () => [S("redline", 1)] } },
  { id: "zap", aspect: "ionics", kind: "attack", main: { targets: ["ranged", "line", "adjacent"], specs: (r) => [S("dmg", 1), F({ k: "zap", n: r.int(1, 2) })] }, rider: { needs: "dmg", spec: (r) => F({ k: "zap", n: r.int(1, 2) }) } },
  { id: "static", aspect: "ionics", kind: "skill", rider: { needs: "any", spec: () => F({ k: "static" }) } },
  { id: "overload", aspect: "ionics", kind: "skill", main: { targets: ["self"], specs: () => [F({ k: "overload" }), S("draw", 1, 0, 1)], costs: [0, 1] } },
  { id: "discharge", aspect: "ionics", kind: "attack", main: { targets: ["ranged", "adjacent"], specs: () => [S("discharge", 1, 1, 3)], costs: [1, 2], minRarity: "rare" } },
  { id: "acid", aspect: "fission", kind: "skill", main: { targets: ["ranged", "adjacent", "area", "arc"], specs: () => [S("acid", 0.6, 1, 3), S("dmg", 0.4, 0)] }, rider: { needs: "unit", spec: () => S("acid", 0.3, 1, 2) } },
  { id: "dissolve", aspect: "fission", kind: "attack", main: { targets: ["adjacent", "ranged"], specs: () => [S("dissolve", 1)] } },
  { id: "cloak", aspect: "stealth", kind: "skill", main: { targets: ["self"], specs: () => [S("cloak", 1, 1)], costs: [1] } },
  { id: "phasestep", aspect: "stealth", kind: "move", main: { targets: ["blink"], specs: () => [S("cloak", 1, 1)], costs: [1, 2] } },
  { id: "ambush", aspect: "stealth", kind: "attack", main: { targets: ["adjacent", "dash"], specs: () => [S("ambush", 1)] } },
  { id: "resonance", aspect: "frequency", kind: "attack", main: { targets: ["adjacent", "ranged", "arc"], specs: () => [S("resonance", 1)] } },
  { id: "phaseshield", aspect: "frequency", kind: "skill", main: { targets: ["self"], specs: () => [S("phaseshield", 1)] } },
  { id: "crescendo", aspect: "frequency", kind: "skill", rider: { needs: "any", spec: () => F({ k: "crescendo" }) } },
  { id: "silence", aspect: "frequency", kind: "skill", main: { targets: ["nova"], specs: () => [F({ k: "silence" }), S("block", 1, 0)], costs: [1, 2] } },
  { id: "geostrike", aspect: "terraforming", kind: "attack", main: { targets: ["adjacent", "ranged", "line"], specs: () => [S("geostrike", 1)] } },
  { id: "planet", aspect: "terraforming", kind: "attack", main: { targets: ["empty", "portal"], specs: () => [S("planet", 1, 1)], costs: [1, 2] } },
  { id: "blackhole", aspect: "terraforming", kind: "skill", main: { targets: ["empty", "portal"], specs: () => [F({ k: "blackhole" }), S("draw", 1, 0, 1)], costs: [1, 2] } },
  { id: "kindle", aspect: "terraforming", kind: "skill", main: { targets: ["empty", "portal"], specs: () => [S("kindle", 1, 1)], costs: [1] } },
  { id: "sanctify", aspect: "terraforming", kind: "skill", main: { targets: ["empty"], specs: () => [F({ k: "sanctify" }), S("draw", 1, 0, 1)], costs: [0, 1] } },
  { id: "pulsar", aspect: "terraforming", kind: "skill", main: { targets: ["portal"], specs: () => [F({ k: "pulsar" })], costs: [1, 2], minRarity: "rare" } },
  { id: "bifurcate", aspect: "quantum", kind: "attack", main: { targets: ["adjacent", "ranged", "arc"], specs: () => [S("dmg", 0.8), F({ k: "bifurcate" })] }, rider: { needs: "dmg", spec: () => F({ k: "bifurcate" }) } },
  { id: "superpose", aspect: "quantum", kind: "skill", main: { targets: ["self"], specs: (rng) => [F(rng.pick(SUPERPOSITIONS))] } },
  { id: "fluctuate", aspect: "quantum", kind: "skill", main: { targets: ["self"], specs: () => [F({ k: "fluctuate" })], costs: [1] } },
  { id: "observe", aspect: "quantum", kind: "skill", rider: { needs: "any", spec: () => F({ k: "observe" }) } },
  { id: "snipe", aspect: "ballistics", kind: "attack", main: { targets: ["snipe"], specs: () => [S("snipe", 1)] } },
  { id: "pierce", aspect: "ballistics", kind: "attack", main: { targets: ["beam"], specs: () => [S("dmg", 1)] } },
  { id: "recoil", aspect: "ballistics", kind: "attack", main: { targets: ["ranged", "line"], specs: () => [S("recoil", 1)] } },
  { id: "photon", aspect: "photonics", kind: "attack", main: { targets: ["photon"], specs: () => [S("photon", 1)], costs: [1, 2] } },
  { id: "prism", aspect: "photonics", kind: "skill", main: { targets: ["prismcell"], specs: () => [F({ k: "prism" }), S("block", 1, 0)], costs: [1] } },
  { id: "summon:condenser", aspect: "photonics", kind: "skill", main: { targets: ["condcell"], specs: () => [SUM("condenser", 1, 1, 1)], costs: [1], minRarity: "rare" } },
  { id: "focus", aspect: "photonics", kind: "skill", main: { targets: ["self"], specs: () => [S("focus", 1, 1, 3)], costs: [0, 1] }, rider: { needs: "any", spec: () => S("focus", 0.3, 1, 1) } },
  { id: "dazzle", aspect: "photonics", kind: "attack", main: { targets: ["photon"], specs: () => [S("dazzle", 1)], costs: [1, 2], minRarity: "rare" } },
  { id: "antimatter", aspect: "neutral", kind: "attack", main: { targets: ["anti"], specs: () => [S("antimatter", 1)], costs: [0], minRarity: "rare" } },
  { id: "bribe", aspect: "predation", kind: "skill", main: { targets: ["ranged"], specs: () => [F({ k: "bribe" }), S("draw", 1, 0, 1)], costs: [0, 1] } },
  { id: "escalate", aspect: "hemotech", kind: "attack", main: { targets: ["adjacent", "arc"], specs: () => [S("escalate", 1)] } },
  { id: "nanoheal", aspect: "biotech", kind: "skill", main: { targets: ["self"], specs: () => [S("nanoheal", 1)], costs: [1] } },
  { id: "lockon", aspect: "psionics", kind: "skill", main: { targets: ["ranged"], specs: () => [S("lockon", 1, 1, 3), S("dmg", 1, 0)] }, rider: { needs: "unit", spec: () => S("lockon", 0.3, 1, 1) } },
  { id: "trap", aspect: "stealth", kind: "skill", main: { targets: ["empty"], specs: () => [F({ k: "trap" }), S("block", 1, 0)], costs: [0, 1] } },
  { id: "bomb", aspect: "plasma", kind: "skill", main: { targets: ["empty"], specs: () => [F({ k: "bomb" }), S("burn", 1, 0)], costs: [1] } },
  { id: "protect", aspect: "neutral", kind: "skill", main: { targets: ["self"], specs: () => [F({ k: "protect", n: 1 }), S("block", 1, 0)], costs: [2, 3], minRarity: "rare", exhaust: 1 } },
  { id: "conserve", aspect: "neutral", kind: "skill", main: { targets: ["self"], specs: (r) => [F({ k: "conserve" }), r.chance(0.5) ? S("block", 1, 0) : S("draw", 1, 0, 1)], costs: [0, 1] } },
  { id: "recycle", aspect: "neutral", kind: "skill", main: { targets: ["self"], specs: () => [S("recycle", 0.7, 1, 4), S("block", 0.3, 0)], costs: [0, 1] }, rider: { needs: "any", spec: () => S("recycle", 0.3, 1, 2) } },
  { id: "finale", aspect: "neutral", kind: "attack", main: { targets: ["adjacent", "ranged", "line"], specs: () => [S("finale", 1)], costs: [0, 1, 2] } },
  { id: "cover", aspect: "neutral", kind: "skill", main: { targets: ["self"], specs: () => [S("cover", 1)], costs: [1, 2] } },
  { id: "retaliate", aspect: "neutral", kind: "attack", main: { targets: ["adjacent", "ranged", "dash"], specs: () => [S("retaliate", 1)], costs: [1, 2] } },
  { id: "persist", aspect: "refraction", kind: "skill", main: { targets: ["self"], specs: () => [F({ k: "persist" }), S("block", 1, 2)], costs: [1, 2] } },
  { id: "seism", aspect: "tectonics", kind: "attack", main: { targets: ["nova", "area"], specs: () => [S("dmg", 1), F({ k: "push", n: 1 })] } },
  { id: "shockwave", aspect: "tectonics", kind: "attack", main: { targets: ["beam", "arc"], specs: () => [S("dmg", 1)] } },
  { id: "ripple", aspect: "tectonics", kind: "attack", main: { targets: ["nova"], specs: () => [S("ripple", 1)], costs: [1, 2] } },
  { id: "quakeshell", aspect: "tectonics", kind: "attack", main: { targets: ["shell"], specs: () => [S("quakeshell", 1)], costs: [2, 3] } },
  { id: "tremor", aspect: "tectonics", kind: "attack", main: { targets: ["arc", "nova", "area"], specs: () => [S("tremor", 1)] } },
  { id: "bulwark", aspect: "tectonics", kind: "skill", main: { targets: ["nova", "arc"], specs: () => [S("weaken", 0.55, 1), S("block", 0.45, 0)] } },
  { id: "aftershock", aspect: "tectonics", kind: "attack", rider: { needs: "dmg", spec: () => S("aftershock", 0.35, 1, 4) } },
  { id: "cryoray", aspect: "cryogenics", kind: "attack", main: { targets: ["ranged", "arc", "line"], specs: () => [S("dmg", 0.6), S("chill", 0.4, 1, 2)] }, rider: { needs: "unit", spec: () => S("chill", 0.35, 1, 1) } },
  { id: "blizzard", aspect: "cryogenics", kind: "skill", main: { targets: ["nova", "area"], specs: () => [S("chill", 1, 1, 2), S("block", 1, 0)], costs: [1, 2] } },
  { id: "cryolance", aspect: "cryogenics", kind: "attack", main: { targets: ["ranged", "line", "beam"], specs: () => [S("cryolance", 1)] } },
  { id: "centrifuge", aspect: "frequency", kind: "attack", main: { targets: ["self"], specs: () => [S("centrifuge", 1)], costs: [1, 2] } },
  { id: "magnet", aspect: "ionics", kind: "attack", main: { targets: ["ranged", "area"], specs: () => [S("magnet", 1)], costs: [1, 2] } },
  { id: "ricochet", aspect: "quantum", kind: "attack", main: { targets: ["ranged", "adjacent"], specs: () => [S("ricochet", 1)] } },
  { id: "impulse", aspect: "quantum", kind: "attack", main: { targets: ["adjacent", "line"], specs: () => [S("dmg", 1), F({ k: "impulse", n: 1 })] }, rider: { needs: "unit", spec: () => F({ k: "impulse", n: 1 }) } },
  { id: "hunt", aspect: "predation", kind: "attack", main: { targets: ["adjacent", "ranged", "dash"], specs: () => [S("hunt", 1)] } },
  { id: "recall", aspect: "chrono", kind: "move", main: { targets: ["self"], specs: (r) => [F({ k: "recall" }), r.chance(0.5) ? S("block", 1, 0) : S("draw", 1, 0, 1)], costs: [0, 1] } },
  { id: "acidpush", aspect: "fission", kind: "attack", main: { targets: ["adjacent", "line"], specs: (r) => [S("acid", 0.4, 1, 2), S("dmg", 0.6), F({ k: "push", n: r.int(1, 2) })] } },
  { id: "execute", aspect: "predation", kind: "attack", main: { targets: ["adjacent"], specs: () => [S("dmg", 0.45), S("execute", 0.55, 3)] } },
]

export const FX_BY_ID = Object.fromEntries(FX_DEFS.map((d) => [d.id, d]))

export interface TplDesc {
  id: string
  aspect: Aspect | "neutral"
  kind: CardKind
  costs: number[]
  target: TargetSpec
  fx: FxSpec[]
  exhaust?: number
  minRarity?: Rarity
  tk?: string
  aspects?: Aspect[]
}

function descToTpl(d: TplDesc): Tpl {
  return {
    id: d.id,
    aspect: d.aspect,
    aspects: d.aspects,
    kind: d.kind,
    costs: d.costs,
    exhaust: d.exhaust,
    minRarity: d.minRarity,
    target: (r) => {
      const t: Targeting = { kind: d.target.kind }
      if (d.target.range) t.range = r.int(d.target.range[0], d.target.range[1])
      if (d.target.radius) t.radius = d.target.radius
      if (d.target.needsEnemy) t.needsEnemy = true
      if (d.target.needsEmpty) t.needsEmpty = true
      return t
    },
    fx: () => d.fx.map((x) => JSON.parse(JSON.stringify(x))),
  }
}

const isSummonSpecs = (specs: FxSpec[]) => specs.some((x) => ("fixed" in x ? x.fixed.k === "crystal" : x.s === "summon"))

const specHasDmg = (specs: FxSpec[]) => specs.some((x) => ("fixed" in x ? x.fixed.k === "dmg" : x.s === "dmg" || x.s === "execute"))

const specHasBlock = (specs: FxSpec[]) => specs.some((x) => ("fixed" in x ? x.fixed.k === "block" : x.s === "block"))

function riderFits(d: FxDef, unit: boolean, specs: FxSpec[]): boolean {
  const n = d.rider?.needs
  if (!n) return false
  if (n === "any") return true
  if (n === "unit") return unit
  if (n === "dmg") return unit && specHasDmg(specs)
  return specHasDmg(specs) || specHasBlock(specs)
}

const hasChain = (specs: FxSpec[]) => specs.some((x) => ("fixed" in x ? x.fixed.k === "chain" : x.s === "chain"))

function chainRarity(specs: FxSpec[], base: Rarity | undefined): Rarity | undefined {
  if (!hasChain(specs) || !specHasDmg(specs) || !specHasBlock(specs)) return base
  return RARITY_ORDER.indexOf(base ?? "common") >= RARITY_ORDER.indexOf("rare") ? base : "rare"
}

function composeOne(rng: Rng, aspect: Aspect | "neutral", fxOk: (d: FxDef) => boolean, id: string): TplDesc | null {
  const own = FX_DEFS.filter((d) => d.aspect === aspect && fxOk(d))
  const neutral = FX_DEFS.filter((d) => d.aspect === "neutral" && fxOk(d))
  const ownMains = own.filter((d) => d.main)
  const ownRiders = own.filter((d) => d.rider)
  const neutralMains = neutral.filter((d) => d.main && (aspect === "neutral" || d.id !== "antimatter"))
  const mains = aspect === "neutral" ? neutralMains : [...ownMains, ...ownMains, ...(ownRiders.length ? neutralMains : [])]
  if (!mains.length) return null
  const main = rng.pick(mains)
  const tk = rng.pick(main.main!.targets)
  const target = TK_SPEC[tk]
  const specs = main.main!.specs(rng)
  const unit = UNIT_TK.has(tk)
  const keyOf = (x: FxSpec) => ("fixed" in x ? x.fixed.k : x.s)
  const has = new Set(specs.map(keyOf))
  const riderOk = (d: FxDef) => d.rider && d.id !== main.id && !(main.id === "dazzle" && d.id === "weaken") && !has.has(keyOf(d.rider.spec(new Rng(1)))) && riderFits(d, unit, specs)
  const needOwn = aspect !== "neutral" && main.aspect === "neutral"
  const pool = [...own, ...neutral].filter(riderOk)
  const ownPool = own.filter(riderOk)
  if (needOwn && !ownPool.length) return null
  const riders: FxDef[] = []
  const summon = isSummonSpecs(specs)
  if (summon && needOwn) return null
  if (needOwn) riders.push(rng.pick(ownPool))
  const extra = summon || main.id === "antimatter" ? 0 : specs.length >= 2 ? 0.25 : 0.55
  if (rng.chance(extra)) {
    const more = pool.filter((d) => !riders.includes(d) && !riders.some((r) => keyOf(r.rider!.spec(new Rng(1))) === keyOf(d.rider!.spec(new Rng(1)))))
    if (more.length) riders.push(rng.pick(more))
  }
  for (const r of riders) {
    const sp = r.rider!.spec(rng)
    if (!has.has(keyOf(sp))) {
      specs.push(sp)
      has.add(keyOf(sp))
    }
  }
  if (!specs.length) specs.push(S("block", 1))
  let kind: CardKind = main.kind
  if (specHasDmg(specs) && kind === "skill") kind = "attack"
  const costs = main.id === "crystal" ? (tk === "empty" ? [0] : [1]) : main.main!.costs ?? (riders.length ? [1, 2] : [1, 1, 2])
  const exhaust = main.main!.exhaust ?? (tk === "nova" && main.id === "crystal" ? 1 : undefined)
  const minRarity = chainRarity(specs, main.main!.minRarity ?? (tk === "nova" && main.id === "crystal" ? "rare" : undefined))
  return { id, aspect, kind, costs, target, fx: specs, exhaust, minRarity, tk }
}

const BASIC_KEYS = new Set(["block", "draw", "dmg", "move"])

export function composeMulti(rng: Rng, aspects: Aspect[], fxOk: (d: FxDef) => boolean, id: string): TplDesc | null {
  const base = composeOne(rng, aspects[0], fxOk, id)
  if (!base || !base.tk || isSummonSpecs(base.fx)) return null
  const tk = base.tk as TK
  const unit = UNIT_TK.has(tk)
  const keyOf = (x: FxSpec) => ("fixed" in x ? x.fixed.k : x.s)
  const fx = [...base.fx]
  const has = new Set(fx.map(keyOf))
  for (const b of aspects.slice(1)) {
    const options: FxSpec[][] = []
    for (const d of FX_DEFS) {
      if (d.aspect !== b || !fxOk(d)) continue
      if (d.rider && riderFits(d, unit, fx)) options.push([d.rider.spec(rng)])
      if (d.main && (d.main.targets.includes(tk) || (d.main.targets.length === 1 && d.main.targets[0] === "self"))) options.push(d.main.specs(rng))
    }
    const ok = options.filter((o) => !isSummonSpecs(o) && o.every((x) => !has.has(keyOf(x))) && o.some((x) => !BASIC_KEYS.has(keyOf(x))))
    if (!ok.length) return null
    for (const sp of rng.pick(ok)) {
      fx.push("fixed" in sp ? sp : { ...sp, w: sp.w * 0.7 })
      has.add(keyOf(sp))
    }
  }
  const kind: CardKind = specHasDmg(fx) && base.kind === "skill" ? "attack" : base.kind
  const costs = [...new Set(base.costs.map((c) => Math.min(3, c + 1)))]
  return { ...base, id, aspects, fx, kind, costs, minRarity: chainRarity(fx, aspects.length >= 3 ? "rare" : base.minRarity) }
}

export function composeTemplates(rng: Rng, aspects: (Aspect | "neutral")[], fxOk: (d: FxDef) => boolean): TplDesc[] {
  const out: TplDesc[] = []
  for (const a of aspects) {
    const want = a === "neutral" ? 5 : 8
    const seen = new Set<string>()
    let guard = 0
    let n = 0
    while (n < want && guard++ < want * 8) {
      const d = composeOne(rng, a, fxOk, `${a}-${n}-${Math.floor(rng.next() * 1e6)}`)
      if (!d) break
      const sig = JSON.stringify([d.target.kind, d.target.radius, d.fx.map((x) => ("fixed" in x ? x.fixed.k : x.s + (x.hits ? "x" : "") + (x.auto ?? "")))])
      if (seen.has(sig)) continue
      seen.add(sig)
      out.push(d)
      n++
    }
  }
  for (const a of aspects) if (a !== "neutral") ensureEnablers(rng.fork("enable-" + a), out, a, fxOk)
  return out
}

function tplCard(d: TplDesc): Card {
  return { aspect: d.aspect, cost: d.costs[0], target: { kind: d.target.kind }, exhaust: !!d.exhaust, effects: d.fx.map((x) => ("fixed" in x ? x.fixed : { k: x.s })) } as unknown as Card
}

export function tplNeeds(d: TplDesc): Need[] {
  return cardNeeds(tplCard(d))
}

export function tplProvides(d: TplDesc): Need[] {
  return cardProvides(tplCard(d))
}

function ensureEnablers(rng: Rng, out: TplDesc[], a: Aspect, fxOk: (d: FxDef) => boolean): void {
  const scope = () => out.filter((d) => d.aspect === a || d.aspect === "neutral")
  const missing = () => {
    const have = new Set(scope().flatMap(tplProvides))
    return [...new Set(scope().flatMap(tplNeeds))].filter((n) => !have.has(n))
  }
  for (let round = 0; round < 4; round++) {
    const gaps = missing()
    if (!gaps.length) return
    const need = gaps[0]
    let provider: TplDesc | null = null
    for (let i = 0; i < 60 && !provider; i++) {
      const d = composeOne(rng, a, fxOk, `${a}-en${round}-${Math.floor(rng.next() * 1e6)}`)
      if (d && tplProvides(d).includes(need) && tplNeeds(d).every((n) => tplProvides(d).includes(n))) provider = d
    }
    if (!provider) break
    const useful = new Set(scope().flatMap(tplNeeds))
    const idx = out.findIndex((d) => d.aspect === a && !tplNeeds(d).length && !tplProvides(d).some((p) => useful.has(p)))
    if (idx >= 0) out[idx] = provider
    else out.push(provider)
  }
  const gaps = new Set(missing())
  if (!gaps.size) return
  for (let i = out.length - 1; i >= 0; i--) if (out[i].aspect === a && tplNeeds(out[i]).some((n) => gaps.has(n))) out.splice(i, 1)
}

export function fxIdsOfCard(card: Card): string[] {
  return card.effects.map((e) => (e.k === "summon" ? `summon:${e.auto}` : e.k === "dmg" && e.hits ? "multihit" : e.k))
}

const TPL_BY_ID = Object.fromEntries(TEMPLATES.map((t) => [t.id, t]))
export const RARITY_ORDER: Rarity[] = ["common", "rare", "epic", "legendary", "cosmic"]

function scalMin(s: Scal): number {
  return s.min ?? 1
}

function buildEffects(rng: Rng, specs: FxSpec[], target: Targeting, budget: number): Effect[] {
  let remaining = budget - inherentCost(target)
  for (const sp of specs) if ("fixed" in sp) remaining -= fixedCost(sp.fixed, target)
  for (const sp of specs) if (!("fixed" in sp) && sp.s === "summon" && sp.auto) remaining -= AUTO[sp.auto].base
  for (const sp of specs) if (!("fixed" in sp) && (sp.s === "spill" || sp.s === "coolshell")) remaining -= 3
  const scals = specs.filter((s): s is Scal => !("fixed" in s))
  const totalW = scals.reduce((s, x) => s + x.w, 0) || 1
  const values = new Map<Scal, { n: number; hits?: number }>()
  for (const sc of scals) {
    const share = Math.max(0, (remaining * sc.w) / totalW)
    const isUnit = UNIT_EFFECTS.has(sc.s)
    let per = sc.s === "summon" && sc.auto ? AUTO[sc.auto].per : UNIT_COST[sc.s] * (isUnit ? targetMult(target) : 1)
    let hits: number | undefined
    if (sc.hits) {
      hits = rng.int(sc.hits[0], sc.hits[1])
      per *= hits
    }
    let n = Math.round(share / per + rng.float(-0.35, 0.35))
    n = Math.max(scalMin(sc), n)
    if (sc.max !== undefined) n = Math.min(sc.max, n)
    values.set(sc, { n, hits })
  }
  const out: Effect[] = []
  for (const sp of specs) {
    if ("fixed" in sp) {
      out.push(sp.fixed)
      continue
    }
    const v = values.get(sp)!
    if (v.n <= 0) continue
    if (sp.s === "dmg") out.push(v.hits ? { k: "dmg", n: v.n, hits: v.hits } : { k: "dmg", n: v.n })
    else if (sp.s === "tutor") out.push({ k: "tutor", n: v.n, tag: "arc:attack" })
    else if (sp.s === "summon") out.push({ k: "summon", auto: sp.auto!, n: v.n })
    else out.push({ k: sp.s, n: v.n } as Effect)
  }
  return out
}

export interface CardGenOptions {
  aspect?: Aspect | "neutral"
  tpl?: string
  rarity?: Rarity
  cost?: number
  uid: string
  deck?: Card[]
  tpls?: TplDesc[]
  aspects?: Aspect[]
  fxOk?: (d: FxDef) => boolean
}

const ALL_ASPECT_KEYS: (Aspect | "neutral")[] = ["neutral", ...ALL_ASPECTS]

export function generateCard(rng: Rng, opts: CardGenOptions): Card {
  let pool: Tpl[]
  if (opts.tpl && TPL_BY_ID[opts.tpl]) pool = [TPL_BY_ID[opts.tpl]]
  else {
    let descs = opts.tpls ?? []
    if (opts.tpl) descs = descs.filter((d) => d.id === opts.tpl)
    else if (opts.aspects && opts.aspects.length >= 2) {
      descs = []
      for (let i = 0; i < 8 && !descs.length; i++) {
        const d = composeMulti(rng.fork("multi" + i), opts.aspects, opts.fxOk ?? (() => true), `multi:${opts.aspects.join("+")}:${Math.floor(rng.next() * 1e6)}`)
        if (d) descs = [d]
      }
      if (!descs.length) descs = (opts.tpls ?? []).filter((d) => d.aspect === opts.aspects![0])
    } else if (opts.aspect) descs = descs.filter((d) => d.aspect === opts.aspect)
    if (!descs.length) {
      const asp = opts.aspect ?? rng.pick(ALL_ASPECT_KEYS)
      descs = composeTemplates(rng.fork("adhoc"), [asp], () => true)
      if (!descs.length) descs = composeTemplates(rng.fork("adhoc2"), ["neutral"], () => true)
    }
    pool = descs.map(descToTpl)
  }
  let rarity = opts.rarity ?? "common"
  const eligible = pool.filter((t) => RARITY_ORDER.indexOf(rarity) >= RARITY_ORDER.indexOf(t.minRarity ?? "common"))
  const tpl = rng.pick(eligible.length ? eligible : pool)
  if (RARITY_ORDER.indexOf(rarity) < RARITY_ORDER.indexOf(tpl.minRarity ?? "common")) rarity = tpl.minRarity!
  const cost = opts.cost ?? rng.pick(tpl.costs)
  const target = tpl.target(rng)
  const exhaust = tpl.exhaust !== undefined ? rng.chance(tpl.exhaust) : RARITY_ORDER.indexOf(rarity) >= 2 && rng.chance(0.3)
  const budget = BASE[cost] * RARITY_MULT[rarity] * (exhaust ? 1.45 : 1) * rng.float(0.92, 1.08)
  const effects = buildEffects(rng, tpl.fx(rng), target, budget)
  for (const e of effects) if (e.k === "tutor") e.tag = pickTutorTag(rng, opts.deck, tpl.aspect)
  return foldEnergy({
    uid: opts.uid,
    tpl: tpl.id,
    aspect: tpl.aspect,
    aspects: tpl.aspects,
    cost,
    rarity,
    kind: tpl.kind,
    target,
    effects,
    exhaust: exhaust || undefined,
    icon: Math.floor(rng.next() * 2 ** 31),
  })
}

export function foldEnergy<T extends { cost: number; effects: { k: string; n?: number }[] }>(card: T): T {
  if (!(card.cost > 0)) return card
  for (const e of card.effects) {
    if (e.k !== "energy" || !e.n || card.cost <= 0) continue
    const d = Math.min(card.cost, e.n)
    card.cost -= d
    e.n -= d
  }
  if (card.effects.length > 1) card.effects = card.effects.filter((e) => e.k !== "energy" || (e.n ?? 0) > 0)
  return card
}

const SCALABLE = new Set(["photon", "dazzle", "focus", "antimatter", "dmg", "block", "burn", "fracture", "heal", "draw", "chain", "fracturedmg", "empower", "tutor", "summon", "repair", "shatter", "combust", "overheat", "impact", "execute", "hijack", "finale", "retaliate", "cover", "recycle"])

export function upgradeCard(card: Card): Card {
  const c: Card = JSON.parse(JSON.stringify(card))
  c.upgraded = true
  c.rarity = RARITY_ORDER[Math.min(RARITY_ORDER.length - 1, RARITY_ORDER.indexOf(c.rarity) + 1)]
  delete c.name
  const mult = c.effects.findIndex((e) => e.k === "meltdown" || e.k === "overload")
  if (mult >= 0) {
    const e = c.effects[mult] as Extract<Effect, { k: "meltdown" | "overload" }>
    c.effects[mult] = { ...e, x: (e.x ?? 2) + 1 }
    return c
  }
  let scaled = false
  c.effects = c.effects.map((e) => {
    if (!SCALABLE.has(e.k) || !("n" in e)) return e
    scaled = true
    const n = e.k === "draw" || e.k === "chain" || e.k === "fracturedmg" || e.k === "tutor" || e.k === "combust" || e.k === "hijack" || e.k === "recycle" ? e.n + 1 : Math.max(e.n + 1, Math.ceil(e.n * 1.35))
    return { ...e, n } as Effect
  })
  if (!scaled || (c.cost >= 2 && c.effects.length <= 1)) {
    if (c.cost > 0) c.cost -= 1
  }
  if (c.target.range && c.target.kind !== "adjacent") c.target = { ...c.target, range: c.target.range + (scaled ? 0 : 1) }
  const out = foldEnergy(c)
  const same = (a: Card) => JSON.stringify([a.effects, a.cost, a.target])
  if (same(out) === same(card)) {
    const block = out.effects.find((e) => e.k === "block") as Extract<Effect, { k: "block" }> | undefined
    if (!out.effects.some((e) => e.k === "draw")) out.effects.push({ k: "draw", n: 1 })
    else if (block) block.n += 3
    else out.effects.push({ k: "block", n: 3 })
  }
  return out
}

export function rollRarity(rng: Rng, act: number, elite = false): Rarity {
  const odds: [Rarity, number][] = [
    ["cosmic", 0.001 + act * 0.001 + (elite ? 0.002 : 0)],
    ["legendary", 0.004 + act * 0.004 + (elite ? 0.01 : 0)],
    ["epic", 0.02 + act * 0.02 + (elite ? 0.07 : 0)],
    ["rare", 0.17 + act * 0.05 + (elite ? 0.18 : 0)],
  ]
  let r = rng.next()
  for (const [rarity, p] of odds) {
    if (r < p) return rarity
    r -= p
  }
  return "common"
}

export const REWARD_ODDS = { own: 0.4, neutral: 0.3, other: 0.2, multi: 0.1 }

export type RewardPick = { aspect: Aspect | "neutral"; aspects?: Aspect[] }
export type LineageRoll = "own" | "neutral" | "other" | "multi"

export function rollLineage(rng: Rng, heroAspects: Aspect[], unlocked: Aspect[]): LineageRoll {
  const own = heroAspects.filter((a) => unlocked.includes(a))
  const others = unlocked.filter((a) => !own.includes(a))
  return rng.weighted<LineageRoll>([
    ["own", own.length ? REWARD_ODDS.own : 0],
    ["neutral", REWARD_ODDS.neutral],
    ["other", others.length ? REWARD_ODDS.other : 0],
    ["multi", unlocked.length >= 2 ? REWARD_ODDS.multi : 0],
  ])
}

export function lineageAspects(rng: Rng, roll: LineageRoll, heroAspects: Aspect[], archetypes: Aspect[], unlocked: Aspect[]): Aspect[] {
  const own = heroAspects.filter((a) => unlocked.includes(a))
  const others = unlocked.filter((a) => !own.includes(a))
  if (roll === "neutral") return []
  if (roll === "own") return [rng.pick(own)]
  if (roll === "other") return [rng.weighted(others.map((a) => [a, archetypes.includes(a) ? 2 : 1] as [Aspect, number]))]
  const first = own.length ? rng.pick(own) : rng.pick(unlocked)
  return [first, rng.pick(unlocked.filter((a) => a !== first))]
}

export function pickAspectForReward(rng: Rng, heroAspects: Aspect[], archetypes: Aspect[], unlocked: Aspect[]): RewardPick {
  if (!unlocked.length) return { aspect: "neutral" }
  const roll = rollLineage(rng, heroAspects, unlocked)
  const as = lineageAspects(rng, roll, heroAspects, archetypes, unlocked)
  if (!as.length) return { aspect: "neutral" }
  return as.length > 1 ? { aspect: as[0], aspects: as } : { aspect: as[0] }
}

export interface EngraveState {
  aspect?: Aspect | "neutral"
  main?: string
  tk?: string
  rider?: string | null
  cost?: number
}

export const ENGRAVE_STEPS = ["aspect", "main", "tk", "rider", "cost"] as const
export type EngraveStep = (typeof ENGRAVE_STEPS)[number]

export const TK_LABEL: Record<string, { fr: string; en: string }> = {
  self: { fr: "Sur toi", en: "On yourself" },
  adjacent: { fr: "Au contact", en: "Adjacent" },
  line: { fr: "En ligne", en: "In a line" },
  ranged: { fr: "À distance", en: "Ranged" },
  arc: { fr: "En arc", en: "Arc" },
  nova: { fr: "Nova autour de toi", en: "Nova around you" },
  beam: { fr: "Rayon", en: "Beam" },
  area: { fr: "Zone à distance", en: "Ranged area" },
  dash: { fr: "Charge", en: "Dash" },
  blink: { fr: "Téléportation", en: "Teleport" },
  empty: { fr: "Sur une case vide", en: "On an empty cell" },
  portal: { fr: "Sur une case vide lointaine", en: "On a far empty cell" },
  photon: { fr: "Rayon infini", en: "Infinite beam" },
  prismcell: { fr: "Sur une case vide proche", en: "On a nearby empty cell" },
  condcell: { fr: "Sur une case vide proche", en: "On a nearby empty cell" },
  anti: { fr: "Cible à distance", en: "Ranged target" },
}

export function engraveOptions(rng: Rng, step: EngraveStep, st: EngraveState, o: { heroAspects: Aspect[]; unlocked: Aspect[]; fxOk: (d: FxDef) => boolean }): string[] {
  const pick = <T,>(arr: T[], n: number): T[] => {
    const pool = [...arr]
    const out: T[] = []
    while (pool.length && out.length < n) out.push(pool.splice(Math.floor(rng.next() * pool.length), 1)[0])
    return out
  }
  if (step === "aspect") {
    const own = o.heroAspects.filter((a) => o.unlocked.includes(a))
    const others = pick(o.unlocked.filter((a) => !own.includes(a)), 3)
    const list: string[] = [...own, ...others].slice(0, 3)
    if (list.length < 3) list.push("neutral")
    return list
  }
  const main = st.main ? FX_BY_ID[st.main] : undefined
  if (step === "main") return pick(FX_DEFS.filter((d) => d.aspect === st.aspect && d.main && o.fxOk(d)).map((d) => d.id), 3)
  if (step === "tk") return [...new Set(main?.main?.targets ?? ["self"])].slice(0, 3)
  if (step === "rider") {
    const unit = UNIT_TK.has(st.tk as TK)
    const specs = main ? main.main!.specs(new Rng(1)) : []
    const ok = FX_DEFS.filter((d) => d.rider && d.id !== st.main && (d.aspect === st.aspect || d.aspect === "neutral") && o.fxOk(d) && riderFits(d, unit, specs))
    return [...pick(ok.map((d) => d.id), 3), "none"]
  }
  const costs = main?.main?.costs ?? [1, 2]
  if (costs.every((c) => c === 0)) return ["0"]
  return [...new Set([...costs, Math.min(3, Math.max(...costs) + 1)])].sort().map(String)
}

export function engraveCard(st: EngraveState, o: { uid: string; rarity: Rarity; seed: number }): Card | null {
  if (!st.main) return { uid: o.uid, tpl: "engraved", aspect: st.aspect ?? "neutral", cost: 1, rarity: o.rarity, kind: "skill", target: { kind: "self" }, effects: [], icon: o.seed }
  if (!st.aspect) return null
  const main = FX_BY_ID[st.main]
  if (!main?.main) return null
  const r = new Rng(o.seed)
  const tk = (st.tk ?? main.main.targets[0]) as TK
  const fx = main.main.specs(r)
  if (st.rider && st.rider !== "none") {
    const rd = FX_BY_ID[st.rider]
    if (rd?.rider) fx.push(rd.rider.spec(r))
  }
  const cost = st.cost ?? (main.main.costs ?? [1])[0]
  let kind: CardKind = main.kind
  if (specHasDmg(fx) && kind === "skill") kind = "attack"
  const desc: TplDesc = { id: `engraved:${o.uid}`, aspect: st.aspect, kind, costs: [cost], target: TK_SPEC[tk], fx, tk, minRarity: chainRarity(fx, undefined) }
  const card = generateCard(new Rng(o.seed + 7), { tpl: desc.id, tpls: [desc], rarity: o.rarity, cost, uid: o.uid })
  card.icon = o.seed
  return card
}
