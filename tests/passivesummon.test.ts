import { describe, expect, it } from "vitest"
import { generatePassive } from "../src/gen/items"
import { Rng } from "../src/engine/rng"
import { migrateHolder } from "../src/engine/save"

describe("summon passives", () => {
  it("no passive summons an automaton anymore", () => {
    for (let i = 0; i < 400; i++) {
      const r = generatePassive(new Rng(i), { uid: `r${i}`, aspects: ["robotics"], families: [] })
      expect(r.effect.k).not.toBe("summonAuto")
    }
  })

  it("forge passives can trigger on summon without unlock", () => {
    const trig = new Set<string>()
    for (let i = 0; i < 400; i++) trig.add(generatePassive(new Rng(i), { uid: `r${i}`, aspects: ["robotics"], families: [], unlocked: [] }).trigger)
    expect(trig.has("summoned")).toBe(true)
  })

  it("old summoning passives become on-summon passives", () => {
    const h = { aspects: ["robotics"], deck: [], passives: [{ trigger: "combatStart", effect: { k: "summonAuto", auto: "decoy", n: 7 } }] as object[] }
    migrateHolder(h)
    expect(h.passives[0]).toMatchObject({ trigger: "summoned", effect: { k: "block", n: 3 } })
  })
})

describe("gold passives", () => {
  it("never give more than 4 shards per trigger", () => {
    for (let i = 0; i < 2000; i++) {
      const r = generatePassive(new Rng(i), { uid: `r${i}`, aspects: [], families: [] })
      if (r.effect.k === "gold") {
        expect(r.effect.n).toBeLessThanOrEqual(4)
        expect(r.trigger).not.toBe("cardsPlayed")
      }
    }
  })
})
