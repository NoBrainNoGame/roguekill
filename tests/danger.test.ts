import { describe, expect, it } from "vitest"
import { key } from "../src/engine/hex"
import { Rng } from "../src/engine/rng"
import { pickTarget, planEnemy } from "../src/game/ai"
import { breakValue, summonDanger, worstSummon } from "../src/game/danger"
import { newMeta } from "../src/game/meta"
import { chooseHero, enterDoor, newRun } from "../src/game/run"
import type { AutoKind, Cell, CombatState, Species, Unit } from "../src/game/types"

const at = (q: number, r = 2) => ({ q, r })
const ally = (id: string, auto: AutoKind, pos: { q: number; r: number }, power = 4, hp = 6): Unit => ({ id, side: "ally", auto, power, pos, hp, maxHp: hp, block: 0, burn: 0, fracture: 0, stun: 0, facing: 2, intents: [] })
const foe = (id: string, pos: { q: number; r: number }): Unit => ({ id, side: "enemy", species: "foe", pos, hp: 40, maxHp: 40, block: 0, burn: 0, fracture: 0, stun: 0, facing: 3, intents: [{ k: "idle" }] })

function setup(allies: Unit[], o: Partial<Species> = {}): CombatState {
  const run = newRun(777, newMeta())
  chooseHero(run, run.heroChoices![0])
  run.passives = []
  run.aspects = []
  enterDoor(run, Math.max(0, run.doors.findIndex((d) => d.type === "combat")))
  const cs = run.combat!
  const cells: Record<string, Cell> = {}
  for (let q = 0; q <= 9; q++) for (let r = 0; r <= 4; r++) cells[key({ q, r })] = { q, r, t: "floor", deco: 0 }
  cs.cells = cells
  cs.perks = []
  cs.hero.pos = at(0)
  cs.species = { foe: { id: "foe", name: { fr: "foe", en: "foe" }, behaviors: ["brute"], traits: [], hp: 40, dmg: 6, range: 1, move: 2, tier: "normal", sprite: 1, body: 0, ...o } }
  cs.enemies = [foe("e1", at(7))]
  cs.allies = allies
  return cs
}
const struck = (cs: CombatState, u = cs.enemies[0]) => {
  const plan = planEnemy(cs, u, new Rng(3))
  u.pos = plan.path[plan.path.length - 1]
  u.intents = plan.intents
  return pickTarget(cs, u).id
}

describe("enemies weigh the danger of summons", () => {
  it("strikes the most dangerous summon within reach, not the nearest", () => {
    const cs = setup([ally("tame", "aegis", at(6)), ally("mean", "turret", at(6, 3), 6)])
    expect(struck(cs)).toBe("mean")
  })

  it("prefers the summon that is hurting several of them", () => {
    const cs = setup([ally("single", "turret", at(6), 4), ally("crowd", "seismic", at(7, 1), 4)])
    cs.enemies.push(foe("e2", at(8, 1)), foe("e3", at(7, 0)))
    expect(summonDanger(cs, cs.allies![1], cs.enemies[0])).toBeGreaterThan(summonDanger(cs, cs.allies![0], cs.enemies[0]))
    expect(worstSummon(cs, cs.allies!, cs.enemies[0])!.id).toBe("crowd")
  })

  it("prefers to finish off a weak summon over scratching a sturdy one of the same power", () => {
    const cs = setup([ally("sturdy", "golem", at(6), 5, 30), ally("frail", "golem", at(6, 3), 5, 5)])
    expect(struck(cs)).toBe("frail")
  })

  it("still goes for the hero when it can hit it", () => {
    const cs = setup([ally("mean", "turret", at(6), 9)])
    cs.hero.pos = at(5, 3)
    expect(struck(cs)).toBe("hero")
  })

  it("leaves harmless summons alone, unless a condenser is loaded", () => {
    const cs = setup([ally("p", "prism", at(6)), ally("c", "condenser", at(6, 3))])
    expect(struck(cs)).toBe("hero")
    const loaded = setup([ally("p", "prism", at(6)), { ...ally("c", "condenser", at(6, 3)), store: 12 }])
    expect(struck(loaded)).toBe("c")
  })

  it("does not waste a strike on a summon others are already destroying", () => {
    const cs = setup([ally("mean", "turret", at(6), 9, 5), ally("next", "turret", at(6, 3), 4, 5)])
    const other = foe("e2", at(5))
    other.intents = [{ k: "strike", dir: 0, dmg: 6 }]
    other.planTurn = cs.turn
    cs.enemies.push(other)
    expect(breakValue(cs, cs.allies![0], cs.enemies[0])).toBe(0)
    expect(struck(cs)).toBe("next")
  })

  it("among summons barring the way, breaks the most dangerous one", () => {
    const cs = setup([ally("a", "prism", at(5, 1)), ally("b", "aegis", at(5, 2), 5)], { move: 1 })
    for (let r = 0; r <= 4; r++) if (r !== 1 && r !== 2) cs.cells[key(at(5, r))].t = "rock"
    cs.enemies[0].pos = at(6, 1)
    const plan = planEnemy(cs, cs.enemies[0], new Rng(1))
    expect(plan.intents[0].k).toBe("strike")
    const end = plan.path[plan.path.length - 1]
    const dirs = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]]
    const d = dirs[(plan.intents[0] as { dir: number }).dir]
    expect({ q: end.q + d[0], r: end.r + d[1] }).toEqual(at(5, 2))
  })

  it("bosses keep their eyes on the hero", () => {
    const cs = setup([ally("mean", "turret", at(6), 9)], { tier: "boss" })
    expect(pickTarget(cs, cs.enemies[0]).side).toBe("hero")
  })
})
