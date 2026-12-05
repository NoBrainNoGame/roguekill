import { describe, expect, it } from "vitest"
import { upgradeCard } from "../src/gen/cards"
import { cardLines } from "../src/game/text"
import type { Card } from "../src/game/types"

const base: Card = { id: "t", aspect: "ember", kind: "skill", cost: 1, rarity: "rare", target: { kind: "ranged", range: 3 }, effects: [{ k: "inferno" }, { k: "burn", n: 10 }] } as unknown as Card

describe("multiplier upgrades", () => {
  it("upgrades Double Burn into Triple Burn and leaves the rest", () => {
    const up = upgradeCard(base)
    expect(up.effects[0]).toEqual({ k: "inferno", x: 3 })
    expect(up.effects[1]).toEqual({ k: "burn", n: 10 })
    expect(up.cost).toBe(1)
    expect(cardLines(up, "fr").join(" ")).toContain("Triple sa Brûlure")
    expect(cardLines(upgradeCard(up), "en").join(" ")).toContain("Quadruple its Burn")
  })
})
