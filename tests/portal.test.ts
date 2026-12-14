import { it, expect } from "vitest"
import { key } from "../src/engine/hex"
import { freeMove, playCard } from "../src/game/combat"
import { newMeta } from "../src/game/meta"
import { chooseHero, enterDoor, newRun } from "../src/game/run"
it("a portal opened under the hero is used at once and is not a move", () => {
  const run = newRun(777, newMeta())
  chooseHero(run, run.heroChoices![0])
  run.passives = []
  run.aspects = []
  enterDoor(run, Math.max(0, run.doors.findIndex((d) => d.type === "combat")))
  const cs = run.combat!
  cs.moveCount = 0
  const cells: Record<string, any> = {}
  for (let q = -1; q <= 6; q++) for (let r = 0; r <= 3; r++) cells[key({ q, r })] = { q, r, t: "floor", deco: 0 }
  cs.cells = cells
  cs.hero.pos = { q: 0, r: 1 }
  cs.enemies = cs.enemies.slice(0, 1)
  cs.enemies[0].pos = { q: 6, r: 3 }
  cs.energy = 9
  const card: any = { uid: "p", tpl: "t", aspect: "gravitics", cost: 0, rarity: "common", kind: "skill", target: { kind: "cell", range: 4, needsEmpty: true }, effects: [{ k: "portal" }], icon: 1 }
  playCard(cs, run, card, { q: 4, r: 1 })
  expect(cs.cells[key({ q: 0, r: 1 })].t).toBe("rift")
  expect(cs.hero.pos).toEqual({ q: 4, r: 1 })
  expect(cs.moveCount ?? 0).toBe(0)
  cs.freeMoves = 1
  freeMove(cs, run, { q: 5, r: 1 })
  expect(cs.moveCount ?? 0).toBe(0)
})
