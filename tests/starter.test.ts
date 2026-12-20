import { describe, expect, it } from "vitest"
import { Rng } from "../src/engine/rng"
import { starterDeck } from "../src/gen/heroes"
import { composeTemplates } from "../src/gen/cards"
import { cardNeeds } from "../src/game/synergy"

const beam = (k: string) => k === "photon" || k === "dazzle"

describe("photonics starter deck", () => {
  it("always holds a Beam card, alone or paired", () => {
    let u = 0
    for (let s = 1; s <= 120; s++) {
      for (const as of [["photonics"], ["photonics", "plasma"], ["cryogenics", "photonics"]] as const) {
        const d = starterDeck(new Rng(s * 97 + 3), [...as], () => "u" + u++)
        expect(d.some((c) => c.effects.some((e) => beam(e.k)))).toBe(true)
      }
    }
  })

  it("run templates always offer a Beam when they offer cards that need one", () => {
    for (let s = 1; s <= 120; s++) {
      const t = composeTemplates(new Rng(s * 13 + 5), ["neutral", "photonics"], () => true).filter((d) => d.aspect === "photonics")
      const needs = t.some((d) => cardNeeds({ aspect: d.aspect, cost: d.costs[0], target: { kind: d.target.kind }, exhaust: false, effects: d.fx.map((x) => ("fixed" in x ? x.fixed : { k: x.s })) } as never).includes("beam"))
      if (needs) expect(t.some((d) => d.fx.some((x) => beam("fixed" in x ? x.fixed.k : x.s)))).toBe(true)
    }
  })
})
