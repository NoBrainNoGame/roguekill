import { describe, expect, it } from "vitest"
import { dist, key } from "../src/engine/hex"
import { Rng } from "../src/engine/rng"
import { edgeCells } from "../src/game/ai"
import { BALANCE } from "../src/game/balance"
import { buildEncounter, endTurn, reinforceChance } from "../src/game/combat"
import { newMeta } from "../src/game/meta"
import { chooseHero, enterDoor, newRun } from "../src/game/run"
import type { Cell, CombatState, RunState, Species, Unit } from "../src/game/types"

const species = (id: string, behavior: Species["behaviors"][number], tier: Species["tier"] = "normal"): Species => ({ id, name: { fr: id, en: id }, behaviors: [behavior], traits: [], hp: 20, dmg: 3, range: 9, move: 1, tier, sprite: 1, body: 0 })
const enemy = (id: string, q: number, r: number, sp = "t"): Unit => ({ id, side: "enemy", species: sp, pos: { q, r }, hp: 20, maxHp: 20, block: 0, burn: 0, fracture: 0, stun: 0, facing: 3, intents: [{ k: "idle" }] })

function setup(depth: number, seed = 777): { run: RunState; cs: CombatState } {
  const run = newRun(seed, newMeta())
  run.depth = depth
  chooseHero(run, run.heroChoices![0])
  run.passives = []
  run.aspects = []
  enterDoor(run, Math.max(0, run.doors.findIndex((d) => d.type === "combat")))
  const cs = run.combat!
  const cells: Record<string, Cell> = {}
  for (let q = -1; q <= 7; q++) for (let r = 0; r <= 4; r++) cells[key({ q, r })] = { q, r, t: "floor", deco: 0 }
  cs.cells = cells
  cs.perks = []
  cs.hero.pos = { q: 0, r: 2 }
  cs.hero.hp = cs.hero.maxHp = 400
  cs.depth = depth
  cs.species = { t: species("t", "brute"), m: species("m", "brute", "minion"), call: species("call", "caller") }
  cs.enemies = [enemy("e1", 6, 2)]
  cs.reinforced = 0
  cs.quietTimeouts = 0
  return { run, cs }
}

describe("reinforcements on a Timeout", () => {
  it("only exist from the chosen entropy, outside guardian fights", () => {
    expect(reinforceChance(setup(BALANCE.reinforceDepth - 1).cs)).toBe(0)
    const { cs } = setup(BALANCE.reinforceDepth)
    expect(reinforceChance(cs)).toBeCloseTo(BALANCE.reinforceBase)
    cs.kind = "boss"
    expect(reinforceChance(cs)).toBe(0)
  })

  it("the chance grows with entropy and quiet timeouts, halves on a crowded board, and stops at the cap per fight", () => {
    const { cs } = setup(BALANCE.reinforceDepth)
    const base = reinforceChance(cs)
    cs.depth = 8
    expect(reinforceChance(cs)).toBeGreaterThan(base)
    cs.depth = BALANCE.reinforceDepth
    cs.quietTimeouts = 2
    const later = reinforceChance(cs)
    expect(later).toBeCloseTo(base + 2 * BALANCE.reinforcePerQuiet)
    cs.quietTimeouts = 99
    expect(reinforceChance(cs)).toBe(BALANCE.reinforceCap)
    cs.quietTimeouts = 2
    cs.enemies.push(enemy("e2", 6, 1), enemy("e3", 6, 3), enemy("e4", 5, 4))
    expect(reinforceChance(cs)).toBeCloseTo(later / 2)
    cs.reinforced = BALANCE.reinforceMax
    expect(reinforceChance(cs)).toBe(0)
  })

  it("a ship comes in on an edge cell, away from the hero, and does not attack at once", () => {
    let arrivals = 0
    for (let i = 0; i < 40; i++) {
      const { run, cs } = setup(8, 100 + i)
      const edges = new Set(edgeCells(cs).map(key))
      cs.rng = i * 991 + 7
      cs.quietTimeouts = 20
      cs.moveCount = 2
      const ev = endTurn(cs, run)
      const sp = ev.find((e) => e.t === "spawn")
      if (sp?.t !== "spawn") continue
      arrivals++
      const u = cs.enemies.find((x) => x.id === sp.id)!
      expect(sp.edge).toBe(true)
      expect(edges.has(key(u.pos))).toBe(true)
      expect(dist(u.pos, cs.hero.pos)).toBeGreaterThanOrEqual(3)
      expect(u.intents).toEqual([{ k: "idle" }])
      expect(u.species).not.toBe("call")
      expect(cs.reinforced).toBe(1)
      expect(cs.quietTimeouts).toBe(0)
    }
    expect(arrivals).toBeGreaterThan(5)
  })
})

describe("transmitter", () => {
  const caller = (depth = 0) => {
    const s = setup(depth)
    const u = enemy("c1", 6, 2, "call")
    u.intents = [{ k: "call", n: BALANCE.callTurns }]
    s.cs.enemies = [u]
    return { ...s, u }
  }

  it("counts down, then brings a whole fleet once it has survived five turns, only once", () => {
    const { run, cs, u } = caller()
    for (let i = 1; i < BALANCE.callTurns; i++) {
      endTurn(cs, run)
      expect(cs.enemies.length).toBe(1)
      expect(u.intents).toEqual([{ k: "call", n: BALANCE.callTurns - i }])
    }
    endTurn(cs, run)
    expect(cs.enemies.length).toBe(1 + BALANCE.callWave)
    expect(u.intents[0].k).toBe("curse")
    endTurn(cs, run)
    expect(cs.enemies.length).toBe(1 + BALANCE.callWave)
  })

  it("a stun delays the call", () => {
    const { run, cs, u } = caller()
    u.stun = 1
    endTurn(cs, run)
    expect(u.intents).toEqual([{ k: "call", n: BALANCE.callTurns }])
  })

  it("shows up in encounters only from the chosen entropy, and never with a guardian", () => {
    const seen = (depth: number, kind: "normal" | "boss") => {
      const { run } = setup(depth)
      run.act = 2
      run.depth = depth
      let n = 0
      for (let i = 0; i < 60; i++) if (buildEncounter(run, kind, new Rng(i)).some((s) => s.behaviors.includes("caller"))) n++
      return n
    }
    expect(seen(BALANCE.reinforceDepth - 1, "normal")).toBe(0)
    expect(seen(BALANCE.reinforceDepth, "normal")).toBeGreaterThan(5)
    expect(seen(8, "normal")).toBeGreaterThan(seen(BALANCE.reinforceDepth, "normal"))
    expect(seen(8, "boss")).toBe(0)
  })
})
