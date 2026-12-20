import { describe, expect, it } from "vitest"
import { eq, key, spiral } from "../src/engine/hex"
import { AUTO } from "../src/game/automata"
import { condenserBand, condenserReleases, photonPath, photonPlan, playCard } from "../src/game/combat"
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
  for (const h of spiral({ q: 0, r: 0 }, 6)) cells[key(h)] = { q: h.q, r: h.r, t: "floor", deco: 0 }
  cs.cells = cells
  cs.hero.pos = { q: -5, r: 0 }
  cs.hero.hp = 40
  cs.hero.maxHp = 40
  cs.energy = 9
  const sp: Species = { id: "t", name: { fr: "T", en: "T" }, behaviors: ["brute"], traits: [], hp: 60, dmg: 3, range: 1, move: 1, tier: "normal", sprite: 1, body: 0 }
  cs.species = { t: sp }
  cs.enemies = []
  cs.allies = []
  cs.moveCount = 0
  return run
}

const enemy = (id: string, q: number, r: number): Unit => ({ id, side: "enemy", species: "t", pos: { q, r }, hp: 60, maxHp: 60, block: 0, burn: 0, fracture: 0, stun: 0, facing: 3, intents: [{ k: "idle" }] })
const condenser = (id: string, q: number, r: number): Unit => ({ id, side: "ally", auto: "condenser", power: 1, pos: { q, r }, hp: 6, maxHp: 6, block: 0, burn: 0, fracture: 0, stun: 0, facing: 2, intents: [] })

const photon = (n: number): Card => ({ uid: "x" + Math.random(), tpl: "test", name: { fr: "t", en: "t" }, aspect: "neutral", cost: 0, rarity: "common", kind: "attack", target: { kind: "photon" }, effects: [{ k: "photon", n }], icon: 1 })

const fire = (run: RunState, n = 10) => playCard(run.combat!, run, photon(n), { q: -4, r: 0 })

describe("condenser absorption", () => {
  it("stops the beam without bouncing, spending a bounce or being hurt", () => {
    const { combat: cs } = setup()
    cs!.allies = [condenser("c1", 0, 0)]
    cs!.cells[key({ q: 2, r: 0 })].t = "rock"
    const p = photonPath(cs!, { q: -5, r: 0 }, 0, 5, 12)
    expect(p.bouncesAt).toEqual([])
    expect(p.segs).toHaveLength(1)
    expect(p.segs[0][p.segs[0].length - 1]).toEqual({ q: 0, r: 0 })
    expect(p.absorbs).toEqual([{ h: { q: 0, r: 0 }, p: 12, seg: 0 }])
    expect(cs!.allies![0].hp).toBe(6)
  })

  it("is no longer a mirror for other beams", () => {
    const { combat: cs } = setup()
    cs!.allies = [condenser("c1", 0, 1)]
    const p = photonPath(cs!, { q: -5, r: 0 }, 0, 5, 12)
    expect(p.bouncesAt).toEqual([])
    expect(p.segs[0][p.segs[0].length - 1]).toEqual({ q: 6, r: 0 })
    expect(p.absorbs).toEqual([])
  })

  it("keeps the power an enemy left on the beam", () => {
    const { combat: cs } = setup()
    cs!.enemies = [enemy("e1", -2, 0)]
    cs!.allies = [condenser("c1", 1, 0)]
    const p = photonPath(cs!, { q: -5, r: 0 }, 0, 5, 12)
    expect(p.absorbs[0].p).toBeLessThan(12)
    expect(p.absorbs[0].p).toBeGreaterThan(0)
  })
})

