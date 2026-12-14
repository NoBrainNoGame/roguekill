import { describe, expect, it } from "vitest"
import { key } from "../src/engine/hex"
import { Rng } from "../src/engine/rng"
import { endTurn, playCard } from "../src/game/combat"
import { newMeta } from "../src/game/meta"
import { chooseHero, enterDoor, newRun } from "../src/game/run"
import type { Card, Cell, Intent, RunState, Species, Trait, Unit } from "../src/game/types"
import { generateBestiary } from "../src/gen/enemies"

function setup(): RunState {
  const run = newRun(55, newMeta())
  chooseHero(run, run.heroChoices![0])
  run.passives = []
  run.aspects = []
  enterDoor(run, Math.max(0, run.doors.findIndex((d) => d.type === "combat")))
  const cs = run.combat!
  const cells: Record<string, Cell> = {}
  for (let q = -2; q <= 8; q++) for (let r = 0; r <= 4; r++) cells[key({ q, r })] = { q, r, t: "floor", deco: 0 }
  cs.cells = cells
  Object.assign(cs.hero, { pos: { q: 0, r: 2 }, hp: 40, maxHp: 40, block: 0 })
  const sp = (id: string, traits: Trait[] = []): Species => ({ id, name: { fr: id, en: id }, behaviors: ["brute"], traits, hp: 30, dmg: 5, range: 1, move: 0, tier: "normal", sprite: 1, body: 0 })
  cs.species = { t: sp("t"), s: sp("s", ["splitting"]), m: { ...sp("m"), tier: "minion", hp: 5 } }
  cs.enemies = []
  cs.allies = []
  cs.hand = []
  return run
}

const enemy = (id: string, q: number, r: number, intents: Intent[], species = "t"): Unit => ({ id, side: "enemy", species, pos: { q, r }, hp: 30, maxHp: 30, block: 0, burn: 0, fracture: 0, stun: 0, facing: 3, intents })

describe("new enemy archetypes", () => {
  it("kamikaze explodes around itself and dies", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies = [enemy("k", 1, 2, [{ k: "explode", dmg: 9 }]), enemy("o", 6, 2, [{ k: "idle" }])]
    endTurn(cs, run)
    expect(cs.hero.hp).toBe(31)
    expect(cs.enemies.find((e) => e.id === "k")).toBeUndefined()
  })

  it("harpooner pulls the hero next to it", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies = [enemy("h", 4, 2, [{ k: "hook", dir: 3, dmg: 2, range: 5 }])]
    endTurn(cs, run)
    expect(cs.hero.pos).toEqual({ q: 3, r: 2 })
  })

  it("shover pushes the hero two cells", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies = [enemy("s", 1, 2, [{ k: "shove", dir: 3, dmg: 3, n: 2 }])]
    endTurn(cs, run)
    expect(cs.hero.pos).toEqual({ q: -2, r: 2 })
  })

  it("leech heals for the damage it deals", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies = [enemy("l", 1, 2, [{ k: "drain", dir: 3, dmg: 6 }])]
    cs.enemies[0].hp = 20
    endTurn(cs, run)
    expect(cs.enemies[0].hp).toBe(26)
  })

  it("firebomb burns and sets the ground ablaze", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies = [enemy("p", 5, 2, [{ k: "firebomb", cell: { q: 0, r: 2 }, dmg: 1, burn: 3 }])]
    endTurn(cs, run)
    expect(cs.cells[key({ q: 1, r: 2 })].t).toBe("plasma")
    expect(cs.hero.burn).toBeGreaterThan(0)
  })

  it("healer heals a wounded ally and splitting spawns larvae", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies = [enemy("hl", 5, 2, [{ k: "heal", target: "w", n: 7 }]), enemy("w", 6, 3, [{ k: "idle" }])]
    cs.enemies[1].hp = 10
    endTurn(cs, run)
    expect(cs.enemies.find((e) => e.id === "w")!.hp).toBe(17)
    const run2 = setup()
    const cs2 = run2.combat!
    cs2.enemies = [enemy("sp", 1, 2, [{ k: "idle" }], "s"), enemy("o", 6, 2, [{ k: "idle" }])]
    cs2.enemies[0].hp = 3
    const kill: Card = { uid: "x", tpl: "t", aspect: "neutral", cost: 0, rarity: "common", kind: "attack", target: { kind: "adjacent", needsEnemy: true }, effects: [{ k: "dmg", n: 10 }], icon: 1 }
    cs2.energy = 3
    playCard(cs2, run2, kill, { q: 1, r: 2 })
    expect(cs2.enemies.filter((e) => e.species === "m").length).toBe(2)
  })

  it("bestiaries are varied", () => {
    const seen = new Set<string>()
    for (let i = 0; i < 40; i++) for (const s of generateBestiary(new Rng(i), 1 + (i % 3)).species) seen.add(s.behaviors[0])
    expect(seen.size).toBeGreaterThanOrEqual(13)
    const b = generateBestiary(new Rng(3), 1)
    expect(new Set(b.species.map((s) => s.behaviors[0])).size).toBe(b.species.length)
  })
})

import { buildEncounter, createCombat } from "../src/game/combat"
import type { Passive } from "../src/game/types"

describe("passive threat", () => {
  it("more passives means tougher enemies and extra elite traits", () => {
    const base = newRun(77, newMeta())
    chooseHero(base, base.heroChoices![0])
    const rel = (i: number) => ({ uid: "r" + i, name: { fr: "", en: "" }, trigger: "kill", effect: { k: "heal", n: 1 }, rarity: "common", icon: 1, family: "core" }) as Passive
    const a = createCombat(base, "normal", 123)
    const rich = JSON.parse(JSON.stringify(base)) as RunState
    for (let i = 0; i < 6; i++) rich.passives.push(rel(i))
    const b = createCombat(rich, "normal", 123)
    expect(b.enemies[0].maxHp).toBe(Math.round(a.enemies[0].maxHp * 1.36))
    const eliteA = buildEncounter(base, "elite", new Rng(5))[0]
    const eliteB = buildEncounter(rich, "elite", new Rng(5))[0]
    expect(eliteB.traits.length).toBeGreaterThan(eliteA.traits.length)
  })
})
