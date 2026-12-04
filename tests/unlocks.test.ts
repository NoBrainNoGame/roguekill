import { describe, expect, it } from "vitest"
import { ALL_ASPECTS } from "../src/game/types"
import { Rng } from "../src/engine/rng"
import { fxIdsOfCard } from "../src/gen/cards"
import { migrateMeta, newMeta, recordRun } from "../src/game/meta"
import { chooseHero, newRun, rewardCards } from "../src/game/run"
import { ADV_BEHAVIORS, ADV_FX, applyInsight, applyKills, aspectKillThreshold, nextPack, PACKS, revealCost } from "../src/game/unlocks"

describe("aspects by kills", () => {
  it("aspects unlock on a gently steepening kill curve", () => {
    const steps = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => aspectKillThreshold(i))
    const gaps = steps.map((v, i) => v - (steps[i - 1] ?? 0))
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]).toBeGreaterThanOrEqual(gaps[i - 1])
    expect(gaps[gaps.length - 1] / gaps[1]).toBeLessThan(2.5)
    const meta = { ...newMeta(), seed: undefined }
    meta.kills = steps[1]
    expect(applyKills(meta)).toEqual(["void", "ember"])
  })

  it("each player unlocks lineages and revelations in their own order", () => {
    const orders = new Set<string>()
    const packs = new Set<string>()
    for (let s = 1; s <= 12; s++) {
      const m = { ...newMeta(), seed: s * 7919, kills: aspectKillThreshold(2) }
      orders.add(applyKills(m).join(","))
      expect(m.unlocked.filter((u) => u.startsWith("aspect:")).length).toBe(3)
      packs.add(nextPack(m)!.id)
    }
    expect(orders.size).toBeGreaterThan(6)
    expect(packs.size).toBeGreaterThan(1)
  })
})

describe("progressive unlocks", () => {
  it("a fresh profile only sees base content", () => {
    for (let s = 1; s <= 60; s++) {
      const run = newRun(s, newMeta())
      chooseHero(run, run.heroChoices![0])
      for (const c of [...run.deck, ...rewardCards(run, new Rng(s), 3, true)]) for (const f of fxIdsOfCard(c)) expect(ADV_FX.has(f)).toBe(false)
      for (const b of run.bestiary) for (const sp of b.species) expect(ADV_BEHAVIORS.includes(sp.behaviors[0])).toBe(false)
      expect(run.aspects).toEqual([])
      expect(run.deck.length).toBeGreaterThanOrEqual(8)
    }
  })

  it("revelations unlock packs in order and runs earn insight", () => {
    const meta = { ...newMeta(), seed: undefined }
    expect(nextPack(meta)!.id).toBe("p-tools")
    const got = applyInsight(meta, revealCost(meta.unlocked))
    expect(got.map((p) => p.id)).toEqual(["p-tools"])
    expect(meta.unlocked).toContain("fx:move")
    for (const a of ALL_ASPECTS) meta.unlocked.push(`aspect:${a}`)
    applyInsight(meta, 10_000)
    expect(nextPack(meta)).toBeNull()
    expect(PACKS.every((p) => meta.unlocked.includes(p.id))).toBe(true)
    const run = newRun(5, newMeta())
    chooseHero(run, run.heroChoices![0])
    run.step = 4
    const m2 = { ...newMeta(), seed: undefined }
    const fresh = recordRun(m2, run, false)
    expect(run.insight!.total).toBe(4)
    expect(fresh).toContain("p-tools")
  })

  it("old profiles get revelations for the runs they already played", () => {
    const m = { ...newMeta(), version: 1, runs: 5, seed: undefined }
    migrateMeta(m)
    expect(m.version).toBe(4)
    expect(m.unlocked).toContain("aspect:forge")
    expect(m.unlocked).toContain("fx:combust")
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
    expect(meta.unlocked).not.toContain("fx:echo")
    meta.unlocked.push("aspect:echo")
    applyInsight(meta, 10_000)
    expect(meta.unlocked).toContain("fx:echo")
  })
})

describe("per-run card assembly", () => {
  it("each run composes its own templates from unlocked effects only", () => {
    const meta = newMeta()
    meta.unlocked.push("aspect:void", "aspect:ember", "aspect:crystal")
    const a = newRun(1, meta)
    const b = newRun(2, meta)
    const sig = (r: typeof a) => JSON.stringify(r.cardTpls!.map((d) => [d.aspect, d.target.kind, d.fx]))
    expect(sig(a)).not.toBe(sig(b))
    for (const d of a.cardTpls!) {
      expect(["neutral", "void", "ember", "crystal"]).toContain(d.aspect)
      for (const x of d.fx) {
        const k = "fixed" in x ? x.fixed.k : x.s
        expect(["combust", "stoke", "ember", "shatter", "voidify"]).not.toContain(k)
      }
    }
    chooseHero(a, a.heroChoices![0])
    for (const c of rewardCards(a, new Rng(9), 3)) expect(a.cardTpls!.map((d) => d.id).concat(["strike", "guard", "step"])).toContain(c.tpl)
  })
})

describe("assembled cards", () => {
  it("never repeat the same effect twice on a card", async () => {
    const { composeTemplates } = await import("../src/gen/cards")
    for (let s = 1; s <= 50; s++) {
      const tpls = composeTemplates(new Rng(s), ["neutral", "void", "ember", "crystal", "entropy", "echo", "eye", "hunger", "forge"], () => true)
      for (const d of tpls) {
        const keys = d.fx.map((x) => ("fixed" in x ? x.fixed.k : x.s))
        expect(new Set(keys).size).toBe(keys.length)
      }
    }
  })
})
