import { describe, expect, it } from "vitest"
import { eq, key, neighbor, rayCells, rayDir } from "../src/engine/hex"
import { Rng } from "../src/engine/rng"
import { cardCost, photonBounces, photonPath, playCard, validTargets } from "../src/game/combat"
import { newMeta } from "../src/game/meta"
import { chooseHero, enterDoor, newRun } from "../src/game/run"
import type { Card, Cell, RunState, Species, Unit } from "../src/game/types"
import { composeTemplates, engraveCard, upgradeCard } from "../src/gen/cards"
import { migrateDeep } from "../src/engine/save"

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

const photon = (n: number) => card([{ k: "photon", n }], { kind: "photon" })

describe("photonic beam geometry", () => {
  it("a head-on shot against a planet splits into two beams leaving each side", () => {
    const { combat: cs } = setup()
    cs!.cells[key({ q: 3, r: 1 })].t = "rock"
    const p = photonPath(cs!, { q: 0, r: 1 }, 0, 1)
    expect(p.bouncesAt).toEqual([{ q: 3, r: 1 }])
    expect(p.segs[0]).toEqual([{ q: 0, r: 1 }, { q: 1, r: 1 }, { q: 2, r: 1 }, { q: 3, r: 1 }])
    expect(p.segs).toHaveLength(3)
    const exits = p.segs.slice(1).map((s) => s[1])
    expect(p.segs.slice(1).every((s) => s[0].q === 3 && s[0].r === 1)).toBe(true)
    expect(exits).not.toContainEqual({ q: 2, r: 1 })
    expect(exits).toContainEqual({ q: 3, r: 0 })
    expect(exits).toContainEqual({ q: 2, r: 2 })
  })

  it("a 60 degree shot against a row of planets bounces from the planet cell", () => {
    const { combat: cs } = setup()
    const p = photonPath(cs!, { q: 0, r: 1 }, 2, 1)
    expect(p.segs[0]).toEqual([{ q: 0, r: 1 }, { q: 1, r: 0 }, { q: 2, r: -1 }])
    expect(p.bouncesAt).toEqual([{ q: 2, r: -1 }])
    expect(p.segs[1]).toEqual([{ q: 2, r: -1 }, { q: 2, r: 0 }, { q: 2, r: 1 }, { q: 2, r: 2 }])
  })

  it("a diagonal beam slips between two planets without bouncing", () => {
    const { combat: cs } = setup()
    for (const f of [neighbor({ q: 0, r: 1 }, 0), neighbor({ q: 0, r: 1 }, 1)]) cs!.cells[key(f)].t = "rock"
    const p = photonPath(cs!, { q: 0, r: 1 }, 1, 3, 4)
    expect(p.bouncesAt[0]).not.toEqual(neighbor({ q: 0, r: 1 }, 0))
    expect(p.bouncesAt[0]).not.toEqual(neighbor({ q: 0, r: 1 }, 1))
    expect(p.segs[0][1]).toEqual({ q: 2, r: 0 })
  })

  it("an enemy diffracts the beam to both sides and lets the rest through, even near a planet", () => {
    const { combat: cs } = setup()
    cs!.enemies = [enemy("a", 2, 0)]
    cs!.cells[key({ q: 1, r: 0 })].t = "rock"
    const p = photonPath(cs!, { q: 0, r: 1 }, 1, 3, 8)
    const from = p.segs.filter((sg) => eq(sg[0], { q: 2, r: 0 }))
    expect(from).toHaveLength(3)
  })

  it("a beam leaving the board is drawn beyond the edge", () => {
    const { combat: cs } = setup()
    const p = photonPath(cs!, { q: 0, r: 1 }, 0, 0, 4)
    expect(p.segOut[0]).not.toBeNull()
    expect(cs!.cells[key(p.segOut[0]!)]).toBeUndefined()
  })

  it("the board edge does not reflect the beam", () => {
    const { combat: cs } = setup()
    const p = photonPath(cs!, { q: 0, r: 1 }, 0, 2)
    expect(p.segs).toHaveLength(1)
    expect(p.segs[0].at(-1)).toEqual({ q: 6, r: 1 })
    expect(p.bouncesAt).toEqual([])
  })

  it("passes through obstacles when no bounce is left and only stops off the board", () => {
    const { combat: cs } = setup()
    cs!.cells[key({ q: 3, r: 1 })].t = "rock"
    cs!.enemies = [enemy("a", 5, 1)]
    const p = photonPath(cs!, { q: 0, r: 1 }, 0, 0, 4)
    expect(p.segs.at(-1)!.at(-1)).toEqual({ q: 6, r: 1 })
    expect(p.segPower).toEqual([4, 2])
    expect(p.bouncesAt).toEqual([])
    expect(p.hits.map((h) => h.n)).toEqual([4])
  })

  it("stops once its power is spent", () => {
    const { combat: cs } = setup()
    cs!.enemies = [enemy("a", 2, 1), enemy("b", 4, 1)]
    const p = photonPath(cs!, { q: 0, r: 1 }, 0, 0, 1)
    expect(p.hits.map((h) => h.n)).toEqual([1])
    expect(p.segs).toHaveLength(1)
    expect(p.segs[0].at(-1)).toEqual({ q: 2, r: 1 })
  })

  it("an enemy takes the full power, then half of it is diffracted forward and to both sides", () => {
    const { combat: cs } = setup()
    cs!.enemies = [enemy("a", 3, 1)]
    const p = photonPath(cs!, { q: 0, r: 1 }, 0, 2, 6)
    expect(p.hits.map((h) => [h.h, h.n])).toEqual([[{ q: 3, r: 1 }, 6]])
    expect(p.segPower.slice(1).every((n) => n < 6)).toBe(true)
    expect(p.diffractAt).toEqual([{ q: 3, r: 1 }])
    expect(p.segs.some((s) => eq(s.at(-1)!, { q: 6, r: 1 }))).toBe(true)
    const back = p.segs.filter((s, i) => i > 0 && s[0].q === 3 && s[0].r === 1).map((s) => s[1])
    expect(back).toHaveLength(3)
    expect(back).toContainEqual({ q: 4, r: 1 })
    expect(back).not.toContainEqual({ q: 2, r: 1 })
    expect(p.bouncesAt).toContainEqual({ q: 3, r: 1 })
    expect(p.segs.some((s) => s[0].q === 6)).toBe(false)
  })

  it("the reflected branch gains a bounce bonus and the second enemy takes the halved beam in full", () => {
    const { combat: cs } = setup()
    cs!.enemies = [enemy("a", 2, 1), enemy("b", 4, 1)]
    const p = photonPath(cs!, { q: 0, r: 1 }, 0, 0, 6)
    expect(p.hits.map((h) => [h.h, h.n])).toEqual([[{ q: 2, r: 1 }, 6], [{ q: 4, r: 1 }, 3]])
    const q = photonPath(cs!, { q: 0, r: 1 }, 0, 2, 6)
    const reflected = q.segs.filter((s, i) => i > 0 && s[0].q === 2 && s[0].r === 1)
    expect(reflected).toHaveLength(3)
    expect(q.bouncesAt).toContainEqual({ q: 2, r: 1 })
  })

  it("has no reflected branch without a bounce left", () => {
    const { combat: cs } = setup()
    cs!.enemies = [enemy("a", 2, 1)]
    const p = photonPath(cs!, { q: 0, r: 1 }, 0, 0, 6)
    expect(p.segs).toHaveLength(2)
    expect(p.segs[1][1]).toEqual({ q: 3, r: 1 })
    expect(p.bouncesAt).toEqual([])
    expect(p.hits).toHaveLength(1)
  })

  it("hits each enemy only once per shot", () => {
    const { combat: cs } = setup()
    cs!.enemies = [enemy("a", 2, 1)]
    const p = photonPath(cs!, { q: 0, r: 1 }, 0, 4, 20)
    expect(p.hits).toHaveLength(1)
    expect(p.diffractAt).toHaveLength(1)
  })

  it("a prism decomposes the beam into three colored beams at d, d+2 and d-2", () => {
    const { combat: cs } = setup()
    cs!.cells[key({ q: 2, r: 1 })].t = "prism"
    const p = photonPath(cs!, { q: 0, r: 1 }, 0, 2, 3)
    expect(p.splitsAt).toEqual([{ q: 2, r: 1 }])
    const from = p.segs.map((s, i) => ({ s, c: p.segColor[i] })).filter((x) => x.s.length > 1 && eq(x.s[0], { q: 2, r: 1 }))
    const byColor = Object.fromEntries(from.map((x) => [x.c, x.s[1]]))
    expect(from).toHaveLength(3)
    expect(byColor.violet).toEqual({ q: 3, r: 1 })
    expect(byColor.blue).toEqual({ q: 3, r: 0 })
    expect(byColor.red).toEqual({ q: 2, r: 2 })
    expect(p.segColor[0]).toBe("white")
  })

  it("enemies on the red, violet and blue beams get Burn, Fracture and Frost", () => {
    const run = setup()
    const cs = run.combat!
    cs.cells[key({ q: 2, r: 1 })].t = "prism"
    cs.enemies = [enemy("red", 2, 2), enemy("violet", 4, 1), enemy("blue", 3, 0)]
    playCard(cs, run, photon(6), { q: 1, r: 1 })
    const red = cs.enemies.find((e) => e.id === "red")!
    const violet = cs.enemies.find((e) => e.id === "violet")!
    const blue = cs.enemies.find((e) => e.id === "blue")!
    expect(red.burn).toBe(2)
    expect(red.fracture).toBe(0)
    expect(violet.fracture).toBe(1)
    expect(violet.burn).toBe(0)
    expect(blue.chill).toBe(1)
    expect(blue.burn).toBe(0)
  })

  it("the color is inherited after a bounce", () => {
    const { combat: cs } = setup()
    cs!.cells[key({ q: 2, r: 1 })].t = "prism"
    cs!.cells[key({ q: 4, r: 1 })].t = "rock"
    const p = photonPath(cs!, { q: 0, r: 1 }, 0, 3, 3)
    const after = p.segs.map((s, i) => ({ s, c: p.segColor[i] })).filter((x) => x.s.length > 1 && eq(x.s[0], { q: 4, r: 1 }))
    expect(after.length).toBeGreaterThan(0)
    expect(after.some((x) => x.c === "violet")).toBe(true)
    expect(after.some((x) => x.c === "white")).toBe(false)
  })

  it("a prism decomposes only once per shot", () => {
    const { combat: cs } = setup()
    cs!.cells[key({ q: 2, r: 1 })].t = "prism"
    cs!.cells[key({ q: 5, r: 1 })].t = "rock"
    const p = photonPath(cs!, { q: 0, r: 1 }, 0, 6, 3)
    expect(p.splitsAt).toEqual([{ q: 2, r: 1 }])
    expect(p.segColor.filter((c, i) => c !== "white" && eq(p.segs[i][0], { q: 2, r: 1 }))).toHaveLength(3)
  })

  it("passes through a prism when no bounce is left", () => {
    const { combat: cs } = setup()
    cs!.cells[key({ q: 2, r: 1 })].t = "prism"
    const p = photonPath(cs!, { q: 0, r: 1 }, 0, 0, 3)
    expect(p.splitsAt).toEqual([])
    expect(p.segs).toHaveLength(1)
    expect(p.segs[0].at(-1)).toEqual({ q: 6, r: 1 })
    expect(p.segColor).toEqual(["white"])
  })

  it("a crystal still splits into two white beams", () => {
    const { combat: cs } = setup()
    cs!.cells[key({ q: 2, r: 1 })].t = "crystal"
    const p = photonPath(cs!, { q: 0, r: 1 }, 0, 1, 3)
    expect(p.splitsAt).toEqual([{ q: 2, r: 1 }])
    expect(p.segs).toHaveLength(3)
    expect(p.segColor).toEqual(["white", "white", "white"])
  })

  it("never exceeds 12 branches nor 60 cells", () => {
    const { combat: cs } = setup()
    for (const q of [1, 2, 3, 4, 5]) for (const r of [0, 2]) cs!.cells[key({ q, r })].t = "prism"
    const p = photonPath(cs!, { q: 0, r: 1 }, 0, 9)
    expect(p.splitsAt.length).toBeLessThanOrEqual(10)
    expect(p.segs.length).toBeLessThanOrEqual(12 + 12)
    expect(p.segs.reduce((n, s) => n + s.length - 1, 0)).toBeLessThanOrEqual(60 + p.segs.length)
  })
})

