import { describe, expect, it } from "vitest"
import { rollRarity } from "../src/gen/cards"
import { Rng } from "../src/engine/rng"

describe("rollRarity", () => {
  it("can roll legendary and cosmic in every act, but very rarely", () => {
    for (const act of [1, 2, 3]) {
      const rng = new Rng(act * 991)
      const n: Record<string, number> = {}
      const N = 100000
      for (let i = 0; i < N; i++) {
        const r = rollRarity(rng, act)
        n[r] = (n[r] ?? 0) + 1
      }
      expect(n.legendary).toBeGreaterThan(0)
      expect(n.cosmic).toBeGreaterThan(0)
      expect(n.legendary / N).toBeLessThan(0.02)
      expect(n.cosmic / N).toBeLessThan(0.005)
      expect(n.cosmic).toBeLessThan(n.legendary)
    }
  })
})

import { chooseHero, ensureChestRarity, newRun, rollHero } from "../src/game/run"
import { newMeta } from "../src/game/meta"
import type { RewardState } from "../src/game/types"
import { RARITY_ORDER } from "../src/gen/cards"

describe("chest rarity", () => {
  it("guarantees an item of the chest's rarity", () => {
    for (let tier = 1 as 1 | 2 | 3 | 4; tier <= 4; tier++) {
      for (let seed = 1; seed <= 5; seed++) {
        const run = newRun(seed, newMeta())
        chooseHero(run, rollHero(run))
        const reward: RewardState = { cards: [], passives: [], gold: 0, chest: true, chestTier: tier }
        ensureChestRarity(run, reward, new Rng(seed))
        expect([...reward.cards, ...reward.passives].some((x) => x.rarity === RARITY_ORDER[tier])).toBe(true)
      }
    }
  })
})
