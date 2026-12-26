import { cardKeywords, KEYWORDS } from "../src/game/text"
import { describe, expect, it } from "vitest"
import { key } from "../src/engine/hex"
import { endTurn, playCard, useConsumable, validTargets } from "../src/game/combat"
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
  for (let q = -1; q <= 6; q++) for (let r = 0; r <= 2; r++) cells[key({ q, r })] = { q, r, t: "floor", deco: 0 }
  cs.cells = cells
  cs.hero.pos = { q: 0, r: 1 }
  cs.hero.hp = 40
  cs.hero.maxHp = 40
  cs.hand = []
  cs.energy = 9
  const sp: Species = { id: "t", name: { fr: "T", en: "T" }, behaviors: ["brute"], traits: [], hp: 20, dmg: 3, range: 1, move: 1, tier: "normal", sprite: 1, body: 0 }
  cs.species = { t: sp }
  cs.enemies = [enemy("e1", 1, 1)]
  return run
}

function enemy(id: string, q: number, r: number, hp = 20): Unit {
  return { id, side: "enemy", species: "t", pos: { q, r }, hp, maxHp: hp, block: 0, burn: 0, fracture: 0, stun: 0, facing: 3, intents: [{ k: "idle" }] }
}

const card = (effects: Card["effects"], target: Card["target"] = { kind: "adjacent", needsEnemy: true }, kind: Card["kind"] = "attack"): Card => ({
  uid: "x" + Math.random(),
  tpl: "test",
  aspect: "neutral",
  cost: 0,
  rarity: "common",
  kind,
  target,
  effects,
  icon: 1,
})

describe("plasma", () => {
  it("contagion passes half the burn to adjacent enemies at end of turn, without stacking", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies[0].burn = 8
    cs.enemies[0].hp = 200
    cs.enemies.push(enemy("e2", 2, 1, 200))
    cs.enemies[1].burn = 1
    endTurn(cs, run)
    const [a, b] = cs.enemies
    expect(a.burn).toBe(7)
    expect(b.burn).toBe(3)
    endTurn(cs, run)
    expect(cs.enemies[0].burn).toBe(6)
    expect(cs.enemies[1].burn).toBeLessThanOrEqual(3)
  })

  it("pushing an enemy onto a pyre ignites it", () => {
    const run = setup()
    const cs = run.combat!
    cs.cells[key({ q: 2, r: 1 })].t = "plasma"
    playCard(cs, run, card([{ k: "push", n: 1 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].burn).toBe(2)
  })

  it("combust consumes burn for burst damage and stoke feeds burning enemies only", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies.push(enemy("e2", 3, 1))
    cs.enemies[0].burn = 3
    playCard(cs, run, card([{ k: "overheat", n: 2 }], { kind: "self" }, "skill"), null)
    expect(cs.enemies.map((e) => e.burn)).toEqual([5, 0])
    playCard(cs, run, card([{ k: "combust", n: 2 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].burn).toBe(0)
    expect(cs.enemies[0].hp).toBe(10)
  })
})

describe("fission", () => {
  it("a fractured enemy disintegrates and can chain", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies[0].fracture = 4
    cs.enemies[0].hp = 2
    cs.enemies.push(enemy("e2", 2, 1, 4), enemy("e3", 3, 1))
    cs.enemies[1].fracture = 3
    playCard(cs, run, card([{ k: "dmg", n: 1 }]), { q: 1, r: 1 })
    expect(cs.enemies.map((e) => e.id)).toEqual(["e3"])
    expect(cs.enemies[0].hp).toBe(17)
  })

  it("disintegration only lights the cells of the enemies it reaches", () => {
    for (const near of [true, false]) {
      const run = setup()
      const cs = run.combat!
      cs.enemies[0].fracture = 4
      cs.enemies[0].hp = 2
      cs.enemies.push(near ? enemy("e2", 2, 1) : enemy("e2", 4, 1))
      const ev = playCard(cs, run, card([{ k: "dmg", n: 1 }]), { q: 1, r: 1 })
      expect(cs.enemies.map((e) => e.id)).toEqual(["e2"])
      expect(ev.flatMap((e) => (e.t === "blast" ? [e.cells] : []))).toEqual(near ? [[{ q: 2, r: 1 }]] : [])
    }
  })

  it("every card built on Fracture explains it, Disintegration included", () => {
    for (const k of ["fracture", "fracturedmg", "irradiate", "tremor"]) expect(cardKeywords(card([{ k, n: 1 }] as never)), k).toContain("fracture")
    expect(KEYWORDS.fracture.fr).toContain("Désintégration")
  })

  it("disintegration deals exactly the dead enemy's Fracture, whatever its neighbours carry", () => {
    for (const perks of [[], ["fission"]]) {
      const run = setup()
      const cs = run.combat!
      cs.perks = perks as never
      cs.enemies[0].fracture = 4
      cs.enemies[0].hp = 2
      const near = enemy("e2", 2, 1)
      near.fracture = 5
      near.lockon = 3
      cs.enemies.push(near)
      const hp = near.hp
      playCard(cs, run, card([{ k: "dmg", n: 1 }]), { q: 1, r: 1 })
      expect(hp - near.hp).toBe(4)
      expect(near.fracture).toBe(perks.length ? 6 : 5)
    }
  })
})

describe("rift", () => {
  it("portal opens under you and at the target, you go through at once; pushed enemies come out the other side", () => {
    const run = setup()
    const cs = run.combat!
    cs.hero.pos = { q: 1, r: 1 }
    cs.enemies[0].pos = { q: 3, r: 2 }
    cs.hero.pos = { q: 2, r: 1 }
    playCard(cs, run, card([{ k: "portal" }], { kind: "cell", range: 5, needsEmpty: true }, "skill"), { q: 5, r: 0 })
    expect(cs.cells[key({ q: 2, r: 1 })].t).toBe("rift")
    expect(cs.hero.pos).toEqual({ q: 5, r: 0 })
    expect(cs.cells[key({ q: 5, r: 0 })].pair).toBe(key({ q: 2, r: 1 }))
    cs.hero.pos = { q: 4, r: 1 }
    cs.enemies[0].pos = { q: 3, r: 1 }
    playCard(cs, run, card([{ k: "push", n: 1 }]), { q: 3, r: 1 })
    expect(cs.enemies[0].pos).toEqual({ q: 5, r: 0 })
    playCard(cs, run, card([{ k: "portal" }], { kind: "cell", range: 5, needsEmpty: true }, "skill"), { q: 1, r: 2 })
    expect(cs.cells[key({ q: 2, r: 1 })].t).toBe("floor")
  })

  it("impact hits every enemy adjacent to the landing cell", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies = [enemy("e1", 4, 1), enemy("e2", 4, 0)]
    playCard(cs, run, card([{ k: "impact", n: 5 }], { kind: "blink", range: 4 }), { q: 3, r: 1 })
    expect(cs.enemies.map((e) => e.hp)).toEqual([15, 15])
  })
})

