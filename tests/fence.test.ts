import { describe, expect, it } from "vitest"
import { Rng } from "../src/engine/rng"
import { newMeta } from "../src/game/meta"
import { addKey, addRes, inventory } from "../src/game/inventory"
import { canSell, chooseHero, MIN_DECK, newRun, resolveEvent, rollHero, sellItem } from "../src/game/run"
import { generateEvent } from "../src/gen/events"

function setup() {
  const run = newRun(777, newMeta())
  chooseHero(run, rollHero(run))
  run.event = generateEvent(new Rng(3), run.unlocked, { hp: run.hp, gold: run.gold, deckSize: run.deck.length }, false, "fence")
  run.screen = "event"
  return run
}

describe("fence event", () => {
  it("sells nothing before the stall is open", () => {
    const run = setup()
    expect(sellItem(run, "card", run.deck[0].uid)).toBe(0)
  })

  it("sells cards, consumables, keys and resources for shards", () => {
    const run = setup()
    resolveEvent(run, "open")
    expect(run.event!.sell).toBe(true)
    addKey(run, "lantern")
    addRes(run, "scrap", 5)
    run.consumables.push({ uid: "k99", name: { fr: "x", en: "x" }, card: run.deck[0], icon: 0 } as never)
    const gold = run.gold
    const deck = run.deck.length
    const g1 = sellItem(run, "card", run.deck[0].uid)
    const g2 = sellItem(run, "consumable", "k99")
    const g3 = sellItem(run, "key", "lantern")
    run.event!.sold = 0
    const g4 = sellItem(run, "res", "scrap")
    expect([g1, g2, g3, g4].every((g) => g > 0)).toBe(true)
    expect(g4).toBe(15)
    expect(run.gold).toBe(gold + g1 + g2 + g3 + g4)
    expect(run.deck.length).toBe(deck - 1)
    expect(run.consumables.some((k) => k.uid === "k99")).toBe(false)
    expect(inventory(run).keys).not.toContain("lantern")
    expect(inventory(run).res.scrap ?? 0).toBe(0)
  })

  it("buys at most three items per stall", () => {
    const run = setup()
    resolveEvent(run, "open")
    addRes(run, "scrap", 2)
    addRes(run, "bone", 2)
    addRes(run, "ash", 2)
    addRes(run, "dust", 2)
    expect(sellItem(run, "res", "scrap")).toBeGreaterThan(0)
    expect(sellItem(run, "res", "bone")).toBeGreaterThan(0)
    expect(sellItem(run, "res", "ash")).toBeGreaterThan(0)
    expect(canSell(run, "res", "dust")).toBe(false)
    expect(sellItem(run, "res", "dust")).toBe(0)
  })

  it("never lets the deck drop below the minimum", () => {
    const run = setup()
    resolveEvent(run, "open")
    run.deck = run.deck.slice(0, MIN_DECK)
    expect(canSell(run, "card", run.deck[0].uid)).toBe(false)
    expect(sellItem(run, "card", run.deck[0].uid)).toBe(0)
    expect(run.deck.length).toBe(MIN_DECK)
  })
})
