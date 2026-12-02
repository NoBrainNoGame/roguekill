export interface Hex {
  q: number
  r: number
}

export const DIRS: readonly Hex[] = [
  { q: 1, r: 0 },
  { q: 1, r: -1 },
  { q: 0, r: -1 },
  { q: -1, r: 0 },
  { q: -1, r: 1 },
  { q: 0, r: 1 },
]

export const hex = (q: number, r: number): Hex => ({ q, r })
export const key = (h: Hex): string => `${h.q},${h.r}`
export const fromKey = (k: string): Hex => {
  const [q, r] = k.split(",").map(Number)
  return { q, r }
}
export const eq = (a: Hex, b: Hex): boolean => a.q === b.q && a.r === b.r
export const add = (a: Hex, b: Hex): Hex => ({ q: a.q + b.q, r: a.r + b.r })
export const sub = (a: Hex, b: Hex): Hex => ({ q: a.q - b.q, r: a.r - b.r })
export const scale = (a: Hex, k: number): Hex => ({ q: a.q * k, r: a.r * k })
export const neighbor = (h: Hex, d: number): Hex => add(h, DIRS[mod6(d)])
export const neighbors = (h: Hex): Hex[] => DIRS.map((d) => add(h, d))
export const mod6 = (d: number): number => ((d % 6) + 6) % 6
export const opposite = (d: number): number => mod6(d + 3)

export function dist(a: Hex, b: Hex): number {
  const dq = a.q - b.q
  const dr = a.r - b.r
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2
}

function toCart(h: Hex): [number, number] {
  return [Math.sqrt(3) * (h.q + h.r / 2), 1.5 * h.r]
}

export function dirTo(from: Hex, to: Hex): number {
  const [x, y] = toCart(sub(to, from))
  if (x === 0 && y === 0) return 0
  let best = 0
  let bestDot = -Infinity
  for (let d = 0; d < 6; d++) {
    const [dx, dy] = toCart(DIRS[d])
    const dot = (x * dx + y * dy) / Math.hypot(dx, dy)
    if (dot > bestDot + 1e-9) {
      bestDot = dot
      best = d
    }
  }
  return best
}

export function axisDir(from: Hex, to: Hex): number | null {
  const v = sub(to, from)
  if (v.q === 0 && v.r === 0) return null
  const n = dist(from, to)
  for (let d = 0; d < 6; d++) {
    if (DIRS[d].q * n === v.q && DIRS[d].r * n === v.r) return d
  }
  return null
}

export const DIAGS: readonly Hex[] = DIRS.map((d, i) => add(d, DIRS[(i + 1) % 6]))

export function rayCells(from: Hex, d12: number, n: number): Hex[] {
  const d = ((d12 % 12) + 12) % 12
  const out: Hex[] = []
  if (d % 2 === 0) {
    let h = from
    for (let i = 0; i < n; i++) out.push((h = neighbor(h, d / 2)))
    return out
  }
  const v = DIAGS[(d - 1) / 2]
  for (let i = 1; 2 * i <= n; i++) out.push({ q: from.q + v.q * i, r: from.r + v.r * i })
  return out
}

export function rayDir(from: Hex, to: Hex): number | null {
  const n = dist(from, to)
  if (n === 0) return null
  for (const d of [0, 2, 4, 6, 8, 10, 1, 3, 5, 7, 9, 11]) {
    const cells = rayCells(from, d, n)
    const last = cells[cells.length - 1]
    if (last && last.q === to.q && last.r === to.r) return d
  }
  return null
}

function cubeRound(fq: number, fr: number): Hex {
  const fs = -fq - fr
  let q = Math.round(fq)
  let r = Math.round(fr)
  const s = Math.round(fs)
  const dq = Math.abs(q - fq)
  const dr = Math.abs(r - fr)
  const ds = Math.abs(s - fs)
  if (dq > dr && dq > ds) q = -r - s
  else if (dr > ds) r = -q - s
  return { q, r }
}

export function line(a: Hex, b: Hex): Hex[] {
  const n = dist(a, b)
  const out: Hex[] = []
  for (let i = 0; i <= n; i++) {
    const t = n === 0 ? 0 : i / n
    out.push(cubeRound(a.q + (b.q - a.q) * t + 1e-6, a.r + (b.r - a.r) * t + 1e-6))
  }
  return out
}

export function ring(center: Hex, radius: number): Hex[] {
  if (radius === 0) return [center]
  const out: Hex[] = []
  let h = add(center, scale(DIRS[4], radius))
  for (let d = 0; d < 6; d++) {
    for (let i = 0; i < radius; i++) {
      out.push(h)
      h = neighbor(h, d)
    }
  }
  return out
}

export function spiral(center: Hex, radius: number): Hex[] {
  const out: Hex[] = []
  for (let r = 0; r <= radius; r++) out.push(...ring(center, r))
  return out
}

export const offsetToAxial = (col: number, row: number): Hex => ({
  q: col - (row - (row & 1)) / 2,
  r: row,
})

export const axialToOffset = (h: Hex): [number, number] => [h.q + (h.r - (h.r & 1)) / 2, h.r]
