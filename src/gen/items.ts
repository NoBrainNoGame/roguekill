import { Rng } from "../engine/rng"
import { triggerUnlocked } from "../game/unlocks"
import type { Aspect, Card, Consumable, Mutation, Rarity, Passive, PassiveCond, PassiveEffect, Scale, StatMod, Trigger } from "../game/types"
import { ASPECT_ADJ, MUTATION_NOUNS } from "./lexicon"
import { consumableName, passiveName } from "./naming"

interface PassiveTpl {
  family: string
  aspect?: Aspect
  rarity: Rarity
  trigger: Trigger | "always"
  every?: [number, number]
  perAspect?: boolean
  scale?: Scale
  cond?: PassiveCond
  effect: (rng: Rng) => PassiveEffect
}

const R = (family: string, rarity: Rarity, trigger: Trigger | "always", effect: (rng: Rng) => PassiveEffect, extra: Partial<PassiveTpl> = {}): PassiveTpl => ({
  family,
  rarity,
  trigger,
  effect,
  ...extra,
})

export const PASSIVE_TPLS: PassiveTpl[] = [
  R("core", "common", "combatStart", (r) => ({ k: "block", n: r.int(5, 9) })),
  R("core", "common", "combatStart", () => ({ k: "draw", n: 2 })),
  R("core", "rare", "turnStart", (r) => ({ k: "block", n: r.int(2, 3) })),
  R("core", "rare", "turnStart", () => ({ k: "energy", n: 1 }), { every: [3, 3] }),
  R("core", "common", "kill", (r) => ({ k: "heal", n: r.int(2, 3) })),
  R("core", "rare", "kill", () => ({ k: "energy", n: 1 })),
  R("core", "common", "kill", () => ({ k: "draw", n: 1 })),
  R("core", "common", "damaged", (r) => ({ k: "thorns", n: r.int(2, 3) })),
  R("core", "common", "move", (r) => ({ k: "block", n: r.int(2, 3) })),
  R("core", "rare", "cardsPlayed", () => ({ k: "draw", n: 1 }), { every: [4, 4] }),
  R("core", "rare", "cardsPlayed", (r) => ({ k: "dmgRandom", n: r.int(3, 5) }), { every: [3, 3] }),
  R("core", "epic", "always", () => ({ k: "stat", stat: "freeMoves", n: 1 })),
  R("core", "rare", "always", () => ({ k: "stat", stat: "hasteMoves", n: 1 })),
  R("core", "rare", "always", () => ({ k: "stat", stat: "blockBonus", n: 1 })),
  R("core", "common", "always", () => ({ k: "stat", stat: "lootBonus", n: 1 })),
  R("core", "rare", "always", () => ({ k: "stat", stat: "doorChoices", n: 1 })),
  R("core", "common", "always", (r) => ({ k: "stat", stat: "goldBonus", n: r.int(6, 10) })),
  R("core", "epic", "always", () => ({ k: "stat", stat: "attackBonus", n: 1 })),
  R("core", "epic", "always", () => ({ k: "stat", stat: "maxEnergy", n: 1 })),
  R("core", "epic", "always", () => ({ k: "stat", stat: "handSize", n: 1 })),
  R("aspect", "common", "aspectPlayed", (r) => ({ k: "block", n: r.int(2, 3) }), { perAspect: true }),
  R("aspect", "rare", "aspectPlayed", (r) => ({ k: "dmgRandom", n: r.int(2, 3) }), { perAspect: true }),
  R("aspect", "rare", "aspectPlayed", () => ({ k: "draw", n: 1 }), { perAspect: true, every: [3, 3] }),
  R("gravitics", "common", "push", (r) => ({ k: "block", n: r.int(1, 2) }), { aspect: "gravitics" }),
  R("gravitics", "rare", "push", (r) => ({ k: "dmgRandom", n: r.int(1, 2) }), { aspect: "gravitics" }),
  R("plasma", "common", "combatStart", (r) => ({ k: "burnAll", n: r.int(2, 3) }), { aspect: "plasma" }),
  R("plasma", "rare", "turnStart", (r) => ({ k: "burnRandom", n: r.int(1, 2) }), { aspect: "plasma" }),
  R("plasma", "rare", "always", () => ({ k: "stat", stat: "burnBonus", n: 1 }), { aspect: "plasma" }),
  R("fission", "common", "combatStart", (r) => ({ k: "fractureAll", n: r.int(1, 2) }), { aspect: "fission" }),
  R("refraction", "common", "combatStart", (r) => ({ k: "block", n: r.int(8, 12) }), { aspect: "refraction" }),
  R("refraction", "rare", "always", () => ({ k: "stat", stat: "startBlock", n: 4 }), { aspect: "refraction" }),
  R("gravitics", "common", "move", () => ({ k: "draw", n: 1 }), { aspect: "gravitics", every: [2, 2] }),
  R("gravitics", "epic", "kill", () => ({ k: "moves", n: 1 }), { aspect: "gravitics" }),
  R("core", "epic", "turnStart", () => ({ k: "moves", n: 1 }), { every: [2, 2] }),
  R("core", "epic", "combatStart", () => ({ k: "moves", n: 1 })),
  R("chrono", "epic", "cardsPlayed", () => ({ k: "moves", n: 1 }), { aspect: "chrono", every: [3, 3] }),
  R("gravitics", "rare", "move", (r) => ({ k: "dmgAdjacent", n: r.int(2, 3) }), { aspect: "gravitics" }),
  R("predation", "common", "kill", (r) => ({ k: "heal", n: r.int(3, 4) }), { aspect: "predation" }),
  R("chrono", "rare", "cardsPlayed", () => ({ k: "energy", n: 1 }), { aspect: "chrono", every: [4, 4] }),
  R("psionics", "common", "turnStart", () => ({ k: "draw", n: 1 }), { aspect: "psionics", every: [2, 2] }),
  R("collision", "common", "always", () => ({ k: "stat", stat: "bumpBonus", n: 2 })),
  R("collision", "rare", "bump", (r) => ({ k: "block", n: r.int(2, 3) })),
  R("collision", "rare", "bump", () => ({ k: "energy", n: 1 }), { every: [3, 3] }),
  R("discord", "rare", "kill", (r) => ({ k: "dmgRandom", n: r.int(3, 5) })),
  R("core", "common", "pulse", (r) => ({ k: "block", n: r.int(3, 5) })),
  R("core", "common", "pulse", () => ({ k: "draw", n: 1 })),
  R("core", "rare", "pulse", () => ({ k: "energy", n: 1 }), { every: [2, 2] }),
  R("discord", "rare", "pulse", (r) => ({ k: "dmgRandom", n: r.int(3, 5) })),
  R("frequency", "common", "pulse", () => ({ k: "empower", n: 2 }), { aspect: "frequency" }),
  R("frequency", "epic", "pulse", () => ({ k: "moves", n: 1 }), { aspect: "frequency", every: [2, 2] }),
  R("discord", "common", "damaged", (r) => ({ k: "block", n: r.int(2, 3) })),
  R("discord", "rare", "damaged", (r) => ({ k: "empower", n: r.int(2, 3) })),

  R("core", "common", "turnEnd", () => ({ k: "block", n: 3 }), { scale: "energyLeft" }),
  R("core", "rare", "turnEnd", () => ({ k: "heal", n: 1 }), { scale: "energyLeft" }),
  R("core", "common", "turnEnd", () => ({ k: "empower", n: 2 }), { scale: "energyLeft" }),
  R("core", "rare", "turnEnd", () => ({ k: "storeEnergy", n: 1 }), { scale: "energyLeft" }),
  R("core", "rare", "turnEnd", () => ({ k: "nextDraw", n: 1 }), { scale: "energyLeft" }),
  R("core", "rare", "turnEnd", () => ({ k: "dmgRandom", n: 3 }), { scale: "energyLeft" }),
  R("core", "common", "turnEnd", () => ({ k: "block", n: 4 }), { scale: "movesLeft" }),
  R("core", "rare", "turnEnd", () => ({ k: "empower", n: 3 }), { scale: "movesLeft" }),
  R("core", "common", "turnEnd", () => ({ k: "block", n: 2 }), { scale: "handLeft" }),
  R("core", "rare", "turnEnd", () => ({ k: "dmgRandom", n: 2 }), { scale: "handLeft" }),
  R("core", "rare", "turnStart", () => ({ k: "block", n: 0.5 }), { scale: "blockLeft" }),
  R("core", "rare", "turnStart", () => ({ k: "empower", n: 0.5 }), { scale: "blockLeft" }),
  R("core", "common", "damaged", (r) => ({ k: "empower", n: r.int(1, 2) })),
  R("core", "rare", "kill", (r) => ({ k: "empower", n: r.int(2, 3) })),
  R("core", "common", "kill", (r) => ({ k: "gold", n: r.int(2, 4) })),
  R("core", "rare", "reshuffle", () => ({ k: "energy", n: 1 })),
  R("core", "common", "reshuffle", (r) => ({ k: "block", n: r.int(4, 6) })),
  R("core", "rare", "reshuffle", (r) => ({ k: "empower", n: r.int(3, 4) })),
  R("core", "common", "exhaust", (r) => ({ k: "block", n: r.int(3, 4) })),
  R("core", "rare", "exhaust", (r) => ({ k: "dmgRandom", n: r.int(3, 5) })),
  R("core", "rare", "exhaust", () => ({ k: "draw", n: 1 })),
  R("core", "common", "zeroCost", (r) => ({ k: "block", n: r.int(2, 3) })),
  R("core", "rare", "zeroCost", () => ({ k: "empower", n: 2 })),
  R("core", "rare", "healed", (r) => ({ k: "dmgRandom", n: r.int(2, 3) })),
  R("core", "common", "healed", (r) => ({ k: "block", n: r.int(2, 3) })),
  R("core", "rare", "consumable", () => ({ k: "energy", n: 1 })),
  R("core", "common", "consumable", (r) => ({ k: "heal", n: r.int(4, 6) })),
  R("core", "rare", "consumable", () => ({ k: "draw", n: 2 })),
  R("core", "rare", "turnStart", () => ({ k: "energy", n: 1 }), { cond: "fullHp" }),
  R("core", "common", "turnStart", (r) => ({ k: "block", n: r.int(5, 7) }), { cond: "lowHp" }),
  R("core", "rare", "turnStart", () => ({ k: "empower", n: 1 }), { scale: "missingHp10" }),
  R("core", "common", "turnStart", () => ({ k: "block", n: 1 }), { scale: "enemies" }),
  R("core", "common", "combatStart", () => ({ k: "block", n: 1 }), { scale: "gold25" }),
  R("core", "rare", "always", () => ({ k: "stat", stat: "lowHpAttack", n: 2 })),
  R("core", "rare", "always", () => ({ k: "stat", stat: "backstabBonus", n: 3 })),

  R("gravitics", "common", "voidFall", (r) => ({ k: "heal", n: r.int(3, 4) }), { aspect: "gravitics" }),
  R("gravitics", "rare", "voidFall", () => ({ k: "energy", n: 1 }), { aspect: "gravitics" }),
  R("gravitics", "rare", "push", () => ({ k: "empower", n: 1 }), { aspect: "gravitics" }),
  R("gravitics", "rare", "terrainMade", () => ({ k: "energy", n: 1 }), { aspect: "gravitics", every: [2, 2] }),
  R("plasma", "common", "burnTick", () => ({ k: "block", n: 1 }), { aspect: "plasma" }),
  R("plasma", "rare", "burnTick", () => ({ k: "heal", n: 1 }), { aspect: "plasma" }),
  R("plasma", "rare", "terrainMade", (r) => ({ k: "burnRandom", n: r.int(2, 3) }), { aspect: "plasma" }),
  R("refraction", "common", "crystalBreak", (r) => ({ k: "dmgRandom", n: r.int(3, 4) }), { aspect: "refraction" }),
  R("refraction", "rare", "crystalBreak", () => ({ k: "empower", n: 2 }), { aspect: "refraction" }),
  R("refraction", "common", "terrainMade", () => ({ k: "draw", n: 1 }), { aspect: "refraction" }),
  R("refraction", "rare", "turnStart", () => ({ k: "block", n: 0.5 }), { aspect: "refraction", scale: "blockLeft" }),
  R("gravitics", "common", "move", () => ({ k: "empower", n: 1 }), { aspect: "gravitics" }),
  R("fission", "rare", "turnEnd", () => ({ k: "fractureRandom", n: 1 }), { aspect: "fission", scale: "energyLeft" }),
  R("fission", "common", "exhaust", (r) => ({ k: "fractureAll", n: r.int(1, 1) }), { aspect: "fission" }),
  R("chrono", "common", "zeroCost", () => ({ k: "draw", n: 1 }), { aspect: "chrono", every: [2, 2] }),
  R("chrono", "rare", "cardsPlayed", (r) => ({ k: "empower", n: r.int(3, 4) }), { aspect: "chrono", every: [3, 3] }),
  R("psionics", "common", "stunned", () => ({ k: "draw", n: 1 }), { aspect: "psionics" }),
  R("psionics", "rare", "stunned", (r) => ({ k: "empower", n: r.int(3, 4) }), { aspect: "psionics" }),
  R("psionics", "common", "illusion", () => ({ k: "draw", n: 2 }), { aspect: "psionics" }),
  R("psionics", "rare", "turnEnd", () => ({ k: "nextDraw", n: 0.5 }), { aspect: "psionics", scale: "handLeft" }),
  R("predation", "rare", "always", () => ({ k: "stat", stat: "corruptionAttack", n: 1 }), { aspect: "predation" }),
  R("predation", "common", "turnStart", () => ({ k: "block", n: 2 }), { aspect: "predation", scale: "corruption10" }),
  R("predation", "rare", "healed", () => ({ k: "empower", n: 2 }), { aspect: "predation" }),
  R("predation", "rare", "combatStart", () => ({ k: "absorb", n: 1 }), { aspect: "predation" }),
  R("predation", "rare", "kill", () => ({ k: "absorb", n: 1 }), { aspect: "predation", every: [3, 3] }),
  R("chrono", "common", "temporalPlayed", (r) => ({ k: "block", n: r.int(2, 3) }), { aspect: "chrono" }),
  R("chrono", "rare", "temporalPlayed", (r) => ({ k: "dmgRandom", n: r.int(3, 4) }), { aspect: "chrono" }),
  R("psionics", "common", "hijacked", () => ({ k: "draw", n: 1 }), { aspect: "psionics" }),
  R("psionics", "rare", "hijacked", () => ({ k: "storeEnergy", n: 1 }), { aspect: "psionics" }),
  R("gravitics", "common", "riftUsed", () => ({ k: "empower", n: 2 }), { aspect: "gravitics" }),
  R("gravitics", "rare", "riftUsed", (r) => ({ k: "dmgRandom", n: r.int(3, 4) }), { aspect: "gravitics" }),
  R("plasma", "rare", "contagion", (r) => ({ k: "burnRandom", n: r.int(2, 3) }), { aspect: "plasma" }),
  R("fission", "rare", "disintegrate", () => ({ k: "fractureRandom", n: 2 }), { aspect: "fission" }),
  R("collision", "rare", "bump", () => ({ k: "empower", n: 2 })),
  R("robotics", "common", "summoned", (r) => ({ k: "block", n: r.int(2, 3) }), { aspect: "robotics" }),
  R("robotics", "rare", "summoned", () => ({ k: "draw", n: 1 }), { aspect: "robotics", every: [2, 2] }),
  R("robotics", "rare", "summoned", () => ({ k: "empower", n: 2 }), { aspect: "robotics" }),
  R("robotics", "rare", "always", () => ({ k: "stat", stat: "automatonPower", n: 1 }), { aspect: "robotics" }),
  R("robotics", "common", "summoned", (r) => ({ k: "dmgRandom", n: r.int(2, 3) }), { aspect: "robotics" }),
  R("robotics", "rare", "summoned", () => ({ k: "heal", n: 2 }), { aspect: "robotics" }),
  R("robotics", "common", "turnStart", () => ({ k: "block", n: 2 }), { aspect: "robotics", scale: "allies" }),
  R("robotics", "rare", "turnEnd", () => ({ k: "empower", n: 1 }), { aspect: "robotics", scale: "allies" }),
]

