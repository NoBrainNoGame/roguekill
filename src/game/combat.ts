import { cardAspects, cardHasAspect } from "./types"
import { type Hex, axisDir, dirTo, dist, eq, key, line, mod6, neighbor, neighbors, rayCells, rayDir, ring, spiral } from "../engine/hex"
import { Rng } from "../engine/rng"
import { callerSpecies, eliteOf, threatOf, withExtraTraits } from "../gen/enemies"
import { generateArena, SOLID, WALKABLE, barsWay, splitsBoard } from "../gen/terrain"
import { edgeCells, planEnemy, retarget } from "./ai"
import { actSteps, BALANCE, rageBonus, threatHpMult, threatTraits, retargetEvery } from "./balance"
import { cardHasTag } from "./tags"
import { MAX_ALLIES, MAX_AUTO_LEVEL, AUTO } from "./automata"
import { addCorruption, computeMods, type Mods } from "./mods"
import { aspectName as aspectNameOf, ATTACK_FX, cardArchetype, cardText, DEFENSE_FX, passiveEffectShort, REACTION } from "./text"
import { clauseText, pairSynergies, SYN_TRIGGER, type Affliction, type SynClause } from "./synergies"
import { addCounts } from "./feats"
import { ULTI, ULTI_COST, type UltiCounter } from "./ulti"
import { dropFor, inventory, RESOURCE_IDS, RESOURCES, type ResourceId } from "./inventory"
import type { Aspect, BossMech, ReactionId, AutoKind, Card, CombatLogEntry, CombatState, Effect, Intent, Lang, Loc, Passive, RunState, Scale, Species, Terrain, Trigger, Unit, Cell } from "./types"

export type GameEvent =
  | { t: "move"; id: string; path: Hex[] }
  | { t: "face"; id: string; dir: number }
  | { t: "charge"; id: string; path: Hex[]; dir: number }
  | { t: "teleport"; id: string; from: Hex; to: Hex }
  | { t: "push"; id: string; from: Hex; to: Hex }
  | { t: "bump"; id: string; at: Hex; dir: number }
  | { t: "fall"; id: string; at: Hex }
  | { t: "vortex"; id: string; at: Hex; out?: boolean }
  | { t: "damage"; id: string; amount: number; blocked: number; kind: DmgKind; snap?: Snap }
  | { t: "heal"; id: string; amount: number; snap?: Snap }
  | { t: "block"; id: string; amount: number; snap?: Snap }
  | { t: "status"; id: string; status: "burn" | "fracture" | "stun"; n: number; snap?: Snap }
  | { t: "sync"; id: string; snap?: Snap }
  | { t: "death"; id: string; illusion?: boolean }
  | { t: "attack"; id: string; dir: number }
  | { t: "projectile"; from: Hex; to: Hex; enemy: boolean }
  | { t: "bolt"; from: Hex; to: Hex }
  | { t: "ray"; from: Hex; to: Hex; p: number; color: PhotonColor; wide?: boolean }
  | { t: "chain"; links: { from: Hex; to: Hex; depth: number }[]; hits: GameEvent[] }
  | { t: "lob"; from: Hex; to: Hex }
  | { t: "blast"; cells: Hex[]; from?: Hex; quake?: boolean }
  | { t: "pulsar"; at: Hex; ends: Hex[]; cells: Hex[] }
  | { t: "terrain"; at: Hex; terrain: Terrain }
  | { t: "spawn"; id: string; edge?: boolean }
  | { t: "curse"; id: string; to: string }
  | { t: "decrypt"; id: string }
  | { t: "text"; at: Hex; text: Loc }
  | { t: "synergy"; a: Aspect; b: Aspect; name: Loc; desc: Loc }
  | { t: "loot"; at: Hex; res: ResourceId; n: number; name: Loc }
  | { t: "passive"; uid: string; n: number }
  | { t: "draw"; n: number }
  | { t: "phase"; side: "enemy" | "player" }
  | { t: "corrupt"; n: number }
  | { t: "played"; uid: string }
  | { t: "cellHit"; at: Hex; amount: number }
  | { t: "gauge"; n: number }
  | { t: "timeout" }

export type DmgKind = "normal" | "burn" | "bump" | "self" | "fall"

const TXT = {
  wormhole: { fr: "Trou de ver", en: "Wormhole" },
  wormholeIn: { fr: "Choisis un trou noir de sortie", en: "Pick an exit black hole" },
  heavy: { fr: "Lourd", en: "Heavy" },
  illusion: { fr: "Illusion !", en: "Illusion!" },
  stunned: { fr: "Étourdi", en: "Stunned" },
  phase2: { fr: "Phase 2", en: "Phase 2" },
  blocked: { fr: "Bloqué", en: "Blocked" },
  float: { fr: "Flotte", en: "Floats" },
  contagion: { fr: "Contagion", en: "Contagion" },
  disintegrate: { fr: "Désintégration", en: "Disintegration" },
  hijacked: { fr: "Piraté", en: "Hijacked" },
  immune: { fr: "Immunisé", en: "Immune" },
  executed: { fr: "Exécuté", en: "Executed" },
}

export const HAND_BASE = 5
export const ENERGY_BASE = 3
export const BUMP_DMG = 2
export const FALL_HERO_DMG = 10
export const MAX_ENEMIES = 7
const MAX_FLEET = 9

export interface Ctx {
  cs: CombatState
  run: RunState
  mods: Mods
  ev: GameEvent[]
  rng: Rng
  depth: number
  synDepth?: number
  synActive?: Set<string>
  enemyTurn?: boolean
  cause?: Loc
  reacting?: boolean
  hit?: { total: number; base: number; parts: Loc[] }
  fxNote?: Loc
  cardLoot?: number
  breach?: boolean
  deferPost?: (() => void)[]
}

export interface Snap {
  hp: number
  block: number
  burn: number
  fracture: number
  stun: number
  hijack?: number
  bleed?: number
  corrode?: number
  snare?: number
  lockon?: number
  chill?: number
  guns?: number
}

const SNAP_EVENTS = new Set(["damage", "heal", "block", "status", "sync"])

function unitById(cs: CombatState, id: string): Unit | undefined {
  if (cs.hero.id === id) return cs.hero
  return cs.enemies.find((u) => u.id === id) ?? cs.allies?.find((u) => u.id === id)
}

function logShownText(cs: CombatState, it: GameEvent, enemyTurn: boolean): void {
  if (it.t !== "text") return
  const norm = (s: string) => s.toLowerCase().replace(/[!.…:]/g, "").trim()
  const key = norm(it.text.fr)
  if (!key || /^[+-]?\d+$/.test(key)) return
  cs.log ??= []
  const recent = cs.log.slice(-8)
  if (recent.some((e) => norm(e.text.fr).includes(key))) return
  const u = unitAt(cs, it.at)
  const who = (l: Lang) => (u ? unitName(cs, u, l) + (l === "fr" ? " : " : ": ") : "")
  cs.log.push({ turn: cs.turn, enemy: enemyTurn, tone: "info", text: { fr: `${who("fr")}« ${it.text.fr} »`, en: `${who("en")}“${it.text.en}”` } })
  if (cs.log.length > MAX_CLOG) cs.log.splice(0, cs.log.length - MAX_CLOG)
}

function trackEvents(cs: CombatState, ev: GameEvent[], c?: Ctx): GameEvent[] {
  ev.push = (...items: GameEvent[]) => {
    for (const it of items) {
      logShownText(cs, it, !!c?.enemyTurn)
      if (!SNAP_EVENTS.has(it.t) || !("id" in it)) continue
      const u = unitById(cs, it.id)
      if (u) (it as { snap?: Snap }).snap = { hp: u.hp, block: u.block, burn: u.burn, fracture: u.fracture, stun: u.stun, hijack: u.hijack, bleed: u.bleed, corrode: u.corrode, snare: u.snare, lockon: u.lockon, chill: u.chill, guns: u.guns }
    }
    return Array.prototype.push.apply(ev, items)
  }
  return ev
}

function ctxOf(cs: CombatState, run: RunState, ev: GameEvent[] = []): Ctx {
  const c: Ctx = { cs, run, mods: computeMods(run), ev, rng: new Rng(cs.rng), depth: 0 }
  c.ev = trackEvents(cs, ev, c)
  return c
}

const MAX_CLOG = 300

const youEn = (s: string): string =>
  s.replace(/(^|[.:] )You (is|does|has|takes|gains|loses|drops|skips|falls)\b/g, (_m, p: string, v: string) => `${p}You ${({ is: "are", does: "do", has: "have", takes: "take", gains: "gain", loses: "lose", drops: "drop", skips: "skip", falls: "fall" } as Record<string, string>)[v]}`)

const youFr = (s: string): string =>
  s.replace(/(^|[.:] )Toi (est|ne bouge|subit|gagne|perd|tombe|passe)\b/g, (_m, p: string, v: string) => `${p}Tu ${({ est: "es", "ne bouge": "ne bouges", subit: "subis", gagne: "gagnes", perd: "perds", tombe: "tombes", passe: "passes" } as Record<string, string>)[v]}`)

function clog(c: Ctx, tone: CombatLogEntry["tone"], f: (l: Lang) => string): void {
  const cs = c.cs
  cs.log ??= []
  cs.log.push({ turn: cs.turn, enemy: !!c.enemyTurn, tone, text: { fr: youFr(f("fr")), en: youEn(f("en")).replace(/ : /g, ": ").replace(/ ([!?;])/g, "$1") } })
  if (cs.log.length > MAX_CLOG) cs.log.splice(0, cs.log.length - MAX_CLOG)
}

export function unitName(cs: CombatState, u: Unit, l: Lang): string {
  if (u === cs.hero || u.side === "hero") return l === "fr" ? "Toi" : "You"
  if (u.auto) return AUTO[u.auto].name[l]
  const sp = u.species ? cs.species[u.species] : undefined
  return (sp?.name[l] ?? "?") + (u.illusion ? (l === "fr" ? " (illusion)" : " (illusion)") : "")
}

const KIND_LABEL: Record<string, Loc> = {
  burn: { fr: "Brûlure", en: "Burn" },
  bump: { fr: "Collision", en: "Collision" },
  self: { fr: "Sacrifice", en: "Sacrifice" },
  fall: { fr: "Chute", en: "Fall" },
  normal: { fr: "Coup", en: "Hit" },
}

const toneFor = (cs: CombatState, target: Unit, goodForHero: boolean): CombatLogEntry["tone"] => {
  const mine = target === cs.hero || target.side === "ally"
  if (mine) return goodForHero ? "good" : "bad"
  return goodForHero ? "bad" : "good"
}

export const seenPos = (u: Unit): Hex => u.ghost ?? u.pos

export function seenUnitAt(cs: CombatState, h: Hex): Unit | undefined {
  const g = cs.enemies.find((e) => e.ghost && eq(e.ghost, h))
  if (g) return g
  const u = unitAt(cs, h)
  return u && !u.ghost ? u : undefined
}

export function unshroud(c: Ctx, u: Unit): void {
  if (!u.ghost) return
  const from = u.ghost
  u.ghost = undefined
  if (!eq(from, u.pos)) c.ev.push({ t: "teleport", id: u.id, from, to: u.pos })
  c.ev.push({ t: "text", at: u.pos, text: { fr: "Débusqué !", en: "Spotted!" } })
}

function done(c: Ctx): GameEvent[] {
  swallow(c)
  for (const u of c.cs.enemies) if (u.ghost && (dist(u.pos, c.cs.hero.pos) <= 1 || hasPerk(c.cs, "psionics"))) unshroud(c, u)
  c.cs.rng = c.rng.state
  return c.ev
}

export const hasPerk = (cs: CombatState, a: Aspect): boolean => !!cs.perks?.includes(a)

export const speciesOf = (cs: CombatState, u: Unit): Species | undefined => (u.species ? cs.species[u.species] : undefined)
export const hasTrait = (cs: CombatState, u: Unit, t: string): boolean => !!speciesOf(cs, u)?.traits.includes(t as never)

export function unitAt(cs: CombatState, h: Hex): Unit | undefined {
  if (eq(cs.hero.pos, h) && cs.hero.hp > 0) return cs.hero
  return cs.enemies.find((e) => eq(e.pos, h)) ?? cs.allies?.find((a) => eq(a.pos, h))
}

export function cellAt(cs: CombatState, h: Hex) {
  return cs.cells[key(h)]
}

export function isBlockingTerrain(t: Terrain | undefined): boolean {
  return t === undefined || SOLID.has(t) || t === "crystal"
}

/** A wormhole whose other end is occupied by a ship (other than `self`) acts as a black hole. */
export function isRiftHole(cs: CombatState, h: Hex, self?: Unit): boolean {
  const c = cellAt(cs, h)
  if (c?.t !== "rift" || !c.pair || !cs.cells[c.pair]) return false
  const u = unitAt(cs, cs.cells[c.pair])
  return !!u && u.id !== self?.id
}

export function terrainAt(cs: CombatState, h: Hex, self?: Unit): Terrain | undefined {
  return isRiftHole(cs, h, self) ? "void" : cellAt(cs, h)?.t
}

/** Where a ship entering the wormhole at `h` comes out, if it is one and it is open. */
export function riftExit(cs: CombatState, h: Hex, self?: Unit): Hex | null {
  const c = cellAt(cs, h)
  const o = c?.t === "rift" && c.pair ? cs.cells[c.pair] : undefined
  return o && !isRiftHole(cs, h, self) ? { q: o.q, r: o.r } : null
}

export function canStand(cs: CombatState, h: Hex, flying = false, self?: Unit): boolean {
  if (unitAt(cs, h)) return false
  const t = terrainAt(cs, h, self)
  if (!t) return false
  return WALKABLE.has(t) || (flying && t === "void")
}

export function lineOfSight(cs: CombatState, a: Hex, b: Hex): boolean {
  const l = line(a, b)
  for (let i = 1; i < l.length - 1; i++) {
    const c = cellAt(cs, l[i])
    if (!c || isBlockingTerrain(c.t)) return false
    if (unitAt(cs, l[i])) return false
  }
  return true
}

export function cardCost(cs: CombatState, run: RunState, card: Card): number {
  const m = computeMods(run)
  if (card.tpl === "ulti") return ULTI_COST
  if (card.effects.some((e) => e.k === "antimatter")) return 0
  const tyr = cs.tyrant && card.tpl !== "consumable" && cardHasAspect(card, cs.tyrant) && cs.enemies.some((e) => speciesOf(cs, e)?.mech === "tyrant") ? 1 : 0
  return Math.max(0, card.cost + tyr + (cs.cardsThisTurn === 0 && card.tpl !== "consumable" ? m.firstCardTax : 0))
}

function trace(cs: CombatState, from: Hex, d: number, range: number, stopAtUnits = true): { path: Hex[]; impact?: Hex } {
  return rayTrace(cs, from, d * 2, range, stopAtUnits)
}

function rayTrace(cs: CombatState, from: Hex, d12: number, range: number, stopAtUnits = true): { path: Hex[]; impact?: Hex } {
  const path: Hex[] = []
  for (const h of rayCells(from, d12, range)) {
    const c = cellAt(cs, h)
    if (!c) return { path }
    path.push(h)
    if (isBlockingTerrain(c.t)) return { path, impact: h }
    if (stopAtUnits && unitAt(cs, h)) return { path, impact: h }
  }
  return { path }
}

const isEnemyAt = (cs: CombatState, h: Hex) => cs.enemies.some((e) => eq(e.pos, h))
export const isCrystalAt = (cs: CombatState, h: Hex) => cellAt(cs, h)?.t === "crystal"
const hurtsCrystals = (card: Card) => card.effects.some((e) => e.k === "dmg" || e.k === "blockdmg" || ["immerse", "redline", "ambush", "resonance", "geostrike", "discharge", "tremor", "ripple", "quakeshell", "snipe", "recoil", "photon", "dazzle", "escalate", "magnet", "ricochet", "hunt", "finale", "retaliate", "breach", "arsenal", "hoard"].includes(e.k))
const isTargetAt = (cs: CombatState, card: Card, h: Hex) => (isEnemyAt(cs, h) && !unitAt(cs, h)?.ghost) || cs.enemies.some((e) => e.ghost && eq(e.ghost, h)) || (hurtsCrystals(card) && isCrystalAt(cs, h)) || (isTrapAt(cs, h) && card.effects.some((e) => DAMAGING.has(e.k))) || (isAntimatterTarget(cs, card, h))
const isAntimatterTarget = (cs: CombatState, card: Card, h: Hex) => card.effects.some((e) => e.k === "antimatter") && (cellAt(cs, h)?.t === "rock" || cellAt(cs, h)?.t === "prism")
const isTrapAt = (cs: CombatState, h: Hex) => cellAt(cs, h)?.t === "trap" && !unitAt(cs, h)
export const crystalHp = (cs: CombatState, h: Hex) => cellAt(cs, h)?.hp ?? BALANCE.crystalHp
const hasUnitEffect = (card: Card) => card.effects.some((e) => ["ripple", "quakeshell", "chill", "cryolance", "hoard", "arsenal", "breach", "magnet", "ricochet", "impulse", "hunt", "finale", "retaliate", "tremor", "bifurcate", "snipe", "recoil", "photon", "dazzle", "antimatter", "bribe", "escalate", "lockon", "immerse", "redline", "ambush", "resonance", "geostrike", "zap", "discharge", "bleed", "acid", "dissolve", "snare", "dmg", "burn", "fracture", "push", "pull", "stun", "fracturedmg", "blockdmg", "swap", "decrypt", "combust", "hijack", "execute", "weaken", "meltdown"].includes(e.k))

const ENEMY_FX = new Set(["ripple", "quakeshell", "chill", "cryolance", "hoard", "arsenal", "breach", "magnet", "ricochet", "impulse", "hunt", "finale", "retaliate", "tremor", "aftershock", "bifurcate", "snipe", "recoil", "photon", "dazzle", "antimatter", "bribe", "escalate", "lockon", "immerse", "redline", "ambush", "resonance", "geostrike", "zap", "discharge", "bleed", "acid", "dissolve", "snare", "weaken", "meltdown", "plunder", "dmg", "burn", "fracture", "push", "pull", "stun", "fracturedmg", "blockdmg", "swap", "decrypt", "combust", "hijack", "execute", "absorb", "lifesteal", "chain"])
const COST_FX = new Set(["selfdmg", "corrupt"])

export function needsEnemyInArea(card: Card): boolean {
  const k = card.target.kind
  if (k === "self" || k === "blink" || k === "dash") return false
  return card.effects.some((e) => ENEMY_FX.has(e.k)) && card.effects.every((e) => ENEMY_FX.has(e.k) || COST_FX.has(e.k))
}

export function validTargets(cs: CombatState, card: Card): Hex[] {
  if (card.target.kind === "photon") return photonTargets(cs, card)
  const raw = rawTargets(cs, card)
  if (card.effects.some((e) => e.k === "warp") && !(cs.allies ?? []).some((a) => a.hp > 0)) return []
  if (!needsEnemyInArea(card)) return raw
  const movesUnits = card.effects.some((e) => e.k === "push" || e.k === "pull")
  const useful = (h: Hex) => isTargetAt(cs, card, h) || (movesUnits && (cs.allies ?? []).some((a) => eq(a.pos, h)))
  const memo = new Map<string, boolean>()
  return raw.filter((h) => {
    const k = key(h)
    if (!memo.has(k)) memo.set(k, affectedCells(cs, card, card.target.kind === "nova" ? null : h).some(useful))
    return memo.get(k)!
  })
}

const BLOCKING_FX = new Set(["voidify", "planet", "blackhole", "kindle", "pulsar", "portal"])

/** Whether this card would cut the board in two by blocking `h`. */
export function cardSplits(cs: CombatState, card: Card, h: Hex): boolean {
  if (!card.target.needsEmpty || !card.effects.some((e) => BLOCKING_FX.has(e.k))) return false
  return splitsBoard(cs.cells, h) || (card.effects.some((e) => e.k === "portal") && !portalHome(cs, h))
}

function rawTargets(cs: CombatState, card: Card): Hex[] {
  const t = card.target
  const hero = cs.hero.pos
  const range = t.range ?? 1
  const all = Object.values(cs.cells).map((c) => ({ q: c.q, r: c.r }))
  switch (t.kind) {
    case "self":
    case "nova":
      return [hero]
    case "adjacent":
      return neighbors(hero).filter((h) => cellAt(cs, h) && (!t.needsEnemy || isTargetAt(cs, card, h)))
    case "arc":
      return neighbors(hero).filter((h) => cellAt(cs, h))
    case "ranged":
      return all.filter((h) => dist(h, hero) <= range && dist(h, hero) >= 1 && (!t.needsEnemy || isTargetAt(cs, card, h)) && lineOfSight(cs, hero, h))
    case "cell":
      return all.filter((h) => {
        const soil = t.needsEmpty && card.effects.some((e) => e.k === "spore")
        if (dist(h, hero) > range || (dist(h, hero) < 1 && !soil && !(t.radius && !t.needsEmpty))) return false
        if (soil) return cellAt(cs, h).t === "floor" || cellAt(cs, h).t === "coolant"
        if (t.needsEmpty) return cellAt(cs, h).t === "floor" && !unitAt(cs, h) && !cardSplits(cs, card, h)
        return true
      })
    case "blink": {
      const reach = card.effects.some((e) => e.k === "dephase") ? timing(cs) : range
      if (reach <= 0) return [hero]
      return all.filter((h) => dist(h, hero) <= reach && dist(h, hero) >= 1 && canStand(cs, h, hasPerk(cs, "terraforming"), cs.hero))
    }
    case "line": {
      const out: Hex[] = []
      for (let d = 0; d < 12; d++) {
        const tr = rayTrace(cs, hero, d, range)
        const ok = !t.needsEnemy || (tr.impact && isTargetAt(cs, card, tr.impact))
        if (ok && tr.path.length) out.push(...tr.path)
      }
      return out
    }
    case "beam": {
      const out: Hex[] = []
      for (let d = 0; d < 12; d++) {
        const tr = beamPath(cs, hero, d, range)
        if (tr.length && (!hasUnitEffect(card) || tr.some((h) => isEnemyAt(cs, h)))) out.push(...tr)
      }
      return out
    }
    case "photon":
      return photonDirs(cs).flat()
    case "dash": {
      const out: Hex[] = []
      for (let d = 0; d < 6; d++) {
        let h = hero
        for (let i = 0; i < range; i++) {
          h = neighbor(h, d)
          if (isEnemyAt(cs, h)) {
            out.push(h)
            break
          }
          if (!canStand(cs, h)) break
          out.push(h)
        }
      }
      return out
    }
  }
}

function beamPath(cs: CombatState, from: Hex, d12: number, range: number): Hex[] {
  const out: Hex[] = []
  for (const h of rayCells(from, d12, range)) {
    const c = cellAt(cs, h)
    if (c?.t === "crystal") {
      out.push(h)
      break
    }
    if (!c || isBlockingTerrain(c.t)) break
    out.push(h)
  }
  return out
}

const PHOTON_MAX_CELLS = 240
const PHOTON_MAX_BRANCHES = 12

export type PhotonColor = "white" | "red" | "violet" | "blue"

export interface PhotonPath {
  segs: Hex[][]
  segPower: number[]
  segColor: PhotonColor[]
  segOut: (Hex | null)[]
  bouncesAt: Hex[]
  splitsAt: Hex[]
  diffractAt: Hex[]
  crystals: Hex[]
  hits: { h: Hex; n: number; seg: number; p: number; color: PhotonColor }[]
  absorbs: { h: Hex; p: number; seg: number }[]
  releases: PhotonRelease[]
  prisms: Hex[]
}

export interface PhotonRelease {
  from: Hex
  dir: number
  p: number
  line: Hex[]
  band: Hex[]
  hits: { h: Hex; n: number }[]
  rocks: Hex[]
  boom: { h: Hex; n: number }[]
}

export const CONDENSER_BLAST = 6

const condenserAt = (cs: CombatState, h: Hex): Unit | undefined => cs.allies?.find((a) => a.hp > 0 && a.auto === "condenser" && eq(a.pos, h))

export const PRISM_BLAST = 6

export const prismAt = (cs: CombatState, h: Hex): Unit | undefined => cs.allies?.find((a) => a.hp > 0 && a.auto === "prism" && eq(a.pos, h))

function bandRun(cs: CombatState, start: Hex, d: number, includeStart: boolean): Hex[] {
  const out: Hex[] = []
  let h = includeStart ? start : neighbor(start, d)
  for (let i = 0; i < 64 && cellAt(cs, h); i++) {
    out.push(h)
    h = neighbor(h, d)
  }
  return out
}

export function condenserBand(cs: CombatState, from: Hex, d: number): { line: Hex[]; band: Hex[] } {
  const line = bandRun(cs, from, d, false)
  const band = [...line, ...bandRun(cs, neighbor(from, d - 1), d, true), ...bandRun(cs, neighbor(from, d + 1), d, true)]
  return { line, band }
}

export const condenserFacing = (cs: CombatState, at: Hex): number => dirTo(cs.hero.pos, at)

export function condenserReleases(cs: CombatState, stores: { h: Hex; p: number }[]): PhotonRelease[] {
  const merged: { h: Hex; p: number }[] = []
  for (const s of stores) {
    const m = merged.find((x) => eq(x.h, s.h))
    if (m) m.p += s.p
    else merged.push({ h: s.h, p: s.p })
  }
  const foes = cs.enemies.filter((e) => e.hp > 0)
  const out: PhotonRelease[] = []
  for (const m of merged) {
    if (m.p <= 0) continue
    const d = condenserAt(cs, m.h)?.facing ?? 0
    const { line, band } = condenserBand(cs, m.h, d)
    if (!line.length) continue
    const hits = foes
      .filter((u) => band.some((b) => eq(b, u.pos)))
      .sort((a, b) => dist(m.h, a.pos) - dist(m.h, b.pos))
      .map((u) => ({ h: u.pos, n: m.p }))
    const rocks = band.filter((b) => cellAt(cs, b)?.t === "rock")
    const boom = neighbors(m.h).flatMap((h) => (foes.some((u) => eq(u.pos, h)) ? [{ h, n: CONDENSER_BLAST }] : []))
    out.push({ from: m.h, dir: d, p: m.p, line, band, hits, rocks, boom })
  }
  return out
}

export const photonBounces = (_cs: CombatState): number => 5

const isSplitter = (cs: CombatState, h: Hex) => {
  const t = cellAt(cs, h)?.t
  return t === "prism" || t === "crystal" || !!prismAt(cs, h)
}

const photonEnergetic = (cs: CombatState, h: Hex) => {
  const t = cellAt(cs, h)?.t
  return t === "star" || t === "pulsar"
}

const photonWall = (cs: CombatState, h: Hex, extra?: Hex) => {
  if (extra && eq(extra, h)) return true
  const cl = cellAt(cs, h)
  return !!cl && (isBlockingTerrain(cl.t) || !!cs.allies?.some((a) => a.hp > 0 && a.auto !== "condenser" && a.auto !== "prism" && eq(a.pos, h)))
}

export function photonMirror(cs: CombatState, cur: Hex, d: number, extra?: Hex, at: Hex = cur): number {
  const back = (d + 6) % 12
  let sx = 0
  let sy = 0
  for (let w = 0; w < 6; w++) {
    if (!photonWall(cs, neighbor(cur, w), extra)) continue
    const wa = (w * Math.PI) / 3
    if (Math.cos(wa) * Math.cos((d * Math.PI) / 6) + Math.sin(wa) * Math.sin((d * Math.PI) / 6) <= 0.01) continue
    sx += Math.cos(wa)
    sy += Math.sin(wa)
  }
  if (Math.hypot(sx, sy) < 1e-6) return back
  const n = (Math.round(Math.atan2(sy, sx) / (Math.PI / 6)) + 18) % 12
  const nd = (((2 * n - d + 6) % 12) + 12) % 12
  const first = rayCells(at, nd, 2)[0]
  return first && photonWall(cs, first, extra) ? back : nd
}

export function photonPath(cs: CombatState, from: Hex, d12: number, bounces: number, dmg = 0, lens = false): PhotonPath {
  let lensLeft = lens
  const out: PhotonPath = { segs: [], segPower: [], segColor: [], segOut: [], bouncesAt: [], splitsAt: [], diffractAt: [], crystals: [], hits: [], absorbs: [], releases: [], prisms: [] }
  const seen = new Set<string>()
  const queue: { from: Hex; d: number; left: number; p: number; color: PhotonColor }[] = [{ from, d: ((d12 % 12) + 12) % 12, left: bounces, p: dmg, color: "white" }]
  let branches = 1
  let cells = 0
  while (queue.length && cells < PHOTON_MAX_CELLS) {
    const br = queue.shift()!
    let cur = br.from
    let { d, left, p } = br
    const color = br.color
    for (let again = true; again && cells < PHOTON_MAX_CELLS; ) {
      again = false
      const seg: Hex[] = [cur]
      const idx = out.segs.push(seg) - 1
      out.segPower.push(p)
      out.segColor.push(color)
      out.segOut.push(null)
      for (const h0 of rayCells(cur, d, PHOTON_MAX_CELLS)) {
        if (cells >= PHOTON_MAX_CELLS) break
        const h = h0
        if (isSplitter(cs, h) && !out.splitsAt.some((x) => eq(x, h))) {
          const prismUnit = !!prismAt(cs, h)
          const prism = prismUnit || cellAt(cs, h)!.t === "prism"
          if (!prism && !out.crystals.some((x) => eq(x, h))) out.crystals.push(h)
          if (left > 0 && branches + 2 <= PHOTON_MAX_BRANCHES) {
            seg.push(h)
            cells++
            out.splitsAt.push(h)
            if (prismUnit) out.prisms.push(h)
            branches += 2
            if (prism) queue.push({ from: h, d: (d + 10) % 12, left: left - 1, p, color: "red" }, { from: h, d, left: left - 1, p, color: "violet" }, { from: h, d: (d + 2) % 12, left: left - 1, p, color: "blue" })
            else queue.push({ from: h, d: (d + 2) % 12, left: left - 1, p, color }, { from: h, d: (d + 10) % 12, left: left - 1, p, color })
            break
          }
        }
        if (!cellAt(cs, h)) {
          out.segOut[idx] = rayCells(seg[seg.length - 1], d, 14).at(-1) ?? null
          break
        }
        if (condenserAt(cs, h)) {
          seg.push(h)
          cells++
          if (p > 0) out.absorbs.push({ h, p, seg: idx })
          break
        }
        if (photonWall(cs, h)) {
          if (left > 0) {
            seg.push(h)
            cells++
            out.bouncesAt.push(h)
            const nd = photonMirror(cs, cur, d, undefined, h)
            left--
            if (photonEnergetic(cs, h)) p *= 2
            if (lensLeft) {
              lensLeft = false
              p *= 2
            }
            if (nd === (d + 6) % 12 && branches + 1 <= PHOTON_MAX_BRANCHES) {
              branches++
              queue.push({ from: h, d: (d + 4) % 12, left, p, color }, { from: h, d: (d + 8) % 12, left, p, color })
              break
            }
            d = nd
            cur = h
            again = true
            break
          }
        }
        seg.push(h)
        cells++
        cur = h
        const e = cs.enemies.find((x) => x.hp > 0 && eq(x.pos, h))
        if (e && p > 0 && !seen.has(e.id)) {
          seen.add(e.id)
          out.hits.push({ h, n: p, seg: idx, p, color })
          out.diffractAt.push(h)
          p -= Math.ceil(p / (hasPerk(cs, "photonics") ? 4 : 2))
          if (p > 0 && left > 0 && branches + 2 <= PHOTON_MAX_BRANCHES) {
            branches += 2
            out.bouncesAt.push(h)
            queue.push({ from: h, d: (d + 4) % 12, left: left - 1, p, color }, { from: h, d: (d + 8) % 12, left: left - 1, p, color })
          }
          if (p > 0) queue.push({ from: h, d, left, p, color })
          break
        }
      }
    }
  }
  if (out.absorbs.length) out.releases = condenserReleases(cs, out.absorbs)
  return out
}

function photonDirs(cs: CombatState): Hex[][] {
  const out: Hex[][] = []
  for (let d = 0; d < 12; d++) {
    const ray: Hex[] = []
    for (const h of rayCells(cs.hero.pos, d, PHOTON_MAX_CELLS)) {
      const cl = cellAt(cs, h)
      if (!cl) break
      if (isSplitter(cs, h)) {
        ray.push(h)
        break
      }
      if (isBlockingTerrain(cl.t)) break
      ray.push(h)
    }
    out.push(ray)
  }
  return out
}

function photonTargets(cs: CombatState, _card: Card): Hex[] {
  return photonDirs(cs).flatMap((ray, d) => {
    if (ray.length) return ray
    const first = rayCells(cs.hero.pos, d, 2)[0]
    return first && cellAt(cs, first) ? [first] : []
  })
}

export function photonPlan(cs: CombatState, run: RunState, card: Card, target: Hex | null): (PhotonPath & { base: number; dazzle: boolean }) | null {
  const fx = card.effects.find((e): e is Extract<Effect, { k: "photon" | "dazzle" }> => e.k === "photon" || e.k === "dazzle")
  if (!fx || !target) return null
  const atk = attackBonusNow(cs, run, computeMods(run)) + ((cs.cloak ?? 0) > 0 && hasPerk(cs, "stealth") ? 2 : 0)
  const base = fx.n + (cs.focus?.dmg ?? 0) + atk + (cs.empower ?? 0)
  return { ...photonPath(cs, cs.hero.pos, rayDirFor(cs, target), photonBounces(cs), base, !!cs.focus), base, dazzle: fx.k === "dazzle" }
}

