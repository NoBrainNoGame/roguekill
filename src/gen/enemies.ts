import { Rng } from "../engine/rng"
import { BOSS_MECHS, BOSS_MECHS_ACT1, type Behavior, type Bestiary, type Species, type Trait } from "../game/types"
import { BALANCE } from "../game/balance"
import { enemyName } from "./lexicon"
import { behaviorUnlocked, traitUnlocked } from "../game/unlocks"

interface BehaviorBase {
  hp: number
  dmg: number
  range: [number, number]
  move: number
  traits: Trait[]
}

const BASES: Record<Behavior, BehaviorBase> = {
  brute: { hp: 18, dmg: 6, range: [1, 1], move: 2, traits: ["shielded", "heavy", "swift", "thorns", "explosive", "regen", "flying", "jammed", "berserk", "splitting", "pyrophore", "minelayer", "piercing", "shrouded"] },
  archer: { hp: 11, dmg: 5, range: [4, 5], move: 2, traits: ["mirage", "flying", "jammed", "regen", "swift", "minelayer", "piercing", "shrouded"] },
  mortar: { hp: 12, dmg: 7, range: [4, 6], move: 1, traits: ["heavy", "shielded", "regen", "jammed", "explosive"] },
  charger: { hp: 15, dmg: 5, range: [3, 4], move: 2, traits: ["shielded", "heavy", "thorns", "flying", "explosive", "minelayer", "piercing"] },
  hexer: { hp: 10, dmg: 3, range: [9, 9], move: 1, traits: ["mirage", "jammed", "flying", "regen"] },
  summoner: { hp: 14, dmg: 2, range: [9, 9], move: 1, traits: ["heavy", "regen", "jammed", "shielded"] },
  guardian: { hp: 16, dmg: 4, range: [2, 2], move: 2, traits: ["shielded", "heavy", "thorns", "regen", "splitting"] },
  kamikaze: { hp: 7, dmg: 7, range: [1, 1], move: 3, traits: ["flying", "swift", "splitting", "jammed", "shrouded"] },
  harpooner: { hp: 12, dmg: 3, range: [4, 5], move: 2, traits: ["shielded", "heavy", "jammed", "berserk", "pyrophore", "piercing"] },
  shover: { hp: 16, dmg: 4, range: [1, 1], move: 2, traits: ["heavy", "thorns", "berserk", "shielded", "splitting", "piercing"] },
  leech: { hp: 15, dmg: 5, range: [1, 1], move: 2, traits: ["swift", "flying", "berserk", "regen", "jammed", "shrouded"] },
  blinker: { hp: 10, dmg: 6, range: [1, 1], move: 1, traits: ["mirage", "berserk", "explosive", "jammed", "shrouded"] },
  pyro: { hp: 11, dmg: 4, range: [4, 5], move: 2, traits: ["pyrophore", "explosive", "regen", "jammed"] },
  healer: { hp: 13, dmg: 3, range: [3, 3], move: 2, traits: ["shielded", "flying", "regen", "splitting"] },
  siege: { hp: 14, dmg: 6, range: [5, 6], move: 1, traits: ["heavy", "shielded", "regen", "jammed", "piercing", "shrouded"] },
  caller: { hp: 15, dmg: 2, range: [9, 9], move: 1, traits: ["heavy", "regen", "shielded", "thorns"] },
}

const BODY_OF: Partial<Record<Behavior, number[]>> = {
  brute: [0, 2],
  archer: [1, 3],
  mortar: [4, 5],
  charger: [2, 6],
  hexer: [5, 4],
  summoner: [4, 0],
  guardian: [2, 0],
  kamikaze: [6],
  harpooner: [7, 1],
  shover: [8, 2],
  leech: [7, 4],
  blinker: [3, 5],
  pyro: [6, 4],
  healer: [5, 1],
  siege: [4, 6],
  caller: [5, 0],
}

const ALL_TRAITS: Trait[] = ["shielded", "heavy", "swift", "flying", "pyrophore", "mirage", "explosive", "regen", "thorns", "berserk", "jammed", "splitting", "minelayer", "shrouded", "piercing"]