describe("photonic cards", () => {
  it("only energetic terrain amplifies a bounce", () => {
    for (const [t, n] of [["star", 12], ["pulsar", 12], ["rock", 6]] as const) {
      const { combat: cs } = setup()
      cs!.enemies = [enemy("a", 2, 1)]
      cs!.cells[key({ q: 2, r: -1 })].t = t
      const p = photonPath(cs!, { q: 0, r: 1 }, 2, 2, 6)
      expect(p.hits.map((h) => h.n)).toEqual([n])
    }
  })

  it("an unbounced beam deals its full power", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies = [enemy("a", 2, 2)]
    playCard(cs, run, photon(3), { q: 1, r: 0 })
    expect(cs.enemies[0].hp).toBe(17)
  })

  it("offers directions that hit nothing too", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies = [enemy("a", 2, 2)]
    const tg = validTargets(cs, photon(3))
    expect(tg).toContainEqual({ q: 1, r: 0 })
    expect(tg).toContainEqual({ q: 1, r: 1 })
  })

  it("Focus adds power and doubles the first bounce of the next beam only", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies = [enemy("a", 2, 2)]
    playCard(cs, run, card([{ k: "focus", n: 2 }], { kind: "self" }), null)
    expect(photonBounces(cs)).toBe(5)
    playCard(cs, run, photon(3), { q: 1, r: 0 })
    expect(cs.enemies[0].hp).toBe(10)
    expect(cs.focus).toBeUndefined()
    cs.enemies[0].hp = 20
    playCard(cs, run, photon(3), { q: 1, r: 0 })
    expect(cs.enemies[0].hp).toBe(17)
  })

  it("the lineage perk keeps more power through enemies", () => {
    const { combat: cs } = setup()
    cs!.enemies = [enemy("a", 2, 1), enemy("b", 4, 1)]
    expect(photonPath(cs!, { q: 0, r: 1 }, 0, 0, 8).hits.map((h) => h.n)).toEqual([8, 4])
    cs!.perks = ["photonics"]
    expect(photonPath(cs!, { q: 0, r: 1 }, 0, 0, 8).hits.map((h) => h.n)).toEqual([8, 6])
  })

  it("the beam can be aimed in every direction, even into an adjacent planet or at nothing", () => {
    const { combat: cs } = setup()
    cs!.cells[key({ q: 1, r: 1 })].t = "rock"
    const ts = validTargets(cs!, photon(3))
    const dirs = new Set(ts.map((h) => rayDir(cs!.hero.pos, h)))
    const open = [...Array(12).keys()].filter((d) => cs!.cells[key(rayCells(cs!.hero.pos, d, 2)[0])])
    expect([...dirs].sort()).toEqual(open.sort())
    expect(ts.some((h) => eq(h, { q: 1, r: 1 }))).toBe(true)
  })

  it("bounces feed the ultimate", () => {
    const run = setup()
    const cs = run.combat!
    expect(photonBounces(cs)).toBe(5)
    cs.perks = ["photonics"]
    expect(photonBounces(cs)).toBe(5)
    cs.enemies = [enemy("a", 2, 2)]
    playCard(cs, run, photon(3), { q: 1, r: 0 })
    expect(cs.ulti?.photonics).toBeGreaterThanOrEqual(1)
  })

  it("Dazzle weakens every enemy it hits", () => {
    const run = setup()
    const cs = run.combat!
    const e = enemy("a", 1, 1)
    e.intents = [{ k: "melee", dmg: 5 } as never]
    cs.enemies = [e]
    playCard(cs, run, card([{ k: "dazzle", n: 3 }], { kind: "photon" }), { q: 1, r: 1 })
    expect((cs.enemies[0].intents[0] as { dmg: number }).dmg).toBe(4)
  })

  it("a crystal splits the beam and shatters", () => {
    const run = setup()
    const cs = run.combat!
    cs.cells[key({ q: 2, r: 1 })].t = "crystal"
    cs.enemies = [enemy("a", 3, 0)]
    playCard(cs, run, photon(3), { q: 1, r: 1 })
    expect(cs.cells[key({ q: 2, r: 1 })].t).toBe("floor")
    expect(cs.enemies[0].hp).toBeLessThan(20)
  })

  it("Prism summons a prism that splits the next beam, then explodes on neighbouring enemies", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies = [enemy("n", 4, 1), enemy("far", 6, 2)]
    playCard(cs, run, card([{ k: "prism" }], { kind: "cell", range: 4, needsEmpty: true }, 1), { q: 3, r: 1 })
    expect(cs.cells[key({ q: 3, r: 1 })].t).toBe("floor")
    const pr = cs.allies!.find((a) => a.auto === "prism")!
    expect(pr.pos).toEqual({ q: 3, r: 1 })
    const p = photonPath(cs, cs.hero.pos, 0, 5, 3)
    expect(p.splitsAt).toContainEqual({ q: 3, r: 1 })
    expect(p.prisms).toEqual([{ q: 3, r: 1 }])
    const hpBefore = cs.enemies[0].hp
    playCard(cs, run, photon(3), { q: 1, r: 1 })
    expect(cs.allies!.some((a) => a.hp > 0 && a.auto === "prism")).toBe(false)
    expect(hpBefore - cs.enemies[0].hp).toBeGreaterThanOrEqual(6)
  })
})

