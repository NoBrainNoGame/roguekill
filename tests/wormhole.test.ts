import { describe, expect, it } from "vitest"
import { key } from "../src/engine/hex"
import { Rng } from "../src/engine/rng"
import { planEnemy } from "../src/game/ai"
import { canStand, endTurn, freeMoveTargets, isRiftHole, playCard } from "../src/game/combat"
import { newMeta } from "../src/game/meta"
import { chooseHero, enterDoor, newRun } from "../src/game/run"
import type { Card, Cell, CombatState, RunState, Species, Unit } from "../src/game/types"

const A = { q: 7, r: 2 }
const B = { q: 1, r: 2 }
const species = (id: string, behavior: Species["behaviors"][number], range: number, traits: Species["traits"] = []): Species => ({ id, name: { fr: id, en: id }, behaviors: [behavior], traits, hp: 20, dmg: 3, range, move: 2, tier: "normal", sprite: 1, body: 0 })
const enemy = (id: string, pos: { q: number; r: number }, sp = "brute"): Unit => ({ id, side: "enemy", species: sp, pos: { ...pos }, hp: 20, maxHp: 20, block: 0, burn: 0, fracture: 0, stun: 0, facing: 3, intents: [{ k: "idle" }] })
const card = (effects: unknown[], target: unknown = { kind: "adjacent" }) => ({ uid: "x", tpl: "x", aspect: "neutral", kind: "attack", rarity: "common", icon: 0, cost: 0, target, effects }) as unknown as Card

function setup(enemies: Unit[], hero = { q: 0, r: 2 }): { run: RunState; cs: CombatState } {
  const run = newRun(777, newMeta())
  chooseHero(run, run.heroChoices![0])
  run.passives = []
  run.aspects = []
  enterDoor(run, Math.max(0, run.doors.findIndex((d) => d.type === "combat")))
  const cs = run.combat!
  const cells: Record<string, Cell> = {}
  for (let q = -1; q <= 9; q++) for (let r = 0; r <= 4; r++) cells[key({ q, r })] = { q, r, t: "floor", deco: 0 }
  Object.assign(cells[key(A)], { t: "rift", pair: key(B) })
  Object.assign(cells[key(B)], { t: "rift", pair: key(A) })
  cs.cells = cells
  cs.perks = []
  cs.hero.pos = { ...hero }
  cs.hero.hp = cs.hero.maxHp = 400
  cs.species = { brute: species("brute", "brute", 1), fly: species("fly", "brute", 1, ["flying"]) }
  cs.enemies = enemies
  cs.energy = 9
  return { run, cs }
}

describe("enemies and wormholes", () => {
  it("a far enemy crosses the wormhole and its attack is aimed from the exit", () => {
    const { run, cs } = setup([enemy("e1", { q: 8, r: 2 })])
    const plan = planEnemy(cs, cs.enemies[0], new Rng(1))
    expect(plan.path.slice(1, 3)).toEqual([A, B])
    expect(plan.intents[0].k).toBe("strike")
    const ev = endTurn(cs, run)
    expect(ev.some((e) => e.t === "teleport" && e.id === "e1")).toBe(true)
    expect(cs.enemies[0].pos.q).toBeLessThanOrEqual(2)
    const hp = cs.hero.hp
    endTurn(cs, run)
    expect(cs.hero.hp).toBeLessThan(hp)
  })

  it("walks toward the wormhole when it is the shortest way, even if it looks away from the hero", () => {
    const { cs } = setup([enemy("e1", { q: 5, r: 2 })], { q: -1, r: 2 })
    cs.cells[key({ q: 4, r: 0 })].t = "rock"
    for (let r = 0; r <= 4; r++) cs.cells[key({ q: 3, r })].t = "rock"
    const plan = planEnemy(cs, cs.enemies[0], new Rng(1))
    expect(plan.path).toContainEqual(A)
    expect(plan.path[plan.path.length - 1].q).toBeLessThan(3)
  })

  it("does not walk into a blocked wormhole", () => {
    const { cs } = setup([enemy("e1", { q: 8, r: 2 }), enemy("e2", B)])
    expect(planEnemy(cs, cs.enemies[0], new Rng(1)).path).not.toContainEqual(A)
  })
})

describe("blocked wormhole", () => {
  it("the other end is a black hole only while the ship stays", () => {
    const { cs } = setup([enemy("e1", B)])
    expect(isRiftHole(cs, A)).toBe(true)
    expect(canStand(cs, A)).toBe(false)
    expect(canStand(cs, A, true)).toBe(true)
    expect(isRiftHole(cs, B)).toBe(false)
    cs.enemies[0].pos = { q: 3, r: 2 }
    expect(isRiftHole(cs, A)).toBe(false)
    expect(canStand(cs, A)).toBe(true)
  })

  it("an enemy pushed into it dies, one pushed into an open wormhole goes through", () => {
    for (const blocked of [true, false]) {
      const { run, cs } = setup([enemy("e1", { q: 6, r: 2 }), enemy("e2", blocked ? B : { q: 3, r: 0 })], { q: 5, r: 2 })
      playCard(cs, run, card([{ k: "push", n: 1 }]), { q: 6, r: 2 })
      const u = cs.enemies.find((e) => e.id === "e1")
      if (blocked) expect(u).toBeUndefined()
      else expect(u!.pos).toEqual(B)
    }
  })

  it("the hero blocks it too, and cannot step into a blocked one", () => {
    const { cs } = setup([enemy("e1", { q: 5, r: 0 })], B)
    expect(isRiftHole(cs, A)).toBe(true)
    cs.hero.pos = { q: 6, r: 2 }
    cs.freeMoves = 1
    expect(freeMoveTargets(cs)).toContainEqual(A)
    cs.enemies[0].pos = { ...B }
    expect(freeMoveTargets(cs)).not.toContainEqual(A)
  })
})
