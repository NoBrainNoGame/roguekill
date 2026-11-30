import { Rng } from "../engine/rng"
import { pickTutorTag } from "../game/tags"
import { AUTO } from "../game/automata"
import { cardTplUnlocked } from "../game/unlocks"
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
  | "stoke"
  | "impact"
  | "execute"
  | "move"

interface Scal {
  s: ScalKey
  w: number
  min?: number
  max?: number
  hits?: [number, number]
  auto?: AutoKind
}

type FxSpec = Scal | { fixed: Effect }

interface Tpl {
  id: string
  aspect: Aspect | "neutral"
  kind: CardKind
  costs: number[]
  target: (rng: Rng) => Targeting
  fx: (rng: Rng) => FxSpec[]
  exhaust?: number
  minRarity?: Rarity
}

const BASE: Record<number, number> = { 0: 4, 1: 7.5, 2: 12, 3: 16 }
const RARITY_MULT: Record<Rarity, number> = { common: 1, rare: 1.3, epic: 1.65 }

const UNIT_EFFECTS = new Set(["dmg", "burn", "fracture", "push", "pull", "stun", "fracturedmg", "swap", "combust", "charm", "execute"])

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
  }
}

function inherentCost(t: Targeting): number {
  if (t.kind === "blink") return 1.5 + 0.6 * (t.range ?? 2)
  if (t.kind === "dash") return 1 + 0.5 * (t.range ?? 2)
  return 0
}

