import { describe, expect, it } from "vitest"
import { Rng } from "../src/engine/rng"
import { ALL_ASPECTS } from "../src/game/types"
import { isAttackCard, isDefenseCard, starterDeck } from "../src/gen/heroes"

describe("starter deck", () => {
  it("has a basic strike and guard, 4 commons, 3 rares, 1 epic, at least 3 attacks and 3 defenses, and draws from its lineages", () => {
    let n = 0
    for (let s = 1; s <= 80; s++) {
      const rng = new Rng(s)
      const aspects = rng.sample(ALL_ASPECTS, 2)
      const d = starterDeck(rng, aspects, () => String(n++), { unlocked: [] })
      expect(d.length).toBe(8)
      expect(d.some((c) => c.tpl === "strike" && c.rarity === "common")).toBe(true)
      expect(d.some((c) => c.tpl === "guard" && c.rarity === "common")).toBe(true)
      const count = (r: string) => d.filter((c) => c.rarity === r).length
      expect([count("common"), count("rare"), count("epic")]).toEqual([4, 3, 1])
      expect(d.filter(isAttackCard).length).toBeGreaterThanOrEqual(3)
      expect(d.filter(isDefenseCard).length).toBeGreaterThanOrEqual(3)
      expect(d.every((c) => c.cost <= 2)).toBe(true)
      expect(new Set(d.map((c) => c.uid)).size).toBe(8)
    }
  })
})