describe("chrono", () => {
  it("replica adds a free spectral copy that vanishes after use or at end of turn", () => {
    const run = setup()
    const cs = run.combat!
    const c = { ...card([{ k: "dmg", n: 4 }, { k: "echo" }]), cost: 1 }
    playCard(cs, run, c, { q: 1, r: 1 })
    expect(cs.hand).toHaveLength(1)
    const g = cs.hand[0]
    expect(g.temporal && g.cost === 0 && !g.effects.some((e) => e.k === "echo")).toBe(true)
    playCard(cs, run, g, { q: 1, r: 1 })
    expect(cs.enemies[0].hp).toBe(12)
    expect(cs.discard.filter((x) => x.temporal)).toHaveLength(0)
    expect(cs.hand).toHaveLength(0)
    playCard(cs, run, { ...card([{ k: "block", n: 3 }], { kind: "self" }, "skill") }, null)
    playCard(cs, run, card([{ k: "replay" }], { kind: "self" }, "skill"), null)
    expect(cs.hand.map((h) => h.effects[0].k)).toEqual(["block"])
    endTurn(cs, run)
    expect([...cs.discard, ...cs.draw, ...cs.hand].some((x) => x.temporal)).toBe(false)
  })
})

describe("psionics", () => {
  it("thrall turns an enemy against the nearest enemy, immediately", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies.push(enemy("e2", 2, 1))
    cs.enemies[0].intents = [{ k: "strike", dir: 3, dmg: 5 }]
    playCard(cs, run, card([{ k: "hijack", n: 1 }], { kind: "ranged", range: 3, needsEnemy: true }, "skill"), { q: 1, r: 1 })
    expect(cs.enemies[0].hijack).toBe(1)
    expect(cs.enemies[0].intents[0]).toMatchObject({ k: "strike", dir: 0 })
    const heroHp = cs.hero.hp
    cs.enemies[1].intents = [{ k: "idle" }]
    endTurn(cs, run)
    expect(cs.hero.hp).toBe(heroHp)
    expect(cs.enemies.find((e) => e.id === "e2")!.hp).toBeLessThan(20)
    expect(cs.enemies.find((e) => e.id === "e1")!.hijack).toBe(0)
  })
})

