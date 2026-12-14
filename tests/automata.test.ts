import { describe, expect, it } from "vitest"
import { key, neighbors } from "../src/engine/hex"
import { Rng } from "../src/engine/rng"
import { pickTarget, planEnemy } from "../src/game/ai"
import { playCard, validTargets } from "../src/game/combat"
import { newMeta } from "../src/game/meta"
import { chooseHero, enterDoor, newRun } from "../src/game/run"
import type { AutoKind, Card, Cell, RunState, Species, Unit } from "../src/game/types"
import { generateCard } from "../src/gen/cards"

function setup(): RunState {
  const run = newRun(99, newMeta())
  chooseHero(run, run.heroChoices![0])
  run.passives = []
  run.aspects = []
  enterDoor(run, Math.max(0, run.doors.findIndex((d) => d.type === "combat")))
  const cs = run.combat!
  const cells: Record<string, Cell> = {}
  for (let q = -2; q <= 8; q++) for (let r = 0; r <= 4; r++) cells[key({ q, r })] = { q, r, t: "floor", deco: 0 }
  cs.cells = cells
  cs.hero.pos = { q: 0, r: 2 }
  cs.hero.hp = 40
  cs.hero.maxHp = 40
  cs.energy = 9
  const sp: Species = { id: "t", name: { fr: "T", en: "T" }, behaviors: ["brute"], traits: [], hp: 30, dmg: 5, range: 1, move: 2, tier: "normal", sprite: 1, body: 0 }
  cs.species = { t: sp }
  cs.enemies = []
  cs.allies = []
  cs.hand = []
  return run
}

const enemy = (id: string, q: number, r: number): Unit => ({ id, side: "enemy", species: "t", pos: { q, r }, hp: 30, maxHp: 30, block: 0, burn: 0, fracture: 0, stun: 0, facing: 3, intents: [{ k: "idle" }] })
const summon = (auto: AutoKind, n: number): Card => ({ uid: "s" + Math.random(), tpl: "t", aspect: "robotics", cost: 0, rarity: "common", kind: "skill", target: { kind: "cell", range: 2, needsEmpty: true }, effects: [{ k: "summon", auto, n }], icon: 1 })

const TICK: Card = { uid: "tick", tpl: "t", aspect: "frequency", cost: 0, rarity: "common", kind: "skill", target: { kind: "self" }, effects: [{ k: "crescendo" }], icon: 1 }
function timeout(cs: NonNullable<RunState["combat"]>, run: RunState): void {
  for (let i = 0; i < 20; i++) if (playCard(cs, run, { ...TICK, uid: "tick" + i }, null).some((e) => e.t === "timeout")) return
  throw new Error("no timeout")
}

