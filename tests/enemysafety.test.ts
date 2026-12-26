import { describe, expect, it } from "vitest"
import { key } from "../src/engine/hex"
import { Rng } from "../src/engine/rng"
import { planEnemy } from "../src/game/ai"
import { hazardMap, pulsarRays } from "../src/game/combat"
import { newMeta } from "../src/game/meta"
import { chooseHero, enterDoor, newRun } from "../src/game/run"
import type { Cell, CombatState, RunState, Species, Unit } from "../src/game/types"

function setup(): RunState {
  const run = newRun(777, newMeta())
  chooseHero(run, run.heroChoices![0])
  run.passives = []
  run.aspects = []
  enterDoor(run, Math.max(0, run.doors.findIndex((d) => d.type === "combat")))
  const cs = run.combat!
  const cells: Record<string, Cell> = {}
  for (let q = -1; q <= 6; q++) for (let r = -1; r <= 2; r++) cells[key({ q, r })] = { q, r, t: r < 0 ? "rock" : "floor", deco: 0 }
  cs.cells = cells
  cs.hero.pos = { q: 0, r: 1 }
  cs.hero.hp = 40
  cs.hero.maxHp = 40
  cs.energy = 9
  const sp: Species = { id: "t", name: { fr: "T", en: "T" }, behaviors: ["brute"], traits: [], hp: 20, dmg: 3, range: 1, move: 1, tier: "normal", sprite: 1, body: 0 }
  cs.species = { t: sp }
  cs.enemies = []
  cs.moveCount = 0
  return run
}

const enemy = (id: string, q: number, r: number): Unit => ({ id, side: "enemy", species: "t", pos: { q, r }, hp: 20, maxHp: 20, block: 0, burn: 0, fracture: 0, stun: 0, facing: 3, intents: [{ k: "idle" }] })

const dest = (cs: CombatState, u: Unit, seed: number) => planEnemy(cs, u, new Rng(seed)).path.at(-1)!
const seeds = Array.from({ length: 20 }, (_, i) => i + 1)

describe("enemy safety", () => {
  it("attacks from a cell outside the pulsar beam when it can", () => {
    const cs = setup().combat!
    cs.hero.pos = { q: 2, r: 1 }
    cs.cells[key({ q: 6, r: 1 })].t = "pulsar"
    cs.cells[key({ q: 6, r: 1 })].g = 0
    cs.species.t.move = 3
    const u = enemy("a", 4, 1)
    cs.enemies = [u]
    const beam = new Set(pulsarRays(cs, cs.cells[key({ q: 6, r: 1 })]).map(key))
    expect(beam).toContain(key(u.pos))
    for (const s of seeds) {
      const plan = planEnemy(cs, u, new Rng(s))
      expect(beam).not.toContain(key(plan.path.at(-1)!))
      expect(plan.intents[0].k).toBe("strike")
    }
  })

  it("foresees the turn of the pulsar when the gauge is about to fill", () => {
    const cs = setup().combat!
    const cl = cs.cells[key({ q: 3, r: 1 })]
    cl.t = "pulsar"
    cl.g = 0
    const u = enemy("a", 5, 1)
    cs.enemies = [u]
    expect(hazardMap(cs, u).get(key({ q: 5, r: 1 }))).toBe(4)
    cs.moveCount = 2
    expect(hazardMap(cs, u).get(key({ q: 5, r: 1 }))).toBeUndefined()
    expect([...hazardMap(cs, u).keys()].sort()).toEqual(pulsarRays(cs, cl, 1).map(key).sort())
  })

  it("still attacks through a wound but gives up a cell where it would die first", () => {
    const cs = setup().combat!
    cs.hero.pos = { q: 0, r: 1 }
    for (const c of Object.values(cs.cells)) if (c.r !== 1) c.t = "rock"
    cs.cells[key({ q: 5, r: 1 })].t = "pulsar"
    cs.cells[key({ q: 5, r: 1 })].g = 0
    cs.cells[key({ q: 2, r: 0 })].t = "floor"
    const u = enemy("a", 2, 1)
    cs.enemies = [u]
    for (const s of seeds) expect(dest(cs, u, s)).toEqual({ q: 1, r: 1 })
    u.hp = 3
    for (const s of seeds) expect(dest(cs, u, s)).toEqual({ q: 2, r: 0 })
  })

  it("only fears attacks already planned this turn, and never those of a sparing boss", () => {
    const cs = setup().combat!
    const a = enemy("a", 4, 1)
    const b = enemy("b", 5, 2)
    a.intents = [{ k: "lob", cell: { q: 2, r: 1 }, dmg: 5, radius: 1 }]
    cs.enemies = [a, b]
    expect(hazardMap(cs, b).size).toBe(0)
    a.planTurn = cs.turn
    expect(hazardMap(cs, b).get(key({ q: 2, r: 1 }))).toBe(5)
    expect(hazardMap(cs, a).size).toBe(0)
    cs.species.t.tier = "boss"
    expect(hazardMap(cs, b).size).toBe(0)
  })

  it("walks around plasma when another path is as short", () => {
    const cs = setup().combat!
    cs.hero.pos = { q: 0, r: 1 }
    cs.species.t.move = 2
    const u = enemy("a", 3, 0)
    cs.enemies = [u]
    cs.cells[key({ q: 2, r: 1 })].t = "plasma"
    for (const s of seeds) expect(planEnemy(cs, u, new Rng(s)).path.map(key)).not.toContain(key({ q: 2, r: 1 }))
  })
})
