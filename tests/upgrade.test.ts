import { describe, expect, it } from "vitest"
import { upgradeCard } from "../src/gen/cards"
import { cardLines } from "../src/game/text"
import type { Card } from "../src/game/types"

const base: Card = { id: "t", aspect: "plasma", kind: "skill", cost: 1, rarity: "rare", target: { kind: "ranged", range: 3 }, effects: [{ k: "meltdown" }, { k: "burn", n: 10 }] } as unknown as Card

describe("multiplier upgrades", () => {
  it("upgrades Double Burn into Triple Burn and leaves the rest", () => {
    const up = upgradeCard(base)
    expect(up.effects[0]).toEqual({ k: "meltdown", x: 3 })
    expect(up.effects[1]).toEqual({ k: "burn", n: 10 })
    expect(up.cost).toBe(1)
    expect(cardLines(up, "fr").join(" ")).toContain("Triple sa Brûlure")
    expect(cardLines(upgradeCard(up), "en").join(" ")).toContain("Quadruple its Burn")
  })
})

describe("rarity tiers", () => {
  it("raises a card by one rarity tier, capped at cosmic", () => {
    const steps = ["common", "rare", "epic", "legendary", "cosmic"] as const
    steps.forEach((r, i) => expect(upgradeCard({ ...base, rarity: r }).rarity).toBe(steps[Math.min(4, i + 1)]))
  })
})

describe("upgrades always change something", () => {
  it("adds an effect when nothing can be improved", () => {
    const cat = { id: "c", aspect: "biotech", kind: "skill", cost: 0, rarity: "common", target: { kind: "self" }, effects: [{ k: "catalyze", n: 1 }] } as unknown as Card
    expect(upgradeCard(cat).effects).toContainEqual({ k: "draw", n: 1 })
  })
})
