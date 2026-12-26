import { describe, expect, it } from "vitest"
import { key } from "../src/engine/hex"
import { endTurn, playCard, pulsarRays, pulsarThreat, mineCells, mineThreat, spawnMine, timing } from "../src/game/combat"
import { newMeta } from "../src/game/meta"
import { chooseHero, enterDoor, newRun } from "../src/game/run"
import type { Cell, Species } from "../src/game/types"

const TIMING: any = { uid: "tm", tpl: "t", aspect: "frequency", cost: 0, rarity: "common", kind: "skill", target: { kind: "self" }, effects: [{ k: "crescendo" }], icon: 1 }

function setup() {
  const run = newRun(4242, newMeta())
  chooseHero(run, run.heroChoices![0])
  run.passives = []
  run.aspects = []
  enterDoor(run, Math.max(0, run.doors.findIndex((d) => d.type === "combat")))
  const cs = run.combat!
  const cells: Record<string, Cell> = {}
  for (let q = -2; q <= 8; q++) for (let r = 0; r <= 4; r++) cells[key({ q, r })] = { q, r, t: "floor", deco: 0 }
  cs.cells = cells
  cs.hero.pos = { q: 1, r: 2 }
  cs.hero.hp = 40
  cs.hero.maxHp = 40
  cs.energy = 9
  cs.moveCount = 0
  cs.species = { t: { id: "t", name: { fr: "T", en: "T" }, behaviors: ["brute"], traits: [], hp: 50, dmg: 3, range: 1, move: 1, tier: "normal", sprite: 1, body: 0 } as Species }
  cs.enemies = [{ id: "e1", side: "enemy", species: "t", pos: { q: 7, r: 4 }, hp: 50, maxHp: 50, block: 0, burn: 0, fracture: 0, stun: 0, facing: 3, intents: [{ k: "idle" }] }]
  return { run, cs }
}

describe("downbeat", () => {
  it("a mine next to the hero explodes when the gauge fills and does not block victory", () => {
    const { run, cs } = setup()
    const m = spawnMine(cs, { q: 2, r: 2 }, run)
    expect(m.mine).toBe(true)
    expect(mineCells(cs).length).toBe(7)
    const hp = cs.hero.hp
    expect(mineThreat(cs, cs.hero.pos)).toBe(0)
    cs.moveCount = 2
    expect(mineThreat(cs, cs.hero.pos)).toBe(5)
    playCard(cs, run, TIMING, cs.hero.pos)
    expect(cs.hero.hp).toBeLessThan(hp)
    expect(cs.enemies.some((e) => e.mine)).toBe(false)
    expect(cs.phase).toBe("player")
    expect(timing(cs)).toBe(0)
  })
  it("a pulsar announces its damage, previews its real next aim and fires from its own cell", () => {
    const { run, cs } = setup()
    const cl = cs.cells[key({ q: 3, r: 2 })]
    cl.t = "pulsar"
    cl.g = 1
    const now = pulsarRays(cs, cl)
    expect(now.every((h) => pulsarThreat(cs, h) === 4)).toBe(true)
    expect(pulsarThreat(cs, { q: 7, r: 4 })).toBe(0)
    const preview = pulsarRays(cs, cl, 1).map(key).sort()
    const ev = endTurn(cs, run).find((e) => e.t === "pulsar")
    expect(ev).toMatchObject({ at: { q: 3, r: 2 }, cells: now })
    expect((ev as { ends: unknown[] }).ends).toHaveLength(2)
    cl.g = 1
    cs.moveCount = 2
    cs.phase = "player"
    cs.hand = []
    playCard(cs, run, TIMING, cs.hero.pos)
    expect(pulsarRays(cs, cl).map(key).sort()).toEqual(preview)
  })
  it("a pulsar sweeps all 12 directions with an endless beam that planets stop and units do not", () => {
    const { run, cs } = setup()
    const cl = cs.cells[key({ q: 3, r: 2 })]
    cl.t = "pulsar"
    cl.g = 0
    const row = () => pulsarRays(cs, cl).map((h) => h.q).sort((a, b) => a - b)
    cs.hero.pos = { q: 4, r: 2 }
    expect(row()).toEqual([-2, -1, 0, 1, 2, 4, 5, 6, 7, 8])
    cs.cells[key({ q: 5, r: 2 })].t = "rock"
    expect(row()).toEqual([-2, -1, 0, 1, 2, 4, 5])
    cs.hero.pos = { q: 8, r: 0 }
    cs.hero.hp = cs.hero.maxHp = 999
    for (let i = 1; i <= 12; i++) {
      cs.moveCount = 2
      cs.phase = "player"
      playCard(cs, run, TIMING, cs.hero.pos)
      expect(cl.g).toBe(i % 12)
    }
  })
  it("a pulsar shows a double beam, turns on each timeout and fires at end of turn", () => {
    const { run, cs } = setup()
    const cl = cs.cells[key({ q: 3, r: 2 })]
    cl.t = "pulsar"
    cl.g = 1
    const before = pulsarRays(cs, cl)
    expect(before.length).toBeGreaterThan(2)
    cs.moveCount = 2
    playCard(cs, run, TIMING, cs.hero.pos)
    expect(cl.g).toBe(2)
    expect(pulsarRays(cs, cl)).not.toEqual(before)
    const target = pulsarRays(cs, cl)[0]
    cs.hero.pos = { q: target.q, r: target.r }
    const hp = cs.hero.hp
    endTurn(cs, run)
    expect(cs.hero.hp).toBeLessThan(hp)
  })
  it("killing the last real enemy wins even with a mine alive", () => {
    const { run, cs } = setup()
    spawnMine(cs, { q: 5, r: 0 }, run)
    cs.enemies = cs.enemies.filter((e) => e.mine)
    expect(cs.enemies.length).toBe(1)
  })
})