function firePhoton(c: Ctx, d12: number, bounces: number, base: number, o: { dazzle?: boolean; label?: Loc; lens?: boolean; hold?: boolean } = {}): number {
  const cs = c.cs
  const hero = cs.hero
  const path = photonPath(cs, hero.pos, d12, bounces, base, !!o.lens)
  let dealt = 0
  path.segs.forEach((seg, i) => {
    const end = path.segOut[i] ?? seg[seg.length - 1]
    if (seg.length > 1 || path.segOut[i]) c.ev.push({ t: "ray", from: seg[0], to: end, p: path.segPower[i] ?? base, color: path.segColor[i] ?? "white" })
    for (const hit of path.hits) {
      if (hit.seg !== i) continue
      const u = cs.enemies.find((e) => e.hp > 0 && eq(e.pos, hit.h))
      if (!u) continue
      const amp = hit.p - base
      if (amp > 0) c.fxNote = { fr: `+${amp} rebond${amp > 1 ? "s" : ""}`, en: `+${amp} bounce${amp > 1 ? "s" : ""}` }
      else c.fxNote = undefined
      dealt += damage(c, u, hit.n, { kind: "normal", from: hero.pos, unit: hero, indirect: true, label: o.label })
      c.fxNote = undefined
      if (o.dazzle && u.hp > 0) {
        for (const it of u.intents) if ("dmg" in it && typeof it.dmg === "number") it.dmg = Math.max(0, it.dmg - 1)
        c.ev.push({ t: "text", at: u.pos, text: { fr: "Affaibli -1", en: "Weakened -1" } })
      }
      if (u.hp > 0) {
        if (hit.color === "red") addStatus(c, u, "burn", 2 + c.mods.burnBonus)
        else if (hit.color === "violet") addStatus(c, u, "fracture", 1)
        else if (hit.color === "blue") afflict(c, u, "chill", 1)
      }
    }
  })
  for (const h of path.crystals) breakCrystal(c, h)
  for (const h of path.prisms) {
    const a = prismAt(cs, h)
    if (!a) continue
    clog(c, "good", (l) => (l === "fr" ? "Prisme : il explose après avoir décomposé le Rayon." : "Prism: it explodes after splitting the Beam."))
    dealt += selfDestruct(c, a, PRISM_BLAST, { fr: "Prisme", en: "Prism" })
  }
  for (const ab of path.absorbs) {
    const a = condenserAt(cs, ab.h)
    if (a) a.store = (a.store ?? 0) + ab.p
  }
  if (!o.hold) dealt += releaseCondensers(c, path.releases)
  const n = path.bouncesAt.length + path.splitsAt.length
  if (n > 0 && cs.phase === "player") {
    ultiCount(c, "bounce", n)
    synergyFire(c, "photonics")
  }
  return dealt
}

function selfDestruct(c: Ctx, a: Unit, n: number, label: Loc): number {
  const cs = c.cs
  let dealt = 0
  const ring = neighbors(a.pos).filter((h) => cellAt(cs, h))
  c.ev.push({ t: "blast", cells: ring })
  const near = ring.map((h) => cs.enemies.find((e) => e.hp > 0 && eq(e.pos, h))).filter((u): u is Unit => !!u)
  c.fxNote = { fr: `Explosion : ${label.fr}`, en: `Explosion: ${label.en}` }
  grouped(c, () => {
    for (const u of near) dealt += damage(c, u, n, { kind: "normal", from: a.pos, unit: cs.hero, indirect: true, label })
  }, near.length > 1)
  c.fxNote = undefined
  kill(c, a, { kind: "self" })
  return dealt
}

function releaseCondensers(c: Ctx, plan?: PhotonRelease[]): number {
  const cs = c.cs
  const stored = (cs.allies ?? []).filter((a) => a.hp > 0 && a.auto === "condenser" && (a.store ?? 0) > 0)
  if (!stored.length) return 0
  const releases = plan?.length ? plan : condenserReleases(cs, stored.map((a) => ({ h: a.pos, p: a.store! })))
  let dealt = 0
  for (const r of releases) {
    const a = condenserAt(cs, r.from)
    if (!a || !(a.store ?? 0)) continue
    const p = a.store!
    a.store = 0
    const last = r.line[r.line.length - 1]
    c.ev.push({ t: "ray", from: { ...r.from }, to: { ...last }, p, color: "white", wide: true })
    const items: { d: number; run: () => void }[] = []
    for (const h of r.rocks) {
      items.push({
        d: dist(r.from, h),
        run: () => {
          const cl = cellAt(cs, h)
          if (!cl || cl.t !== "rock") return
          cl.t = "floor"
          delete cl.hp
          c.ev.push({ t: "terrain", at: { ...h }, terrain: "floor" })
        },
      })
    }
    for (const hit of r.hits) {
      items.push({
        d: dist(r.from, hit.h),
        run: () => {
          const u = cs.enemies.find((e) => e.hp > 0 && eq(e.pos, hit.h))
          if (!u) return
          c.fxNote = { fr: `Condensateur : ${p} stockés`, en: `Condenser: ${p} stored` }
          dealt += damage(c, u, p, { kind: "normal", from: r.from, unit: cs.hero, indirect: true, label: { fr: "Condensateur", en: "Condenser" } })
          c.fxNote = undefined
        },
      })
    }
    items.sort((x, y) => x.d - y.d).forEach((it) => it.run())
    clog(c, "good", (l) => (l === "fr" ? `Condensateur : décharge de ${p} en faisceau large.` : `Condenser: discharges ${p} in a wide beam.`))
    dealt += selfDestruct(c, a, CONDENSER_BLAST, { fr: "Condensateur", en: "Condenser" })
  }
  return dealt
}

export function rayDirFor(cs: CombatState, target: Hex): number {
  return rayDir(cs.hero.pos, target) ?? dirTo(cs.hero.pos, target) * 2
}

export function directionFor(cs: CombatState, card: Card, target: Hex): number {
  const ax = axisDir(cs.hero.pos, target)
  return ax ?? dirTo(cs.hero.pos, target)
}

export function waveRings(cs: CombatState, center: Hex, n: number, fromShip: boolean): { h: Hex; n: number }[] {
  const out: { h: Hex; n: number }[] = []
  const far = Math.max(0, ...Object.values(cs.cells).map((h) => dist(h, center)))
  let p = n
  for (let d = fromShip ? 1 : 0; d <= far; d++) {
    if (d > 1) {
      if (p / 2 < 1) break
      p = Math.ceil(p / 2)
    }
    if (p < 1) break
    for (const h of ring(center, d)) if (cellAt(cs, h)) out.push({ h, n: p })
  }
  return out
}

const waveFx = (card: Card) => card.effects.find((e): e is Extract<Effect, { k: "ripple" | "quakeshell" }> => e.k === "ripple" || e.k === "quakeshell")

export function waveCells(cs: CombatState, card: Card, target: Hex | null): { h: Hex; n: number }[] | null {
  const wv = waveFx(card)
  if (!wv) return null
  const center = wv.k === "ripple" ? cs.hero.pos : target
  return center ? waveRings(cs, center, wv.n, wv.k === "ripple") : []
}

export function affectedCells(cs: CombatState, card: Card, target: Hex | null): Hex[] {
  const wv = waveFx(card)
  if (wv) {
    const center = wv.k === "ripple" ? cs.hero.pos : target
    return center ? waveRings(cs, center, wv.n, wv.k === "ripple").map((w) => w.h) : []
  }
  const t = card.target
  const hero = cs.hero.pos
  switch (t.kind) {
    case "self":
    case "blink":
      return []
    case "nova":
      return neighbors(hero).filter((h) => cellAt(cs, h))
    case "adjacent":
    case "ranged":
      return target ? [target] : []
    case "arc": {
      if (!target) return []
      const d = dirTo(hero, target)
      return [mod6(d - 1), d, mod6(d + 1)].map((x) => neighbor(hero, x)).filter((h) => cellAt(cs, h))
    }
    case "cell":
      if (!target) return []
      return t.radius ? spiral(target, t.radius).filter((h) => cellAt(cs, h)) : [target]
    case "line": {
      if (!target) return []
      const tr = rayTrace(cs, hero, rayDirFor(cs, target), t.range ?? 3)
      return tr.impact ? [tr.impact] : []
    }
    case "beam":
      if (!target) return []
      return beamPath(cs, hero, rayDirFor(cs, target), t.range ?? 3)
    case "photon": {
      if (!target) return []
      const p = photonPath(cs, hero, rayDirFor(cs, target), photonBounces(cs), 99)
      return [...p.hits.map((x) => x.h), ...p.crystals]
    }
    case "dash": {
      if (!target) return []
      const d = directionFor(cs, card, target)
      const dest = dashDestination(cs, hero, d, target)
      const beyond = neighbor(dest, d)
      return isEnemyAt(cs, beyond) ? [beyond] : []
    }
  }
}

function dashDestination(cs: CombatState, from: Hex, d: number, target: Hex): Hex {
  let h = from
  const n = dist(from, target)
  for (let i = 0; i < n; i++) {
    const next = neighbor(h, d)
    if (!canStand(cs, next, false, cs.hero)) break
    h = next
  }
  return h
}

export function rangeCells(cs: CombatState, card: Card): Hex[] {
  const t = card.target
  if (t.kind === "self" || t.kind === "nova" || t.kind === "adjacent" || t.kind === "arc") return []
  if (t.kind === "photon") return photonDirs(cs).flat()
  const cells = t.kind === "beam" ? Array.from({ length: 12 }, (_, d) => beamPath(cs, cs.hero.pos, d, t.range ?? 1)).flat() : rawTargets(cs, { ...card, target: { ...t, needsEnemy: false } })
  return cells.filter((h) => !eq(h, cs.hero.pos) && !isBlockingTerrain(cellAt(cs, h).t))
}

type Qty = Partial<Record<Scale, number>>

function scaleValue(c: Ctx, sc: Scale, qty: Qty): number {
  if (qty[sc] !== undefined) return qty[sc]!
  const hero = c.cs.hero
  switch (sc) {
    case "corruption10":
      return Math.floor(c.run.corruption / 10)
    case "missingHp10":
      return Math.floor((hero.maxHp - hero.hp) / 10)
    case "gold25":
      return Math.floor(c.run.gold / 25)
    case "enemies":
      return c.cs.enemies.filter((e) => !e.illusion).length
    case "allies":
      return (c.cs.allies ?? []).length
    default:
      return 0
  }
}

function condOk(c: Ctx, r: Passive): boolean {
  const h = c.cs.hero
  if (r.cond === "fullHp") return h.hp >= h.maxHp
  if (r.cond === "lowHp") return h.hp <= h.maxHp / 2
  return true
}

function triggerPassives(c: Ctx, trig: Trigger, info: { aspect?: string; source?: Unit; qty?: Qty; subject?: Unit; at?: Hex } = {}): void {
  if (c.cs.phase === "lost") return
  if (trig === "terrainMade") {
    const last = [...c.ev].reverse().find((e): e is Extract<GameEvent, { t: "terrain" }> => e.t === "terrain")
    if (last && last.terrain !== "floor") {
      const kinds = new Set(c.cs.ultiTerrains ?? [])
      if (!kinds.has(last.terrain)) {
        kinds.add(last.terrain)
        c.cs.ultiTerrains = [...kinds]
        ultiCount(c, "terrainKinds")
      }
    }
  } else ultiCount(c, trig, 1, info.aspect)
  synergyHook(c, trig, info)
  if (c.depth > 6) return
  c.depth += 1
  try {
    triggerPassivesInner(c, trig, info)
  } finally {
    c.depth -= 1
  }
}

function triggerPassivesInner(c: Ctx, trig: Trigger, info: { aspect?: string; source?: Unit; qty?: Qty }): void {
  for (const r of c.run.passives) {
    if (r.trigger !== trig) continue
    if (trig === "healed" && r.effect.k === "heal") continue
    if (trig === "aspectPlayed" && !(r.aspects?.length ? r.aspects.includes(info.aspect as Aspect) : r.aspect === info.aspect)) continue
    if (!condOk(c, r)) continue
    if (r.every) {
      if (trig === "turnStart") {
        if (c.cs.turn % r.every !== 0) continue
      } else if (trig === "cardsPlayed") {
        if (c.cs.cardsThisTurn % r.every !== 0) continue
      } else {
        const n = (c.cs.passiveCounters[r.uid] ?? 0) + 1
        c.cs.passiveCounters[r.uid] = n
        if (n % r.every !== 0) continue
      }
    }
    const n = "n" in r.effect ? (r.scale ? Math.floor(r.effect.n * scaleValue(c, r.scale, info.qty ?? {})) : r.effect.n) : 0
    if (r.effect.k !== "stat" && n <= 0) continue
    applyPassive(c, r, n, info.source)
    if (c.cs.phase === "lost") return
  }
}

function applyPassive(c: Ctx, r: Passive, n: number, source?: Unit): void {
  const prev = c.cause
  c.cause = r.name
  clog(c, "info", (l) => `${l === "fr" ? "Passif" : "Passive"} ${r.name[l]} : ${passiveEffectShort(r, n, l)}`)
  try {
    applyPassiveInner(c, r, n, source)
  } finally {
    c.cause = prev
  }
}

function applyPassiveInner(c: Ctx, r: Passive, n: number, source?: Unit): void {
  const e = r.effect
  const hero = c.cs.hero
  c.ev.push({ t: "passive", uid: r.uid, n })
  switch (e.k) {
    case "block":
      gainBlock(c, hero, n)
      break
    case "draw":
      drawCards(c, n)
      break
    case "energy":
      c.cs.energy += n
      break
    case "heal":
      heal(c, hero, n)
      break
    case "dmgAdjacent":
      for (const u of [...c.cs.enemies]) if (dist(u.pos, hero.pos) === 1) damage(c, u, n, { kind: "normal" })
      break
    case "dmgRandom": {
      if (!c.cs.enemies.length) break
      damage(c, c.rng.pick(c.cs.enemies), n, { kind: "normal" })
      break
    }
    case "burnRandom":
      if (c.cs.enemies.length) addStatus(c, c.rng.pick(c.cs.enemies), "burn", n)
      break
    case "burnAll":
      for (const u of c.cs.enemies) addStatus(c, u, "burn", n)
      break
    case "fractureAll":
      for (const u of c.cs.enemies) addStatus(c, u, "fracture", n)
      break
    case "fractureRandom":
      if (c.cs.enemies.length) addStatus(c, c.rng.pick(c.cs.enemies), "fracture", n)
      break
    case "thorns":
      if (source && source.hp > 0 && source !== hero && dist(source.pos, hero.pos) === 1) damage(c, source, n, { kind: "normal" })
      break
    case "empower":
      gainPower(c, n)
      break
    case "absorb":
      c.cs.absorb = (c.cs.absorb ?? 0) + n
      c.ev.push({ t: "text", at: hero.pos, text: { fr: `Absorption +${n}`, en: `Absorb +${n}` } })
      break
    case "moves":
      gainMoves(c, n)
      break
    case "storeEnergy":
      c.cs.storedEnergy = (c.cs.storedEnergy ?? 0) + n
      c.ev.push({ t: "text", at: hero.pos, text: { fr: `+${n} Énergie (prochain tour)`, en: `+${n} Energy (next turn)` } })
      break
    case "nextDraw":
      c.cs.bonusDraw = (c.cs.bonusDraw ?? 0) + n
      c.ev.push({ t: "text", at: hero.pos, text: { fr: `+${n} pioche (prochain tour)`, en: `+${n} draw (next turn)` } })
      break
    case "afflict":
      if (source && source.hp > 0 && source.side === "enemy") afflict(c, source, e.status, n)
      break
    case "gold":
      c.run.gold += n
      c.ev.push({ t: "text", at: hero.pos, text: { fr: `+${n} éclats`, en: `+${n} shards` } })
      break
    case "stat":
      break
  }
}

function gainPower(c: Ctx, n: number): void {
  if (n <= 0) return
  c.cs.empower = (c.cs.empower ?? 0) + n
  c.ev.push({ t: "text", at: c.cs.hero.pos, text: { fr: `+${n} Puissance`, en: `+${n} Power` } })
}

export function attackBonusNow(cs: CombatState, run: RunState, mods: Mods = computeMods(run)): number {
  let b = mods.attackBonus + (cs.absorb ?? 0)
  if (mods.lowHpAttack && cs.hero.hp <= cs.hero.maxHp / 2) b += mods.lowHpAttack
  if (mods.corruptionAttack) b += mods.corruptionAttack * Math.floor(run.corruption / 10)
  return b
}

export function isBehind(target: Unit, from: Hex): boolean {
  if (eq(from, target.pos)) return false
  const a = dirTo(target.pos, from)
  const diff = Math.min(mod6(a - target.facing), mod6(target.facing - a))
  return diff >= 2
}

function gainMoves(c: Ctx, n: number): void {
  if (n <= 0) return
  if (c.cs.turn === 0) c.cs.storedMoves = (c.cs.storedMoves ?? 0) + n
  else c.cs.freeMoves += n
  c.ev.push({ t: "text", at: c.cs.hero.pos, text: { fr: `+${n} déplacement${n > 1 ? "s" : ""}`, en: `+${n} move${n > 1 ? "s" : ""}` } })
  clog(c, "good", (l) => (l === "fr" ? `Toi : +${n} déplacement${n > 1 ? "s" : ""}` : `You: +${n} move${n > 1 ? "s" : ""}`) + (c.cause ? ` (${c.cause[l]})` : ""))
}

function gainBlock(c: Ctx, u: Unit, n: number): void {
  if (n <= 0 || u.side === "ally") return
  if (u.side === "enemy" && (u.corrode ?? 0) > 0) {
    c.ev.push({ t: "text", at: u.pos, text: { fr: "Corrodé", en: "Corroded" } })
    return
  }
  u.block += n
  c.ev.push({ t: "block", id: u.id, amount: n })
  clog(c, toneFor(c.cs, u, true), (l) => `${unitName(c.cs, u, l)} : +${n} ${l === "fr" ? "Armure" : "Block"}${c.cause ? ` (${c.cause[l]})` : ""}`)
}

function heal(c: Ctx, u: Unit, n: number): void {
  const amount = Math.min(n, u.maxHp - u.hp)
  if (amount <= 0) return
  if (u.side === "enemy" && (u.corrode ?? 0) > 0) return
  u.hp += amount
  c.ev.push({ t: "heal", id: u.id, amount })
  clog(c, toneFor(c.cs, u, true), (l) => `${unitName(c.cs, u, l)} : +${amount} ${l === "fr" ? "PV" : "HP"}${c.cause ? ` (${c.cause[l]})` : ""}`)
  if (u === c.cs.hero) triggerPassives(c, "healed")
}

function spreadBurn(c: Ctx): void {
  const cs = c.cs
  const want = new Map<Unit, number>()
  for (const u of cs.enemies) {
    const half = Math.floor(u.burn / 2)
    if (half <= 0 || u.hp <= 0) continue
    for (const h of neighbors(u.pos)) {
      const v = unitAt(cs, h)
      if (!v || v.side !== "enemy" || v.hp <= 0 || v === u) continue
      want.set(v, Math.max(want.get(v) ?? 0, half))
    }
  }
  let spread = 0
  const prevCause = c.cause
  c.cause = TXT.contagion
  for (const [v, n] of want) {
    const gain = n - v.burn
    if (gain <= 0 || v.hp <= 0) continue
    c.ev.push({ t: "text", at: v.pos, text: TXT.contagion })
    addStatus(c, v, "burn", gain)
    spread++
  }
  c.cause = prevCause
  if (spread) {
    triggerPassives(c, "contagion")
    chainHook(c, "contagion")
  }
}

function addStatus(c: Ctx, u: Unit, s: "burn" | "fracture" | "stun", n: number): void {
  if (n <= 0 || u.hp <= 0) return
  if (s === "burn" && u === c.cs.hero && hasPerk(c.cs, "plasma")) {
    c.ev.push({ t: "text", at: u.pos, text: { fr: "Immunisé au feu", en: "Fireproof" } })
    return
  }
  if (s === "stun" && u.side === "enemy" && speciesOf(c.cs, u)?.tier === "boss") {
    if ((u.stunGuard ?? 0) > 0) {
      c.ev.push({ t: "text", at: u.pos, text: TXT.immune })
      clog(c, "info", (l) => (l === "fr" ? `${unitName(c.cs, u, l)} est Tenace : immunisé à l'étourdissement.` : `${unitName(c.cs, u, l)} is Tenacious: immune to stun.`))
      return
    }
    u.stunGuard = BALANCE.bossStunGuard
  }
  if (s === "stun") u.stun = Math.max(u.stun, n)
  else u[s] += n
  c.ev.push({ t: "status", id: u.id, status: s, n })
  if (s !== "stun" && u.side === "enemy") afterAffliction(c, u, s)
  const names: Record<string, Loc> = { burn: { fr: "Brûlure", en: "Burn" }, fracture: { fr: "Fracture", en: "Fracture" }, stun: { fr: "étourdi", en: "stunned" } }
  clog(c, toneFor(c.cs, u, false), (l) => `${unitName(c.cs, u, l)} : ${s === "stun" ? names.stun[l] : `${names[s][l]} +${n} (${u[s]})`}${c.cause ? ` (${c.cause[l]})` : ""}`)
}

interface DmgSource {
  kind: DmgKind
  from?: Hex
  unit?: Unit
  indirect?: boolean
  label?: Loc
  pierce?: boolean
  bypass?: boolean
  /** Deals exactly its amount: no Fracture, Lock-on or coolant bonus. Block and shields still apply. */
  flat?: boolean
  el?: "shock"
}

export function shieldApplies(cs: CombatState, target: Unit, from: Hex | undefined): boolean {
  if (!from || !hasTrait(cs, target, "shielded") || eq(from, target.pos)) return false
  const a = dirTo(target.pos, from)
  const diff = Math.min(mod6(a - target.facing), mod6(target.facing - a))
  return diff <= 1
}

/** Turrets left on a unit; each return fire deals this much, then halves it. */
export function pointDefense(cs: CombatState, u: Unit): number {
  if (!hasTrait(cs, u, "thorns")) return 0
  return u.guns ?? BALANCE.pointDefense[cs.act ?? 1] ?? 8
}

/** What one hit on a neighbour with point defense costs the hero before Block, with each bonus `damage` will add. */
export function thornsHit(cs: CombatState, u: Unit): { total: number; parts: Loc[] } {
  const hero = cs.hero
  const guns = pointDefense(cs, u)
  if (!guns) return { total: 0, parts: [] }
  const parts: Loc[] = [{ fr: `${guns}`, en: `${guns}` }]
  let total = guns
  const add = (n: number, fr: string, en: string) => {
    if (!n) return
    total += n
    parts.push({ fr: `${n} ${fr}`, en: `${n} ${en}` })
  }
  add(hero.fracture, "Fracture", "Fracture")
  add(hero.lockon ?? 0, "Verrouillage", "Lock-on")
  add(inCoolant(cs, hero) && !hasPerk(cs, "hydraulics") && !hasPerk(cs, "terraforming") ? 1 : 0, "caloporteur", "coolant")
  return { total, parts }
}

export function damage(c: Ctx, target: Unit, amount: number, src: DmgSource): number {
  if (target.hp <= 0 || amount <= 0) return 0
  if (target.ghost) unshroud(c, target)
  if (src.unit && src.unit.side === "enemy" && target.side !== "enemy" && hasTrait(c.cs, src.unit, "piercing") && !src.pierce) src = { ...src, pierce: true }
  if (src.unit && src.unit !== target && src.unit.side === "enemy" && target.side === "enemy" && !(src.unit.hijack ?? 0) && speciesOf(c.cs, src.unit)?.tier === "boss") return 0
  if (c.breach && src.unit === c.cs.hero && src.kind === "normal") src = { ...src, pierce: true }
  let n = amount
  const parts: Loc[] = []
  const P = (fr: string, en: string) => parts.push({ fr, en })
  if (src.unit === c.cs.hero && c.hit && (amount === c.hit.total || c.fxNote)) {
    P(`base ${c.hit.base}`, `base ${c.hit.base}`)
    parts.push(...c.hit.parts)
  } else P(`base ${amount}`, `base ${amount}`)
  if (src.unit === c.cs.hero && c.fxNote) parts.push(c.fxNote)
  if ((src.kind === "normal" || src.kind === "bump") && !src.flat && target.fracture) {
    n += target.fracture
    P(`+${target.fracture} Fracture`, `+${target.fracture} Fracture`)
  }
  if (src.kind === "normal" && src.unit === c.cs.hero && target !== c.cs.hero && c.mods.backstabBonus && !src.indirect && isBehind(target, src.from ?? c.cs.hero.pos)) {
    n += c.mods.backstabBonus
    P(`+${c.mods.backstabBonus} dans le dos`, `+${c.mods.backstabBonus} backstab`)
    c.ev.push({ t: "text", at: target.pos, text: { fr: "Dans le dos !", en: "Backstab!" } })
  }
  if (src.kind === "normal" && !src.flat && target.lockon) {
    n += target.lockon
    P(`+${target.lockon} Verrouillage`, `+${target.lockon} Lock-on`)
  }
  if (src.kind === "normal" && target.lockon && src.unit === c.cs.hero && (c.cs.cloak ?? 0) > 0 && target.side === "enemy") {
    n += 3
    P("+3 Traqueur", "+3 Stalker")
    react(c, "stalker", target.pos)
  }
  if (src.kind === "normal" && src.unit === c.cs.hero && target !== c.cs.hero && hasPerk(c.cs, "ballistics") && dist(target.pos, c.cs.hero.pos) > 0) {
    const d = dist(target.pos, c.cs.hero.pos)
    n += d
    if (d > 3) {
      ultiCount(c, "longshot")
      synergyFire(c, "ballistics", target)
    }
    P(`+${d} Œil de lynx`, `+${d} Hawkeye`)
  }
  if (src.kind === "normal" && !src.flat && inCoolant(c.cs, target) && !(target === c.cs.hero && (hasPerk(c.cs, "hydraulics") || hasPerk(c.cs, "terraforming")))) {
    const k = target.side === "enemy" && hasPerk(c.cs, "terraforming") ? 2 : 1
    n += k
    P(`+${k} dans le caloporteur`, `+${k} in coolant`)
  }
  if (src.kind === "normal" && !src.indirect && !src.pierce && shieldApplies(c.cs, target, src.from ?? src.unit?.pos)) {
    n = Math.floor(n / 2)
    P("÷2 bouclier (coup de face)", "÷2 shield (frontal hit)")
    c.ev.push({ t: "text", at: target.pos, text: TXT.blocked })
  }
  if (src.unit?.illusion) {
    n = 0
    P("illusion : aucun dégât", "illusion: no damage")
  }
  if (target === c.cs.hero && src.unit && speciesOf(c.cs, src.unit)?.mech === "runekeeper" && cellAt(c.cs, target.pos)?.t === "sanctum") {
    const cl = cellAt(c.cs, target.pos)!
    cl.t = "floor"
    c.ev.push({ t: "terrain", at: { ...target.pos }, terrain: "floor" })
    c.ev.push({ t: "text", at: target.pos, text: { fr: "Le glyphe te protège", en: "The glyph shields you" } })
    clog(c, "good", (l) => (l === "fr" ? "Le glyphe absorbe l'attaque puis se brise." : "The glyph absorbs the attack, then breaks."))
    if (!Object.values(c.cs.cells).some((x) => x.t === "sanctum")) placeSanctums(c, c.rng)
    return 0
  }
  if (target === c.cs.hero && (c.cs.protect ?? 0) > 0 && src.unit !== c.cs.hero && n > 0) {
    c.cs.protect = (c.cs.protect ?? 0) - 1
    c.ev.push({ t: "text", at: target.pos, text: { fr: "Protégé", en: "Protected" } })
    clog(c, "good", (l) => (l === "fr" ? `Protection : ${n} dégâts annulés.` : `Protection: ${n} damage cancelled.`))
    return 0
  }
  if (target.side === "enemy" && !src.bypass) {
    const sp = speciesOf(c.cs, target)
    if (sp?.tier === "boss" && sp.mech) {
      const before = n
      n = bossGuard(c, target, sp.mech, n, src)
      if (n !== before) P(`énigme ${before} → ${n}`, `puzzle ${before} → ${n}`)
    }
    if (n <= 0) {
      const who = (l: Lang) => (src.label ? src.label[l] : src.unit ? unitName(c.cs, src.unit, l) : KIND_LABEL[src.kind][l])
      clog(c, "info", (l) => `${who(l)} → ${unitName(c.cs, target, l)} : 0 ${l === "fr" ? "dégât" : "damage"} [${parts.map((p) => p[l]).join(" · ")}]`)
      return 0
    }
  }
  if (target.side === "enemy" && (target.corrode ?? 0) > 0 && src.unit === c.cs.hero && hasPerk(c.cs, "fission")) {
    n += 2
    P("+2 Fission (Corrodé)", "+2 Fission (Corroded)")
  }
  if (src.pierce) P("perce l'Armure et les boucliers", "pierces Block and shields")
  let blocked = 0
  if (src.kind !== "self" && src.kind !== "fall" && !src.pierce) {
    blocked = Math.min(target.block, n)
    target.block -= blocked
  }
  const dealt = n - blocked
  target.hp -= dealt
  if (target.side === "enemy" && dealt > 0 && !c.enemyTurn) target.struck = c.cs.turn
  if (dealt > 0 && target.side === "enemy" && !c.enemyTurn && speciesOf(c.cs, target)?.mech === "cataclysm") breakFocus(c, target, dealt)
  if (target === c.cs.hero && dealt > 0 && !c.enemyTurn && hasPerk(c.cs, "hemotech") && (c.cs.bloodGuard ?? 0) < 15) {
    const g = Math.min(dealt, 15 - (c.cs.bloodGuard ?? 0))
    c.cs.bloodGuard = (c.cs.bloodGuard ?? 0) + g
    target.block += g
    c.ev.push({ t: "block", id: target.id, amount: g })
  }
  c.ev.push({ t: "damage", id: target.id, amount: dealt, blocked, kind: src.kind })
  if (src.kind === "fall") {
    clog(c, toneFor(c.cs, target, false), (l) => (target === c.cs.hero ? (l === "fr" ? `Tu frôles le vide : −${dealt} PV` : `You teeter over the void: −${dealt} HP`) : l === "fr" ? `${unitName(c.cs, target, l)} tombe dans le vide` : `${unitName(c.cs, target, l)} falls into the void`))
  } else if (dealt + blocked > 0) {
    const who = (l: Lang) => (src.label ? src.label[l] : src.unit ? unitName(c.cs, src.unit, l) : c.cause ? c.cause[l] : KIND_LABEL[src.kind][l])
    if (blocked) P(`−${blocked} absorbé${blocked > 1 ? "s" : ""} par l'Armure`, `−${blocked} absorbed by Block`)
    const detail = (l: Lang) => (parts.length > 1 ? ` [${parts.map((p) => p[l]).join(" · ")}]` : "")
    clog(c, toneFor(c.cs, target, false), (l) => `${who(l)} → ${unitName(c.cs, target, l)} : ${dealt} ${l === "fr" ? "dégât" : "damage"}${l === "fr" && dealt > 1 ? "s" : ""}${detail(l)}${target.hp <= 0 ? "" : ` · ${Math.max(0, target.hp)}/${target.maxHp} ${l === "fr" ? "PV" : "HP"}`}`)
  }
  if (target === c.cs.hero && dealt > 0) {
    c.cs.lastHit = src.unit?.species ?? (src.unit?.auto ? "normal" : src.kind)
    c.cs.damageTaken += dealt
    c.cs.lostHp = (c.cs.lostHp ?? 0) + dealt
    c.run.stats.damageTaken += dealt
  }
  if (target.side === "enemy" && dealt > 0 && !target.illusion) {
    const real = Math.max(0, dealt + Math.min(0, target.hp))
    c.cs.damageDealt = (c.cs.damageDealt ?? 0) + real
    c.run.stats.damageDealt = (c.run.stats.damageDealt ?? 0) + real
    c.cs.dealtThisTurn = (c.cs.dealtThisTurn ?? 0) + real
    c.run.stats.maxDamageInTurn = Math.max(c.run.stats.maxDamageInTurn ?? 0, c.cs.dealtThisTurn)
  }
  if (target.illusion && n > 0) target.hp = 0
  if (target === c.cs.hero && src.unit && src.unit !== target && dealt + blocked > 0 && src.kind === "normal") triggerPassives(c, "damaged", { source: src.unit })
  if (target === c.cs.hero && c.cs.spikes && src.unit && src.unit.side === "enemy" && src.unit.hp > 0 && src.kind === "normal" && dist(src.unit.pos, target.pos) === 1) {
    const charge = c.cs.spikes
    c.cs.spikes = 0
    damage(c, src.unit, charge, { kind: "normal", label: { fr: "Charge réactive", en: "Reactive Charge" } })
  }
  const after = () => {
    if (src.el === "shock" && target.side === "enemy" && !c.reacting && target.hp > 0) shockReactions(c, target)
    if (target !== c.cs.hero && src.kind === "normal" && !src.unit?.illusion && pointDefense(c.cs, target) > 0 && src.unit === c.cs.hero && dist(target.pos, c.cs.hero.pos) === 1) {
      const guns = pointDefense(c.cs, target)
      target.guns = Math.floor(guns / 2)
      if (!target.illusion) c.ev.push({ t: "projectile", from: { ...target.pos }, to: { ...c.cs.hero.pos }, enemy: true }, { t: "sync", id: target.id })
      damage(c, c.cs.hero, guns, { kind: "normal", unit: target, label: { fr: `Défense rapprochée (${unitName(c.cs, target, "fr")})`, en: `Point Defense (${unitName(c.cs, target, "en")})` } })
    }
    if (target.hp <= 0) kill(c, target, src)
  }
  if (c.deferPost) c.deferPost.push(after)
  else after()
  return dealt
}

