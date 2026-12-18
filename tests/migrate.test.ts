import { describe, expect, it } from "vitest"
import { migrateDeep } from "../src/engine/save"
import { renameIds, renameUnlock } from "../src/engine/migrate"

const oldCard = (k: string, extra: object = {}) => ({ uid: "c" + k, tpl: k, aspect: "moon", cost: 1, rarity: "common", kind: "skill", target: { kind: "self" }, effects: [{ k, n: 2 }], icon: 1, ...extra })
const oldRelic = { uid: "r1", name: { fr: "x", en: "x" }, rarity: "rare", icon: 1, family: "eye", aspect: "eye", trigger: "charmed", effect: { k: "afflict", status: "mark", n: 2 } }

describe("save migration to the new ids", () => {
  it("renames lineages, effects, passives and combat state in an old run", () => {
    const snapshot = JSON.stringify({ cs: { cells: { "0,0": { q: 0, r: 0, t: "seed", deco: 0 } }, hero: { id: "h", pos: { q: 0, r: 0 }, hp: 5, root: 1 }, units: [], wrath: 3, perks: ["thunder"] } })
    const run = {
      aspects: ["moon", "chance"],
      archetypes: ["moon"],
      deck: [oldCard("silver", { ghost: true }), oldCard("dice"), { ...oldCard("flip"), effects: [{ k: "flip", heads: { k: "block", n: 3 }, tails: { k: "draw", n: 1 } }] }],
      relics: [oldRelic, { ...oldRelic, uid: "r2", family: "core", trigger: "passive", effect: { k: "feast", n: 1 } }],
      reward: { cards: [], relics: [oldRelic], gold: 0, relicTaken: true },
      shop: [{ kind: "relic", price: 100, relic: oldRelic }],
      event: { choices: [{ id: "relic" }, { id: "stoke" }] },
      cardTpls: [{ id: "moon-1-42", aspect: "moon", fx: [{ s: "moonward", w: 1 }, { fixed: { k: "eclipse" } }] }],
      bestiary: [{ species: [{ traits: ["veiled", "swift"] }] }],
      unlocked: ["aspect:moon", "fx:silver", "relic:ghostPlayed", "terrain:ember", "trait:veiled", "card:shadowstep", "fx:summon:grapple"],
      newUnlocks: ["fx:runefire"],
      combat: {
        cells: { "1,0": { q: 1, r: 0, t: "ember", deco: 0 }, "2,0": { q: 2, r: 0, t: "void", deco: 0 } },
        hero: { id: "h", pos: { q: 0, r: 0 }, hp: 10, ghost: { q: 1, r: 1 } },
        units: [{ id: "e1", pos: { q: 1, r: 0 }, hp: 4, mark: 2, charm: 1, revealed: true, intent: { k: "rewind", n: 2 } }],
        hand: [oldCard("mark", { ghost: true })],
        moonOff: 1, veil: 2, loaded: true, runes: ["fire"], feast: 3, accords: ["moon+chance"],
        perks: ["moon", "chance"], tyrant: "ember", aspectCounts: { moon: 2 }, turnAspects: { chance: 1 },
        relicCounters: { r1: 2 }, stolen: { relic: oldRelic },
        snapshot,
      },
    }
    migrateDeep(run)
    const r = run as unknown as Record<string, any>
    expect(r.aspects).toEqual(["terraforming", "quantum"])
    expect(r.archetypes).toEqual(["terraforming"])
    expect(r.deck[0]).toMatchObject({ tpl: "geostrike", aspect: "terraforming", temporal: true, effects: [{ k: "geostrike", n: 2 }] })
    expect(r.deck[0].ghost).toBeUndefined()
    expect(r.deck[1].effects[0].k).toBe("impulse")
    expect(r.deck[2].effects[0]).toEqual({ k: "superpose", up: { k: "block", n: 3 }, down: { k: "draw", n: 1 } })
    expect(r.relics).toBeUndefined()
    expect(r.passives[0]).toMatchObject({ family: "psionics", aspect: "psionics", trigger: "hijacked", effect: { k: "afflict", status: "lockon", n: 2 } })
    expect(r.passives[1]).toMatchObject({ family: "core", trigger: "always", effect: { k: "absorb", n: 1 } })
    expect(r.reward).toMatchObject({ passives: [{ trigger: "hijacked" }], passiveTaken: true })
    expect(r.shop[0]).toMatchObject({ kind: "passive", passive: { family: "psionics" } })
    expect(r.event.choices.map((c: { id: string }) => c.id)).toEqual(["passive", "stoke"])
    expect(r.cardTpls[0]).toEqual({ id: "terraforming-1-42", aspect: "terraforming", fx: [{ s: "block", w: 1 }] })
    expect(r.bestiary[0].species[0].traits).toEqual(["jammed", "swift"])
    expect(r.unlocked).toEqual(["aspect:terraforming", "fx:geostrike", "passive:temporalPlayed", "terrain:plasma", "trait:jammed", "card:phasestep", "fx:summon:grapple"])
    expect(r.newUnlocks).toEqual(["fx:vectorfire"])
    const cs = r.combat
    expect(cs.cells["1,0"].t).toBe("plasma")
    expect(cs.cells["2,0"].t).toBe("void")
    expect(cs.hero.ghost).toEqual({ q: 1, r: 1 })
    expect(cs.units[0]).toMatchObject({ lockon: 2, hijack: 1, decrypted: true, intent: { k: "rewind", n: 2 } })
    expect(cs.hand[0]).toMatchObject({ temporal: true, tpl: "lockon", effects: [{ k: "lockon", n: 2 }] })
    expect(cs).toMatchObject({ cloak: 2, observed: true, vectors: ["fire"], absorb: 3, synergies: ["terraforming+quantum"] })
    expect(cs).toMatchObject({ perks: ["terraforming", "quantum"], tyrant: "plasma", aspectCounts: { terraforming: 2 }, turnAspects: { quantum: 1 } })
    expect(cs.passiveCounters).toEqual({ r1: 2 })
    expect(cs.stolen.passive.trigger).toBe("hijacked")
    const snap = JSON.parse(cs.snapshot).cs
    expect(snap.cells["0,0"].t).toBe("spore")
    expect(snap.hero.snare).toBe(1)
    expect(snap.escalation).toBe(3)
    expect(snap.perks).toEqual(["ionics"])
    const again = JSON.stringify(run)
    migrateDeep(run)
    expect(JSON.stringify(run)).toBe(again)
  })

  it("renames meta unlocks and pantheon heroes", () => {
    const meta = {
      unlocked: ["aspect:rune", "aspect:quake", "fx:wrath", "relic:charmed", "feat:x", "family:collision"],
      nextReveal: "fx:syncopate",
      nextTrophy: "relic:ghostPlayed",
      pantheon: [{ aspects: ["frost", "aim"], deck: [oldCard("icelance")], relics: [oldRelic] }],
    }
    migrateDeep(meta)
    const m = meta as unknown as Record<string, any>
    expect(m.unlocked).toEqual(["aspect:matrix", "aspect:tectonics", "fx:escalate", "passive:hijacked", "feat:x", "family:collision"])
    expect(m.nextReveal).toBe("fx:dephase")
    expect(m.nextTrophy).toBe("passive:temporalPlayed")
    expect(m.pantheon[0]).toMatchObject({ aspects: ["cryogenics", "ballistics"], deck: [{ tpl: "cryolance", effects: [{ k: "cryolance", n: 2 }] }], passives: [{ trigger: "hijacked" }] })
  })

  it("migrates coolant ids and the old reactor lineage", () => {
    const card = (effects: object[]) => ({ uid: "c", tpl: "x", aspect: "reactor", cost: 1, rarity: "common", kind: "skill", target: { kind: "self" }, effects, icon: 1 })
    const run = {
      aspects: ["reactor"],
      deck: [card([{ k: "salvo", n: 3 }]), card([{ k: "blackout" }, { k: "block", n: 2 }]), card([{ k: "blackout" }]), card([{ k: "coldshield", n: 4 }]), card([{ k: "drown", n: 2 }, { k: "flood" }, { k: "vectorwater", n: 1 }]), card([{ k: "summon", auto: "spring", n: 1 }])],
      cardTpls: [{ id: "summon:spring", aspect: "hydraulics", fx: [{ s: "summon", w: 1, auto: "spring" }] }],
      unlocked: ["aspect:reactor", "fx:blackout", "fx:summon:spring", "terrain:water", "fx:drown"],
      combat: { cells: { "0,0": { q: 0, r: 0, t: "water", deco: 0 } }, hero: { id: "h", pos: { q: 0, r: 0 }, hp: 5 }, allies: [{ id: "a", pos: { q: 1, r: 0 }, hp: 3, auto: "spring" }], reactorOff: 2, vectors: ["water", "fire"], perks: ["reactor"] },
    }
    migrateDeep(run)
    const r = run as unknown as Record<string, any>
    expect(r.aspects).toEqual(["terraforming"])
    expect(r.deck.map((c: { effects: unknown[] }) => c.effects)).toEqual([
      [{ k: "geostrike", n: 3 }],
      [{ k: "block", n: 2 }],
      [{ k: "block", n: 4 }],
      [{ k: "block", n: 4 }],
      [{ k: "immerse", n: 2 }, { k: "spill" }, { k: "vectorcoolant", n: 1 }],
      [{ k: "summon", auto: "leak", n: 1 }],
    ])
    expect(r.cardTpls[0]).toEqual({ id: "summon:leak", aspect: "hydraulics", fx: [{ s: "summon", w: 1, auto: "leak" }] })
    expect(r.unlocked).toEqual(["aspect:terraforming", "fx:pulsar", "fx:summon:leak", "terrain:coolant", "fx:immerse"])
    expect(r.combat.cells["0,0"].t).toBe("coolant")
    expect(r.combat.allies[0].auto).toBe("leak")
    expect(r.combat.reactorOff).toBeUndefined()
    expect(r.combat.vectors).toEqual(["coolant", "fire"])
    expect(r.combat.perks).toEqual(["terraforming"])
  })

  it("maps every old unlock namespace", () => {
    expect(renameUnlock("card:frost")).toBe("card:cryoray")
    expect(renameUnlock("card:quake")).toBe("card:seism")
    expect(renameUnlock("aspect:void")).toBe("aspect:gravitics")
    expect(renameUnlock("hero:triple")).toBe("hero:triple")
  })
})

