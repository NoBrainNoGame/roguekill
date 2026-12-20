import { describe, expect, it } from "vitest"
import { eq, key } from "../src/engine/hex"
import { Rng } from "../src/engine/rng"
import { cardCost, createCombat, endTurn, freeMove, freeMoveTargets, playCard, pulsarRays, resetTurn, validTargets, waveRings } from "../src/game/combat"
import { newMeta } from "../src/game/meta"
import { chooseHero, enterDoor, newRun } from "../src/game/run"
import type { Card, Cell, RunState, Species, Unit } from "../src/game/types"
import { generateCard, pickAspectForReward, UNIT_COST } from "../src/gen/cards"
import { devourPlan, edgeCells, pickTarget, planEnemy, retarget } from "../src/game/ai"
import { retargetEvery } from "../src/game/balance"

function setup(): RunState {
  const run = newRun(777, newMeta())
  chooseHero(run, run.heroChoices![0])
  run.passives = []
  run.aspects = []
  enterDoor(run, Math.max(0, run.doors.findIndex((d) => d.type === "combat")))
  const cs = run.combat!
  const cells: Record<string, Cell> = {}
  for (let q = -1; q <= 6; q++) for (let r = 0; r <= 2; r++) cells[key({ q, r })] = { q, r, t: "floor", deco: 0 }
  cs.cells = cells
  cs.hero.pos = { q: 0, r: 1 }
  cs.hero.hp = 40
  cs.hero.maxHp = 40
  cs.energy = 9
  const sp: Species = { id: "t", name: { fr: "T", en: "T" }, behaviors: ["brute"], traits: [], hp: 20, dmg: 3, range: 1, move: 1, tier: "normal", sprite: 1, body: 0 }
  cs.species = { t: sp }
  cs.enemies = [enemy("e1", 1, 1)]
  run.combat!.moveCount = 0
  return run
}

function enemy(id: string, q: number, r: number): Unit {
  return { id, side: "enemy", species: "t", pos: { q, r }, hp: 20, maxHp: 20, block: 0, burn: 0, fracture: 0, stun: 0, facing: 3, intents: [{ k: "idle" }] }
}

