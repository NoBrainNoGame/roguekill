import { describe, expect, it } from "vitest"
import { endTurn } from "../src/game/combat"
import { newMeta } from "../src/game/meta"
import { chooseHero, enterDoor, loseCombat, newRun, takeGold, winCombat } from "../src/game/run"

describe("journal", () => {
  it("records the run from start to death", () => {
    const run = newRun(4242, newMeta())
    chooseHero(run, run.heroChoices![0])
    expect(run.log).toHaveLength(1)
    enterDoor(run, run.doors.findIndex((d) => d.type === "combat"))
    expect(run.log!.at(-1)!.text.fr).toMatch(/^Combat : /)
    run.combat!.enemies = []
    winCombat(run)
    expect(run.log!.at(-1)!.text.fr).toMatch(/^Victoire en \d+ tour/)
    takeGold(run)
    expect(run.log!.at(-1)!.text.en).toMatch(/^Picks up \d+ shards\.$/)
    run.screen = "doors"
    enterDoor(run, run.doors.findIndex((d) => d.type === "combat"))
    const cs = run.combat!
    cs.hero.hp = 1
    cs.hero.block = 0
    for (let i = 0; i < 30 && cs.phase === "player"; i++) endTurn(cs, run)
    expect(cs.phase).toBe("lost")
    {
      loseCombat(run)
      const last = run.log!.at(-1)!
      expect(last.tone).toBe("bad")
      expect(last.text.fr).toMatch(/^Meurt au tour \d+, emporté par .+\.$/)
      expect(last.text.fr).not.toContain("l'inconnu")
    }
  })
})

describe("combat log", () => {
  it("names who dealt damage to whom", () => {
    const run = newRun(4243, newMeta())
    chooseHero(run, run.heroChoices![0])
    enterDoor(run, run.doors.findIndex((d) => d.type === "combat"))
    const cs = run.combat!
    for (let i = 0; i < 6 && cs.phase === "player"; i++) endTurn(cs, run)
    const lines = cs.log!.map((e) => e.text.fr)
    expect(lines.some((l) => /^— Tour ennemi —$/.test(l))).toBe(true)
    expect(lines.some((l) => / → Toi : \d+ dégâts?/.test(l))).toBe(true)
    const hit = cs.log!.find((e) => / → Toi : [1-9]/.test(e.text.fr))
    if (hit) expect(hit.tone).toBe("bad")
  })
})
