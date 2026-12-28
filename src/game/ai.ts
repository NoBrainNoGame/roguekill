import { SOLID, splitsBoard } from "../gen/terrain"
import { type Hex, axisDir, dirTo, dist, eq, key, mod6, neighbor, neighbors, spiral } from "../engine/hex"
import type { Rng } from "../engine/rng"
import { canStand, cellAt, hasTrait, hazardMap, isBlockingTerrain, isRiftHole, riftExit, speciesOf, terrainAt, unitAt } from "./combat"
import { BALANCE, rageBonus } from "./balance"
import { WORTH_BREAKING, breakValue, summonDanger, worstSummon } from "./danger"

const bossFight = (cs: CombatState) => cs.enemies.some((e) => cs.species[e.species!]?.tier === "boss")
import type { Behavior, CombatState, Intent, Species, Unit } from "./types"

export interface Plan {
  path: Hex[]
  intents: Intent[]
  facing: number
}

function reachable(cs: CombatState, u: Unit, move: number): Map<string, Hex[]> {
  const flying = hasTrait(cs, u, "flying")
  const out = new Map<string, Hex[]>([[key(u.pos), [u.pos]]])
  let frontier: Hex[][] = [[u.pos]]
  for (let step = 0; step < move; step++) {
    const next = new Map<string, Hex[]>()
    for (const path of frontier) {
      const last = path[path.length - 1]
      for (const n of neighbors(last)) {
        if (!canStand(cs, n, flying, u)) continue
        const exit = riftExit(cs, n, u)
        const k = key(exit ?? n)
        const known = next.get(k)
        if (out.has(k) && !known) continue
        const p = exit ? [...path, n, exit] : [...path, n]
        if (known && plasmaCrossed(cs, known) <= plasmaCrossed(cs, p)) continue
        out.set(k, p)
        next.set(k, p)
      }
    }
    frontier = [...next.values()]
  }
  return out
}

const plasmaCrossed = (cs: CombatState, path: Hex[]): number => path.slice(1).filter((h) => cellAt(cs, h)?.t === "plasma").length

/** Below the value of an attack (100) unless the unit would die before acting. */
function hazardCost(dmg: number, hp: number): number {
  if (dmg <= 0) return 0
  return dmg >= hp ? 200 : Math.min(60, 8 + dmg * 4)
}

function clearLine(cs: CombatState, from: Hex, to: Hex, self: Unit): boolean {
  const d = axisDir(from, to)
  if (d === null) return false
  let h = from
  const n = dist(from, to)
  for (let i = 1; i < n; i++) {
    h = neighbor(h, d)
    const c = cellAt(cs, h)
    if (!c || isBlockingTerrain(c.t)) return false
    const v = unitAt(cs, h)
    if (v && v !== self) return false
  }
  return true
}

function chargeClear(cs: CombatState, from: Hex, to: Hex, self: Unit): boolean {
  const d = axisDir(from, to)
  if (d === null) return false
  let h = from
  const n = dist(from, to)
  const flying = hasTrait(cs, self, "flying")
  for (let i = 1; i < n; i++) {
    h = neighbor(h, d)
    const v = unitAt(cs, h)
    if (v && v !== self) return false
    const c = cellAt(cs, h)
    if (!c) return false
    if (!(c.t === "floor" || c.t === "plasma" || c.t === "sanctum" || (c.t === "rift" && (flying || !isRiftHole(cs, h, self))) || (flying && c.t === "void"))) return false
  }
  return true
}

function canAttackFrom(cs: CombatState, sp: Species, b: Behavior, c: Hex, hero: Hex, self: Unit): boolean {
  const d = dist(c, hero)
  switch (b) {
    case "brute":
      return d === 1
    case "guardian":
      return d === 1
    case "archer":
      return d >= 1 && d <= sp.range && clearLine(cs, c, hero, self)
    case "charger":
      return d >= 2 && d <= sp.range + 1 && chargeClear(cs, c, hero, self)
    case "mortar":
    case "siege":
      return d >= 2 && d <= sp.range
    case "hexer":
    case "summoner":
    case "caller":
    case "blinker":
      return true
    case "kamikaze":
    case "shover":
    case "leech":
      return d === 1
    case "harpooner":
      return d >= 2 && d <= sp.range && clearLine(cs, c, hero, self)
    case "pyro":
      return d >= 2 && d <= sp.range
    case "healer":
      return cs.enemies.some((v) => v !== self && v.hp < v.maxHp && dist(v.pos, c) <= 3)
  }
}