interface TrigInfo {
  mult: number
  aspect?: Aspect
  family?: string
  every?: [number, number]
  only?: PassiveEffect["k"][]
}

const TRIGGERS: Partial<Record<Trigger, TrigInfo>> = {
  combatStart: { mult: 3 },
  turnStart: { mult: 1, every: [1, 3] },
  kill: { mult: 1.2 },
  damaged: { mult: 1 },
  move: { mult: 0.8 },
  turnEnd: { mult: 1 },
  healed: { mult: 1 },
  aspectPlayed: { mult: 0.7 },
  push: { mult: 0.7, aspect: "gravitics" },
  bump: { mult: 0.9, aspect: "gravitics" },
  cardsPlayed: { mult: 1.3, every: [3, 4] },
  burnTick: { mult: 0.4, aspect: "plasma" },
  exhaust: { mult: 1.1 },
  zeroCost: { mult: 0.8 },
  reshuffle: { mult: 2 },
  consumable: { mult: 2.5 },
  stunned: { mult: 1.2, aspect: "psionics" },
  crystalBreak: { mult: 1, aspect: "refraction" },
  terrainMade: { mult: 1 },
  voidFall: { mult: 1.8, aspect: "gravitics" },
  illusion: { mult: 2 },
  summoned: { mult: 1.1, aspect: "robotics" },
  contagion: { mult: 1.2, aspect: "plasma" },
  disintegrate: { mult: 1.3, aspect: "fission" },
  riftUsed: { mult: 0.9, aspect: "gravitics" },
  temporalPlayed: { mult: 0.7, aspect: "chrono" },
  displaced: { mult: 0.6 },
  reaction: { mult: 1.3 },
  hijacked: { mult: 1.4, aspect: "psionics" },
  pulse: { mult: 1.3 },
}