describe("antimatter", () => {
  it("disintegrates a planet and hurts the enemies around it", () => {
    const run = setup()
    const cs = run.combat!
    cs.cells[key({ q: 3, r: 1 })].t = "rock"
    cs.enemies = [enemy("a", 3, 2)]
    const am = card([{ k: "antimatter", n: 5 }], { kind: "ranged", range: 4, needsEnemy: true }, 2)
    expect(cardCost(cs, run, am)).toBe(0)
    expect(validTargets(cs, am)).toContainEqual({ q: 3, r: 1 })
    playCard(cs, run, am, { q: 3, r: 1 })
    expect(cs.cells[key({ q: 3, r: 1 })].t).toBe("floor")
    expect(cs.enemies[0].hp).toBe(15)
    expect(cs.energy).toBe(9)
  })

  it("disintegrates a prism and strikes an enemy directly", () => {
    const run = setup()
    const cs = run.combat!
    cs.cells[key({ q: 3, r: 1 })].t = "prism"
    cs.enemies = [enemy("a", 2, 1)]
    const am = card([{ k: "antimatter", n: 5 }], { kind: "ranged", range: 4, needsEnemy: true })
    playCard(cs, run, am, { q: 2, r: 1 })
    expect(cs.enemies[0].hp).toBe(15)
    expect(cs.cells[key({ q: 3, r: 1 })].t).toBe("prism")
  })

  it("keeps a zero cost at every rarity and after an upgrade", () => {
    for (const rarity of ["rare", "epic", "legendary", "cosmic"] as const) {
      const c = engraveCard({ aspect: "neutral", main: "antimatter", tk: "anti", cost: 0 }, { uid: "u", rarity, seed: 5 })!
      expect(c.cost).toBe(0)
      expect(c.target).toMatchObject({ kind: "ranged", range: 4 })
      expect(upgradeCard(c).cost).toBe(0)
    }
  })

  it("never appears in a lineage template pool", () => {
    const descs = composeTemplates(new Rng(3), ["photonics", "neutral"], () => true)
    expect(descs.filter((d) => d.aspect === "photonics").some((d) => d.fx.some((x) => ("fixed" in x ? x.fixed.k : x.s) === "antimatter"))).toBe(false)
    expect(descs.some((d) => d.aspect === "photonics")).toBe(true)
  })
})