function kill(c: Ctx, u: Unit, src: DmgSource): void {
  u.hp = 0
  if (src.kind !== "fall") clog(c, u === c.cs.hero || u.side === "ally" ? "bad" : "good", (l) => (u === c.cs.hero ? (l === "fr" ? "Tu meurs." : "You die.") : u.illusion ? (l === "fr" ? `${unitName(c.cs, u, l)} se dissipe : c'était une illusion.` : `${unitName(c.cs, u, l)} dissolves: it was an illusion.`) : l === "fr" ? `${unitName(c.cs, u, l)} est détruit.` : `${unitName(c.cs, u, l)} is destroyed.`))
  if (u === c.cs.hero) {
    c.ev.push({ t: "death", id: u.id })
    c.cs.phase = "lost"
    return
  }
  if (u.side === "ally") {
    const ai = c.cs.allies?.indexOf(u) ?? -1
    if (ai >= 0) c.cs.allies!.splice(ai, 1)
    c.ev.push({ t: "death", id: u.id })
    return
  }
  const idx = c.cs.enemies.indexOf(u)
  if (idx < 0) return
  c.cs.enemies.splice(idx, 1)
  c.ev.push({ t: "death", id: u.id, illusion: u.illusion })
  if (u.mine) {
    if (foes(c.cs).length === 0 && c.cs.phase === "player") c.cs.phase = "won"
    return
  }
  chainHook(c, "kill")
  if (u.core) coreBroken(c)
  const mate = u.twin ? c.cs.enemies.find((e) => e.id === u.twin && e.hp > 0) : undefined
  if (mate) {
    mate.fury = (mate.fury ?? 0) + 3
    mate.twin = undefined
    c.ev.push({ t: "text", at: mate.pos, text: { fr: "Deuil furieux", en: "Furious grief" } })
    clog(c, "bad", (l) => (l === "fr" ? `${unitName(c.cs, mate, l)} hurle la mort de son jumeau : attaques +3.` : `${unitName(c.cs, mate, l)} howls at its twin's death: attacks +3.`))
  }
  if (u.swarm && !c.enemyTurn) c.cs.swarmKill = c.cs.turn
  if (u.illusion) {
    c.ev.push({ t: "text", at: u.pos, text: TXT.illusion })
    triggerPassives(c, "illusion")
  } else {
    if (!u.core) dropLoot(c, u)
    if (u.species) (c.cs.slain ??= {})[u.species] = (c.cs.slain[u.species] ?? 0) + 1
    c.run.stats.kills += 1
    c.cs.killsThisTurn = (c.cs.killsThisTurn ?? 0) + 1
    c.run.stats.maxKillsInTurn = Math.max(c.run.stats.maxKillsInTurn ?? 0, c.cs.killsThisTurn)
    if (src.kind === "fall") {
      c.run.stats.voidKills += 1
      triggerPassives(c, "voidFall")
    }
    if (src.kind === "bump") c.run.stats.bumpKills += 1
    if (src.unit && src.unit.side === "enemy") c.run.stats.friendlyKills += 1
    triggerPassives(c, "kill", { subject: u, at: { ...u.pos } })
    if (hasPerk(c.cs, "predation") && !u.illusion) {
      c.cs.absorb = (c.cs.absorb ?? 0) + 1
      c.ev.push({ t: "text", at: c.cs.hero.pos, text: { fr: "Absorption +1", en: "Absorb +1" } })
      heal(c, c.cs.hero, 3)
    }
    if (u.fracture > 0) {
      const crit = hasPerk(c.cs, "fission")
      const cells = neighbors(u.pos).filter((h) => cellAt(c.cs, h))
      c.ev.push({ t: "text", at: u.pos, text: TXT.disintegrate })
      const reached = cells.filter((h) => unitAt(c.cs, h)?.side === "enemy")
      if (reached.length) c.ev.push({ t: "blast", cells: reached })
      triggerPassives(c, "disintegrate", { at: { ...u.pos } })
      chainHook(c, "disintegrate")
      grouped(c, () => {
        for (const h of cells) {
          const v = unitAt(c.cs, h)
          if (!v || v.side !== "enemy") continue
          if (crit) addStatus(c, v, "fracture", 1)
          damage(c, v, u.fracture, { kind: "normal", flat: true, from: u.pos, label: { fr: "Désintégration", en: "Disintegration" } })
        }
      })
    }
    if (hasTrait(c.cs, u, "explosive")) {
      c.ev.push({ t: "blast", cells: neighbors(u.pos) })
      grouped(c, () => {
        for (const h of neighbors(u.pos)) {
          const v = unitAt(c.cs, h)
          if (v) damage(c, v, 3 + c.run.act, { kind: "normal", from: u.pos, label: { fr: `Explosion (${unitName(c.cs, u, "fr")})`, en: `Explosion (${unitName(c.cs, u, "en")})` } })
        }
      })
    }
    if (hasTrait(c.cs, u, "splitting") && speciesOf(c.cs, u)?.tier !== "minion") {
      const minion = Object.values(c.cs.species).find((s) => s.tier === "minion")
      const free = neighbors(u.pos).filter((h) => canStand(c.cs, h))
      for (let i = 0; i < 2 && minion && free.length && c.cs.enemies.length < MAX_ENEMIES; i++) {
        const h = free.splice(Math.floor(c.rng.next() * free.length), 1)[0]
        if (!canStand(c.cs, h)) continue
        const m = spawnUnit(c.cs, minion, h, c.run)
        m.intents = [{ k: "idle" }]
        c.ev.push({ t: "spawn", id: m.id })
      }
    }
  }
  if (foes(c.cs).length === 0 && c.cs.phase === "player") c.cs.phase = "won"
}

function bumpDamage(c: Ctx): number {
  return BUMP_DMG + c.mods.bumpBonus
}

export function pushUnit(c: Ctx, u: Unit, d: number, n: number, opts: { pull?: boolean; byHero?: boolean; stopAt?: Hex } = {}): void {
  const from = { ...u.pos }
  pushSteps(c, u, d, n, opts)
  const moved = !eq(from, u.pos)
  if (!moved) {
    if (u.hp > 0) clog(c, "info", (l) => (l === "fr" ? `${unitName(c.cs, u, l)} ne bouge pas (bloqué ou trop lourd).` : `${unitName(c.cs, u, l)} does not move (blocked or too heavy).`))
    return
  }
  if (u.hp > 0) {
    const d = dist(from, u.pos)
    clog(c, "info", (l) => (l === "fr" ? `${unitName(c.cs, u, l)} est ${opts.pull ? "attiré" : "repoussé"} de ${d} case${d > 1 ? "s" : ""}${cellAt(c.cs, u.pos)?.t === "coolant" ? " (dérive dans le caloporteur)" : ""}.` : `${unitName(c.cs, u, l)} is ${opts.pull ? "pulled" : "pushed"} ${d} cell${d > 1 ? "s" : ""}${cellAt(c.cs, u.pos)?.t === "coolant" ? " (drifts in coolant)" : ""}.`))
  }
  if (u.side === "enemy" && c.cs.phase === "player") chainHook(c, "displaced")
  if (u.hp > 0 && (u.bleed ?? 0) > 0) {
    damage(c, u, u.bleed!, { kind: "burn", label: { fr: "Saignement", en: "Bleed" } })
    chainHook(c, "bleed")
  }
  if (u.hp > 0 && u.side === "enemy" && opts.byHero) {
    triggerPassives(c, "displaced", { source: u })
  }
  enteredCoolant(c, u)
}

/** Damage of `u` running into whatever is on `h`, and to it. */
function collide(c: Ctx, u: Unit, h: Hex): void {
  const cell = cellAt(c.cs, h)
  const other = cell ? unitAt(c.cs, h) : undefined
  chainHook(c, "collision")
  const bump = (bumpDamage(c) + (u.side === "enemy" && inCoolant(c.cs, u) && hasPerk(c.cs, "hydraulics") ? 2 : 0)) * (cell?.t === "rock" && hasPerk(c.cs, "terraforming") ? 2 : 1)
  damage(c, u, bump * rustMul(u), { kind: "bump" })
  if (other) damage(c, other, bump * rustMul(other), { kind: "bump" })
  if (cell?.t === "crystal") breakCrystal(c, h)
}

function pushSteps(c: Ctx, u: Unit, d: number, n: number, opts: { pull?: boolean; byHero?: boolean; stopAt?: Hex }): void {
  if (u.hp <= 0 || n <= 0) return
  if (hasTrait(c.cs, u, "heavy") || speciesOf(c.cs, u)?.tier === "boss" && hasTrait(c.cs, u, "heavy")) {
    c.ev.push({ t: "text", at: u.pos, text: TXT.heavy })
    return
  }
  const flying = hasTrait(c.cs, u, "flying")
  let glided = false
  const terra = u === c.cs.hero && hasPerk(c.cs, "terraforming")
  if (inCoolant(c.cs, u) && !(u === c.cs.hero && hasPerk(c.cs, "hydraulics")) && !terra) {
    glided = true
    n += 1
  }
  for (let i = 0; i < n; i++) {
    const next = neighbor(u.pos, d)
    if (opts.pull && eq(next, opts.stopAt ?? c.cs.hero.pos)) return
    const cell = cellAt(c.cs, next)
    const other = cell ? unitAt(c.cs, next) : undefined
    const hole = !!cell && terrainAt(c.cs, next, u) === "void"
    if (!cell || SOLID.has(cell.t) || cell.t === "crystal" || other) {
      c.ev.push({ t: "bump", id: u.id, at: u.pos, dir: d })
      if (opts.byHero) triggerPassives(c, "bump", { source: u })
      collide(c, u, next)
      return
    }
    if (hole && terra) {
      const from = u.pos
      u.pos = next
      c.ev.push({ t: "push", id: u.id, from, to: next })
      swallow(c)
      return
    }
    if (hole && !flying && u.side === "enemy" && speciesOf(c.cs, u)?.mech === "abyss") {
      abyssFall(c, u, next)
      return
    }
    if (hole && !flying && u.side === "enemy" && speciesOf(c.cs, u)?.tier === "boss") {
      c.ev.push({ t: "bump", id: u.id, at: u.pos, dir: d })
      c.ev.push({ t: "text", at: u.pos, text: { fr: "Se rattrape au bord", en: "Clings to the edge" } })
      damage(c, u, bumpDamage(c) * 2, { kind: "bump" })
      return
    }
    if (hole && !flying) {
      if (u === c.cs.hero) {
        c.ev.push({ t: "bump", id: u.id, at: u.pos, dir: d })
        if (hasPerk(c.cs, "gravitics")) c.ev.push({ t: "text", at: u.pos, text: { fr: "Le vide te retient", en: "The void holds you" } })
        else damage(c, u, FALL_HERO_DMG, { kind: "fall" })
        return
      }
      const from = u.pos
      u.pos = next
      c.ev.push({ t: "push", id: u.id, from, to: next })
      c.ev.push({ t: "fall", id: u.id, at: next })
      chainHook(c, "fall")
      damage(c, u, u.hp + u.block + 999, { kind: "fall" })
      return
    }
    const from = u.pos
    u.pos = next
    c.ev.push({ t: "push", id: u.id, from, to: next })
    if (cell.t === "trap") springTrap(c, u)
    if (cell.t === "coolant" && !glided && !terra) {
      glided = true
      n += 1
    }
    if (cell.t === "plasma") plasmaAt(c, u, next)
    if (cell.t === "rift" && enterRift(c, u)) return
  }
}

const rustMul = (u: Unit) => (u.side === "enemy" && (u.corrode ?? 0) > 0 ? 2 : 1)

function enterRift(c: Ctx, u: Unit): boolean {
  const cell = cellAt(c.cs, u.pos)
  if (!cell || cell.t !== "rift" || !cell.pair) return false
  const other = c.cs.cells[cell.pair]
  const to = { q: other.q, r: other.r }
  if (unitAt(c.cs, to)) return false
  const from = u.pos
  u.pos = to
  if (!u.ghost) c.ev.push({ t: "teleport", id: u.id, from, to })
  triggerPassives(c, "riftUsed")
  return true
}

/** Follows a path in which a wormhole entrance is directly followed by its exit. */
function walkPath(c: Ctx, u: Unit, path: Hex[], hidden = false): void {
  let leg = [path[0]]
  const flush = () => {
    if (leg.length > 1 && !hidden) c.ev.push({ t: "move", id: u.id, path: leg })
    u.pos = { ...leg[leg.length - 1] }
  }
  for (const h of path.slice(1)) {
    if (leg.length > 1 && cellAt(c.cs, leg[leg.length - 1])?.pair === key(h)) {
      flush()
      if (enterRift(c, u)) {
        leg = [{ ...h }]
        continue
      }
      return
    }
    leg.push(h)
  }
  flush()
  if (leg.length > 1) enterRift(c, u)
}

function drawCards(c: Ctx, n: number): void {
  let drawn = 0
  for (let i = 0; i < n; i++) {
    if (c.cs.hand.length >= 10) break
    if (!c.cs.draw.length) {
      if (!c.cs.discard.length) break
      c.cs.draw = c.rng.shuffle(c.cs.discard)
      c.cs.discard = []
      triggerPassives(c, "reshuffle")
      if (c.cs.hand.length >= 10 || !c.cs.draw.length) break
    }
    c.cs.hand.push(c.cs.draw.pop()!)
    drawn++
  }
  if (drawn) c.ev.push({ t: "draw", n: drawn })
}

function tutorCards(c: Ctx, n: number, tag: string): void {
  for (let i = 0; i < n; i++) {
    if (c.cs.hand.length >= 10) return
    let idx = -1
    for (let j = c.cs.draw.length - 1; j >= 0; j--) {
      if (cardHasTag(c.cs.draw[j], tag)) {
        idx = j
        break
      }
    }
    if (idx >= 0) {
      c.cs.hand.push(c.cs.draw.splice(idx, 1)[0])
      c.ev.push({ t: "draw", n: 1 })
      continue
    }
    const d = c.cs.discard.findIndex((x) => cardHasTag(x, tag))
    if (d >= 0) {
      c.cs.hand.push(c.cs.discard.splice(d, 1)[0])
      c.ev.push({ t: "draw", n: 1 })
      continue
    }
    drawCards(c, 1)
  }
}

function heroMoved(c: Ctx): void {
  triggerPassives(c, "move")
  fillGauge(c, 1)
}

export function arcReach(card: Card): number {
  const arc = card.effects.reduce((n, e) => n + (e.k === "zap" ? e.n : 0), 0)
  return 1 + Math.min(3, arc)
}

export function surgeChain(cs: CombatState, targets: Unit[], reach = 1): { u: Unit; from: Hex }[] {
  const out: { u: Unit; from: Hex }[] = []
  const add = (v: Unit, from: Hex) => {
    if (v.hp > 0 && cs.enemies.includes(v) && !out.some((o) => o.u === v)) out.push({ u: v, from })
  }
  for (const u of targets) add(u, cs.hero.pos)
  for (const v of cs.enemies) if (dist(v.pos, cs.hero.pos) <= 1) add(v, cs.hero.pos)
  for (;;) {
    let best: { v: Unit; from: Unit; d: number } | null = null
    for (const v of cs.enemies) {
      if (v.hp <= 0 || out.some((o) => o.u === v)) continue
      for (const o of out) {
        const d = dist(v.pos, o.u.pos)
        if (d <= reach && (!best || d < best.d)) best = { v, from: o.u, d }
      }
    }
    if (!best) break
    add(best.v, best.from.pos)
  }
  return out
}

function grouped(c: Ctx, fn: () => void, on = true): void {
  if (!on || c.deferPost) return fn()
  const start = c.ev.length
  const post: (() => void)[] = []
  c.deferPost = post
  try {
    fn()
  } finally {
    c.deferPost = undefined
  }
  const hits = c.ev.splice(start)
  if (hits.length) c.ev.push({ t: "chain", links: [], hits })
  for (const f of post) f()
}

function chainStrike(c: Ctx, links: { u: Unit; from: Hex }[], amount: number, src: DmgSource): number {
  if (!links.length) return 0
  const depth = new Map<string, number>()
  const lk = links.map(({ u, from }) => {
    const parent = links.find((l) => eq(l.u.pos, from))
    const d = parent ? (depth.get(parent.u.id) ?? 0) + 1 : 0
    depth.set(u.id, d)
    return { from: { ...from }, to: { ...u.pos }, depth: d }
  })
  const start = c.ev.length
  const post: (() => void)[] = []
  const prev = c.deferPost
  c.deferPost = post
  let total = 0
  for (const { u } of links) if (u.hp > 0) total += damage(c, u, amount, src)
  c.deferPost = prev
  const hits = c.ev.splice(start)
  c.ev.push({ t: "chain", links: lk, hits })
  for (const f of post) f()
  return total
}

export function surgeVictims(cs: CombatState, targets: Unit[], reach = 1): Unit[] {
  return surgeChain(cs, targets, reach).map((x) => x.u)
}

export function surgeReady(cs: CombatState, card: Card): boolean {
  if (!card.effects.some((e) => DAMAGING.has(e.k)) || card.effects.some((e) => e.k === "discharge")) return false
  const extra = card.effects.reduce((n, e) => n + (e.k === "static" ? 1 : e.k === "overload" ? Math.max(1, (cs.charge ?? 0) * ((e.x ?? 2) - 1)) : 0), 0)
  return (cs.charge ?? 0) + (cardHasAspect(card, "ionics") ? 1 : 0) + extra >= 3
}

export function timing(cs: CombatState): number {
  return (cs.moveCount ?? 0) % retargetEvery(cs)
}

export function gaugeSteps(card: Card): number {
  const k = card.target.kind
  const dephase = card.effects.some((e) => e.k === "dephase")
  return ((k === "blink" && !dephase) || k === "dash" ? 1 : 0) + card.effects.filter((e) => e.k === "crescendo" || e.k === "swap" || e.k === "recall").length
}

const NO_OVERDRIVE = new Set(["selfdmg", "chain", "summon", "tutor", "protect", "recoil"])

export function overdriven(e: Effect): Effect {
  if (NO_OVERDRIVE.has(e.k) || !("n" in e) || typeof e.n !== "number") return e
  return { ...e, n: e.n * 2 } as Effect
}

export function willTimeout(cs: CombatState, card: Card): boolean {
  const n = gaugeSteps(card)
  return cs.phase === "player" && n > 0 && timing(cs) + n >= retargetEvery(cs)
}

export function pulsarDir(cl: Cell): number {
  return cl.g ?? 1 + 2 * (cl.deco % 6)
}

const PULSAR_REACH = 60

function pulsarBeams(cs: CombatState, cl: Cell, turns = 0): Hex[][] {
  const d = (pulsarDir(cl) + turns) % 12
  return [d, (d + 6) % 12].map((x) => rayTrace(cs, cl, x, PULSAR_REACH, false).path).filter((p) => p.length)
}

export function pulsarRays(cs: CombatState, cl: Cell, turns = 0): Hex[] {
  return pulsarBeams(cs, cl, turns).flat()
}

export function pulsarThreat(cs: CombatState, h: Hex, turns = 0): number {
  const hits = Object.values(cs.cells).filter((cl) => cl.t === "pulsar" && pulsarRays(cs, cl, turns).some((x) => eq(x, h)))
  return hits.length * BALANCE.pulsarDmg
}

const pulsarEvent = (at: Hex, beams: Hex[][]): GameEvent => ({ t: "pulsar", at: { q: at.q, r: at.r }, ends: beams.map((b) => b[b.length - 1]), cells: beams.flat() })

function firePulsars(c: Ctx): void {
  const cs = c.cs
  for (const cl of Object.values(cs.cells)) {
    if (cl.t !== "pulsar") continue
    const beams = pulsarBeams(cs, cl)
    const cells = beams.flat()
    if (!cells.length) continue
    c.ev.push(pulsarEvent(cl, beams))
    clog(c, "bad", (l) => (l === "fr" ? `Un pulsar tire son double rayon : ${BALANCE.pulsarDmg} dégâts.` : `A pulsar fires its double beam: ${BALANCE.pulsarDmg} damage.`))
    const reflect = hasPerk(cs, "terraforming") && cells.some((h) => eq(h, cs.hero.pos))
    const victims = cells.map((h) => unitAt(cs, h)).filter((u): u is Unit => !!u && !(reflect && u === cs.hero))
    grouped(c, () => {
      for (const u of victims) damage(c, u, BALANCE.pulsarDmg, { kind: "normal", indirect: true, label: { fr: "Pulsar", en: "Pulsar" } })
    })
    if (reflect && cs.hero.hp > 0) reflectPulsar(c)
  }
}

function reflectPulsar(c: Ctx): void {
  const cs = c.cs
  const beams = [0, 2, 4, 6, 8, 10].map((d) => rayTrace(cs, cs.hero.pos, d, 6, false).path).filter((p) => p.length)
  const cells = beams.flat()
  c.ev.push(pulsarEvent(cs.hero.pos, beams))
  c.ev.push({ t: "text", at: cs.hero.pos, text: { fr: "Rayon renvoyé", en: "Beam reflected" } })
  clog(c, "good", (l) => (l === "fr" ? `Tu renvoies le rayon du pulsar dans les 6 directions : ${BALANCE.pulsarDmg} dégâts.` : `You fire the pulsar beam back in all 6 directions: ${BALANCE.pulsarDmg} damage.`))
  const victims = cells.map((h) => unitAt(cs, h)).filter((u): u is Unit => !!u && cs.enemies.includes(u))
  grouped(c, () => {
    for (const u of victims) damage(c, u, BALANCE.pulsarDmg, { kind: "normal", indirect: true, unit: cs.hero, label: { fr: "Pulsar renvoyé", en: "Reflected pulsar" } })
  })
}

export function mineCells(cs: CombatState): Hex[] {
  const seen = new Set<string>()
  const out: Hex[] = []
  const add = (h: Hex) => {
    const k = key(h)
    if (seen.has(k) || !cellAt(cs, h)) return
    seen.add(k)
    out.push({ q: h.q, r: h.r })
  }
  for (const m of cs.enemies) {
    if (!m.mine) continue
    add(m.pos)
    for (const n of neighbors(m.pos)) add(n)
  }
  return out
}

export function mineThreat(cs: CombatState, h: Hex): number {
  if (timing(cs) !== retargetEvery(cs) - 1) return 0
  return cs.enemies.filter((m) => m.mine && m.hp > 0 && dist(m.pos, h) <= 1).length * BALANCE.mineDmg
}

function nearStar(cs: CombatState, h: Hex): boolean {
  return neighbors(h).some((n) => cellAt(cs, n)?.t === "star")
}

function updateTyrant(c: Ctx): void {
  const cs = c.cs
  if (!cs.enemies.some((e) => speciesOf(cs, e)?.mech === "tyrant") || !cs.aspectCounts) return
  const top = Object.entries(cs.aspectCounts).sort((a, b) => b[1] - a[1])[0]
  if (top && top[0] !== cs.tyrant) {
    cs.tyrant = top[0]
    clog(c, "bad", (l) => (l === "fr" ? `Le Tyran opprime la lignée ${aspectNameOf(top[0], l)} : ses cartes coûtent +1.` : `The Tyrant oppresses the ${aspectNameOf(top[0], l)} lineage: its cards cost +1.`))
  }
}

function pulse(c: Ctx): void {
  const cs = c.cs
  const mines = cs.enemies.filter((m) => m.mine && m.hp > 0)
  const pulsars = Object.values(cs.cells).filter((cl) => cl.t === "pulsar")
  const stars = Object.values(cs.cells).filter((cl) => cl.t === "star")
  if (mines.length) {
    const around = new Map<string, Hex>()
    for (const m of mines) for (const h of [m.pos, ...neighbors(m.pos)]) if (cellAt(cs, h)) around.set(key(h), h)
    c.ev.push({ t: "blast", cells: [...around.values()] })
    for (const m of mines) c.ev.push({ t: "text", at: m.pos, text: { fr: "Boum", en: "Boom" } })
    clog(c, "bad", (l) => (l === "fr" ? `${mines.length} mine${mines.length > 1 ? "s" : ""} stellaire${mines.length > 1 ? "s" : ""} explose${mines.length > 1 ? "nt" : ""} : ${BALANCE.mineDmg} dégâts autour.` : `${mines.length} stellar mine${mines.length > 1 ? "s" : ""} explode: ${BALANCE.mineDmg} damage around.`))
    const victims = [...around.values()].map((h) => unitAt(cs, h)).filter((u): u is Unit => !!u && !u.mine)
    grouped(c, () => {
      for (const u of victims) damage(c, u, BALANCE.mineDmg, { kind: "normal", indirect: true, label: { fr: "Mine stellaire", en: "Stellar mine" } })
    })
    for (const m of mines) if (m.hp > 0) kill(c, m, { kind: "normal", indirect: true })
  }
  for (const cl of pulsars) {
    cl.g = (pulsarDir(cl) + 1) % 12
    c.ev.push({ t: "text", at: { q: cl.q, r: cl.r }, text: { fr: "Le pulsar tourne", en: "The pulsar turns" } })
  }
  for (const cl of stars) if (dist(cl, cs.hero.pos) === 1) addCharge(c, hasPerk(cs, "terraforming") ? 2 : 1, true)
  for (const u of cs.enemies) {
    const mech = speciesOf(cs, u)?.mech
    if (u.hp <= 0) continue
    if (mech === "lighthouse") {
      u.beam = (u.beam ?? 0) + 1
      c.ev.push({ t: "text", at: u.pos, text: { fr: "Le faisceau tourne", en: "The beam turns" } })
    }
    if (mech === "cataclysm" && (u.cata ?? 3) < 3 && (u.cata ?? 3) > 1) {
      u.cata = (u.cata ?? 3) - 1
      c.ev.push({ t: "text", at: u.pos, text: { fr: "Le compte à rebours s'emballe", en: "The countdown races" } })
    }
  }
  updateTyrant(c)
  triggerPassives(c, "pulse")
}

export function reinforceChance(cs: CombatState): number {
  const depth = cs.depth ?? 0
  if (depth < BALANCE.reinforceDepth || cs.kind === "boss" || (cs.reinforced ?? 0) >= BALANCE.reinforceMax || cs.enemies.length >= MAX_ENEMIES) return 0
  const odds = BALANCE.reinforceBase + BALANCE.reinforcePerDepth * (depth - BALANCE.reinforceDepth) + BALANCE.reinforcePerQuiet * (cs.quietTimeouts ?? 0)
  return Math.min(BALANCE.reinforceCap, odds) * (foes(cs).length >= BALANCE.reinforceCrowd ? 0.5 : 1)
}

/** Brings one ship in from the edge of the board, away from the hero. It never attacks before the player has seen its intent. */
function edgeArrival(c: Ctx): Unit | undefined {
  const cs = c.cs
  const free = edgeCells(cs).filter((h) => canStand(cs, h) && cellAt(cs, h)?.t === "floor" && dist(h, cs.hero.pos) >= 3)
  const pool = Object.values(cs.species).filter((s) => (s.tier === "normal" || s.tier === "minion") && s.id !== "mine" && !s.behaviors.includes("caller"))
  if (!free.length || !pool.length) return undefined
  const minions = pool.filter((s) => s.tier === "minion")
  const ships = pool.filter((s) => s.tier === "normal")
  const sp = c.rng.pick(ships.length && (!minions.length || c.rng.chance(0.5)) ? ships : minions)
  const u = spawnUnit(cs, sp, c.rng.pick(free), c.run)
  u.intents = [{ k: "idle" }]
  c.ev.push({ t: "spawn", id: u.id, edge: true })
  return u
}

function timeoutReinforcement(c: Ctx): void {
  const cs = c.cs
  if (cs.phase !== "player") return
  const odds = reinforceChance(cs)
  if (odds <= 0) return
  const u = c.rng.chance(odds) ? edgeArrival(c) : undefined
  if (!u) {
    cs.quietTimeouts = (cs.quietTimeouts ?? 0) + 1
    return
  }
  cs.quietTimeouts = 0
  cs.reinforced = (cs.reinforced ?? 0) + 1
  c.ev.push({ t: "text", at: u.pos, text: { fr: "Renfort !", en: "Reinforcement!" } })
  clog(c, "bad", (l) => (l === "fr" ? `Renfort ennemi : ${unitName(cs, u, l)} arrive par le bord.` : `Enemy reinforcement: ${unitName(cs, u, l)} comes in from the edge.`))
}

function callFleet(c: Ctx, caller: Unit): void {
  const cs = c.cs
  c.ev.push({ t: "text", at: caller.pos, text: { fr: "Renforts en masse !", en: "The fleet arrives!" } })
  let n = 0
  while (n < BALANCE.callWave && cs.enemies.length < MAX_FLEET && edgeArrival(c)) n++
  clog(c, "bad", (l) => (l === "fr" ? `${unitName(cs, caller, l)} a transmis son appel : ${n} vaisseau${n > 1 ? "x arrivent" : " arrive"} par les bords.` : `${unitName(cs, caller, l)} got its call through: ${n} ship${n > 1 ? "s come" : " comes"} in from the edges.`))
}

function fillGauge(c: Ctx, by: number): void {
  for (let i = 0; i < by; i++) fillGaugeOnce(c)
}

function frequencyTick(c: Ctx, notch: number): void {
  const cs = c.cs
  if (cs.phase !== "player") return
  for (const a of [...(cs.allies ?? [])]) if (a.auto === "relay" && a.hp > 0) alliesAct(c, a)
  if (!hasPerk(cs, "frequency") || cs.phase !== "player") return
  const step = notch % 3
  if (step === 1) gainBlock(c, cs.hero, 2)
  else if (step === 2) gainPower(c, 1)
  else {
    const near = cs.enemies.filter((e) => e.hp > 0 && dist(e.pos, cs.hero.pos) === 1)
    if (near.length) c.ev.push({ t: "blast", cells: neighbors(cs.hero.pos).filter((h) => cellAt(cs, h)) })
    grouped(c, () => {
      for (const e of near) damage(c, e, 2, { kind: "normal", unit: cs.hero, indirect: true, label: { fr: "Onde", en: "Wave" } })
    }, near.length > 1)
  }
}

function fillGaugeOnce(c: Ctx): void {
  const cs = c.cs
  cs.moveCount = (cs.moveCount ?? 0) + 1
  cs.notches = (cs.notches ?? 0) + 1
  frequencyTick(c, cs.notches)
  if (cs.moveCount < retargetEvery(cs) || cs.phase !== "player") {
    c.ev.push({ t: "gauge", n: timing(cs) })
    return
  }
  cs.moveCount = 0
  c.ev.push({ t: "timeout" })
  if (hasPerk(cs, "frequency")) {
    cs.energy += 1
    c.ev.push({ t: "text", at: cs.hero.pos, text: { fr: "Timeout : +1 Énergie", en: "Timeout: +1 Energy" } })
  }
  pulse(c)
  if (cs.allies?.length && cs.phase === "player") alliesAct(c)
  if (cs.phase !== "player") return
  let n = 0
  for (const u of cs.enemies) {
    if (u.hp <= 0 || u.stun > 0) continue
    const before = JSON.stringify(u.intents)
    reaim(c, u)
    if (JSON.stringify(u.intents) !== before) {
      n++
      c.ev.push({ t: "text", at: u.pos, text: { fr: "Réajuste", en: "Re-aims" } })
    }
  }
  clog(c, n ? "bad" : "info", (l) => (l === "fr" ? `Les ennemis réajustent leurs attaques${n ? ` (${n} changent de cible)` : ""}.` : `Enemies re-aim their attacks${n ? ` (${n} change target)` : ""}.`))
  timeoutReinforcement(c)
}

const retaliation = (cs: CombatState): number => Math.floor((cs.lostHp ?? 0) / 2)

/** Block "Cover" adds: 2 per neighbouring cell with a terrain or one of the hero's summons. */
const coverBonus = (cs: CombatState): number =>
  2 * neighbors(cs.hero.pos).filter((h) => cellAt(cs, h) && (cellAt(cs, h).t !== "floor" || cs.allies?.some((a) => a.hp > 0 && eq(a.pos, h)))).length

/** How many cards "Recycle" may swap if this card is played now, 0 without that effect. */
export function recycleMax(cs: CombatState, card: Card): number {
  const e = card.effects.find((x): x is Extract<Effect, { k: "recycle" }> => x.k === "recycle")
  if (!e) return 0
  return hasPerk(cs, "frequency") && willTimeout(cs, card) ? (overdriven(e) as typeof e).n : e.n
}

/** What the situation adds right now to a card whose value depends on it. */
export function liveNote(cs: CombatState, card: Card): Loc | null {
  for (const e of card.effects) {
    if (e.k === "retaliate") return { fr: `+${retaliation(cs)} dégâts en ce moment`, en: `+${retaliation(cs)} damage right now` }
    if (e.k === "cover") return { fr: `+${coverBonus(cs)} Armure ici`, en: `+${coverBonus(cs)} Block here` }
    if (e.k === "finale") {
      const last = cs.hand.every((h) => h.uid === card.uid)
      return last ? { fr: "Dernière carte : dégâts doublés !", en: "Last card: damage doubled!" } : { fr: "Doublés si c'est ta dernière carte", en: "Doubled if it is your last card" }
    }
  }
  return null
}

