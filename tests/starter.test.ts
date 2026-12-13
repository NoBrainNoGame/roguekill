import { describe, expect, it } from "vitest"
import { Rng } from "../src/engine/rng"
import { heroBasics } from "../src/gen/heroes"

describe("starter deck", () => {
  it("always has 3 damage dealers and 2 block givers, all common at cost 1", () => {
    const kinds = new Set<string>()
    let n = 0
    for (let s = 1; s <= 60; s++) {
      const d = heroBasics(new Rng(s), () => String(n++), [])
      for (const c of d.slice(0, 5)) {
        expect(c.rarity).toBe("common")
        expect(c.cost).toBe(1)
        expect(c.exhaust).toBeFalsy()
      }
      for (const c of d.slice(0, 3)) expect(c.effects.some((e) => e.k === "dmg" && e.n >= 4)).toBe(true)
      for (const c of d.slice(3, 5)) expect(c.effects.some((e) => e.k === "block" && e.n >= 4)).toBe(true)
      for (const c of d.slice(0, 5)) kinds.add(c.target.kind + c.effects.map((e) => e.k).join())
    }
    expect(kinds.size).toBeGreaterThan(4)
  })
})
