import { describe, expect, it } from "vitest"
import { key } from "../src/engine/hex"
import { Rng } from "../src/engine/rng"
import { endTurn, liveNote, playCard, recycleMax } from "../src/game/combat"
import { newMeta } from "../src/game/meta"
import { chooseHero, enterDoor, newRun } from "../src/game/run"
import { FX_NAME, KEYWORDS, cardArchetype, cardText } from "../src/game/text"
import type { Card, Cell, CombatState, Effect, RunState, Unit } from "../src/game/types"
import { composeTemplates, generateCard, upgradeCard } from "../src/gen/cards"

const at = (q: number, r = 2) => ({ q, r })
const card = (effects: Effect[], target: unknown = { kind: "self" }, uid = "x", cost = 0) => ({ uid, tpl: "x", aspect: "neutral", kind: "skill", rarity: "common", icon: 0, cost, target, effects }) as unknown as Card
const hit = { kind: "adjacent", needsEnemy: true }
const filler = (uid: string, cost = 1) => card([{ k: "block", n: 1 }], { kind: "self" }, uid, cost)

function setup(): { run: RunState; cs: CombatState; foe: Unit } {
  const run = newRun(777, newMeta())
  chooseHero(run, run.heroChoices![0])
  run.passives = []
  run.aspects = []
  enterDoor(run, Math.max(0, run.doors.findIndex((d) => d.type === "combat")))
  const cs = run.combat!
  const cells: Record<string, Cell> = {}
  for (let q = 0; q <= 9; q++) for (let r = 0; r <= 4; r++) cells[key({ q, r })] = { q, r, t: "floor", deco: 0 }
  cs.cells = cells
  cs.perks = []
  cs.hero.pos = at(4)
  cs.hero.hp = cs.hero.maxHp = 100
  cs.hero.block = 0
  cs.species = { foe: { id: "foe", name: { fr: "foe", en: "foe" }, behaviors: ["brute"], traits: [], hp: 100, dmg: 7, range: 1, move: 2, tier: "normal", sprite: 1, body: 0 } }
  const foe = { id: "e1", side: "enemy", species: "foe", pos: at(5), hp: 100, maxHp: 100, block: 0, burn: 0, fracture: 0, stun: 0, facing: 3, intents: [{ k: "idle" }] } as Unit
  cs.enemies = [foe]
  cs.hand = []
  cs.draw = ["d1", "d2", "d3", "d4", "d5", "d6"].map((u) => filler(u))
  cs.discard = []
  cs.energy = 3
  return { run, cs, foe }
}