export function playCard(cs: CombatState, run: RunState, card: Card, target: Hex | null, fromConsumable = false, picks?: string[]): GameEvent[] {
  const c = ctxOf(cs, run)
  if (cs.phase !== "player" || cs.wormhole) return []
  const cost = fromConsumable ? 0 : cardCost(cs, run, card)
  if (cost > cs.energy) return []
  const valid = validTargets(cs, card)
  const tgt = card.target.kind === "self" || card.target.kind === "nova" ? null : target
  if (!valid.length) return []
  if (tgt && !valid.some((h) => eq(h, tgt))) return []
  if (!tgt && card.target.kind !== "self" && card.target.kind !== "nova") return []
  const overdrive = hasPerk(cs, "frequency") && willTimeout(cs, card)
  c.ev.push({ t: "played", uid: card.uid })
  if (overdrive) c.ev.push({ t: "text", at: cs.hero.pos, text: { fr: "Surcharge : effets ×2", en: "Overdrive: effects ×2" } })
  clog(c, "info", (l) => (fromConsumable ? (l === "fr" ? "Tu utilises un consommable : " : "You use a consumable: ") : l === "fr" ? "Tu joues : " : "You play: ") + `${cardArchetype(card, l)} « ${cardText(card, l).replace(/\.$/, "")} »`)
  cs.energy -= cost
  if (!fromConsumable) {
    const idx = cs.hand.findIndex((h) => h.uid === card.uid)
    if (idx >= 0) cs.hand.splice(idx, 1)
  }
  const hero = cs.hero
  const last = cs.hand.length === 0
  const chain = card.effects.find((e): e is Extract<Effect, { k: "chain" }> => e.k === "chain")
  const usesPower = card.effects.some((e) => ATTACK_FX.has(e.k) || DEFENSE_FX.has(e.k) || ["dmg", "block", "blockdmg", "fracturedmg", "combust", "breach"].includes(e.k))
  const power = usesPower ? (cs.empower ?? 0) : 0
  if (power) cs.empower = 0
  const bonus = usesPower && chain ? chain.n * cs.cardsThisTurn : 0
  const atk = attackBonusNow(cs, run, c.mods) + ((cs.cloak ?? 0) > 0 && hasPerk(cs, "stealth") ? 2 : 0)
  let zone = 0
  const hitN = (n: number) => {
    const parts: Loc[] = []
    if (atk) parts.push({ fr: `+${atk} bonus d'attaque`, en: `+${atk} attack bonus` })
    if (bonus) parts.push({ fr: `+${bonus} Puissance (Chaîne)`, en: `+${bonus} Power (Chain)` })
    if (power) parts.push({ fr: `+${power} Puissance`, en: `+${power} Power` })
    if (zone) parts.push({ fr: `+${zone} Épicentre`, en: `+${zone} Epicenter` })
    const total = n + atk + bonus + power + zone
    c.hit = { total, base: n, parts }
    return total
  }

  if (card.target.kind === "blink" && tgt && !eq(tgt, hero.pos)) {
    const from = hero.pos
    hero.pos = tgt
    c.ev.push({ t: "teleport", id: hero.id, from, to: tgt })
    plasmaAt(c, hero, tgt)
    enterRift(c, hero)
    if (card.effects.some((e) => e.k === "dephase")) triggerPassives(c, "move")
    else heroMoved(c)
  }
  let dashDir = 0
  if (card.target.kind === "dash" && tgt) {
    dashDir = directionFor(cs, card, tgt)
    const dest = dashDestination(cs, hero.pos, dashDir, tgt)
    const path: Hex[] = [hero.pos]
    let h = hero.pos
    while (!eq(h, dest)) {
      h = neighbor(h, dashDir)
      path.push(h)
    }
    if (path.length > 1) {
      hero.pos = dest
      c.ev.push({ t: "charge", id: hero.id, path, dir: dashDir })
      crossPlasma(c, hero, path.slice(1))
      heroMoved(c)
    }
  }

  const cells = affectedCells(cs, card, tgt)
  const units = cells.map((h) => unitAt(cs, h)).filter((u): u is Unit => !!u && u !== hero)
  if (hasPerk(cs, "tectonics") && isAreaCard(card)) {
    const k = units.filter((u) => cs.enemies.includes(u)).length
    zone = k > 0 ? k + 3 : 0
    if (zone && card.tpl !== "ulti") ultiCount(c, "epicenter")
    if (zone && card.tpl !== "ulti") synergyFire(c, "tectonics", undefined, tgt ?? undefined)
  }
  const pushDir = new Map<Unit, number>()
  const center = tgt && card.target.kind === "cell" && card.target.radius ? tgt : null
  for (const u of units) {
    let d: number
    if (card.target.kind === "dash") d = dashDir
    else if (card.target.kind === "line" || card.target.kind === "beam") {
      const r = rayDirFor(cs, tgt!)
      d = r % 2 === 0 ? r / 2 : dirTo(hero.pos, u.pos)
    }
    else if (center && !eq(center, u.pos)) d = dirTo(center, u.pos)
    else d = dirTo(hero.pos, u.pos)
    pushDir.set(u, d)
  }
  const attackFrom = hero.pos
  const indirect = card.target.kind === "cell"
  const struck = units[0]?.pos ?? (hurtsCrystals(card) ? cells.find((h) => isCrystalAt(cs, h)) : undefined)
  if (struck && card.kind === "attack" && (card.target.kind === "adjacent" || card.target.kind === "arc" || card.target.kind === "dash")) {
    c.ev.push({ t: "attack", id: hero.id, dir: dirTo(hero.pos, struck) })
  }
  if (tgt && (card.target.kind === "line" || card.target.kind === "ranged") && card.effects.some((e) => e.k === "dmg" || e.k === "blockdmg")) {
    c.ev.push({ t: "projectile", from: hero.pos, to: cells[0] ?? tgt, enemy: false })
  }
  if (card.target.kind === "beam" && cells.length) c.ev.push({ t: "projectile", from: hero.pos, to: cells[cells.length - 1], enemy: false })
  const wv = waveFx(card)
  const epicenter = card.target.kind === "nova" || wv?.k === "ripple" ? hero.pos : wv ? tgt : center
  if (epicenter) c.ev.push({ t: "blast", cells, from: { ...epicenter }, quake: !!wv || !!center })

  let dealtTotal = 0
  c.breach = card.effects.some((e) => e.k === "breach")
  c.cardLoot = card.effects.reduce((n, e) => n + (e.k === "loot" ? e.n : 0), 0) || undefined
  const selfBlast = card.target.kind === "cell" && !!card.target.radius && card.tpl !== "ulti" && cells.some((h) => eq(h, hero.pos))
  const temporals: Card[] = []
  const trapCells = cells.filter((h) => cellAt(cs, h)?.t === "trap" && !unitAt(cs, h))
  const trapZone = card.target.kind === "cell" && card.target.radius ? card.target.radius : card.target.kind === "nova" || waveFx(card) ? 1 : 0
  const waves = trapCells.length ? waveCells(cs, card, tgt) : null
  for (const e of overdrive ? card.effects.map(overdriven) : card.effects) {
    if (trapCells.length && DAMAGING.has(e.k) && "n" in e && typeof e.n === "number" && e.n > 0) absorbInTraps(c, trapCells, e, hitN, waves, trapZone)
    c.fxNote = undefined
    c.hit = undefined
    const alive = units.filter((u) => u.hp > 0 && cs.enemies.includes(u))
    const movable = units.filter((u) => u.hp > 0 && (cs.enemies.includes(u) || (cs.allies ?? []).includes(u)))
    switch (e.k) {
      case "dmg":
        grouped(c, () => {
          for (const u of alive) {
            for (let i = 0; i < (e.hits ?? 1); i++) {
              if (u.hp <= 0) break
              dealtTotal += damage(c, u, hitN(e.n), { kind: "normal", from: attackFrom, unit: hero, indirect })
            }
          }
        }, alive.length > 1)
        for (const h of cells) if (isCrystalAt(cs, h) && !unitAt(cs, h)) damageCrystal(c, h, hitN(e.n) * (e.hits ?? 1))
        if (selfBlast) for (let i = 0; i < (e.hits ?? 1) && hero.hp > 0; i++) damage(c, hero, e.n + atk + bonus + power, { kind: "normal", indirect: true, label: { fr: "Ta propre explosion", en: "Your own blast" } })
        break
      case "fracturedmg":
        grouped(c, () => {
          for (const u of alive) dealtTotal += damage(c, u, e.n * u.fracture + power, { kind: "normal", from: attackFrom, unit: hero, indirect })
        }, alive.length > 1)
        break
      case "blockdmg":
        grouped(c, () => {
          for (const u of alive) dealtTotal += damage(c, u, hero.block + power, { kind: "normal", from: attackFrom, unit: hero, indirect })
        }, alive.length > 1)
        for (const h of cells) if (isCrystalAt(cs, h) && !unitAt(cs, h)) damageCrystal(c, h, hero.block + power)
        break
      case "push":
      case "pull": {
        const sorted = [...movable].sort((a, b) => (e.k === "push" ? dist(b.pos, hero.pos) - dist(a.pos, hero.pos) : dist(a.pos, hero.pos) - dist(b.pos, hero.pos)))
        let pushed = false
        for (const u of sorted) {
          if (u.hp <= 0) continue
          const d = e.k === "push" ? pushDir.get(u)! : dirTo(u.pos, hero.pos)
          pushUnit(c, u, d, e.n + (hasPerk(cs, "gravitics") ? 1 : 0), { pull: e.k === "pull", byHero: true })
          pushed = true
        }
        if (pushed) triggerPassives(c, "push")
        break
      }
      case "block":
        gainBlock(c, hero, e.n + c.mods.blockBonus + bonus + power)
        break
      case "burn":
        for (const u of alive) addStatus(c, u, "burn", e.n + c.mods.burnBonus)
        break
      case "fracture":
        for (const u of alive) addStatus(c, u, "fracture", e.n)
        break
      case "stun":
        for (const u of alive) {
          addStatus(c, u, "stun", 1)
          if (hasPerk(cs, "psionics")) u.stun = Math.max(u.stun, 2)
          triggerPassives(c, "stunned", { subject: u })
        }
        break
      case "empower":
        gainPower(c, e.n)
        break
      case "decrypt":
        for (const u of alive) {
          u.decrypted = true
          c.ev.push({ t: "decrypt", id: u.id })
        }
        break
      case "draw":
        drawCards(c, e.n)
        break
      case "tutor":
        tutorCards(c, e.n, e.tag)
        break
      case "summon":
        if (tgt && canStand(cs, tgt)) {
          spawnAlly(c, e.auto, e.n, tgt)
          if (e.auto === "condenser") cs.allies![cs.allies!.length - 1].facing = condenserFacing(cs, tgt)
          if (hasPerk(cs, "robotics")) alliesAct(c, cs.allies![cs.allies!.length - 1])
          triggerPassives(c, "summoned")
        }
        break
      case "warp": {
        const a = tgt && canStand(cs, tgt) ? (cs.allies ?? []).filter((x) => x.hp > 0).sort((x, y) => dist(x.pos, tgt) - dist(y.pos, tgt))[0] : undefined
        if (!a || !tgt) break
        const from = a.pos
        a.pos = { q: tgt.q, r: tgt.r }
        c.ev.push({ t: "teleport", id: a.id, from, to: a.pos })
        break
      }
      case "activate":
        alliesAct(c)
        break
      case "ulti":
        castUlti(c, e.a, e.n)
        break
      case "repair":
        for (const a of [...(cs.allies ?? [])]) heal(c, a, e.n)
        break
      case "energy":
        cs.energy += e.n
        break
      case "move":
        gainMoves(c, e.n)
        break
      case "heal":
        heal(c, hero, e.n)
        break
      case "selfdmg":
        damage(c, hero, e.n, { kind: "self" })
        break
      case "corrupt":
        addCorruption(run, e.n)
        c.ev.push({ t: "corrupt", n: e.n })
        break
      case "lifesteal":
        heal(c, hero, Math.ceil(dealtTotal / 2))
        break
      case "combust":
        for (const u of alive) {
          const b = u.burn
          if (b <= 0) continue
          u.burn = 0
          dealtTotal += damage(c, u, b * e.n + power, { kind: "normal", from: attackFrom, unit: hero, indirect })
        }
        break
      case "weaken":
        for (const u of alive) {
          for (const it of u.intents) if ("dmg" in it && typeof it.dmg === "number") it.dmg = Math.max(0, it.dmg - e.n)
          c.ev.push({ t: "text", at: u.pos, text: { fr: `Affaibli -${e.n}`, en: `Weakened -${e.n}` } })
        }
        break
      case "spikes":
        cs.spikes = (cs.spikes ?? 0) + e.n
        c.ev.push({ t: "text", at: hero.pos, text: { fr: `Charge réactive ${cs.spikes}`, en: `Reactive Charge ${cs.spikes}` } })
        break
      case "plunder": {
        const hit = units.filter((u) => cs.enemies.includes(u) || u.hp <= 0).length
        if (hit > 0) {
          c.run.gold += e.n * hit
          c.ev.push({ t: "text", at: hero.pos, text: { fr: `+${e.n * hit} éclats`, en: `+${e.n * hit} shards` } })
        }
        break
      }
      case "irradiate":
        for (const u of [...cs.enemies]) addStatus(c, u, "fracture", e.n)
        break
      case "overclock":
        for (const a of cs.allies ?? []) {
          a.power = (a.power ?? 0) + e.n
          c.ev.push({ t: "text", at: a.pos, text: { fr: `+${e.n} puissance`, en: `+${e.n} power` } })
        }
        break
      case "meltdown":
        for (const u of alive) if (u.burn > 0) addStatus(c, u, "burn", u.burn * ((e.x ?? 2) - 1))
        break
      case "spill":
      case "coolshell":
        for (const h of cells) {
          const cl = cellAt(cs, h)
          if (cl?.t === "plasma") douse(c, h)
          else if (cl && cl.t === "floor") {
            cl.t = "coolant"
            c.ev.push({ t: "terrain", at: h, terrain: "coolant" })
          }
        }
        triggerPassives(c, "terrainMade")
        if (e.n) for (const u of alive) dealtTotal += damage(c, u, hitN(e.n), { kind: "normal", from: attackFrom, unit: hero, indirect })
        break
      case "immerse":
        for (const u of alive) {
          c.fxNote = inCoolant(cs, u) ? { fr: "×2 Immersion (cible dans le caloporteur)", en: "×2 Immerse (target in coolant)" } : { fr: "Immersion : cible hors du caloporteur, pas de bonus", en: "Immerse: target not in coolant, no bonus" }
          dealtTotal += damage(c, u, hitN(e.n) * (inCoolant(cs, u) ? 2 : 1), { kind: "normal", from: attackFrom, unit: hero, indirect })
        }
        break
      case "siphon":
        for (const u of [...cs.enemies].sort((a, b) => dist(a.pos, hero.pos) - dist(b.pos, hero.pos))) {
          if (dist(u.pos, hero.pos) <= 1) continue
          pushUnit(c, u, dirTo(u.pos, hero.pos), e.n, { pull: true, byHero: true })
        }
        break
      case "spore":
        if (tgt) {
          const cl = cellAt(cs, tgt)
          if (cl && (cl.t === "floor" || cl.t === "coolant")) plantSpore(c, cl)
        }
        break
      case "catalyze":
        growSpores(c, e.n)
        break
      case "hatch":
        hatchAll(c, Object.values(cs.cells).filter((cl) => cl.t === "spore"), e.n)
        break
      case "snare":
        for (const u of alive) snareUnit(c, u)
        break
      case "bleed":
        for (const u of alive) afflict(c, u, "bleed", e.n)
        break
      case "chill":
        for (const u of alive) afflict(c, u, "chill", e.n)
        break
      case "cryolance":
        for (const u of alive) {
          if (u.stun > 0) c.fxNote = { fr: "×2 sur un ennemi gelé", en: "×2 on a frozen enemy" }
          dealtTotal += damage(c, u, hitN(e.n) * (u.stun > 0 ? 2 : 1), { kind: "normal", from: attackFrom, unit: hero, indirect })
        }
        break
      case "redline":
        for (const u of alive) {
          const fz = Math.floor((hero.maxHp - hero.hp) / 5)
          c.fxNote = { fr: `+${fz} Surrégime (${hero.maxHp - hero.hp} PV manquants)`, en: `+${fz} Redline (${hero.maxHp - hero.hp} HP missing)` }
          dealtTotal += damage(c, u, hitN(e.n) + fz, { kind: "normal", from: attackFrom, unit: hero, indirect })
        }
        break
      case "transfuse":
        if (hero.block > 0) {
          const b = hero.block
          hero.block = 0
          c.ev.push({ t: "sync", id: hero.id })
          heal(c, hero, Math.ceil(b / 2))
        }
        break
      case "zap":
        break
      case "static":
        addCharge(c, 1)
        break
      case "overload":
        addCharge(c, Math.max(1, (cs.charge ?? 0) * ((e.x ?? 2) - 1)))
        break
      case "discharge": {
        const ch = cs.charge ?? 0
        for (const u of alive) dealtTotal += damage(c, u, hitN(e.n) * Math.max(1, ch), { kind: "normal", from: attackFrom, unit: hero, indirect, el: "shock" })
        cs.charge = 0
        break
      }
      case "acid":
        for (const u of alive) afflict(c, u, "corrode", e.n)
        break
      case "dissolve":
        for (const u of alive) {
          const rusted = (u.corrode ?? 0) > 0
          if (rusted) c.fxNote = { fr: "×2 sur un ennemi Corrodé", en: "×2 on a Corroded enemy" }
          stripBlock(c, u)
          dealtTotal += damage(c, u, hitN(e.n) * (rusted ? 2 : 1), { kind: "normal", from: attackFrom, unit: hero, indirect })
        }
        break
      case "cloak":
        cs.cloak = 1
        cs.lastSeen = { ...hero.pos }
        if (e.n > 0) gainBlock(c, hero, e.n + c.mods.blockBonus + bonus + power)
        c.ev.push({ t: "text", at: hero.pos, text: { fr: "Camouflé", en: "Cloaked" } })
        clog(c, "good", (l) => (l === "fr" ? "Tu te fonds dans l'ombre : les ennemis visent ta dernière position connue." : "You melt into shadow: enemies aim at your last known position."))
        break
      case "ambush":
        {
          const hidden = (cs.cloak ?? 0) > 0 || !!cs.ambushReady
          c.fxNote = hidden ? { fr: "+50 % Embuscade (tu es Camouflé)", en: "+50% Ambush (you are Cloaked)" } : { fr: "Embuscade : pas Camouflé, pas de bonus", en: "Ambush: not Cloaked, no bonus" }
          for (const u of alive) dealtTotal += damage(c, u, Math.ceil(hitN(e.n) * (hidden ? 1.5 : 1)), { kind: "normal", from: attackFrom, unit: hero, indirect })
        }
        break
      case "resonance":
        c.fxNote = { fr: `+${2 * timing(cs)} jauge de timing (${timing(cs)} case(s))`, en: `+${2 * timing(cs)} timing gauge (${timing(cs)} cell(s))` }
        for (const u of alive) dealtTotal += damage(c, u, hitN(e.n) + 2 * timing(cs), { kind: "normal", from: attackFrom, unit: hero, indirect })
        break
      case "phaseshield":
        gainBlock(c, hero, e.n + 2 * timing(cs) + bonus + power + c.mods.blockBonus)
        break
      case "crescendo":
        fillGauge(c, 1)
        c.ev.push({ t: "text", at: hero.pos, text: { fr: `Timing ${timing(cs)}/${retargetEvery(cs)}`, en: `Timing ${timing(cs)}/${retargetEvery(cs)}` } })
        break
      case "silence":
        for (const u of [...cs.enemies]) if (dist(u.pos, hero.pos) === 1) addStatus(c, u, "stun", 1)
        if (timing(cs) > 0) c.ev.push({ t: "timeout" })
        cs.moveCount = 0
        break
      case "geostrike":
        for (const u of alive) {
          const k = terrainAround(cs, u.pos)
          c.fxNote = k ? { fr: `+${2 * k} Tellurique (${k} terrain${k > 1 ? "s" : ""} autour)`, en: `+${2 * k} Telluric (${k} terrain${k > 1 ? "s" : ""} around)` } : { fr: "Tellurique : aucun terrain autour, pas de bonus", en: "Telluric: no terrain around, no bonus" }
          dealtTotal += damage(c, u, hitN(e.n) + 2 * k, { kind: "normal", from: attackFrom, unit: hero, indirect })
        }
        break
      case "planet":
        if (placeTerrain(c, tgt, "rock")) {
          const ring = neighbors(tgt!).filter((h) => cellAt(cs, h))
          c.ev.push({ t: "blast", cells: ring })
          const hit = ring.map((h) => unitAt(cs, h)).filter((u): u is Unit => !!u && cs.enemies.includes(u))
          c.fxNote = { fr: "Onde sismique de la planète", en: "Planet seismic wave" }
          grouped(c, () => {
            for (const u of hit) dealtTotal += damage(c, u, hitN(e.n), { kind: "normal", from: tgt!, unit: hero, indirect: true })
          })
          for (const u of hit) if (u.hp > 0) pushUnit(c, u, dirTo(tgt!, u.pos), 1, { byHero: true })
        }
        break
      case "blackhole":
        placeTerrain(c, tgt, "void")
        break
      case "sanctify":
        placeTerrain(c, tgt, "sanctum")
        break
      case "kindle":
        if (placeTerrain(c, tgt, "star")) for (const h of neighbors(tgt!)) {
          const u = unitAt(cs, h)
          if (u && cs.enemies.includes(u)) addStatus(c, u, "burn", e.n)
        }
        break
      case "pulsar":
        if (placeTerrain(c, tgt, "pulsar")) aimPulsar(cs, cellAt(cs, tgt!)!)
        break
      case "bifurcate": {
        const win = measure(c, { fr: "Haut ! Double", en: "Up! Double" }, { fr: "Bas… Remboursé", en: "Down… Refund" })
        if (win) {
          c.fxNote = { fr: "Double", en: "Double" }
          grouped(c, () => {
            for (const d of card.effects) {
              if (d.k !== "dmg") continue
              for (const u of alive) {
                for (let i = 0; i < (d.hits ?? 1); i++) {
                  if (u.hp <= 0) break
                  dealtTotal += damage(c, u, hitN(d.n), { kind: "normal", from: attackFrom, unit: hero, indirect })
                }
              }
            }
          }, alive.length > 1)
        } else if (cost > 0) {
          cs.energy += cost
          clog(c, "info", (l) => (l === "fr" ? `Quitte : +${cost} Énergie rendue.` : `Quits: +${cost} Energy refunded.`))
        }
        break
      }
      case "superpose": {
        const f = measure(c) ? e.up : e.down
        if (f.k === "block") gainBlock(c, hero, f.n + c.mods.blockBonus + power)
        else if (f.k === "draw") drawCards(c, f.n)
        else if (f.k === "energy") cs.energy += f.n
        else if (f.k === "heal") heal(c, hero, f.n)
        else if (f.k === "move") gainMoves(c, f.n)
        else gainPower(c, f.n)
        break
      }
      case "fluctuate": {
        const roll = c.rng.int(0, 3)
        if (roll === 0) {
          cs.energy += 2
          c.ev.push({ t: "text", at: hero.pos, text: { fr: "Fluctuation : +2 Énergie", en: "Fluctuation: +2 Energy" } })
        } else if (roll === 1) drawCards(c, 2)
        else if (roll === 2) gainBlock(c, hero, 10)
        else if (cs.enemies.length) damage(c, c.rng.pick(cs.enemies), 8, { kind: "normal", unit: hero, indirect: true, label: { fr: "Fluctuation", en: "Fluctuation" } })
        clog(c, "info", (l) => (l === "fr" ? ["Fluctuation : +2 Énergie.", "Fluctuation : pioche 2.", "Fluctuation : +10 Armure.", "Fluctuation : 8 dégâts à un ennemi."][roll] : ["Fluctuation: +2 Energy.", "Fluctuation: draw 2.", "Fluctuation: +10 Block.", "Fluctuation: 8 damage to an enemy."][roll]))
        break
      }
      case "observe":
        cs.observed = true
        c.ev.push({ t: "text", at: hero.pos, text: { fr: "Observation", en: "Observe" } })
        break
      case "snipe":
        for (const u of alive) {
          c.fxNote = { fr: `+${dist(u.pos, hero.pos)} distance`, en: `+${dist(u.pos, hero.pos)} distance` }
          dealtTotal += damage(c, u, hitN(e.n) + dist(u.pos, hero.pos), { kind: "normal", from: attackFrom, unit: hero, indirect })
        }
        break
      case "recoil":
        for (const u of alive) dealtTotal += damage(c, u, hitN(e.n), { kind: "normal", from: attackFrom, unit: hero, indirect })
        gainMoves(c, 1)
        break
      case "photon":
      case "dazzle": {
        const fo = cs.focus
        const base = hitN(e.n + (fo?.dmg ?? 0))
        const bounces = photonBounces(cs)
        cs.focus = undefined
        if (fo) c.ev.push({ t: "text", at: hero.pos, text: { fr: "Focalisation consommée", en: "Focus spent" } })
        dealtTotal += firePhoton(c, rayDirFor(cs, tgt!), bounces, base, { dazzle: e.k === "dazzle", lens: !!fo })
        break
      }
      case "prism":
        if (tgt && canStand(cs, tgt)) {
          spawnAlly(c, "prism", 1, tgt)
          triggerPassives(c, "summoned")
        }
        break
      case "focus":
        cs.focus = { dmg: (cs.focus?.dmg ?? 0) + e.n + power }
        c.ev.push({ t: "text", at: hero.pos, text: { fr: `Focalisation +${cs.focus.dmg} · lentille`, en: `Focus +${cs.focus.dmg} · lens` } })
        break
      case "antimatter": {
        const cl = tgt ? cellAt(cs, tgt) : undefined
        if (tgt && cl && (cl.t === "rock" || cl.t === "prism")) {
          cl.t = "floor"
          delete cl.hp
          c.ev.push({ t: "terrain", at: { ...tgt }, terrain: "floor" })
          const ring = neighbors(tgt).filter((h) => cellAt(cs, h))
          c.ev.push({ t: "blast", cells: ring })
          const near = ring.map((h) => unitAt(cs, h)).filter((u): u is Unit => !!u && cs.enemies.includes(u))
          c.fxNote = { fr: "Explosion d'antimatière", en: "Antimatter explosion" }
          grouped(c, () => {
            for (const u of near) dealtTotal += damage(c, u, hitN(e.n), { kind: "normal", from: tgt, unit: hero, indirect: true })
          }, near.length > 1)
        } else for (const u of alive) dealtTotal += damage(c, u, hitN(e.n), { kind: "normal", from: attackFrom, unit: hero, indirect })
        break
      }
      case "bribe":
        for (const u of alive) {
          if (c.run.gold < BALANCE.bribe) {
            c.ev.push({ t: "text", at: hero.pos, text: { fr: "Pas assez d'éclats", en: "Not enough shards" } })
            break
          }
          c.run.gold -= BALANCE.bribe
          addStatus(c, u, "stun", 1)
          clog(c, "good", (l) => (l === "fr" ? `Pot-de-vin : ${unitName(cs, u, l)} passe son tour (-${BALANCE.bribe} éclats).` : `Bribe: ${unitName(cs, u, l)} skips its turn (-${BALANCE.bribe} shards).`))
        }
        break
      case "escalate": {
        const extra = 3 * (cs.escalation ?? 0)
        c.fxNote = { fr: `+${extra} Escalade (${cs.escalation ?? 0} déjà jouée(s))`, en: `+${extra} Escalation (${cs.escalation ?? 0} already played)` }
        for (const u of alive) dealtTotal += damage(c, u, hitN(e.n) + extra, { kind: "normal", from: attackFrom, unit: hero, indirect })
        cs.escalation = (cs.escalation ?? 0) + 1
        break
      }
      case "nanoheal":
        heal(c, hero, e.n)
        for (const a of [...(cs.allies ?? [])]) heal(c, a, e.n)
        break
      case "lockon":
        for (const u of alive) afflict(c, u, "lockon", e.n)
        break
      case "trap":
      case "bomb":
        if (tgt) {
          const cl = cellAt(cs, tgt)
          if (cl && (cl.t === "floor" || cl.t === "coolant")) {
            cl.t = e.k
            cl.g = 0
            c.ev.push({ t: "terrain", at: tgt, terrain: e.k })
            triggerPassives(c, "terrainMade")
          }
        }
        break
      case "protect":
        cs.protect = (cs.protect ?? 0) + e.n
        c.ev.push({ t: "text", at: hero.pos, text: { fr: `Protection ${cs.protect}`, en: `Protection ${cs.protect}` } })
        break
      case "persist":
        cs.keepBlock = true
        c.ev.push({ t: "text", at: hero.pos, text: { fr: "Rémanence : Armure conservée", en: "Persistence: Block kept" } })
        break
      case "dephase":
        c.ev.push({ t: "text", at: hero.pos, text: { fr: `Déphasage (${timing(cs)})`, en: `Dephase (${timing(cs)})` } })
        break
      case "centrifuge": {
        centrifuge(c)
        c.fxNote = { fr: `+${2 * timing(cs)} jauge de timing`, en: `+${2 * timing(cs)} timing gauge` }
        for (const u of [...cs.enemies]) if (u.hp > 0 && dist(u.pos, hero.pos) === 1) dealtTotal += damage(c, u, hitN(e.n) + 2 * timing(cs), { kind: "normal", unit: hero, indirect: true })
        break
      }
      case "magnet": {
        const at = tgt && card.target.kind === "cell" ? tgt : alive[0]?.pos ?? tgt
        if (!at) break
        const far = cs.enemies.filter((u) => u.hp > 0 && dist(u.pos, at) >= 2 && dist(u.pos, at) <= 3).sort((a, b) => dist(a.pos, at) - dist(b.pos, at))
        for (const u of far) pushUnit(c, u, dirTo(u.pos, at), 1, { pull: true, byHero: true, stopAt: at })
        c.ev.push({ t: "blast", cells: [at, ...neighbors(at)].filter((h) => cellAt(cs, h)), from: { ...at } })
        grouped(c, () => {
          for (const u of [...cs.enemies]) if (u.hp > 0 && dist(u.pos, at) <= 1) dealtTotal += damage(c, u, hitN(e.n), { kind: "normal", unit: hero, indirect: true, el: "shock" })
        })
        break
      }
      case "ricochet":
        for (const u of alive) {
          dealtTotal += damage(c, u, hitN(e.n), { kind: "normal", from: attackFrom, unit: hero, indirect })
          const hit = new Set<Unit>([u])
          let cur = u.pos
          for (let i = 0; i < 4; i++) {
            const next = cs.enemies.filter((v) => v.hp > 0 && !hit.has(v) && dist(v.pos, cur) <= 2).sort((a, b) => dist(a.pos, cur) - dist(b.pos, cur))[0]
            if (!next || !measure(c)) break
            c.ev.push({ t: "projectile", from: cur, to: next.pos, enemy: false })
            hit.add(next)
            dealtTotal += damage(c, next, hitN(e.n), { kind: "normal", unit: hero, indirect: true, label: { fr: "Ricochet", en: "Ricochet" } })
            cur = next.pos
          }
        }
        break
      case "impulse":
        for (const u of movable) {
          const win = measure(c)
          pushUnit(c, u, pushDir.get(u) ?? dirTo(hero.pos, u.pos), win ? e.n * 3 : e.n, { byHero: true })
        }
        break
      case "loot":
        break
      case "salvage":
        for (let i = 0; i < e.n; i++) gainLoot(c, c.rng.pick([...RESOURCE_IDS]), 1, hero.pos)
        break
      case "hoard": {
        const tier = Math.floor(c.run.gold / 50)
        c.fxNote = { fr: `+${3 * tier} Magot (${c.run.gold} éclats : palier ${tier})`, en: `+${3 * tier} Hoard (${c.run.gold} shards: tier ${tier})` }
        for (const u of alive) dealtTotal += damage(c, u, hitN(e.n) + 3 * tier, { kind: "normal", from: attackFrom, unit: hero, indirect })
        break
      }
      case "arsenal": {
        const keys = inventory(c.run).keys.length
        c.fxNote = { fr: `+${2 * keys} Arsenal (${keys} objet${keys > 1 ? "s" : ""} clé${keys > 1 ? "s" : ""})`, en: `+${2 * keys} Arsenal (${keys} key item${keys > 1 ? "s" : ""})` }
        for (const u of alive) dealtTotal += damage(c, u, hitN(e.n) + 2 * keys, { kind: "normal", from: attackFrom, unit: hero, indirect })
        break
      }
      case "conserve":
        cs.keepEnergy = true
        c.ev.push({ t: "text", at: hero.pos, text: { fr: "Énergie conservée", en: "Energy kept" } })
        break
      case "recycle": {
        const out = (picks ? cs.hand.filter((h) => picks.includes(h.uid)) : [...cs.hand].sort((a, b) => cardCost(cs, run, b) - cardCost(cs, run, a))).slice(0, e.n)
        cs.hand = cs.hand.filter((h) => !out.includes(h))
        const kept = cs.hand.length
        drawCards(c, out.length)
        cs.discard.push(...out.filter((h) => !h.temporal))
        drawCards(c, out.length - (cs.hand.length - kept))
        break
      }
      case "finale":
        if (last) c.ev.push({ t: "text", at: hero.pos, text: { fr: "Dernière carte ×2", en: "Last card ×2" } })
        c.fxNote = last ? { fr: "×2 Salve finale (dernière carte)", en: "×2 Final salvo (last card)" } : { fr: "Salve finale : il te reste des cartes, pas de bonus", en: "Final salvo: cards left in hand, no bonus" }
        for (const u of alive) dealtTotal += damage(c, u, hitN(e.n) * (last ? 2 : 1), { kind: "normal", from: attackFrom, unit: hero, indirect })
        break
      case "retaliate": {
        const extra = retaliation(cs)
        c.fxNote = { fr: `+${extra} Représailles (${cs.lostHp ?? 0} PV perdus)`, en: `+${extra} Retaliation (${cs.lostHp ?? 0} HP lost)` }
        for (const u of alive) dealtTotal += damage(c, u, hitN(e.n) + extra, { kind: "normal", from: attackFrom, unit: hero, indirect })
        break
      }
      case "cover":
        gainBlock(c, hero, e.n + coverBonus(cs) + bonus + power + c.mods.blockBonus)
        break
      case "hunt":
        for (const u of alive) {
          const alone = !cs.enemies.some((v) => v !== u && v.hp > 0 && dist(v.pos, u.pos) === 1)
          if (alone) c.ev.push({ t: "text", at: u.pos, text: { fr: "Isolé ×2", en: "Isolated ×2" } })
          clog(c, "info", (l) => (alone ? (l === "fr" ? `Traque : ${unitName(cs, u, l)} est isolé, dégâts doublés${shieldApplies(cs, u, attackFrom) && !indirect ? " (puis divisés par 2 par son bouclier : frappe-le de dos ou de côté)" : ""}.` : `Hunt: ${unitName(cs, u, l)} is isolated, damage doubled${shieldApplies(cs, u, attackFrom) && !indirect ? " (then halved by its shield: hit it from behind or the side)" : ""}.`) : l === "fr" ? `Traque : ${unitName(cs, u, l)} n'est pas isolé, pas de bonus.` : `Hunt: ${unitName(cs, u, l)} is not isolated, no bonus.`))
          c.fxNote = alone ? { fr: "×2 Traque (cible isolée)", en: "×2 Hunt (isolated target)" } : { fr: "Traque : cible pas isolée, pas de bonus", en: "Hunt: target not isolated, no bonus" }
          dealtTotal += damage(c, u, hitN(e.n) * (alone ? 2 : 1), { kind: "normal", from: attackFrom, unit: hero, indirect })
        }
        break
      case "recall": {
        const back = cs.turnPos
        if (!back || eq(back, hero.pos) || !canStand(cs, back)) {
          c.ev.push({ t: "text", at: hero.pos, text: { fr: "Rappel impossible", en: "Can't recall" } })
          break
        }
        const from = hero.pos
        hero.pos = { ...back }
        c.ev.push({ t: "teleport", id: hero.id, from, to: hero.pos })
        plasmaAt(c, hero, hero.pos)
        enterRift(c, hero)
        heroMoved(c)
        break
      }
      case "ripple":
      case "quakeshell": {
        const center = e.k === "ripple" ? hero.pos : tgt
        if (!center) break
        for (const w of waveRings(cs, center, hitN(e.n), e.k === "ripple")) {
          const u = unitAt(cs, w.h)
          if (u && u.hp > 0 && cs.enemies.includes(u)) dealtTotal += damage(c, u, w.n, { kind: "normal", from: center, unit: hero, indirect: true })
          else if (isCrystalAt(cs, w.h) && !u) damageCrystal(c, w.h, w.n)
        }
        break
      }
      case "tremor":
        for (const u of alive) {
          dealtTotal += damage(c, u, hitN(e.n), { kind: "normal", from: attackFrom, unit: hero, indirect })
          addStatus(c, u, "fracture", 1)
        }
        break
      case "aftershock": {
        const hit = new Set(units)
        const around = new Set<Unit>()
        for (const h of cells) for (const n of neighbors(h)) {
          const v = unitAt(cs, n)
          if (v && cs.enemies.includes(v) && !hit.has(v)) around.add(v)
        }
        for (const v of around) dealtTotal += damage(c, v, e.n, { kind: "normal", unit: hero, indirect: true, label: { fr: "Contrecoup", en: "Aftershock" } })
        break
      }
      case "overheat":
        for (const u of [...cs.enemies]) if (u.burn > 0) addStatus(c, u, "burn", e.n + c.mods.burnBonus)
        break
      case "portal":
        if (tgt) openPortal(c, tgt)
        break
      case "impact": {
        const near = neighbors(hero.pos).filter((h) => cellAt(cs, h))
        c.ev.push({ t: "blast", cells: near })
        grouped(c, () => {
          for (const h of near) {
            const v = unitAt(cs, h)
            if (v && v.side === "enemy") dealtTotal += damage(c, v, e.n + atk + bonus + power, { kind: "normal", from: hero.pos, unit: hero })
          }
        })
        break
      }
      case "echo":
        if (!card.temporal) temporals.push(card)
        break
      case "replay":
        if (cs.lastPlayed) temporals.push(cs.lastPlayed)
        break
      case "hijack":
        for (const u of alive) {
          if (speciesOf(cs, u)?.tier === "boss") {
            c.ev.push({ t: "text", at: u.pos, text: TXT.immune })
            clog(c, "info", (l) => (l === "fr" ? `${unitName(cs, u, l)} résiste au Piratage.` : `${unitName(cs, u, l)} resists Hijack.`))
            continue
          }
          u.hijack = Math.max(u.hijack ?? 0, e.n)
          c.ev.push({ t: "text", at: u.pos, text: TXT.hijacked })
          clog(c, "good", (l) => (l === "fr" ? `${unitName(cs, u, l)} est piraté.` : `${unitName(cs, u, l)} is hijacked.`))
          reaim(c, u)
          triggerPassives(c, "hijacked")
        }
        break
      case "execute":
        for (const u of alive) {
          if (u.hp > e.n) continue
          c.ev.push({ t: "text", at: u.pos, text: TXT.executed })
          clog(c, "good", (l) => (l === "fr" ? `${unitName(cs, u, l)} est exécuté.` : `${unitName(cs, u, l)} is executed.`))
          kill(c, u, { kind: "normal", unit: hero })
        }
        break
      case "absorb": {
        const eaten = units.filter((u) => u.side === "enemy" && u.hp <= 0 && !u.illusion).length
        if (eaten) {
          cs.absorb = (cs.absorb ?? 0) + eaten
          c.ev.push({ t: "text", at: hero.pos, text: { fr: `Absorption +${eaten}`, en: `Absorb +${eaten}` } })
        }
        break
      }
      case "shatter": {
        const crystals = Object.values(cs.cells).filter((cl) => cl.t === "crystal")
        for (const cl of crystals) breakCrystal(c, { q: cl.q, r: cl.r }, e.n)
        break
      }
      case "crystal":
      case "voidify":
      case "plasma": {
        let changed = 0
        for (const h of cells) {
          const cell = cellAt(cs, h)
          if (!cell || unitAt(cs, h)) continue
          if (cell.t !== "floor" && !(e.k === "plasma" && cell.t === "plasma")) continue
          const t: Terrain = e.k === "crystal" ? "crystal" : e.k === "voidify" ? "void" : "plasma"
          if (barsWay(t) && splitsBoard(cs.cells, h)) continue
          cell.t = t
          if (t === "crystal") {
            cell.hp = BALANCE.crystalHp
            cell.ck = e.k === "crystal" && e.v ? e.v : "dmg"
          }
          c.ev.push({ t: "terrain", at: h, terrain: t })
          changed++
        }
        if (changed) triggerPassives(c, "terrainMade")
        break
      }
      case "swap": {
        const u = alive[0]
        if (!u) break
        const a = hero.pos
        const b = u.pos
        hero.pos = b
        u.pos = a
        c.ev.push({ t: "teleport", id: hero.id, from: a, to: b })
        c.ev.push({ t: "teleport", id: u.id, from: b, to: a })
        const hole = terrainAt(cs, a, u) === "void"
        if (hole && !hasTrait(cs, u, "flying") && speciesOf(cs, u)?.mech === "abyss") abyssFall(c, u, a, true)
        else if (hole && !hasTrait(cs, u, "flying")) {
          c.ev.push({ t: "fall", id: u.id, at: a })
          damage(c, u, 999, { kind: "fall" })
        }
        heroMoved(c)
        break
      }
      case "chain":
        break
    }
    if (cs.phase !== "player") break
  }

  if (zone > 0 && cs.phase === "player" && !card.effects.some((e) => DAMAGING.has(e.k))) {
    clog(c, "good", (l) => (l === "fr" ? `Épicentre : +${zone} Puissance (${zone} ennemi${zone > 1 ? "s" : ""} dans la zone).` : `Epicenter: +${zone} Power (${zone} enem${zone > 1 ? "ies" : "y"} in the area).`))
    gainPower(c, zone)
  }
  for (const g of temporals) {
    const copy = temporalOf(cs, g)
    if (copy && cs.hand.length < 10) {
      cs.hand.push(copy)
      c.ev.push({ t: "draw", n: 1 })
    }
  }
  c.cardLoot = undefined
  c.breach = undefined
  if (!card.effects.some((e) => e.k === "replay")) cs.lastPlayed = card
  if (!fromConsumable) {
    if (card.temporal) {
      triggerPassives(c, "exhaust")
    } else if (card.exhaust) {
      cs.exhausted.push(card)
      triggerPassives(c, "exhaust")
    } else cs.discard.push(card)
    if (cost === 0) triggerPassives(c, "zeroCost")
    if (card.temporal) triggerPassives(c, "temporalPlayed")
    cs.cardsThisTurn += 1
    cs.lastCost = cost
    if (cardHasAspect(card, "ionics")) addCharge(c, 1)
    const surgeChainNow = (cs.charge ?? 0) >= 3 && dealtTotal > 0 ? surgeChain(cs, units, arcReach(card)) : null
    if (surgeChainNow && !surgeChainNow.length) {
      c.ev.push({ t: "text", at: hero.pos, text: { fr: "Surcharge en attente", en: "Overcharge held" } })
      clog(c, "info", (l) => (l === "fr" ? "Surcharge en attente : aucun ennemi en vie à portée de la Chaîne d'éclairs. Tes 3 Charges sont conservées." : "Overcharge held: no living enemy in Chain lightning reach. Your 3 Charges are kept."))
    } else if (surgeChainNow) {
      cs.charge! -= 3
      const chain = surgeChainNow
      const victims = chain.map((x) => x.u)
      const reach = arcReach(card)
      clog(c, "good", (l) => (l === "fr" ? `Surcharge (3 Charges consommées) : Chaîne d'éclairs depuis la cible et toi, propagée d'ennemi en ennemi (bonds de ${reach} case${reach > 1 ? "s" : ""}${reach > 1 ? ", Arc électrique" : ""}) : ${BALANCE.surge} dégâts à chacun, tous en même temps — ${victims.length} touché${victims.length > 1 ? "s" : ""}.` : `Overcharge (3 Charges spent): Chain lightning from the target and you, spreading enemy to enemy (${reach}-cell hops${reach > 1 ? ", Arc" : ""}): ${BALANCE.surge} damage each, all at once — ${victims.length} hit.`))
      chainStrike(c, chain, BALANCE.surge, { kind: "normal", unit: hero, indirect: true, el: "shock", label: { fr: "Chaîne d'éclairs", en: "Chain lightning" } })
    }
    if (cs.cardsThisTurn === 3 && !card.temporal && hasPerk(cs, "chrono") && cs.hand.length < 10) {
      const copy = temporalOf(cs, card)
      if (copy) {
        cs.hand.push(copy)
        c.ev.push({ t: "draw", n: 1 })
        clog(c, "good", (l) => (l === "fr" ? "Boucle : ta 3e carte se répète (copie Temporelle)." : "Loop: your 3rd card repeats (Temporal copy)."))
      }
    }
    run.stats.maxCardsInTurn = Math.max(run.stats.maxCardsInTurn, cs.cardsThisTurn)
    if (card.tpl === "ulti") run.stats.ultis = addCounts(run.stats.ultis, { [card.aspect]: 1 })
    else run.stats.fx = addCounts(run.stats.fx, Object.fromEntries(card.effects.map((e) => [e.k, 1])))
    lineageRhythm(c, card)
    for (const a of cardAspects(card)) if (a !== "neutral") triggerPassives(c, "aspectPlayed", { aspect: a })
    triggerPassives(c, "cardsPlayed")
  } else {
    run.stats.consumablesUsed += 1
    triggerPassives(c, "consumable")
  }
  if (foes(cs).length === 0 && cs.phase === "player") cs.phase = "won"
  return done(c)
}