function pickTraits(rng: Rng, preferred: Trait[], count: number): Trait[] {
  const out: Trait[] = []
  const base = rng.chance(0.6) ? preferred : [...preferred, ...ALL_TRAITS.filter((t) => !preferred.includes(t) && t !== "mirage")]
  const pool = [...new Set(base)]
  const avail = traitFilter ? pool.filter(traitFilter) : [...pool]
  while (out.length < count && avail.length) {
    const t = avail.splice(Math.floor(rng.next() * avail.length), 1)[0]
    if (t === "flying" && out.includes("heavy")) continue
    if (t === "heavy" && out.includes("flying")) continue
    out.push(t)
  }
  return out
}

function makeSpecies(rng: Rng, id: string, act: number, behaviors: Behavior[], tier: Species["tier"], traitCount: number): Species {
  const main = behaviors[0]
  const base = BASES[main]
  const actMult = 1 + BALANCE.enemyHpActGrowth * (act - 1)
  const traits = pickTraits(rng, base.traits, traitCount)
  let hp = Math.round(base.hp * actMult * rng.float(0.85, 1.15))
  let dmg = Math.round(base.dmg + BALANCE.enemyDmgPerAct * (act - 1) + rng.float(-0.4, 0.6))
  if (traits.includes("mirage")) hp = Math.round(hp * 0.8)
  if (traits.includes("shielded")) hp = Math.round(hp * 0.9)
  let move = base.move + (traits.includes("swift") ? 1 : 0)
  if (tier === "boss") {
    hp = BALANCE.bossHp[act] + rng.int(-6, 6)
    dmg += BALANCE.bossDmgBonus
    move = 2
  }
  if (tier === "minion") {
    hp = Math.round(6 + 2 * act + rng.int(0, 2))
    dmg = 3 + act
  }
  return {
    id,
    name: enemyName(behaviors, traits, tier, rng),
    behaviors,
    traits,
    hp,
    dmg: Math.max(1, dmg),
    range: rng.int(base.range[0], base.range[1]),
    move,
    tier,
    sprite: Math.floor(rng.next() * 2 ** 31),
    body: rng.pick(BODY_OF[behaviors[0]] ?? [0]),
  }
}

let traitFilter: ((t: Trait) => boolean) | null = null

export function generateBestiary(rng: Rng, act: number, unlocked?: string[]): Bestiary {
  traitFilter = unlocked ? (t) => traitUnlocked(unlocked, t) : null
  try {
    return generateBestiaryInner(rng, act, unlocked)
  } finally {
    traitFilter = null
  }
}

function generateBestiaryInner(rng: Rng, act: number, unlocked?: string[]): Bestiary {
  const okB = (list: Behavior[]) => {
    const f = unlocked ? list.filter((b) => behaviorUnlocked(unlocked, b)) : list
    return f.length ? f : list.slice(0, 1)
  }
  const melee: Behavior[] = okB(["brute", "leech", "shover", "kamikaze", "blinker"])
  const ranged: Behavior[] = okB(["archer", "harpooner", "charger"])
  const artillery: Behavior[] = okB(["mortar", "pyro", "hexer", "siege"])
  const support: Behavior[] = okB(["summoner", "guardian", "healer"])
  const behaviorsPool: Behavior[][] = [melee, ranged, artillery, support, [...melee, ...ranged], [...artillery, ...support, ...melee]]
  const used = new Set<Behavior>()
  const species: Species[] = behaviorsPool.map((pool, i) => {
    const fresh = pool.filter((b) => !used.has(b))
    const b = rng.pick(fresh.length ? fresh : pool)
    used.add(b)
    const traitCount = act === 1 ? (rng.chance(0.35) ? 1 : 0) : act === 2 ? (rng.chance(0.75) ? 1 : 0) : rng.int(1, 2)
    const others = [...melee, ...ranged, ...artillery, ...support].filter((x) => x !== b && !pool.includes(x))
    const dual = others.length && rng.chance(act === 1 ? 0.15 : act === 2 ? 0.3 : 0.45)
    const behaviors: Behavior[] = dual ? [b, rng.pick(others)] : [b]
    const sp = makeSpecies(rng, `a${act}s${i}`, act, behaviors, "normal", traitCount)
    if (dual) sp.dmg = Math.max(1, Math.round(sp.dmg * 0.7))
    return sp
  })
  const minion = makeSpecies(rng, `a${act}m`, act, ["brute"], "minion", rng.chance(0.4) ? 1 : 0)
  minion.traits = minion.traits.filter((t) => t === "explosive" || t === "flying" || t === "swift")
  minion.name = enemyName(minion.behaviors, minion.traits, "minion")
  const bossPool: Behavior[] = okB(["brute", "archer", "mortar", "charger", "hexer", "summoner", "harpooner", "shover", "pyro", "leech", "blinker"])
  const b1 = rng.pick(bossPool)
  const b2 = rng.pick(bossPool.filter((b) => b !== b1))
  const boss = makeSpecies(rng, `a${act}b`, act, [b1, b2], "boss", 0)
  const tf = (l: Trait[]) => {
    const f = traitFilter ? l.filter(traitFilter) : l
    return f.length ? f : l.slice(0, 1)
  }
  const bossTraits: Trait[] = [rng.pick(tf(["heavy", "flying"]))]
  boss.traits = bossTraits
  boss.mech = rng.pick(act === 1 ? BOSS_MECHS_ACT1 : BOSS_MECHS)
  if (boss.mech === "abyss") boss.traits = []
  return { species, minion, boss }
}

