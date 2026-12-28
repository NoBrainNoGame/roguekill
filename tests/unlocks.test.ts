import { describe, expect, it } from "vitest"
import { ALL_ASPECTS } from "../src/game/types"
import { Rng } from "../src/engine/rng"
import { fxIdsOfCard } from "../src/gen/cards"
import { migrateMeta, newMeta, recordRun } from "../src/game/meta"
import { chooseHero, newRun, rewardCards } from "../src/game/run"
import { ADV_BEHAVIORS, ADV_FX, applyInsight, applyKills, applyVictory, aspectKillThreshold, nextReveal, REVEALS, revealCost, revealOf, TROPHIES } from "../src/game/unlocks"

describe("aspects by kills", () => {
  it("aspects unlock on a gently steepening kill curve", () => {
    const steps = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => aspectKillThreshold(i))
    const gaps = steps.map((v, i) => v - (steps[i - 1] ?? 0))
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]).toBeGreaterThanOrEqual(gaps[i - 1])
    expect(gaps[gaps.length - 1] / gaps[1]).toBeLessThan(2.5)
    const meta = { ...newMeta(), seed: undefined }
    meta.kills = steps[1]
    expect(applyKills(meta)).toEqual(["gravitics", "plasma"])
  })

  it("each player unlocks lineages and revelations in their own order", () => {
    const orders = new Set<string>()
    const packs = new Set<string>()
    for (let s = 1; s <= 12; s++) {
      const m = { ...newMeta(), seed: s * 7919, kills: aspectKillThreshold(2) }
      orders.add(applyKills(m).join(","))
      expect(m.unlocked.filter((u) => u.startsWith("aspect:")).length).toBe(3)
      packs.add(nextReveal(m)!.id)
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

  it("revelations unlock one item at a time, announced in advance", () => {
    const meta = { ...newMeta(), seed: undefined }
    const first = nextReveal(meta)!
    expect(first.id).toBe("fx:move")
    expect(meta.nextReveal).toBe("fx:move")
    const got = applyInsight(meta, revealCost(meta.unlocked))
    expect(got).toEqual(["fx:move"])
    expect(meta.unlocked).not.toContain("fx:tutor")
    const announced = meta.nextReveal
    meta.unlocked.push("aspect:plasma", "aspect:gravitics")
    expect(nextReveal(meta)!.id).toBe(announced)
    expect(applyInsight(meta, revealCost(meta.unlocked))).toEqual([announced])
    for (const a of ALL_ASPECTS) meta.unlocked.push(`aspect:${a}`)
    applyInsight(meta, 10_000)
    expect(nextReveal(meta)).toBeNull()
    while (applyVictory(meta));
    expect([...REVEALS, ...TROPHIES].every((r) => meta.unlocked.includes(r.id))).toBe(true)
    const run = newRun(5, newMeta())
    chooseHero(run, run.heroChoices![0])
    run.step = 4
    const m2 = { ...newMeta(), seed: undefined }
    const fresh = recordRun(m2, run, false)
    expect(run.insight!.total).toBe(4)
    expect(fresh).toEqual(["fx:move", "fx:tutor"])
  })

  it("old profiles get revelations for the runs they already played", () => {
    const m = { ...newMeta(), version: 1, runs: 5, seed: undefined }
    migrateMeta(m)
    expect(m.version).toBe(4)
    expect(m.unlocked).toContain("aspect:robotics")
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

describe("lineage count", () => {
  it("heroes start with one lineage, two after the first victory, three after the third", async () => {
    const { maxLineages, chosenLineages } = await import("../src/game/meta")
    const meta = newMeta()
    for (const a of ALL_ASPECTS) meta.unlocked.push(`aspect:${a}`)
    const count = (s: number) => newRun(s, meta).heroChoices![0].aspects.length
    expect(maxLineages(meta)).toBe(1)
    for (let s = 1; s <= 20; s++) expect(count(s)).toBe(1)
    const run = newRun(3, meta)
    chooseHero(run, run.heroChoices![0])
    expect(recordRun(meta, run, true)).toContain("lineages:2")
    for (let s = 1; s <= 20; s++) expect(count(s)).toBe(2)
    recordRun(meta, run, true)
    expect(maxLineages(meta)).toBe(2)
    expect(recordRun(meta, run, true)).toContain("lineages:3")
    for (let s = 1; s <= 20; s++) expect(count(s)).toBe(3)
    meta.lineages = 1
    expect(chosenLineages(meta)).toBe(1)
    for (let s = 1; s <= 20; s++) expect(count(s)).toBe(1)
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
    const legacy = { name: e.name, aspects: e.aspects, passive: e.passives[0] }
    const next = newRun(99, meta, legacy)
    const h = next.heroChoices![0]
    expect(h.aspects).toEqual(e.aspects)
    expect(h.passive.name).toEqual(e.passives[0].name)
  })
})

describe("aspect-gated revelations", () => {
  it("gates each effect only by its own lineage, in a shuffled order", () => {
    const meta = { ...newMeta(), unlocked: ["aspect:robotics"] }
    applyInsight(meta, 100_000)
    for (const id of ["fx:summon:seismic", "fx:warp", "fx:forgetick", "fx:summon:mender"]) expect(meta.unlocked).toContain(id)
    expect(meta.unlocked).not.toContain("fx:echo")
    for (const r of [...REVEALS, ...TROPHIES]) expect(r.aspect === undefined || typeof r.aspect === "string").toBe(true)
  })

  it("never reveals an effect of a locked aspect", () => {
    const meta = newMeta()
    const items = applyInsight(meta, 10_000)
    expect(items.length).toBeGreaterThan(0)
    for (const id of items) {
      const a = revealOf(id)!.aspect
      if (a) expect(["gravitics", "plasma", "refraction"]).toContain(a)
    }
    expect(meta.unlocked).not.toContain("fx:echo")
    meta.unlocked.push("aspect:chrono")
    applyInsight(meta, 10_000)
    expect(meta.unlocked).toContain("fx:echo")
  })
})

describe("per-run card assembly", () => {
  it("each run composes its own templates from unlocked effects only", () => {
    const meta = newMeta()
    meta.unlocked.push("aspect:gravitics", "aspect:plasma", "aspect:refraction")
    const a = newRun(1, meta)
    const b = newRun(2, meta)
    const sig = (r: typeof a) => JSON.stringify(r.cardTpls!.map((d) => [d.aspect, d.target.kind, d.fx]))
    expect(sig(a)).not.toBe(sig(b))
    for (const d of a.cardTpls!) {
      expect(["neutral", "gravitics", "plasma", "refraction"]).toContain(d.aspect)
      for (const x of d.fx) {
        const k = "fixed" in x ? x.fixed.k : x.s
        expect(["combust", "overheat", "plasma", "shatter", "voidify"]).not.toContain(k)
      }
    }
    chooseHero(a, a.heroChoices![0])
    for (const c of rewardCards(a, new Rng(9), 3)) if (c.tpl.startsWith("multi:")) for (const x of c.aspects!) expect(["gravitics", "plasma", "refraction"]).toContain(x)
    else expect(a.cardTpls!.map((d) => d.id).concat(["strike", "guard", "step"])).toContain(c.tpl)
  })
})

describe("assembled cards", () => {
  it("never repeat the same effect twice on a card", async () => {
    const { composeTemplates } = await import("../src/gen/cards")
    for (let s = 1; s <= 50; s++) {
      const tpls = composeTemplates(new Rng(s), ["neutral", "gravitics", "plasma", "refraction", "fission", "chrono", "psionics", "predation", "robotics"], () => true)
      for (const d of tpls) {
        const keys = d.fx.map((x) => ("fixed" in x ? x.fixed.k : x.s))
        expect(new Set(keys).size).toBe(keys.length)
      }
    }
  })

  it("only put Chain on damage or Block cards, and make it rare when it has both", async () => {
    const { composeTemplates, composeMulti } = await import("../src/gen/cards")
    let seen = 0
    for (let s = 1; s <= 80; s++) {
      const tpls = composeTemplates(new Rng(s), ["neutral", "chrono", "gravitics", "refraction"], () => true)
      for (let i = 0; i < 6; i++) {
        const m = composeMulti(new Rng(s * 7 + i), ["chrono", "gravitics"], () => true, `m${i}`)
        if (m) tpls.push(m)
      }
      for (const d of tpls) {
        const keys = d.fx.map((x) => ("fixed" in x ? x.fixed.k : x.s))
        if (!keys.includes("chain")) continue
        seen++
        const dmg = keys.includes("dmg") || keys.includes("execute")
        const block = keys.includes("block")
        expect(dmg || block).toBe(true)
        if (dmg && block) expect(d.minRarity === "rare" || d.minRarity === "epic").toBe(true)
      }
    }
    expect(seen).toBeGreaterThan(0)
  })
})

describe("genesis", () => {
  it("breeds a hero from two parents gene by gene, honoring the lineage count", async () => {
    const { breedHero, pantheonParent, DEFAULT_GENES } = await import("../src/game/genesis")
    const meta = newMeta()
    for (const a of ALL_ASPECTS) meta.unlocked.push(`aspect:${a}`)
    meta.wins = 3
    const runA = newRun(31, meta)
    const runB = newRun(32, meta)
    chooseHero(runA, runA.heroChoices![0])
    chooseHero(runB, runB.heroChoices![0])
    recordRun(meta, runA, true)
    recordRun(meta, runB, true)
    const [eb, ea] = meta.pantheon!
    const a = pantheonParent(ea)
    const b = pantheonParent(eb)
    let k = 0
    const opts = (count: number) => ({ count, pool: [...ALL_ASPECTS], families: [], uid: () => `g${k++}` })
    const fused = breedHero(new Rng(1), a, b, DEFAULT_GENES, opts(3))
    expect(fused.aspects.length).toBe(3)
    expect(fused.maxHp).toBe(Math.max(a.maxHp, b.maxHp))
    expect(fused.passive.name).toEqual(a.passive!.name)
    const fromB = breedHero(new Rng(2), a, b, { lineages: "b", passive: "b", deck: "b", consumable: "b" }, opts(b.aspects.length))
    expect(fromB.aspects).toEqual(b.aspects)
    expect(fromB.passive.name).toEqual(b.passive!.name)
    const { defaultGenes } = await import("../src/game/genesis")
    expect(defaultGenes(a, b).consumable).toBe("rand")
    const one = breedHero(new Rng(3), a, b, { ...DEFAULT_GENES, lineages: "rand" }, opts(1))
    expect(one.aspects.length).toBe(1)
    expect(new Set(fused.deck.map((c) => c.uid)).size).toBe(fused.deck.length)
  })
})

describe("enablers", () => {
  it("every per-run template that needs a state has a template of its lineage that provides it", async () => {
    const { composeTemplates, tplNeeds, tplProvides } = await import("../src/gen/cards")
    for (const a of ALL_ASPECTS) {
      for (let s = 1; s <= 40; s++) {
        const tpls = composeTemplates(new Rng(s * 131 + a.length), ["neutral", a], () => true)
        const have = new Set(tpls.flatMap(tplProvides))
        for (const d of tpls) for (const n of tplNeeds(d)) expect(have.has(n), `${a} seed ${s} needs ${n}`).toBe(true)
      }
    }
  })
})

describe("revelation descriptions", () => {
  it("every fx revelation and non-obvious passive trigger has a bilingual description", async () => {
    const { KEYWORDS, triggerHelp } = await import("../src/game/text")
    const { AUTO } = await import("../src/game/automata")
    for (const r of [...REVEALS, ...TROPHIES]) {
      if (r.id.startsWith("fx:")) {
        const id = r.id.slice(3)
        if (id.startsWith("summon:")) {
          const auto = AUTO[id.slice(7) as keyof typeof AUTO]
          expect(auto?.desc.fr, r.id).toBeTruthy()
          expect(auto?.desc.en, r.id).toBeTruthy()
        } else {
          expect(KEYWORDS[id]?.fr, r.id).toBeTruthy()
          expect(KEYWORDS[id]?.en, r.id).toBeTruthy()
        }
      }
    }
    for (const trig of ["contagion", "disintegrate", "temporalPlayed", "hijacked", "illusion", "crystalBreak", "riftUsed", "terrainMade", "reshuffle"]) {
      expect(triggerHelp(trig, "fr"), trig).toBeTruthy()
      expect(triggerHelp(trig, "en"), trig).toBeTruthy()
    }
  })
})