describe("predation", () => {
  it("execute kills through block and feast grows every attack", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies[0].hp = 6
    cs.enemies[0].block = 10
    cs.enemies.push(enemy("e2", 0, 2))
    playCard(cs, run, card([{ k: "execute", n: 6 }, { k: "absorb" }]), { q: 1, r: 1 })
    expect(cs.enemies.map((e) => e.id)).toEqual(["e2"])
    expect(cs.absorb).toBe(1)
    playCard(cs, run, card([{ k: "dmg", n: 5 }]), { q: 0, r: 2 })
    expect(cs.enemies[0].hp).toBe(14)
  })
})

describe("spectral exhaust", () => {
  it("spectral cards count as exhausted when played and when they fade", () => {
    const run = setup()
    const cs = run.combat!
    run.passives = [{ uid: "rx", name: { fr: "", en: "" }, trigger: "exhaust", effect: { k: "block", n: 1 }, rarity: "common", icon: 1, family: "core" } as never]
    playCard(cs, run, card([{ k: "block", n: 2 }, { k: "echo" }], { kind: "self" }, "skill"), null)
    playCard(cs, run, card([{ k: "block", n: 2 }, { k: "echo" }], { kind: "self" }, "skill"), null)
    const before = cs.hero.block
    playCard(cs, run, cs.hand[0], null)
    expect(cs.hero.block).toBe(before + 2 + 1)
    expect(cs.hand.filter((h) => h.temporal)).toHaveLength(1)
    const ev = endTurn(cs, run)
    expect(ev.filter((e) => e.t === "passive")).toHaveLength(1)
  })
})

describe("area cards need an enemy", () => {
  it("enemy-only area cards cannot be played on empty areas, mixed cards still can", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies = [enemy("e1", 4, 1)]
    const nova = card([{ k: "dmg", n: 3 }, { k: "push", n: 1 }], { kind: "nova" })
    expect(validTargets(cs, nova)).toHaveLength(0)
    expect(playCard(cs, run, nova, null)).toHaveLength(0)
    expect(cs.energy).toBe(9)
    const zone = card([{ k: "burn", n: 3 }], { kind: "cell", range: 5, radius: 1 })
    const ok = validTargets(cs, zone)
    expect(ok.length).toBeGreaterThan(0)
    expect(ok.every((h) => Math.max(Math.abs(h.q - 4), Math.abs(h.r - 1), Math.abs(h.q + h.r - 5)) <= 1)).toBe(true)
    const firewall = card([{ k: "plasma" }, { k: "burn", n: 2 }], { kind: "arc" })
    expect(validTargets(cs, firewall).length).toBeGreaterThan(0)
  })

  it("potions are only consumed when they actually fire", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies = [enemy("e1", 5, 1)]
    run.consumables = [
      { uid: "p1", name: { fr: "", en: "" }, icon: 1, card: { ...card([{ k: "dmg", n: 5 }], { kind: "nova" }), tpl: "consumable" } },
      { uid: "p2", name: { fr: "", en: "" }, icon: 2, card: { ...card([{ k: "energy", n: 1 }], { kind: "self" }, "skill"), tpl: "consumable" } },
    ] as never
    expect(useConsumable(cs, run, "p1", null)).toHaveLength(0)
    expect(useConsumable(cs, run, "p2", null).length).toBeGreaterThan(0)
    expect(run.consumables.map((k) => k.uid)).toEqual(["p1"])
    expect(cs.energy).toBe(10)
  })
})

