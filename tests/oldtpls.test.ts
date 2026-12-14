import { describe, expect, it } from "vitest"
import { Rng } from "../src/engine/rng"
import { migrateDeep } from "../src/engine/save"
import { cardText } from "../src/game/text"
import { generateCard, type TplDesc } from "../src/gen/cards"

const tpl = (id: string, fx: unknown[]): TplDesc => ({ id, aspect: "chance", kind: id === "coin" ? "attack" : "skill", costs: [1], target: { kind: id === "coin" ? "adjacent" : "self" }, fx } as unknown as TplDesc)

describe("old saved card templates", () => {
  it("fortune and old coin templates are migrated so cards render", () => {
    const run = { cardTpls: [tpl("fortune", [{ s: "fortune", w: 1 }]), tpl("coin", [{ s: "coin", w: 1 }])], reward: { cards: [{ effects: [{ k: "fortune", n: 5 }] }] } }
    migrateDeep(run)
    expect(JSON.stringify(run)).not.toContain("fortune")
    expect(run.reward.cards[0].effects[0]).toEqual({ k: "superpose", up: { k: "block", n: 5 }, down: { k: "draw", n: 2 } })
    expect(run.cardTpls.map((t) => t.id)).toEqual(["superpose", "bifurcate"])
    expect(run.cardTpls.every((t) => t.aspect === "quantum")).toBe(true)
    for (let i = 0; i < 60; i++) {
      for (const rarity of ["common", "rare", "epic"] as const) {
        const c = generateCard(new Rng(i), { uid: "x", aspect: "quantum", rarity, tpls: run.cardTpls })
        expect(() => cardText(c, "fr")).not.toThrow()
        expect(c.effects.every((e) => e.k !== ("fortune" as string))).toBe(true)
      }
    }
  })
})
