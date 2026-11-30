import { describe, expect, it } from "vitest"
import { newMeta } from "../src/game/meta"
import { MAX_DECK, applyPick, chooseHero, newRun, takeRewardCard } from "../src/game/run"
import { generateCard } from "../src/gen/cards"
import { Rng } from "../src/engine/rng"

describe("full deck replacement", () => {
  it("cancelling keeps the reward card available, confirming consumes it", () => {
    const run = newRun(3, newMeta())
    chooseHero(run, run.heroChoices![0])
    while (run.deck.length < MAX_DECK) run.deck.push({ ...run.deck[0], uid: "f" + run.deck.length })
    const offer = generateCard(new Rng(1), { uid: "r1" })
    run.screen = "reward"
    run.reward = { cards: [offer], relics: [], gold: 0 }
    takeRewardCard(run, "r1")
    expect(run.pick?.purpose).toBe("replace")
    applyPick(run, null)
    expect(run.reward.cardTaken).toBeFalsy()
    expect(run.screen).toBe("reward")
    takeRewardCard(run, "r1")
    applyPick(run, run.deck[0].uid)
    expect(run.reward.cardTaken).toBe(true)
    expect(run.deck[0].uid).toBe("r1")
  })
})

import { EVENT_TPLS } from "../src/gen/events"
import { resolveEvent } from "../src/game/run"

describe("events", () => {
  it("every choice of every event resolves with a result", () => {
    for (const tpl of EVENT_TPLS)
      for (let seed = 0; seed < 12; seed++) {
        const probe = newRun(seed, newMeta())
        chooseHero(probe, probe.heroChoices![0])
        const built = tpl.build(new Rng(seed), { hp: probe.hp, gold: 100, deckSize: probe.deck.length })
        for (const ch of built.choices) {
          const run = newRun(seed, newMeta())
          chooseHero(run, run.heroChoices![0])
          run.gold = 100
          run.screen = "event"
          run.event = { tpl: tpl.id, seed, ...tpl.build(new Rng(seed), { hp: run.hp, gold: 100, deckSize: run.deck.length }) }
          const out = resolveEvent(run, ch.id)
          expect(out, `${tpl.id}:${ch.id}`).toBeTruthy()
          if (ch.id !== "leave") expect(out!.fr).not.toBe("Tu passes ton chemin.")
        }
      }
  })
})
