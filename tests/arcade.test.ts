import { describe, expect, it } from "vitest"
import { Rng } from "../src/engine/rng"
import { newMeta } from "../src/game/meta"
import { arcadeTier, chooseHero, finishArcade, newRun, resolveEvent, rollHero } from "../src/game/run"
import { generateEvent } from "../src/gen/events"

function setup(kind = "invaders") {
  const run = newRun(4242, newMeta())
  chooseHero(run, rollHero(run))
  run.event = generateEvent(new Rng(5), run.unlocked, { hp: run.hp, gold: run.gold, deckSize: run.deck.length }, false, `arcade_${kind}`)
  run.screen = "event"
  return run
}

describe("arcade mini-games", () => {
  it("tiers follow the score ratio, perfect is cosmic", () => {
    expect(arcadeTier(0, 20)).toBe(0)
    expect(arcadeTier(5, 20)).toBe(1)
    expect(arcadeTier(10, 20)).toBe(2)
    expect(arcadeTier(15, 20)).toBe(3)
    expect(arcadeTier(19, 20)).toBe(3)
    expect(arcadeTier(20, 20)).toBe(4)
  })

  it("playing opens the arcade screen for each cabinet", () => {
    for (const kind of ["invaders", "maze", "bomber", "rocks"]) {
      const run = setup(kind)
      expect(run.event!.tpl).toBe(`arcade_${kind}`)
      resolveEvent(run, "play")
      expect(run.screen).toBe("arcade")
      expect(run.arcade?.kind).toBe(kind)
    }
  })

  it("each life lost applies one harmful mutation", () => {
    const run = setup()
    resolveEvent(run, "play")
    const before = run.mutations.length
    const res = finishArcade(run, 3, 18, 2)
    expect(res.banes).toHaveLength(2)
    expect(res.banes.every((m) => !m.boon && m.bane)).toBe(true)
    expect(run.mutations.length).toBe(before + 2)
    expect(run.screen).toBe("treasure")
    expect(run.arcade).toBeUndefined()
    expect(run.reward?.chest).toBe(true)
  })

  it("a perfect score gives a cosmic chest with passives and boon-only mutations", () => {
    const run = setup()
    resolveEvent(run, "play")
    const res = finishArcade(run, 18, 18, 0)
    expect(res.tier).toBe(4)
    expect(res.banes).toHaveLength(0)
    const r = run.reward!
    expect(r.chestTier).toBe(4)
    expect(r.passivesAll).toBe(true)
    expect(r.passives.length).toBe(2)
    expect(r.passives[0].name.en).not.toBe(r.passives[1].name.en)
    expect(r.mutations?.length).toBe(2)
    expect(r.mutations!.every((m) => m.boon && !m.bane)).toBe(true)
  })
})