function preferredDist(b: Behavior, sp: Species): number {
  switch (b) {
    case "brute":
    case "guardian":
      return 1
    case "archer":
      return Math.min(3, sp.range)
    case "charger":
      return 3
    case "mortar":
    case "siege":
      return 4
    case "hexer":
    case "summoner":
    case "caller":
      return 4
    case "kamikaze":
    case "shover":
    case "leech":
    case "blinker":
      return 1
    case "harpooner":
      return 3
    case "pyro":
      return 4
    case "healer":
      return 3
  }
}

function buildIntent(cs: CombatState, u: Unit, sp: Species, b: Behavior, c: Hex, hero: Hex, phase2: boolean): Intent {
  const dmg = sp.dmg + (phase2 ? 2 : 0) + (u.fury ?? 0) + rageBonus(cs.turn + 1, cs.depth, bossFight(cs)) + (sp.traits.includes("berserk") && u.hp <= u.maxHp / 2 ? 3 : 0)
  const can = canAttackFrom(cs, sp, b, c, hero, u)
  switch (b) {
    case "brute":
      return can ? { k: "strike", dir: dirTo(c, hero), dmg, wide: true } : { k: "idle" }
    case "archer":
      return can ? { k: "shoot", dir: axisDir(c, hero)!, dmg, range: sp.range } : { k: "idle" }
    case "charger":
      return can ? { k: "charge", dir: axisDir(c, hero)!, dmg, range: sp.range } : { k: "idle" }
    case "mortar": {
      if (!can) return { k: "idle" }
      return { k: "lob", cell: { ...hero }, dmg: Math.max(2, dmg - 2), radius: 1 }
    }
    case "siege": {
      const big = dmg * 2 + 4
      if ((u.charge ?? 0) < 2) return { k: "wind", n: 2 - (u.charge ?? 0), dmg: big }
      return can ? { k: "lob", cell: { ...hero }, dmg: big, radius: 1 } : { k: "wind", n: 0, dmg: big }
    }
    case "hexer": {
      const status = sp.sprite % 2 === 0 ? "burn" : "fracture"
      return { k: "curse", dmg: Math.max(1, dmg), status, n: 2 }
    }
    case "caller":
      if ((u.calls ?? 0) < BALANCE.callTurns) return { k: "call", n: BALANCE.callTurns - (u.calls ?? 0) }
      return { k: "curse", dmg: Math.max(1, Math.floor(dmg / 2) + 1) }
    case "summoner":
      if ((u.summonCd ?? 0) <= 0 && cs.enemies.length < 6) return { k: "summon" }
      return { k: "curse", dmg: Math.max(1, Math.floor(dmg / 2) + 1) }
    case "guardian": {
      const allies = cs.enemies.filter((v) => v !== u && dist(v.pos, c) <= 2)
      if (allies.length && (!can || (u.hp % 2 === 0))) return { k: "guard", n: 4 + Math.floor(sp.dmg / 2) }
      return can ? { k: "strike", dir: dirTo(c, hero), dmg } : { k: "guard", n: 3 }
    }
    case "kamikaze":
      return can ? { k: "explode", dmg: dmg + 2 } : { k: "idle" }
    case "harpooner":
      return can ? { k: "hook", dir: axisDir(c, hero)!, dmg, range: sp.range } : { k: "idle" }
    case "shover":
      return can ? { k: "shove", dir: dirTo(c, hero), dmg, n: 2 } : { k: "idle" }
    case "leech":
      return can ? { k: "drain", dir: dirTo(c, hero), dmg } : { k: "idle" }
    case "blinker": {
      if (dist(c, hero) === 1) return { k: "strike", dir: dirTo(c, hero), dmg }
      const taken = cs.enemies.flatMap((v) => (v !== u && v.hp > 0 && v.planTurn === cs.turn ? v.intents.flatMap((it) => (it.k === "blink" ? [it.cell] : [])) : []))
      const spots = neighbors(hero).filter((h) => canStand(cs, h, false, u) && !eq(h, c) && !taken.some((x) => eq(x, h)))
      if (!spots.length) return { k: "idle" }
      spots.sort((a, b) => dist(a, c) - dist(b, c))
      return { k: "blink", cell: spots[0] }
    }
    case "pyro":
      return can ? { k: "firebomb", cell: { ...hero }, dmg: Math.max(1, dmg - 3), burn: 2 + Math.floor(sp.dmg / 3) } : { k: "idle" }
    case "healer": {
      const hurt = cs.enemies.filter((v) => v !== u && v.hp < v.maxHp && dist(v.pos, c) <= 3).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0]
      if (hurt) return { k: "heal", target: hurt.id, n: 4 + sp.dmg }
      if (u.hp < u.maxHp) return { k: "heal", target: u.id, n: 2 + Math.floor(sp.dmg / 2) }
      return { k: "idle" }
    }
  }
}

