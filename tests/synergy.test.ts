import { describe, expect, it } from "vitest"
import { newMeta } from "../src/game/meta"
import { chooseHero, newRun, rewardCards } from "../src/game/run"
import { cardSupported, passiveSupported } from "../src/game/synergy"
import { Rng } from "../src/engine/rng"

const allUnlocked = () => {
  const m = newMeta()
  m.unlocked = ["aspect:gravitics", "aspect:plasma", "aspect:refraction", "aspect:fission", "aspect:robotics", "aspect:chrono", "aspect:psionics", "aspect:predation", "family:collision", "family:discord", "hero:triple"]
  return m
}

describe("synergy dependencies", () => {
  it("starting decks never contain a card without its provider, and passives can trigger", () => {
    for (let s = 1; s <= 400; s++) {
      const run = newRun(s, allUnlocked())
      const hero = run.heroChoices![0]
      for (const c of hero.deck) {
        expect(cardSupported(c, hero.deck)).toBe(true)
      }
      expect(passiveSupported(hero.passive, hero.deck)).toBe(true)
    }
  })

  it("rewards never offer a card the deck cannot feed", () => {
    for (let s = 1; s <= 150; s++) {
      const run = newRun(s, allUnlocked())
      chooseHero(run, run.heroChoices![0])
      for (const c of rewardCards(run, new Rng(s), 3, true)) expect(cardSupported(c, run.deck)).toBe(true)
    }
  })
})