interface PayInfo {
  unit: number
  aspect?: Aspect
  triggers?: Trigger[]
  never?: Trigger[]
  max?: number
}

const PAYLOADS: Partial<Record<PassiveEffect["k"], PayInfo>> = {
  block: { unit: 1 },
  draw: { unit: 3, max: 2 },
  energy: { unit: 5, max: 1 },
  dmgAdjacent: { unit: 1.2 },
  dmgRandom: { unit: 1 },
  burnRandom: { unit: 1, aspect: "plasma" },
  burnAll: { unit: 2.5, aspect: "plasma", max: 3 },
  fractureRandom: { unit: 1.2, aspect: "fission" },
  fractureAll: { unit: 3, aspect: "fission", max: 2 },
  heal: { unit: 1.5, never: ["healed"] },
  thorns: { unit: 1, triggers: ["damaged"] },
  empower: { unit: 1 },
  storeEnergy: { unit: 4, triggers: ["turnEnd"], max: 1 },
  nextDraw: { unit: 3, triggers: ["turnEnd"], max: 1 },
  moves: { unit: 2.5, max: 1 },
  absorb: { unit: 6, aspect: "predation", max: 1 },
  gold: { unit: 1, max: 4, never: ["turnStart", "turnEnd", "move", "cardsPlayed", "aspectPlayed", "damaged", "burnTick", "displaced", "push", "bump", "zeroCost", "temporalPlayed", "exhaust", "healed", "riftUsed"] },
  afflict: { unit: 1.3, triggers: ["displaced", "bump"], max: 3 },
}

