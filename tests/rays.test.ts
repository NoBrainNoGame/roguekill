import { describe, expect, it } from "vitest"
import { DIAGS, rayCells, rayDir } from "../src/engine/hex"

describe("12-direction rays", () => {
  const o = { q: 0, r: 0 }
  it("axis rays step one neighbor at a time", () => {
    expect(rayCells(o, 0, 3)).toEqual([{ q: 1, r: 0 }, { q: 2, r: 0 }, { q: 3, r: 0 }])
  })
  it("diagonal rays only hold the exact diagonal cells", () => {
    for (let i = 0; i < 6; i++) {
      const v = DIAGS[i]
      expect(rayCells(o, i * 2 + 1, 6)).toEqual([1, 2, 3].map((k) => ({ q: v.q * k, r: v.r * k })))
      expect(rayCells(o, i * 2 + 1, 5)).toHaveLength(2)
    }
  })
  it("rayDir prefers axes and finds diagonals", () => {
    expect(rayDir(o, { q: 2, r: 0 })).toBe(0)
    expect(rayDir(o, { q: 2, r: -1 })).toBe(1)
    expect(rayDir(o, { q: 4, r: -2 })).toBe(1)
    expect(rayDir(o, { q: 3, r: -1 })).toBeNull()
  })
})