describe("dephase cards", () => {
  it("a defense card carrying dephase becomes a dephase jump", () => {
    const c = { uid: "x", tpl: "t", kind: "skill", target: { kind: "self" }, effects: [{ k: "block", n: 5 }, { k: "syncopate" }] }
    renameIds({ deck: [c] })
    expect(c.target).toEqual({ kind: "blink", range: 0 })
    expect(c.effects[0]).toEqual({ k: "dephase" })
    expect(c.kind).toBe("move")
  })
})

describe("dissolve cards", () => {
  it("merges the old dissolve + damage pair into Dissolve X", () => {
    const c = { uid: "y", tpl: "t", kind: "attack", target: { kind: "adjacent" }, effects: [{ k: "dissolve" }, { k: "dmg", n: 5 }] as { k: string; n?: number }[] }
    renameIds({ deck: [c] })
    expect(c.effects).toEqual([{ k: "dissolve", n: 5 }])
  })
})

describe("spill merge", () => {
  it("merges legacy spill + dmg into Leak X / Coolant shell X", () => {
    const run = { deck: [{ target: { kind: "cell", radius: 1 }, effects: [{ k: "spill" }, { k: "dmg", n: 3 }, { k: "block", n: 2 }] }, { target: { kind: "nova" }, effects: [{ k: "spill" }] }], tpls: [{ fx: [{ fixed: { k: "spill" } }, { s: "dmg", w: 1, min: 0 }] }] }
    migrateDeep(run)
    expect(run.deck[0].effects).toEqual([{ k: "coolshell", n: 3 }, { k: "block", n: 2 }])
    expect(run.deck[1].effects).toEqual([{ k: "spill", n: 0 }])
    expect(run.tpls[0].fx).toEqual([{ s: "coolshell", w: 1 }])
  })
})