function composePassive(rng: Rng, opts: { uid: string; rarity?: Rarity; aspects: Aspect[]; families: string[]; unlocked?: string[]; force?: Trigger }): Passive | null {
  const has = (a?: Aspect) => !a || opts.aspects.includes(a)
  const trigs = (Object.keys(TRIGGERS) as Trigger[]).filter((t) => {
    const ti = TRIGGERS[t]!
    if (opts.unlocked && !triggerUnlocked(opts.unlocked, t)) return false
    if (t === "aspectPlayed" && !opts.aspects.length) return false
    if (opts.force && t !== opts.force) return false
    return has(ti.aspect)
  })
  if (!trigs.length) return null
  const trigger = rng.pick(trigs)
  const ti = TRIGGERS[trigger]!
  const rarity: Rarity = opts.rarity ?? (rng.chance(0.3) ? "rare" : "common")
  const pays = (Object.keys(PAYLOADS) as PassiveEffect["k"][]).filter((k) => {
    const pi = PAYLOADS[k]!
    if (k === "moves" && (rarity === "common" || rarity === "rare")) return false
    if (pi.triggers && !pi.triggers.includes(trigger)) return false
    if (pi.never?.includes(trigger)) return false
    return has(pi.aspect)
  })
  if (!pays.length) return null
  const k = rng.pick(pays)
  const pi = PAYLOADS[k]!
  const budget = ({ common: 3, rare: 5, epic: 7.5, legendary: 10, cosmic: 13 }[rarity]) * ti.mult
  let every = ti.every ? rng.int(ti.every[0], ti.every[1]) : undefined
  let value = budget * (every ?? 1)
  let n = Math.round(value / pi.unit + rng.float(-0.3, 0.3))
  if (n < 1) {
    const need = Math.min(4, Math.ceil(pi.unit / Math.max(0.1, budget)))
    every = Math.max(every ?? 1, need)
    value = budget * every
    n = Math.max(1, Math.round(value / pi.unit))
  }
  if (pi.max) n = Math.min(pi.max, n)
  if (every === 1) every = undefined
  const aspect = trigger === "aspectPlayed" ? rng.pick(opts.aspects) : ti.aspect ?? pi.aspect
  const effect: PassiveEffect = k === "afflict" ? { k: "afflict", status: rng.pick(["burn", "fracture", "bleed", "corrode", "lockon"] as const), n } : ({ k, n } as PassiveEffect)
  const name = passiveName(rng, { trigger, effect, aspect })
  const parts = [...new Set([trigger === "aspectPlayed" ? aspect : ti.aspect, pi.aspect].filter((a): a is Aspect => !!a))]
  const out: Passive = { uid: opts.uid, name, trigger, aspect: aspect ?? parts[0], every, effect, rarity, icon: Math.floor(rng.next() * 2 ** 31), family: ti.aspect ?? "core" }
  if (parts.length > 1) out.aspects = parts
  return out
}