/**
 * A decoy only draws the attacks of enemies that can hit it this turn (from one of `from`,
 * defaulting to where the enemy stands). An enemy that can hit the hero but not the decoy
 * attacks the hero. With nothing in reach, the decoy still lures the enemy's movement.
 */
export function pickTarget(cs: CombatState, u: Unit, from?: Hex[]): Unit {
  if ((u.hijack ?? 0) > 0) {
    const other = cs.enemies.filter((v) => v !== u && v.hp > 0).sort((a, b) => dist(a.pos, u.pos) - dist(b.pos, u.pos))[0]
    if (other) return other
  }
  const decoys = (cs.allies ?? []).filter((a) => a.auto === "decoy" && a.hp > 0).sort((a, b) => dist(a.pos, u.pos) - dist(b.pos, u.pos))
  const sp = speciesOf(cs, u)
  if (!sp) return decoys[0] ?? heroTarget(cs, u)
  const cells = from ?? [u.pos]
  const hits = (t: Unit) => cells.some((c) => !eq(c, t.pos) && sp.behaviors.some((b) => b !== "healer" && canAttackFrom(cs, sp, b, c, t.pos, u)))
  if (!decoys.length) {
    const main = heroTarget(cs, u)
    if (sp.tier === "boss" || sp.behaviors.includes("kamikaze") || hits(main)) return main
    const worth = (cs.allies ?? []).filter((a) => a.hp > 0 && summonDanger(cs, a, u) >= WORTH_BREAKING && breakValue(cs, a, u) > 0 && hits(a))
    return worstSummon(cs, worth, u) ?? main
  }
  const lured = decoys.find(hits)
  if (lured) return lured
  const other = heroTarget(cs, u)
  return hits(other) ? other : decoys[0]
}

function heroTarget(cs: CombatState, u: Unit): Unit {
  const heroAt = (cs.cloak ?? 0) > 0 && cs.lastSeen ? cs.lastSeen : cs.hero.pos
  const clone = (cs.allies ?? []).filter((a) => a.auto === "clone" && a.hp > 0 && dist(a.pos, u.pos) < dist(heroAt, u.pos)).sort((a, b) => dist(a.pos, u.pos) - dist(b.pos, u.pos))[0]
  if (clone) return clone
  if ((cs.cloak ?? 0) > 0 && cs.lastSeen) return { ...cs.hero, pos: cs.lastSeen }
  return cs.hero
}

