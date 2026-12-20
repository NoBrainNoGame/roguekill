import { describe, expect, it } from "vitest"
import { key } from "../src/engine/hex"
import { renameIds, renameUnlock } from "../src/engine/migrate"
import { playCard } from "../src/game/combat"
import { newMeta } from "../src/game/meta"
import { chooseHero, enterDoor, newRun } from "../src/game/run"
import { SYNERGIES } from "../src/game/synergies"
import { ALL_ASPECTS, type Card, type Cell, type RunState, type Species, type Unit } from "../src/game/types"
import { FX_DEFS } from "../src/gen/cards"

function setup(): RunState {
  const run = newRun(777, newMeta())
  chooseHero(run, run.heroChoices![0])
  run.passives = []
  run.aspects = []
  enterDoor(run, Math.max(0, run.doors.findIndex((d) => d.type === "combat")))
  const cs = run.combat!
  const cells: Record<string, Cell> = {}
  for (let q = -1; q <= 6; q++) for (let r = 0; r <= 2; r++) cells[key({ q, r })] = { q, r, t: "floor", deco: 0 }
  cs.cells = cells
  cs.hero.pos = { q: 0, r: 1 }
  cs.hero.hp = 40
  cs.hero.maxHp = 40
  cs.energy = 9
  const sp: Species = { id: "t", name: { fr: "T", en: "T" }, behaviors: ["brute"], traits: [], hp: 20, dmg: 3, range: 1, move: 1, tier: "normal", sprite: 1, body: 0 }
  cs.species = { t: sp }
  const e: Unit = { id: "e1", side: "enemy", species: "t", pos: { q: 1, r: 1 }, hp: 20, maxHp: 20, block: 0, burn: 0, fracture: 0, stun: 0, facing: 3, intents: [{ k: "idle" }] }
  cs.enemies = [e]
  return run
}

const hit = (n: number): Card => ({ uid: "h" + Math.random(), tpl: "test", name: { fr: "t", en: "t" }, kind: "attack", cost: 0, target: { kind: "adjacent", needsEnemy: true }, effects: [{ k: "dmg", n }] }) as Card

describe("nanites merged into fission", () => {
  it("has 20 lineages without nanites", () => {
    expect(ALL_ASPECTS.length).toBe(20)
    expect((ALL_ASPECTS as readonly string[]).includes("nanites")).toBe(false)
  })

  it("acid, dissolve and acidpush belong to fission", () => {
    for (const id of ["acid", "dissolve", "acidpush"]) expect(FX_DEFS.find((d) => d.id === id)?.aspect).toBe("fission")
  })

  it("no synergy references nanites", () => {
    expect(SYNERGIES.length).toBe(190)
    expect(SYNERGIES.some((s) => s.id.includes("nanites") || s.a === ("nanites" as never) || s.b === ("nanites" as never))).toBe(false)
  })

  it("migrates an old meta", () => {
    const meta = {
      unlocked: ["aspect:nanites", "aspect:fission", "feat:win:nanites", "feat:act4:nanites", "feat:ulti:nanites", "feat:win:fission"],
      pickedAspects: ["fission", "nanites", "stealth"],
      ultis: { nanites: 3, fission: 2 },
      pantheon: [{ aspects: ["nanites", "fission", "plasma"], deck: [{ aspect: "nanites" }] }],
    }
    renameIds(meta)
    expect(meta.unlocked).toEqual(["aspect:fission", "feat:win:fission", "feat:act4:fission", "feat:ulti:fission"])
    expect(meta.pickedAspects).toEqual(["fission", "", "stealth"])
    expect(meta.ultis).toEqual({ fission: 5 })
    expect(meta.pantheon[0].aspects).toEqual(["fission", "plasma"])
    expect(meta.pantheon[0].deck[0].aspect).toBe("fission")
    expect(renameUnlock("aspect:nanites")).toBe("aspect:fission")
  })

  it("migrates an old run", () => {
    const run = {
      aspects: ["nanites", "fission", "stealth"],
      deck: [{ uid: "a", aspect: "nanites", effects: [] }],
      combat: { cells: {}, hero: {}, perks: ["nanites", "fission"], aspectCounts: { nanites: 2, fission: 1 }, synergies: ["fission+nanites", "nanites+stealth", "fission+stealth"], ulti: { nanites: 4 } },
    }
    renameIds(run)
    expect(run.aspects).toEqual(["fission", "stealth"])
    expect(run.deck[0].aspect).toBe("fission")
    expect(run.combat.perks).toEqual(["fission"])
    expect(run.combat.aspectCounts).toEqual({ fission: 3 })
    expect(run.combat.synergies).toEqual(["fission+stealth"])
    expect(run.combat.ulti).toEqual({ fission: 4 })
  })

  it("fission perk gives +2 against corroded enemies", () => {
    const run = setup()
    const cs = run.combat!
    cs.enemies[0].corrode = 2
    playCard(cs, run, hit(3), { q: 1, r: 1 })
    expect(cs.enemies[0].hp).toBe(17)
    cs.perks = ["fission"]
    playCard(cs, run, hit(3), { q: 1, r: 1 })
    expect(cs.enemies[0].hp).toBe(12)
  })
})