export function generatePassive(
  rng: Rng,
  opts: { uid: string; rarity?: Rarity; aspects: Aspect[]; families: string[]; exclude?: Passive[]; unlocked?: string[] },
): Passive {
  if (opts.rarity === "legendary" || opts.rarity === "cosmic" || !rng.chance(0.25)) {
    const composed = composePassive(rng, opts)
    if (composed) return composed
  }
  const pool = PASSIVE_TPLS.filter((t) => {
    if (t.trigger !== "always" && !t.scale && !t.cond) return false
    if (opts.unlocked && (!triggerUnlocked(opts.unlocked, t.trigger) || (t.scale && !opts.unlocked.includes("passive:scale")))) return false
    const famOk = t.family === "core" || t.family === "aspect" || opts.families.includes(t.family) || (t.aspect && opts.aspects.includes(t.aspect))
    const aspOk = !t.aspect || opts.aspects.includes(t.aspect)
    const rarOk = !opts.rarity || t.rarity === opts.rarity
    return famOk && aspOk && rarOk && (!t.perAspect || opts.aspects.length > 0)
  })
  const tpl = rng.pick(pool.length ? pool : PASSIVE_TPLS.filter((t) => t.family === "core" && t.trigger === "always"))
  const aspect = tpl.perAspect ? rng.pick(opts.aspects) : tpl.aspect
  const every = tpl.every ? rng.int(tpl.every[0], tpl.every[1]) : undefined
  const effect = tpl.effect(rng)
  const name = passiveName(rng, { trigger: tpl.trigger, effect, aspect })
  return {
    uid: opts.uid,
    name,
    trigger: tpl.trigger,
    aspect,
    every,
    scale: tpl.scale,
    cond: tpl.cond,
    effect,
    rarity: tpl.rarity,
    icon: Math.floor(rng.next() * 2 ** 31),
    family: tpl.family,
  }
}