/** Walking distance to `from`. Stepping into an open wormhole puts the ship at its other end. */
function heroField(cs: CombatState, flying: boolean, from: Hex, self: Unit, walls?: ReadonlySet<string>): Map<string, number> {
  const field = new Map<string, number>([[key(from), 0]])
  const queue: Hex[] = [from]
  while (queue.length) {
    queue.sort((a, b) => field.get(key(a))! - field.get(key(b))!)
    const h = queue.shift()!
    const d = field.get(key(h))!
    const pair = eq(h, from) || cellAt(cs, h)?.t !== "rift" ? undefined : cellAt(cs, h).pair
    const entrance = pair && cs.cells[pair] && !isRiftHole(cs, cs.cells[pair], self) ? cs.cells[pair] : h
    for (const n of neighbors(entrance)) {
      const k = key(n)
      const c = cellAt(cs, n)
      const t = terrainAt(cs, n, self)
      if (!c || !t || SOLID.has(t) || (t === "void" && !flying) || walls?.has(k)) continue
      const nd = d + (c.t === "crystal" ? 4 : 1)
      if (field.has(k) && field.get(k)! <= nd) continue
      field.set(k, nd)
      queue.push(n)
    }
  }
  return field
}

export function planEnemy(cs: CombatState, u: Unit, rng: Rng): Plan {
  if (u.mine) return { path: [u.pos], intents: [{ k: "idle" }], facing: u.facing }
  u.planTurn = cs.turn
  const sp = speciesOf(cs, u)!
  const reach = reachable(cs, u, sp.move)
  const target = pickTarget(cs, u, [...reach.values()].map((p) => p[p.length - 1]))
  const hero = target.pos
  const primary = sp.behaviors[0]
  const hazard = hazardMap(cs, u)
  let best: Hex[] = [u.pos]
  let bestScore = -Infinity
  const flying = hasTrait(cs, u, "flying")
  const field = heroField(cs, flying, hero, u)
  const summons = (cs.allies ?? []).filter((a) => a.hp > 0)
  const openField = summons.length ? heroField(cs, flying, hero, u, new Set(summons.map((a) => key(a.pos)))) : field
  /** Summons to break from `c`, when they leave no way around. */
  const plugsFrom = (c: Hex) => (openField.has(key(c)) ? [] : summons.filter((a) => dist(a.pos, c) === 1 && (field.get(key(a.pos)) ?? Infinity) < (field.get(key(c)) ?? Infinity)))
  const canAttackNow = sp.behaviors.some((b) => canAttackFrom(cs, sp, b, u.pos, hero, u))
  for (const path of reach.values()) {
    const c = path[path.length - 1]
    if (eq(c, hero)) continue
    let score = 0
    let attacks = 0
    for (const b of sp.behaviors) if (canAttackFrom(cs, sp, b, c, hero, u)) attacks++
    const pref = preferredDist(primary, sp)
    const d = dist(c, hero)
    const walk = field.get(key(c)) ?? d + 6
    score += attacks * 100
    if (attacks === 0) score += Math.min(8, 2 * Math.max(0, ...plugsFrom(c).map((a) => breakValue(cs, a, u)))) - walk * 5
    else if (d < pref) score -= (pref - d) * 3
    if (canAttackNow && path.length === 1) score += 4
    if (primary === "summoner" || primary === "caller" || primary === "hexer" || primary === "mortar" || primary === "siege") score -= d <= 1 ? 25 : 0
    const cell = cellAt(cs, c)
    if (cell?.t === "plasma") score -= 10
    score -= plasmaCrossed(cs, path) * 12
    if (!flying && !hasTrait(cs, u, "heavy")) {
      for (const n of neighbors(c)) if (terrainAt(cs, n, u) === "void") score -= 1.5
    }
    if (cell?.t === "rift") score -= 3
    const risk = hazardCost(hazard.get(key(c)) ?? 0, u.hp)
    score -= risk
    if (primary === "blinker" && !risk) score += path.length === 1 ? 50 : 0
    if (primary === "guardian" || primary === "healer") {
      for (const v of cs.enemies) if (v !== u && dist(v.pos, c) <= 2) score += 6
    }
    score -= (path.length - 1) * 0.3
    score += rng.next() * 2
    if (score > bestScore) {
      bestScore = score
      best = path
    }
  }
  const dest = best[best.length - 1]
  let facing = dest && !eq(dest, hero) ? dirTo(dest, hero) : u.facing
  let intents = intentsFrom(cs, u, sp, dest, target)
  if (intents.every((i) => i.k === "idle")) {
    const here = field.get(key(dest)) ?? Infinity
    const wall = worstSummon(cs, plugsFrom(dest), u)?.pos ?? neighbors(dest)
      .filter((n) => cellAt(cs, n)?.t === "crystal" && (field.get(key(n)) ?? Infinity) < here)
      .sort((a, b) => field.get(key(a))! - field.get(key(b))!)[0]
    if (wall) {
      facing = dirTo(dest, wall)
      intents = [{ k: "strike", dir: facing, dmg: sp.dmg + rageBonus(cs.turn + 1, cs.depth, bossFight(cs)) }]
    }
  }
  return { path: best, intents, facing: intentFacing(intents, facing) }
}

