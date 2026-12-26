import { describe, expect, it } from "vitest"
import { key } from "../src/engine/hex"
import { rangeCells, validTargets } from "../src/game/combat"
import { newMeta } from "../src/game/meta"
import { chooseHero, enterDoor, newRun } from "../src/game/run"
import type { Card, Cell, RunState, Species, Unit } from "../src/game/types"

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

const card = (effects: Card["effects"], target: Card["target"], cost = 0): Card => ({
  uid: "x" + Math.random(),
  tpl: "test",
  name: { fr: "t", en: "t" },
  aspect: "neutral",
  cost,
  rarity: "common",
  kind: "attack",
  target,
  effects,
  icon: 1,
})

const keys = (l: { q: number; r: number }[]) => new Set(l.map(key))

describe("range highlight", () => {
  it("a blink only colours cells it can land on", () => {
    const cs = setup().combat!
    cs.enemies = [enemy("a", 1, 1)]
    cs.cells[key({ q: 2, r: 0 })].t = "void"
    cs.cells[key({ q: 0, r: 0 })].t = "rock"
    const c = card([{ k: "block", n: 4 }], { kind: "blink", range: 2 })
    expect(keys(rangeCells(cs, c))).toEqual(keys(validTargets(cs, c)))
    for (const h of [{ q: 1, r: 1 }, { q: 2, r: 0 }, { q: 0, r: 0 }]) expect(keys(rangeCells(cs, c))).not.toContain(key(h))
  })

  it("a shot keeps its reach without a target, but not behind a planet", () => {
    const cs = setup().combat!
    cs.cells[key({ q: 2, r: 1 })].t = "rock"
    for (const kind of ["ranged", "line", "beam"] as const) {
      const k = keys(rangeCells(cs, card([{ k: "dmg", n: 4 }], { kind, range: 4, needsEnemy: true })))
      expect(k).toContain(key({ q: 1, r: 1 }))
      expect(k).not.toContain(key({ q: 2, r: 1 }))
      expect(k).not.toContain(key({ q: 3, r: 1 }))
    }
  })

  it("a rush stops at the first obstacle", () => {
    const cs = setup().combat!
    cs.cells[key({ q: 2, r: 1 })].t = "void"
    const k = keys(rangeCells(cs, card([{ k: "dmg", n: 4 }], { kind: "dash", range: 4 })))
    expect(k).toContain(key({ q: 1, r: 1 }))
    expect(k).not.toContain(key({ q: 3, r: 1 }))
  })
})
