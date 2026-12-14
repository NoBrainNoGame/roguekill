import { describe, expect, it } from "vitest"
import { newMeta } from "../src/game/meta"
import { chooseHero, generateDoors, newRun, STEPS_PER_ACT } from "../src/game/run"

describe("doors", () => {
  it("never offers two doors of the same type", () => {
    for (let seed = 1; seed < 60; seed++) {
      const run = newRun(seed, newMeta())
      chooseHero(run, run.heroChoices![0])
      for (let step = 0; step < STEPS_PER_ACT; step++) {
        run.step = step
        const types = generateDoors(run).map((d) => d.type)
        expect(new Set(types).size).toBe(types.length)
        expect(types.length).toBeGreaterThanOrEqual(2)
        expect(types.some((t) => t === "combat" || t === "elite" || step === STEPS_PER_ACT - 1)).toBe(true)
      }
    }
  })

  it("the threshold passive always offers at least three doors", () => {
    const run = newRun(7, newMeta())
    chooseHero(run, run.heroChoices![0])
    run.passives.push({ uid: "rx", name: { fr: "x", en: "x" }, rarity: "rare", trigger: "always", effect: { k: "stat", stat: "doorChoices", n: 1 } } as never)
    for (let step = 0; step < STEPS_PER_ACT; step++) {
      run.step = step
      expect(generateDoors(run).length).toBeGreaterThanOrEqual(3)
    }
  })

  it("never veils the bazaar nor an already known event", () => {
    let known = 0
    for (let seed = 1; seed < 80; seed++) {
      const meta = newMeta()
      const run = newRun(seed, meta)
      chooseHero(run, run.heroChoices![0])
      for (let step = 0; step < STEPS_PER_ACT; step++) {
        run.step = step
        const doors = generateDoors(run)
        for (const d of doors) {
          if (d.type === "shop") expect(d.veiled).toBe(false)
          if (d.type === "event" && d.event && run.knownEvents?.includes(d.event)) {
            known++
            expect(d.veiled).toBe(false)
          }
        }
        for (const d of doors) if (d.type === "event" && d.event) (run.knownEvents ??= []).push(d.event)
      }
    }
    expect(known).toBeGreaterThan(0)
  })
})