export const passiveLineages = (r: Passive): Aspect[] => (r.aspects?.length ? r.aspects : r.aspect ? [r.aspect] : [])

export function generatePassiveFor(rng: Rng, lineage: Aspect[], opts: { uid: string; rarity?: Rarity; families: string[]; unlocked?: string[]; ok?: (r: Passive) => boolean }): Passive {
  const same = (r: Passive) => {
    const got = passiveLineages(r)
    return got.length === lineage.length && lineage.every((a) => got.includes(a))
  }
  let last: Passive | null = null
  for (const want of lineage.length > 1 ? [lineage, [lineage[0]]] : [lineage]) {
    for (let i = 0; i < 40; i++) {
      const r = generatePassive(rng, { ...opts, aspects: want })
      last = r
      if ((want === lineage ? same(r) : passiveLineages(r).length === 1) && (!opts.ok || opts.ok(r))) return r
    }
    if (want.length > 1) {
      for (let i = 0; i < 20; i++) {
        const r = composePassive(rng, { ...opts, aspects: want, force: "aspectPlayed" })
        if (!r) break
        if (!r.aspects) {
          r.aspect = want[0]
          r.aspects = [...want]
          r.every = (r.every ?? 1) * 2
        }
        last = r
        if (!opts.ok || opts.ok(r)) return r
      }
    }
  }
  return last!
}

