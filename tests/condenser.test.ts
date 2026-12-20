import { describe, expect, it } from "vitest"
import { eq, key, spiral } from "../src/engine/hex"
import { AUTO } from "../src/game/automata"
import { condenserBand, condenserFacing, condenserReleases, photonPath, photonPlan, playCard } from "../src/game/combat"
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
const condenser = (id: string, q: number, r: number, facing = 0): Unit => ({ id, side: "ally", auto: "condenser", power: 1, pos: { q, r }, hp: 6, maxHp: 6, block: 0, burn: 0, fracture: 0, stun: 0, facing, intents: [] })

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
  it("fires in its fixed direction even when another direction would deal more damage", () => {
    const { combat: cs } = setup()
    cs!.allies = [condenser("c1", 0, 0, 3)]
    cs!.enemies = [enemy("e1", 3, 0), enemy("e2", 2, -2), enemy("e3", 4, -3)]
    const [r] = condenserReleases(cs!, [{ h: { q: 0, r: 0 }, p: 9 }])
    expect(r.dir).toBe(3)
    expect(r.hits).toEqual([])
    cs!.allies[0].facing = 1
    const [r1] = condenserReleases(cs!, [{ h: { q: 0, r: 0 }, p: 9 }])
    expect(r1.dir).toBe(1)
    expect(r1.hits.map((h) => h.n)).toEqual([9, 9])
  })

  it("does not release when its direction has no cell on the board", () => {
    const { combat: cs } = setup()
    cs!.allies = [condenser("c1", 6, 0, 0)]
    cs!.enemies = [enemy("e1", 3, 0)]
    expect(condenserReleases(cs!, [{ h: { q: 6, r: 0 }, p: 5 }])).toEqual([])
  })

  it("gets the axial direction closest to the line from the ship to the summon cell", () => {
    const { combat: cs } = setup()
    cs!.hero.pos = { q: 0, r: 0 }
    const f = (q: number, r: number) => condenserFacing(cs!, { q, r })
    expect(f(2, 0)).toBe(0)
    expect(f(2, -2)).toBe(1)
    expect(f(0, -3)).toBe(2)
    expect(f(-3, 0)).toBe(3)
    expect(f(-3, 3)).toBe(4)
    expect(f(0, 2)).toBe(5)
    expect(f(3, -1)).toBe(0)
    expect(f(2, -3)).toBe(1)
    expect(f(-1, -2)).toBe(2)
    expect(f(1, 2)).toBe(5)
  })

  it("stores the facing when the summon card is played", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies = [enemy("e1", 5, 0)]
    const card: Card = { uid: "s1", tpl: "summon:condenser", name: { fr: "c", en: "c" }, aspect: "photonics", cost: 0, rarity: "rare", kind: "skill", target: { kind: "cell", range: [3, 3], needsEmpty: true }, effects: [{ k: "summon", auto: "condenser", n: 1 }], icon: 1 }
    playCard(cs, run, card, { q: -3, r: -2 })
    expect(cs.allies).toHaveLength(1)
    expect(cs.allies![0].auto).toBe("condenser")
    expect(cs.allies![0].facing).toBe(1)
    const c2: Card = { ...card, uid: "s2" }
    cs.allies = []
    cs.phase = "player"
    playCard(cs, run, c2, { q: -3, r: 0 })
    expect(cs.allies![0].facing).toBe(0)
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
    cs.allies = [condenser("c1", 0, 0, 1)]
    cs.enemies = [enemy("e1", 1, -1), enemy("e2", 3, -2), enemy("e3", 5, -4), enemy("e4", 3, 0), enemy("e5", 4, -3)]
    const expected = photonPath(cs, cs.hero.pos, 0, 5, 10).absorbs[0].p
    fire(run)
    const lost = (id: string) => 60 - cs.enemies.find((e) => e.id === id)!.hp
    expect(lost("e1")).toBe(expected + 6)
    expect(lost("e2")).toBe(expected)
    expect(lost("e3")).toBe(expected)
    expect(lost("e5")).toBe(expected)
    expect(lost("e4")).toBe(0)
  })

  it("passes through planets and destroys them", () => {
    const run = setup()
    const cs = run.combat!
    cs.allies = [condenser("c1", 0, 0, 1)]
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
    cs.allies = [condenser("c1", 0, 0, 1), condenser("c2", 2, -2, 1)]
    cs.enemies = [enemy("e1", 4, -4)]
    const expected = photonPath(cs, cs.hero.pos, 0, 5, 10).absorbs[0].p
    fire(run)
    expect(cs.allies.map((a) => a.id)).toEqual(["c2"])
    expect(cs.allies[0].hp).toBe(6)
    expect(cs.allies[0].store ?? 0).toBe(0)
    expect(cs.hero.hp).toBe(40)
    expect(cs.enemies[0].hp).toBe(60 - expected)
  })

  it("explodes after releasing and then releases nothing more", () => {
    const run = setup()
    const cs = run.combat!
    cs.allies = [condenser("c1", 0, 0, 1)]
    cs.enemies = [enemy("e1", 3, -2)]
    const first = photonPath(cs, cs.hero.pos, 0, 5, 10).absorbs[0].p
    const ev = fire(run)
    expect(cs.allies).toEqual([])
    expect(ev.some((e) => e.t === "death" && e.id === "c1")).toBe(true)
    expect(ev.findIndex((e) => e.t === "ray" && e.wide)).toBeLessThan(ev.findIndex((e) => e.t === "death" && e.id === "c1"))
    expect(60 - cs.enemies[0].hp).toBe(first)
    fire(run, 4)
    expect(60 - cs.enemies[0].hp).toBe(first)
  })

  it("explosion deals 6 to enemies on neighbouring cells only", () => {
    const run = setup()
    const cs = run.combat!
    cs.allies = [condenser("c1", 0, 0, 0), condenser("c2", 0, 1, 0)]
    cs.enemies = [enemy("e1", -1, 0), enemy("e2", 0, -1), enemy("e3", 0, -2)]
    cs.hero.pos = { q: -5, r: 0 }
    const [plan] = condenserReleases(cs, [{ h: { q: 0, r: 0 }, p: 4 }])
    expect(plan.boom.map((b) => b.n)).toEqual([6, 6])
    cs.allies[0].store = 4
    const hp = cs.hero.hp
    const ev = playCard(cs, run, photon(0), { q: -4, r: 0 })
    expect(ev.some((e) => e.t === "blast")).toBe(true)
    expect(cs.enemies.find((e) => e.id === "e1")!.hp).toBe(54)
    expect(cs.enemies.find((e) => e.id === "e2")!.hp).toBe(54)
    expect(cs.enemies.find((e) => e.id === "e3")!.hp).toBe(60)
    expect(cs.hero.hp).toBe(hp)
    expect(cs.allies.every((a) => a.hp === 6)).toBe(true)
  })

  it("stays on the board when it absorbed nothing", () => {
    const run = setup()
    const cs = run.combat!
    cs.allies = [condenser("c1", 0, 3, 1)]
    cs.enemies = [enemy("e1", 3, -2)]
    fire(run)
    expect(cs.allies).toHaveLength(1)
    expect(cs.allies[0].hp).toBe(6)
  })

  it("adds the power of several beams reaching one condenser into a single release", () => {
    const { combat: cs } = setup()
    cs!.allies = [condenser("c1", 0, 0, 1)]
    cs!.enemies = [enemy("e1", 3, -3)]
    const [r, extra] = condenserReleases(cs!, [{ h: { q: 0, r: 0 }, p: 4 }, { h: { q: 0, r: 0 }, p: 5 }])
    expect(extra).toBeUndefined()
    expect(r.p).toBe(9)
  })

  it("shows the predicted release in the beam preview", () => {
    const run = setup()
    const cs = run.combat!
    cs.allies = [condenser("c1", 0, 0, 1)]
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
    expect(AUTO.condenser.desc.fr).toContain("pointait ton vaisseau")
    expect(AUTO.condenser.desc.en).toContain("ship pointed")
  })
})