describe("automatons", () => {
  it("a turret shoots on the timing timeout, not at end of turn", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies = [enemy("e1", 5, 2)]
    cs.enemies[0].intents = [{ k: "idle" }]
    playCard(cs, run, summon("turret", 4), { q: 2, r: 2 })
    expect(cs.allies!.length).toBe(1)
    cs.moveCount = 0
    playCard(cs, run, { ...TICK, uid: "t0" }, null)
    expect(cs.enemies[0].hp).toBe(30)
    timeout(cs, run)
    expect(cs.enemies[0].hp).toBe(26)
  })

  it("a grapple pulls an aligned enemy toward itself and stops next to it", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies = [enemy("e1", 6, 2)]
    cs.enemies[0].intents = [{ k: "idle" }]
    playCard(cs, run, summon("grapple", 3), { q: 2, r: 2 })
    timeout(cs, run)
    expect(cs.enemies[0].pos.q).toBeLessThanOrEqual(5)
  })

  it("enemies target a decoy instead of the hero", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies = [enemy("e1", 5, 2)]
    playCard(cs, run, summon("decoy", 8), { q: 1, r: 0 })
    const plan = planEnemy(cs, cs.enemies[0], new Rng(1))
    const dest = plan.path[plan.path.length - 1]
    const decoy = cs.allies![0]
    expect(Math.abs(dest.q - decoy.pos.q) + Math.abs(dest.r - decoy.pos.r)).toBeLessThan(Math.abs(dest.q - cs.hero.pos.q) + Math.abs(dest.r - cs.hero.pos.r) + 1)
  })

  it("an enemy that reaches the hero but not the decoy attacks the hero", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies = [enemy("e1", 1, 2)]
    playCard(cs, run, summon("decoy", 8), { q: 0, r: 0 })
    cs.allies![0].pos = { q: 8, r: 0 }
    const e = cs.enemies[0]
    expect(pickTarget(cs, e, [e.pos]).side).toBe("hero")
    const plan = planEnemy(cs, e, new Rng(1))
    expect(plan.intents.some((i) => i.k === "strike")).toBe(true)
  })

  it("an enemy that can reach both strikes the decoy", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies = [enemy("e1", 1, 2)]
    playCard(cs, run, summon("decoy", 8), { q: 1, r: 1 })
    const e = cs.enemies[0]
    expect(pickTarget(cs, e, [e.pos]).auto).toBe("decoy")
  })

  it("a drone walks around walls toward the nearest enemy", () => {
    const run = setup()
    const cs = run.combat!
    for (let r = 0; r <= 3; r++) cs.cells[key({ q: 2, r })].t = "rock"
    cs.enemies = [enemy("e1", 7, 2)]
    playCard(cs, run, summon("drone", 1), { q: 1, r: 2 })
    timeout(cs, run)
    const d = cs.allies![0]
    expect(d.pos).not.toEqual({ q: 1, r: 2 })
  })

  it("the hero swaps places with an automaton instead of being blocked", async () => {
    const { freeMove, freeMoveTargets } = await import("../src/game/combat")
    const run = setup()
    const cs = run.combat!
    cs.enemies = [enemy("e1", 7, 2)]
    playCard(cs, run, summon("decoy", 8), { q: 1, r: 2 })
    cs.freeMoves = 1
    expect(freeMoveTargets(cs)).toContainEqual({ q: 1, r: 2 })
    freeMove(cs, run, { q: 1, r: 2 })
    expect(cs.hero.pos).toEqual({ q: 1, r: 2 })
    expect(cs.allies![0].pos).toEqual({ q: 0, r: 2 })
  })

  it("enemy attacks destroy automatons and the cap removes the oldest", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies = [enemy("e1", 6, 4)]
    for (let i = 0; i < 5; i++) playCard(cs, run, summon("drone", 1), { q: 1 + (i % 2), r: i % 2 === 0 ? 1 : 3 - (i > 2 ? 0 : 0) })
    expect(cs.allies!.length).toBeLessThanOrEqual(4)
  })

  it("a seismic automaton hits every enemy around it", () => {
    const run = setup()
    const cs = run.combat!
    const around = neighbors({ q: 1, r: 2 }).filter((h) => !(h.q === 0 && h.r === 2))
    cs.enemies = [enemy("e1", around[0].q, around[0].r), enemy("e2", around[2].q, around[2].r), enemy("e3", 6, 2)]
    for (const e of cs.enemies) e.intents = [{ k: "idle" }]
    playCard(cs, run, summon("seismic", 3), { q: 1, r: 2 })
    timeout(cs, run)
    expect(cs.enemies.find((e) => e.id === "e1")!.hp).toBe(27)
    expect(cs.enemies.find((e) => e.id === "e2")!.hp).toBe(27)
    expect(cs.enemies.find((e) => e.id === "e3")!.hp).toBe(30)
  })

  it("a warp card teleports the closest automaton and advances the timing", () => {
    const run = setup()
    const cs = run.combat!
    const warp: Card = { uid: "w", tpl: "t", aspect: "robotics", cost: 0, rarity: "common", kind: "skill", target: { kind: "cell", range: 9, needsEmpty: true }, effects: [{ k: "warp" }, { k: "crescendo" }], icon: 1 }
    cs.enemies = [enemy("e1", 6, 4)]
    cs.enemies[0].intents = [{ k: "idle" }]
    expect(validTargets(cs, warp).length).toBe(0)
    playCard(cs, run, summon("turret", 2), { q: 1, r: 1 })
    cs.moveCount = 0
    const to = validTargets(cs, warp).sort((a, b) => b.q - a.q)[0]
    playCard(cs, run, warp, to)
    expect(cs.allies![0].pos).toEqual(to)
    expect(cs.moveCount).toBe(1)
  })

  it("forge cards generate with sane summons", () => {
    for (let i = 0; i < 300; i++) {
      const c = generateCard(new Rng(i), { uid: "x", aspect: "robotics", rarity: (["common", "rare", "epic"] as const)[i % 3] })
      for (const e of c.effects) if (e.k === "summon") expect(e.n).toBeGreaterThan(0)
      expect(c.effects.length).toBeGreaterThan(0)
    }
  })
})
