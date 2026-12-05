import { describe, expect, it } from "vitest"
import { newMeta, recordRun } from "../src/game/meta"
import { chooseHero, enterDoor, newRun, winCombat } from "../src/game/run"
import { BOSS_FIRST_INSIGHT, BOSS_REPEAT_INSIGHT, runInsight } from "../src/game/unlocks"

describe("boss archetype progression", () => {
  it("counts each defeated archetype in the meta and rewards first wins more", () => {
    const meta = newMeta()
    const run = newRun(5, meta)
    run.stats.bossMechs = ["mirror", "devourer", "mirror"]
    const ins = runInsight(run, false, { devourer: 2 })
    const bossParts = ins.parts.filter((p) => /archétype/i.test(p.label.fr))
    expect(bossParts.map((p) => p.n)).toEqual([BOSS_FIRST_INSIGHT, 2 * BOSS_REPEAT_INSIGHT])
    meta.bossWins = { devourer: 2 }
    recordRun(meta, run, false)
    expect(meta.bossWins).toEqual({ devourer: 3, mirror: 2 })
  })

  it("victory lists slain enemies and arms the chest", () => {
    const run = newRun(11, newMeta())
    chooseHero(run, run.heroChoices![0])
    enterDoor(run, Math.max(0, run.doors.findIndex((d) => d.type === "combat")))
    const cs = run.combat!
    const e = Object.values(cs.species)[0]
    cs.slain = { [e.id]: 3 }
    cs.phase = "won"
    winCombat(run)
    expect(run.reward?.chest).toBe(true)
    expect(run.reward?.slain?.[0].n).toBe(3)
  })
})
