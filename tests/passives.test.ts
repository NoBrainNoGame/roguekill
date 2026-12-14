import { describe, expect, it } from "vitest"
import { key } from "../src/engine/hex"
import { Rng } from "../src/engine/rng"
import { endTurn, playCard, validTargets, cardCost, affectedCells } from "../src/game/combat"
import { newMeta } from "../src/game/meta"
import { chooseHero, enterDoor, newRun } from "../src/game/run"
import type { Card, Cell, Passive, RunState, Species, Unit } from "../src/game/types"
import { PASSIVE_TPLS } from "../src/gen/items"
import { passiveText } from "../src/game/text"

function setup(passives: Partial<Passive>[]): RunState {
  const run = newRun(4242, newMeta())
  chooseHero(run, run.heroChoices![0])
  run.passives = passives.map((r, i) => ({ uid: "r" + i, name: { fr: "r", en: "r" }, rarity: "common", icon: 1, family: "core", trigger: "always", effect: { k: "block", n: 0 }, ...r }) as Passive)
  enterDoor(run, Math.max(0, run.doors.findIndex((d) => d.type === "combat")))
  const cs = run.combat!
  const cells: Record<string, Cell> = {}
  for (let q = -1; q <= 6; q++) for (let r = 0; r <= 2; r++) cells[key({ q, r })] = { q, r, t: "floor", deco: 0 }
  cs.cells = cells
  cs.hero.pos = { q: 0, r: 1 }
  cs.hero.hp = 40
  cs.hero.maxHp = 40
  cs.hero.block = 0
  const sp: Species = { id: "t", name: { fr: "T", en: "T" }, behaviors: ["brute"], traits: [], hp: 50, dmg: 0, range: 1, move: 0, tier: "normal", sprite: 1, body: 0 }
  cs.species = { t: sp }
  cs.enemies = [enemy("e1", 1, 1)]
  cs.hand = []
  return run
}

function enemy(id: string, q: number, r: number): Unit {
  return { id, side: "enemy", species: "t", pos: { q, r }, hp: 50, maxHp: 50, block: 0, burn: 0, fracture: 0, stun: 0, facing: 3, intents: [{ k: "idle" }] }
}

const card = (effects: Card["effects"], cost = 0): Card => ({ uid: "x" + Math.random(), tpl: "t", aspect: "neutral", cost, rarity: "common", kind: "attack", target: { kind: "adjacent", needsEnemy: true }, effects, icon: 1 })