export function passivesFedBy(cs: CombatState, run: RunState, card: Card): Passive[] {
  const fx = new Set(card.effects.map((e) => e.k))
  const cost = cardCost(cs, run, card)
  return run.passives.filter((r) => {
    switch (r.trigger) {
      case "aspectPlayed":
        return (r.aspects?.length ? r.aspects : r.aspect ? [r.aspect] : []).some((a) => cardHasAspect(card, a))
      case "zeroCost":
        return cost === 0
      case "exhaust":
        return !!card.exhaust || !!card.temporal
      case "temporalPlayed":
        return !!card.temporal
      case "push":
      case "bump":
        return fx.has("push") || fx.has("pull")
      case "summoned":
        return fx.has("summon")
      case "terrainMade":
        return fx.has("crystal") || fx.has("voidify") || fx.has("plasma") || fx.has("portal")
      case "crystalBreak":
        return fx.has("shatter")
      case "stunned":
        return fx.has("stun")
      case "hijacked":
        return fx.has("hijack")
      case "move":
        return card.target.kind === "blink" || card.target.kind === "dash" || fx.has("swap")
      case "healed":
        return fx.has("heal") || fx.has("lifesteal")
      case "cardsPlayed":
        return !!r.every && (cs.cardsThisTurn + 1) % r.every === 0
      default:
        return false
    }
  })
}

export function passiveProgress(cs: CombatState, r: Passive): [number, number] | null {
  if (!r.every || r.every < 2) return null
  if (r.trigger === "turnStart") return [cs.turn % r.every, r.every]
  if (r.trigger === "cardsPlayed") return [cs.cardsThisTurn % r.every, r.every]
  return [(cs.passiveCounters[r.uid] ?? 0) % r.every, r.every]
}

export function temporalOf(cs: CombatState, card: Card): Card | null {
  const copy: Card = JSON.parse(JSON.stringify(card))
  copy.effects = copy.effects.filter((e) => e.k !== "echo" && e.k !== "replay")
  if (!copy.effects.length && copy.target.kind !== "blink") return null
  cs.uid += 1
  copy.uid = `g${cs.uid}`
  copy.cost = 0
  copy.temporal = true
  delete copy.exhaust
  delete copy.name
  return copy
}

/** Where the near end of a new wormhole opens: under the hero, or next to it. */
function portalHome(cs: CombatState, tgt: Hex): Hex | undefined {
  const gone = new Set([key(tgt)])
  const ok = (h: Hex) => {
    const t = cellAt(cs, h)?.t
    return (t === "floor" || t === "plasma") && !eq(h, tgt) && !splitsBoard(cs.cells, h, gone)
  }
  return ok(cs.hero.pos) ? cs.hero.pos : neighbors(cs.hero.pos).find((h) => ok(h) && !unitAt(cs, h))
}

function openPortal(c: Ctx, tgt: Hex): void {
  const cs = c.cs
  for (const k of cs.portals ?? []) {
    const old = cs.cells[k]
    if (old?.t === "rift") {
      old.t = "floor"
      delete old.pair
      c.ev.push({ t: "terrain", at: { q: old.q, r: old.r }, terrain: "floor" })
    }
  }
  cs.portals = []
  const home = portalHome(cs, tgt)
  const end = cellAt(cs, tgt)?.t
  if (!home || (end !== "floor" && end !== "plasma")) return
  const a = cellAt(cs, home)
  const b = cellAt(cs, tgt)
  a.t = "rift"
  b.t = "rift"
  a.pair = key(tgt)
  b.pair = key(home)
  cs.portals = [key(home), key(tgt)]
  c.ev.push({ t: "terrain", at: { ...home }, terrain: "rift" })
  c.ev.push({ t: "terrain", at: { ...tgt }, terrain: "rift" })
  triggerPassives(c, "terrainMade")
  if (eq(cs.hero.pos, home)) enterRift(c, cs.hero)
}

export function useConsumable(cs: CombatState, run: RunState, uid: string, target: Hex | null): GameEvent[] {
  const idx = run.consumables.findIndex((x) => x.uid === uid)
  if (idx < 0) return []
  const cons = run.consumables[idx]
  const ev = playCard(cs, run, cons.card, target, true)
  if (ev.length) run.consumables.splice(idx, 1)
  return ev
}

function wormExits(cs: CombatState): Hex[] {
  return Object.values(cs.cells)
    .filter((cl) => terrainAt(cs, cl, cs.hero) === "void" && !eq(cl, cs.hero.pos) && !unitAt(cs, cl))
    .map((cl) => ({ q: cl.q, r: cl.r }))
}

function swallow(c: Ctx): void {
  const cs = c.cs
  const hero = cs.hero
  if (cs.wormhole || hero.hp <= 0 || !hasPerk(cs, "terraforming") || terrainAt(cs, hero.pos, hero) !== "void") return
  if (cs.wormExit === key(hero.pos)) return
  cs.wormExit = undefined
  c.ev.push({ t: "vortex", id: hero.id, at: { ...hero.pos } })
  if (!wormExits(cs).length) {
    c.ev.push({ t: "vortex", id: hero.id, at: { ...hero.pos }, out: true })
    c.ev.push({ t: "text", at: hero.pos, text: { fr: "Aucune sortie", en: "No exit" } })
    cs.wormExit = key(hero.pos)
    return
  }
  cs.wormhole = true
  c.ev.push({ t: "text", at: hero.pos, text: TXT.wormholeIn })
}

export const inWormhole = (cs: CombatState): boolean => !!cs.wormhole

export function freeMoveTargets(cs: CombatState): Hex[] {
  if (cs.wormhole) {
    const exits = wormExits(cs)
    return exits.length ? exits : [{ ...cs.hero.pos }]
  }
  if (cs.freeMoves <= 0 || cs.phase !== "player") return []
  const terra = hasPerk(cs, "terraforming")
  return neighbors(cs.hero.pos).filter((h) => canStand(cs, h, terra, cs.hero) || !!swappableAlly(cs, h))
}

function swappableAlly(cs: CombatState, h: Hex): Unit | undefined {
  const a = (cs.allies ?? []).find((x) => x.hp > 0 && eq(x.pos, h))
  const cell = cellAt(cs, h)
  return a && cell && WALKABLE.has(cell.t) ? a : undefined
}

export function freeMove(cs: CombatState, run: RunState, to: Hex): GameEvent[] {
  if (!freeMoveTargets(cs).some((h) => eq(h, to))) return []
  const c = ctxOf(cs, run)
  const from = cs.hero.pos
  if (cs.wormhole) {
    cs.wormhole = false
    cs.wormExit = key(to)
    cs.hero.pos = { ...to }
    c.ev.push({ t: "vortex", id: cs.hero.id, at: { ...to }, out: true })
    c.ev.push({ t: "text", at: to, text: TXT.wormhole })
    if (!eq(from, to)) triggerPassives(c, "riftUsed")
    return done(c)
  }
  cs.wormExit = undefined
  const ally = swappableAlly(cs, to)
  cs.hero.pos = to
  cs.freeMoves -= 1
  if (ally) {
    ally.pos = from
    c.ev.push({ t: "move", id: ally.id, path: [to, from] })
  }
  c.ev.push({ t: "move", id: cs.hero.id, path: [from, to] })
  plasmaAt(c, cs.hero, to)
  enteredCoolant(c, cs.hero)
  enterRift(c, cs.hero)
  triggerPassives(c, "move")
  if (c.mods.hasteMoves > 0) fillGauge(c, 1)
  return done(c)
}

export function isJammed(cs: CombatState, u: Unit): boolean {
  if (hasPerk(cs, "psionics")) return false
  if (u.ghost) return true
  return hasTrait(cs, u, "jammed") && !u.decrypted && dist(u.pos, cs.hero.pos) > 1
}

export interface IntentArea {
  cells: Hex[]
  path: Hex[]
  dmg: number
  tracking?: boolean
}

export function intentArea(cs: CombatState, u: Unit, it: Intent): IntentArea {
  switch (it.k) {
    case "strike":
      return { cells: (it.wide ? [mod6(it.dir - 1), it.dir, mod6(it.dir + 1)] : [it.dir]).map((d) => neighbor(u.pos, d)).filter((h) => cellAt(cs, h)), path: [], dmg: it.dmg }
    case "shoot": {
      const tr = trace(cs, u.pos, it.dir, it.range)
      return { cells: tr.impact ? [tr.impact] : [], path: tr.path, dmg: it.dmg }
    }
    case "lob":
      return { cells: spiral(it.cell, it.radius).filter((h) => cellAt(cs, h)), path: [], dmg: it.dmg }
    case "charge": {
      const { path, hit, hole, wall } = chargePath(cs, u, it.dir, it.range)
      const end = hole ?? wall
      return { cells: hit ? [hit] : [], path: end ? [...path, end] : path, dmg: it.dmg }
    }
    case "curse": {
      const t = curseTarget(cs, it)
      return { cells: t !== cs.hero || lineOfSight(cs, u.pos, t.pos) ? [t.pos] : [], path: [], dmg: it.dmg, tracking: true }
    }
    case "explode":
      return { cells: neighbors(u.pos).filter((h) => cellAt(cs, h)), path: [], dmg: it.dmg }
    case "hook": {
      const tr = trace(cs, u.pos, it.dir, it.range)
      return { cells: tr.impact ? [tr.impact] : [], path: tr.path, dmg: it.dmg }
    }
    case "shove":
    case "drain":
      return { cells: [neighbor(u.pos, it.dir)], path: [], dmg: it.dmg }
    case "blink":
      return { cells: [], path: [it.cell], dmg: 0 }
    case "firebomb":
      return { cells: spiral(it.cell, 1).filter((h) => cellAt(cs, h)), path: [], dmg: it.dmg }
    case "zone":
      return { cells: it.cells, path: [], dmg: it.dmg }
    case "devour":
      return { cells: it.cells, path: [], dmg: devourFall(cs) }
    case "cataclysm":
      return it.n <= 1 ? { cells: Object.values(cs.cells).filter((cl) => cl.t !== "sanctum").map((cl) => ({ q: cl.q, r: cl.r })), path: [], dmg: it.dmg } : { cells: [], path: [], dmg: 0 }
    default:
      return { cells: [], path: [], dmg: 0 }
  }
}

/** Whether something standing on `h` stops a ship that rushes or teleports there. */
export function isObstacle(cs: CombatState, h: Hex): boolean {
  const cl = cellAt(cs, h)
  return !!cl && (isBlockingTerrain(cl.t) || !!unitAt(cs, h))
}

/** Whether `u` would fall if it moved to `h`. */
export function isDeadlyHole(cs: CombatState, h: Hex, u: Unit): boolean {
  return terrainAt(cs, h, u) === "void" && !hasTrait(cs, u, "flying")
}

/** Bosses catch themselves on the edge of a black hole, except the one that is meant to fall. */
function clingsToEdge(cs: CombatState, u: Unit): boolean {
  const sp = speciesOf(cs, u)
  return sp?.tier === "boss" && sp.mech !== "abyss"
}

/** An enemy carries out its own move into a black hole. */
function plunge(c: Ctx, u: Unit, h: Hex): void {
  if (clingsToEdge(c.cs, u)) {
    c.ev.push({ t: "text", at: u.pos, text: { fr: "Se rattrape au bord", en: "Clings to the edge" } })
    damage(c, u, bumpDamage(c) * 2, { kind: "bump" })
    return
  }
  u.pos = { ...h }
  if (speciesOf(c.cs, u)?.mech === "abyss") return abyssFall(c, u, h, true)
  c.ev.push({ t: "fall", id: u.id, at: { ...h } })
  chainHook(c, "fall")
  damage(c, u, u.hp + u.block + 999, { kind: "fall" })
}

function chargePath(cs: CombatState, u: Unit, d: number, range: number): { path: Hex[]; hit?: Hex; hole?: Hex; wall?: Hex } {
  const flying = hasTrait(cs, u, "flying")
  const path: Hex[] = []
  let h = u.pos
  for (let i = 0; i < range; i++) {
    const next = neighbor(h, d)
    if (unitAt(cs, next)) return { path, hit: next }
    if (isDeadlyHole(cs, next, u)) return { path, hole: next }
    if (!canStand(cs, next, flying, u)) return isObstacle(cs, next) ? { path, wall: next } : { path }
    path.push(next)
    h = next
  }
  const after = neighbor(h, d)
  return unitAt(cs, after) ? { path, hit: after } : { path }
}

export function dangerMap(cs: CombatState, only?: string): Map<string, { dmg: number; tracking: boolean }> {
  const m = new Map<string, { dmg: number; tracking: boolean }>()
  for (const u of cs.enemies) {
    if (u.stun > 0 || isJammed(cs, u) || (only && u.id !== only)) continue
    for (const it of u.intents) {
      const a = intentArea(cs, u, it)
      for (const h of a.cells) {
        const k = key(h)
        const prev = m.get(k)
        m.set(k, { dmg: (prev?.dmg ?? 0) + (u.illusion ? a.dmg : a.dmg), tracking: (prev?.tracking ?? false) || !!a.tracking })
      }
    }
  }
  return m
}

const BLOCKABLE = new Set(["shoot", "charge", "hook"])

/** Damage an enemy can foresee on each cell before it moves again. Traps stay invisible to enemies. */
export function hazardMap(cs: CombatState, u: Unit): Map<string, number> {
  const m = new Map<string, number>()
  const add = (h: Hex, n: number) => m.set(key(h), (m.get(key(h)) ?? 0) + n)
  const pulseNext = timing(cs) + 1 >= retargetEvery(cs)
  for (const cl of Object.values(cs.cells)) if (cl.t === "pulsar") for (const h of pulsarRays(cs, cl, pulseNext ? 1 : 0)) add(h, BALANCE.pulsarDmg)
  if (pulseNext) for (const v of cs.enemies) if (v.mine && v.hp > 0) for (const h of [v.pos, ...neighbors(v.pos)]) add(h, BALANCE.mineDmg)
  for (const v of cs.enemies) {
    if (v === u || v.mine || v.illusion || v.hp <= 0 || v.stun > 0 || v.planTurn !== cs.turn) continue
    const spares = speciesOf(cs, v)?.tier === "boss" && !(v.hijack ?? 0)
    for (const it of v.intents) {
      if (spares && it.k !== "devour") continue
      if (it.k === "blink") add(it.cell, BUMP_DMG)
      const a = intentArea(cs, v, it)
      for (const h of BLOCKABLE.has(it.k) ? [...a.path.filter((p) => !a.cells.some((x) => eq(x, p))), ...a.cells] : a.cells) add(h, a.dmg)
    }
  }
  return m
}

function executeIntent(c: Ctx, u: Unit, it: Intent): void {
  const cs = c.cs
  switch (it.k) {
    case "strike": {
      c.ev.push({ t: "attack", id: u.id, dir: it.dir })
      const dirs = it.wide ? [mod6(it.dir - 1), it.dir, mod6(it.dir + 1)] : [it.dir]
      if (it.wide) c.ev.push({ t: "blast", cells: dirs.map((d) => neighbor(u.pos, d)) })
      for (const d of dirs) {
        const h = neighbor(u.pos, d)
        const v = unitAt(cs, h)
        if (v) damage(c, v, it.dmg, { kind: "normal", unit: u, from: u.pos })
        else if (cellAt(cs, h)?.t === "crystal") damageCrystal(c, h, it.dmg)
        if (u.hp <= 0 || cs.hero.hp <= 0) break
      }
      break
    }
    case "shoot": {
      const tr = trace(cs, u.pos, it.dir, it.range)
      const to = tr.impact ?? tr.path[tr.path.length - 1] ?? neighbor(u.pos, it.dir)
      c.ev.push({ t: "projectile", from: u.pos, to, enemy: true })
      if (tr.impact) {
        const v = unitAt(cs, tr.impact)
        if (v) damage(c, v, it.dmg, { kind: "normal", unit: u, from: u.pos })
        else if (cellAt(cs, tr.impact)?.t === "crystal") damageCrystal(c, tr.impact, it.dmg)
      }
      break
    }
    case "lob": {
      const cells = spiral(it.cell, it.radius).filter((h) => cellAt(cs, h))
      if (u.charge !== undefined) u.charge = 0
      c.ev.push({ t: "lob", from: u.pos, to: it.cell })
      c.ev.push({ t: "blast", cells, from: { ...it.cell } })
      grouped(c, () => {
        for (const h of cells) {
          const v = unitAt(cs, h)
          if (v) damage(c, v, it.dmg, { kind: "normal", unit: u, from: it.cell })
          else if (isCrystalAt(cs, h)) damageCrystal(c, h, it.dmg)
        }
      })
      break
    }
    case "charge": {
      const { path, hit, hole, wall } = chargePath(cs, u, it.dir, it.range)
      const run = hole && !clingsToEdge(cs, u) ? [...path, hole] : path
      if (run.length) c.ev.push({ t: "charge", id: u.id, path: [u.pos, ...run], dir: it.dir })
      if (path.length) {
        u.pos = path[path.length - 1]
        crossPlasma(c, u, path)
        crossTraps(c, u, path)
      }
      if (u.hp <= 0) break
      if (hole) {
        plunge(c, u, hole)
        break
      }
      if (wall) {
        c.ev.push({ t: "bump", id: u.id, at: { ...u.pos }, dir: it.dir })
        collide(c, u, wall)
        break
      }
      if (hit) {
        const v = unitAt(cs, hit)
        c.ev.push({ t: "attack", id: u.id, dir: it.dir })
        if (v) {
          damage(c, v, it.dmg, { kind: "normal", unit: u, from: u.pos })
          if (v.hp > 0) pushUnit(c, v, it.dir, 1)
        }
      }
      break
    }
    case "curse": {
      if (cs.hero.hp <= 0) break
      if (it.target?.startsWith("e") && !cs.enemies.some((x) => x.id === it.target && x.hp > 0)) break
      const tgt = curseTarget(cs, it)
      if (tgt === cs.hero && !lineOfSight(cs, u.pos, tgt.pos)) {
        c.ev.push({ t: "text", at: u.pos, text: { fr: "Hors de vue", en: "Out of sight" } })
        break
      }
      c.ev.push({ t: "curse", id: u.id, to: tgt.id })
      if (it.dmg > 0) damage(c, tgt, it.dmg, { kind: "normal", unit: u })
      if (it.status && it.n && !u.illusion && tgt.hp > 0) addStatus(c, tgt, it.status, it.n)
      break
    }
    case "summon": {
      if (cs.enemies.length >= MAX_ENEMIES) break
      const free = neighbors(u.pos).filter((h) => canStand(cs, h))
      if (!free.length) break
      const h = c.rng.pick(free)
      const minionId = Object.values(cs.species).find((s) => s.tier === "minion")?.id
      if (!minionId) break
      const m = spawnUnit(cs, cs.species[minionId], h, c.run)
      if (u.illusion) m.illusion = true
      c.ev.push({ t: "spawn", id: m.id })
      clog(c, "bad", (l) => (l === "fr" ? `${unitName(cs, u, l)} invoque ${unitName(cs, m, l)}.` : `${unitName(cs, u, l)} summons ${unitName(cs, m, l)}.`))
      u.summonCd = 2
      break
    }
    case "guard": {
      for (const v of cs.enemies) if (dist(v.pos, u.pos) <= 2) gainBlock(c, v, it.n)
      break
    }
    case "explode": {
      const cells = neighbors(u.pos).filter((h) => cellAt(cs, h))
      c.ev.push({ t: "blast", cells })
      grouped(c, () => {
        for (const h of cells) {
          const v = unitAt(cs, h)
          if (v) damage(c, v, it.dmg, { kind: "normal", unit: u, from: u.pos })
        }
      })
      if (u.hp > 0) damage(c, u, u.hp + u.block, { kind: "self", label: { fr: "Autodestruction", en: "Self-destruct" } })
      break
    }
    case "hook": {
      const tr = trace(cs, u.pos, it.dir, it.range)
      const to = tr.impact ?? tr.path[tr.path.length - 1] ?? neighbor(u.pos, it.dir)
      c.ev.push({ t: "projectile", from: u.pos, to, enemy: true })
      const v = tr.impact ? unitAt(cs, tr.impact) : undefined
      if (v) {
        damage(c, v, it.dmg, { kind: "normal", unit: u, from: u.pos })
        if (v.hp > 0) pushUnit(c, v, mod6(it.dir + 3), it.range, { pull: true, stopAt: u.pos })
      }
      break
    }
    case "shove": {
      c.ev.push({ t: "attack", id: u.id, dir: it.dir })
      const v = unitAt(cs, neighbor(u.pos, it.dir))
      if (v) {
        damage(c, v, it.dmg, { kind: "normal", unit: u, from: u.pos })
        if (v.hp > 0) pushUnit(c, v, it.dir, it.n)
      }
      break
    }
    case "drain": {
      c.ev.push({ t: "attack", id: u.id, dir: it.dir })
      const v = unitAt(cs, neighbor(u.pos, it.dir))
      if (v) {
        const dealt = damage(c, v, it.dmg, { kind: "normal", unit: u, from: u.pos })
        if (dealt > 0 && u.hp > 0 && !u.illusion) heal(c, u, dealt)
      }
      break
    }
    case "blink": {
      const from = u.pos
      const enter = () => c.ev.push({ t: "teleport", id: u.id, from, to: { ...it.cell } })
      if (!unitAt(cs, it.cell) && isDeadlyHole(cs, it.cell, u)) {
        if (!clingsToEdge(cs, u)) enter()
        plunge(c, u, it.cell)
        break
      }
      if (!eq(it.cell, from) && isObstacle(cs, it.cell)) {
        enter()
        c.ev.push({ t: "bump", id: u.id, at: { ...it.cell }, dir: u.facing })
        collide(c, u, it.cell)
        if (u.hp > 0) c.ev.push({ t: "teleport", id: u.id, from: { ...it.cell }, to: { ...from } })
        break
      }
      if (!canStand(cs, it.cell, hasTrait(cs, u, "flying"), u)) break
      enter()
      u.pos = { ...it.cell }
      crossTraps(c, u, [it.cell])
      break
    }
    case "zone": {
      c.ev.push({ t: "blast", cells: it.cells })
      grouped(c, () => {
        for (const h of it.cells) {
          const v = unitAt(cs, h)
          if (v && v !== u) damage(c, v, v.core ? it.dmg * 2 : it.dmg, { kind: "normal", unit: u, indirect: true, label: ZONE_LABEL[it.pattern] })
          else if (!v && isCrystalAt(cs, h)) damageCrystal(c, h, it.dmg)
          if (cs.hero.hp <= 0) break
        }
      })
      break
    }
    case "cataclysm":
      if (it.n <= 1) fireCataclysm(c, u, it.dmg)
      else u.cata = it.n - 1
      break
    case "devour":
      devour(c, it.cells)
      break
    case "rewind":
      break
    case "firebomb": {
      const cells = spiral(it.cell, 1).filter((h) => cellAt(cs, h))
      c.ev.push({ t: "lob", from: u.pos, to: it.cell })
      c.ev.push({ t: "blast", cells, from: { ...it.cell } })
      for (const h of cells) {
        const cell = cellAt(cs, h)
        const v = unitAt(cs, h)
        if (v) {
          if (it.dmg > 0) damage(c, v, it.dmg, { kind: "normal", unit: u, from: it.cell })
          if (!u.illusion) addStatus(c, v, "burn", it.burn)
        } else if (cell.t === "floor" && !u.illusion) {
          cell.t = "plasma"
          c.ev.push({ t: "terrain", at: h, terrain: "plasma" })
        } else if (cell.t === "coolant" && !u.illusion) douse(c, h)
      }
      break
    }
    case "heal": {
      const v = cs.enemies.find((x) => x.id === it.target && x.hp > 0)
      if (v && !u.illusion) heal(c, v, it.n)
      break
    }
    case "call":
      if (u.illusion) break
      u.calls = (u.calls ?? 0) + 1
      if (u.calls >= BALANCE.callTurns) callFleet(c, u)
      else c.ev.push({ t: "text", at: u.pos, text: { fr: `Appel ${u.calls}/${BALANCE.callTurns}`, en: `Calling ${u.calls}/${BALANCE.callTurns}` } })
      break
    case "wind":
      if ((u.charge ?? 0) < 2) {
        u.charge = (u.charge ?? 0) + 1
        c.ev.push({ t: "text", at: u.pos, text: { fr: `Charge ${u.charge}/2`, en: `Charging ${u.charge}/2` } })
      }
      break
    case "idle":
      break
  }
}