const card = (effects: Card["effects"], target: Card["target"] = { kind: "adjacent", needsEnemy: true }): Card => ({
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

describe("mechanics", () => {
  it("pushing an enemy into the void kills it", () => {
    const run = setup()
    const cs = run.combat!
    cs.cells[key({ q: 2, r: 1 })].t = "void"
    cs.enemies.push(enemy("e2", 4, 1))
    playCard(cs, run, card([{ k: "push", n: 1 }]), { q: 1, r: 1 })
    expect(cs.enemies.find((e) => e.id === "e1")).toBeUndefined()
    expect(run.stats.voidKills).toBe(1)
  })

  it("collision deals 2 to both units", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies.push(enemy("e2", 2, 1))
    playCard(cs, run, card([{ k: "push", n: 1 }]), { q: 1, r: 1 })
    expect(cs.enemies.map((e) => e.hp)).toEqual([18, 18])
  })

  it("shielded enemies halve frontal damage only", () => {
    const run = setup()
    const cs = run.combat!
    cs.species.t.traits = ["shielded"]
    cs.enemies[0].facing = 3
    playCard(cs, run, card([{ k: "dmg", n: 10 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].hp).toBe(15)
    cs.enemies[0].facing = 0
    playCard(cs, run, card([{ k: "dmg", n: 10 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].hp).toBe(5)
  })

  it("indirect attacks ignore enemy facing", () => {
    const run = setup()
    const cs = run.combat!
    cs.species.t.traits = ["shielded"]
    cs.enemies[0].pos = { q: 3, r: 1 }
    cs.enemies[0].facing = 3
    playCard(cs, run, card([{ k: "dmg", n: 10 }], { kind: "cell", range: 4 }), { q: 3, r: 1 })
    expect(cs.enemies[0].hp).toBe(10)
  })

  it("area attacks can target the hero's cell and hurt the hero", () => {
    const run = setup()
    const cs = run.combat!
    const blast = card([{ k: "dmg", n: 5 }], { kind: "cell", range: 3, radius: 1 })
    playCard(cs, run, blast, { q: 0, r: 1 })
    expect(cs.enemies[0].hp).toBe(15)
    expect(cs.hero.hp).toBe(35)
  })

  it("heavy enemies cannot be pushed", () => {
    const run = setup()
    const cs = run.combat!
    cs.species.t.traits = ["heavy"]
    playCard(cs, run, card([{ k: "push", n: 2 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].pos).toEqual({ q: 1, r: 1 })
  })

  it("enemy strikes hit whatever stands on the telegraphed cell (friendly fire)", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies = [enemy("e1", 3, 1), enemy("e2", 4, 1)]
    cs.enemies[1].intents = [{ k: "strike", dir: 3, dmg: 7 }]
    cs.hand = []
    endTurn(cs, run)
    expect(cs.enemies.find((e) => e.id === "e1")!.hp).toBe(13)
  })

  it("reset restores the start of the turn once", () => {
    const run = setup()
    const cs = run.combat!
    cs.snapshot = JSON.stringify({ cs, consumables: run.consumables, corruption: run.corruption, mutations: run.mutations, maxHp: run.maxHp, stats: run.stats })
    playCard(cs, run, card([{ k: "dmg", n: 10 }]), { q: 1, r: 1 })
    expect(run.combat!.enemies[0].hp).toBe(10)
    expect(resetTurn(run)).toBe(true)
    expect(run.combat!.enemies[0].hp).toBe(20)
    expect(resetTurn(run)).toBe(false)
  })

  it("the unused joker can undo a lethal turn", () => {
    const run = setup()
    const cs = run.combat!
    cs.snapshot = JSON.stringify({ cs, consumables: run.consumables, corruption: run.corruption, mutations: run.mutations, maxHp: run.maxHp, stats: run.stats })
    cs.hero.hp = 0
    cs.phase = "lost"
    expect(resetTurn(run)).toBe(true)
    expect(run.combat!.phase).toBe("player")
    expect(run.combat!.hero.hp).toBeGreaterThan(0)
    run.combat!.phase = "lost"
    expect(resetTurn(run)).toBe(false)
  })

  it("generation is deterministic per seed", () => {
    const a = generateCard(new Rng(42), { uid: "a", aspect: "plasma", rarity: "rare" })
    const b = generateCard(new Rng(42), { uid: "a", aspect: "plasma", rarity: "rare" })
    expect(a).toEqual(b)
    const r1 = newRun(99, newMeta())
    const r2 = newRun(99, newMeta())
    expect(r1.heroChoices).toEqual(r2.heroChoices)
    expect(r1.bestiary).toEqual(r2.bestiary)
  })

  it("every generated card has at least one effect and a sane cost", () => {
    for (let i = 0; i < 2000; i++) {
      const c = generateCard(new Rng(i), { uid: "c", rarity: (["common", "rare", "epic"] as const)[i % 3] })
      expect(c.effects.length + (c.target.kind === "blink" ? 1 : 0)).toBeGreaterThan(0)
      expect(c.cost).toBeGreaterThanOrEqual(0)
      expect(c.cost).toBeLessThanOrEqual(3)
      for (const e of c.effects) if ("n" in e) expect(e.n).toBeGreaterThan(0)
    }
  })
})

describe("new effects", () => {
  it("weaken lowers telegraphed damage, spikes hit back, decay fractures all, inferno doubles burn", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies[0].intents = [{ k: "strike", dir: 3, dmg: 7 }]
    playCard(cs, run, card([{ k: "weaken", n: 3 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].intents[0]).toMatchObject({ dmg: 4 })
    playCard(cs, run, card([{ k: "spikes", n: 5 }], { kind: "self" }), null)
    cs.hand = []
    endTurn(cs, run)
    expect(cs.enemies[0].hp).toBe(15)
    expect(cs.hero.hp).toBe(36)
    cs.enemies.push(enemy("e2", 4, 1))
    playCard(cs, run, card([{ k: "irradiate", n: 2 }], { kind: "self" }), null)
    expect(cs.enemies.map((e) => e.fracture)).toEqual([2, 2])
    cs.enemies[0].burn = 3
    playCard(cs, run, card([{ k: "meltdown" }]), { q: 1, r: 1 })
    expect(cs.enemies[0].burn).toBe(6)
  })
})

describe("reactive charge", () => {
  it("is consumed by the first melee hit and does not trigger again", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies[0].intents = [{ k: "strike", dir: 3, dmg: 2 }]
    playCard(cs, run, card([{ k: "spikes", n: 5 }], { kind: "self" }), null)
    expect(cs.spikes).toBe(5)
    cs.hand = []
    endTurn(cs, run)
    expect(cs.enemies[0].hp).toBe(15)
    expect(cs.spikes).toBe(0)
  })

  it("triggers once when two enemies hit in the same turn", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies.push(enemy("e2", 0, 2))
    for (const e of cs.enemies) e.intents = [{ k: "strike", dir: 3, dmg: 2 }]
    cs.enemies[1].intents = [{ k: "strike", dir: 0, dmg: 2 }]
    playCard(cs, run, card([{ k: "spikes", n: 4 }], { kind: "self" }), null)
    cs.hand = []
    endTurn(cs, run)
    const hurt = cs.enemies.filter((e) => e.hp < 20).length
    expect(hurt).toBeLessThanOrEqual(1)
    expect(cs.spikes).toBe(0)
  })

  it("generated cards roll about twice the amount", () => {
    expect(UNIT_COST.spikes).toBe(0.45)
  })
})

describe("spikes", () => {
  it("only hit back melee attackers", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies[0].pos = { q: 3, r: 1 }
    cs.enemies[0].intents = [{ k: "shoot", dir: 3, dmg: 4, range: 5 }]
    playCard(cs, run, card([{ k: "spikes", n: 5 }], { kind: "self" }), null)
    cs.hand = []
    endTurn(cs, run)
    expect(cs.hero.hp).toBeLessThan(40)
    expect(cs.enemies[0].hp).toBe(20)
  })
})

describe("new lineages", () => {
  it("tide: coolant adds damage and makes pushes slide further", () => {
    const run = setup()
    const cs = run.combat!
    cs.cells[key({ q: 1, r: 1 })].t = "coolant"
    playCard(cs, run, card([{ k: "dmg", n: 5 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].hp).toBe(14)
    playCard(cs, run, card([{ k: "push", n: 1 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].pos).toEqual({ q: 3, r: 1 })
  })

  it("sap: seeds grow each turn and bloom around them", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies[0].pos = { q: 3, r: 1 }
    playCard(cs, run, card([{ k: "spore" }], { kind: "cell", range: 3, needsEmpty: true }), { q: 2, r: 1 })
    expect(cs.cells[key({ q: 2, r: 1 })].t).toBe("spore")
    playCard(cs, run, card([{ k: "hatch", n: 2 }], { kind: "self" }), null)
    expect(cs.cells[key({ q: 2, r: 1 })].t).toBe("floor")
    expect(cs.enemies[0].hp).toBe(14)
  })

  it("spores sprout at once in coolant, can be planted under units and grow stronger with more spores", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies[0].pos = { q: 3, r: 1 }
    const sp = card([{ k: "spore" }], { kind: "cell", range: 3, needsEmpty: true })
    expect(validTargets(cs, sp).some((h) => eq(h, cs.enemies[0].pos))).toBe(true)
    playCard(cs, run, sp, { q: -1, r: 0 })
    cs.cells[key({ q: 2, r: 1 })].t = "coolant"
    playCard(cs, run, sp, { q: 2, r: 1 })
    expect(cs.cells[key({ q: 2, r: 1 })].t).toBe("floor")
    expect(cs.enemies[0].hp).toBe(15)
  })

  it("rust: corroded enemies cannot gain block; dissolve doubles only on corroded targets", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies[0].block = 4
    playCard(cs, run, card([{ k: "dissolve", n: 2 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].block).toBe(0)
    expect(cs.enemies[0].hp).toBe(18)
    cs.enemies[0].corrode = 1
    playCard(cs, run, card([{ k: "dissolve", n: 2 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].hp).toBe(14)
    cs.enemies[0].corrode = 0
    playCard(cs, run, card([{ k: "acid", n: 2 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].corrode).toBe(2)
  })

  it("thunder and choir resources", () => {
    const run = setup()
    const cs = run.combat!
    const zap: Card = { ...card([{ k: "zap", n: 3 }], { kind: "ranged", range: 4, needsEnemy: true }), aspect: "ionics" }
    playCard(cs, run, zap, { q: 1, r: 1 })
    expect(cs.charge).toBe(1)
    playCard(cs, run, card([{ k: "discharge", n: 2 }], { kind: "ranged", range: 4, needsEnemy: true }), { q: 1, r: 1 })
    expect(cs.charge).toBe(0)
  })

  it("shadow: veiled hero is targeted at the last known position", () => {
    const run = setup()
    const cs = run.combat!
    playCard(cs, run, card([{ k: "cloak", n: 2 }], { kind: "self" }), null)
    expect(cs.cloak).toBe(1)
    expect(cs.lastSeen).toEqual({ q: 0, r: 1 })
  })
})

describe("merged lineage effects", () => {
  it("loaded coin wins, wrath grows, prey adds damage, bulwark keeps block", () => {
    const run = setup()
    const cs = run.combat!
    playCard(cs, run, card([{ k: "observe" }], { kind: "self" }), null)
    playCard(cs, run, card([{ k: "dmg", n: 3 }, { k: "bifurcate" }]), { q: 1, r: 1 })
    expect(cs.enemies[0].hp).toBe(14)
    playCard(cs, run, card([{ k: "escalate", n: 1 }]), { q: 1, r: 1 })
    playCard(cs, run, card([{ k: "escalate", n: 1 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].hp).toBe(14 - 1 - 4)
    playCard(cs, run, card([{ k: "lockon", n: 2 }]), { q: 1, r: 1 })
    playCard(cs, run, card([{ k: "dmg", n: 1 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].hp).toBe(9 - 3)
    playCard(cs, run, card([{ k: "persist" }, { k: "block", n: 5 }], { kind: "self" }), null)
    cs.enemies[0].intents = [{ k: "idle" }]
    cs.hand = []
    endTurn(cs, run)
    expect(cs.hero.block).toBe(5)
  })

  it("traps spring on pushed enemies", () => {
    const run = setup()
    const cs = run.combat!
    playCard(cs, run, card([{ k: "trap" }], { kind: "cell", range: 3, needsEmpty: true }), { q: 2, r: 1 })
    playCard(cs, run, card([{ k: "push", n: 1 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].hp).toBe(14)
    expect(cs.enemies[0].snare).toBe(1)
    const hp = cs.enemies[0].hp
    cs.enemies[0].pos = { q: 1, r: 1 }
  })
})

describe("space station", () => {
  it("ending the turn on a station repairs 10% max HP", () => {
    const run = setup()
    const cs = run.combat!
    cs.cells[key({ q: 0, r: 1 })].t = "sanctum"
    cs.enemies[0].pos = { q: 5, r: 2 }
    cs.hero.hp = 20
    cs.hand = []
    endTurn(cs, run)
    expect(cs.hero.hp).toBe(24)
  })
})

describe("trap storage", () => {
  it("a hit trap stores double damage and releases it over the largest area", () => {
    const run = setup()
    const cs = run.combat!
    playCard(cs, run, card([{ k: "trap" }], { kind: "cell", range: 3, needsEmpty: true }), { q: 2, r: 1 })
    cs.enemies.push(enemy("e2", 3, 1))
    playCard(cs, run, card([{ k: "dmg", n: 3 }], { kind: "cell", range: 3 }), { q: 2, r: 1 })
    expect(cs.cells[key({ q: 2, r: 1 })].store).toBe(6)
    playCard(cs, run, card([{ k: "dmg", n: 2 }], { kind: "cell", range: 4, radius: 1 }), { q: 3, r: 1 })
    expect(cs.cells[key({ q: 2, r: 1 })].store).toBe(10)
    expect(cs.enemies[1].hp).toBe(18)
    playCard(cs, run, card([{ k: "push", n: 1 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].hp).toBe(20 - 6 - 10)
    expect(cs.enemies[1].hp).toBe(8)
    expect(cs.cells[key({ q: 2, r: 1 })].store).toBeUndefined()
  })
})

describe("re-aim", () => {
  it("the enemy turn end fills one timing cell, combat starts empty", () => {
    const run = setup()
    const cs = run.combat!
    expect(cs.moveCount ?? 0).toBe(0)
    cs.enemies[0].pos = { q: 5, r: 3 }
    cs.enemies[0].intents = [{ k: "idle" }]
    endTurn(cs, run)
    expect(cs.moveCount).toBe(1)
  })


  it("free moves do not fill the gauge; timing cards make enemies re-aim", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies[0].pos = { q: 2, r: 1 }
    cs.enemies[0].intents = [{ k: "strike", dir: 0, dmg: 5 }]
    cs.freeMoves = 3
    cs.energy = 9
    freeMove(cs, run, { q: 0, r: 2 })
    freeMove(cs, run, { q: 0, r: 1 })
    freeMove(cs, run, { q: 1, r: 1 })
    expect(cs.moveCount ?? 0).toBe(0)
    expect(cs.enemies[0].intents[0]).toMatchObject({ dir: 0 })
    const tm = card([{ k: "crescendo" }, { k: "crescendo" }, { k: "crescendo" }])
    tm.target = { kind: "self" }
    playCard(cs, run, tm, cs.hero.pos)
    expect(cs.moveCount % 3).toBe(0)
    expect(cs.enemies[0].intents[0]).not.toMatchObject({ dir: 0 })
  })
})

describe("zone and tank perks", () => {
  it("quake: area cards deal +1 per enemy in the area, +3", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies.push(enemy("e2", 0, 2))
    cs.perks = ["tectonics"]
    playCard(cs, run, card([{ k: "dmg", n: 3 }], { kind: "nova" }), null)
    expect(cs.enemies.map((e) => e.hp)).toEqual([12, 12])
    playCard(cs, run, card([{ k: "burn", n: 1 }], { kind: "nova" }), null)
    expect(cs.empower).toBe(5)
  })

  it("bastion: only half the block is lost between turns", () => {
    const run = setup()
    const cs = run.combat!
    cs.perks = ["refraction"]
    cs.enemies[0].intents = [{ k: "idle" }]
    playCard(cs, run, card([{ k: "block", n: 9 }], { kind: "self" }), null)
    cs.hand = []
    endTurn(cs, run)
    expect(cs.hero.block).toBe(4)
  })
})

describe("pyres", () => {
  it("crossing or being pushed onto a pyre deals damage and burn", () => {
    const run = setup()
    const cs = run.combat!
    cs.cells[key({ q: 2, r: 1 })].t = "plasma"
    playCard(cs, run, card([{ k: "push", n: 2 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].hp).toBe(18)
    expect(cs.enemies[0].burn).toBe(2)
    cs.cells[key({ q: 0, r: 2 })].t = "plasma"
    cs.hero.pos = { q: 0, r: 1 }
    cs.freeMoves = 1
    freeMove(cs, run, { q: 0, r: 2 })
    expect(cs.hero.hp).toBe(38)
    expect(cs.hero.burn).toBe(2)
  })
})

describe("bosses", () => {
  it("are tenacious after a stun, never fall into the void and grow a carapace", () => {
    const run = setup()
    const cs = run.combat!
    cs.species.t.tier = "boss"
    run.act = 2
    playCard(cs, run, card([{ k: "stun" }], { kind: "ranged", range: 3, needsEnemy: true }), { q: 1, r: 1 })
    expect(cs.enemies[0].stun).toBe(1)
    cs.hand = []
    endTurn(cs, run)
    expect(cs.enemies[0].block).toBeGreaterThan(0)
    playCard(cs, run, card([{ k: "stun" }], { kind: "ranged", range: 3, needsEnemy: true }), cs.enemies[0].pos)
    expect(cs.enemies[0].stun).toBe(0)
    const e = cs.enemies[0]
    e.pos = { q: 1, r: 1 }
    cs.cells[key({ q: 2, r: 1 })].t = "void"
    playCard(cs, run, card([{ k: "push", n: 1 }]), { q: 1, r: 1 })
    expect(cs.enemies).toContain(e)
    expect(e.pos).toEqual({ q: 1, r: 1 })
  })
})

describe("charge", () => {
  it("can charge an adjacent enemy: hits and pushes without moving", () => {
    const run = setup()
    const cs = run.combat!
    const dash: Card = { ...card([{ k: "dmg", n: 6 }, { k: "push", n: 1 }], { kind: "dash", range: 3 }) }
    const before = { ...cs.hero.pos }
    playCard(cs, run, dash, { q: 1, r: 1 })
    expect(cs.hero.pos).toEqual(before)
    expect(cs.enemies[0].hp).toBe(14)
    expect(cs.enemies[0].pos).toEqual({ q: 2, r: 1 })
  })
})

describe("crystals", () => {
  it("pushing an enemy into a crystal shatters it: bump + shards on adjacent enemies", () => {
    const run = setup()
    const cs = run.combat!
    cs.cells[key({ q: 2, r: 1 })].t = "crystal"
    cs.enemies.push(enemy("e2", 3, 1))
    playCard(cs, run, card([{ k: "push", n: 1 }]), { q: 1, r: 1 })
    expect(cs.cells[key({ q: 2, r: 1 })].t).toBe("floor")
    expect(cs.enemies.find((e) => e.id === "e1")!.hp).toBe(20 - 2 - 6)
    expect(cs.enemies.find((e) => e.id === "e2")!.hp).toBe(14)
    expect(cs.hero.hp).toBe(40)
  })

  it("shatter detonates every crystal with bonus shards", () => {
    const run = setup()
    const cs = run.combat!
    cs.cells[key({ q: 2, r: 1 })].t = "crystal"
    cs.cells[key({ q: 1, r: 2 })].t = "crystal"
    playCard(cs, run, card([{ k: "shatter", n: 2 }], { kind: "self" }), null)
    expect(Object.values(cs.cells).some((c) => c.t === "crystal")).toBe(false)
    expect(cs.enemies[0].hp).toBe(20 - 8 - 8)
  })

  it("healing and armor crystals restore the hero by their HP", () => {
    const run = setup()
    const cs = run.combat!
    cs.hero.hp = 30
    Object.assign(cs.cells[key({ q: 2, r: 1 })], { t: "crystal", ck: "heal", hp: 6 })
    Object.assign(cs.cells[key({ q: 1, r: 2 })], { t: "crystal", ck: "block", hp: 5 })
    playCard(cs, run, card([{ k: "shatter", n: 0 }], { kind: "self" }), null)
    expect(cs.hero.hp).toBe(33)
    expect(cs.hero.block).toBe(5)
  })
})

describe("cross-lineage hooks", () => {
  it("bleed triggers when an enemy is pushed", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies[0].bleed = 3
    playCard(cs, run, card([{ k: "push", n: 1 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].pos).toEqual({ q: 2, r: 1 })
    expect(cs.enemies[0].hp).toBe(17)
  })

  it("corroded enemies take double collision damage", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies[0].corrode = 2
    cs.enemies.push(enemy("e2", 2, 1))
    playCard(cs, run, card([{ k: "push", n: 1 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].hp).toBe(16)
    expect(cs.enemies[1].hp).toBe(18)
  })

  it("waltz spins adjacent enemies around the hero, into chasms", () => {
    const run = setup()
    const cs = run.combat!
    playCard(cs, run, card([{ k: "centrifuge", n: 1 }], { kind: "self" }), null)
    expect(cs.enemies[0].pos).toEqual({ q: 1, r: 0 })
    expect(cs.enemies[0].hp).toBe(19)
    cs.cells[key({ q: 0, r: 0 })].t = "void"
    playCard(cs, run, card([{ k: "centrifuge", n: 1 }], { kind: "self" }), null)
    expect(cs.enemies.length).toBe(0)
  })

  it("magnet gathers enemies around the target point", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies = [enemy("e1", 3, 1), enemy("e2", 5, 1)]
    playCard(cs, run, card([{ k: "magnet", n: 4 }], { kind: "ranged", range: 4, needsEnemy: true }), { q: 3, r: 1 })
    expect(cs.enemies[1].pos).toEqual({ q: 4, r: 1 })
    expect(cs.enemies[0].hp).toBe(16)
    expect(cs.enemies[1].hp).toBe(16)
  })

  it("ricochet bounces on heads, dice roll pushes three times further", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies.push(enemy("e2", 2, 1))
    cs.observed = true
    playCard(cs, run, card([{ k: "ricochet", n: 3 }]), { q: 1, r: 1 })
    expect(cs.enemies.map((e) => e.hp)).toEqual([17, 17])
    cs.enemies.pop()
    cs.observed = true
    playCard(cs, run, card([{ k: "impulse", n: 1 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].pos).toEqual({ q: 4, r: 1 })
  })

  it("hunt doubles on isolated prey", () => {
    const run = setup()
    const cs = run.combat!
    playCard(cs, run, card([{ k: "hunt", n: 4 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].hp).toBe(12)
    cs.enemies.push(enemy("e2", 2, 1))
    playCard(cs, run, card([{ k: "hunt", n: 4 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].hp).toBe(8)
  })

  it("rewind brings the hero back to where the turn started", () => {
    const run = setup()
    const cs = run.combat!
    cs.turnPos = { q: 0, r: 1 }
    cs.hero.pos = { q: 3, r: 2 }
    playCard(cs, run, card([{ k: "recall" }], { kind: "self" }), null)
    expect(cs.hero.pos).toEqual({ q: 0, r: 1 })
  })

  it("arc extends the overcharge reach", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies.push(enemy("e2", 3, 1))
    cs.charge = 3
    playCard(cs, run, card([{ k: "dmg", n: 1 }]), { q: 1, r: 1 })
    expect(cs.enemies[1].hp).toBe(20)
    cs.charge = 3
    playCard(cs, run, card([{ k: "dmg", n: 1 }, { k: "zap", n: 1 }]), { q: 1, r: 1 })
    expect(cs.enemies[1].hp).toBe(16)
  })
})

describe("summons, breach and multi-lineage cards", () => {
  it("breach ignores block", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies[0].block = 10
    playCard(cs, run, card([{ k: "dmg", n: 5 }, { k: "breach" }]), { q: 1, r: 1 })
    expect(cs.enemies[0].hp).toBe(15)
    expect(cs.enemies[0].block).toBe(10)
    cs.species.t.traits = ["shielded"]
    cs.enemies[0].facing = 3
    playCard(cs, run, card([{ k: "dmg", n: 10 }, { k: "breach" }]), { q: 1, r: 1 })
    expect(cs.enemies[0].hp).toBe(5)
  })

  it("breach is a keyword that renames the attack and its damage line", async () => {
    const { cardArchetype, cardLines } = await import("../src/game/text")
    const atk = card([{ k: "dmg", n: 5 }, { k: "breach" }])
    atk.kind = "attack"
    expect(cardArchetype(atk, "fr")).toBe("Brèche")
    const spell = card([{ k: "pull", n: 1 }, { k: "dmg", n: 3 }, { k: "breach" }])
    expect(cardLines(spell, "fr")).toEqual(["Attire 1", "Brèche 3"])
  })

  it("ripple and seismic shell lose half their power per cell", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies.push(enemy("e2", 2, 1), enemy("e3", 3, 1), enemy("e4", 5, 1))
    playCard(cs, run, card([{ k: "ripple", n: 4 }], { kind: "nova" }), null)
    expect(cs.enemies.map((e) => e.hp)).toEqual([16, 18, 19, 20])
    const run2 = setup()
    const cs2 = run2.combat!
    cs2.enemies.push(enemy("e2", 4, 1), enemy("e3", 5, 1), enemy("e4", 6, 1))
    playCard(cs2, run2, card([{ k: "quakeshell", n: 4 }], { kind: "cell", range: 4 }), { q: 4, r: 1 })
    expect(cs2.enemies.map((e) => e.hp)).toEqual([19, 16, 16, 18])
    const powers = [...new Set(waveRings(cs2, cs2.hero.pos, 5, true).map((w) => w.n))]
    expect(powers).toEqual([5, 3, 2, 1])
  })

  it("the main keyword titles the card and carries its value", async () => {
    const { cardArchetype, mainValue, skipLead } = await import("../src/game/text")
    const dis = card([{ k: "dissolve", n: 5 }])
    expect(cardArchetype(dis, "fr")).toBe("Dissout")
    expect(mainValue(dis)).toBe("5")
    expect(skipLead(dis)).toBe(true)
    const acid = card([{ k: "acid", n: 2 }, { k: "dmg", n: 3 }])
    expect(cardArchetype(acid, "fr")).toBe("Corrosion")
    const arc = card([{ k: "dmg", n: 6 }], { kind: "arc" })
    expect(cardArchetype(arc, "fr")).toBe("Arc")
    const nova = card([{ k: "dmg", n: 4 }], { kind: "nova" })
    expect(cardArchetype(nova, "fr")).toBe("Onde proche")
    expect(cardArchetype(card([{ k: "block", n: 5 }]), "fr")).toBe("Défense")
  })

  it("every new summon acts without crashing", () => {
    for (const auto of ["clone", "salamander", "golem", "bramble", "leak", "coil", "shade", "singularity", "totem"] as const) {
      const run = setup()
      const cs = run.combat!
      cs.enemies = [enemy("e1", 3, 1), enemy("e2", 5, 1)]
      playCard(cs, run, card([{ k: "summon", auto, n: 3 }], { kind: "cell", range: 3, needsEmpty: true }), { q: 2, r: 1 })
      expect(cs.allies?.length).toBe(1)
      endTurn(cs, run)
    }
  })

  it("clones draw enemies that are closer to them", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies = [enemy("e1", 5, 1)]
    playCard(cs, run, card([{ k: "summon", auto: "clone", n: 3 }], { kind: "cell", range: 5, needsEmpty: true }), { q: 4, r: 1 })
    expect(pickTarget(cs, cs.enemies[0]).auto).toBe("clone")
  })
})

describe("reward odds", () => {
  it("40% own, 30% neutral, 20% other, 10% dual lineage, for cards and passives", async () => {
    const rng = new Rng(9)
    const counts = { neutral: 0, own: 0, other: 0, multi: 0 }
    for (let i = 0; i < 4000; i++) {
      const p = pickAspectForReward(rng, ["plasma"], [], ["plasma", "gravitics", "hydraulics", "biotech"])
      if (p.aspects) counts.multi++
      else if (p.aspect === "neutral") counts.neutral++
      else if (p.aspect === "plasma") counts.own++
      else counts.other++
    }
    const near = (n: number, p: number) => expect(Math.abs(n / 4000 - p)).toBeLessThan(0.03)
    near(counts.own, 0.4)
    near(counts.neutral, 0.3)
    near(counts.other, 0.2)
    near(counts.multi, 0.1)
    const { generatePassiveFor: generatePassiveFor, passiveLineages: passiveLineages } = await import("../src/gen/items")
    for (const want of [[], ["plasma"], ["gravitics"], ["plasma", "gravitics"]] as const) {
      let hit = 0
      for (let i = 0; i < 40; i++) {
        const r = generatePassiveFor(new Rng(i), [...want], { uid: "r", families: [] })
        const got = passiveLineages(r)
        if (got.length === want.length && want.every((a) => got.includes(a))) hit++
      }
      expect(hit).toBeGreaterThan(30)
    }
  })

  it("multi-lineage cards carry the effects of every lineage", () => {
    let made = 0
    for (let s = 0; s < 30; s++) {
      const c = generateCard(new Rng(s), { aspect: "plasma", aspects: ["plasma", "gravitics"], rarity: "rare", uid: "m" + s })
      if (!c.aspects) continue
      made++
      expect(c.aspects).toEqual(["plasma", "gravitics"])
      expect(c.effects.length).toBeGreaterThanOrEqual(2)
    }
    expect(made).toBeGreaterThan(20)
  })
})

describe("puzzle bosses", () => {
  const boss = (mech: "cores" | "mirror" | "back" | "cataclysm") => {
    const run = setup()
    const cs = run.combat!
    cs.species.t.tier = "boss"
    cs.species.t.mech = mech
    cs.turn = 2
    return { run, cs }
  }

  it("cores: each live core cuts damage by 40%; a broken core stuns and hurts", () => {
    const { run, cs } = boss("cores")
    const core = enemy("c1", 1, 0)
    core.core = true
    core.species = "core"
    cs.species.core = { ...cs.species.t, id: "core", tier: "minion", mech: undefined }
    core.hp = core.maxHp = 5
    cs.enemies.push(core)
    playCard(cs, run, card([{ k: "dmg", n: 6 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].hp).toBe(17)
    playCard(cs, run, card([{ k: "dmg", n: 6 }]), { q: 1, r: 0 })
    expect(cs.enemies.length).toBe(1)
    expect(cs.enemies[0].stun).toBe(1)
    expect(cs.enemies[0].hp).toBe(14)
    playCard(cs, run, card([{ k: "dmg", n: 6 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].hp).toBe(8)
  })

  it("mirror: direct hits come back on reflect turns, indirect damage passes", () => {
    const { run, cs } = boss("mirror")
    cs.turn = 3
    playCard(cs, run, card([{ k: "dmg", n: 6 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].hp).toBe(20)
    expect(cs.hero.hp).toBe(34)
    playCard(cs, run, card([{ k: "dmg", n: 6 }], { kind: "cell", range: 3, radius: 1 }), { q: 2, r: 1 })
    expect(cs.enemies[0].hp).toBeLessThan(20)
    cs.turn = 4
    const before = cs.enemies[0].hp
    playCard(cs, run, card([{ k: "dmg", n: 6 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].hp).toBe(before - 8)
  })

  it("back: halved from the front, double in the back", () => {
    const { run, cs } = boss("back")
    cs.enemies[0].facing = 3
    playCard(cs, run, card([{ k: "dmg", n: 6 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].hp).toBe(17)
    cs.enemies[0].facing = 0
    playCard(cs, run, card([{ k: "dmg", n: 6 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].hp).toBe(5)
  })

  it("cataclysm: bursting the boss resets the countdown and stuns it", () => {
    const { run, cs } = boss("cataclysm")
    cs.enemies[0].cata = 1
    cs.enemies[0].maxHp = 40
    playCard(cs, run, card([{ k: "dmg", n: 7 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].cata).toBe(3)
    expect(cs.enemies[0].stun).toBe(1)
  })

  it("every boss mechanic survives a few full turns", () => {
    for (const mech of ["cores", "mirror", "back", "cataclysm"] as const) {
      for (let seed = 1; seed < 6; seed++) {
        const run = newRun(seed * 31, newMeta())
        chooseHero(run, run.heroChoices![0])
        run.act = 1
        enterDoor(run, Math.max(0, run.doors.findIndex((d) => d.type === "combat")))
        const cs = run.combat!
        const b = Object.values(cs.species)[0]
        expect(b).toBeDefined()
        for (const sp of Object.values(cs.species)) if (sp.tier === "normal") {
          sp.tier = "boss"
          sp.mech = mech
        }
        for (let t = 0; t < 6 && cs.phase === "player"; t++) {
          cs.hand = []
          endTurn(cs, run)
        }
        expect(["player", "lost", "won"]).toContain(cs.phase)
      }
    }
  })
})

describe("synergy dimension", () => {
  it("electrocution stuns every enemy in connected coolant and is discovered", () => {
    const run = setup()
    const cs = run.combat!
    for (const q of [1, 2, 3]) cs.cells[key({ q, r: 1 })].t = "coolant"
    cs.enemies.push(enemy("e2", 3, 1))
    cs.charge = 3
    playCard(cs, run, card([{ k: "dmg", n: 1 }]), { q: 1, r: 1 })
    expect(cs.enemies.every((e) => e.stun === 1)).toBe(true)
    expect(run.unlocked).toContain("react:electrocute")
  })

  it("steam douses pyres and veils the hero; cauterize bursts burn + bleed", () => {
    const run = setup()
    const cs = run.combat!
    cs.cells[key({ q: 2, r: 1 })].t = "plasma"
    playCard(cs, run, card([{ k: "spill", n: 0 }], { kind: "cell", range: 3, radius: 1 }), { q: 2, r: 1 })
    expect(cs.cells[key({ q: 2, r: 1 })].t).toBe("floor")
    expect(cs.cloak).toBe(1)
    cs.enemies[0].hp = 20
    cs.enemies[0].bleed = 2
    playCard(cs, run, card([{ k: "burn", n: 3 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].burn).toBe(0)
    expect(cs.enemies[0].hp).toBe(9)
  })

  it("collapse, mangrove and mine", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies[0].fracture = 1
    playCard(cs, run, card([{ k: "acid", n: 1 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].corrode).toBe(99)
    expect(cs.enemies[0].fracture).toBe(3)
    cs.cells[key({ q: 1, r: 1 })].t = "coolant"
    playCard(cs, run, card([{ k: "snare" }]), { q: 1, r: 1 })
    expect(cs.enemies[0].snare).toBe(2)
    cs.cells[key({ q: 3, r: 1 })].t = "trap"
    cs.cells[key({ q: 4, r: 1 })].t = "bomb"
    cs.cells[key({ q: 1, r: 1 })].t = "floor"
    cs.enemies[0].pos = { q: 2, r: 1 }
    cs.enemies[0].snare = 0
    playCard(cs, run, card([{ k: "push", n: 1 }], { kind: "line", range: 3, needsEnemy: true }), { q: 2, r: 1 })
    expect(cs.cells[key({ q: 4, r: 1 })].t).toBe("floor")
  })

  it("the chain rewards different mechanics in a turn", () => {
    const run = setup()
    const cs = run.combat!
    cs.chainSet = ["kill", "bloom"]
    cs.empower = 0
    cs.enemies[0].bleed = 1
    playCard(cs, run, card([{ k: "push", n: 1 }]), { q: 1, r: 1 })
    expect(cs.chainSet.length).toBeGreaterThanOrEqual(4)
    expect(cs.chainTier).toBe(1)
    expect(cs.empower).toBe(1)
  })

  it("harmony and devotion", () => {
    const run = setup()
    const cs = run.combat!
    const of = (a: Card["aspect"]) => ({ ...card([{ k: "block", n: 1 }], { kind: "self" }), aspect: a })
    playCard(cs, run, of("plasma"), null)
    playCard(cs, run, of("hydraulics"), null)
    playCard(cs, run, of("biotech"), null)
    expect(cs.harmony).toBe(true)
    playCard(cs, run, of("biotech"), null)
    playCard(cs, run, of("biotech"), null)
    expect(cs.devotion).toBe(true)
  })
})

describe("tempo lineage", () => {
  it("resonance grows with the timing gauge, crescendo fills it, dephase keeps it", () => {
    const run = setup()
    const cs = run.combat!
    cs.moveCount = 2
    playCard(cs, run, card([{ k: "resonance", n: 2 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].hp).toBe(14)
    cs.moveCount = 1
    playCard(cs, run, card([{ k: "crescendo" }], { kind: "self" }), null)
    expect(cs.moveCount).toBe(2)
    const ph = card([{ k: "dephase" }], { kind: "blink", range: 0 })
    expect(validTargets(cs, ph).every((h) => Math.abs(h.q - cs.hero.pos.q) + Math.abs(h.r - cs.hero.pos.r) <= 4)).toBe(true)
    expect(validTargets(cs, ph).some((h) => h.q === 2 && h.r === 1)).toBe(true)
    playCard(cs, run, ph, { q: 2, r: 1 })
    expect(cs.hero.pos).toEqual({ q: 2, r: 1 })
    expect(cs.moveCount).toBe(2)
  })

  it("protection cancels whole damage instances", () => {
    const run = setup()
    const cs = run.combat!
    playCard(cs, run, card([{ k: "protect", n: 1 }], { kind: "self" }), null)
    expect(cs.protect).toBe(1)
    const hp = cs.hero.hp
    cs.hero.block = 0
    endTurn(cs, run)
    expect(cs.protect === 0 || cs.hero.hp === hp).toBe(true)
  })

  it("cadence perk: bigger gauge and energy when it fills", () => {
    const run = setup()
    const cs = run.combat!
    cs.perks = ["frequency"]
    cs.moveCount = 3
    const energy = cs.energy
    playCard(cs, run, card([{ k: "crescendo" }], { kind: "self" }), null)
    expect(cs.moveCount).toBe(0)
    expect(cs.energy).toBe(energy + 1)
  })

  it("cadence perk: a clock card that times out doubles its effects", () => {
    const run = setup()
    const cs = run.combat!
    cs.perks = ["frequency"]
    cs.notches = 1
    cs.hero.block = 0
    cs.moveCount = retargetEvery(cs) - 1
    playCard(cs, run, card([{ k: "crescendo" }, { k: "block", n: 5 }], { kind: "self" }), null)
    expect(cs.hero.block).toBe(10)
    cs.hero.block = 0
    cs.empower = 0
    cs.notches = 1
    cs.moveCount = 0
    playCard(cs, run, card([{ k: "crescendo" }, { k: "block", n: 5 }], { kind: "self" }), null)
    expect(cs.hero.block).toBe(5)
  })
})

describe("overcharge", () => {
  it("chains through a line of enemies", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies.push(enemy("e2", 2, 1), enemy("e3", 3, 1), enemy("e4", 4, 1), enemy("e5", 6, 1))
    cs.charge = 3
    playCard(cs, run, card([{ k: "dmg", n: 1 }]), { q: 1, r: 1 })
    expect(cs.enemies.map((e) => e.hp)).toEqual([15, 16, 16, 16, 20])
  })

  it("any damaging card releases 3 charges, only thunder cards add charges", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies.push(enemy("e2", 2, 1))
    cs.charge = 2
    playCard(cs, run, card([{ k: "dmg", n: 1 }]), { q: 1, r: 1 })
    expect(cs.charge).toBe(2)
    cs.charge = 3
    playCard(cs, run, card([{ k: "dmg", n: 1 }]), { q: 1, r: 1 })
    expect(cs.charge).toBe(0)
    expect(cs.enemies[1].hp).toBe(16)
    expect(cs.enemies[0].hp).toBe(20 - 1 - 1 - 4)
  })

  it("the log details every damage modifier", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies[0].fracture = 2
    cs.enemies[0].block = 3
    cs.empower = 2
    playCard(cs, run, card([{ k: "hunt", n: 4 }]), { q: 1, r: 1 })
    const line = cs.log!.map((x) => x.text.fr).find((t) => t.includes("dégât") && t.includes("base"))!
    expect(line).toContain("base 4")
    expect(line).toContain("+2 Puissance")
    expect(line).toContain("×2 Traque")
    expect(line).toContain("+2 Fracture")
    expect(line).toContain("absorbés par l'Armure")
  })
})

describe("loot", () => {
  it("killing enemies fills the combat loot, Loot cards add more, Arsenal scales with key items", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies[0].hp = 3
    playCard(cs, run, card([{ k: "dmg", n: 5 }, { k: "loot", n: 2 }]), { q: 1, r: 1 })
    const total = Object.values(cs.loot ?? {}).reduce((a, b) => a + (b ?? 0), 0)
    expect(total).toBeGreaterThanOrEqual(2)
    run.inventory = { keys: ["key", "mask"], res: {} }
    cs.enemies = [enemy("e2", 1, 1)]
    cs.phase = "player"
    playCard(cs, run, card([{ k: "arsenal", n: 3 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].hp).toBe(20 - 3 - 4)
  })
})

describe("new puzzle bosses", () => {
  const boss = (mech: Species["mech"]) => {
    const run = setup()
    const cs = run.combat!
    cs.species.t.tier = "boss"
    cs.species.t.mech = mech
    cs.turn = 2
    return { run, cs }
  }

  it("devourer eats up to 3 edge cells, far from it and close to the hero, and stops at one cell", () => {
    const { cs } = boss("devourer")
    cs.enemies[0].pos = { q: 6, r: 1 }
    const plan = devourPlan(cs, cs.enemies[0].pos)
    expect(plan.length).toBe(3)
    const edges = edgeCells(cs)
    for (const h of plan) expect(edges.some((e) => e.q === h.q && e.r === h.r)).toBe(true)
    expect(plan.every((h) => !(h.q === cs.hero.pos.q && h.r === cs.hero.pos.r))).toBe(true)
    const avg = plan.reduce((s, h) => s + h.q, 0) / plan.length
    expect(avg).toBeLessThan(2.5)
    for (const k of Object.keys(cs.cells)) cs.cells[k].t = "void"
    cs.cells[key(cs.hero.pos)].t = "floor"
    cs.cells[key({ q: 6, r: 1 })].t = "floor"
    expect(devourPlan(cs, { q: 6, r: 1 })).toEqual([])
  })

  it("devour intent drops units into the void and its maw hits all around", () => {
    const { run, cs } = boss("devourer")
    const b = cs.enemies[0]
    b.pos = { q: 5, r: 1 }
    retarget(cs, b)
    expect(b.intents.some((i) => i.k === "devour")).toBe(true)
    expect(b.intents.some((i) => i.k === "zone" && i.pattern === "maw")).toBe(true)
    cs.hand = []
    endTurn(cs, run)
    expect(Object.values(cs.cells).filter((c) => c.t === "void").length).toBeGreaterThan(0)
  })

  it("the devourer never swallows the cell a boss stands on", () => {
    const { run, cs } = boss("devourer")
    const b = cs.enemies[0]
    b.pos = { q: 5, r: 1 }
    retarget(cs, b)
    const dv = b.intents.find((i) => i.k === "devour")!
    if (dv.k !== "devour") throw new Error()
    b.pos = { ...dv.cells[0] }
    b.intents = [dv]
    cs.hand = []
    endTurn(cs, run)
    expect(b.hp).toBeGreaterThan(0)
    expect(cs.cells[key(b.pos)].t).not.toBe("void")
  })

  it("clockmaker rewinds every 4 turns, recovering a third of the earlier losses", () => {
    const { run, cs } = boss("clockmaker")
    const b = cs.enemies[0]
    b.hp = b.maxHp = 100
    b.hist = [100, 80, 60]
    b.hp = 50
    cs.turn = 4
    cs.hand = []
    b.intents = [{ k: "idle" }]
    endTurn(cs, run)
    expect(b.hp).toBe(63)
  })

  it("swarm fragments grow when one dies alone; twins enrage when one dies and the struck one is dazed", () => {
    const { run, cs } = boss("swarm")
    const a = cs.enemies[0]
    a.swarm = true
    const b2 = enemy("s2", 4, 1)
    b2.swarm = true
    cs.enemies.push(b2)
    a.hp = 2
    playCard(cs, run, card([{ k: "dmg", n: 5 }]), { q: 1, r: 1 })
    cs.hand = []
    b2.intents = [{ k: "idle" }]
    endTurn(cs, run)
    expect(b2.maxHp).toBe(30)
    const t = boss("twins")
    const x = t.cs.enemies[0]
    const y = enemy("t2", 4, 1)
    x.twin = y.id
    y.twin = x.id
    t.cs.enemies.push(y)
    const yHp = y.hp
    playCard(t.cs, t.run, card([{ k: "dmg", n: 5 }]), { q: 1, r: 1 })
    expect(y.hp).toBe(yHp)
    expect(x.struck).toBe(t.cs.turn)
    x.hp = 1
    playCard(t.cs, t.run, card([{ k: "dmg", n: 5 }]), { q: 1, r: 1 })
    expect(t.cs.enemies.includes(x)).toBe(false)
    expect(y.fury).toBe(3)
    expect(y.twin).toBeUndefined()
    const dazed = (both: boolean) => {
      const u = boss("twins")
      const a = u.cs.enemies[0]
      const b = enemy("t2", 4, 1)
      a.twin = b.id
      b.twin = a.id
      u.cs.enemies.push(b)
      a.struck = u.cs.turn
      b.struck = both ? u.cs.turn : -1
      u.cs.hand = []
      endTurn(u.cs, u.run)
      return JSON.stringify(u.cs.log ?? []).includes("cannot attack")
    }
    expect(dazed(false)).toBe(true)
    expect(dazed(true)).toBe(false)
  })

  it("tyrant taxes the most played lineage; collector steals and returns", () => {
    const { run, cs } = boss("tyrant")
    cs.tyrant = "plasma"
    const c = { ...card([{ k: "dmg", n: 1 }]), aspect: "plasma" as const, cost: 1 }
    expect(cardCost(cs, run, c)).toBe(2)
    const run2 = newRun(11, newMeta())
    chooseHero(run2, run2.heroChoices![0])
    for (const b of run2.bestiary) b.boss.mech = "collector"
    run2.passives.push({ ...run2.passives[0], uid: "stolen-me" })
    const before = run2.passives.length
    run2.combat = createCombat(run2, "boss", 5)
    expect(run2.passives.length).toBe(before - 1)
    expect(run2.combat.stolen?.passive).toBeDefined()
  })

  it("lighthouse beams bounce on crystals; runekeeper glyphs absorb a hit", () => {
    const { cs } = boss("lighthouse")
    const b = cs.enemies[0]
    b.pos = { q: 3, r: 1 }
    retarget(cs, b)
    const z = b.intents.find((i) => i.k === "zone")
    expect(z && z.k === "zone" && z.cells.length).toBeGreaterThan(2)
    const r = boss("runekeeper")
    r.cs.cells[key(r.cs.hero.pos)].t = "sanctum"
    const k = r.cs.enemies[0]
    k.intents = [{ k: "strike", dir: 3, dmg: 9 }]
    r.cs.hand = []
    const hp = r.cs.hero.hp
    endTurn(r.cs, r.run)
    expect(r.cs.hero.hp).toBe(hp)
  })
})

describe("timing gauge re-aim", () => {
  it("keeps a boss zone attack planned on its attack turn when the gauge resets during the player's turn", () => {
    const run = setup()
    const cs = run.combat!
    cs.species.t.tier = "boss"
    cs.species.t.mech = "mirror"
    const boss = cs.enemies[0]
    cs.turn = 2
    boss.intents = planEnemy(cs, boss, new Rng(1)).intents
    expect(boss.intents.some((i) => i.k === "zone")).toBe(true)
    cs.turn = 3
    retarget(cs, boss)
    expect(boss.intents.some((i) => i.k === "zone")).toBe(true)
    expect(cs.turn).toBe(3)
  })
})

describe("terraforming", () => {
  const cell = (range = 3): Card["target"] => ({ kind: "cell", range, needsEmpty: true })

  it("telluric strike gains +2 per special terrain around the target", () => {
    const run = setup()
    const cs = run.combat!
    cs.cells[key({ q: 2, r: 1 })].t = "rock"
    cs.cells[key({ q: 1, r: 0 })].t = "void"
    playCard(cs, run, card([{ k: "geostrike", n: 3 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].hp).toBe(20 - 7)
  })

  it("a planet lands with a seismic wave that hurts and pushes adjacent enemies", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies[0].pos = { q: 3, r: 1 }
    playCard(cs, run, card([{ k: "planet", n: 3 }], cell()), { q: 2, r: 1 })
    expect(cs.cells[key({ q: 2, r: 1 })].t).toBe("rock")
    expect(cs.enemies[0].hp).toBe(17)
    expect(cs.enemies[0].pos).toEqual({ q: 4, r: 1 })
  })

  it("places black holes, sanctums, stars and pulsars on empty cells", () => {
    const run = setup()
    const cs = run.combat!
    playCard(cs, run, card([{ k: "blackhole" }], cell()), { q: 2, r: 0 })
    playCard(cs, run, card([{ k: "sanctify" }], cell()), { q: 2, r: 2 })
    playCard(cs, run, card([{ k: "kindle", n: 2 }], cell()), { q: 2, r: 1 })
    playCard(cs, run, card([{ k: "pulsar" }], cell()), { q: 3, r: 0 })
    expect([[2, 0], [2, 2], [2, 1], [3, 0]].map(([q, r]) => cs.cells[key({ q, r })].t)).toEqual(["void", "sanctum", "star", "pulsar"])
    expect(cs.enemies[0].burn).toBe(2)
  })

  it("perk: entering plasma snuffs it out and spreads it around", () => {
    const run = setup()
    const cs = run.combat!
    cs.perks = ["terraforming"]
    cs.cells[key({ q: 1, r: 0 })].t = "plasma"
    cs.freeMoves = 1
    freeMove(cs, run, { q: 1, r: 0 })
    expect(cs.hero.hp).toBe(40)
    expect(cs.cells[key({ q: 1, r: 0 })].t).toBe("floor")
    expect(cs.cells[key({ q: 2, r: 0 })].t).toBe("plasma")
    expect(cs.enemies[0].hp).toBeLessThan(20)
  })

  it("perk: black holes become wormholes you can jump between", () => {
    const run = setup()
    const cs = run.combat!
    cs.perks = ["terraforming"]
    cs.cells[key({ q: 0, r: 0 })].t = "void"
    cs.cells[key({ q: 5, r: 1 })].t = "void"
    cs.freeMoves = 2
    freeMove(cs, run, { q: 0, r: 0 })
    expect(cs.hero.pos).toEqual({ q: 0, r: 0 })
    expect(cs.hero.hp).toBe(40)
    expect(cs.wormhole).toBe(true)
    expect(endTurn(cs, run)).toEqual([])
    expect(playCard(cs, run, card([{ k: "block", n: 3 }], { kind: "self" }), null)).toEqual([])
    expect(freeMoveTargets(cs)).toEqual([{ q: 5, r: 1 }])
    freeMove(cs, run, { q: 5, r: 1 })
    expect(cs.hero.pos).toEqual({ q: 5, r: 1 })
    expect(cs.wormhole).toBe(false)
    expect(cs.freeMoves).toBe(1)
    expect(freeMoveTargets(cs).some((h) => h.q === 0 && h.r === 0)).toBe(false)
  })

  it("perk: a pulsar beam through you is fired back in all directions", () => {
    for (const perk of [true, false]) {
      const run = setup()
      const cs = run.combat!
      cs.perks = perk ? ["terraforming"] : []
      let found = false
      for (const cl of Object.values(cs.cells)) {
        if ((cl.q === 0 && cl.r === 1) || (cl.q === 1 && cl.r === 1)) continue
        for (const g of [1, 3, 5]) {
          const p = { ...cl, t: "pulsar" as const, g }
          const rays = pulsarRays(cs, p)
          if (rays.some((h) => h.q === 0 && h.r === 1) && !rays.some((h) => h.q === 1 && h.r === 1)) {
            cs.cells[key(cl)] = p
            found = true
            break
          }
        }
        if (found) break
      }
      expect(found).toBe(true)
      endTurn(cs, run)
      if (perk) {
        expect(cs.hero.hp).toBe(40)
        expect(cs.enemies[0].hp).toBe(16)
      } else {
        expect(cs.hero.hp).toBe(36)
        expect(cs.enemies[0].hp).toBe(20)
      }
    }
  })
})

describe("ultis", () => {
  it("tectonics: 5 Epicenters put a cost-3 cosmic ulti in hand, only once per combat", () => {
    const run = setup()
    const cs = run.combat!
    cs.perks = ["tectonics"]
    cs.enemies[0].hp = 999
    cs.enemies[0].maxHp = 999
    for (let i = 0; i < 6; i++) playCard(cs, run, card([{ k: "dmg", n: 1 }], { kind: "nova" }), null)
    const ultis = cs.hand.filter((h) => h.tpl === "ulti")
    expect(ultis.length).toBe(1)
    expect(ultis[0]).toMatchObject({ rarity: "cosmic", aspect: "tectonics", target: { kind: "cell", radius: 2 } })
    expect(cardCost(cs, run, ultis[0])).toBe(3)
    cs.energy = 3
    const hp = cs.enemies[0].hp
    playCard(cs, run, ultis[0], cs.enemies[0].pos)
    expect(cs.enemies[0].hp).toBeLessThanOrEqual(hp - 20)
    expect(cs.hand.some((h) => h.tpl === "ulti")).toBe(false)
    for (let i = 0; i < 6; i++) playCard(cs, run, card([{ k: "dmg", n: 1 }], { kind: "nova" }), null)
    expect(cs.hand.some((h) => h.tpl === "ulti")).toBe(false)
  })

  it("terraforming: 5 different terrains, then every terrain touching an enemy explodes", () => {
    const run = setup()
    const cs = run.combat!
    cs.perks = ["terraforming"]
    const e = cs.enemies[0]
    e.pos = { q: 4, r: 1 }
    e.hp = 100
    e.maxHp = 100
    const spots = [{ q: 3, r: 1 }, { q: 5, r: 1 }, { q: 4, r: 0 }, { q: 4, r: 2 }, { q: 5, r: 0 }]
    const fx: Card["effects"][] = [[{ k: "blackhole" }], [{ k: "sanctify" }], [{ k: "kindle", n: 0 }], [{ k: "pulsar" }], [{ k: "spore" }]]
    fx.forEach((f, i) => playCard(cs, run, card(f, { kind: "cell", range: 9, needsEmpty: true }), spots[i]))
    const ulti = cs.hand.find((h) => h.tpl === "ulti")
    expect(cs.ultiTerrains?.length).toBe(5)
    expect(ulti?.aspect).toBe("terraforming")
    cs.energy = 3
    const before = e.hp
    playCard(cs, run, ulti!, null)
    expect(before - Math.max(0, e.hp)).toBeGreaterThanOrEqual(40)
    expect(spots.filter((h) => cs.cells[key(h)].t !== "floor").length).toBe(0)
  })
})

describe("every ulti", () => {
  it("can be cast and hurts or controls enemies", async () => {
    const { ALL_ASPECTS } = await import("../src/game/types")
    const { ultiCard } = await import("../src/game/combat")
    const { validTargets } = await import("../src/game/combat")
    for (const a of ALL_ASPECTS) {
      const run = setup()
      const cs = run.combat!
      cs.perks = [a]
      cs.enemies = [enemy("e1", 1, 1), enemy("e2", 4, 1)]
      cs.cells[key({ q: 2, r: 1 })].t = "crystal"
      cs.cells[key({ q: 2, r: 1 })].hp = 6
      cs.enemies[1].fracture = 2
      const u = ultiCard(cs, a)
      cs.hand.push(u)
      cs.energy = 3
      const v = validTargets(cs, u)
      expect(v.length, a).toBeGreaterThan(0)
      const tgt = u.target.kind === "self" ? null : v.find((h) => h.q === 1 && h.r === 1) ?? v[0]
      const ev = playCard(cs, run, u, tgt)
      expect(ev.length, a).toBeGreaterThan(0)
      const changed = cs.enemies.length < 2 || cs.enemies.some((e) => e.hp < 20 || e.stun > 0 || (e.hijack ?? 0) > 0)
      expect(changed, a).toBe(true)
    }
  })
})

describe("abyss guardian", () => {
  it("takes half damage and dies on its third fall into a black hole", () => {
    const run = setup()
    const cs = run.combat!
    cs.species.t.tier = "boss"
    cs.species.t.mech = "abyss"
    cs.species.t.traits = []
    const boss = cs.enemies[0]
    boss.pos = { q: 1, r: 1 }
    boss.maxHp = boss.hp = 90
    boss.block = 0
    playCard(cs, run, card([{ k: "dmg", n: 10 }]), { q: 1, r: 1 })
    expect(boss.hp).toBe(85)
    for (let i = 1; i <= 3; i++) {
      boss.pos = { q: 1, r: 1 }
      cs.cells[key({ q: 2, r: 1 })].t = "void"
      playCard(cs, run, card([{ k: "push", n: 1 }]), { q: 1, r: 1 })
      expect(boss.falls).toBe(i)
      if (i < 3) {
        expect(boss.hp).toBeGreaterThan(0)
        expect(cs.cells[key(boss.pos)].t).not.toBe("void")
      }
    }
    expect(boss.hp).toBeLessThanOrEqual(0)
  })
})
