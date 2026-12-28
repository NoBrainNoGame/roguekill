import { describe, expect, it } from "vitest"
import { fromKey, key, neighbors } from "../src/engine/hex"
import { Rng } from "../src/engine/rng"
import { devourPlan } from "../src/game/ai"
import { endTurn, freeMove, freeMoveTargets, playCard, swapCuts, validTargets } from "../src/game/combat"
import { newMeta } from "../src/game/meta"
import { chooseHero, enterDoor, newRun } from "../src/game/run"
import type { Card, Cell, CombatState, Effect, RunState, Species, Unit } from "../src/game/types"
import { barsWay, generateArena, splitsBoard } from "../src/gen/terrain"

const at = (q: number, r = 2) => ({ q, r })
const regions = (cs: Pick<CombatState, "cells">): number => {
  const open = new Set(Object.keys(cs.cells).filter((k) => !barsWay(cs.cells[k].t)))
  let n = 0
  while (open.size) {
    n++
    const queue = [[...open][0]]
    open.delete(queue[0])
    while (queue.length) for (const h of neighbors(fromKey(queue.pop()!))) if (open.delete(key(h))) queue.push(key(h))
  }
  return n
}
const card = (effects: Effect[], target: unknown = { kind: "cell", range: 5, needsEmpty: true }) => ({ uid: "x", tpl: "x", aspect: "neutral", kind: "skill", rarity: "common", icon: 0, cost: 0, target, effects }) as unknown as Card

/** Two rooms joined by the single cell (3, 2). */
function setup(mech?: Species["mech"]): { run: RunState; cs: CombatState } {
  const run = newRun(777, newMeta())
  chooseHero(run, run.heroChoices![0])
  run.passives = []
  run.aspects = []
  enterDoor(run, Math.max(0, run.doors.findIndex((d) => d.type === "combat")))
  const cs = run.combat!
  const cells: Record<string, Cell> = {}
  for (let q = 0; q <= 6; q++) for (let r = 0; r <= 4; r++) if (q !== 3 || r === 2) cells[key({ q, r })] = { q, r, t: "floor", deco: 0 }
  cs.cells = cells
  cs.perks = []
  cs.hero.pos = at(1)
  cs.hero.hp = cs.hero.maxHp = 400
  cs.species = { foe: { id: "foe", name: { fr: "foe", en: "foe" }, behaviors: ["brute"], traits: [], hp: 400, dmg: 1, range: 1, move: 1, tier: mech ? "boss" : "normal", sprite: 1, body: 0, mech } }
  cs.enemies = [{ id: "e1", side: "enemy", species: "foe", pos: at(6), hp: 400, maxHp: 400, block: 0, burn: 0, fracture: 0, stun: 0, facing: 3, intents: [{ k: "idle" }] } as Unit]
  cs.energy = 9
  return { run, cs }
}

