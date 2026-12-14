import { describe, expect, it } from "vitest"
import { dist, key } from "../src/engine/hex"
import { createCombat, endTurn, isJammed, playCard } from "../src/game/combat"
import { newMeta } from "../src/game/meta"
import { chooseHero, enterDoor, newRun } from "../src/game/run"
import type { Card, Cell, RunState, Species, Trait, Behavior, Unit } from "../src/game/types"
import { planEnemy } from "../src/game/ai"
import { Rng } from "../src/engine/rng"

void createCombat

function setup(behaviors: Behavior[], traits: Trait[], at: number, extra: Partial<Species> = {}): RunState {
  const run = newRun(777, newMeta())
  chooseHero(run, run.heroChoices![0])
  run.passives = []
  run.aspects = []
  enterDoor(run, Math.max(0, run.doors.findIndex((d) => d.type === "combat")))
  const cs = run.combat!
  const cells: Record<string, Cell> = {}
  for (let q = -1; q <= 8; q++) for (let r = 0; r <= 2; r++) cells[key({ q, r })] = { q, r, t: "floor", deco: 0 }
  cs.cells = cells
  cs.hero.pos = { q: 0, r: 1 }
  cs.hero.hp = 80
  cs.hero.maxHp = 80
  cs.energy = 9
  cs.perks = []
  const sp: Species = { id: "t", name: { fr: "T", en: "T" }, behaviors, traits, hp: 20, dmg: 3, range: 1, move: 2, tier: "normal", sprite: 1, body: 0, ...extra }
  cs.species = { t: sp }
  const u: Unit = { id: "e1", side: "enemy", species: "t", pos: { q: at, r: 1 }, hp: 20, maxHp: 20, block: 0, burn: 0, fracture: 0, stun: 0, facing: 3, intents: [{ k: "idle" }] }
  cs.enemies = [u]
  cs.moveCount = 0
  return run
}

const card = (effects: Card["effects"], target: Card["target"]): Card => ({
  uid: "x" + Math.random(),
  tpl: "test",
  name: { fr: "t", en: "t" },
  aspect: "neutral",
  cost: 0,
  rarity: "common",
  kind: "attack",
  target,
  effects,
  icon: 1,
})

describe("new enemies", () => {
  it("piercing attacks ignore the hero's block", () => {
    const run = setup(["brute"], ["piercing"], 1)
    const cs = run.combat!
    cs.hero.block = 20
    cs.enemies[0].intents = [{ k: "strike", dir: 3, dmg: 5 }]
    cs.hand = []
    const before = cs.hero.hp
    endTurn(cs, run)
    expect(cs.hero.hp).toBeLessThan(before)
  })

  it("the gunner charges for two turns, then fires a big shell", () => {
    const run = setup(["siege"], [], 4, { range: 6, move: 0, dmg: 6 })
    const cs = run.combat!
    const u = cs.enemies[0]
    u.intents = planEnemy(cs, u, new Rng(1)).intents
    expect(u.intents[0]).toMatchObject({ k: "wind", n: 2 })
    cs.hand = []
    endTurn(cs, run)
    expect(u.charge).toBe(1)
    expect(u.intents[0]).toMatchObject({ k: "wind", n: 1 })
    cs.hand = []
    endTurn(cs, run)
    expect(u.charge).toBe(2)
    expect(u.intents[0].k).toBe("lob")
    const dmg = (u.intents[0] as { dmg: number }).dmg
    expect(dmg).toBeGreaterThanOrEqual(16)
    const before = cs.hero.hp
    cs.hand = []
    endTurn(cs, run)
    expect(before - cs.hero.hp).toBeGreaterThanOrEqual(dmg - cs.hero.block)
    expect(u.charge).toBe(0)
  })

  it("a stealthy enemy shows its last seen position until it is hurt", () => {
    const run = setup(["archer"], ["shrouded"], 6, { range: 1 })
    const cs = run.combat!
    const u = cs.enemies[0]
    cs.hand = []
    endTurn(cs, run)
    expect(u.ghost).toEqual({ q: 6, r: 1 })
    expect(u.pos).not.toEqual({ q: 6, r: 1 })
    expect(isJammed(cs, u)).toBe(true)
    const hp = u.hp
    playCard(cs, run, card([{ k: "dmg", n: 3 }], { kind: "cell", range: 9, radius: 0 }), { q: 6, r: 1 })
    expect(u.hp).toBe(hp)
    expect(dist(u.pos, u.ghost!)).toBeLessThanOrEqual(2)
    playCard(cs, run, card([{ k: "dmg", n: 3 }], { kind: "cell", range: 9, radius: 2 }), { q: 6, r: 1 })
    expect(u.hp).toBeLessThan(hp)
    expect(u.ghost).toBeUndefined()
  })
})
