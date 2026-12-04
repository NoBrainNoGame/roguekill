import { dist, key } from "../src/engine/hex"
import { affectedCells, cardCost, dangerMap, endTurn, freeMove, freeMoveTargets, playCard, useConsumable, validTargets } from "../src/game/combat"
import { cardNeeds } from "../src/game/synergy"
import { fxIdsOfCard } from "../src/gen/cards"
import type { Card, CombatState, RunState, Unit } from "../src/game/types"
import type { Hex } from "../src/engine/hex"

export interface FxStat {
  inHand: number
  played: number
  gain: number
}

export interface NeedStat {
  played: number
  met: number
}

export interface Telemetry {
  fx: Record<string, FxStat>
  needs: Record<string, NeedStat>
  plays: number
  ownPlays: number
  turns: number
  candidates: number
}

export const newTelemetry = (): Telemetry => ({ fx: {}, needs: {}, plays: 0, ownPlays: 0, turns: 0, candidates: 0 })

const STATUS_W: Partial<Record<keyof Unit, number>> = { burn: 1.3, bleed: 1.1, corrode: 1.0, fracture: 0.9, mark: 0.8, chill: 1.5, root: 1.5 }

function enemyValue(u: Unit): number {
  if (u.illusion) return 0
  let v = u.hp + u.block * 0.6 + 18
  for (const [k, w] of Object.entries(STATUS_W)) v -= Math.min(u.hp, ((u[k as keyof Unit] as number) ?? 0) * w!)
  if (u.stun > 0) v -= 6 + Math.min(u.hp, 10)
  if ((u.charm ?? 0) > 0) v -= 10 + u.hp * 0.5
  return Math.max(0, v)
}

function threatAt(cs: CombatState, h: Hex): number {
  return dangerMap(cs).get(key(h))?.dmg ?? 0
}

const LOOK = Number(process.env.SIM_LOOK ?? 0)
const HPW = Number(process.env.SIM_HPW ?? 1.4)
const NEAR = Number(process.env.SIM_NEAR ?? 1.5)

export function evaluate(cs: CombatState): number {
  if (cs.phase === "won") return 1e6 + cs.hero.hp * 10
  if (cs.phase === "lost") return -1e6
  let s = 0
  for (const e of cs.enemies) s -= enemyValue(e) * (e.core || e.leader ? 1.3 : 1)
  const threat = threatAt(cs, cs.hero.pos)
  const blocked = Math.min(cs.hero.block, threat)
  s += (cs.hero.hp - Math.max(0, threat - cs.hero.block)) * HPW + blocked * 0.3 + Math.max(0, cs.hero.block - threat) * 0.15
  for (const a of cs.allies ?? []) s += 4 + a.hp * 0.4
  s += (cs.veil ?? 0) * 2
  if (cs.enemies.length) {
    const near = Math.min(...cs.enemies.filter((e) => !e.illusion).map((e) => dist(e.pos, cs.hero.pos)).concat([9]))
    s -= near * NEAR
  }
  return s
}

type Action = { kind: "card"; uid: string; target: Hex | null } | { kind: "move"; to: Hex } | { kind: "item"; uid: string; target: Hex | null }

function apply(run: RunState, a: Action): boolean {
  const cs = run.combat!
  if (a.kind === "move") {
    freeMove(cs, run, a.to)
    return true
  }
  if (a.kind === "item") {
    useConsumable(cs, run, a.uid, a.target)
    return true
  }
  const card = cs.hand.find((c) => c.uid === a.uid)
  if (!card) return false
  return playCard(cs, run, card, a.target).length > 0
}

function sampleTargets(ts: Hex[], cs: CombatState, card: Card, cap: number): Hex[] {
  if (ts.length <= cap) return ts
  const hitting = ts.filter((t) => affectedCells(cs, card, t).some((h) => cs.enemies.some((e) => key(e.pos) === key(h))))
  const rest = ts.filter((t) => !hitting.includes(t)).sort((a, b) => dist(a, cs.hero.pos) - dist(b, cs.hero.pos))
  const out = hitting.slice(0, cap)
  const stride = Math.max(1, Math.floor(rest.length / Math.max(1, cap - out.length)))
  for (let i = 0; i < rest.length && out.length < cap; i += stride) out.push(rest[i])
  return out
}

