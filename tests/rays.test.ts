import { describe, expect, it } from "vitest"
import { DIAGS, dist, rayCells, rayDir } from "../src/engine/hex"

describe("12-direction rays", () => {
  const o = { q: 0, r: 0 }
  it("axis rays step one neighbor at a time", () => {
    expect(rayCells(o, 0, 3)).toEqual([{ q: 1, r: 0 }, { q: 2, r: 0 }, { q: 3, r: 0 }])
  })
  it("diagonal rays are contiguous and pass through the diagonal points", () => {
    for (let i = 0; i < 6; i++) {
      const cells = rayCells(o, i * 2 + 1, 6)
      cells.forEach((h, k) => {
        expect(dist(o, h)).toBe(k + 1)
        if (k > 0) expect(dist(cells[k - 1], h)).toBe(1)
      })
      expect(cells[1]).toEqual(DIAGS[i])
      expect(cells[5]).toEqual({ q: DIAGS[i].q * 3, r: DIAGS[i].r * 3 })
    }
  })
  it("rayDir prefers axes and finds diagonals", () => {
    expect(rayDir(o, { q: 2, r: 0 })).toBe(0)
    expect(rayDir(o, { q: 2, r: -1 })).toBe(1)
    expect(rayDir(o, { q: 4, r: -2 })).toBe(1)
    expect(rayDir(o, { q: 3, r: -2 })).toBeNull()
  })
})
