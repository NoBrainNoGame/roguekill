import { describe, expect, it } from "vitest"
import { newMeta } from "../src/game/meta"
import { actSteps, advance, chooseHero, enterDoor, generateDoors, newRun } from "../src/game/run"

function toActBoss(act: number, vet: boolean) {
  const meta = newMeta()
  if (vet) meta.unlocked.push("feat:act3:plasma")
  const run = newRun(91, meta)
  chooseHero(run, run.heroChoices![0])
  run.aspects = ["plasma"]
  run.act = act
  run.step = actSteps(act)
  run.doors = generateDoors(run)
  enterDoor(run, 0)
  run.combat = undefined
  advance(run)
  return run
}

describe("acts", () => {
  it("acts II and III are longer", () => {
    expect(actSteps(1)).toBe(6)
    expect(actSteps(2)).toBeGreaterThan(6)
    expect(actSteps(3)).toBeGreaterThan(actSteps(2))
  })

  it("act III ends the run for a lineage that never finished it", () => {
    const run = toActBoss(3, false)
    expect(run.act3Done).toBe(true)
    expect(run.screen).toBe("victory")
  })

  it("a veteran lineage opens act IV with elites and guardians instead", () => {
    const run = toActBoss(3, true)
    expect(run.act).toBe(4)
    expect(run.bestiary[3]).toBeTruthy()
    run.doors = [{ type: "combat", seed: 5 }, { type: "elite", seed: 6 }]
    enterDoor(run, 0)
    expect(run.combat!.kind).toBe("elite")
    enterDoor(run, 1)
    expect(run.combat!.kind).toBe("boss")
  })

  it("act IV ends with the Void Sovereign, then victory", () => {
    const meta = newMeta()
    meta.unlocked.push("feat:act3:plasma")
    const run = newRun(91, meta)
    chooseHero(run, run.heroChoices![0])
    run.aspects = ["plasma"]
    run.act = 4
    run.step = actSteps(4)
    run.doors = generateDoors(run)
    enterDoor(run, 0)
    expect(Object.values(run.combat!.species).some((s) => s.id === "sovereign")).toBe(true)
    run.combat = undefined
    advance(run)
    expect(run.screen).toBe("victory")
  })
})