const UNIT_COST: Record<ScalKey, number> = {
  dmg: 1,
  block: 1,
  burn: 1,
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
  stoke: 2.2,
  impact: 1.5,
  execute: 0.9,
  move: 3,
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
    case "charm":
      return 6.5 * e.n * m
    case "feast":
      return 2
    case "ember":
      return t.kind === "arc" ? 4 : 2.5
    case "selfdmg":
      return -1.2 * e.n
    case "corrupt":
      return -2 * e.n
    case "blockdmg":
      return 5
    case "reveal":
      return 0.5
    case "swap":
      return 3
    case "lifesteal":
      return 2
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
  { id: "sprint", aspect: "neutral", kind: "move", costs: [0, 1], target: () => ({ kind: "self" }), fx: (r) => [S("move", 0.6, 1, 2), r.chance(0.5) ? S("block", 0.4, 0) : S("draw", 0.4, 0, 1)] },
  { id: "step", aspect: "neutral", kind: "move", costs: [0, 1], target: (r) => ({ kind: "blink", range: r.int(2, 3) }), fx: (r) => (r.chance(0.5) ? [S("block", 1)] : [S("draw", 1, 1, 1)]) },

  { id: "repulse", aspect: "void", kind: "attack", costs: [1, 2], target: () => ({ kind: "adjacent", needsEnemy: true }), fx: (r) => [S("dmg", 0.55), F({ k: "push", n: r.int(1, 3) })] },
  { id: "shockwave", aspect: "void", kind: "attack", costs: [1, 2], target: () => ({ kind: "nova" }), fx: () => [S("dmg", 0.4, 1), F({ k: "push", n: 1 })] },
  { id: "gravity", aspect: "void", kind: "skill", costs: [1, 2], target: (r) => ({ kind: "ranged", range: r.int(3, 5), needsEnemy: true }), fx: (r) => [F({ k: "pull", n: r.int(1, 3) }), S("dmg", 1, 0)] },
  { id: "abyss", aspect: "void", kind: "skill", costs: [2, 3], target: (r) => ({ kind: "cell", range: r.int(2, 3), needsEmpty: true }), fx: () => [F({ k: "voidify" })], exhaust: 1, minRarity: "rare" },
  { id: "lance", aspect: "void", kind: "attack", costs: [1, 2], target: (r) => ({ kind: "line", range: r.int(3, 5), needsEnemy: true }), fx: (r) => [S("dmg", 0.6), F({ k: "push", n: r.int(1, 2) })] },

  { id: "ignite", aspect: "ember", kind: "skill", costs: [1], target: (r) => ({ kind: "ranged", range: r.int(3, 4), needsEnemy: true }), fx: () => [S("burn", 1)] },
  { id: "flare", aspect: "ember", kind: "attack", costs: [1, 2], target: () => ({ kind: "arc" }), fx: () => [S("dmg", 0.5), S("burn", 0.5)] },
  { id: "pyre", aspect: "ember", kind: "skill", costs: [2], target: (r) => ({ kind: "cell", range: r.int(3, 4), radius: 1 }), fx: () => [S("burn", 1)] },
  { id: "firewall", aspect: "ember", kind: "skill", costs: [1, 2], target: () => ({ kind: "arc" }), fx: () => [F({ k: "ember" }), S("burn", 1)] },
  { id: "combust", aspect: "ember", kind: "attack", costs: [1, 2], target: (r) => ({ kind: "ranged", range: r.int(2, 4), needsEnemy: true }), fx: () => [S("combust", 1, 1, 2)] },
  { id: "stoke", aspect: "ember", kind: "skill", costs: [0, 1], target: () => ({ kind: "self" }), fx: () => [S("stoke", 0.7, 1), S("block", 0.3, 0)] },
  { id: "immolate", aspect: "ember", kind: "attack", costs: [2, 3], target: () => ({ kind: "nova" }), fx: () => [S("burn", 0.7), S("dmg", 0.3)] },

  { id: "carapace", aspect: "crystal", kind: "skill", costs: [1, 2], target: () => ({ kind: "self" }), fx: () => [S("block", 1)] },
  { id: "shard", aspect: "crystal", kind: "skill", costs: [0, 1], target: (r) => (r.chance(0.5) ? { kind: "cell", range: r.int(2, 3), needsEmpty: true } : { kind: "arc" }), fx: () => [F({ k: "crystal" }), S("block", 1, 0)] },
  { id: "refract", aspect: "crystal", kind: "attack", costs: [1, 2], target: (r) => ({ kind: "ranged", range: r.int(2, 4), needsEnemy: true }), fx: () => [S("block", 1), F({ k: "blockdmg" })] },
  { id: "prism", aspect: "crystal", kind: "attack", costs: [1, 2], target: (r) => ({ kind: "beam", range: r.int(3, 5) }), fx: () => [S("dmg", 1)] },
  { id: "resonance", aspect: "crystal", kind: "attack", costs: [0, 1], target: () => ({ kind: "self" }), fx: () => [S("shatter", 0.6, 1), S("block", 0.4, 0)] },
  { id: "geode", aspect: "crystal", kind: "skill", costs: [1, 2], target: () => ({ kind: "nova" }), fx: () => [F({ k: "crystal" }), S("block", 1, 0)], exhaust: 1, minRarity: "rare" },
  { id: "bastion", aspect: "crystal", kind: "skill", costs: [2], target: () => ({ kind: "self" }), fx: () => [S("block", 0.75), F({ k: "draw", n: 1 })] },

  { id: "blink", aspect: "rift", kind: "move", costs: [0, 1], target: (r) => ({ kind: "blink", range: r.int(3, 5) }), fx: (r) => [r.chance(0.5) ? S("block", 1, 0) : S("draw", 1, 0, 2)] },
  { id: "swap", aspect: "rift", kind: "move", costs: [1], target: (r) => ({ kind: "ranged", range: r.int(3, 5), needsEnemy: true }), fx: () => [F({ k: "swap" }), S("dmg", 1, 0)] },
  { id: "dash", aspect: "rift", kind: "attack", costs: [1, 2], target: (r) => ({ kind: "dash", range: r.int(2, 4) }), fx: () => [S("dmg", 0.7), F({ k: "push", n: 1 })] },
  { id: "gate", aspect: "rift", kind: "skill", costs: [1], target: (r) => ({ kind: "cell", range: r.int(3, 5), needsEmpty: true }), fx: (r) => [F({ k: "portal" }), r.chance(0.5) ? S("block", 1, 0) : S("draw", 1, 0, 1)] },
  { id: "rupture", aspect: "rift", kind: "attack", costs: [1, 2], target: (r) => ({ kind: "blink", range: r.int(2, 4) }), fx: () => [S("impact", 1)] },
  { id: "flicker", aspect: "rift", kind: "move", costs: [0, 1], target: () => ({ kind: "self" }), fx: () => [S("move", 0.7, 1, 3), S("empower", 0.3, 0)] },
  { id: "phase", aspect: "rift", kind: "move", costs: [1], target: () => ({ kind: "blink", range: 2 }), fx: () => [F({ k: "energy", n: 1 }), S("block", 1, 0)], minRarity: "rare" },

  { id: "crack", aspect: "entropy", kind: "attack", costs: [1], target: () => ({ kind: "adjacent", needsEnemy: true }), fx: () => [S("dmg", 0.5), S("fracture", 0.5, 1)] },
  { id: "decay", aspect: "entropy", kind: "skill", costs: [1], target: (r) => ({ kind: "ranged", range: r.int(3, 4), needsEnemy: true }), fx: () => [S("fracture", 1, 1)] },
  { id: "shatter", aspect: "entropy", kind: "attack", costs: [1, 2], target: () => ({ kind: "adjacent", needsEnemy: true }), fx: () => [S("fracturedmg", 1, 1, 4)], minRarity: "rare" },
  { id: "rot", aspect: "entropy", kind: "skill", costs: [1, 2], target: (r) => ({ kind: "cell", range: r.int(3, 4), radius: 1 }), fx: () => [S("fracture", 1, 1)] },
  { id: "flurry", aspect: "entropy", kind: "attack", costs: [1, 2], target: () => ({ kind: "adjacent", needsEnemy: true }), fx: () => [S("dmg", 1, 1, undefined, [2, 4])] },
  { id: "wither", aspect: "entropy", kind: "skill", costs: [1, 2], target: () => ({ kind: "nova" }), fx: () => [S("fracture", 1, 1)] },

  { id: "chain", aspect: "echo", kind: "attack", costs: [1], target: () => ({ kind: "adjacent", needsEnemy: true }), fx: () => [S("dmg", 0.6), S("chain", 0.4, 1, 3)] },
  { id: "reverb", aspect: "echo", kind: "skill", costs: [1], target: () => ({ kind: "self" }), fx: () => [S("block", 0.6), S("chain", 0.4, 1, 3)] },
  { id: "resound", aspect: "echo", kind: "attack", costs: [1], target: () => ({ kind: "adjacent", needsEnemy: true }), fx: () => [S("dmg", 1), F({ k: "echo" })] },
  { id: "afterimage", aspect: "echo", kind: "skill", costs: [1], target: () => ({ kind: "self" }), fx: () => [S("block", 1, 2), F({ k: "echo" })] },
  { id: "mirror", aspect: "echo", kind: "skill", costs: [1], target: () => ({ kind: "self" }), fx: () => [F({ k: "replay" }), S("chain", 1, 0, 2)], minRarity: "rare" },
  { id: "quick", aspect: "echo", kind: "attack", costs: [0], target: () => ({ kind: "adjacent", needsEnemy: true }), fx: () => [S("dmg", 1)] },
  { id: "echoline", aspect: "echo", kind: "attack", costs: [1, 2], target: (r) => ({ kind: "line", range: r.int(3, 4), needsEnemy: true }), fx: () => [S("dmg", 0.6), S("chain", 0.4, 1, 3)] },

  { id: "turret", aspect: "forge", kind: "skill", costs: [1, 2], target: () => ({ kind: "cell", range: 2, needsEmpty: true }), fx: () => [SUM("turret")] },
  { id: "grapple", aspect: "forge", kind: "skill", costs: [1], target: () => ({ kind: "cell", range: 2, needsEmpty: true }), fx: () => [SUM("grapple", 1, 2, 3)] },
  { id: "repulsor", aspect: "forge", kind: "skill", costs: [1], target: () => ({ kind: "cell", range: 2, needsEmpty: true }), fx: () => [SUM("repulsor")] },
  { id: "aegis", aspect: "forge", kind: "skill", costs: [1, 2], target: () => ({ kind: "cell", range: 2, needsEmpty: true }), fx: () => [SUM("aegis")] },
  { id: "mender", aspect: "forge", kind: "skill", costs: [2], target: () => ({ kind: "cell", range: 2, needsEmpty: true }), fx: () => [SUM("mender")], minRarity: "rare" },
  { id: "drone", aspect: "forge", kind: "skill", costs: [0, 1], target: () => ({ kind: "cell", range: 2, needsEmpty: true }), fx: () => [SUM("drone")] },
  { id: "decoy", aspect: "forge", kind: "skill", costs: [0, 1], target: (r) => ({ kind: "cell", range: r.int(2, 3), needsEmpty: true }), fx: () => [SUM("decoy", 1, 4)] },
  { id: "overclock", aspect: "forge", kind: "skill", costs: [1], target: () => ({ kind: "self" }), fx: () => [F({ k: "activate" }), S("block", 1, 0)] },
  { id: "repair", aspect: "forge", kind: "skill", costs: [0], target: () => ({ kind: "self" }), fx: () => [S("repair", 1, 2)] },
  { id: "seek", aspect: "neutral", kind: "skill", costs: [0], target: () => ({ kind: "self" }), fx: () => [S("tutor", 1, 1, 1)] },
  { id: "scout", aspect: "eye", kind: "skill", costs: [1], target: () => ({ kind: "self" }), fx: () => [S("tutor", 1, 1, 2)] },
  { id: "recall", aspect: "echo", kind: "skill", costs: [1], target: () => ({ kind: "self" }), fx: () => [S("tutor", 0.55, 1, 1), S("block", 0.45)] },
  { id: "scavenge", aspect: "rift", kind: "move", costs: [1], target: () => ({ kind: "blink", range: 2 }), fx: () => [S("tutor", 1, 1, 1)] },
  { id: "hunt", aspect: "hunger", kind: "skill", costs: [0], target: () => ({ kind: "self" }), fx: (r) => [F({ k: "selfdmg", n: r.int(2, 3) }), S("tutor", 1, 1, 2)] },
  { id: "survey", aspect: "crystal", kind: "skill", costs: [1], target: () => ({ kind: "self" }), fx: () => [S("block", 0.5), S("tutor", 0.5, 1, 1)] },
  { id: "focus", aspect: "echo", kind: "skill", costs: [0, 1], target: () => ({ kind: "self" }), fx: () => [S("empower", 1, 2)] },
  { id: "brace", aspect: "crystal", kind: "skill", costs: [1], target: () => ({ kind: "self" }), fx: () => [S("block", 0.6), S("empower", 0.4, 1)] },
  { id: "rage", aspect: "hunger", kind: "skill", costs: [0], target: () => ({ kind: "self" }), fx: (r) => [F({ k: "selfdmg", n: r.int(2, 3) }), S("empower", 1, 2)] },
  { id: "windup", aspect: "neutral", kind: "skill", costs: [1], target: () => ({ kind: "self" }), fx: () => [S("empower", 0.6, 2), S("draw", 0.4, 1, 1)] },
  { id: "glimpse", aspect: "eye", kind: "skill", costs: [0, 1], target: () => ({ kind: "self" }), fx: () => [S("draw", 1, 1, 3)] },
  { id: "stare", aspect: "eye", kind: "skill", costs: [1, 2], target: (r) => ({ kind: "ranged", range: r.int(3, 5), needsEnemy: true }), fx: () => [F({ k: "stun" }), F({ k: "reveal" }), S("dmg", 1, 0)] },
  { id: "thrall", aspect: "eye", kind: "skill", costs: [1, 2], target: (r) => ({ kind: "ranged", range: r.int(3, 5), needsEnemy: true }), fx: () => [F({ k: "charm", n: 1 }), S("draw", 1, 0, 1)] },
  { id: "insight", aspect: "eye", kind: "skill", costs: [1], target: () => ({ kind: "self" }), fx: () => [F({ k: "energy", n: 1 }), S("draw", 1, 1, 2)], minRarity: "rare" },
  { id: "gaze", aspect: "eye", kind: "attack", costs: [1, 2], target: (r) => ({ kind: "beam", range: r.int(4, 6) }), fx: () => [F({ k: "reveal" }), S("dmg", 1)] },

  { id: "bloodlet", aspect: "hunger", kind: "skill", costs: [0], target: () => ({ kind: "self" }), fx: (r) => [F({ k: "selfdmg", n: r.int(2, 4) }), r.chance(0.5) ? S("energy", 1, 1, 2) : S("draw", 1, 1, 3)] },
  { id: "devour", aspect: "hunger", kind: "attack", costs: [1, 2], target: () => ({ kind: "adjacent", needsEnemy: true }), fx: () => [S("dmg", 1), F({ k: "lifesteal" })] },
  { id: "maw", aspect: "hunger", kind: "attack", costs: [1, 2], target: () => ({ kind: "adjacent", needsEnemy: true }), fx: (r) => [F({ k: "corrupt", n: r.int(1, 2) }), S("dmg", 1), F({ k: "feast" })] },
  { id: "gorge", aspect: "hunger", kind: "attack", costs: [1, 2], target: () => ({ kind: "adjacent", needsEnemy: true }), fx: () => [S("dmg", 0.45), S("execute", 0.55, 3), F({ k: "feast" })] },
  { id: "feast", aspect: "hunger", kind: "attack", costs: [1], target: (r) => ({ kind: "ranged", range: r.int(2, 4), needsEnemy: true }), fx: (r) => [F({ k: "selfdmg", n: r.int(1, 3) }), S("dmg", 1)] },
]

