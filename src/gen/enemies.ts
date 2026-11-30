import { Rng } from "../engine/rng"
import type { Behavior, Bestiary, Species, Trait } from "../game/types"
import { BALANCE } from "../game/balance"
import { enemyName } from "./lexicon"

interface BehaviorBase {
  hp: number
  dmg: number
  range: [number, number]
  move: number
  traits: Trait[]
}

const BASES: Record<Behavior, BehaviorBase> = {
  brute: { hp: 18, dmg: 6, range: [1, 1], move: 2, traits: ["shielded", "heavy", "swift", "thorns", "explosive", "regen", "flying", "veiled"] },
  archer: { hp: 11, dmg: 5, range: [4, 5], move: 2, traits: ["mirage", "flying", "veiled", "regen", "swift"] },
  mortar: { hp: 12, dmg: 7, range: [4, 6], move: 1, traits: ["heavy", "shielded", "regen", "veiled", "explosive"] },
  charger: { hp: 15, dmg: 5, range: [3, 4], move: 2, traits: ["shielded", "heavy", "thorns", "flying", "explosive"] },
  hexer: { hp: 10, dmg: 3, range: [9, 9], move: 1, traits: ["mirage", "veiled", "flying", "regen"] },
  summoner: { hp: 14, dmg: 2, range: [9, 9], move: 1, traits: ["heavy", "regen", "veiled", "shielded"] },
  guardian: { hp: 16, dmg: 4, range: [2, 2], move: 2, traits: ["shielded", "heavy", "thorns", "regen"] },
}

function pickTraits(rng: Rng, pool: Trait[], count: number): Trait[] {
  const out: Trait[] = []
  const avail = [...pool]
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
    body: rng.int(0, 5),
  }
}

export function generateBestiary(rng: Rng, act: number): Bestiary {
  const behaviorsPool: Behavior[][] = [["brute"], ["archer", "charger"], ["mortar", "hexer"], ["summoner", "guardian", "brute"], ["archer", "mortar", "charger", "hexer"]]
  const species: Species[] = behaviorsPool.map((pool, i) => {
    const b = rng.pick(pool)
    const traitCount = act === 1 ? (rng.chance(0.35) ? 1 : 0) : act === 2 ? (rng.chance(0.75) ? 1 : 0) : rng.int(1, 2)
    return makeSpecies(rng, `a${act}s${i}`, act, [b], "normal", traitCount)
  })
  const minion = makeSpecies(rng, `a${act}m`, act, ["brute"], "minion", rng.chance(0.4) ? 1 : 0)
  minion.traits = minion.traits.filter((t) => t === "explosive" || t === "flying" || t === "swift")
  minion.name = enemyName(minion.behaviors, minion.traits, "minion")
  const bossPool: Behavior[] = ["brute", "archer", "mortar", "charger", "hexer", "summoner"]
  const b1 = rng.pick(bossPool)
  const b2 = rng.pick(bossPool.filter((b) => b !== b1))
  const boss = makeSpecies(rng, `a${act}b`, act, [b1, b2], "boss", 0)
  const bossTraits: Trait[] = [rng.pick(["heavy", "flying"] as Trait[])]
  if (act >= 2) bossTraits.push(rng.pick(["shielded", "regen", "thorns"] as Trait[]))
  if (act >= 3) bossTraits.push("veiled")
  boss.traits = bossTraits
  return { species, minion, boss }
}

export function eliteOf(rng: Rng, s: Species, act: number): Species {
  const extra = pickTraits(rng, BASES[s.behaviors[0]].traits.filter((t) => !s.traits.includes(t)), 1)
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

export function threatOf(s: Species): number {
  const b = s.behaviors[0]
  const base = b === "brute" ? 1 : b === "archer" ? 1.2 : b === "mortar" ? 1.1 : b === "charger" ? 1.1 : b === "hexer" ? 1 : b === "summoner" ? 1.3 : 0.9
  return base + s.traits.length * 0.25
}