function intentsFrom(cs: CombatState, u: Unit, sp: Species, at: Hex, target: Unit): Intent[] {
  const hijacked = (u.hijack ?? 0) > 0 && target.side === "enemy"
  const intents: Intent[] = sp.behaviors.map((b) => {
    const it = buildIntent(cs, u, sp, b, at, target.pos, !!u.phase2)
    if (it.k === "curse") it.target = target.id
    if (hijacked && (it.k === "heal" || it.k === "guard" || it.k === "summon" || it.k === "call")) return { k: "idle" }
    return it
  })
  if (sp.tier === "boss" && !hijacked) {
    const boss = bossIntent(cs, u, sp, at, target)
    if (boss) intents.push(boss)
    intents.push(...bossExtras(cs, u, sp, at, target))
  }
  const filtered = intents.filter((i) => i.k !== "idle")
  return filtered.length ? filtered : [{ k: "idle" }]
}

export function edgeCells(cs: CombatState): Hex[] {
  return Object.values(cs.cells)
    .filter((cl) => cl.t !== "void" && neighbors(cl).some((n) => !cellAt(cs, n) || cellAt(cs, n)!.t === "void"))
    .map((cl) => ({ q: cl.q, r: cl.r }))
}

export function devourPlan(cs: CombatState, boss: Hex): Hex[] {
  const solid = Object.values(cs.cells).filter((cl) => cl.t !== "void").length
  const room = Math.min(3, solid - 1)
  if (room <= 0) return []
  const hero = cs.hero.pos
  const pool = edgeCells(cs).filter((h) => !eq(h, hero) && !eq(h, boss) && !cs.enemies.some((e) => eq(e.pos, h) && speciesOf(cs, e)?.tier === "boss"))
  pool.sort((a, b) => dist(b, boss) - dist(b, hero) - (dist(a, boss) - dist(a, hero)))
  const out: Hex[] = []
  const gone = new Set<string>()
  while (out.length < room) {
    const h = pool.find((x) => !gone.has(key(x)) && !splitsBoard(cs.cells, x, gone))
    if (!h) break
    out.push(h)
    gone.add(key(h))
  }
  return out
}

function lighthouseBeam(cs: CombatState, from: Hex, d0: number): Hex[] {
  const out: Hex[] = []
  let h = from
  let d = d0
  let bounces = 0
  for (let i = 0; i < 16; i++) {
    const n = neighbor(h, d)
    const cl = cellAt(cs, n)
    if (!cl || SOLID.has(cl.t)) break
    out.push(n)
    h = n
    if ((cl.t === "crystal" || cl.t === "coolant") && bounces < 3) {
      d = mod6(d + 1)
      bounces++
    }
  }
  return out
}

