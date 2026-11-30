import { describe, expect, it } from "vitest"
import { Rng } from "../src/engine/rng"
import { migrateMeta, newMeta, recordRun } from "../src/game/meta"
import { chooseHero, newRun, rewardCards } from "../src/game/run"
import { ADV_BEHAVIORS, ADV_CARDS, applyInsight, applyKills, aspectKillThreshold, nextPack, PACKS, revealCost } from "../src/game/unlocks"

describe("aspects by kills", () => {
  it("aspects unlock on a gently steepening kill curve", () => {
    const steps = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => aspectKillThreshold(i))
    const gaps = steps.map((v, i) => v - (steps[i - 1] ?? 0))
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]).toBeGreaterThanOrEqual(gaps[i - 1])
    expect(gaps[gaps.length - 1] / gaps[1]).toBeLessThan(2.5)
    const meta = newMeta()
    meta.kills = steps[1]
    expect(applyKills(meta)).toEqual(["void", "ember"])
  })
})

describe("progressive unlocks", () => {
  it("a fresh profile only sees base content", () => {
    for (let s = 1; s <= 60; s++) {
      const run = newRun(s, newMeta())
      chooseHero(run, run.heroChoices![0])
      for (const c of [...run.deck, ...rewardCards(run, new Rng(s), 3, true)]) expect(ADV_CARDS.has(c.tpl)).toBe(false)
      for (const b of run.bestiary) for (const sp of b.species) expect(ADV_BEHAVIORS.includes(sp.behaviors[0])).toBe(false)
      expect(run.aspects).toEqual([])
      expect(run.deck.length).toBeGreaterThanOrEqual(8)
    }
  })

  it("revelations unlock packs in order and runs earn insight", () => {
    const meta = newMeta()
    expect(nextPack(meta.unlocked)!.id).toBe("p-tools")
    const got = applyInsight(meta, revealCost(meta.unlocked))
    expect(got.map((p) => p.id)).toEqual(["p-tools"])
    expect(meta.unlocked).toContain("card:sprint")
    for (const a of ["void", "ember", "crystal", "rift", "entropy", "forge", "echo", "eye", "hunger"]) meta.unlocked.push(`aspect:${a}`)
    applyInsight(meta, 10_000)
    expect(nextPack(meta.unlocked)).toBeNull()
    expect(PACKS.every((p) => meta.unlocked.includes(p.id))).toBe(true)
    const run = newRun(5, newMeta())
    chooseHero(run, run.heroChoices![0])
    run.step = 4
    const m2 = newMeta()
    const fresh = recordRun(m2, run, false)
    expect(run.insight!.total).toBe(4)
    expect(fresh).toContain("p-tools")
  })

  it("old profiles get revelations for the runs they already played", () => {
    const m = { ...newMeta(), version: 1, runs: 5 }
    migrateMeta(m)
    expect(m.version).toBe(4)
    expect(m.unlocked).toContain("aspect:rift")
    expect(m.unlocked).toContain("card:combust")
  })
})

describe("depths", () => {
  it("a victory opens the next depth, and depth 5 brings the Heart of the Void", async () => {
    const { buildEncounter } = await import("../src/game/combat")
    const meta = newMeta()
    const run = newRun(11, meta)
    chooseHero(run, run.heroChoices![0])
    recordRun(meta, run, true)
    expect(meta.maxDepth).toBe(1)
    const deep = newRun(12, meta)
    deep.depth = 5
    chooseHero(deep, deep.heroChoices![0])
    deep.act = 3
    const boss = buildEncounter(deep, "boss", new Rng(3))[0]
    expect(boss.name.fr).toBe("Le Cœur du Vide")
    expect(boss.behaviors.length).toBe(3)
  })
})

describe("pantheon", () => {
  it("winners are engraved and their legacy seeds a new hero", () => {
    const meta = newMeta()
    const run = newRun(21, meta)
    chooseHero(run, run.heroChoices![0])
    recordRun(meta, run, true)
    const e = meta.pantheon![0]
    expect(e.deck.length).toBe(run.deck.length)
    const legacy = { name: e.name, aspects: e.aspects, passive: e.relics[0] }
    const next = newRun(99, meta, false, legacy)
    const h = next.heroChoices![0]
    expect(h.aspects).toEqual(e.aspects)
    expect(h.passive.name).toEqual(e.relics[0].name)
  })
})

describe("aspect-gated revelations", () => {
  it("never reveals an effect of a locked aspect", () => {
    const meta = newMeta()
    const packs = applyInsight(meta, 10_000)
    expect(packs.length).toBeGreaterThan(0)
    for (const p of packs) for (const a of p.aspects ?? []) expect(["void", "ember", "crystal"]).toContain(a)
    expect(meta.unlocked).not.toContain("card:gate")
    meta.unlocked.push("aspect:rift")
    applyInsight(meta, 10_000)
    expect(meta.unlocked).toContain("card:gate")
  })
})
