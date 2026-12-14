import { describe, expect, it } from "vitest"
import { creatureSprite, Pix } from "../src/gfx/pixcore"
import { heroPix } from "../src/gfx/sprites"

const asym = (p: Pix) => {
  let n = 0
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.get(x, y) !== p.get(p.w - 1 - x, y)) n++
  return n
}

describe("sprite symmetry", () => {
  it("enemy sprites stay mirror-symmetric", () => {
    for (let s = 1; s < 200; s++) for (const tier of ["minion", "normal", "elite", "boss"] as const) expect(asym(creatureSprite({ seed: s, body: s % 5, tier, behaviors: [], traits: [] }))).toBe(0)
  })
  it("hero ships stay mirror-symmetric", () => {
    for (let s = 1; s < 200; s++) expect(asym(heroPix(s, ["fire"]))).toBe(0)
  })
})
