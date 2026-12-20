import { dirTo, dist, key, neighbors } from "../src/engine/hex"
import { affectedCells, cardCost, condenserBand, dangerMap, endTurn, freeMove, freeMoveTargets, inWormhole, photonPath, photonPlan, playCard, rayDirFor, ultiProgress, useConsumable, validTargets } from "../src/game/combat"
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
  cond: CondStat
}

export interface CondStat {
  summoned: number
  turnsAlive: number
  fed: number
  releases: number
  releaseDmg: number
  boomDmg: number
}

export const newTelemetry = (): Telemetry => ({ fx: {}, needs: {}, plays: 0, ownPlays: 0, turns: 0, candidates: 0, ultiGiven: 0, ultiPlayed: 0, combats: 0, syn: {}, cond: { summoned: 0, turnsAlive: 0, fed: 0, releases: 0, releaseDmg: 0, boomDmg: 0 } })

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

const photonCards = (cs: CombatState) => cs.hand.filter((c) => c.target.kind === "photon" && c.effects.some((e) => e.k === "photon" || e.k === "dazzle"))

function handRayPower(cs: CombatState): number {
  let best = 0
  for (const c of photonCards(cs)) for (const e of c.effects) if (e.k === "photon" || e.k === "dazzle") best = Math.max(best, e.n)
  return best > 0 ? best + (cs.focus?.dmg ?? 0) + (cs.empower ?? 0) : 0
}

function condenserPotential(cs: CombatState, from: Hex, facing: number, power: number): number {
  const { band } = condenserBand(cs, from, facing)
  const bk = new Set(band.map(key))
  let v = 0
  for (const e of cs.enemies) {
    if (e.hp <= 0 || e.illusion || e.mine) continue
    if (bk.has(key(e.pos))) v += Math.min(power, e.hp + e.block) * 0.5 + 1
  }
  const nb = new Set(neighbors(from).map(key))
  for (const e of cs.enemies) if (e.hp > 0 && !e.illusion && !e.mine && nb.has(key(e.pos))) v += Math.min(6, e.hp + e.block) * 0.5
  return v
}

function rayReaches(cs: CombatState, h: Hex): boolean {
  const k = key(h)
  for (let d = 0; d < 12; d++) {
    const p = photonPath(cs, cs.hero.pos, d, 5, 1)
    if (p.segs.some((seg) => seg.some((x) => key(x) === k))) return true
  }
  return false
}

export function lineageValue(cs: CombatState): number {
  if (!SMART) return 0
  let s = 0
  s += (cs.charge ?? 0) * (has(cs, "ionics") ? 1.8 : 0.6)
  s += (cs.empower ?? 0) * 0.9
  s += (cs.absorb ?? 0) * 2.5
  const rayPow = has(cs, "photonics") ? handRayPower(cs) : 0
  if (cs.focus) s += has(cs, "photonics") ? 2.5 + cs.focus.dmg * 0.6 + (rayPow > 0 ? 1.5 : 0) : 3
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
    else if (cl.t === "prism") s += has(cs, "photonics") ? 2 + (rayPow > 0 ? Math.min(6, cs.enemies.filter((e) => e.hp > 0 && dist(e.pos, cl) <= 4).length * 1.2) : 0) : 1
    else if (cl.t === "rock" && has(cs, "photonics")) s -= 0.6
    if (has(cs, "terraforming") && cl.t !== "void" && cl.t !== "rock") s += adj * 1.2
  }
  const reach = new Map<string, boolean>()
  for (const a of cs.allies ?? []) {
    if (a.hp <= 0) continue
    if (a.auto === "condenser") {
      const store = a.store ?? 0
      const power = Math.max(store, rayPow)
      const base = condenserPotential(cs, a.pos, a.facing ?? 0, power > 0 ? power : 3)
      if (store > 0) s += base * 1.2
      else if (rayPow > 0) {
        const k = key(a.pos)
        if (!reach.has(k)) reach.set(k, rayReaches(cs, a.pos))
        s += base * (reach.get(k) ? 1 : 0.35)
      } else s += base * 0.08
      continue
    }
    s += (4 + a.hp * 0.4) * (has(cs, "robotics") ? 1.5 : 1)
  }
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

