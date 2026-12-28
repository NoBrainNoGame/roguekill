import { type Hex, dist, eq } from "../engine/hex"
import { intentArea, lineOfSight, speciesOf } from "./combat"
import type { CombatState, Unit } from "./types"

/** Below this, a summon is not worth a detour: enemies only break it when it bars their way. */
export const WORTH_BREAKING = 2

const alive = (cs: CombatState) => cs.enemies.filter((e) => e.hp > 0 && !e.mine)

/** Cells around itself a summon can act on, or null when it goes after its victims. */
function reachOf(a: Unit): number | null {
  const lv = (a.lvl ?? 1) - 1
  switch (a.auto) {
    case "turret":
      return 4 + lv
    case "grapple":
      return 5 + lv
    case "coil":
      return 3
    case "singularity":
      return 3 + lv
    case "totem":
      return 2 + lv
    case "seismic":
      return 1 + lv
    case "bramble":
      return lv > 0 ? 2 : 1
    case "repulsor":
    case "leak":
    case "clone":
      return 1
    default:
      return null
  }
}

/** How much a summon is going to hurt the enemies' side each time it acts, as seen by `u`. */
export function summonDanger(cs: CombatState, a: Unit, u: Unit): number {
  const p = (a.power ?? 0) + (a.lvl ?? 1) - 1
  const reach = reachOf(a)
  const hits = (e: Unit) => reach === null || (dist(e.pos, a.pos) <= reach && (a.auto !== "turret" || lineOfSight(cs, a.pos, e.pos)))
  const victims = alive(cs).filter(hits)
  const mine = victims.includes(u) ? 1.5 : 1
  const idle = victims.length ? 1 : 0.3
  const helpsHero = dist(a.pos, cs.hero.pos) <= 2 + (a.lvl ?? 1) - 1 ? 1 : 0.3
  switch (a.auto) {
    case "aegis":
    case "mender":
      return p * helpsHero
    case "grapple":
      return 2 * idle * mine
    case "repulsor":
    case "seismic":
    case "totem":
    case "coil":
    case "singularity":
    case "leak":
      return p * Math.max(idle, victims.length) * mine
    case "bramble":
      return (p + 2) * Math.max(idle, victims.length) * mine
    case "relay":
      return p * 2
    case "golem":
    case "drone":
    case "salamander":
    case "shade":
      return p
    case "condenser":
      return 0.5 + (a.store ?? 0)
    case "prism":
    case "decoy":
      return 0.5
    default:
      return p * idle * mine
  }
}

/** Damage other enemies have already lined up on a cell this turn. */
function plannedOn(cs: CombatState, h: Hex, u: Unit): number {
  let n = 0
  for (const v of alive(cs)) {
    if (v === u || v.stun > 0 || v.illusion || v.planTurn !== cs.turn) continue
    for (const it of v.intents) {
      const area = intentArea(cs, v, it)
      if (area.cells.some((c) => eq(c, h))) n += area.dmg
    }
  }
  return n
}

/** Interest for `u` in striking a summon: its danger, weighted by how much of it one strike removes. */
export function breakValue(cs: CombatState, a: Unit, u: Unit): number {
  const left = a.hp + a.block - plannedOn(cs, a.pos, u)
  if (left <= 0) return 0
  return summonDanger(cs, a, u) * Math.min(1, (speciesOf(cs, u)?.dmg ?? 1) / left)
}

/** The summon that bothers `u` the most among `list`; the nearest one when they are worth the same. */
export function worstSummon(cs: CombatState, list: Unit[], u: Unit): Unit | undefined {
  return list.map((a) => ({ a, v: breakValue(cs, a, u) })).sort((x, y) => y.v - x.v || dist(x.a.pos, u.pos) - dist(y.a.pos, u.pos))[0]?.a
}