type ConsTpl = (rng: Rng, uid: string) => Omit<Card, "uid" | "name" | "icon" | "tpl" | "aspect" | "rarity">

const CONS_TPLS: ConsTpl[] = [
  (r) => ({ cost: 0, kind: "skill", target: { kind: "self" }, effects: [{ k: "heal", n: r.int(10, 16) }] }),
  () => ({ cost: 0, kind: "skill", target: { kind: "self" }, effects: [{ k: "energy", n: 2 }] }),
  (r) => ({ cost: 0, kind: "skill", target: { kind: "self" }, effects: [{ k: "block", n: r.int(12, 16) }] }),
  (r) => ({ cost: 0, kind: "attack", target: { kind: "ranged", range: 5, needsEnemy: true }, effects: [{ k: "dmg", n: r.int(10, 14) }] }),
  (r) => ({ cost: 0, kind: "attack", target: { kind: "cell", range: 5, radius: 1 }, effects: [{ k: "dmg", n: r.int(5, 7) }, { k: "burn", n: 2 }] }),
  () => ({ cost: 0, kind: "move", target: { kind: "blink", range: 6 }, effects: [] }),
  () => ({ cost: 0, kind: "skill", target: { kind: "self" }, effects: [{ k: "draw", n: 3 }] }),
  () => ({ cost: 0, kind: "skill", target: { kind: "ranged", range: 6, needsEnemy: true }, effects: [{ k: "stun" }, { k: "decrypt" }] }),
  (r) => ({ cost: 0, kind: "skill", target: { kind: "nova" }, effects: [{ k: "push", n: 2 }, { k: "fracture", n: r.int(1, 2) }] }),
]

export function generateConsumable(rng: Rng, uid: string): Consumable {
  const tpl = rng.pick(CONS_TPLS)
  const base = tpl(rng, uid)
  const name = consumableName(rng, base)
  const icon = Math.floor(rng.next() * 2 ** 31)
  return {
    uid,
    name,
    icon,
    card: { ...base, uid: uid + "c", tpl: "consumable", name, aspect: "neutral", rarity: "common", icon, exhaust: true },
  }
}

const BOONS: StatMod[] = [
  { stat: "maxEnergy", n: 1 },
  { stat: "handSize", n: 1 },
  { stat: "attackBonus", n: 1 },
  { stat: "blockBonus", n: 2 },
  { stat: "maxHp", n: 12 },
  { stat: "startBlock", n: 6 },
  { stat: "goldBonus", n: 12 },
]

const BANES: StatMod[] = [
  { stat: "maxHp", n: -10 },
  { stat: "combatStartSelfDmg", n: 3 },
  { stat: "firstCardTax", n: 1 },
  { stat: "enemyHpBonus", n: 3 },
  { stat: "enemyStartBlock", n: 4 },
  { stat: "corruption", n: 5 },
  { stat: "handSize", n: -1 },
  { stat: "corruptionPerCombat", n: 1 },
]

const BOON_WEIGHT: Record<string, number> = { maxEnergy: 3, handSize: 2.5 }

export function generateMutation(rng: Rng, uid: string, baneOnly = false, boonOnly = false): Mutation {
  const boon = baneOnly ? null : rng.pick(BOONS)
  const strong = boon ? (BOON_WEIGHT[boon.stat] ?? 1) > 2 : false
  const banes = BANES.filter((b) => !boon || b.stat !== boon.stat)
  let bane: Mutation["bane"] = { ...rng.pick(banes) }
  if (strong) bane = { ...bane, n: bane.n * 2 }
  if (boonOnly && boon) bane = null
  const noun = rng.pick(MUTATION_NOUNS)
  const aspect = rng.pick(["gravitics", "fission", "predation", "psionics"] as const)
  const adj = rng.pick(ASPECT_ADJ[aspect])
  const name = { fr: `${noun.fr} ${noun.g === "m" ? adj.m : adj.f}`, en: `${adj.en} ${noun.en}` }
  return { uid, name, boon, bane, icon: Math.floor(rng.next() * 2 ** 31) }
}
