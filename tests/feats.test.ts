import { describe, expect, it } from "vitest"
import { resetTurn } from "../src/game/combat"
import { closeAct } from "../src/game/feats"
import { checkUnlocks, FEAT_GROUPS, newMeta, recordRun, UNLOCKS } from "../src/game/meta"
import { applyMutation } from "../src/game/mods"
import { advance, chooseHero, enterDoor, newRun, winCombat } from "../src/game/run"
import { ALL_ASPECTS, type Mutation, type RunState } from "../src/game/types"

const fresh = (): RunState => {
  const run = newRun(777, newMeta())
  chooseHero(run, run.heroChoices![0])
  return run
}
const fight = (run: RunState) => {
  enterDoor(run, Math.max(0, run.doors.findIndex((d) => d.type === "combat")))
  return run.combat!
}
const bane: Mutation = { uid: "m1", name: { fr: "x", en: "x" }, boon: null, bane: { stat: "maxHp", n: -1 }, icon: 1 }
const boon: Mutation = { uid: "m2", name: { fr: "x", en: "x" }, boon: { stat: "maxHp", n: 1 }, bane: null, icon: 1 }

describe("feats", () => {
  it("have unique ids, names and Play-compatible texts", () => {
    expect(new Set(UNLOCKS.map((u) => u.id)).size).toBe(UNLOCKS.length)
    for (const l of ["fr", "en"] as const) {
      const names = UNLOCKS.map((u) => u.name[l])
      expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([])
      for (const u of UNLOCKS) {
        expect(u.name[l]).not.toMatch(/,/)
        expect(u.cond[l]).not.toMatch(/,/)
        expect(u.name[l].length).toBeLessThanOrEqual(100)
      }
    }
    for (const u of UNLOCKS) expect(FEAT_GROUPS).toContain(u.group ?? "feat")
    expect(UNLOCKS.length).toBeLessThanOrEqual(400)
  })

  it("unlock nothing but harmless ones on an untouched lost run", () => {
    const got = recordRun(newMeta(), fresh(), false).filter((x) => x.startsWith("feat:"))
    expect(got).toEqual([])
  })

  it("count a joker even though it restores the stats", () => {
    const run = fresh()
    const cs = fight(run)
    expect(cs.snapshot).toBeTruthy()
    run.stats.damageTaken += 7
    expect(resetTurn(run)).toBe(true)
    expect(run.stats.jokers).toBe(1)
    expect(run.stats.damageTaken).toBe(0)
  })

  it("judge each act on its own damage and jokers", () => {
    const run = fresh()
    run.stats.damageTaken = 12
    run.stats.jokers = 1
    closeAct(run)
    run.act = 2
    closeAct(run)
    expect(run.stats.acts).toEqual([{ act: 1, hurt: 12, jokers: 1 }, { act: 2, hurt: 0, jokers: 0 }])
    const got = checkUnlocks(newMeta(), run)
    expect(got).toContain("feat:act:nohit")
    expect(got).toContain("feat:act:nojoker")
    expect(got).toContain("feat:act2:nomutation")
    expect(got).not.toContain("feat:act3:nohit")
  })

  it("a purged harmful mutation still breaks the clean feats, a good one only breaks the strict ones", () => {
    const dirty = fresh()
    applyMutation(dirty, bane)
    dirty.mutations = []
    const a = checkUnlocks(newMeta(), dirty, true)
    expect(a).not.toContain("feat:win:nobane")
    expect(a).not.toContain("feat:win:nomutation")
    const lucky = fresh()
    applyMutation(lucky, boon)
    const b = checkUnlocks(newMeta(), lucky, true)
    expect(b).toContain("feat:win:nobane")
    expect(b).not.toContain("feat:win:nomutation")
    const clean = checkUnlocks(newMeta(), fresh(), true)
    expect(clean).toContain("feat:win:purity")
    expect(clean).toContain("feat:win:nojoker")
  })

  it("act IV feats need the Sovereign, per lineage", () => {
    const run = fresh()
    run.aspects = ["plasma"]
    run.act = 3
    expect(checkUnlocks(newMeta(), run, true)).not.toContain("feat:act4:plasma")
    run.act = 4
    expect(checkUnlocks(newMeta(), run, false)).not.toContain("feat:act4:plasma")
    const got = checkUnlocks(newMeta(), run, true)
    expect(got).toContain("feat:act4:plasma")
    expect(got).toContain("feat:act4:solo")
    expect(got).not.toContain("feat:act4:fission")
  })

  it("add ultis, effects and encounters up across runs", () => {
    const meta = newMeta()
    for (let i = 0; i < 2; i++) {
      const run = fresh()
      run.stats.ultis = { plasma: 10 }
      run.stats.fx = { burn: 100 }
      run.stats.events = { altar: 2, arcade_maze: 5 }
      const got = recordRun(meta, run, false)
      expect(got.includes("feat:ulti:plasma")).toBe(i === 1)
      expect(got.includes("feat:fx:burn")).toBe(i === 1)
      expect(got.includes("feat:event:altar")).toBe(i === 1)
      expect(got.includes("feat:event:arcade")).toBe(i === 1)
    }
    expect(UNLOCKS.find((u) => u.id === "feat:ulti:fission")!.prog!(meta)).toEqual([0, 20])
  })

  it("complete family tree needs every lineage and a streak needs three wins", () => {
    const meta = newMeta()
    meta.unlocked = ALL_ASPECTS.slice(1).map((a) => `feat:win:${a}`)
    expect(checkUnlocks(meta, fresh(), false)).not.toContain("feat:win:alllineages")
    meta.unlocked.push(`feat:win:${ALL_ASPECTS[0]}`)
    expect(checkUnlocks(meta, fresh(), false)).toContain("feat:win:alllineages")
    const m = newMeta()
    const wins = [1, 2, 3].map(() => recordRun(m, fresh(), true).includes("feat:streak3"))
    expect(wins).toEqual([false, false, true])
  })

  it("record the fight and the act when a guardian falls", () => {
    const run = fresh()
    const cs = fight(run)
    run.currentDoor = { ...run.currentDoor!, type: "boss" }
    cs.kind = "boss"
    cs.turn = 3
    cs.phase = "won"
    winCombat(run)
    expect(run.stats.bossFlawless).toBe(1)
    expect(run.stats.bossFastest).toBe(3)
    while (run.act === 1) advance(run)
    expect(run.stats.acts?.map((a) => a.act)).toEqual([1])
  })
})
