import { describe, expect, it } from "vitest"
import { key } from "../src/engine/hex"
import { endTurn, intentArea } from "../src/game/combat"
import { newMeta } from "../src/game/meta"
import { chooseHero, enterDoor, newRun } from "../src/game/run"
import type { Cell, CombatState, Intent, RunState, Species, Unit } from "../src/game/types"

const HERO = { q: 0, r: 2 }
const at = (q: number) => ({ q, r: 2 })
const blink = (q: number): Intent => ({ k: "blink", cell: at(q) })
const charge: Intent = { k: "charge", dir: 3, dmg: 5, range: 5 }

function setup(it: Intent, o: Partial<Species> = {}): { run: RunState; cs: CombatState; foe: Unit } {
  const run = newRun(777, newMeta())
  chooseHero(run, run.heroChoices![0])
  run.passives = []
  run.aspects = []
  enterDoor(run, Math.max(0, run.doors.findIndex((d) => d.type === "combat")))
  const cs = run.combat!
  const cells: Record<string, Cell> = {}
  for (let q = -1; q <= 9; q++) for (let r = 0; r <= 4; r++) cells[key({ q, r })] = { q, r, t: "floor", deco: 0 }
  cs.cells = cells
  cs.perks = []
  cs.hero.pos = { ...HERO }
  cs.hero.hp = cs.hero.maxHp = 400
  cs.species = { foe: { id: "foe", name: { fr: "foe", en: "foe" }, behaviors: ["brute"], traits: [], hp: 40, dmg: 3, range: 1, move: 1, tier: "normal", sprite: 1, body: 0, ...o } }
  const unit = (id: string, q: number, r: number, intents: Intent[]): Unit => ({ id, side: "enemy", species: "foe", pos: { q, r }, hp: 40, maxHp: 40, block: 0, burn: 0, fracture: 0, stun: 0, facing: 3, intents })
  const foe = unit("e1", 5, 2, [it])
  cs.enemies = [foe, unit("e2", 9, 0, [{ k: "idle" }])]
  return { run, cs, foe }
}

describe("luring enemies with terrain", () => {
  it("an enemy still teleports to a cell turned into a black hole, and falls", () => {
    const { run, cs } = setup(blink(1))
    cs.cells[key(at(1))].t = "void"
    const ev = endTurn(cs, run)
    const order = ev.filter((e) => ["teleport", "fall", "death"].includes(e.t)).map((e) => e.t)
    expect(order).toEqual(["teleport", "fall", "death"])
    expect(cs.enemies.map((e) => e.id)).toEqual(["e2"])
    expect(run.stats.voidKills).toBe(1)
  })

  it("a charging enemy does not stop before a black hole", () => {
    const { run, cs, foe } = setup(charge)
    cs.cells[key(at(3))].t = "void"
    expect(intentArea(cs, foe, charge)).toMatchObject({ cells: [], path: [at(4), at(3)] })
    const ev = endTurn(cs, run)
    expect(ev.find((e) => e.t === "charge")).toMatchObject({ path: [at(5), at(4), at(3)] })
    expect(cs.enemies.map((e) => e.id)).toEqual(["e2"])
    expect(cs.hero.hp).toBe(400)
  })

  it("falls even when the black hole is right in front of it", () => {
    const { run, cs } = setup(charge)
    cs.cells[key(at(4))].t = "void"
    endTurn(cs, run)
    expect(cs.enemies.map((e) => e.id)).toEqual(["e2"])
  })

  it("antigravity enemies cross the black hole and keep their attack", () => {
    const { run, cs } = setup(charge, { traits: ["flying"] })
    cs.cells[key(at(3))].t = "void"
    endTurn(cs, run)
    expect(cs.enemies).toHaveLength(2)
    expect(cs.hero.hp).toBeLessThan(400)
  })

  it("bosses catch themselves on the edge and take damage", () => {
    for (const it of [charge, blink(1)]) {
      const { run, cs, foe } = setup(it, { tier: "boss" })
      cs.cells[key(at(it === charge ? 3 : 1))].t = "void"
      const ev = endTurn(cs, run)
      expect(ev.some((e) => e.t === "damage" && e.id === "e1" && e.amount > 0)).toBe(true)
      expect(ev.some((e) => e.t === "fall")).toBe(false)
      expect(foe.hp).toBeGreaterThan(0)
    }
  })

  it("traps on the way go off", () => {
    for (const it of [charge, blink(1)]) {
      const { run, cs } = setup(it)
      cs.cells[key(at(it === charge ? 3 : 1))].t = "trap"
      const ev = endTurn(cs, run)
      expect(ev.some((e) => e.t === "damage" && e.id === "e1" && e.amount > 0)).toBe(true)
      expect(cs.cells[key(at(it === charge ? 3 : 1))].t).toBe("floor")
    }
  })

  it("a charge into a planet is a collision, even right in front of the enemy", () => {
    for (const q of [4, 3]) {
      const { run, cs, foe } = setup(charge)
      cs.cells[key(at(q))].t = "rock"
      expect(intentArea(cs, foe, charge).path.at(-1)).toEqual(at(q))
      const ev = endTurn(cs, run)
      expect(ev.some((e) => e.t === "bump" && e.id === "e1")).toBe(true)
      expect(foe.hp).toBeLessThan(40)
      expect(cs.hero.hp).toBe(400)
    }
  })

  it("a teleport to an occupied cell is a collision and the enemy goes back", () => {
    const planet = setup(blink(1))
    planet.cs.cells[key(at(1))].t = "rock"
    const ev = endTurn(planet.cs, planet.run)
    expect(ev.filter((e) => ["teleport", "bump"].includes(e.t)).map((e) => e.t)).toEqual(["teleport", "bump", "teleport"])
    expect(planet.foe.hp).toBeLessThan(40)
    expect(planet.cs.hero.hp).toBe(400)

    const ship = setup(blink(0))
    endTurn(ship.cs, ship.run)
    expect(ship.foe.hp).toBeLessThan(40)
    expect(ship.cs.hero.hp).toBeLessThan(400)
    expect(ship.foe.hp - 40).toBe(ship.cs.hero.hp - 400)
  })

  it("two enemies do not plan to teleport to the same cell", () => {
    const { run, cs } = setup({ k: "idle" }, { behaviors: ["blinker"], range: 1 })
    endTurn(cs, run)
    const cells = cs.enemies.flatMap((u) => u.intents.flatMap((it) => (it.k === "blink" ? [key(it.cell)] : [])))
    expect(cells).toHaveLength(2)
    expect(new Set(cells).size).toBe(2)
  })
})
