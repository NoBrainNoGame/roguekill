import { describe, expect, it } from "vitest"
import { dist, eq, key } from "../src/engine/hex"
import { affectedCells, cardCost, dangerMap, endTurn, freeMove, freeMoveTargets, playCard, resetTurn, unitAt, useConsumable, validTargets } from "../src/game/combat"
import { newMeta } from "../src/game/meta"
import { advance, applyPick, buyShopItem, chooseHero, enterDoor, finishArcade, loseCombat, resolveEvent, restHeal, takeRewardCard, takeRewardPassive, winCombat } from "../src/game/run"
import type { RunState } from "../src/game/types"

function checkInvariants(run: RunState) {
  const cs = run.combat!
  const seen = new Set<string>()
  for (const u of [cs.hero, ...cs.enemies]) {
    const k = key(u.pos)
    if (seen.has(k)) console.log("DUP", k, JSON.stringify([cs.hero, ...cs.enemies, ...(cs.allies ?? [])].filter((x) => key(x.pos) === k).map((x) => [x.id, x.side, x.species && cs.species[x.species]?.behaviors.join("+"), x.species && cs.species[x.species]?.traits.join("+"), x.intents.map((i) => i.k).join("+")])), "LAST", JSON.stringify((globalThis as unknown as { lastEv?: unknown[] }).lastEv?.slice(-12)))
    expect(seen.has(k), `two units on ${k}`).toBe(false)
    seen.add(k)
    expect(cs.cells[k], `unit off board ${k}`).toBeTruthy()
    if (u.side === "enemy") expect(u.hp).toBeGreaterThan(0)
    expect(u.hp).toBeLessThanOrEqual(u.maxHp)
  }
  const real = (l: { temporal?: boolean; tpl: string }[]) => l.filter((x) => !x.temporal && x.tpl !== "ulti").length
  expect(real(cs.hand) + real(cs.draw) + real(cs.discard) + real(cs.exhausted)).toBe(run.deck.length)
}

function botTurn(run: RunState): void {
  const cs = run.combat!
  let guard = 0
  while (cs.phase === "player" && guard++ < 20) {
    let played = false
    for (const card of [...cs.hand]) {
      if (cardCost(cs, run, card) > cs.energy) continue
      const targets = validTargets(cs, card)
      if (!targets.length) continue
      const scored = targets
        .map((t) => ({ t, n: affectedCells(cs, card, t).filter((h) => cs.enemies.some((e) => eq(e.pos, h))).length }))
        .sort((a, b) => b.n - a.n)
      const self = card.target.kind === "self" || card.target.kind === "nova"
      if (!self && card.kind === "attack" && scored[0].n === 0) continue
      let pick = scored[0].t
      if (card.target.kind === "blink" && cs.enemies.length) {
        const near = (h: { q: number; r: number }) => Math.min(...cs.enemies.map((e) => dist(e.pos, h)))
        pick = [...targets].sort((a, b) => Math.abs(near(a) - 1) - Math.abs(near(b) - 1))[0]
      }
      const ev = playCard(cs, run, card, self ? null : pick)
      if (ev.length) {
        played = true
        checkInvariants(run)
        break
      }
    }
    if (!played) break
  }
  if (cs.phase === "player" && run.consumables.length && cs.turn % 3 === 0) {
    const k = run.consumables[0]
    const t = validTargets(cs, k.card)[0] ?? null
    useConsumable(cs, run, k.uid, t)
  }
  if (cs.phase === "player") {
    const moves = freeMoveTargets(cs)
    if (moves.length && cs.enemies.length) {
      const danger = dangerMap(cs)
      const threat = (h: { q: number; r: number }) => danger.get(key(h))?.dmg ?? 0
      const target = [...cs.enemies].sort((a, b) => dist(a.pos, cs.hero.pos) - dist(b.pos, cs.hero.pos))[0].pos
      const here = threat(cs.hero.pos)
      moves.sort((a, b) => threat(a) * 10 + dist(a, target) - (threat(b) * 10 + dist(b, target)))
      if (threat(moves[0]) < here || (here === 0 && threat(moves[0]) === 0 && dist(moves[0], target) < dist(cs.hero.pos, target))) freeMove(cs, run, moves[0])
    }
  }
}