function bossExtras(cs: CombatState, u: Unit, sp: Species, at: Hex, target: Unit): Intent[] {
  const dmg = sp.dmg + 1 + rageBonus(cs.turn + 1, cs.depth, bossFight(cs)) + (u.phase2 ? 2 : 0) + (u.fury ?? 0)
  const inBoard = (h: Hex) => !!cellAt(cs, h)
  switch (sp.mech) {
    case "devourer": {
      const out: Intent[] = [{ k: "zone", pattern: "maw", cells: neighbors(at).filter(inBoard), dmg: sp.dmg + (cs.act === 1 ? 0 : 2) + (u.fury ?? 0) }]
      const cells = devourPlan(cs, at)
      if (cells.length) out.push({ k: "devour", cells })
      return out
    }
    case "clockmaker":
      return [{ k: "rewind", n: 4 - (cs.turn % 4) }]
    case "lighthouse": {
      const d = mod6(cs.turn + (u.beam ?? 0) + (u.id.charCodeAt(1) ?? 0))
      const cells = [...neighbors(at).filter(inBoard), ...lighthouseBeam(cs, at, d), ...lighthouseBeam(cs, at, mod6(d + 2)), ...lighthouseBeam(cs, at, mod6(d + 4))]
      return [{ k: "zone", pattern: "beam", cells: cells.filter((h, i) => cells.findIndex((x) => eq(x, h)) === i), dmg: dmg + (cs.act === 1 ? 0 : 3) }]
    }
    case "runekeeper":
      if (!u.phase2 && cs.turn % 2 === 1) return []
      return [{ k: "zone", pattern: "area", cells: spiral(target.pos, u.phase2 ? 2 : 1).filter(inBoard), dmg }]
    default:
      return []
  }
}

function bossIntent(cs: CombatState, u: Unit, sp: Species, at: Hex, target: Unit): Intent | null {
  const dmg = sp.dmg + 1 + rageBonus(cs.turn + 1, cs.depth, bossFight(cs)) + (u.phase2 ? 2 : 0) + (u.fury ?? 0)
  if (sp.mech === "devourer" || sp.mech === "lighthouse" || sp.mech === "runekeeper" || sp.mech === "swarm" || sp.mech === "twins") return null
  if (sp.mech === "cataclysm") return { k: "cataclysm", n: u.cata ?? 3, dmg: sp.dmg * 2 + 6 }
  if (!u.phase2 && cs.turn % 2 === 1) return null
  const inBoard = (h: Hex) => !!cellAt(cs, h)
  const toward = dirTo(at, target.pos)
  if (sp.mech === "cores" || sp.mech === "tyrant") {
    const start = toward % 2
    const cells: Hex[] = []
    for (const d of [start, start + 2, start + 4]) {
      let h = at
      for (let i = 0; i < 9; i++) {
        h = neighbor(h, d)
        const cl = cellAt(cs, h)
        if (!cl || SOLID.has(cl.t)) break
        cells.push(h)
      }
    }
    return { k: "zone", pattern: "rays", cells, dmg }
  }
  if (sp.mech === "mirror" || sp.mech === "collector") return { k: "zone", pattern: "ring", cells: spiral(at, 3).filter((h) => inBoard(h) && dist(h, at) >= 2), dmg }
  if (sp.mech === "back" || sp.mech === "clockmaker") {
    const cells = spiral(at, 3).filter((h) => inBoard(h) && !eq(h, at) && Math.min(mod6(dirTo(at, h) - toward), mod6(toward - dirTo(at, h))) <= 1)
    return { k: "zone", pattern: "cone", cells, dmg }
  }
  return null
}

export function intentFacing(intents: Intent[], fallback: number): number {
  const it = intents.find((x) => "dir" in x && typeof x.dir === "number")
  return it && "dir" in it ? it.dir : fallback
}

export function retarget(cs: CombatState, u: Unit): void {
  if (u.mine) {
    u.intents = [{ k: "idle" }]
    return
  }
  const sp = speciesOf(cs, u)
  if (!sp) return
  const target = pickTarget(cs, u)
  const now = cs.turn
  if (u.planTurn !== undefined) cs.turn = u.planTurn
  try {
    u.intents = intentsFrom(cs, u, sp, u.pos, target)
  } finally {
    cs.turn = now
  }
  u.facing = intentFacing(u.intents, eq(u.pos, target.pos) ? u.facing : dirTo(u.pos, target.pos))
}