describe("terrain never cuts the board in two", () => {
  const blockers: Effect[] = [{ k: "planet", n: 1 }, { k: "blackhole" }, { k: "voidify" }, { k: "kindle", n: 1 }, { k: "pulsar" }, { k: "crystal" }, { k: "portal" }]

  it("no blocking card can target the only way through", () => {
    for (const fx of blockers) {
      const { run, cs } = setup()
      const c = card([fx])
      const ok = validTargets(cs, c)
      expect(ok.some((h) => key(h) === key(at(3)))).toBe(false)
      expect(ok.length).toBeGreaterThan(5)
      expect(playCard(cs, run, c, at(3))).toEqual([])
      expect(cs.cells[key(at(3))].t).toBe("floor")
    }
  })

  it("terrain that can be crossed is still allowed there", () => {
    const { cs } = setup()
    expect(validTargets(cs, card([{ k: "trap" }])).some((h) => key(h) === key(at(3)))).toBe(true)
    expect(validTargets(cs, card([{ k: "bomb" }])).some((h) => key(h) === key(at(3)))).toBe(true)
  })

  it("the hero cannot wall itself in, whatever the order of the cards", () => {
    for (const fx of blockers) {
      const { run, cs } = setup()
      const rng = new Rng(5)
      for (let i = 0; i < 40; i++) {
        const c = card([fx])
        const ok = validTargets(cs, c)
        if (!ok.length) break
        playCard(cs, run, c, rng.pick(ok))
        if (cs.phase !== "player") break
        expect(regions(cs)).toBe(1)
      }
    }
  })

  it("an area card skips the cells that would isolate", () => {
    const { run, cs } = setup()
    cs.hero.pos = at(2)
    playCard(cs, run, card([{ k: "crystal" }], { kind: "nova" }), null)
    expect(Object.values(cs.cells).some((c) => c.t === "crystal")).toBe(true)
    expect(neighbors(cs.hero.pos).some((h) => cs.cells[key(h)]?.t === "floor")).toBe(true)
    expect(regions(cs)).toBe(1)
  })

  it("the Devourer shrinks the board without ever cutting it", () => {
    const { run, cs } = setup("devourer")
    for (let i = 0; i < 12 && cs.phase === "player"; i++) {
      cs.enemies[0].intents = [{ k: "devour", cells: devourPlan(cs, cs.enemies[0].pos) }]
      cs.hero.hp = 400
      cs.hand = []
      endTurn(cs, run)
      expect(regions(cs)).toBe(1)
    }
    expect(Object.values(cs.cells).filter((c) => c.t === "void").length).toBeGreaterThan(12)
  })

  it("a stale Devourer mark is spared once it has become the only way", () => {
    const { run, cs } = setup("devourer")
    cs.enemies[0].intents = [{ k: "devour", cells: [at(3)] }]
    endTurn(cs, run)
    expect(cs.cells[key(at(3))].t).toBe("floor")
  })

  it("agrees with a full count of the regions on random boards", () => {
    for (let s = 1; s <= 40; s++) {
      const { cells } = generateArena(new Rng(s), 2)
      for (const c of Object.values(cells)) {
        if (barsWay(c.t)) continue
        const before = regions({ cells })
        const t = c.t
        const cut = splitsBoard(cells, c)
        c.t = "rock"
        expect(regions({ cells }) > before).toBe(cut)
        c.t = t
      }
    }
  })

  const summon: Effect[] = [{ k: "summon", auto: "turret", n: 3 }, { k: "summon", auto: "decoy", n: 8 }, { k: "prism" }]
  const ally = (id: string, pos: { q: number; r: number }, auto: Unit["auto"] = "turret"): Unit => ({ id, side: "ally", auto, power: 3, pos, hp: 50, maxHp: 50, block: 0, burn: 0, fracture: 0, stun: 0, facing: 2, intents: [] })
  /** Regions left when the summons are taken as walls. */
  const walled = (cs: CombatState) => regions({ cells: Object.fromEntries(Object.entries(cs.cells).filter(([k]) => !(cs.allies ?? []).some((a) => a.hp > 0 && key(a.pos) === k))) })

  it("summons cannot plug the only way through", () => {
    for (const fx of summon) {
      const { run, cs } = setup()
      const ok = validTargets(cs, card([fx]))
      expect(ok.length).toBeGreaterThan(5)
      expect(ok.some((h) => key(h) === key(at(3)))).toBe(false)
      expect(playCard(cs, run, card([fx]), at(3))).toEqual([])
    }
  })

  it("summons and terrain together never cut the board", () => {
    for (let seed = 1; seed <= 6; seed++) {
      const { run, cs } = setup()
      const rng = new Rng(seed)
      for (let i = 0; i < 30 && cs.phase === "player"; i++) {
        const c = card([rng.pick([...summon, ...blockers])])
        const ok = validTargets(cs, c)
        if (ok.length) playCard(cs, run, c, rng.pick(ok))
        expect(regions(cs)).toBe(1)
        expect(walled(cs)).toBe(1)
      }
    }
  })

  it("a summon cannot be warped or swapped into the way", () => {
    const { run, cs } = setup()
    cs.allies = [ally("a1", at(2))]
    expect(validTargets(cs, card([{ k: "warp" }])).some((h) => key(h) === key(at(3)))).toBe(false)
    cs.hero.pos = at(3)
    cs.freeMoves = 1
    expect(swapCuts(cs, at(2))).toBe(true)
    expect(freeMoveTargets(cs).some((h) => key(h) === key(at(2)))).toBe(false)
    expect(freeMove(cs, run, at(2))).toEqual([])
    cs.hero.pos = at(1)
    expect(freeMoveTargets(cs).some((h) => key(h) === key(at(2)))).toBe(true)
  })

  it("walking summons do not stop in the way", () => {
    for (const auto of ["golem", "salamander", "relay", "shade"] as const) {
      const { run, cs } = setup()
      cs.allies = [ally("a1", at(2), auto)]
      cs.enemies[0].pos = at(4)
      cs.hero.pos = at(0)
      playCard(cs, run, card([{ k: "activate" }], { kind: "self" }), null)
      expect(cs.allies!.some((a) => key(a.pos) === key(at(3)))).toBe(false)
    }
  })
})