describe("conversion passives", () => {
  it("unused energy becomes block at end of turn", () => {
    const run = setup([{ trigger: "turnEnd", scale: "energyLeft", effect: { k: "block", n: 3 } }])
    run.combat!.energy = 2
    const ev = endTurn(run.combat!, run)
    expect(ev.some((e) => e.t === "block" && e.amount === 6)).toBe(true)
  })

  it("unused energy is stored for next turn", () => {
    const run = setup([{ trigger: "turnEnd", scale: "energyLeft", effect: { k: "storeEnergy", n: 1 } }])
    run.combat!.energy = 2
    endTurn(run.combat!, run)
    expect(run.combat!.energy).toBe(5)
  })

  it("power boosts the next damaging card only", () => {
    const run = setup([{ trigger: "turnEnd", scale: "energyLeft", effect: { k: "empower", n: 2 } }])
    const cs = run.combat!
    cs.energy = 3
    endTurn(cs, run)
    expect(cs.empower).toBe(6)
    playCard(cs, run, card([{ k: "draw", n: 1 }]), { q: 1, r: 1 })
    expect(cs.empower).toBe(6)
    playCard(cs, run, card([{ k: "dmg", n: 4 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].hp).toBe(40)
    expect(cs.empower).toBe(0)
  })

  it("half of the remaining block is kept at turn start", () => {
    const run = setup([{ trigger: "turnStart", scale: "blockLeft", effect: { k: "block", n: 0.5 } }])
    run.combat!.hero.block = 9
    endTurn(run.combat!, run)
    expect(run.combat!.hero.block).toBe(4)
  })

  it("backstab adds damage only from behind", () => {
    const run = setup([{ trigger: "always", effect: { k: "stat", stat: "backstabBonus", n: 3 } }])
    const cs = run.combat!
    cs.enemies[0].facing = 3
    playCard(cs, run, card([{ k: "dmg", n: 5 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].hp).toBe(45)
    cs.enemies[0].facing = 0
    playCard(cs, run, card([{ k: "dmg", n: 5 }]), { q: 1, r: 1 })
    expect(cs.enemies[0].hp).toBe(37)
  })

  it("every passive template has a readable description", () => {
    for (let i = 0; i < PASSIVE_TPLS.length; i++) {
      const t = PASSIVE_TPLS[i]
      const rel = { uid: "x", name: { fr: "", en: "" }, trigger: t.trigger, aspect: t.aspect ?? "gravitics", every: t.every?.[0], scale: t.scale, cond: t.cond, effect: t.effect(new Rng(i)), rarity: t.rarity, icon: 1, family: t.family } as Passive
      for (const lang of ["fr", "en"] as const) {
        const txt = passiveText(rel, lang)
        expect(txt, JSON.stringify(rel)).not.toMatch(/undefined|NaN|\{|\}/)
      }
    }
  })

  it("survives full combats while holding every passive at once", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const run = newRun(seed * 101, newMeta())
      chooseHero(run, run.heroChoices![0])
      run.passives = PASSIVE_TPLS.map((t, i) => ({ uid: "a" + i, name: { fr: "", en: "" }, trigger: t.trigger, aspect: t.aspect ?? run.aspects[0], every: t.every?.[0], scale: t.scale, cond: t.cond, effect: t.effect(new Rng(i)), rarity: t.rarity, icon: 1, family: t.family }) as Passive)
      enterDoor(run, Math.max(0, run.doors.findIndex((d) => d.type === "combat")))
      const cs = run.combat!
      for (let turn = 0; turn < 30 && cs.phase === "player"; turn++) {
        for (const c of [...cs.hand]) {
          if (cs.phase !== "player") break
          if (cardCost(cs, run, c) > cs.energy) continue
          const self = c.target.kind === "self" || c.target.kind === "nova"
          const t = self ? null : validTargets(cs, c).find((h) => affectedCells(cs, c, h).length) ?? validTargets(cs, c)[0]
          if (!self && !t) continue
          playCard(cs, run, c, t ?? null)
        }
        if (cs.phase === "player") endTurn(cs, run)
        expect(cs.hand.length).toBeLessThanOrEqual(10)
        expect(Number.isFinite(cs.energy)).toBe(true)
      }
    }
  })
})

import { freeRewardsLeft, takeAllFree } from "../src/game/run"
import { generateConsumable } from "../src/gen/items"

describe("take all rewards", () => {
  it("takes gold, a single passive and a consumable, but never cards or a passive choice", () => {
    const run = newRun(1, newMeta())
    chooseHero(run, run.heroChoices![0])
    run.consumables = []
    const rel = (u: string) => ({ uid: u, name: { fr: "", en: "" }, trigger: "kill", effect: { k: "heal", n: 2 }, rarity: "common", icon: 1, family: "core" }) as Passive
    run.reward = { cards: [card([{ k: "dmg", n: 1 }])], passives: [rel("a")], gold: 20, consumable: generateConsumable(new Rng(3), "k1") }
    const gold = run.gold
    expect(freeRewardsLeft(run)).toBe(3)
    expect(takeAllFree(run)).toBe(3)
    expect(run.gold).toBe(gold + 20)
    expect(run.passives.some((r) => r.uid === "a")).toBe(true)
    expect(run.consumables.length).toBe(1)
    expect(run.reward.cardTaken).toBeFalsy()
    expect(freeRewardsLeft(run)).toBe(0)
    run.reward = { cards: [], passives: [rel("b"), rel("c")], gold: 0 }
    expect(freeRewardsLeft(run)).toBe(0)
    expect(takeAllFree(run)).toBe(0)
  })
})

import { generateCard } from "../src/gen/cards"
import { ALL_TAGS, cardHasTag, tagLabel } from "../src/game/tags"
import { cardText } from "../src/game/text"

describe("targeted draw", () => {
  const blockCard = (): Card => ({ ...card([{ k: "block", n: 5 }]), target: { kind: "self" }, kind: "skill" })
  const tutor = (tag: string, n = 1): Card => ({ ...card([{ k: "tutor", n, tag }]), target: { kind: "self" }, kind: "skill" })

  it("pulls a matching card from the draw pile first, then the discard, then draws normally", () => {
    const run = setup([])
    const cs = run.combat!
    const b1 = blockCard()
    const b2 = blockCard()
    const other = card([{ k: "dmg", n: 3 }])
    const filler = card([{ k: "dmg", n: 2 }])
    cs.draw = [b1, other, filler]
    cs.discard = [b2]
    cs.hand = []
    playCard(cs, run, tutor("fx:block", 3), null)
    expect(cs.hand.map((c) => c.uid)).toEqual([b1.uid, b2.uid, filler.uid])
  })

  it("every tag has a label and a generated tutor card always targets something in the deck", () => {
    for (const tag of ALL_TAGS) for (const lang of ["fr", "en"] as const) expect(tagLabel(tag, lang)).not.toMatch(/undefined|:/)
    const run = newRun(5, newMeta())
    chooseHero(run, run.heroChoices![0])
    let seen = 0
    for (let i = 0; i < 400; i++) {
      const c = generateCard(new Rng(i), { uid: "t", tpl: "tut", deck: run.deck, tpls: [{ id: "tut", aspect: "neutral", kind: "skill", costs: [0, 1], target: { kind: "self" }, fx: [{ s: "tutor", w: 1, min: 1, max: 2 }] }] })
      const t = c.effects.find((e) => e.k === "tutor")
      expect(t).toBeTruthy()
      if (t && t.k === "tutor") {
        expect(run.deck.some((d) => cardHasTag(d, t.tag))).toBe(true)
        expect(cardText(c, "fr")).toMatch(/Pioche \d/)
        seen++
      }
    }
    expect(seen).toBe(400)
  })
})

describe("composed passives", () => {
  it("are varied, valued at least 1 and always read cleanly", async () => {
    const { generatePassive: generatePassive } = await import("../src/gen/items")
    const { passiveText: passiveText } = await import("../src/game/text")
    const seen = new Set<string>()
    for (let i = 0; i < 400; i++) {
      const r = generatePassive(new Rng(i), { uid: "r", aspects: ["plasma", "robotics"], families: [] })
      for (const l of ["fr", "en"] as const) expect(passiveText(r, l)).not.toMatch(/undefined|\{|NaN/)
      if ("n" in r.effect) expect(r.effect.n).toBeGreaterThan(0)
      seen.add(`${r.trigger}:${r.effect.k}`)
    }
    expect(seen.size).toBeGreaterThan(60)
  })
})

describe("move bonuses are epic only", () => {
  it("never puts an extra move on a common or rare passive", async () => {
    const { generatePassive: generatePassive } = await import("../src/gen/items")
    const { Rng } = await import("../src/engine/rng")
    for (let i = 0; i < 3000; i++) {
      const r = generatePassive(new Rng(i), { uid: "r" + i, aspects: ["gravitics", "chrono", "frequency"], families: [] })
      const moves = r.effect.k === "moves" || (r.effect.k === "stat" && r.effect.stat === "freeMoves")
      if (moves) expect(r.rarity).toBe("epic")
      if (r.effect.k === "moves") expect(r.effect.n).toBe(1)
    }
  })
})

describe("hasty move passive", () => {
  it("gives one more move and each move advances the timing gauge", async () => {
    const { freeMove } = await import("../src/game/combat")
    const run = setup([{ effect: { k: "stat", stat: "hasteMoves", n: 1 } }])
    const cs = run.combat!
    endTurn(cs, run)
    expect(cs.freeMoves).toBe(2)
    const ev = freeMove(cs, run, { q: 0, r: 2 })
    expect(ev.some((e) => e.t === "gauge" || e.t === "retarget")).toBe(true)
    expect(cs.freeMoves).toBe(1)
  })
})

describe("passive keyword help", () => {
  it("explains the reaction trigger", async () => {
    const { passiveHelp: passiveHelp } = await import("../src/game/text")
    const rel = { uid: "x", name: { fr: "", en: "" }, trigger: "reaction", effect: { k: "block", n: 2 }, rarity: "common", icon: 1, family: "core" } as Passive
    const help = passiveHelp(rel)
    expect(help.some((h) => h.fr.startsWith("Réaction") && h.en.startsWith("Reaction"))).toBe(true)
  })
})

describe("move cards are epic only", () => {
  it("never puts an extra move on a common or rare card and never more than one", async () => {
    const { generateCard, upgradeCard } = await import("../src/gen/cards")
    const { composeTemplates } = await import("../src/gen/cards")
    let seen = 0
    for (let seed = 1; seed <= 30; seed++) {
      const tpls = composeTemplates(new Rng(seed), ["neutral"], () => true)
      for (let i = 0; i < 300; i++) {
        const rarity = (["common", "rare", "epic"] as const)[i % 3]
        const c = generateCard(new Rng(seed * 1000 + i), { uid: "c" + i, aspect: "neutral", rarity, tpls })
        const mv = c.effects.find((e) => e.k === "move")
        if (!mv || mv.k !== "move") continue
        seen++
        expect(c.rarity).toBe("epic")
        expect(mv.n).toBe(1)
        const up = upgradeCard(c).effects.find((e) => e.k === "move")
        expect(up && up.k === "move" ? up.n : 0).toBe(1)
      }
    }
    expect(seen).toBeGreaterThan(0)
  })
})

describe("summon cards only summon", () => {
  it("never adds another effect to a summon or crystal card", async () => {
    const { generateCard, composeTemplates } = await import("../src/gen/cards")
    let seen = 0
    for (let seed = 1; seed <= 20; seed++) {
      const aspects = ["robotics", "refraction", "plasma", "chrono"] as const
      const tpls = composeTemplates(new Rng(seed), [...aspects], () => true)
      for (let i = 0; i < 200; i++) {
        const rarity = (["common", "rare", "epic"] as const)[i % 3]
        const multi = i % 2 === 0
        const c = generateCard(new Rng(seed * 1000 + i), multi ? { uid: "c" + i, rarity, tpls, aspects: [aspects[i % 4], aspects[(i + 1) % 4]] } : { uid: "c" + i, aspect: aspects[i % 4], rarity, tpls })
        if (!c.effects.some((e) => e.k === "summon" || e.k === "crystal")) continue
        seen++
        if (c.effects.length !== 1) throw new Error(JSON.stringify(c))
      }
    }
    expect(seen).toBeGreaterThan(0)
  })
})
