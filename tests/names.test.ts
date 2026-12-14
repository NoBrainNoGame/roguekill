import { describe, expect, it } from "vitest"
import { newMeta } from "../src/game/meta"
import { newRun } from "../src/game/run"
import { eliteOf } from "../src/gen/enemies"
import { Rng } from "../src/engine/rng"

describe("names", () => {
  it("prints samples and stays clean", () => {
    const meta = newMeta()
    meta.unlocked = ["aspect:chrono", "aspect:psionics", "aspect:predation"]
    const heroes: string[] = []
    const enemies = new Set<string>()
    for (let s = 1; s <= 12; s++) {
      const run = newRun(s * 31, meta)
      const h = run.heroChoices![0]
      heroes.push(`${h.name.fr}  |  ${h.name.en}  (${h.aspects.join("+")})`)
      for (const b of run.bestiary) {
        for (const sp of [...b.species, b.minion, b.boss, eliteOf(new Rng(s), b.species[0], 1)]) {
          enemies.add(`${sp.name.fr}  |  ${sp.name.en}`)
          expect(sp.name.fr).not.toMatch(/undefined/)
        }
      }
    }
    console.log(heroes.join("\n"))
    console.log([...enemies].slice(0, 40).join("\n"))
  })
})