const TPL_BY_ID = Object.fromEntries(TEMPLATES.map((t) => [t.id, t]))
const RARITY_ORDER: Rarity[] = ["common", "rare", "epic"]

function scalMin(s: Scal): number {
  return s.min ?? 1
}

function buildEffects(rng: Rng, specs: FxSpec[], target: Targeting, budget: number): Effect[] {
  let remaining = budget - inherentCost(target)
  for (const sp of specs) if ("fixed" in sp) remaining -= fixedCost(sp.fixed, target)
  for (const sp of specs) if (!("fixed" in sp) && sp.s === "summon" && sp.auto) remaining -= AUTO[sp.auto].base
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
    else if (sp.s === "tutor") out.push({ k: "tutor", n: v.n, tag: "kind:attack" })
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
  unlocked?: string[]
}

export function generateCard(rng: Rng, opts: CardGenOptions): Card {
  let pool = TEMPLATES
  if (opts.tpl) pool = [TPL_BY_ID[opts.tpl]]
  else if (opts.aspect) pool = TEMPLATES.filter((t) => t.aspect === opts.aspect)
  if (!opts.tpl && opts.unlocked) {
    const ok = pool.filter((t) => cardTplUnlocked(opts.unlocked!, t.id))
    if (ok.length) pool = ok
  }
  let rarity = opts.rarity ?? "common"
  const eligible = pool.filter((t) => RARITY_ORDER.indexOf(rarity) >= RARITY_ORDER.indexOf(t.minRarity ?? "common"))
  const tpl = rng.pick(eligible.length ? eligible : pool)
  if (RARITY_ORDER.indexOf(rarity) < RARITY_ORDER.indexOf(tpl.minRarity ?? "common")) rarity = tpl.minRarity!
  const cost = opts.cost ?? rng.pick(tpl.costs)
  const target = tpl.target(rng)
  const exhaust = tpl.exhaust !== undefined ? rng.chance(tpl.exhaust) : rarity === "epic" && rng.chance(0.3)
  const budget = BASE[cost] * RARITY_MULT[rarity] * (exhaust ? 1.45 : 1) * rng.float(0.92, 1.08)
  const effects = buildEffects(rng, tpl.fx(rng), target, budget)
  for (const e of effects) if (e.k === "tutor") e.tag = pickTutorTag(rng, opts.deck, tpl.aspect)
  return {
    uid: opts.uid,
    tpl: tpl.id,
    aspect: tpl.aspect,
    cost,
    rarity,
    kind: tpl.kind,
    target,
    effects,
    exhaust: exhaust || undefined,
    icon: Math.floor(rng.next() * 2 ** 31),
  }
}

