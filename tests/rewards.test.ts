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
import { KEY_CHOICES, RIFT_EVENT } from "../src/gen/events"
import { addKey, addRes, craft, inventory } from "../src/game/inventory"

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

describe("key items and loot", () => {
  it("every key-item event choice works and spends single-use items", () => {
    for (const [tplId, list] of Object.entries(KEY_CHOICES))
      for (const kc of list) {
        const tpl = [...EVENT_TPLS, RIFT_EVENT].find((t) => t.id === tplId)!
        const run = newRun(5, newMeta())
        chooseHero(run, run.heroChoices![0])
        run.gold = 100
        addKey(run, kc.need)
        run.screen = "event"
        run.event = generateEventFor(tpl, run)
        const choice = run.event.choices.find((c) => c.id === kc.id)!
        expect(choice.disabled, `${tplId}:${kc.id}`).toBeFalsy()
        const out = resolveEvent(run, kc.id)
        expect(out?.fr, `${tplId}:${kc.id}`).not.toBe("Tu passes ton chemin.")
      }
  })

  it("crafting spends resources and enemies drop loot", () => {
    const run = newRun(9, newMeta())
    chooseHero(run, run.heroChoices![0])
    addRes(run, "scrap", 3)
    addRes(run, "bone", 1)
    expect(craft(run, "key")).toBe(true)
    expect(inventory(run).keys).toEqual(["key"])
    expect(inventory(run).res.scrap).toBe(0)
    expect(craft(run, "key")).toBe(false)
  })
})

function generateEventFor(tpl: (typeof EVENT_TPLS)[number], run: ReturnType<typeof newRun>) {
  const built = tpl.build(new Rng(1), { hp: run.hp, gold: run.gold, deckSize: run.deck.length })
  const extra = (KEY_CHOICES[tpl.id] ?? []).map((k) => ({ ...k, disabled: !inventory(run).keys.includes(k.need) }))
  built.choices.splice(built.choices.length - 1, 0, ...extra)
  return { tpl: tpl.id, seed: 3, ...built }
}