describe("condenser release", () => {
  it("picks the direction that deals the most damage", () => {
    const { combat: cs } = setup()
    cs!.allies = [condenser("c1", 0, 0)]
    cs!.enemies = [enemy("e1", 3, 0), enemy("e2", 2, -2), enemy("e3", 4, -3)]
    const [r] = condenserReleases(cs!, [{ h: { q: 0, r: 0 }, p: 9 }])
    expect(r.dir).toBe(1)
    expect(r.hits.map((h) => h.n)).toEqual([9, 9])
  })

  it("breaks ties toward fewer allies, then the lowest direction", () => {
    const { combat: cs } = setup()
    cs!.allies = [condenser("c1", 0, 0), condenser("c2", 3, 0)]
    cs!.enemies = [enemy("e1", 2, 0), enemy("e2", 0, -3)]
    const [r] = condenserReleases(cs!, [{ h: { q: 0, r: 0 }, p: 5 }])
    expect(r.dir).toBe(2)
    cs!.allies = [condenser("c1", 0, 0)]
    cs!.enemies = []
    expect(condenserReleases(cs!, [{ h: { q: 0, r: 0 }, p: 5 }])[0].dir).toBe(0)
  })

  it("is a band three cells wide in front of the condenser only", () => {
    const { combat: cs } = setup()
    const { line, band } = condenserBand(cs!, { q: 0, r: 0 }, 0)
    expect(line.map((h) => h.q)).toEqual([1, 2, 3, 4, 5, 6])
    const has = (q: number, r: number) => band.some((h) => eq(h, { q, r }))
    expect(has(1, 0)).toBe(true)
    expect(has(1, -1)).toBe(true)
    expect(has(0, 1)).toBe(true)
    expect(has(3, -1)).toBe(true)
    expect(has(3, 1)).toBe(true)
    expect(has(3, -2)).toBe(false)
    expect(has(3, 2)).toBe(false)
    expect(has(0, 0)).toBe(false)
    expect(has(-1, 0)).toBe(false)
    expect(has(-1, 1)).toBe(false)
    expect(has(0, -1)).toBe(false)
  })

  it("deals the full stored power to every enemy in the band, whatever the distance", () => {
    const run = setup()
    const cs = run.combat!
    cs.allies = [condenser("c1", 0, 0)]
    cs.enemies = [enemy("e1", 1, -1), enemy("e2", 3, -2), enemy("e3", 5, -4), enemy("e4", 3, 0), enemy("e5", 4, -3)]
    const expected = photonPath(cs, cs.hero.pos, 0, 5, 10).absorbs[0].p
    fire(run)
    const lost = (id: string) => 60 - cs.enemies.find((e) => e.id === id)!.hp
    expect(lost("e1")).toBe(expected)
    expect(lost("e2")).toBe(expected)
    expect(lost("e3")).toBe(expected)
    expect(lost("e5")).toBe(expected)
    expect(lost("e4")).toBe(0)
  })

  it("passes through planets and destroys them", () => {
    const run = setup()
    const cs = run.combat!
    cs.allies = [condenser("c1", 0, 0)]
    cs.enemies = [enemy("e1", 4, -4)]
    for (const [q, r] of [[1, -1], [2, -2], [2, -1], [3, -3], [3, -2], [0, -2], [-1, 2]]) cs.cells[key({ q, r })].t = "rock"
    cs.cells[key({ q: 4, r: -2 })].t = "rock"
    cs.cells[key({ q: 2, r: -3 })].t = "star"
    fire(run)
    for (const [q, r] of [[1, -1], [2, -2], [2, -1], [3, -3], [3, -2]]) expect(cs.cells[key({ q, r })].t, `${q},${r}`).toBe("floor")
    expect(cs.cells[key({ q: 0, r: -2 })].t).toBe("rock")
    expect(cs.cells[key({ q: 4, r: -2 })].t).toBe("rock")
    expect(cs.cells[key({ q: 2, r: -3 })].t).toBe("star")
    expect(cs.enemies[0].hp).toBeLessThan(60)
  })

  it("never hurts the ship or allies and is not absorbed by other condensers", () => {
    const run = setup()
    const cs = run.combat!
    cs.hero.pos = { q: -5, r: 0 }
    cs.allies = [condenser("c1", 0, 0), condenser("c2", 2, -2)]
    cs.enemies = [enemy("e1", 4, -4)]
    const expected = photonPath(cs, cs.hero.pos, 0, 5, 10).absorbs[0].p
    fire(run)
    expect(cs.allies.map((a) => a.hp)).toEqual([6, 6])
    expect(cs.allies.map((a) => a.store ?? 0)).toEqual([0, 0])
    expect(cs.hero.hp).toBe(40)
    expect(cs.enemies[0].hp).toBe(60 - expected)
  })

  it("resets the store, so a second shot releases only its own power", () => {
    const run = setup()
    const cs = run.combat!
    cs.allies = [condenser("c1", 0, 0)]
    cs.enemies = [enemy("e1", 3, -2)]
    const first = photonPath(cs, cs.hero.pos, 0, 5, 10).absorbs[0].p
    fire(run)
    expect(cs.allies[0].store).toBe(0)
    expect(60 - cs.enemies[0].hp).toBe(first)
    const second = photonPath(cs, cs.hero.pos, 0, 5, 4).absorbs[0].p
    fire(run, 4)
    expect(60 - cs.enemies[0].hp).toBe(first + second)
  })

  it("adds the power of several beams reaching one condenser into a single release", () => {
    const { combat: cs } = setup()
    cs!.allies = [condenser("c1", 0, 0)]
    cs!.enemies = [enemy("e1", 3, -3)]
    const [r, extra] = condenserReleases(cs!, [{ h: { q: 0, r: 0 }, p: 4 }, { h: { q: 0, r: 0 }, p: 5 }])
    expect(extra).toBeUndefined()
    expect(r.p).toBe(9)
  })

  it("shows the predicted release in the beam preview", () => {
    const run = setup()
    const cs = run.combat!
    cs.allies = [condenser("c1", 0, 0)]
    cs.enemies = [enemy("e1", 3, -3)]
    cs.cells[key({ q: 2, r: -2 })].t = "rock"
    const plan = photonPlan(cs, run, photon(10), { q: -4, r: 0 })!
    expect(plan.releases).toHaveLength(1)
    expect(plan.releases[0].hits).toEqual([{ h: { q: 3, r: -3 }, n: plan.absorbs[0].p }])
    expect(plan.releases[0].rocks).toEqual([{ q: 2, r: -2 }])
  })
})

describe("condenser unit", () => {
  it("has bilingual texts and short HP", () => {
    expect(AUTO.condenser.name.fr).toBe("Condensateur")
    expect(AUTO.condenser.name.en).toBe("Condenser")
    expect(AUTO.condenser.hp(1)).toBe(6)
    expect(AUTO.condenser.desc.fr).toContain("planètes")
    expect(AUTO.condenser.desc.en).toContain("planets")
  })
})
