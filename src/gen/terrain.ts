import { type Hex, key, neighbors, offsetToAxial, dist, fromKey } from "../engine/hex"
import { Rng } from "../engine/rng"
import type { Cell, Terrain } from "../game/types"
import { terrainUnlocked } from "../game/unlocks"

export const COLS = 7
export const ROWS = 9

export const WALKABLE: ReadonlySet<Terrain> = new Set(["floor", "plasma", "rift", "sanctum", "coolant", "spore", "trap", "bomb"])

export const SOLID: ReadonlySet<Terrain> = new Set(["rock", "star", "pulsar", "prism"])

/**
 * Terrains that bar the way for good. A wormhole counts: it can be plugged from its other end.
 * A crystal does not: enemies break it.
 */
export const barsWay = (t: Terrain): boolean => t === "rift" || (t !== "crystal" && !WALKABLE.has(t))

/**
 * Whether blocking `h` would cut the board in two, leaving cells that cannot reach each other on foot.
 * Ships are ignored since they move. `gone` holds cells to consider already blocked.
 */
export function splitsBoard(cells: Record<string, Cell>, h: Hex, gone?: ReadonlySet<string>): boolean {
  const open = (k: string) => !!cells[k] && !gone?.has(k) && !barsWay(cells[k].t)
  const self = key(h)
  if (!open(self)) return false
  const sides = neighbors(h).filter((n) => open(key(n)))
  if (sides.length < 2) return false
  const seen = new Set([self, key(sides[0])])
  const queue = [sides[0]]
  while (queue.length) {
    for (const n of neighbors(queue.pop()!)) {
      const k = key(n)
      if (seen.has(k) || !open(k)) continue
      seen.add(k)
      queue.push(n)
    }
  }
  return sides.some((n) => !seen.has(key(n)))
}

export interface Arena {
  cells: Record<string, Cell>
  heroSpawn: Hex
  enemySpawns: Hex[]
}

export function generateArena(rng: Rng, act: number, boss = false, unlocked?: string[]): Arena {
  const allow = (t: Terrain) => !unlocked || terrainUnlocked(unlocked, t)
  const cells: Record<string, Cell> = {}
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const h = offsetToAxial(col, row)
      const border = row === 0 || row === ROWS - 1 || col === 0 || col === COLS - 1
      if (border && row < ROWS - 2 && rng.chance(boss ? 0.1 : 0.22)) continue
      cells[key(h)] = { q: h.q, r: h.r, t: "floor", deco: rng.int(0, 1000) }
    }
  }
  const heroSpawn = offsetToAxial(rng.int(2, 4), ROWS - 2 + rng.int(0, 1))
  cells[key(heroSpawn)] = { q: heroSpawn.q, r: heroSpawn.r, t: "floor", deco: 0 }
  const protectedKeys = new Set([key(heroSpawn), ...neighbors(heroSpawn).map(key)])
  const free = () => Object.values(cells).filter((c) => c.t === "floor" && !protectedKeys.has(key(c)))

  const voidClusters = boss ? rng.int(1, 2) : rng.int(1, 3)
  for (let i = 0; i < voidClusters; i++) {
    let c = rng.pick(free())
    if (!c) break
    const size = rng.int(1, 4)
    for (let j = 0; j < size && c; j++) {
      c.t = "void"
      const next = neighbors(c)
        .map((h) => cells[key(h)])
        .filter((x) => x && x.t === "floor" && !protectedKeys.has(key(x)))
      c = next.length ? rng.pick(next) : (undefined as unknown as Cell)
    }
  }

  const rocks = rng.int(2, boss ? 3 : 5)
  for (let i = 0; i < rocks; i++) {
    const c = rng.pick(free())
    if (c) c.t = "rock"
  }

  if (rng.chance(0.3) && allow("rift")) {
    const f = free()
    const a = rng.pick(f)
    const far = f.filter((c) => dist(c, a) >= 4)
    if (a && far.length) {
      const b = rng.pick(far)
      a.t = "rift"
      b.t = "rift"
      a.pair = key(b)
      b.pair = key(a)
    }
  }

  const plasmaPools = allow("plasma") ? rng.int(0, act) : 0
  for (let i = 0; i < plasmaPools; i++) {
    const c = rng.pick(free())
    if (c) c.t = "plasma"
  }

  const stars = rng.int(0, 2)
  for (let i = 0; i < stars; i++) {
    const c = rng.pick(free())
    if (c && allow("star")) c.t = "star"
  }
  if (act >= 2 && rng.chance(boss ? 0.35 : 0.3) && allow("pulsar")) {
    const c = rng.pick(free())
    if (c) c.t = "pulsar"
  }

  if (rng.chance(0.3) && allow("sanctum")) {
    const c = rng.pick(free())
    if (c) c.t = "sanctum"
  }

  const reach = new Set<string>([key(heroSpawn)])
  const queue = [heroSpawn]
  while (queue.length) {
    const h = queue.shift()!
    for (const n of neighbors(h)) {
      const k = key(n)
      const c = cells[k]
      if (!c || reach.has(k) || !WALKABLE.has(c.t)) continue
      reach.add(k)
      queue.push(n)
    }
  }
  for (const c of Object.values(cells)) {
    if (WALKABLE.has(c.t) && !reach.has(key(c))) {
      if (c.t === "rift" && c.pair) {
        const other = cells[c.pair]
        if (other) {
          other.t = "floor"
          delete other.pair
        }
      }
      c.t = "void"
      delete c.pair
    }
  }

  const enemySpawns = [...reach]
    .map(fromKey)
    .filter((h) => {
      const c = cells[key(h)]
      const row = h.r
      return c.t === "floor" && row <= 4 && dist(h, heroSpawn) >= 4
    })
  rng.shuffle(enemySpawns)
  return { cells, heroSpawn, enemySpawns }
}
