import { describe, expect, it } from "vitest"
import { key } from "../src/engine/hex"
import { playCard } from "../src/game/combat"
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

describe("transfusion", () => {
  it("consumes all Block and heals half of it, rounded up", () => {
    for (const [block, healed] of [[10, 5], [7, 4], [0, 0]]) {
      const run = setup()
      const cs = run.combat!
      cs.enemies = [enemy("a", 5, 1)]
      cs.hero.hp = 20
      cs.hero.block = block
      playCard(cs, run, card([{ k: "transfuse" }], { kind: "self" }), null)
      expect(cs.hero.block).toBe(0)
      expect(cs.hero.hp).toBe(20 + healed)
    }
  })
})
