import { dist, key, neighbors } from "../src/engine/hex"
import { affectedCells, cardCost, dangerMap, endTurn, freeMove, freeMoveTargets, inWormhole, playCard, ultiProgress, useConsumable, validTargets } from "../src/game/combat"
import { cardNeeds } from "../src/game/synergy"
import { fxIdsOfCard } from "../src/gen/cards"
import type { Aspect, Card, CombatState, RunState, Unit } from "../src/game/types"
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
  ultiGiven: number
  ultiPlayed: number
  combats: number
  syn: Record<string, number>
}

export const newTelemetry = (): Telemetry => ({ fx: {}, needs: {}, plays: 0, ownPlays: 0, turns: 0, candidates: 0, ultiGiven: 0, ultiPlayed: 0, combats: 0, syn: {} })

const STATUS_W: [keyof Unit, number][] = [["burn", 1.3], ["bleed", 1.1], ["corrode", 1.0], ["fracture", 0.9], ["lockon", 0.8], ["chill", 1.2], ["snare", 1.0]]

function enemyValue(u: Unit): number {
  if (u.illusion || u.mine) return 0
  let v = u.hp + u.block * 0.6 + 18
  for (const [k, w] of STATUS_W) v -= Math.min(u.hp, ((u[k] as number | undefined) ?? 0) * w)
  if (u.stun > 0) v -= 6 + Math.min(u.hp, 10)
  if ((u.hijack ?? 0) > 0) v -= 8 + u.hp * 0.4
  return Math.max(0, v)
}

const LOOK = Number(process.env.SIM_LOOK ?? 3)
const HPW = Number(process.env.SIM_HPW ?? 1.4)
const NEAR = Number(process.env.SIM_NEAR ?? 1.5)
const SMART = process.env.SIM_DUMB !== "1"

const has = (cs: CombatState, a: Aspect) => !!cs.perks?.includes(a)

function adjacentEnemies(cs: CombatState, h: Hex): number {
  const ks = new Set(neighbors(h).map(key))
  return cs.enemies.filter((e) => e.hp > 0 && ks.has(key(e.pos))).length
}

export function lineageValue(cs: CombatState): number {
  if (!SMART) return 0
  let s = 0
  s += (cs.charge ?? 0) * (has(cs, "ionics") ? 1.8 : 0.6)
  s += (cs.empower ?? 0) * 0.9
  s += (cs.absorb ?? 0) * 2.5
  s += (cs.focus ? 3 : 0) * (has(cs, "photonics") ? 1.5 : 1)
  s += (cs.cloak ?? 0) * (has(cs, "stealth") ? 3.5 : 1.5)
  if (cs.observed) s += 3
  for (const cl of Object.values(cs.cells)) {
    if (cl.t === "floor") continue
    const adj = adjacentEnemies(cs, cl)
    if (cl.t === "crystal") s += adj * (has(cs, "refraction") ? 3 : 1.5) + (has(cs, "refraction") ? 1 : 0)
    else if (cl.t === "spore") s += 1.5 + (cl.g ?? 0) * 1.5 + adj * (has(cs, "biotech") ? 1.5 : 0.8)
    else if (cl.t === "bomb") s += adj * 2.5
    else if (cl.t === "trap") s += 2
    else if (cl.t === "sanctum") s += 1.5
    else if (cl.t === "prism") s += has(cs, "photonics") ? 3 : 1
    if (has(cs, "terraforming") && cl.t !== "void" && cl.t !== "rock") s += adj * 1.2
  }
  for (const a of cs.allies ?? []) if (a.hp > 0) s += (4 + a.hp * 0.4) * (has(cs, "robotics") ? 1.5 : 1)
  for (const p of ultiProgress(cs)) s += (p.n / p.goal) * 14
  if (cs.hand.some((c) => c.tpl === "ulti")) s += ultiReserve(cs)
  return s
}

export function ultiReserve(cs: CombatState): number {
  const boss = cs.enemies.some((e) => cs.species[e.species ?? ""]?.tier === "boss")
  const low = cs.hero.hp < cs.hero.maxHp * 0.35
  const foes = cs.enemies.filter((e) => !e.illusion && !e.mine && e.hp > 0).length
  if (low) return 4
  if (boss) return 8
  return foes >= 3 ? 10 : 16
}

export function evaluate(cs: CombatState): number {
  if (cs.phase === "won") return 1e6 + cs.hero.hp * 10
  if (cs.phase === "lost") return -1e6
  let s = 0
  for (const e of cs.enemies) s -= enemyValue(e) * (e.core || e.leader ? 1.3 : 1)
  const threat = dangerMap(cs).get(key(cs.hero.pos))?.dmg ?? 0
  const blocked = Math.min(cs.hero.block, threat)
  s += (cs.hero.hp - Math.max(0, threat - cs.hero.block)) * HPW + blocked * 0.3 + Math.max(0, cs.hero.block - threat) * 0.15
  if (!SMART) for (const a of cs.allies ?? []) s += 4 + a.hp * 0.4
  s += lineageValue(cs)
  const live = cs.enemies.filter((e) => !e.illusion && !e.mine && e.hp > 0)
  if (live.length) {
    const near = Math.min(...live.map((e) => dist(e.pos, cs.hero.pos)))
    const ideal = SMART && has(cs, "ballistics") ? Number(process.env.SIM_BALLI ?? 1) : 1
    s -= Math.abs(near - ideal) * NEAR
  }
  return s
}