describe("neutral effects", () => {
  it("Conservation carries unspent Energy over once, 3 at most", () => {
    const base = setup()
    endTurn(base.cs, base.run)
    const normal = base.cs.energy
    const { run, cs } = setup()
    playCard(cs, run, card([{ k: "conserve" }]), null)
    cs.energy = 2
    endTurn(cs, run)
    expect(cs.energy).toBe(normal + 2)
    playCard(cs, run, card([{ k: "conserve" }]), null)
    cs.energy = 9
    endTurn(cs, run)
    expect(cs.energy).toBe(normal + 3)
    endTurn(cs, run)
    expect(cs.energy).toBe(normal)
  })

  it("Recycle swaps exactly the chosen cards, never more than X", () => {
    const { run, cs } = setup()
    const c = card([{ k: "recycle", n: 2 }])
    cs.hand = [c, filler("a"), filler("b"), filler("c")]
    expect(recycleMax(cs, c)).toBe(2)
    playCard(cs, run, c, null, false, ["a", "c"])
    expect(cs.hand).toHaveLength(3)
    expect(cs.hand.map((h) => h.uid)).toContain("b")
    expect(cs.discard.map((h) => h.uid)).toEqual(expect.arrayContaining(["a", "c"]))
    const two = setup()
    two.cs.hand = [c, filler("a"), filler("b"), filler("c")]
    playCard(two.cs, two.run, c, null, false, ["a", "b", "c"])
    expect(two.cs.hand).toHaveLength(3)
    expect(two.cs.hand.filter((h) => ["a", "b", "c"].includes(h.uid))).toHaveLength(1)
  })

  it("Recycle still fills the hand when the draw pile is empty", () => {
    const { run, cs } = setup()
    const c = card([{ k: "recycle", n: 2 }])
    cs.draw = []
    cs.hand = [c, filler("a"), filler("b")]
    playCard(cs, run, c, null, false, ["a", "b"])
    expect(cs.hand).toHaveLength(2)
  })

  it("Final salvo doubles only as the last card in hand", () => {
    const { run, cs, foe } = setup()
    const c = card([{ k: "finale", n: 6 }], hit)
    cs.hand = [c, filler("a")]
    playCard(cs, run, c, at(5))
    expect(foe.hp).toBe(94)
    cs.hand = [c]
    expect(liveNote(cs, c)!.en).toContain("doubled!")
    playCard(cs, run, c, at(5))
    expect(foe.hp).toBe(82)
  })

  it("Cover counts neighbouring terrains and summons, each cell once", () => {
    const { run, cs } = setup()
    playCard(cs, run, card([{ k: "cover", n: 5 }]), null)
    expect(cs.hero.block).toBe(5)
    cs.cells[key(at(3))].t = "rock"
    cs.cells[key(at(4, 1))].t = "crystal"
    cs.cells[key(at(4, 3))].t = "trap"
    const ally = (id: string, pos: { q: number; r: number }): Unit => ({ id, side: "ally", auto: "turret", power: 1, pos, hp: 5, maxHp: 5, block: 0, burn: 0, fracture: 0, stun: 0, facing: 2, intents: [] })
    cs.allies = [ally("a1", at(4, 3)), ally("a2", at(5, 1)), ally("far", at(9))]
    cs.hero.block = 0
    playCard(cs, run, card([{ k: "cover", n: 5 }]), null)
    expect(cs.hero.block).toBe(5 + 2 * 4)
  })

  it("Retaliation adds half the HP lost since the last turn, then forgets it", () => {
    const { run, cs, foe } = setup()
    foe.intents = [{ k: "strike", dir: 3, dmg: 9 }]
    endTurn(cs, run)
    const lost = 100 - cs.hero.hp
    expect(lost).toBeGreaterThan(0)
    foe.pos = at(5)
    const before = foe.hp
    playCard(cs, run, card([{ k: "retaliate", n: 4 }], hit), at(5))
    expect(before - foe.hp).toBe(4 + Math.floor(lost / 2))
    foe.stun = 5
    endTurn(cs, run)
    const again = foe.hp
    playCard(cs, run, card([{ k: "retaliate", n: 4 }], hit), foe.pos)
    if (foe.hp !== again) expect(again - foe.hp).toBe(4)
  })

  it("all five are found on neutral cards, named, explained and improved by an upgrade", () => {
    const wanted = ["conserve", "recycle", "finale", "cover", "retaliate"]
    const seen = new Map<string, Card>()
    for (let s = 1; s <= 80; s++) {
      const tpls = composeTemplates(new Rng(s), ["neutral"], () => true)
      for (let i = 0; i < 6; i++) {
        const c = generateCard(new Rng(s * 100 + i), { uid: "c", aspect: "neutral", rarity: "common", tpls })
        const k = c.effects[0].k
        if (wanted.includes(k) && !seen.has(k)) seen.set(k, c)
      }
    }
    expect([...seen.keys()].sort()).toEqual([...wanted].sort())
    for (const [k, c] of seen) {
      for (const l of ["fr", "en"] as const) {
        expect(FX_NAME[k][l]).toBeTruthy()
        expect(KEYWORDS[k][l]).toBeTruthy()
        expect(cardArchetype(c, l)).toBe(FX_NAME[k][l])
        expect(cardText(c, l)).not.toContain("undefined")
      }
      expect(JSON.stringify(upgradeCard(c))).not.toBe(JSON.stringify(c))
    }
  })
})