function damageCrystal(c: Ctx, h: Hex, n: number): void {
  const cell = cellAt(c.cs, h)
  if (cell?.t !== "crystal" || n <= 0) return
  const before = crystalHp(c.cs, h)
  const hp = before - n
  c.ev.push({ t: "cellHit", at: { ...h }, amount: n })
  if (hp <= 0) breakCrystal(c, h, 0, before)
  else cell.hp = hp
}

export function breakCrystal(c: Ctx, h: Hex, bonus = 0, hpBefore?: number): void {
  const cell = cellAt(c.cs, h)
  if (cell?.t !== "crystal") return
  const power = Math.max(1, (hpBefore ?? crystalHp(c.cs, h)) + bonus)
  const kind = cell.ck ?? "dmg"
  cell.t = "floor"
  delete cell.hp
  delete cell.ck
  c.ev.push({ t: "terrain", at: h, terrain: "floor" })
  const around = neighbors(h).filter((n) => cellAt(c.cs, n))
  c.ev.push({ t: "blast", cells: around })
  const prev = c.cause
  c.cause = { fr: "Cristal", en: "Crystal" }
  chainHook(c, "crystal")
  const molten = around.some((n) => cellAt(c.cs, n)?.t === "plasma")
  if (molten) react(c, "moltenglass", h)
  if (kind === "dmg") {
    for (const n of around) {
      const v = unitAt(c.cs, n)
      if (v && c.cs.enemies.includes(v)) {
        damage(c, v, power, { kind: "normal", from: h, label: { fr: "Éclats de cristal", en: "Crystal shards" } })
        if (molten) addStatus(c, v, "burn", 2)
      }
    }
  } else if (kind === "heal") heal(c, c.cs.hero, Math.ceil(power / 2))
  else gainBlock(c, c.cs.hero, power)
  c.cause = prev
  triggerPassives(c, "crystalBreak")
}

const ZONE_LABEL: Record<string, Loc> = { rays: { fr: "Rayons", en: "Rays" }, ring: { fr: "Onde", en: "Shockwave" }, cone: { fr: "Souffle", en: "Breath" }, rain: { fr: "Déluge", en: "Barrage" }, maw: { fr: "Mâchoires", en: "Maw" }, beam: { fr: "Faisceau", en: "Beam" }, area: { fr: "Sentence", en: "Sentence" } }

export function mirrorReflecting(cs: CombatState): boolean {
  return cs.turn % 2 === 1
}

function bossGuard(c: Ctx, boss: Unit, mech: BossMech, n: number, src: DmgSource): number {
  const cs = c.cs
  if (src.kind === "fall" || src.kind === "self") return n
  switch (mech) {
    case "cores":
      {
        const live = cs.enemies.filter((e) => e.core && e.hp > 0).length
        if (!live) return n
        c.ev.push({ t: "text", at: boss.pos, text: { fr: `Noyaux −${live * 35}%`, en: `Cores −${live * 35}%` } })
        return Math.floor(n * Math.max(0.1, 1 - 0.4 * live))
      }
    case "mirror":
      if (src.unit !== cs.hero || src.indirect || src.kind !== "normal" || c.enemyTurn) return mirrorReflecting(cs) ? n : Math.ceil(n * 1.25)
      if (mirrorReflecting(cs)) {
        c.ev.push({ t: "text", at: boss.pos, text: { fr: "Reflet !", en: "Reflected!" } })
        clog(c, "bad", (l) => (l === "fr" ? `Le Miroir te renvoie ${n} dégâts.` : `The Mirror sends ${n} damage back at you.`))
        damage(c, cs.hero, n, { kind: "normal", unit: boss, indirect: true, label: { fr: "Reflet", en: "Reflection" } })
        return 0
      }
      return Math.ceil(n * 1.25)
    case "abyss": {
      const cut = Math.max(1, Math.floor(n * 0.5))
      if (cut < n) c.ev.push({ t: "text", at: boss.pos, text: { fr: "Abîme −50 %", en: "Abyss −50%" } })
      return cut
    }
    case "back": {
      if (src.kind !== "normal") return n
      if (src.indirect || !src.from || eq(src.from, boss.pos)) return n
      const d = dirTo(boss.pos, src.from)
      const off = Math.min(mod6(d - boss.facing), mod6(boss.facing - d))
      if (off === 0) {
        c.ev.push({ t: "text", at: boss.pos, text: { fr: "Carapace", en: "Carapace" } })
        return Math.floor(n / 2)
      }
      if (off === 3) {
        c.ev.push({ t: "text", at: boss.pos, text: { fr: "Point faible !", en: "Weak spot!" } })
        return n * 2
      }
      return n
    }
    default:
      return n
  }
}

export function focusThreshold(boss: Unit): number {
  return Math.ceil(boss.maxHp * 0.15)
}

function breakFocus(c: Ctx, boss: Unit, dealt: number): void {
  const cs = c.cs
  cs.bossBurst = (cs.bossBurst ?? 0) + dealt
  if (cs.bossBurst < focusThreshold(boss) || (boss.cata ?? 3) >= 3) return
  cs.bossBurst = 0
  boss.cata = 3
  boss.stun = Math.max(boss.stun, 1)
  c.ev.push({ t: "text", at: boss.pos, text: { fr: "Concentration brisée !", en: "Focus broken!" } })
  clog(c, "good", (l) => (l === "fr" ? "Tu brises sa concentration : le Cataclysme repart de zéro et il est étourdi." : "You break its focus: the Cataclysm resets and it is stunned."))
  reaim(c, boss)
}

function coreBroken(c: Ctx): void {
  const cs = c.cs
  const boss = cs.enemies.find((e) => speciesOf(cs, e)?.tier === "boss")
  if (!boss) return
  const left = cs.enemies.filter((e) => e.core && e.hp > 0).length
  boss.stun = Math.max(boss.stun, 1)
  c.ev.push({ t: "text", at: boss.pos, text: left ? { fr: `Noyau brisé (${left} restant${left > 1 ? "s" : ""})`, en: `Core broken (${left} left)` } : { fr: "Plus aucun noyau !", en: "No cores left!" } })
  clog(c, "good", (l) => (l === "fr" ? `Un Noyau éclate : le gardien chancelle et perd ${Math.ceil(boss.maxHp * 0.15)} PV.` : `A Core bursts: the guardian staggers and loses ${Math.ceil(boss.maxHp * 0.15)} HP.`))
  damage(c, boss, Math.ceil(boss.maxHp * 0.15), { kind: "normal", indirect: true, pierce: true, bypass: true, label: { fr: "Noyau", en: "Core" } })
  reaim(c, boss)
}

const CORE_SPECIES = (act: number): Species => ({ id: "core", name: { fr: "Noyau", en: "Core" }, behaviors: [], traits: ["heavy"], hp: 8 + act * 5, dmg: 0, range: 0, move: 0, tier: "minion", sprite: 7177, body: 3 })

const MECH_HP: Partial<Record<BossMech, number>> = { back: 0.82, clockmaker: 0.85, runekeeper: 0.9, devourer: 0.92, collector: 0.88, lighthouse: 0.92, tyrant: 0.8, cores: 1.08, mirror: 1 }

export const ABYSS_FALLS = 3

function abyssFall(c: Ctx, u: Unit, at: Hex, already = false): void {
  const cs = c.cs
  if (!already) {
    c.ev.push({ t: "push", id: u.id, from: { ...u.pos }, to: { ...at } })
    u.pos = { ...at }
  }
  u.falls = (u.falls ?? 0) + 1
  c.ev.push({ t: "vortex", id: u.id, at: { ...at } })
  chainHook(c, "fall")
  clog(c, "good", (l) => (l === "fr" ? `${unitName(cs, u, l)} sombre dans l'abîme (${u.falls}/${ABYSS_FALLS}).` : `${unitName(cs, u, l)} sinks into the abyss (${u.falls}/${ABYSS_FALLS}).`))
  if (u.falls >= ABYSS_FALLS) {
    damage(c, u, u.hp + u.block + 999, { kind: "fall", bypass: true })
    return
  }
  damage(c, u, Math.ceil(u.maxHp / ABYSS_FALLS), { kind: "fall", bypass: true })
  if (u.hp <= 0) return
  const spots = Object.values(cs.cells)
    .filter((cl) => WALKABLE.has(cl.t) && cl.t !== "rift" && !unitAt(cs, cl) && dist(cl, cs.hero.pos) >= 3)
    .sort((a, b) => dist(b, cs.hero.pos) - dist(a, cs.hero.pos))
  const to = spots[0] ?? Object.values(cs.cells).find((cl) => WALKABLE.has(cl.t) && !unitAt(cs, cl))
  if (to) u.pos = { q: to.q, r: to.r }
  c.ev.push({ t: "vortex", id: u.id, at: { ...u.pos }, out: true })
  c.ev.push({ t: "text", at: u.pos, text: { fr: `Chute ${u.falls}/${ABYSS_FALLS}`, en: `Fall ${u.falls}/${ABYSS_FALLS}` } })
}

function setupBossMech(c: Ctx, rng: Rng): void {
  const cs = c.cs
  const boss = cs.enemies.find((e) => speciesOf(cs, e)?.tier === "boss")
  const mech = boss && speciesOf(cs, boss)?.mech
  if (!boss || !mech) return
  const hpScale = MECH_HP[mech] ?? 1
  if (hpScale !== 1) boss.maxHp = boss.hp = Math.ceil(boss.maxHp * hpScale)
  const free = Object.values(cs.cells)
    .filter((cl) => cl.t === "floor" && !unitAt(cs, cl) && dist(cl, cs.hero.pos) >= 2)
    .map((cl) => ({ q: cl.q, r: cl.r }))
  const spread = (n: number, avoid: Hex[]): Hex[] => {
    const out: Hex[] = []
    for (let i = 0; i < n; i++) {
      const pool = free.filter((h) => !out.some((o) => eq(o, h)) && !avoid.some((o) => eq(o, h)))
      if (!pool.length) break
      const score = (h: Hex) => Math.min(...[...out, ...avoid].map((o) => dist(o, h)), 9) + rng.next()
      out.push(pool.sort((a, b) => score(b) - score(a))[0])
    }
    return out
  }
  if (mech === "cores") {
    const sp = CORE_SPECIES(c.run.act)
    cs.species.core = sp
    for (const h of spread(3, [boss.pos, cs.hero.pos])) {
      const u = spawnUnit(cs, sp, h, c.run)
      u.core = true
      u.block = 0
      u.intents = [{ k: "idle" }]
    }
  }
  if (mech === "cataclysm") {
    boss.cata = 3
    placeSanctums(c, rng)
  }
  if (mech === "runekeeper") placeSanctums(c, rng)
  if (mech === "abyss") {
    boss.falls = 0
    const voids = () => Object.values(cs.cells).filter((cl) => cl.t === "void").length
    for (const h of spread(free.length, [cs.hero.pos, boss.pos])) {
      if (voids() >= 6) break
      const cl = cellAt(cs, h)
      if (!cl || unitAt(cs, h) || splitsBoard(cs.cells, h)) continue
      cl.t = "void"
      delete cl.hp
    }
  }
  if (mech === "clockmaker") boss.hist = []
  if (mech === "swarm" || mech === "twins") {
    const sp = speciesOf(cs, boss)!
    const copies = mech === "swarm" ? 3 : 1
    const spots = spread(copies, [boss.pos, cs.hero.pos]).filter((h) => dist(h, cs.hero.pos) >= 2)
    boss.leader = true
    if (mech === "twins") boss.maxHp = boss.hp = Math.ceil(boss.maxHp * 1.3)
    if (mech === "swarm") {
      boss.swarm = true
      boss.maxHp = boss.hp = Math.ceil(boss.maxHp * 0.37)
    }
    for (const h of spots) {
      const u = spawnUnit(cs, sp, h, c.run)
      u.maxHp = boss.maxHp
      u.hp = boss.hp
      if (mech === "swarm") u.swarm = true
      else {
        u.twin = boss.id
        boss.twin = u.id
      }
    }
  }
  if (mech === "collector") {
    const pool = c.run.passives.slice(1)
    const keys = inventory(c.run).keys
    if (pool.length) {
      const r = rng.pick(pool)
      c.run.passives.splice(c.run.passives.indexOf(r), 1)
      cs.stolen = { passive: r }
    } else if (keys.length) {
      const k = rng.pick(keys)
      keys.splice(keys.indexOf(k), 1)
      cs.stolen = { key: k }
    }
  }
}

function placeSanctums(c: Ctx, rng: Rng): void {
  const cs = c.cs
  for (const cl of Object.values(cs.cells)) if (cl.t === "sanctum") {
    cl.t = "floor"
    c.ev.push({ t: "terrain", at: cl, terrain: "floor" })
  }
  const pool = Object.values(cs.cells).filter((cl) => cl.t === "floor" && dist(cl, cs.hero.pos) >= 2)
  const picked: Cell[] = []
  for (let i = 0; i < 3 && pool.length; i++) {
    const cand = pool.filter((p) => !picked.includes(p) && picked.every((o) => dist(o, p) >= 3))
    const cl = rng.pick(cand.length ? cand : pool.filter((p) => !picked.includes(p)))
    if (!cl) break
    picked.push(cl)
  }
  for (const cl of picked) {
    cl.t = "sanctum"
    c.ev.push({ t: "terrain", at: cl, terrain: "sanctum" })
  }
}

const devourFall = (cs: CombatState) => (cs.act === 1 ? Math.round(BALANCE.devourFall * 0.7) : BALANCE.devourFall)

function devour(c: Ctx, cells: Hex[]): void {
  const cs = c.cs
  const solid = () => Object.values(cs.cells).filter((cl) => cl.t !== "void").length
  const eaten: Hex[] = []
  for (const h of cells) {
    const cl = cellAt(cs, h)
    if (!cl || cl.t === "void" || solid() <= 1 || splitsBoard(cs.cells, h)) continue
    const occ = unitAt(cs, h)
    if (occ && occ.side === "enemy" && speciesOf(cs, occ)?.tier === "boss") continue
    cl.t = "void"
    delete cl.hp
    eaten.push({ ...h })
    c.ev.push({ t: "terrain", at: { ...h }, terrain: "void" })
    const v = unitAt(cs, h)
    if (!v) continue
    if (v === cs.hero && hasPerk(cs, "terraforming")) {
      swallow(c)
    } else if (v === cs.hero) {
      damage(c, v, devourFall(cs), { kind: "fall" })
      const spot = spiral(h, 4).filter((x) => canStand(cs, x)).sort((a, b) => dist(a, h) - dist(b, h))[0]
      if (spot) {
        c.ev.push({ t: "teleport", id: v.id, from: { ...v.pos }, to: spot })
        v.pos = spot
      }
    } else if (!hasTrait(cs, v, "flying")) {
      c.ev.push({ t: "fall", id: v.id, at: { ...h } })
      damage(c, v, v.hp + v.block + 999, { kind: "fall" })
    }
  }
  if (eaten.length) {
    c.ev.push({ t: "blast", cells: eaten })
    clog(c, "bad", (l) => (l === "fr" ? `Le Dévoreur avale ${eaten.length} case${eaten.length > 1 ? "s" : ""} du bord : le plateau rétrécit.` : `The Devourer swallows ${eaten.length} edge cell${eaten.length > 1 ? "s" : ""}: the board shrinks.`))
  }
}

function bossTurnStart(c: Ctx): void {
  const cs = c.cs
  for (const u of [...cs.enemies]) {
    const mech = speciesOf(cs, u)?.mech
    if (mech === "clockmaker" && u.hist && cs.turn % 4 === 0 && u.hist.length >= 3) {
      const back = u.hist[u.hist.length - 3]
      const thisTurn = Math.max(0, u.hist[u.hist.length - 1] - u.hp)
      const to = Math.min(u.maxHp, Math.max(u.hp, u.hp + Math.floor((back - thisTurn - u.hp) / 3)))
      if (to > u.hp) {
        const gain = to - u.hp
        u.hp = to
        c.ev.push({ t: "text", at: u.pos, text: { fr: "Rembobinage !", en: "Rewind!" } })
        c.ev.push({ t: "sync", id: u.id })
        clog(c, "bad", (l) => (l === "fr" ? `L'Horloger rembobine : +${gain} PV. Seuls les dégâts de ce tour restent.` : `The Clockmaker rewinds: +${gain} HP. Only this turn's damage stays.`))
      }
    }
  }
  if (cs.swarmKill === cs.turn) {
    const alive = cs.enemies.filter((e) => e.swarm && e.hp > 0)
    for (const e of alive) {
      const g = Math.ceil(e.maxHp * 0.5)
      e.maxHp += g
      e.hp += g
      c.ev.push({ t: "text", at: e.pos, text: { fr: "La nuée se reforme", en: "The swarm reforms" } })
      c.ev.push({ t: "sync", id: e.id })
    }
    if (alive.length) clog(c, "bad", (l) => (l === "fr" ? `Un fragment est tombé seul : les ${alive.length} autres grossissent de 50 %.` : `A fragment fell alone: the other ${alive.length} grow by 50%.`))
  }
  for (const u of cs.enemies) {
    if (!u.twin || u.struck !== cs.turn) continue
    const mate = cs.enemies.find((e) => e.id === u.twin && e.hp > 0)
    if (mate && mate.struck === cs.turn) continue
    u.intents = [{ k: "idle" }]
    c.ev.push({ t: "text", at: u.pos, text: { fr: "Sonné", en: "Dazed" } })
    clog(c, "good", (l) => (l === "fr" ? `${unitName(cs, u, l)} a été frappé ce tour : il ne peut pas attaquer.` : `${unitName(cs, u, l)} was hit this turn: it cannot attack.`))
  }
}

function fireCataclysm(c: Ctx, boss: Unit, dmg: number): void {
  const cs = c.cs
  const cells = Object.values(cs.cells).filter((cl) => cl.t !== "sanctum").map((cl) => ({ q: cl.q, r: cl.r }))
  c.ev.push({ t: "blast", cells, from: { ...boss.pos } })
  clog(c, "bad", (l) => (l === "fr" ? `CATACLYSME : ${dmg} dégâts partout hors des stations spatiales.` : `CATACLYSM: ${dmg} damage everywhere outside the space stations.`))
  for (const u of [cs.hero, ...(cs.allies ?? [])]) if (cellAt(cs, u.pos)?.t !== "sanctum") damage(c, u, dmg, { kind: "normal", unit: boss, indirect: true, label: { fr: "Cataclysme", en: "Cataclysm" } })
  boss.cata = 3
  placeSanctums(c, c.rng)
}

export function spawnMine(cs: CombatState, pos: Hex, run: RunState): Unit {
  cs.species.mine ??= { id: "mine", name: { fr: "Mine stellaire", en: "Stellar mine" }, behaviors: ["kamikaze"], traits: [], hp: 3, dmg: 0, range: 0, move: 0, tier: "minion", sprite: 1, body: 1 }
  const m = spawnUnit(cs, cs.species.mine, { q: pos.q, r: pos.r }, run)
  m.hp = 3
  m.maxHp = 3
  m.mine = true
  m.intents = [{ k: "idle" }]
  return m
}

export const foes = (cs: CombatState): Unit[] => cs.enemies.filter((e) => !e.mine)

export function spawnUnit(cs: CombatState, sp: Species, pos: Hex, run: RunState): Unit {
  cs.uid += 1
  const mods = computeMods(run)
  const hp = Math.round((sp.hp + (sp.tier === "minion" ? 0 : mods.enemyHpBonus)) * threatHpMult(run.passives))
  const u: Unit = {
    id: `e${cs.uid}`,
    side: "enemy",
    species: sp.id,
    pos,
    hp,
    maxHp: hp,
    block: sp.tier === "minion" ? 0 : mods.enemyStartBlock,
    burn: 0,
    fracture: 0,
    stun: 0,
    facing: 4,
    intents: [],
    summonCd: 1,
  }
  cs.enemies.push(u)
  return u
}

const DAMAGING = new Set(["spill", "coolshell", "dmg", "blockdmg", "fracturedmg", "combust", "execute", "impact", "shatter", "immerse", "redline", "ambush", "resonance", "geostrike", "discharge", "dissolve", "snipe", "recoil", "antimatter", "escalate", "tremor", "ripple", "quakeshell", "aftershock", "centrifuge", "magnet", "ricochet", "hunt", "finale", "retaliate", "arsenal", "hoard"])

export function isAreaCard(card: Card): boolean {
  const k = card.target.kind
  return k === "arc" || k === "nova" || k === "beam" || (k === "cell" && !!card.target.radius)
}


function inCoolant(cs: CombatState, u: Unit): boolean {
  return cellAt(cs, u.pos)?.t === "coolant"
}

function stripBlock(c: Ctx, u: Unit): number {
  const b = u.block
  if (b <= 0) return 0
  u.block = 0
  c.ev.push({ t: "text", at: u.pos, text: { fr: `-${b} Armure`, en: `-${b} Block` } })
  c.ev.push({ t: "sync", id: u.id })
  return b
}

function react(c: Ctx, id: ReactionId, at: Hex): void {
  const r = REACTION[id]
  c.ev.push({ t: "text", at, text: { fr: `${r.name.fr} !`, en: `${r.name.en}!` } })
  clog(c, "good", (l) => `${l === "fr" ? "Réaction" : "Reaction"} — ${r.desc[l]}`)
  const k = `react:${id}`
  if (!c.run.unlocked.includes(k)) {
    c.run.unlocked.push(k)
    c.ev.push({ t: "text", at: c.cs.hero.pos, text: { fr: `Nouvelle réaction : ${r.name.fr}`, en: `New reaction: ${r.name.en}` } })
    clog(c, "good", (l) => (l === "fr" ? `Découverte ! ${r.name.fr} rejoint ton Codex des réactions.` : `Discovery! ${r.name.en} joins your Reactions codex.`))
  }
  chainHook(c, `react:${id}`)
  triggerPassives(c, "reaction")
}

export function chainHook(c: Ctx, kind: string): void {
  const cs = c.cs
  if (cs.phase !== "player" || c.enemyTurn) return
  cs.chainSet ??= []
  if (cs.chainSet.includes(kind)) return
  cs.chainSet.push(kind)
  const n = cs.chainSet.length
  if (n >= 2) c.ev.push({ t: "text", at: cs.hero.pos, text: { fr: `Chaîne ×${n}`, en: `Chain ×${n}` } })
  const tier = n >= 7 ? 3 : n >= 5 ? 2 : n >= 3 ? 1 : 0
  while ((cs.chainTier ?? 0) < tier) {
    cs.chainTier = (cs.chainTier ?? 0) + 1
    if (cs.chainTier === 1) {
      gainPower(c, 1)
      clog(c, "good", (l) => (l === "fr" ? "Chaîne ×3 : +1 Puissance." : "Chain ×3: +1 Power."))
    } else if (cs.chainTier === 2) {
      drawCards(c, 1)
      clog(c, "good", (l) => (l === "fr" ? "Chaîne ×5 : pioche 1." : "Chain ×5: draw 1."))
    } else {
      cs.storedEnergy = (cs.storedEnergy ?? 0) + 1
      clog(c, "good", (l) => (l === "fr" ? "Chaîne ×7 : +1 Énergie au prochain tour." : "Chain ×7: +1 Energy next turn."))
    }
  }
}

function lineageRhythm(c: Ctx, card: Card): void {
  const cs = c.cs
  cs.turnAspects ??= {}
  cs.aspectCounts ??= {}
  const tyrant = cs.tyrant && card.tpl !== "consumable" && cardHasAspect(card, cs.tyrant) ? cs.enemies.find((e) => e.hp > 0 && speciesOf(cs, e)?.mech === "tyrant") : undefined
  if (tyrant && (tyrant.fury ?? 0) < 3) {
    tyrant.fury = (tyrant.fury ?? 0) + 1
    clog(c, "bad", (l) => (l === "fr" ? `Le Tyran se repaît de l'oppression : attaques +${tyrant.fury}.` : `The Tyrant feeds on oppression: attacks +${tyrant.fury}.`))
  }
  for (const a of cardAspects(card)) if (a !== "neutral") {
    cs.turnAspects[a] = (cs.turnAspects[a] ?? 0) + 1
    cs.aspectCounts[a] = (cs.aspectCounts[a] ?? 0) + 1
  }
  const keys = Object.keys(cs.turnAspects)
  if (!cs.harmony && keys.length >= 3) {
    cs.harmony = true
    c.ev.push({ t: "text", at: cs.hero.pos, text: { fr: "Harmonie", en: "Harmony" } })
    clog(c, "good", (l) => (l === "fr" ? "Harmonie : 3 lignées ce tour, pioche 1 et +3 Armure." : "Harmony: 3 lineages this turn, draw 1 and +3 Block."))
    gainBlock(c, cs.hero, 3)
    drawCards(c, 1)
  }
  if (!cs.devotion && keys.some((k) => cs.turnAspects![k] >= 3)) {
    cs.devotion = true
    c.ev.push({ t: "text", at: cs.hero.pos, text: { fr: "Dévotion", en: "Devotion" } })
    clog(c, "good", (l) => (l === "fr" ? "Dévotion : 3 cartes d'une même lignée, +2 Puissance." : "Devotion: 3 cards of one lineage, +2 Power."))
    gainPower(c, 2)
  }
}

function afflict(c: Ctx, u: Unit, s: Affliction, n: number, chained = false): void {
  if (u.hp <= 0 || n <= 0) return
  if (s === "burn" || s === "fracture") {
    addStatus(c, u, s, n)
    return
  }
  if (s === "chill") {
    const need = hasPerk(c.cs, "cryogenics") ? 2 : 3
    u.chill = (u.chill ?? 0) + n
    c.ev.push({ t: "text", at: u.pos, text: { fr: `Givre ${u.chill}/${need}`, en: `Frost ${u.chill}/${need}` } })
    if (u.chill >= need) {
      u.chill -= need
      u.stun = Math.max(u.stun, 1)
      c.ev.push({ t: "text", at: u.pos, text: { fr: "Gelé !", en: "Frozen!" } })
      if (u.side === "enemy") ultiCount(c, "freeze")
      if (u.side === "enemy") synergyFire(c, "cryogenics", u)
      if (hasPerk(c.cs, "cryogenics") && u.side === "enemy") damage(c, u, 4, { kind: "normal", pierce: true, label: { fr: "Éclat de glace", en: "Ice shatter" } })
      clog(c, toneFor(c.cs, u, false), (l) => (l === "fr" ? `${unitName(c.cs, u, l)} est gelé et passera son tour.` : `${unitName(c.cs, u, l)} is frozen and will skip its turn.`))
    }
    return
  }
  if (s === "bleed") u.bleed = (u.bleed ?? 0) + n
  else if (s === "corrode") {
    u.corrode = Math.max(u.corrode ?? 0, n)
    stripBlock(c, u)
  } else u.lockon = Math.max(u.lockon ?? 0, n)
  const label = { bleed: { fr: "Saignement", en: "Bleed" }, corrode: { fr: "Corrosion", en: "Corrode" }, lockon: { fr: "Verrouillage", en: "Lock-on" } }[s]
  c.ev.push({ t: "text", at: u.pos, text: { fr: `${label.fr} ${u[s]}`, en: `${label.en} ${u[s]}` } })
  if (u.side === "enemy") afterAffliction(c, u, s, chained)
}

function afterAffliction(c: Ctx, u: Unit, s: Affliction, chained = false): void {
  if (c.reacting) return
  c.reacting = true
  try {
    if ((s === "burn" || s === "bleed") && u.burn > 0 && (u.bleed ?? 0) > 0) {
      react(c, "cauterize", u.pos)
      const n = u.burn + (u.bleed ?? 0)
      u.burn = 0
      u.bleed = 0
      damage(c, u, n * 2, { kind: "normal", indirect: true, label: REACTION.cauterize.name })
    }
    if ((s === "fracture" || s === "corrode") && u.fracture > 0 && (u.corrode ?? 0) > 0 && !u.collapsed) {
      u.collapsed = true
      react(c, "collapse", u.pos)
      u.corrode = 99
      u.fracture += 2
    }
  } finally {
    c.reacting = false
  }
}

function snareUnit(c: Ctx, u: Unit): void {
  if (u.hp <= 0) return
  if (speciesOf(c.cs, u)?.tier === "boss") {
    c.ev.push({ t: "text", at: u.pos, text: TXT.immune })
    clog(c, "info", (l) => (l === "fr" ? `${unitName(c.cs, u, l)} est un gardien : immunisé à l'Engluement.` : `${unitName(c.cs, u, l)} is a guardian: immune to Snare.`))
    return
  }
  const wet = inCoolant(c.cs, u)
  u.snare = Math.max(u.snare ?? 0, wet ? 2 : 1)
  c.ev.push({ t: "text", at: u.pos, text: { fr: "Englué", en: "Snared" } })
  if (wet) react(c, "quagmire", u.pos)
}

function shockReactions(c: Ctx, target: Unit): void {
  const cs = c.cs
  c.reacting = true
  try {
    if (inCoolant(cs, target)) {
      const seen = new Set<string>([key(target.pos)])
      const queue: Hex[] = [target.pos]
      while (queue.length) {
        const h = queue.shift()!
        for (const n of neighbors(h)) {
          if (seen.has(key(n)) || cellAt(cs, n)?.t !== "coolant") continue
          seen.add(key(n))
          queue.push(n)
        }
      }
      const hit = cs.enemies.filter((e) => e.hp > 0 && seen.has(key(e.pos)) && inCoolant(cs, e))
      if (hit.length) {
        react(c, "electrocute", target.pos)
        c.ev.push({ t: "blast", cells: [...seen].map((k) => cs.cells[k]).filter(Boolean).map((cl) => ({ q: cl.q, r: cl.r })) })
        for (const e of hit) addStatus(c, e, "stun", 1)
      }
    }
    const prisms = neighbors(target.pos).filter((h) => cellAt(cs, h)?.t === "crystal")
    if (prisms.length) {
      react(c, "prism", target.pos)
      for (const p of prisms) for (const n of neighbors(p)) {
        const v = unitAt(cs, n)
        if (v && v !== target && cs.enemies.includes(v)) damage(c, v, 3, { kind: "normal", indirect: true, label: REACTION.prism.name })
      }
    }
  } finally {
    c.reacting = false
  }
}

function douse(c: Ctx, h: Hex): void {
  const cl = cellAt(c.cs, h)
  if (cl && (cl.t === "plasma" || cl.t === "coolant")) {
    cl.t = "floor"
    c.ev.push({ t: "terrain", at: h, terrain: "floor" })
  }
  steam(c, h)
}

function steam(c: Ctx, h: Hex): void {
  const cs = c.cs
  react(c, "steam", h)
  c.ev.push({ t: "blast", cells: [h, ...neighbors(h)].filter((x) => cellAt(cs, x)) })
  for (const n of [h, ...neighbors(h)]) {
    const v = unitAt(cs, n)
    if (v && v.side === "enemy") damage(c, v, 3, { kind: "normal", indirect: true, label: REACTION.steam.name })
  }
  if (cs.phase === "player" && !c.enemyTurn && dist(cs.hero.pos, h) <= 2) {
    cs.cloak = 1
    cs.lastSeen = { ...cs.hero.pos }
  }
}

function enteredCoolant(c: Ctx, u: Unit): void {
  if (u.hp <= 0 || u.burn <= 0 || !inCoolant(c.cs, u)) return
  u.burn = 0
  steam(c, u.pos)
}

function gainLoot(c: Ctx, r: ResourceId, n: number, at: Hex): void {
  const cs = c.cs
  cs.loot ??= {}
  cs.loot[r] = (cs.loot[r] ?? 0) + n
  c.ev.push({ t: "loot", at, res: r, n, name: RESOURCES[r].name })
}

