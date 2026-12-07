import { describe, expect, it } from "vitest"
import { generateRelic } from "../src/gen/items"
import { Rng } from "../src/engine/rng"
import { migrateHolder } from "../src/engine/save"

describe("summon relics", () => {
  it("no relic summons an automaton anymore", () => {
    for (let i = 0; i < 400; i++) {
      const r = generateRelic(new Rng(i), { uid: `r${i}`, aspects: ["forge"], families: [] })
      expect(r.effect.k).not.toBe("summonAuto")
    }
  })

  it("forge relics can trigger on summon without unlock", () => {
    const trig = new Set<string>()
    for (let i = 0; i < 400; i++) trig.add(generateRelic(new Rng(i), { uid: `r${i}`, aspects: ["forge"], families: [], unlocked: [] }).trigger)
    expect(trig.has("summoned")).toBe(true)
  })

  it("old summoning relics become on-summon relics", () => {
    const h = { aspects: ["forge"], deck: [], relics: [{ trigger: "combatStart", effect: { k: "summonAuto", auto: "decoy", n: 7 } }] as object[] }
    migrateHolder(h)
    expect(h.relics[0]).toMatchObject({ trigger: "summoned", effect: { k: "block", n: 3 } })
  })
})

describe("gold relics", () => {
  it("never give more than 4 shards per trigger", () => {
    for (let i = 0; i < 2000; i++) {
      const r = generateRelic(new Rng(i), { uid: `r${i}`, aspects: [], families: [] })
      if (r.effect.k === "gold") {
        expect(r.effect.n).toBeLessThanOrEqual(4)
        expect(r.trigger).not.toBe("cardsPlayed")
      }
    }
  })
})
