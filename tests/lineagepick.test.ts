import { describe, expect, it } from "vitest"
import { enableGod, forcedFrom, newMeta, slotAspects, unlockedAspects } from "../src/game/meta"
import { newRun, rerollHero, rollHero } from "../src/game/run"

function godMeta(count: number, picked: string[]) {
  const m = newMeta()
  enableGod(m)
  m.lineages = count
  m.pickedAspects = picked
  return m
}

describe("lineage picking", () => {
  it("puts the forced lineages in the rolled hero", () => {
    const m = godMeta(3, ["plasma", "", "cryogenics"])
    const pool = unlockedAspects(m.unlocked)
    expect(pool).toContain("cryogenics")
    for (let seed = 1; seed < 20; seed++) {
      const run = newRun(seed, m)
      const h = run.heroChoices![0]
      expect(h.aspects).toContain("plasma")
      expect(h.aspects).toContain("cryogenics")
      expect(new Set(h.aspects).size).toBe(3)
      for (const a of h.aspects) expect(pool).toContain(a)
    }
  })

  it("rolls the free slots without duplicates", () => {
    const m = godMeta(2, ["plasma", ""])
    for (let seed = 1; seed < 30; seed++) {
      const h = newRun(seed, m).heroChoices![0]
      expect(h.aspects[0]).toBe("plasma")
      expect(h.aspects[1]).not.toBe("plasma")
    }
  })

  it("trims slots to the lineage count and drops locked ids", () => {
    const m = godMeta(3, ["plasma", "cryogenics", "photonics"])
    m.lineages = 2
    expect(slotAspects(m)).toEqual(["plasma", "cryogenics"])
    const fresh = newMeta()
    fresh.pickedAspects = ["cryogenics"]
    expect(slotAspects(fresh)).toEqual([""])
    expect(forcedFrom(slotAspects(m))).toEqual(["plasma", "cryogenics"])
  })

  it("keeps forced lineages on reroll", () => {
    const run = newRun(5, godMeta(2, ["cryogenics", ""]))
    for (let i = 0; i < 8; i++) {
      const h = rerollHero(run)
      expect(h.aspects).toContain("cryogenics")
      expect(rollHero(run).aspects).toContain("cryogenics")
    }
  })

  it("old saves without picks stay random", () => {
    const m = newMeta()
    expect(slotAspects(m)).toEqual([""])
    expect(newRun(3, m).forcedAspects).toEqual([])
  })
})