function photonScore(cs: CombatState, run: RunState, card: Card, t: Hex): number {
  const plan = photonPlan(cs, run, card, t)
  if (!plan) return 0
  const hp = new Map(cs.enemies.map((e) => [key(e.pos), e.hp + e.block] as const))
  let v = 0
  for (const h of plan.hits) v += Math.min(h.n, hp.get(key(h.h)) ?? 0)
  for (const r of plan.releases) {
    for (const h of r.hits) v += Math.min(h.n, hp.get(key(h.h)) ?? 0)
    for (const h of r.boom) v += Math.min(h.n, hp.get(key(h.h)) ?? 0)
  }
  return v + plan.crystals.length * 0.5 + plan.absorbs.length * 0.5
}

function samplePhoton(ts: Hex[], cs: CombatState, run: RunState, card: Card, cap: number): Hex[] {
  const byDir = new Map<number, { t: Hex; v: number }>()
  for (const t of ts) {
    const d = rayDirFor(cs, t)
    const v = photonScore(cs, run, card, t)
    const cur = byDir.get(d)
    if (!cur || v > cur.v) byDir.set(d, { t, v })
  }
  return [...byDir.values()].sort((a, b) => b.v - a.v).slice(0, cap).map((x) => x.t)
}

function sampleCondenser(ts: Hex[], cs: CombatState, cap: number): Hex[] {
  const power = Math.max(handRayPower(cs), 3)
  const scored = ts.map((t) => ({ t, v: condenserPotential(cs, t, dirTo(cs.hero.pos, t), power) }))
  scored.sort((a, b) => b.v - a.v)
  const top = scored.slice(0, cap).map((x) => x.t)
  if (handRayPower(cs) > 0) {
    const reachable = scored.filter((x) => !top.includes(x.t) && rayReaches(cs, x.t)).slice(0, 4).map((x) => x.t)
    return [...top, ...reachable]
  }
  return top
}

function sampleTargets(ts: Hex[], cs: CombatState, card: Card, cap: number, run?: RunState): Hex[] {
  if (SMART && run && card.target.kind === "photon") return samplePhoton(ts, cs, run, card, cap)
  if (SMART && card.effects.some((e) => e.k === "summon" && e.auto === "condenser")) return sampleCondenser(ts, cs, cap)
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
    else for (const t of sampleTargets(ts, cs, card, 14, run)) out.push({ kind: "card", uid: card.uid, target: t })
  }
  for (const to of freeMoveTargets(cs)) out.push({ kind: "move", to })
  if (useItems) for (const k of run.consumables) {
    const ts = validTargets(cs, k.card)
    if (k.card.target.kind === "self" || k.card.target.kind === "nova") out.push({ kind: "item", uid: k.uid, target: null })
    else for (const t of sampleTargets(ts, cs, k.card, 6, run)) out.push({ kind: "item", uid: k.uid, target: t })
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
  tel.cond.turnsAlive += (cs0.allies ?? []).filter((a) => a.hp > 0 && a.auto === "condenser").length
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
      if (card.effects.some((e) => e.k === "summon" && e.auto === "condenser")) tel.cond.summoned++
      if (card.target.kind === "photon" && a.target) {
        const plan = photonPlan(cs, run, card, a.target)
        if (plan) {
          const hp = new Map(cs.enemies.map((e) => [key(e.pos), e.hp + e.block] as const))
          tel.cond.fed += plan.absorbs.length
          tel.cond.releases += plan.releases.length
          for (const r of plan.releases) {
            for (const h of r.hits) tel.cond.releaseDmg += Math.min(h.n, hp.get(key(h.h)) ?? 0)
            for (const h of r.boom) tel.cond.boomDmg += Math.min(h.n, hp.get(key(h.h)) ?? 0)
          }
        }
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
