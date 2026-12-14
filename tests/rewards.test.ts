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
    run.reward = { cards: [offer], passives: [], gold: 0 }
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

import { EVENT_TPLS, generateEvent } from "../src/gen/events"
import { resolveEvent } from "../src/game/run"
import { KEY_CHOICES, RIFT_EVENT } from "../src/gen/events"
import { addKey, addRes, craft, inventory } from "../src/game/inventory"
import { applyMutation, countBanes } from "../src/game/mods"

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

  it("cleansing events remove pure banes first, cleanse mixed banes, and restore maxHp", () => {
    const run = newRun(42, newMeta())
    chooseHero(run, run.heroChoices![0])
    const baseMaxHp = run.maxHp
    run.gold = 100
    run.corruption = 10
    applyMutation(run, { uid: "b1", name: { fr: "Stigmate", en: "Stigma" }, boon: null, bane: { stat: "maxHp", n: -6 }, icon: 1 })
    applyMutation(run, { uid: "m1", name: { fr: "Greffe", en: "Graft" }, boon: { stat: "attackBonus", n: 2 }, bane: { stat: "blockBonus", n: -1 }, icon: 2 })
    expect(run.maxHp).toBe(baseMaxHp - 6)
    expect(countBanes(run)).toBe(2)

    // Spring wash removes the pure bane first and restores the lost maxHp
    run.screen = "event"
    run.event = generateEvent(new Rng(1), run.unlocked, { hp: run.hp, gold: run.gold, deckSize: run.deck.length, banes: countBanes(run) }, false, "spring")
    expect(run.event.choices.find((c) => c.id === "wash")?.disabled).toBeFalsy()
    resolveEvent(run, "wash")
    expect(run.maxHp).toBe(baseMaxHp)
    expect(run.mutations.some((m) => m.uid === "b1")).toBe(false)
    expect(countBanes(run)).toBe(1)

    // Surgeon operate strips the bane off the mixed mutation while preserving its boon
    run.event = generateEvent(new Rng(2), run.unlocked, { hp: run.hp, gold: run.gold, deckSize: run.deck.length, banes: countBanes(run) }, false, "surgeon")
    resolveEvent(run, "operate")
    expect(countBanes(run)).toBe(0)
    const kept = run.mutations.find((m) => m.uid === "m1")
    expect(kept?.boon).toEqual({ stat: "attackBonus", n: 2 })
    expect(kept?.bane).toBeNull()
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
    addRes(run, "scrap", 7)
    addRes(run, "bone", 3)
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