const SCALABLE = new Set(["dmg", "block", "burn", "fracture", "heal", "draw", "chain", "fracturedmg", "empower", "tutor", "summon", "repair", "shatter", "combust", "stoke", "impact", "execute", "charm", "move"])

export function upgradeCard(card: Card): Card {
  const c: Card = JSON.parse(JSON.stringify(card))
  c.upgraded = true
  delete c.name
  let scaled = false
  c.effects = c.effects.map((e) => {
    if (!SCALABLE.has(e.k) || !("n" in e)) return e
    scaled = true
    const n = e.k === "draw" || e.k === "chain" || e.k === "fracturedmg" || e.k === "tutor" || e.k === "combust" || e.k === "charm" ? e.n + 1 : Math.max(e.n + 1, Math.ceil(e.n * 1.35))
    return { ...e, n } as Effect
  })
  if (!scaled || (c.cost >= 2 && c.effects.length <= 1)) {
    if (c.cost > 0) c.cost -= 1
  }
  if (c.target.range && c.target.kind !== "adjacent") c.target = { ...c.target, range: c.target.range + (scaled ? 0 : 1) }
  return c
}

export function rollRarity(rng: Rng, act: number, elite = false): Rarity {
  const epic = 0.02 + act * 0.02 + (elite ? 0.07 : 0)
  const rare = 0.17 + act * 0.05 + (elite ? 0.18 : 0)
  const r = rng.next()
  if (r < epic) return "epic"
  if (r < epic + rare) return "rare"
  return "common"
}

export function pickAspectForReward(rng: Rng, heroAspects: Aspect[], archetypes: Aspect[], unlocked: Aspect[]): Aspect | "neutral" {
  const items: [Aspect | "neutral", number][] = unlocked.map((a) => [a, heroAspects.includes(a) ? 5 : archetypes.includes(a) ? 2.5 : 1])
  items.push(["neutral", 0.6])
  return rng.weighted(items)
}