describe("matrix migration", () => {
  it("turns vector cards into photonic ones", () => {
    const old = (k: string) => ({ uid: k, tpl: k, aspect: "rune", cost: 1, rarity: "common", kind: "attack", target: k === "vectorearth" ? { kind: "self" } : { kind: "adjacent" }, effects: [{ k, n: 2 }], icon: 1 })
    const run = { aspects: ["rune"], deck: ["vectorfire", "vectorcoolant", "vectorair", "vectorearth"].map(old), unlocked: ["aspect:matrix", "fx:vectorair"], combat: { cells: {}, hero: { id: "h", pos: { q: 0, r: 0 }, hp: 1 }, vectors: ["fire"], perks: ["matrix"] } }
    migrateDeep(run)
    const r = run as unknown as Record<string, any>
    expect(r.aspects).toEqual(["photonics"])
    expect(r.deck.map((c: Card) => c.effects)).toEqual([[{ k: "photon", n: 2 }], [{ k: "photon", n: 2 }], [{ k: "photon", n: 2 }], [{ k: "prism" }]])
    expect(r.deck.map((c: Card) => c.target)).toEqual([{ kind: "photon" }, { kind: "photon" }, { kind: "photon" }, { kind: "cell", range: 4, needsEmpty: true }])
    expect(r.deck.map((c: Card) => c.tpl)).toEqual(["photon", "photon", "photon", "prism"])
    expect(r.unlocked).toEqual(["aspect:photonics", "fx:prism"])
    expect(r.combat.vectors).toBeUndefined()
    expect(r.combat.perks).toEqual(["photonics"])
  })
})

describe("power", () => {
  it("Power boosts the beam and every damage keyword shows it", async () => {
    const { effectText } = await import("../src/game/text")
    const mods = { attackBonus: 3, blockBonus: 2 } as never
    expect(effectText({ k: "photon", n: 4 }, "fr", mods)).toBe("Rayon 7")
    expect(effectText({ k: "snipe", n: 2 }, "fr", mods)).toBe("Tir précis 5")
    expect(effectText({ k: "phaseshield", n: 2 }, "fr", mods)).toBe("Phase 4")
    const run = setup()
    const cs = run.combat!
    cs.enemies = [enemy("a", 3, 1)]
    cs.empower = 3
    playCard(cs, run, photon(4), { q: 1, r: 1 })
    expect(cs.empower ?? 0).toBe(0)
    expect(cs.enemies[0].hp).toBe(20 - 7)
    cs.empower = 2
    playCard(cs, run, card([{ k: "recoil", n: 2 }], { kind: "ranged", range: 5 }), { q: 3, r: 1 })
    expect(cs.empower ?? 0).toBe(0)
  })
})