type Action = { kind: "card"; uid: string; target: Hex | null } | { kind: "move"; to: Hex } | { kind: "item"; uid: string; target: Hex | null }

function apply(run: RunState, a: Action): boolean {
  const cs = run.combat!
  if (a.kind === "move") return freeMove(cs, run, a.to).length > 0
  if (a.kind === "item") return useConsumable(cs, run, a.uid, a.target).length > 0
  const card = cs.hand.find((c) => c.uid === a.uid)
  if (!card) return false
  return playCard(cs, run, card, a.target).length > 0
}

function sampleTargets(ts: Hex[], cs: CombatState, card: Card, cap: number): Hex[] {
  if (ts.length <= cap) return ts
  const enemyAt = new Set(cs.enemies.map((e) => key(e.pos)))
  const scored = ts.map((t) => ({ t, n: affectedCells(cs, card, t).filter((h) => enemyAt.has(key(h))).length }))
  const hitting = scored.filter((x) => x.n > 0).sort((a, b) => b.n - a.n).map((x) => x.t)
  const rest = scored.filter((x) => x.n === 0).map((x) => x.t)
  if (SMART) rest.sort((a, b) => Math.min(...cs.enemies.map((e) => dist(e.pos, a)), 9) - Math.min(...cs.enemies.map((e) => dist(e.pos, b)), 9))
  else rest.sort((a, b) => dist(a, cs.hero.pos) - dist(b, cs.hero.pos))
  const out = hitting.slice(0, cap)
  const stride = Math.max(1, Math.floor(rest.length / Math.max(1, cap - out.length)))
  for (let i = 0; i < rest.length && out.length < cap; i += stride) out.push(rest[i])
  return out
}

function candidates(run: RunState, useItems: boolean): Action[] {
  const cs = run.combat!
  if (inWormhole(cs)) return freeMoveTargets(cs).map((to) => ({ kind: "move", to }))
  const out: Action[] = []
  const seen = new Set<string>()
  for (const card of cs.hand) {
    const sig = JSON.stringify([card.tpl, card.effects, card.target, card.upgraded, card.temporal])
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
    case "spore": return anyTerrain("spore")
    case "coolant": return anyTerrain("coolant")
    case "terrain": return Object.values(cs.cells).some((c) => c.t !== "floor")
    case "cloak": return (cs.cloak ?? 0) > 0 || !!cs.ambushReady
    case "ally": return (cs.allies ?? []).length > 0
  }
  return true
}

const penalty = (a: Action | null) => (a?.kind === "item" ? 4 : 0) + (a?.kind === "move" ? 0.3 : 0)

export function playTurn(run: RunState, tel: Telemetry, aspects: readonly string[], bossFight: boolean): void {
  const cs0 = run.combat!
  tel.turns++
  for (const c of cs0.hand) for (const f of new Set(fxIdsOfCard(c))) (tel.fx[f] ??= { inHand: 0, played: 0, gain: 0 }).inHand++
  let guard = 0
  while (run.combat!.phase === "player" && guard++ < 30) {
    const cs = run.combat!
    const worm = inWormhole(cs)
    const useItems = bossFight || cs.hero.hp < cs.hero.maxHp * 0.4
    const acts = candidates(run, useItems)
    tel.candidates += acts.length
    const quick: { a: Action; v: number }[] = []
    for (const a of acts) {
      const sim = structuredClone(run)
      if (!apply(sim, a)) continue
      quick.push({ a, v: evaluate(sim.combat!) - penalty(a) })
    }
    quick.sort((x, y) => y.v - x.v)
    const deep = (a: Action | null): number => {
      const sim = structuredClone(run)
      if (a && !apply(sim, a)) return -Infinity
      if (sim.combat!.phase === "player" && !inWormhole(sim.combat!)) endTurn(sim.combat!, sim)
      return evaluate(sim.combat!) - penalty(a)
    }
    const now = evaluate(cs)
    const stop = worm ? -Infinity : now + 0.05
    const good = quick.filter((q) => q.v > stop)
    if (!good.length) break
    let best: { a: Action; v: number } = good[0]
    if (LOOK && good[0].v < 1e5) {
      let bestDeep = -Infinity
      for (const q of good.slice(0, LOOK)) {
        const v = deep(q.a)
        if (v > bestDeep) {
          bestDeep = v
          best = q
        }
      }
    }
    const a = best.a
    if (a.kind === "card") {
      const card = cs.hand.find((c) => c.uid === a.uid)!
      for (const n of cardNeeds(card)) {
        const st = (tel.needs[n] ??= { played: 0, met: 0 })
        st.played++
        if (needMet(cs, card, a.target, n)) st.met++
      }
      tel.plays++
      if (card.tpl === "ulti") tel.ultiPlayed++
      if (aspects.includes(card.aspect) || card.aspects?.some((x) => aspects.includes(x))) tel.ownPlays++
      for (const f of new Set(fxIdsOfCard(card))) {
        const st = (tel.fx[f] ??= { inHand: 0, played: 0, gain: 0 })
        st.played++
        st.gain += Math.min(500, best.v - stop)
      }
    }
    apply(run, a)
  }
}