export function withExtraTraits(rng: Rng, s: Species, count: number, unlocked?: string[]): Species {
  if (count <= 0) return s
  traitFilter = unlocked ? (t) => traitUnlocked(unlocked, t) : null
  const extra = pickTraits(rng, BASES[s.behaviors[0]].traits.filter((t) => !s.traits.includes(t) && !(t === "flying" && s.traits.includes("heavy")) && !(t === "heavy" && s.traits.includes("flying"))), count)
  traitFilter = null
  if (!extra.length) return s
  const traits = [...s.traits, ...extra]
  return {
    ...s,
    id: `${s.id}x${count}`,
    traits,
    name: s.tier === "boss" ? s.name : enemyName(s.behaviors, traits, s.tier),
    move: s.move + (extra.includes("swift") ? 1 : 0),
  }
}

export function eliteOf(rng: Rng, s: Species, act: number, unlocked?: string[]): Species {
  traitFilter = unlocked ? (t) => traitUnlocked(unlocked, t) : null
  const extra = pickTraits(rng, BASES[s.behaviors[0]].traits.filter((t) => !s.traits.includes(t)), 1)
  traitFilter = null
  const traits = [...s.traits, ...extra]
  return {
    ...s,
    id: s.id + "e",
    name: enemyName(s.behaviors, traits, "elite"),
    tier: "elite",
    hp: Math.round(s.hp * BALANCE.eliteHpMult + BALANCE.eliteHpPerAct * act),
    dmg: s.dmg + BALANCE.eliteDmgBonus,
    traits,
    move: s.move + (extra.includes("swift") ? 1 : 0),
  }
}

/** Its countdown must stay readable, so it never hides its intent. */
export function callerSpecies(rng: Rng, act: number, unlocked?: string[]): Species {
  traitFilter = (t) => t !== "jammed" && t !== "mirage" && t !== "shrouded" && (!unlocked || traitUnlocked(unlocked, t))
  try {
    return makeSpecies(rng, `a${act}call`, act, ["caller"], "normal", act === 1 ? 0 : 1)
  } finally {
    traitFilter = null
  }
}

export function threatOf(s: Species): number {
  const b = s.behaviors[0]
  const table: Record<Behavior, number> = { brute: 1, archer: 1.2, mortar: 1.1, charger: 1.1, hexer: 1, summoner: 1.3, guardian: 0.9, kamikaze: 0.7, harpooner: 1.1, shover: 1, leech: 1.1, blinker: 0.9, pyro: 1, healer: 0.7, siege: 1.1, caller: 1.1 }
  const base = table[b] ?? 1
  return base + s.traits.length * 0.25 + (s.tier === "normal" && s.behaviors.length > 1 ? 0.35 : 0)
}