function candidates(run: RunState, useItems: boolean): Action[] {
  const cs = run.combat!
  const out: Action[] = []
  const seen = new Set<string>()
  for (const card of cs.hand) {
    const sig = JSON.stringify([card.tpl, card.effects, card.target, card.upgraded])
    if (seen.has(sig)) continue
    seen.add(sig)
    if (cardCost(cs, run, card) > cs.energy) continue
    const ts = validTargets(cs, card)
    if (!ts.length) continue
    const self = card.target.kind === "self" || card.target.kind === "nova"
    if (self) out.push({ kind: "card", uid: card.uid, target: null })
    else for (const t of sampleTargets(ts, cs, card, 14)) out.push({ kind: "card", uid: card.uid, target: t })
  }
  for (const to of freeMoveTargets(cs)) out.push({ kind: "move", to })
  if (useItems) for (const k of run.consumables) {
    const ts = validTargets(cs, k.card)
    if (k.card.target.kind === "self" || k.card.target.kind === "nova") out.push({ kind: "item", uid: k.uid, target: null })
    else for (const t of sampleTargets(ts, cs, k.card, 6)) out.push({ kind: "item", uid: k.uid, target: t })
  }
  return out
}

function needMet(cs: CombatState, card: Card, target: Hex | null, need: string): boolean {
  const cells = target ? affectedCells(cs, card, target).map(key) : [key(cs.hero.pos)]
  const units = cs.enemies.filter((e) => cells.includes(key(e.pos)))
  const anyTerrain = (t: string) => Object.values(cs.cells).some((c) => c.t === t)
  switch (need) {
    case "burn": return units.some((u) => u.burn > 0) || cs.enemies.some((u) => u.burn > 0)
    case "fracture": return units.some((u) => u.fracture > 0)
    case "crystal": return anyTerrain("crystal")
    case "seed": return anyTerrain("seed")
    case "water": return anyTerrain("water")
    case "veil": return (cs.veil ?? 0) > 0
    case "ally": return (cs.allies ?? []).length > 0
  }
  return true
}

export function playTurn(run: RunState, tel: Telemetry, aspect: string, bossFight: boolean): void {
  const cs0 = run.combat!
  tel.turns++
  for (const c of cs0.hand) for (const f of new Set(fxIdsOfCard(c))) (tel.fx[f] ??= { inHand: 0, played: 0, gain: 0 }).inHand++
  let guard = 0
  while (run.combat!.phase === "player" && guard++ < 25) {
    const cs = run.combat!
    const useItems = bossFight || cs.hero.hp < cs.hero.maxHp * 0.4
    const acts = candidates(run, useItems)
    tel.candidates += acts.length
    const quick: { a: Action; v: number }[] = []
    for (const a of acts) {
      const sim = structuredClone(run)
      if (!apply(sim, a)) continue
      quick.push({ a, v: evaluate(sim.combat!) - (a.kind === "item" ? 4 : 0) })
    }
    quick.sort((x, y) => y.v - x.v)
    const deep = (a: Action | null): number => {
      const sim = structuredClone(run)
      if (a && !apply(sim, a)) return -Infinity
      if (sim.combat!.phase === "player") endTurn(sim.combat!, sim)
      return evaluate(sim.combat!) - (a?.kind === "item" ? 4 : 0) - (a?.kind === "move" ? 0.3 : 0)
    }
    const stop = LOOK ? deep(null) : evaluate(cs) + 0.05
    let best: { a: Action; v: number } | null = null
    for (const q of quick.slice(0, Math.max(1, LOOK))) {
      const v = q.v >= 1e5 || !LOOK ? q.v : deep(q.a)
      if (!best || v > best.v) best = { a: q.a, v }
    }
    if (!best || best.v <= stop + 0.05) break
    const a = best.a
    if (a.kind === "card") {
      const card = cs.hand.find((c) => c.uid === a.uid)!
      for (const n of cardNeeds(card)) {
        const st = (tel.needs[n] ??= { played: 0, met: 0 })
        st.played++
        if (needMet(cs, card, a.target, n)) st.met++
      }
      tel.plays++
      if (card.aspect === aspect || card.aspects?.includes(aspect as never)) tel.ownPlays++
      for (const f of new Set(fxIdsOfCard(card))) {
        const st = (tel.fx[f] ??= { inHand: 0, played: 0, gain: 0 })
        st.played++
        st.gain += Math.min(500, best.v - stop)
      }
    }
    apply(run, a)
  }
}

export function finishTurn(run: RunState): void {
  endTurn(run.combat!, run)
}