function dropLoot(c: Ctx, u: Unit): void {
  const sp = speciesOf(c.cs, u)
  if (!sp) return
  const d = dropFor(sp.behaviors, sp.traits, sp.tier, c.rng.next())
  const extra = (c.cardLoot ?? 0) + c.mods.lootBonus
  if (!d && !extra) return
  const res = d?.res ?? c.rng.pick([...RESOURCE_IDS])
  gainLoot(c, res, (d?.n ?? 0) + extra, u.pos)
  clog(c, "good", (l) => (l === "fr" ? `Butin : ${unitName(c.cs, u, l)} lâche ${(d?.n ?? 0) + extra} ${RESOURCES[res].name.fr}.` : `Loot: ${unitName(c.cs, u, l)} drops ${(d?.n ?? 0) + extra} ${RESOURCES[res].name.en}.`))
}

function setTerrainUnder(c: Ctx, h: Hex, t: Terrain): void {
  const cl = cellAt(c.cs, h)
  if (cl && ((cl.t === "plasma" && t === "coolant") || (cl.t === "coolant" && t === "plasma"))) return douse(c, h)
  if (!cl || cl.t !== "floor") return
  cl.t = t
  c.ev.push({ t: "terrain", at: h, terrain: t })
  triggerPassives(c, "terrainMade")
}

function centrifuge(c: Ctx): void {
  const cs = c.cs
  const hero = cs.hero
  const ring = [0, 1, 2, 3, 4, 5].map((d) => neighbor(hero.pos, d))
  const at = ring.map((h) => cs.enemies.find((u) => u.hp > 0 && eq(u.pos, h)))
  if (!at.some(Boolean)) return
  c.ev.push({ t: "text", at: hero.pos, text: { fr: "Centrifugeuse", en: "Centrifuge" } })
  if (at.every(Boolean)) {
    const pos = ring.map((h) => ({ ...h }))
    at.forEach((u, d) => {
      const to = pos[(d + 1) % 6]
      c.ev.push({ t: "push", id: u!.id, from: u!.pos, to })
      u!.pos = to
    })
    return
  }
  const gap = at.findIndex((u) => !u)
  for (let i = 1; i <= 5; i++) {
    const d = (gap - i + 6) % 6
    const u = at[d]
    if (u && u.hp > 0) pushUnit(c, u, (d + 2) % 6, 1, { byHero: true })
  }
}

function addCharge(c: Ctx, n: number, fromStar = false): void {
  if (n > 0 && !fromStar && nearStar(c.cs, c.cs.hero.pos)) n *= 2
  c.cs.charge = (c.cs.charge ?? 0) + n
  const ch = c.cs.charge
  if (n > 0) c.ev.push({ t: "text", at: c.cs.hero.pos, text: { fr: `+${n} charge${n > 1 ? "s" : ""} · ${Math.min(ch, 3)}/3`, en: `+${n} charge${n > 1 ? "s" : ""} · ${Math.min(ch, 3)}/3` } })
  if (n > 0) ultiCount(c, "charge", n)
  if (n > 0) synergyFire(c, "ionics", undefined, undefined, n)
}

function ultiCount(c: Ctx, counter: UltiCounter, n = 1, aspect?: string): void {
  const cs = c.cs
  if (cs.ultiGiven || cs.phase !== "player") return
  for (const a of cs.perks ?? []) {
    const d = ULTI[a]
    if (!d || d.counter !== counter || (counter === "aspectPlayed" && aspect !== a)) continue
    const prog = (cs.ulti ??= {})
    prog[a] = counter === "terrainKinds" ? Math.min(d.goal, cs.ultiTerrains?.length ?? 0) : Math.min(d.goal, (prog[a] ?? 0) + n)
    if (prog[a]! >= d.goal) {
      giveUlti(c, a)
      return
    }
  }
}

export function ultiProgress(cs: CombatState): { a: Aspect; n: number; goal: number }[] {
  return (cs.perks ?? []).filter((a) => ULTI[a]).map((a) => ({ a, n: cs.ulti?.[a] ?? 0, goal: ULTI[a].goal }))
}

export function ultiCard(cs: CombatState, a: Aspect): Card {
  const d = ULTI[a]
  cs.uid += 1
  return { uid: `u${cs.uid}`, tpl: "ulti", name: d.name, aspect: a, cost: ULTI_COST, rarity: "cosmic", kind: "attack", target: { ...d.target }, effects: JSON.parse(JSON.stringify(d.effects)), exhaust: true, icon: 0 }
}

function giveUlti(c: Ctx, a: Aspect): void {
  const cs = c.cs
  cs.ultiGiven = a
  cs.hand.push(ultiCard(cs, a))
  c.ev.push({ t: "draw", n: 1 })
  c.ev.push({ t: "text", at: cs.hero.pos, text: { fr: `ULTI : ${ULTI[a].name.fr}`, en: `ULTI: ${ULTI[a].name.en}` } })
  clog(c, "good", (l) => (l === "fr" ? `Ulti prêt : « ${ULTI[a].name.fr} » rejoint ta main. Un seul par combat !` : `Ulti ready: "${ULTI[a].name.en}" joins your hand. Only one per combat!`))
}

function castUlti(c: Ctx, a: Aspect, n: number): void {
  const cs = c.cs
  const hero = cs.hero
  const foes = () => [...cs.enemies].filter((u) => u.hp > 0)
  const hit = (u: Unit, amount: number, pierce = false) => damage(c, u, amount, { kind: "normal", unit: hero, indirect: true, pierce, label: ULTI[a].name })
  const blastAll = () => c.ev.push({ t: "blast", cells: foes().map((u) => ({ ...u.pos })) })
  switch (a) {
    case "gravitics": {
      const near = foes().filter((u) => dist(u.pos, hero.pos) <= 1)
      c.ev.push({ t: "blast", cells: neighbors(hero.pos).filter((h) => cellAt(cs, h)) })
      grouped(c, () => near.forEach((u) => hit(u, n)), near.length > 1)
      break
    }
    case "plasma":
      blastAll()
      grouped(c, () => foes().forEach((u) => {
        hit(u, n)
        addStatus(c, u, "burn", 6)
      }), true)
      break
    case "refraction":
      for (const u of foes()) {
        const spot = neighbors(u.pos).find((h) => cellAt(cs, h)?.t === "floor" && !unitAt(cs, h))
        if (!spot) continue
        const cl = cellAt(cs, spot)
        cl.t = "crystal"
        cl.hp = BALANCE.crystalHp
        c.ev.push({ t: "terrain", at: { ...spot }, terrain: "crystal" })
      }
      for (const cl of Object.values(cs.cells)) {
        if (cl.t !== "crystal") continue
        const h = { q: cl.q, r: cl.r }
        const around = neighbors(h).map((x) => unitAt(cs, x)).filter((u): u is Unit => !!u && cs.enemies.includes(u) && u.hp > 0)
        cl.t = "floor"
        delete cl.hp
        c.ev.push({ t: "terrain", at: h, terrain: "floor" })
        c.ev.push({ t: "blast", cells: neighbors(h).filter((x) => cellAt(cs, x)) })
        grouped(c, () => around.forEach((u) => hit(u, n)), around.length > 1)
      }
      break
    case "fission":
      blastAll()
      grouped(c, () => foes().forEach((u) => hit(u, n * u.fracture)), true)
      break
    case "chrono":
      for (const u of foes()) {
        u.stun = Math.max(u.stun, 1)
        c.ev.push({ t: "status", id: u.id, status: "stun", n: 1 })
      }
      break
    case "psionics":
      for (const u of foes()) {
        u.hijack = Math.max(u.hijack ?? 0, n)
        c.ev.push({ t: "text", at: u.pos, text: TXT.hijacked })
        reaim(c, u)
      }
      break
    case "predation":
      blastAll()
      grouped(c, () => foes().forEach((u) => {
        if (u.hp <= n && speciesOf(cs, u)?.tier !== "boss") {
          c.ev.push({ t: "text", at: u.pos, text: TXT.executed })
          kill(c, u, { kind: "normal", unit: hero })
        } else hit(u, n)
      }), true)
      break
    case "robotics":
      for (const h of neighbors(hero.pos)) {
        if ((cs.allies ?? []).filter((x) => x.hp > 0).length >= 2) break
        if (canStand(cs, h) && !unitAt(cs, h)) spawnAlly(c, "turret", 3, { ...h })
      }
      for (let i = 0; i < n && foes().length; i++) alliesAct(c)
      break
    case "hydraulics":
      blastAll()
      grouped(c, () => foes().forEach((u) => hit(u, n)), true)
      for (const u of foes().sort((x, y) => dist(y.pos, hero.pos) - dist(x.pos, hero.pos))) if (u.hp > 0) pushUnit(c, u, dirTo(hero.pos, u.pos), 3, { byHero: true })
      break
    case "biotech":
      blastAll()
      for (const u of foes()) c.ev.push({ t: "text", at: u.pos, text: { fr: "Éclosion", en: "Hatch" } })
      grouped(c, () => foes().forEach((u) => hit(u, n)), true)
      break
    case "hemotech":
      blastAll()
      grouped(c, () => foes().forEach((u) => {
        hit(u, n)
        afflict(c, u, "bleed", 6)
      }), true)
      break
    case "ionics": {
      const k = n + 2 * (cs.charge ?? 0)
      blastAll()
      grouped(c, () => foes().forEach((u) => hit(u, k)), true)
      break
    }
    case "frequency":
      for (let i = 0; i < n && cs.phase === "player"; i++) {
        blastAll()
        grouped(c, () => foes().forEach((u) => hit(u, 10)), true)
        if (cs.phase === "player") pulse(c)
      }
      break
    case "terraforming": {
      const boom = Object.values(cs.cells).filter((cl) => cl.t !== "floor" && neighbors(cl).concat([{ q: cl.q, r: cl.r }]).some((h) => {
        const u = unitAt(cs, h)
        return !!u && cs.enemies.includes(u) && u.hp > 0
      }))
      for (const cl of boom) {
        const h = { q: cl.q, r: cl.r }
        const cells = [h, ...neighbors(h)].filter((x) => cellAt(cs, x))
        const around = cells.map((x) => unitAt(cs, x)).filter((u): u is Unit => !!u && cs.enemies.includes(u) && u.hp > 0)
        cl.t = "floor"
        delete cl.hp
        delete cl.g
        delete cl.pair
        c.ev.push({ t: "terrain", at: h, terrain: "floor" })
        c.ev.push({ t: "blast", cells })
        grouped(c, () => around.forEach((u) => hit(u, n)), around.length > 1)
      }
      if (!boom.length) c.ev.push({ t: "text", at: hero.pos, text: { fr: "Aucun terrain au contact", en: "No terrain in contact" } })
      break
    }
    case "quantum":
      for (const u of foes()) {
        const up = measure(c)
        hit(u, up ? n * 2 : n)
      }
      break
    case "ballistics":
      blastAll()
      grouped(c, () => foes().forEach((u) => hit(u, n + 2 * dist(u.pos, hero.pos))), true)
      break
    case "photonics":
      for (let d = 0; d < 12; d++) firePhoton(c, d, 10, n, { label: ULTI[a].name, hold: true })
      releaseCondensers(c)
      break
    case "cryogenics":
      for (const u of foes()) {
        u.stun = Math.max(u.stun, 1)
        c.ev.push({ t: "text", at: u.pos, text: { fr: "Gelé !", en: "Frozen!" } })
      }
      blastAll()
      grouped(c, () => foes().forEach((u) => hit(u, n)), true)
      break
  }
}

function plantSpore(c: Ctx, cl: Cell): void {
  const cs = c.cs
  const quick = cl.t === "coolant" || nearStar(cs, cl)
  cl.t = "spore"
  cl.g = hasPerk(cs, "biotech") ? 1 : 0
  c.ev.push({ t: "terrain", at: { q: cl.q, r: cl.r }, terrain: "spore" })
  triggerPassives(c, "terrainMade")
  if (quick) {
    clog(c, "good", (l) => (l === "fr" ? "La spore germe aussitôt !" : "The spore sprouts at once!"))
    hatch(c, cl, sporeBonus(cs))
  }
}

function hatchAll(c: Ctx, cells: Cell[], bonus = 0): void {
  const extra = bonus + sporeBonus(c.cs)
  grouped(c, () => {
    for (const cl of cells) if (cl.t === "spore") hatch(c, cl, extra)
  }, cells.length > 1)
}

export function sporeBonus(cs: CombatState): number {
  return Math.max(0, Object.values(cs.cells).filter((cl) => cl.t === "spore").length - 1)
}

function hatch(c: Ctx, cl: Cell, bonus = 0): void {
  const cs = c.cs
  cl.t = "floor"
  cl.g = undefined
  c.ev.push({ t: "terrain", at: cl, terrain: "floor" })
  const around = [cl as Hex, ...neighbors(cl)]
  const fire = around.some((h) => cellAt(cs, h)?.t === "plasma" || ((unitAt(cs, h)?.burn ?? 0) > 0 && unitAt(cs, h)?.side === "enemy"))
  const dmg = BALANCE.sporeBloom + bonus + (fire ? 3 : 0) + (hasPerk(cs, "biotech") ? 2 : 0)
  chainHook(c, "bloom")
  if (fire) react(c, "sporeflare", cl)
  c.ev.push({ t: "blast", cells: around.filter((h) => cellAt(cs, h)), from: { q: cl.q, r: cl.r } })
  clog(c, "good", (l) => (l === "fr" ? `Une spore éclot : ${dmg} dégâts sur elle et autour.` : `A spore hatches: ${dmg} damage on and around it.`))
  for (const h of around) {
    const u = unitAt(cs, h)
    if (u && u.side === "enemy") {
      damage(c, u, dmg, { kind: "normal", indirect: true, label: { fr: "Éclosion", en: "Hatch" } })
      if (fire) addStatus(c, u, "burn", 2)
    }
  }
  if (around.some((h) => eq(h, cs.hero.pos))) heal(c, cs.hero, hasPerk(cs, "biotech") ? 5 : 2)
}

function growSpores(c: Ctx, by: number): void {
  const ripe: Cell[] = []
  for (const cl of Object.values(c.cs.cells)) {
    if (cl.t !== "spore") continue
    cl.g = (cl.g ?? 0) + by
    if (cl.g >= BALANCE.sporeGrowth) ripe.push(cl)
  }
  hatchAll(c, ripe)
}

function measure(c: Ctx, heads: Loc = { fr: "Haut !", en: "Up!" }, tails: Loc = { fr: "Bas…", en: "Down…" }): boolean {
  const cs = c.cs
  let win: boolean
  if (cs.observed) {
    cs.observed = false
    win = true
  } else {
    win = c.rng.chance(0.5)
    if (!win && hasPerk(cs, "quantum") && !cs.rerolled) {
      cs.rerolled = true
      win = c.rng.chance(0.5)
      clog(c, "info", (l) => (l === "fr" ? "Intrication : l'état est remesuré." : "Entanglement: the state is measured again."))
    }
  }
  c.ev.push({ t: "text", at: cs.hero.pos, text: win ? heads : tails })
  ultiCount(c, "measure")
  synergyFire(c, "quantum")
  return win
}

function absorbInTraps(c: Ctx, traps: Hex[], e: Effect, hitN: (n: number) => number, waves: { h: Hex; n: number }[] | null, zone = 0): void {
  const n = (e as { n: number }).n
  const hits = e.k === "dmg" ? (e.hits ?? 1) : 1
  const extra = hitN(n) - n
  for (const h of traps) {
    const cl = cellAt(c.cs, h)
    if (!cl || cl.t !== "trap") continue
    const base = waves && (e.k === "ripple" || e.k === "quakeshell") ? (waves.find((w) => eq(w.h, h))?.n ?? 0) : n
    if (base <= 0) continue
    const got = 2 * (base + extra) * hits
    cl.store = (cl.store ?? 0) + got
    cl.zone = Math.max(cl.zone ?? 0, zone)
    c.ev.push({ t: "text", at: h, text: { fr: `Piège : +${got} stockés`, en: `Trap: +${got} stored` } })
  }
}

function springTrap(c: Ctx, u: Unit): void {
  const cl = cellAt(c.cs, u.pos)
  if (!cl || cl.t !== "trap" || u.side !== "enemy" || u.hp <= 0) return
  const stored = cl.store ?? 0
  const zone = cl.zone ?? 0
  cl.t = "floor"
  cl.store = undefined
  cl.zone = undefined
  c.ev.push({ t: "terrain", at: u.pos, terrain: "floor" })
  damage(c, u, BALANCE.trap + (hasPerk(c.cs, "stealth") ? 2 : 0), { kind: "normal", indirect: true, label: { fr: "Piège", en: "Trap" } })
  if (stored > 0) {
    const cells = spiral(u.pos, zone).filter((h) => cellAt(c.cs, h))
    if (zone > 0) c.ev.push({ t: "blast", cells, from: { ...u.pos } })
    grouped(c, () => {
      for (const h of cells) {
        const v = unitAt(c.cs, h)
        if (v && v.hp > 0 && c.cs.enemies.includes(v)) damage(c, v, stored, { kind: "normal", indirect: true, label: { fr: "Piège (restitué)", en: "Trap (released)" } })
      }
    }, zone > 0)
  }
  chainHook(c, "trap")
  if (u.hp > 0) snareUnit(c, u)
  const bombs = neighbors(u.pos).map((h) => cellAt(c.cs, h)).filter((b): b is Cell => b?.t === "bomb")
  if (bombs.length) {
    react(c, "mine", u.pos)
    for (const b of bombs) explodeBomb(c, b)
  }
}

function tickBombs(c: Ctx): void {
  const cs = c.cs
  for (const cl of Object.values(cs.cells)) {
    if (cl.t !== "bomb") continue
    cl.g = (cl.g ?? 0) + 1
    if (cl.g < 2) continue
    explodeBomb(c, cl)
  }
}

function explodeBomb(c: Ctx, cl: Cell): void {
  const cs = c.cs
  if (cl.t !== "bomb") return
  cl.t = "floor"
  cl.g = undefined
  c.ev.push({ t: "terrain", at: cl, terrain: "floor" })
  const around = [cl as Hex, ...neighbors(cl)].filter((h) => cellAt(cs, h))
  c.ev.push({ t: "blast", cells: around, from: { q: cl.q, r: cl.r } })
  clog(c, "info", (l) => (l === "fr" ? `Une bombe explose : ${BALANCE.bombDmg} dégâts autour.` : `A bomb explodes: ${BALANCE.bombDmg} damage around.`))
  for (const h of around) {
    const u = unitAt(cs, h)
    if (u && !(u === cs.hero && hasPerk(cs, "terraforming"))) damage(c, u, BALANCE.bombDmg + (hasPerk(cs, "plasma") ? 2 : 0), { kind: "normal", indirect: true, label: { fr: "Bombe", en: "Bomb" } })
  }
}

function plasmaAt(c: Ctx, u: Unit, h: Hex): void {
  if (u.hp <= 0 || cellAt(c.cs, h)?.t !== "plasma") return
  if (u === c.cs.hero && hasPerk(c.cs, "terraforming")) return absorbPlasma(c, h)
  if (u === c.cs.hero && hasPerk(c.cs, "plasma")) return
  if (u.side === "enemy") chainHook(c, "pyre")
  const k = nearStar(c.cs, h) ? (u.side === "enemy" && hasPerk(c.cs, "terraforming") ? 4 : 2) : 1
  damage(c, u, BALANCE.plasmaDmg * k, { kind: "burn", label: { fr: "Plasma", en: "Plasma" } })
  addStatus(c, u, "burn", BALANCE.plasmaBurn * k)
}

function placeTerrain(c: Ctx, h: Hex | null, t: Terrain): boolean {
  const cl = h ? cellAt(c.cs, h) : undefined
  if (!h || !cl || cl.t !== "floor" || unitAt(c.cs, h) || (barsWay(t) && splitsBoard(c.cs.cells, h))) return false
  cl.t = t
  delete cl.hp
  delete cl.g
  c.ev.push({ t: "terrain", at: { ...h }, terrain: t })
  triggerPassives(c, "terrainMade")
  return true
}

function terrainAround(cs: CombatState, h: Hex): number {
  return neighbors(h).filter((n) => {
    const t = cellAt(cs, n)?.t
    return !!t && t !== "floor"
  }).length
}

function aimPulsar(cs: CombatState, cl: Cell): void {
  let best = 1
  let bestScore = -Infinity
  for (const d of [1, 3, 5, 0, 2, 4]) {
    cl.g = d
    const cells = pulsarRays(cs, cl)
    const score = cells.reduce((s, h) => s + (cs.enemies.some((e) => e.hp > 0 && eq(e.pos, h)) ? 1 : 0) - (eq(h, cs.hero.pos) && !hasPerk(cs, "terraforming") ? 2 : 0), 0)
    if (score > bestScore) {
      bestScore = score
      best = d
    }
  }
  cl.g = best
}

function absorbPlasma(c: Ctx, h: Hex): void {
  const cs = c.cs
  const cl = cellAt(cs, h)
  if (!cl || cl.t !== "plasma") return
  cl.t = "floor"
  c.ev.push({ t: "terrain", at: { ...h }, terrain: "floor" })
  c.ev.push({ t: "text", at: h, text: { fr: "Plasma absorbé", en: "Plasma absorbed" } })
  let made = 0
  for (const n of neighbors(h)) {
    const nc = cellAt(cs, n)
    if (!nc || nc.t !== "floor" || unitAt(cs, n) === cs.hero) continue
    nc.t = "plasma"
    c.ev.push({ t: "terrain", at: n, terrain: "plasma" })
    made++
    const v = unitAt(cs, n)
    if (v) plasmaAt(c, v, n)
  }
  if (made) triggerPassives(c, "terrainMade")
}

function crossPlasma(c: Ctx, u: Unit, cells: Hex[]): void {
  for (const h of cells) {
    if (u.hp <= 0) return
    plasmaAt(c, u, h)
  }
}

function crossTraps(c: Ctx, u: Unit, cells: Hex[]): void {
  for (const h of cells) {
    if (u.hp <= 0 || cellAt(c.cs, h)?.t !== "trap") continue
    const at = u.pos
    u.pos = h
    springTrap(c, u)
    u.pos = at
  }
}

function tickStatuses(c: Ctx, u: Unit): void {
  if (u.bleed && u.bleed > 0) u.bleed -= 1
  if (u.corrode && u.corrode > 0) u.corrode -= 1
  const cell = cellAt(c.cs, u.pos)
  if (cell?.t === "plasma") plasmaAt(c, u, u.pos)
  if (u.burn > 0) {
    const n = u.burn
    u.burn -= 1
    damage(c, u, n + (u.side === "enemy" && hasPerk(c.cs, "plasma") ? 1 : 0), { kind: "burn" })
    if (u.side === "enemy") triggerPassives(c, "burnTick", { subject: u })
  }
  if (u.fracture > 0 && !(u.side === "enemy" && hasPerk(c.cs, "fission"))) u.fracture -= 1
  c.ev.push({ t: "sync", id: u.id })
}

/**
 * Whether ending the turn right now kills the hero, found by playing it on a copy.
 * Hidden intents are left out and illusions count as real, so the answer never tells more than the board does.
 */
export function endTurnKills(run: RunState): boolean {
  const live = run.combat
  if (!live || live.phase !== "player" || live.hero.hp <= 0) return false
  const copy = JSON.parse(JSON.stringify(run)) as RunState
  const cs = copy.combat!
  for (const u of cs.enemies) {
    if (isJammed(cs, u)) u.intents = [{ k: "idle" }]
    delete u.illusion
  }
  endTurn(cs, copy)
  return cs.hero.hp <= 0
}

export function endTurn(cs: CombatState, run: RunState): GameEvent[] {
  if (cs.phase !== "player" || cs.wormhole) return []
  const c = ctxOf(cs, run)
  const hero = cs.hero
  cs.lostHp = 0
  triggerPassives(c, "turnEnd", { qty: { energyLeft: cs.energy, movesLeft: cs.freeMoves, handLeft: cs.hand.length } })
  if (cs.phase !== "player") return done(c)
  const faded = cs.hand.filter((h) => h.temporal).length
  if (hasPerk(cs, "refraction")) {
    let grown = 0
    for (const cl of Object.values(cs.cells)) {
      if (cl.t !== "crystal") continue
      cl.hp = Math.min(BALANCE.crystalHp * 2, (cl.hp ?? BALANCE.crystalHp) + 1)
      grown++
    }
    if (grown) clog(c, "good", (l) => (l === "fr" ? `Tes cristaux grandissent (+1 PV).` : `Your crystals grow (+1 HP).`))
  }
  growSpores(c, 1)
  tickBombs(c)
  firePulsars(c)
  if (cs.phase !== "player") return done(c)
  cs.hand = cs.hand.filter((h) => !h.temporal)
  for (let i = 0; i < faded && cs.phase === "player"; i++) triggerPassives(c, "exhaust")
  if (cs.phase !== "player") return done(c)
  if (cellAt(cs, hero.pos)?.t === "sanctum" && hero.hp < hero.maxHp) {
    heal(c, hero, Math.max(1, Math.round(hero.maxHp * BALANCE.stationHeal)))
    clog(c, "good", (l) => (l === "fr" ? "La station spatiale répare ta coque." : "The space station repairs your hull."))
  }
  tickStatuses(c, hero)
  if (cs.phase !== "player") return done(c)
  spreadBurn(c)
  if (cs.phase !== "player") return done(c)
  if (cs.allies?.length) {
    for (const a of [...cs.allies]) tickStatuses(c, a)
    tuneAllies(c)
    if (cs.phase !== "player") return done(c)
  }
  c.ev.push({ t: "phase", side: "enemy" })
  c.enemyTurn = true
  clog(c, "info", (l) => (l === "fr" ? "— Tour ennemi —" : "— Enemy turn —"))
  bossTurnStart(c)

  for (const u of [...cs.enemies]) {
    u.block = 0
    c.ev.push({ t: "sync", id: u.id })
    tickStatuses(c, u)
  }
  if (cs.phase !== "player") return done(c)
  for (const u of [...cs.enemies]) {
    if (u.hp <= 0 || !cs.enemies.includes(u)) continue
    if (u.stun > 0) {
      u.stun -= 1
      c.ev.push({ t: "text", at: u.pos, text: TXT.stunned })
      clog(c, "good", (l) => (l === "fr" ? `${unitName(cs, u, l)} est étourdi et passe son tour.` : `${unitName(cs, u, l)} is stunned and skips its turn.`))
      continue
    }
    if (u.ghost && u.intents.some((it) => it.k !== "idle" && it.k !== "wind")) unshroud(c, u)
    for (const it of u.intents) {
      if (u.hp <= 0 || cs.hero.hp <= 0) break
      executeIntent(c, u, it)
    }
    if (u.hijack && u.intents.some((it) => it.k !== "idle")) u.hijack -= 1
    if (cs.hero.hp <= 0) {
      cs.phase = "lost"
      return done(c)
    }
  }
  if (foes(cs).length === 0) {
    cs.phase = "won"
    return done(c)
  }
  for (const u of cs.enemies) {
    if (hasTrait(cs, u, "regen")) heal(c, u, 2 + c.run.act)
    if (u.summonCd && u.summonCd > 0) u.summonCd -= 1
    const sp = speciesOf(cs, u)!
    if (sp.tier === "boss" && !u.phase2 && u.hp <= u.maxHp / 2 && (u.leader || (!u.swarm && !u.twin))) {
      u.phase2 = true
      c.ev.push({ t: "text", at: u.pos, text: TXT.phase2 })
      clog(c, "bad", (l) => (l === "fr" ? `${unitName(cs, u, l)} entre en phase 2 : ses attaques gagnent +2.` : `${unitName(cs, u, l)} enters phase 2: its attacks gain +2.`))
      u.summonCd = 0
      bossReinforce(c, u)
    }
    if (sp.tier === "boss") {
      if ((u.stunGuard ?? 0) > 0) u.stunGuard! -= 1
      if (foes(cs).length === 1 && (u.fury ?? 0) < 2) {
        u.fury = (u.fury ?? 0) + 1
        clog(c, "bad", (l) => (l === "fr" ? `${unitName(cs, u, l)} est seul et enrage : attaques +${u.fury}.` : `${unitName(cs, u, l)} is alone and rages: attacks +${u.fury}.`))
      }
    }
  }
  for (const u of [...cs.enemies]) planAndMove(c, u)
  for (const u of cs.enemies) {
    if (speciesOf(cs, u)?.tier !== "boss" || u.swarm) continue
    const n = BALANCE.bossCarapace[c.run.act] ?? 0
    if (n > 0) gainBlock(c, u, n)
  }
  if (cs.phase === "player") spreadBurn(c)
  if (cs.phase === "player") fillGauge(c, 1)
  c.enemyTurn = false
  startPlayerTurn(c)
  return done(c)
}

function planAndMove(c: Ctx, u: Unit): void {
  if (u.mine) return
  if (u.snare && u.snare > 0) {
    u.snare -= 1
    u.planTurn = c.cs.turn
    reaim(c, u)
    c.ev.push({ t: "text", at: u.pos, text: { fr: "Englué", en: "Snared" } })
    return
  }
  const plan = planEnemy(c.cs, u, c.rng)
  if (plan.path.length > 1) {
    const end = plan.path[plan.path.length - 1]
    const hide = hasTrait(c.cs, u, "shrouded") && !hasPerk(c.cs, "psionics") && dist(end, c.cs.hero.pos) > 1
    if (hide) u.ghost = u.ghost ?? plan.path[0]
    else if (u.ghost) unshroud(c, u)
    walkPath(c, u, plan.path, hide)
    if (hasTrait(c.cs, u, "minelayer") && c.cs.enemies.filter((m) => m.mine).length < 4 && cellAt(c.cs, plan.path[0])?.t !== "rift" && canStand(c.cs, plan.path[0]) && !unitAt(c.cs, plan.path[0])) {
      const m = spawnMine(c.cs, plan.path[0], c.run)
      c.ev.push({ t: "spawn", id: m.id })
    }
    if (hasTrait(c.cs, u, "pyrophore")) {
      const left = cellAt(c.cs, plan.path[0])
      if (left?.t === "floor" && !unitAt(c.cs, plan.path[0])) {
        left.t = "plasma"
        c.ev.push({ t: "terrain", at: plan.path[0], terrain: "plasma" })
      }
    }
    if (u.bleed && u.hp > 0) damage(c, u, u.bleed, { kind: "burn", label: { fr: "Saignement", en: "Bleed" } })
    crossPlasma(c, u, plan.path.slice(1))
    enteredCoolant(c, u)
    crossTraps(c, u, plan.path.slice(1))
  }
  u.intents = plan.intents
  u.facing = plan.facing
  if (!u.ghost) c.ev.push({ t: "face", id: u.id, dir: u.facing })
}

function reaim(c: Ctx, u: Unit): void {
  const before = u.facing
  retarget(c.cs, u)
  if (u.facing !== before && !u.ghost) c.ev.push({ t: "face", id: u.id, dir: u.facing })
}

function startPlayerTurn(c: Ctx): void {
  const cs = c.cs
  cs.turn += 1
  c.run.stats.turns += 1
  clog(c, "info", (l) => (l === "fr" ? `— Tour ${cs.turn} —` : `— Turn ${cs.turn} —`))
  cs.cardsThisTurn = 0
  cs.killsThisTurn = 0
  cs.dealtThisTurn = 0
  cs.turnPos = { ...cs.hero.pos }
  cs.bossBurst = 0
  for (const u of cs.enemies) if (u.hist) u.hist.push(u.hp)
  updateTyrant(c)
  cs.chainSet = []
  cs.chainTier = 0
  cs.turnAspects = {}
  cs.harmony = false
  cs.devotion = false
  cs.synTurn = {}
  cs.lastPlayed = undefined
  cs.lastCost = undefined
  cs.bloodGuard = 0
  cs.rerolled = false
  cs.ambushReady = (cs.cloak ?? 0) > 0
  cs.cloak = 0
  if (cs.turn > 1 && hasPerk(cs, "ionics")) addCharge(c, 1)
  cs.energy = ENERGY_BASE + c.mods.maxEnergy + (cs.storedEnergy ?? 0) + (cs.keepEnergy ? Math.min(BALANCE.conserveMax, cs.energy) : 0)
  cs.keepEnergy = false
  cs.storedEnergy = 0
  cs.freeMoves = 1 + c.mods.freeMoves + c.mods.hasteMoves + (cs.storedMoves ?? 0)
  cs.storedMoves = 0
  const blockLeft = cs.hero.block
  if (cs.keepBlock) cs.keepBlock = false
  else if (hasPerk(cs, "refraction")) cs.hero.block = Math.floor(cs.hero.block / 2)
  else cs.hero.block = 0
  c.ev.push({ t: "sync", id: cs.hero.id })
  c.ev.push({ t: "phase", side: "player" })
  const handSize = Math.max(2, HAND_BASE + c.mods.handSize + (cellAt(cs, cs.hero.pos)?.t === "sanctum" ? (hasPerk(cs, "terraforming") ? 2 : 1) : 0) + (cs.bonusDraw ?? 0))
  cs.bonusDraw = 0
  drawCards(c, Math.max(0, handSize - cs.hand.length))
  const rage = rageBonus(cs.turn, cs.depth, cs.enemies.some((e) => cs.species[e.species!]?.tier === "boss"))
  if (rage > 0 && cs.enemies.length) {
    c.ev.push({ t: "text", at: cs.hero.pos, text: { fr: `Rage du vide : ennemis +${rage}`, en: `Void rage: enemies +${rage}` } })
    clog(c, "bad", (l) => (l === "fr" ? `Rage du vide : toutes les attaques ennemies +${rage}.` : `Void rage: all enemy attacks +${rage}.`))
  }
  triggerPassives(c, "turnStart", { qty: { blockLeft } })
  takeSnapshot(c)
}

function takeSnapshot(c: Ctx): void {
  c.cs.snapshot = null
  c.cs.rng = c.rng.state
  c.cs.snapshot = JSON.stringify({
    cs: c.cs,
    consumables: c.run.consumables,
    corruption: c.run.corruption,
    mutations: c.run.mutations,
    maxHp: c.run.maxHp,
    stats: c.run.stats,
  })
}

