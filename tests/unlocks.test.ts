import { describe, expect, it } from "vitest"
import { Rng } from "../src/engine/rng"
import { migrateMeta, newMeta, recordRun } from "../src/game/meta"
import { chooseHero, newRun, rewardCards } from "../src/game/run"
import { ADV_BEHAVIORS, ADV_CARDS, applyInsight, nextPack, PACKS, revealCost } from "../src/game/unlocks"

describe("progressive unlocks", () => {
  it("a fresh profile only sees base content", () => {
    for (let s = 1; s <= 60; s++) {
      const run = newRun(s, newMeta())
      chooseHero(run, run.heroChoices![0])
      for (const c of [...run.deck, ...rewardCards(run, new Rng(s), 3, true)]) expect(ADV_CARDS.has(c.tpl)).toBe(false)
      for (const b of run.bestiary) for (const sp of b.species) expect(ADV_BEHAVIORS.includes(sp.behaviors[0])).toBe(false)
      expect(run.aspects.some((a) => ["echo", "eye", "hunger"].includes(a))).toBe(false)
    }
  })

  it("revelations unlock packs in order and runs earn insight", () => {
    const meta = newMeta()
    expect(nextPack(meta.unlocked)!.id).toBe("p-echo")
    const got = applyInsight(meta, revealCost(meta.unlocked))
    expect(got.map((p) => p.id)).toEqual(["p-echo"])
    expect(meta.unlocked).toContain("aspect:echo")
    applyInsight(meta, 10_000)
    expect(nextPack(meta.unlocked)).toBeNull()
    expect(PACKS.every((p) => meta.unlocked.includes(p.id))).toBe(true)
    const run = newRun(5, newMeta())
    chooseHero(run, run.heroChoices![0])
    run.step = 4
    const m2 = newMeta()
    const fresh = recordRun(m2, run, false)
    expect(run.insight!.total).toBe(4)
    expect(fresh).toContain("p-echo")
  })

  it("old profiles get revelations for the runs they already played", () => {
    const m = { ...newMeta(), version: 1, runs: 5 }
    migrateMeta(m)
    expect(m.version).toBe(2)
    expect(m.unlocked).toContain("aspect:echo")
  })
})
