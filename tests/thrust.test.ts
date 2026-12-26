import { describe, expect, it } from "vitest"
import { cruise, makeTrack } from "../src/gfx/thrust"

describe("ship travel", () => {
  it("starts and stops smoothly, with a constant speed in between and no stop at the cells crossed", () => {
    for (const legs of [1, 2, 4]) {
      const N = 400
      const ks = Array.from({ length: N + 1 }, (_, i) => cruise(i / N, legs).k)
      expect(ks[0]).toBe(0)
      expect(ks[N]).toBe(1)
      const v = ks.slice(1).map((k, i) => (k - ks[i]) * N * legs)
      const top = Math.max(...v)
      expect(v[0]).toBeLessThan(top * 0.05)
      expect(v[N - 1]).toBeLessThan(top * 0.05)
      for (let i = 1; i < N; i++) expect(Math.abs(v[i] - v[i - 1])).toBeLessThan(top * 0.03)
      if (legs > 1) for (let i = Math.ceil(N / (legs + 1)) + 1; i < N - N / (legs + 1) - 1; i++) expect(v[i]).toBeCloseTo(top, 5)
    }
  })

  it("rounds corners without a jump in position or heading, and ends on the target", () => {
    const t = makeTrack([{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 75, y: 43 }])
    expect(t.at(0)).toMatchObject({ x: 0, y: 0 })
    expect(t.at(1).x).toBeCloseTo(75)
    expect(t.at(1).y).toBeCloseTo(43)
    for (let i = 1; i <= 200; i++) {
      const a = t.at((i - 1) / 200)
      const b = t.at(i / 200)
      expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeLessThan(0.8)
      expect(Math.abs(b.ang - a.ang)).toBeLessThan(0.12)
    }
  })
})
