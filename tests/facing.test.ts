import { describe, expect, it } from "vitest"
import { dirTo, key } from "../src/engine/hex"
import { endTurn } from "../src/game/combat"
import { newMeta } from "../src/game/meta"
import { chooseHero, enterDoor, newRun } from "../src/game/run"
import type { Cell, Species, Unit } from "../src/game/types"

describe("enemy facing", () => {
  it("enemies turn toward their directed intent right after moving", () => {
    const run = newRun(55, newMeta())
    chooseHero(run, run.heroChoices![0])
    run.passives = []
    enterDoor(run, Math.max(0, run.doors.findIndex((d) => d.type === "combat")))
    const cs = run.combat!
    const cells: Record<string, Cell> = {}
    for (let q = -2; q <= 8; q++) for (let r = 0; r <= 4; r++) cells[key({ q, r })] = { q, r, t: "floor", deco: 0 }
    cs.cells = cells
    Object.assign(cs.hero, { pos: { q: 0, r: 2 }, hp: 400, maxHp: 400, block: 0 })
    const sp: Species = { id: "b", name: { fr: "b", en: "b" }, behaviors: ["brute"], traits: [], hp: 30, dmg: 1, range: 1, move: 3, tier: "normal", sprite: 1, body: 0 }
    cs.species = { b: sp }
    const u: Unit = { id: "e", side: "enemy", species: "b", pos: { q: 4, r: 2 }, hp: 30, maxHp: 30, block: 0, burn: 0, fracture: 0, stun: 0, facing: 0, intents: [{ k: "idle" }] }
    cs.enemies = [u]
    cs.allies = []
    cs.hand = []
    const ev = endTurn(cs, run)
    const directed = u.intents.find((it) => "dir" in it) as { dir: number } | undefined
    expect(directed).toBeDefined()
    expect(u.facing).toBe(directed!.dir)
    expect(u.facing).toBe(dirTo(u.pos, cs.hero.pos))
    const mi = ev.findIndex((e) => e.t === "move" && e.id === "e")
    const fi = ev.findIndex((e) => e.t === "face" && e.id === "e")
    expect(mi).toBeGreaterThanOrEqual(0)
    expect(fi).toBeGreaterThan(mi)
  })
})
