import { describe, expect, it } from "vitest"
import { key } from "../src/engine/hex"
import { endTurn, playCard } from "../src/game/combat"
import { newMeta } from "../src/game/meta"
import { chooseHero, enterDoor, newRun } from "../src/game/run"
import { pairSynergies, SYNERGIES, synergyOf, synergyText } from "../src/game/synergies"
import { ALL_ASPECTS, type Aspect, type Card, type Cell, type RunState, type Species, type Unit } from "../src/game/types"

function enemy(id: string, q: number, r: number): Unit {
  return { id, side: "enemy", species: "t", pos: { q, r }, hp: 20, maxHp: 20, block: 0, burn: 0, fracture: 0, stun: 0, facing: 3, intents: [{ k: "idle" }] }
}

function setup(perks: Aspect[]): RunState {
  const run = newRun(777, newMeta())
  chooseHero(run, run.heroChoices![0])
  run.passives = []
  run.aspects = []
  enterDoor(run, Math.max(0, run.doors.findIndex((d) => d.type === "combat")))
  const cs = run.combat!
  const cells: Record<string, Cell> = {}
  for (let q = -1; q <= 7; q++) for (let r = 0; r <= 3; r++) cells[key({ q, r })] = { q, r, t: "floor", deco: 0 }
  cs.cells = cells
  cs.hero.pos = { q: 0, r: 1 }
  cs.hero.hp = 40
  cs.hero.maxHp = 40
  cs.energy = 20
  const sp: Species = { id: "t", name: { fr: "T", en: "T" }, behaviors: ["brute"], traits: [], hp: 20, dmg: 3, range: 1, move: 1, tier: "normal", sprite: 1, body: 0 }
  cs.species = { t: sp }
  cs.enemies = [enemy("e1", 1, 1), enemy("e2", 5, 1)]
  cs.perks = perks
  cs.moveCount = 0
  return run
}

const card = (effects: Card["effects"], target: Card["target"] = { kind: "adjacent", needsEnemy: true }): Card => ({
  uid: "x" + Math.random(),
  tpl: "test",
  name: { fr: "t", en: "t" },
  aspect: "neutral",
  cost: 0,
  rarity: "common",
  kind: "attack",
  target,
  effects,
  icon: 0,
})

describe("lineage pair synergies", () => {
  it("every one of the 210 pairs has its own named synergy with two clauses", () => {
    expect(SYNERGIES.length).toBe(210)
    const names = new Set(SYNERGIES.map((s) => s.name.fr))
    expect(names.size).toBe(210)
    expect(new Set(SYNERGIES.map((s) => s.name.en)).size).toBe(210)
    for (let i = 0; i < ALL_ASPECTS.length; i++)
      for (let j = i + 1; j < ALL_ASPECTS.length; j++) {
        const s = synergyOf(ALL_ASPECTS[i], ALL_ASPECTS[j])!
        expect(s).toBeTruthy()
        expect(s.clauses[0].on).toBe(s.a)
        expect(s.clauses[1].on).toBe(s.b)
        for (const lang of ["fr", "en"] as const) {
          const text = synergyText(s, (a) => a, lang)
          expect(text.split("\n")).toHaveLength(3)
          expect(text).not.toMatch(/undefined|NaN/)
        }
      }
  })

  it("a three-lineage hero has three synergies", () => {
    expect(pairSynergies(["plasma", "ionics", "photonics"]).map((s) => s.id)).toEqual(["plasma+ionics", "plasma+photonics", "ionics+photonics"])
  })

  it("forcibly moving an enemy with Gravitics + Hemotech makes it bleed, twice per turn at most", () => {
    const run = setup(["gravitics", "hemotech"])
    const cs = run.combat!
    playCard(cs, run, card([{ k: "push", n: 1 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].bleed).toBe(2)
    cs.enemies[0].pos = { q: 1, r: 1 }
    playCard(cs, run, card([{ k: "push", n: 1 }]), { q: 1, r: 1 })
    cs.enemies[0].pos = { q: 1, r: 1 }
    playCard(cs, run, card([{ k: "push", n: 1 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].bleed).toBe(4)
  })

  it("Plasma + Ionics: every 2 Charges set the nearest enemy on fire", () => {
    const run = setup(["plasma", "ionics"])
    const cs = run.combat!
    playCard(cs, run, card([{ k: "static" }], { kind: "self" }), null)
    expect(cs.enemies[0].burn).toBe(0)
    playCard(cs, run, card([{ k: "static" }], { kind: "self" }), null)
    expect(cs.enemies[0].burn).toBe(1)
  })

  it("Biotech + Predation: destroying an enemy plants a spore next to the nearest enemy", () => {
    const run = setup(["predation", "biotech"])
    const cs = run.combat!
    cs.enemies[0].hp = 1
    playCard(cs, run, card([{ k: "dmg", n: 5 }]), { q: 1, r: 1 })
    expect(Object.values(cs.cells).some((c) => c.t === "spore")).toBe(true)
  })

  it("every pair resolves a busy combat without crashing", () => {
    for (let i = 0; i < ALL_ASPECTS.length; i++)
      for (let j = i + 1; j < ALL_ASPECTS.length; j++) {
        const run = setup([ALL_ASPECTS[i], ALL_ASPECTS[j]])
        const cs = run.combat!
        cs.enemies.push(enemy("e3", 2, 1), enemy("e4", 2, 2))
        const plays: [Card["effects"], Card["target"], { q: number; r: number } | null][] = [
          [[{ k: "push", n: 2 }], { kind: "adjacent", needsEnemy: true }, { q: 1, r: 1 }],
          [[{ k: "stun" }, { k: "burn", n: 2 }, { k: "fracture", n: 2 }], { kind: "nova" }, null],
          [[{ k: "static" }, { k: "static" }], { kind: "self" }, null],
          [[{ k: "dmg", n: 30 }], { kind: "nova" }, null],
        ]
        for (const [fx, tgt, at] of plays) if (cs.phase === "player" && cs.enemies.length) playCard(cs, run, card(fx, tgt), at && cs.enemies.some((e) => e.pos.q === at.q && e.pos.r === at.r) ? at : null)
        if (cs.phase === "player") endTurn(cs, run)
        expect(["player", "won", "lost"]).toContain(cs.phase)
      }
  })
})