export function resetTurn(run: RunState): boolean {
  const cs = run.combat
  if (!cs || !cs.resetAvailable || !cs.snapshot || (cs.phase !== "player" && cs.phase !== "lost")) return false
  const snap = JSON.parse(cs.snapshot)
  const restored: CombatState = snap.cs
  restored.resetAvailable = false
  restored.bossIntro = cs.bossIntro
  restored.snapshot = cs.snapshot
  run.combat = restored
  run.consumables = snap.consumables
  run.corruption = snap.corruption
  run.mutations = snap.mutations
  run.maxHp = snap.maxHp
  run.stats = snap.stats
  run.stats.jokers = (run.stats.jokers ?? 0) + 1
  return true
}

function bossReinforce(c: Ctx, boss: Unit): void {
  const cs = c.cs
  const best = c.run.bestiary[c.run.act - 1]
  if (!best?.species.length) return
  const elite = c.rng.chance(0.5)
  const picks = elite ? [eliteOf(c.rng, c.rng.pick(best.species), c.run.act, c.run.unlocked)] : c.rng.shuffle([...best.species]).slice(0, 2)
  const free = c.rng.shuffle(neighbors(boss.pos).filter((h) => canStand(cs, h)))
  for (const sp of picks) {
    const h = free.shift()
    if (!h || cs.enemies.length >= MAX_ENEMIES) break
    cs.species[sp.id] = cs.species[sp.id] ?? sp
    const m = spawnUnit(cs, cs.species[sp.id], h, c.run)
    if (boss.illusion) m.illusion = true
    c.ev.push({ t: "spawn", id: m.id })
    clog(c, "bad", (l) => (l === "fr" ? `${unitName(cs, boss, l)} appelle ${unitName(cs, m, l)}.` : `${unitName(cs, boss, l)} calls ${unitName(cs, m, l)}.`))
  }
}

export function buildEncounter(run: RunState, kind: CombatState["kind"], rng: Rng): Species[] {
  const d = run.depth ?? 0
  const extra = threatTraits(run.passives) + (d >= 4 ? 1 : 0)
  const base = buildEncounterBase(run, kind, rng)
  if (d >= BALANCE.reinforceDepth && kind !== "boss" && (run.act > 1 || run.step > 1) && rng.chance(BALANCE.callerChance + BALANCE.callerChancePerDepth * (d - BALANCE.reinforceDepth))) {
    const slot = base.map((s) => s.tier).lastIndexOf("normal")
    if (slot >= 0 && base.length > 1) base[slot] = callerSpecies(rng, run.act, run.unlocked)
  }
  return base.map((s0) => {
    let s = s0.tier === "elite" ? withExtraTraits(rng, s0, extra, run.unlocked) : s0
    if (d >= 3 || d >= 8) s = { ...s, hp: d >= 3 ? Math.round(s.hp * 1.1) : s.hp, dmg: s.dmg + (d >= 8 ? 1 : 0) }
    return s
  })
}

function voidHeart(best: { boss: Species; species: Species[] }, rng: Rng): Species {
  const extraB = best.species.map((s) => s.behaviors[0]).filter((b) => !best.boss.behaviors.includes(b))
  return {
    ...best.boss,
    id: best.boss.id + "heart",
    name: { fr: "Le Cœur du Vide", en: "The Heart of the Void" },
    behaviors: [...best.boss.behaviors, rng.pick(extraB.length ? extraB : best.boss.behaviors)],
    hp: Math.round(best.boss.hp * 1.25),
    dmg: best.boss.dmg + 1,
    traits: [...new Set([...best.boss.traits, "regen" as const])],
  }
}

function voidSovereign(run: RunState, rng: Rng): Species {
  const past = run.bestiary.slice(0, 3).map((b) => b.boss)
  const behaviors = [...new Set(past.map((b) => b.behaviors[0]))].slice(0, 3)
  const top = run.bestiary[2].boss
  return {
    ...top,
    id: "sovereign",
    name: { fr: "Le Souverain du Vide", en: "The Void Sovereign" },
    behaviors,
    hp: Math.round(BALANCE.bossHp[4] * 1.3),
    dmg: top.dmg + 3,
    traits: ["regen"],
    mech: rng.pick(past.map((b) => b.mech).filter((m): m is NonNullable<typeof m> => !!m && m !== "swarm" && m !== "twins")) ?? "back",
  }
}

function pastGuardian(run: RunState, rng: Rng): Species {
  const b = rng.pick(run.bestiary.slice(0, 3)).boss
  return { ...b, id: b.id + "x", hp: Math.round(BALANCE.bossHp[4] * 0.8), dmg: b.dmg + 2 }
}

function buildEncounterBase(run: RunState, kind: CombatState["kind"], rng: Rng): Species[] {
  const best = run.bestiary[run.act - 1] ?? run.bestiary[run.bestiary.length - 1]
  if (kind === "boss" && run.act >= 4) {
    const out = [run.step >= actSteps(run.act) ? voidSovereign(run, rng) : pastGuardian(run, rng)]
    const normals = rng.shuffle([...best.species])
    out.push(eliteOf(rng, normals[0], run.act, run.unlocked), normals[1 % normals.length])
    return out
  }
  if (kind === "boss") {
    const out = [run.act >= 3 && (run.depth ?? 0) >= 5 ? voidHeart(best, rng) : best.boss]
    const normals = rng.shuffle([...best.species])
    out.push(normals[0], normals[1 % normals.length])
    out.push(eliteOf(rng, rng.pick(best.species), run.act, run.unlocked))
    return out
  }
  const out: Species[] = []
  let budget = (BALANCE.encounterBudget[run.act] ?? BALANCE.encounterBudget[3]) + Math.min(run.step, 5) * BALANCE.encounterBudgetPerStep
  if (kind === "elite") {
    const base = rng.pick(best.species)
    out.push(eliteOf(rng, base, run.act, run.unlocked))
    budget = BALANCE.eliteCompanions[run.act] ?? BALANCE.eliteCompanions[3]
  }
  const early = run.act === 1 && run.step <= 1
  const pool = early ? best.species.slice(0, 3) : best.species
  let guard = 0
  while (budget > 0.4 && out.length < BALANCE.maxEncounter && guard++ < 20) {
    const fresh = pool.filter((p) => !out.some((o) => o.id === p.id))
    const s = rng.pick(fresh.length && rng.chance(0.85) ? fresh : pool)
    out.push(s)
    budget -= threatOf(s)
  }
  if (out.length < 2 && kind === "normal") out.push(best.minion)
  return out
}

export function createCombat(run: RunState, kind: CombatState["kind"], seed: number): CombatState {
  const rng = new Rng(seed)
  const arena = generateArena(rng.fork("arena"), run.act, kind === "boss", run.unlocked)
  const roster = buildEncounter(run, kind, rng.fork("roster"))
  const best = run.bestiary[run.act - 1]
  const species: Record<string, Species> = {}
  for (const s of [...roster, best.minion]) species[s.id] = s
  const hero: Unit = {
    id: "hero",
    side: "hero",
    pos: arena.heroSpawn,
    hp: run.hp,
    maxHp: run.maxHp,
    block: 0,
    burn: 0,
    fracture: 0,
    stun: 0,
    facing: 2,
    intents: [],
  }
  const deck = rng.fork("deck").shuffle(run.deck.map((c) => ({ ...c })))
  const cs: CombatState = {
    perks: [...run.aspects],
    depth: run.depth ?? 0,
    act: run.act,
    kind,
    cells: arena.cells,
    hero,
    enemies: [],
    allies: [],
    species,
    draw: deck,
    hand: [],
    discard: [],
    exhausted: [],
    energy: 0,
    freeMoves: 0,
    turn: 0,
    cardsThisTurn: 0,
    rng: rng.fork("combat").state,
    resetAvailable: true,
    snapshot: null,
    phase: "player",
    passiveCounters: {},
    uid: 0,
    damageTaken: 0,
  }
  const spawns = [...arena.enemySpawns]
  const pickSpawn = (boss: boolean): Hex | undefined => {
    if (boss) {
      spawns.sort((a, b) => Math.abs(a.r - 1) - Math.abs(b.r - 1) + (dist(a, hero.pos) < dist(b, hero.pos) ? 0.1 : -0.1))
    }
    return spawns.shift()
  }
  for (const sp of roster) {
    const pos = pickSpawn(sp.tier === "boss")
    if (!pos) break
    spawnUnit(cs, sp, pos, run)
    if (sp.traits.includes("mirage")) {
      const p2 = spawns.shift()
      if (p2) {
        const ill = spawnUnit(cs, sp, p2, run)
        ill.illusion = true
        ill.hp = 1
        ill.maxHp = cs.enemies[cs.enemies.length - 2].maxHp
        ill.hp = ill.maxHp
        if (rng.chance(0.5)) {
          const a = cs.enemies[cs.enemies.length - 2]
          ;[a.pos, ill.pos] = [ill.pos, a.pos]
        }
      }
    }
  }
  const c = ctxOf(cs, run)
  const mods = c.mods
  if (hasPerk(cs, "ionics")) cs.charge = 1
  if (hasPerk(cs, "predation")) cs.absorb = (cs.absorb ?? 0) + 2
  if (mods.corruptionPerCombat) addCorruption(run, mods.corruptionPerCombat)
  setupBossMech(c, rng)
  for (const u of [...cs.enemies]) planAndMove(c, u)
  c.ev = trackEvents(cs, [])
  if (mods.startBlock) gainBlock(c, hero, mods.startBlock)
  if (mods.combatStartSelfDmg) damage(c, hero, mods.combatStartSelfDmg, { kind: "self" })
  triggerPassives(c, "combatStart")
  const startBlock = hero.block
  hero.block = 0
  startPlayerTurn(c)
  hero.block += startBlock
  takeSnapshot(c)
  done(c)
  return cs
}

export function curseTarget(cs: CombatState, it: Extract<Intent, { k: "curse" }>): Unit {
  if (it.target && it.target !== "hero") {
    const a = cs.allies?.find((x) => x.id === it.target && x.hp > 0) ?? cs.enemies.find((x) => x.id === it.target && x.hp > 0)
    if (a) return a
  }
  return cs.hero
}

function spawnAlly(c: Ctx, auto: AutoKind, n: number, pos: Hex): void {
  const cs = c.cs
  cs.allies ??= []
  while (cs.allies.length >= MAX_ALLIES) {
    const old = cs.allies[0]
    kill(c, old, { kind: "self" })
  }
  cs.uid += 1
  const hp = AUTO[auto].hp(n + c.mods.automatonPower) + (hasPerk(cs, "robotics") ? 3 : 0)
  const a: Unit = { id: `a${cs.uid}`, side: "ally", auto, power: n, pos, hp, maxHp: hp, block: 0, burn: 0, fracture: 0, stun: 0, facing: 2, intents: [] }
  cs.allies.push(a)
  c.ev.push({ t: "spawn", id: a.id })
}

function nearestEnemy(cs: CombatState, from: Hex, filter: (e: Unit) => boolean = () => true): Unit | undefined {
  return cs.enemies
    .filter((e) => e.hp > 0 && filter(e))
    .sort((a, b) => dist(a.pos, from) - dist(b.pos, from) || a.hp - b.hp)[0]
}

function tuneAllies(c: Ctx): void {
  const cs = c.cs
  for (const a of cs.allies ?? []) {
    if (a.hp <= 0 || !a.auto || a.auto === "condenser" || a.auto === "prism" || dist(a.pos, cs.hero.pos) !== 1 || (a.lvl ?? 1) >= MAX_AUTO_LEVEL) continue
    a.lvl = (a.lvl ?? 1) + 1
    const extra = Math.max(1, Math.round(a.maxHp * 0.25))
    a.maxHp += extra
    a.hp = Math.min(a.maxHp, a.hp + extra)
    c.ev.push({ t: "text", at: a.pos, text: { fr: `Niveau ${a.lvl} ! +${extra} PV max`, en: `Level ${a.lvl}! +${extra} max HP` } })
    const lv = a.lvl
    clog(c, "good", (l) => (l === "fr" ? `Accordage : ${unitName(cs, a, l)} passe niveau ${lv} (+1 puissance, +${extra} PV max, ${AUTO[a.auto!].up.fr}).` : `Tuning: ${unitName(cs, a, l)} reaches level ${lv} (+1 power, +${extra} max HP, ${AUTO[a.auto!].up.en}).`))
  }
}

function pathToEnemy(cs: CombatState, self: Unit): Hex[] {
  const from = self.pos
  const near = (h: Hex) => cs.enemies.some((e) => e.hp > 0 && dist(e.pos, h) === 1)
  if (near(from)) return [from]
  const prev = new Map<string, Hex | null>([[key(from), null]])
  const gate = new Map<string, Hex>()
  let frontier = [from]
  while (frontier.length) {
    const next: Hex[] = []
    for (const h of frontier) {
      for (const n of neighbors(h)) {
        if (!canStand(cs, n, false, self)) continue
        const exit = riftExit(cs, n, self)
        const to = exit ?? n
        const k = key(to)
        if (prev.has(k)) continue
        prev.set(k, h)
        if (exit) gate.set(k, n)
        if (near(to)) {
          const path: Hex[] = []
          for (let p: Hex | null | undefined = to; p; p = prev.get(key(p))) {
            path.unshift(p)
            const g = gate.get(key(p))
            if (g) path.unshift(g)
          }
          return path
        }
        next.push(to)
      }
    }
    frontier = next
  }
  return [from]
}

function alliesAct(c: Ctx, only?: Unit): void {
  const cs = c.cs
  for (const a of only ? [only] : [...(cs.allies ?? [])]) {
    if (a.hp <= 0 || !cs.allies!.includes(a) || cs.phase !== "player") continue
    const lv = (a.lvl ?? 1) - 1
    const p = (a.power ?? 0) + c.mods.automatonPower + lv
    switch (a.auto) {
      case "turret": {
        const e = nearestEnemy(cs, a.pos, (x) => dist(x.pos, a.pos) <= 4 + lv && lineOfSight(cs, a.pos, x.pos))
        if (!e) break
        c.ev.push({ t: "projectile", from: a.pos, to: e.pos, enemy: false })
        damage(c, e, p, { kind: "normal", from: a.pos, unit: a })
        break
      }
      case "grapple": {
        let best: { e: Unit; d: number } | null = null
        for (let d = 0; d < 6; d++) {
          let h = a.pos
          for (let i = 0; i < 5 + lv; i++) {
            h = neighbor(h, d)
            const cell = cellAt(cs, h)
            if (!cell || isBlockingTerrain(cell.t)) break
            const v = unitAt(cs, h)
            if (v) {
              if (cs.enemies.includes(v) && (!best || i < dist(best.e.pos, a.pos))) best = { e: v, d }
              break
            }
          }
        }
        if (!best) break
        c.ev.push({ t: "projectile", from: a.pos, to: best.e.pos, enemy: false })
        pushUnit(c, best.e, mod6(best.d + 3), p, { pull: true, stopAt: a.pos })
        break
      }
      case "repulsor": {
        const adj = cs.enemies.filter((e) => dist(e.pos, a.pos) === 1)
        if (!adj.length) break
        c.ev.push({ t: "blast", cells: neighbors(a.pos) })
        for (const e of adj) {
          const d = dirTo(a.pos, e.pos)
          damage(c, e, p, { kind: "normal", from: a.pos, unit: a })
          if (e.hp > 0) pushUnit(c, e, d, 1 + lv)
        }
        break
      }
      case "aegis": {
        if (dist(cs.hero.pos, a.pos) <= 2 + lv) gainBlock(c, cs.hero, p)
        break
      }
      case "mender":
        if (dist(cs.hero.pos, a.pos) <= 2 + lv) heal(c, cs.hero, p)
        break
      case "drone": {
        if (!cs.enemies.some((e) => e.hp > 0)) break
        const path = pathToEnemy(cs, a).slice(0, 3 + lv)
        if (path.length > 1) {
          walkPath(c, a, path)
        }
        const adj = nearestEnemy(cs, a.pos, (x) => dist(x.pos, a.pos) === 1)
        if (adj) {
          c.ev.push({ t: "attack", id: a.id, dir: dirTo(a.pos, adj.pos) })
          damage(c, adj, p, { kind: "normal", from: a.pos, unit: a })
        }
        break
      }
      case "decoy":
        break
      case "clone": {
        const adjs = cs.enemies.filter((x) => x.hp > 0 && dist(x.pos, a.pos) === 1).slice(0, lv > 0 ? 2 : 1)
        if (!adjs.length) break
        c.ev.push({ t: "attack", id: a.id, dir: dirTo(a.pos, adjs[0].pos) })
        grouped(c, () => {
          for (const adj of adjs) damage(c, adj, p, { kind: "normal", from: a.pos, unit: a })
        })
        break
      }
      case "salamander": {
        const target = nearestEnemy(cs, a.pos)
        if (!target) break
        const path = allyStep(c, a, target.pos, 2 + lv)
        for (const h of path.slice(0, -1)) {
          const cl = cellAt(cs, h)
          if (cl?.t === "floor" && !unitAt(cs, h)) {
            cl.t = "plasma"
            c.ev.push({ t: "terrain", at: h, terrain: "plasma" })
          }
        }
        for (const e of cs.enemies.filter((x) => x.hp > 0 && dist(x.pos, a.pos) === 1)) addStatus(c, e, "burn", p)
        break
      }
      case "golem": {
        const near = nearestEnemy(cs, a.pos)
        if (!near) break
        if (dist(near.pos, a.pos) > 1) allyStep(c, a, near.pos, 1)
        const adj = nearestEnemy(cs, a.pos, (x) => dist(x.pos, a.pos) === 1)
        if (!adj) break
        c.ev.push({ t: "attack", id: a.id, dir: dirTo(a.pos, adj.pos) })
        damage(c, adj, p, { kind: "normal", from: a.pos, unit: a })
        if (adj.hp > 0) pushUnit(c, adj, dirTo(a.pos, adj.pos), 1 + lv)
        break
      }
      case "bramble":
        for (const e of cs.enemies.filter((x) => x.hp > 0 && dist(x.pos, a.pos) <= (lv > 0 ? 2 : 1))) {
          damage(c, e, p, { kind: "normal", from: a.pos, unit: a })
          if (e.hp > 0) snareUnit(c, e)
        }
        break
      case "leak":
        for (const h of spiral(a.pos, lv > 0 ? 2 : 1).filter((x) => !eq(x, a.pos))) {
          const cl = cellAt(cs, h)
          if (cl?.t === "plasma") douse(c, h)
          else if (cl?.t === "floor") {
            cl.t = "coolant"
            c.ev.push({ t: "terrain", at: h, terrain: "coolant" })
          }
        }
        for (const e of cs.enemies.filter((x) => x.hp > 0 && dist(x.pos, a.pos) === 1)) damage(c, e, p, { kind: "normal", from: a.pos, unit: a })
        break
      case "coil": {
        const e = nearestEnemy(cs, a.pos, (x) => dist(x.pos, a.pos) <= 3)
        if (!e) break
        const links: { u: Unit; from: Hex }[] = [{ u: e, from: { ...a.pos } }]
        const reach = 1 + lv
        for (;;) {
          let best: { v: Unit; from: Unit; d: number } | null = null
          for (const v of cs.enemies) {
            if (v.hp <= 0 || links.some((l) => l.u === v)) continue
            for (const l of links) {
              const d = dist(v.pos, l.u.pos)
              if (d <= reach && (!best || d < best.d)) best = { v, from: l.u, d }
            }
          }
          if (!best) break
          links.push({ u: best.v, from: { ...best.from.pos } })
        }
        chainStrike(c, links, p, { kind: "normal", unit: a, indirect: true, el: "shock", label: { fr: "Chaîne d'éclairs", en: "Chain lightning" } })
        break
      }
      case "shade": {
        const weak = cs.enemies.filter((x) => x.hp > 0).sort((x, y) => x.hp - y.hp)[0]
        if (!weak) break
        if (dist(a.pos, weak.pos) > 1) {
          const spot = neighbors(weak.pos).filter((h) => canStand(cs, h) && cellAt(cs, h)?.t !== "rift").sort((x, y) => dist(x, a.pos) - dist(y, a.pos))[0]
          if (!spot) break
          c.ev.push({ t: "teleport", id: a.id, from: a.pos, to: spot })
          a.pos = spot
        }
        c.ev.push({ t: "attack", id: a.id, dir: dirTo(a.pos, weak.pos) })
        damage(c, weak, p, { kind: "normal", from: a.pos, unit: a })
        if (lv > 0 && weak.hp > 0) damage(c, weak, p, { kind: "normal", from: a.pos, unit: a })
        break
      }
      case "singularity": {
        const far = cs.enemies.filter((x) => x.hp > 0 && dist(x.pos, a.pos) >= 2 && dist(x.pos, a.pos) <= 3 + lv).sort((x, y) => dist(x.pos, a.pos) - dist(y.pos, a.pos))
        for (const e of far) pushUnit(c, e, dirTo(e.pos, a.pos), 1, { pull: true, stopAt: a.pos })
        for (const e of cs.enemies.filter((x) => x.hp > 0 && dist(x.pos, a.pos) === 1)) damage(c, e, p, { kind: "normal", unit: a, indirect: true })
        break
      }
      case "seismic": {
        const near = cs.enemies.filter((x) => x.hp > 0 && dist(x.pos, a.pos) <= 1 + lv)
        if (!near.length) break
        c.ev.push({ t: "blast", cells: spiral(a.pos, 1 + lv).filter((h) => cellAt(cs, h)), from: { ...a.pos } })
        grouped(c, () => {
          for (const e of near) damage(c, e, p, { kind: "normal", unit: a, indirect: true })
        })
        break
      }
      case "relay": {
        if (!only) break
        if (!cs.enemies.some((e) => e.hp > 0)) break
        const path = pathToEnemy(cs, a).slice(0, 2 + lv)
        if (path.length > 1 && !cs.enemies.some((e) => e.hp > 0 && dist(e.pos, a.pos) === 1)) {
          walkPath(c, a, path)
        }
        const near = cs.enemies.filter((x) => x.hp > 0 && dist(x.pos, a.pos) === 1)
        if (!near.length) break
        c.ev.push({ t: "blast", cells: neighbors(a.pos).filter((h) => cellAt(cs, h)) })
        grouped(c, () => {
          for (const e of near) damage(c, e, p, { kind: "normal", unit: a, indirect: true })
        }, near.length > 1)
        break
      }
      case "totem": {
        const near = cs.enemies.filter((x) => x.hp > 0 && dist(x.pos, a.pos) <= 2 + lv)
        if (!near.length) break
        c.ev.push({ t: "blast", cells: spiral(a.pos, 2 + lv).filter((h) => cellAt(cs, h)), from: { ...a.pos } })
        grouped(c, () => {
          for (const e of near) damage(c, e, p, { kind: "normal", unit: a, indirect: true })
        })
        break
      }
    }
  }
}

function allyStep(c: Ctx, a: Unit, to: Hex, steps: number): Hex[] {
  const cs = c.cs
  let pos = a.pos
  const path: Hex[] = [pos]
  for (let i = 0; i < steps && dist(pos, to) > 1; i++) {
    const next = neighbors(pos)
      .filter((h) => canStand(cs, h))
      .sort((x, y) => dist(x, to) - dist(y, to))[0]
    if (!next || dist(next, to) >= dist(pos, to)) break
    pos = next
    path.push(pos)
  }
  if (path.length > 1) {
    a.pos = pos
    c.ev.push({ t: "move", id: a.id, path })
  }
  return path
}

function synTarget(c: Ctx, subject?: Unit): Unit | undefined {
  const cs = c.cs
  if (subject && subject.hp > 0 && cs.enemies.includes(subject)) return subject
  const from = cs.hero.pos
  const alive = cs.enemies.filter((u) => u.hp > 0 && !u.illusion)
  if (!alive.length) return undefined
  return alive.reduce((best, u) => (dist(u.pos, from) < dist(best.pos, from) ? u : best))
}

function freeCellNear(cs: CombatState, h: Hex, t: Terrain = "floor"): Hex | undefined {
  return neighbors(h).find((x) => cellAt(cs, x)?.t === "floor" && !unitAt(cs, x) && !(barsWay(t) && splitsBoard(cs.cells, x)))
}

function synergyFire(c: Ctx, on: Aspect, subject?: Unit, at?: Hex, qty = 1): void {
  const cs = c.cs
  if (cs.phase === "lost" || cs.phase === "won" || (c.synDepth ?? 0) > 2) return
  const perks = cs.perks ?? []
  if (perks.length < 2 || !perks.includes(on)) return
  for (const s of pairSynergies(perks)) {
    s.clauses.forEach((cl, i) => {
      if (cl.on !== on) return
      const key = `${s.id}:${i}`
      const every = SYN_TRIGGER[on].every ?? 1
      let times = qty
      if (every > 1) {
        const acc = ((cs.synAcc ??= {})[key] ?? 0) + qty
        times = Math.floor(acc / every)
        cs.synAcc[key] = acc % every
      }
      for (let k = 0; k < times; k++) {
        const used = (cs.synTurn ??= {})[key] ?? 0
        if (used >= cl.cap || c.synActive?.has(key)) return
        const target = cl.targeted ? synTarget(c, subject) : undefined
        if (cl.targeted && !target) return
        cs.synTurn[key] = used + 1
        ;(cs.synFired ??= {})[key] = (cs.synFired[key] ?? 0) + 1
        c.synDepth = (c.synDepth ?? 0) + 1
        ;(c.synActive ??= new Set()).add(key)
        try {
          c.ev.push({ t: "synergy", a: s.a, b: s.b, name: s.name, desc: { fr: clauseText(cl, "fr"), en: clauseText(cl, "en") } })
          clog(c, "good", (l) => `${l === "fr" ? "Synergie" : "Synergy"} ${s.name[l]} : ${clauseText(cl, l)}`)
          synergyAct(c, cl, s.name, target)
        } finally {
          c.synDepth! -= 1
          c.synActive!.delete(key)
        }
      }
    })
  }
}

function synergyAct(c: Ctx, cl: SynClause, name: Loc, u?: Unit): void {
  const cs = c.cs
  const hero = cs.hero
  const n = cl.n
  const foes = () => cs.enemies.filter((e) => e.hp > 0)
  const hit = (v: Unit, k: number) => damage(c, v, k, { kind: "normal", unit: hero, indirect: true, label: name })
  const touching = () => foes().filter((e) => dist(e.pos, hero.pos) === 1)
  switch (cl.act) {
    case "pull":
      if (u && dist(u.pos, hero.pos) > 1) pushUnit(c, u, dirTo(u.pos, hero.pos), 1, { pull: true, byHero: true })
      break
    case "repel":
      if (u) pushUnit(c, u, dirTo(hero.pos, u.pos), 2, { byHero: true })
      break
    case "collapse":
      for (const e of foes().sort((x, y) => dist(x.pos, hero.pos) - dist(y.pos, hero.pos))) if (e.hp > 0 && dist(e.pos, hero.pos) > 1) pushUnit(c, e, dirTo(e.pos, hero.pos), 1, { pull: true, byHero: true })
      break
    case "burn":
      if (u) afflict(c, u, "burn", n)
      break
    case "pool":
      if (u) setTerrainUnder(c, u.pos, "plasma")
      break
    case "wildfire":
      for (const e of foes()) afflict(c, e, "burn", n)
      break
    case "crystal": {
      const h = u && freeCellNear(cs, u.pos, "crystal")
      const cell = h && cellAt(cs, h)
      if (h && cell) {
        cell.t = "crystal"
        cell.hp = BALANCE.crystalHp
        cell.ck = "dmg"
        c.ev.push({ t: "terrain", at: { ...h }, terrain: "crystal" })
        triggerPassives(c, "terrainMade")
      }
      break
    }
    case "prism": {
      const near = foes().filter((e) => neighbors(e.pos).some((h) => cellAt(cs, h)?.t === "crystal"))
      grouped(c, () => near.forEach((e) => hit(e, n)), near.length > 1)
      break
    }
    case "fracture":
      if (u) afflict(c, u, "fracture", n)
      break
    case "split":
      if (u) {
        const group = [u, ...foes().filter((e) => e !== u && dist(e.pos, u.pos) === 1)]
        grouped(c, () => group.forEach((e) => hit(e, n)), group.length > 1)
      }
      break
    case "rewind":
      for (let i = 0; i < n && cs.discard.length && cs.hand.length < 10; i++) {
        const card = cs.discard.splice(c.rng.int(0, cs.discard.length - 1), 1)[0]
        cs.hand.push(card)
      }
      break
    case "haste":
      cs.freeMoves += n
      break
    case "stun":
      if (u) addStatus(c, u, "stun", 1)
      break
    case "lockon":
      if (u) afflict(c, u, "lockon", n)
      break
    case "hijack":
      if (u && speciesOf(cs, u)?.tier !== "boss") {
        u.hijack = Math.max(u.hijack ?? 0, 1)
        c.ev.push({ t: "text", at: u.pos, text: TXT.hijacked })
        reaim(c, u)
      }
      break
    case "absorb":
      cs.absorb = (cs.absorb ?? 0) + n
      break
    case "devour":
      heal(c, hero, n)
      break
    case "turret": {
      const h = freeCellNear(cs, hero.pos)
      if (h && canStand(cs, h)) spawnAlly(c, "turret", 3, { ...h })
      break
    }
    case "overclock":
      if ((cs.allies ?? []).some((a) => a.hp > 0)) alliesAct(c)
      break
    case "repair":
      for (const a of cs.allies ?? []) if (a.hp > 0) heal(c, a, n)
      break
    case "coolant":
      if (u) setTerrainUnder(c, u.pos, "coolant")
      break
    case "wave":
      for (const e of touching()) if (e.hp > 0) pushUnit(c, e, dirTo(hero.pos, e.pos), 1, { byHero: true })
      break
    case "spore": {
      const h = u && freeCellNear(cs, u.pos)
      const cell = h && cellAt(cs, h)
      if (h && cell) plantSpore(c, cell)
      break
    }
    case "bloom":
      growSpores(c, n)
      break
    case "bleed":
      if (u) afflict(c, u, "bleed", n)
      break
    case "rupture":
      if (u && (u.bleed ?? 0) > 0) damage(c, u, u.bleed!, { kind: "burn", label: name })
      else if (u) afflict(c, u, "bleed", n)
      break
    case "charge":
      addCharge(c, n)
      break
    case "zap":
      if (u) chainStrike(c, surgeChain(cs, [u]), n, { kind: "normal", unit: hero, indirect: true, label: name })
      break
    case "corrode":
      if (u) afflict(c, u, "corrode", n)
      break
    case "plating":
      gainBlock(c, hero, n)
      break
    case "cloak":
      cs.cloak = 1
      c.ev.push({ t: "text", at: hero.pos, text: { fr: "Camouflé", en: "Cloaked" } })
      break
    case "shadow":
      if (u) hit(u, (cs.cloak ?? 0) > 0 ? n * 2 : n)
      break
    case "gauge":
      fillGaugeOnce(c)
      break
    case "timeout":
      if (cs.phase === "player") fillGauge(c, Math.max(1, retargetEvery(cs) - (cs.moveCount ?? 0)))
      break
    case "bomb":
    case "planet":
      if (u) placeTerrain(c, freeCellNear(cs, u.pos, cl.act === "bomb" ? "bomb" : "rock") ?? null, cl.act === "bomb" ? "bomb" : "rock")
      break
    case "sanctum":
    case "star":
      placeTerrain(c, freeCellNear(cs, hero.pos, cl.act) ?? null, cl.act)
      break
    case "measure":
      if (u) {
        if (measure(c)) hit(u, n)
        else gainBlock(c, hero, n)
      }
      break
    case "observe":
      cs.observed = true
      break
    case "snipe": {
      const far = foes().sort((x, y) => dist(y.pos, hero.pos) - dist(x.pos, hero.pos))[0]
      if (far) hit(far, n)
      break
    }
    case "volley": {
      const far = foes().filter((e) => dist(e.pos, hero.pos) > 3)
      grouped(c, () => far.forEach((e) => hit(e, n)), far.length > 1)
      break
    }
    case "flash":
      if (u) hit(u, n)
      break
    case "lightprism":
      if (u) {
        const at = freeCellNear(cs, u.pos)
        if (at) spawnAlly(c, "prism", 1, at)
      }
      break
    case "quake": {
      const near = touching()
      grouped(c, () => near.forEach((e) => hit(e, n)), near.length > 1)
      break
    }
    case "frost":
      if (u) afflict(c, u, "chill", n)
      break
    case "chillAura":
      for (const e of touching()) afflict(c, e, "chill", 1)
      break
  }
}

const SYN_HOOK: Partial<Record<Trigger, Aspect>> = { displaced: "gravitics", burnTick: "plasma", crystalBreak: "refraction", disintegrate: "fission", temporalPlayed: "chrono", stunned: "psionics", kill: "predation", summoned: "robotics", bump: "hydraulics", healed: "biotech", damaged: "hemotech", pulse: "frequency", terrainMade: "terraforming" }

function synergyHook(c: Ctx, trig: Trigger, info: { aspect?: string; source?: Unit; subject?: Unit; at?: Hex }): void {
  if (trig === "aspectPlayed") {
    if (info.aspect === "stealth") synergyFire(c, info.aspect)
    return
  }
  const on = SYN_HOOK[trig]
  if (!on) return
  if (trig === "terrainMade") {
    const last = [...c.ev].reverse().find((e): e is Extract<GameEvent, { t: "terrain" }> => e.t === "terrain")
    if (!last || last.terrain === "floor") return
    return synergyFire(c, on, undefined, last.at)
  }
  if (trig === "kill" && info.subject?.side !== "enemy") return
  synergyFire(c, on, info.subject ?? info.source, info.at)
}