describe("crystal hp", () => {
  it("attacks can target crystals; they lose HP and shatter at 0", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies = [enemy("e1", 3, 1)]
    cs.cells[key({ q: 1, r: 1 })].t = "crystal"
    const strike = card([{ k: "dmg", n: 4 }])
    expect(validTargets(cs, strike).map((h) => key(h))).toContain(key({ q: 1, r: 1 }))
    playCard(cs, run, strike, { q: 1, r: 1 })
    expect(cs.cells[key({ q: 1, r: 1 })]).toMatchObject({ t: "crystal", hp: 2 })
    cs.enemies[0].pos = { q: 2, r: 1 }
    playCard(cs, run, strike, { q: 1, r: 1 })
    expect(cs.cells[key({ q: 1, r: 1 })].t).toBe("floor")
    expect(cs.enemies[0].hp).toBe(18)
    const stun = card([{ k: "stun" }])
    cs.cells[key({ q: 1, r: 1 })].t = "crystal"
    cs.enemies[0].pos = { q: 4, r: 1 }
    expect(validTargets(cs, stun)).toHaveLength(0)
  })

  it("an enemy walled in by crystals attacks the wall instead of idling", () => {
    const run = setup()
    const cs = run.combat!
    for (const c of Object.values(cs.cells)) if (c.q === 2) c.t = "crystal"
    cs.enemies = [enemy("e1", 4, 1)]
    cs.hero.intents = []
    endTurn(cs, run)
    const e = cs.enemies[0]
    expect(e.intents[0].k).toBe("strike")
  })
})

describe("move effect", () => {
  it("cards and passives grant extra free moves", () => {
    const run = setup()
    const cs = run.combat!
    const before = cs.freeMoves
    playCard(cs, run, card([{ k: "move", n: 2 }], { kind: "self" }, "move"), null)
    expect(cs.freeMoves).toBe(before + 2)
    run.passives = [{ uid: "rm", name: { fr: "", en: "" }, trigger: "kill", effect: { k: "moves", n: 1 }, rarity: "common", icon: 1, family: "core" } as never]
    cs.enemies[0].hp = 1
    playCard(cs, run, card([{ k: "dmg", n: 5 }]), { q: 1, r: 1 })
    expect(cs.freeMoves).toBe(before + 3)
  })
})

describe("aspect perks", () => {
  it("each lineage perk pushes its own synergy", () => {
    const run = setup()
    const cs = run.combat!
    cs.perks = ["gravitics"]
    cs.enemies[0].hp = 30
    cs.enemies[0].maxHp = 30
    playCard(cs, run, card([{ k: "fracture", n: 2 }]), { q: 1, r: 1 })
    playCard(cs, run, card([{ k: "push", n: 1 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].pos).toEqual({ q: 3, r: 1 })
    cs.perks = ["fission", "plasma"]
    cs.enemies[0].burn = 3
    cs.enemies[0].intents = [{ k: "idle" }]
    const hpBefore = cs.enemies[0].hp
    const fractureBefore = cs.enemies[0].fracture
    endTurn(cs, run)
    expect(cs.enemies[0].fracture).toBe(fractureBefore + 1)
    expect(hpBefore - cs.enemies[0].hp).toBe(4)
    cs.perks = ["predation"]
    cs.enemies[0].hp = 1
    cs.enemies[0].pos = { q: 1, r: 1 }
    cs.hero.pos = { q: 0, r: 1 }
    playCard(cs, run, card([{ k: "dmg", n: 5 }]), { q: 1, r: 1 })
    expect(cs.absorb).toBe(1)
  })

  it("crystal heroes grow their crystals and ember heroes ignore burn", () => {
    const run = setup()
    const cs = run.combat!
    cs.perks = ["refraction", "plasma"]
    Object.assign(cs.cells[key({ q: 3, r: 2 })], { t: "crystal", hp: 6 })
    cs.enemies[0].intents = [{ k: "curse", dmg: 0, status: "burn", n: 3 }]
    endTurn(cs, run)
    expect(cs.cells[key({ q: 3, r: 2 })].hp).toBe(7)
    expect(cs.hero.burn).toBe(0)
  })
})

describe("shockwaves", () => {
  it("shells and waves ripple from their own centre, an ordinary nova does not quake", () => {
    const at = { q: 2, r: 1 }
    const shot = (k: string, target: object, tgt: { q: number; r: number } | null) => {
      const run = setup()
      const cs = run.combat!
      const ev = playCard(cs, run, card([{ k, n: 4 }] as never, target as never), tgt)
      const b = ev.find((e) => e.t === "blast")
      return { b: b?.t === "blast" ? b : undefined, hero: { ...cs.hero.pos } }
    }
    const shell = shot("quakeshell", { kind: "cell", range: 4 }, at)
    expect(shell.b).toMatchObject({ from: at, quake: true })
    const wave = shot("ripple", { kind: "nova" }, null)
    expect(wave.b).toMatchObject({ from: wave.hero, quake: true })
    expect(shot("dmg", { kind: "cell", range: 5, radius: 1 }, at).b).toMatchObject({ from: at, quake: true })
    expect(shot("dmg", { kind: "nova" }, null).b).toMatchObject({ quake: false })
  })
})