function playRun(seed: number): { act: number; step: number; turns: number; won: boolean } {
  const meta = newMeta()
  meta.unlocked = ["aspect:chrono", "aspect:psionics", "aspect:predation", "family:collision", "family:discord", "door:rift", "event:more"]
  const { newRun } = require_run()
  const run: RunState = newRun(seed, meta)
  chooseHero(run, run.heroChoices![seed % run.heroChoices!.length])
  let safety = 0
  while (safety++ < 400) {
    if (run.screen === "gameover") return { act: run.act, step: run.step, turns: run.stats.turns, won: false }
    if (run.screen === "victory") return { act: run.act, step: run.step, turns: run.stats.turns, won: true }
    if (run.pick) {
      applyPick(run, run.deck[0].uid)
      continue
    }
    switch (run.screen) {
      case "doors": {
        const i = run.doors.findIndex((d) => d.type === "rest" && run.hp < run.maxHp * 0.5)
        enterDoor(run, i >= 0 ? i : 0)
        break
      }
      case "combat": {
        const cs = run.combat!
        if (cs.turn === 2 && cs.resetAvailable) {
          resetTurn(run)
        }
        botTurn(run)
        const c2 = run.combat!
        if (c2.phase === "won") {
          winCombat(run)
          break
        }
        if (c2.phase === "lost") {
          loseCombat(run)
          break
        }
        ;(globalThis as unknown as { lastEv?: unknown[] }).lastEv = endTurn(c2, run).map((e) => e.t + ":" + ("id" in e ? e.id : ""))
        checkInvariantsSafe(run)
        if (c2.phase === "won") winCombat(run)
        else if (c2.phase === "lost") loseCombat(run)
        else if (c2.turn > 40) { console.log("STALL", c2.hero.pos, c2.hero.hp, c2.enemies.map((e) => [c2.species[e.species!].behaviors.join("+"), c2.species[e.species!].traits.join("+"), JSON.stringify(e.pos), e.hp, e.intents.map((i) => i.k).join("+"), e.illusion ? "ILL" : ""].join(" ")), run.deck.map((c) => c.tpl).join(",")); loseCombat(run) }
        break
      }
      case "reward":
      case "treasure": {
        const r = run.reward!
        runModule.takeGold(run)
        if (r.cards[0]) takeRewardCard(run, r.cards[0].uid)
        if (r.passives[0]) takeRewardPassive(run, r.passives[0].uid)
        if (!run.pick) advance(run)
        break
      }
      case "arcade":
        finishArcade(run, safety % 11, 10, safety % 2)
        break
      case "rest":
        restHeal(run)
        break
      case "shop":
        buyShopItem(run, 0)
        if (!run.pick) advance(run)
        break
      case "event": {
        const e = run.event!
        if (e.choices.length) {
          const c = e.choices.find((x) => !x.disabled && x.id !== "leave") ?? e.choices[e.choices.length - 1]
          resolveEvent(run, c.id)
        } else {
          if (run.reward?.cards[0]) takeRewardCard(run, run.reward.cards[0].uid)
          if (run.reward?.passives[0]) takeRewardPassive(run, run.reward.passives[0].uid)
          if (!run.pick && run.screen === "event") advance(run)
        }
        break
      }
    }
  }
  throw new Error("run did not terminate " + run.screen)
}

function checkInvariantsSafe(run: RunState) {
  if (run.combat && run.combat.phase === "player") checkInvariants(run)
}

import * as runModule from "../src/game/run"
function require_run() {
  return runModule
}

describe("simulation", () => {
  it("plays many full runs without crashing", () => {
    const results = []
    for (let s = 1; s <= 120; s++) results.push(playRun(s * 7919))
    const avgAct = results.reduce((a, r) => a + r.act + r.step / 7, 0) / results.length
    const wins = results.filter((r) => r.won).length
    const byAct = [1, 2, 3].map((a) => results.filter((r) => r.act >= a).length)
    const firstBoss = results.filter((r) => r.act >= 2 || r.won).length
    console.log("avg progress", avgAct.toFixed(2), "wins", wins, "reached act1/2/3", byAct, "beat boss1", firstBoss)
    const hist: Record<string, number> = {}
    for (const r of results) if (!r.won) hist[`${r.act}-${r.step}`] = (hist[`${r.act}-${r.step}`] ?? 0) + 1
    console.log("deaths by act-step", JSON.stringify(hist))
    expect(results.length).toBe(120)
  }, 60000)

  it("unitAt finds hero", () => {
    const run = runModule.newRun(42, newMeta())
    chooseHero(run, run.heroChoices![0])
    enterDoor(run, Math.max(0, run.doors.findIndex((d) => d.type === "combat")))
    const cs = run.combat!
    expect(unitAt(cs, cs.hero.pos)?.id).toBe("hero")
    expect(cs.hand.length).toBe(5)
    expect(cs.enemies.length).toBeGreaterThan(0)
  })

  it("lets you go back to the last reward screen until a new door is entered", () => {
    const run = runModule.newRun(42, newMeta())
    chooseHero(run, run.heroChoices![0])
    enterDoor(run, Math.max(0, run.doors.findIndex((d) => d.type === "combat")))
    run.combat!.enemies = []
    winCombat(run)
    expect(run.screen).toBe("reward")
    const reward = JSON.stringify(run.reward)
    advance(run)
    expect(run.screen).toBe("doors")
    expect(run.step).toBe(1)
    expect(runModule.goBack(run)).toBe(true)
    expect(run.screen).toBe("reward")
    expect(run.step).toBe(0)
    expect(JSON.stringify(run.reward)).toBe(reward)
    advance(run)
    enterDoor(run, 0)
    expect(run.back).toBeUndefined()
  })
})
