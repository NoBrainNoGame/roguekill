import { describe, expect, it } from "vitest"
import { achievementIds, disableGod, enableGod, godIds, newMeta, UNLOCKS } from "../src/game/meta"
import { newRun } from "../src/game/run"
import { recordRun } from "../src/game/meta"
import { REVEALS, TROPHIES } from "../src/game/unlocks"

describe("god mode", () => {
  it("unlocks everything and hides it from achievements", () => {
    const m = newMeta()
    m.unlocked = ["feat:real"]
    enableGod(m)
    expect(m.god).toBe(true)
    for (const r of [...REVEALS, ...TROPHIES]) expect(m.unlocked).toContain(r.id)
    for (const u of UNLOCKS) expect(m.unlocked).toContain(u.id)
    expect(m.unlocked).toContain("aspect:cryogenics")
    expect(achievementIds(m)).toEqual(["feat:real"])
  })

  it("counts an id earned legitimately", () => {
    const m = newMeta()
    enableGod(m)
    const id = m.godAdded![0]
    m.godAdded = m.godAdded!.filter((x) => x !== id)
    expect(achievementIds(m)).toEqual([id])
  })

  it("earns a god-added id through a real run", () => {
    const m = newMeta()
    enableGod(m)
    const run = newRun(7, m)
    const fresh = recordRun(m, run, true)
    expect(fresh.some((id) => TROPHIES.some((t) => t.id === id))).toBe(true)
    const got = achievementIds(m)
    expect(got.length).toBeGreaterThan(0)
    for (const id of got) expect(m.godAdded).not.toContain(id)
    expect(m.unlocked).toContain("aspect:cryogenics")
  })

  it("restores progress when disabled, keeping real gains", () => {
    const m = newMeta()
    m.unlocked = ["a:1", "b:2"]
    m.wins = 2
    enableGod(m)
    m.unlocked.push("real:new")
    m.wins += 1
    disableGod(m)
    expect(m.god).toBe(false)
    expect(m.unlocked.sort()).toEqual(["a:1", "b:2", "real:new"])
    expect(m.wins).toBe(3)
    expect(m.godAdded).toBeUndefined()
    expect(godIds().length).toBeGreaterThan(50)
  })
})
