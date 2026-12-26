import { Rng } from "../engine/rng"

export const C = { T: 0, INK: 1, PAPER: 2, ACC: 3, DIM: 4, SHADOW: 5, MECH: 6, MDIM: 7, TER: 8, TDIM: 9 } as const
export type Col = (typeof C)[keyof typeof C]

export class Pix {
  data: Uint8Array
  constructor(
    public w: number,
    public h: number,
  ) {
    this.data = new Uint8Array(w * h)
  }
  set(x: number, y: number, c: Col): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return
    this.data[y * this.w + x] = c
  }
  get(x: number, y: number): Col {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0
    return this.data[y * this.w + x] as Col
  }
}


export function outline(src: Pix, color: Col = C.INK): Pix {
  const out = new Pix(src.w + 2, src.h + 2)
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) if (src.get(x, y)) out.set(x + 1, y + 1, src.get(x, y))
  const body = (x: number, y: number) => {
    const c = src.get(x - 1, y - 1)
    return x >= 1 && y >= 1 && x <= src.w && y <= src.h && !!c && c !== color
  }
  for (let y = 0; y < out.h; y++)
    for (let x = 0; x < out.w; x++) {
      if (out.get(x, y)) continue
      if (body(x - 1, y) || body(x + 1, y) || body(x, y - 1) || body(x, y + 1)) out.set(x, y, color)
    }
  return out
}

export type Prob = (x: number, y: number, s: number) => number

const ell = (t: number) => (Math.abs(t) >= 1 ? 0 : Math.sqrt(1 - t * t))
const lobe = (w: number) => (x: number) => (w <= 0 ? -1 : 1.25 - x / w)

const BODIES: Prob[] = [
  (x, y, s) => lobe(s * 0.47 * ell((y - s * 0.42) / (s * 0.5)) * (y > s * 0.6 ? 1 - (y - s * 0.6) / (s * 0.5) : 1))(x),
  (x, y, s) => {
    const head = y < s * 0.34 ? s * 0.5 * ell((y - s * 0.17) / (s * 0.18)) : 0
    const neck = y >= s * 0.2 && y < s * 0.62 ? s * 0.12 : 0
    const bulb = s * 0.27 * ell((y - s * 0.76) / (s * 0.22))
    return lobe(Math.max(head, neck, bulb))(x)
  },
  (x, y, s) => {
    if (y < s * 0.5) return lobe(s * 0.42 * ell((y - s * 0.32) / (s * 0.3)))(x)
    const cx = s * 0.3 - (y - s * 0.5) * 0.3
    return Math.abs(x - cx) < s * 0.1 * (1.1 - (y - s * 0.5) / s) ? 0.95 : 0.04
  },
  (x, y, s) => {
    const arc = Math.abs(Math.hypot(x, y - s * 0.95) - s * 0.6) < s * 0.11 && y < s * 0.8 ? 0.95 : 0.04
    return Math.max(arc, lobe(s * 0.14 * ell((y - s * 0.5) / (s * 0.48)))(x))
  },
  (x, y, s) => lobe(y < s * 0.04 || y > s * 0.96 ? 0 : s * 0.3 * (0.72 + 0.28 * Math.sin((y / s) * Math.PI * 3 - 0.6)))(x),
  (x, y, s) => {
    const orb = 1.25 - Math.hypot(x / (s * 0.36), (y - s * 0.45) / (s * 0.36))
    const fin = Math.abs(y - s * 0.45 - x * 0.35) < s * 0.07 && x < s * 0.5 ? 0.9 : 0.03
    return Math.max(orb, fin)
  },
  (x, y, s) => {
    const d = Math.hypot(x, y - s / 2)
    const a = Math.atan2(y - s / 2, x)
    return d < s * 0.26 ? 1 : Math.cos(a * 3 + d * 0.5) > 0.7 && d < s * 0.5 ? 0.95 : 0.03
  },
  (x, y, s) => {
    const cx = s * 0.1 + Math.sin((y / s) * Math.PI * 2) * s * 0.08
    const head = s * 0.3 * ell((y - s * 0.16) / (s * 0.16))
    return Math.max(lobe(head)(x), Math.abs(x - cx) < s * 0.13 * (1.1 - y / s) ? 0.95 : 0.04)
  },
  (x, y, s) => {
    const body = lobe(s * 0.24 * ell((y - s * 0.4) / (s * 0.38)))(x)
    const r = Math.hypot(x - s * 0.08, y - s * 0.5)
    const claw = Math.abs(r - s * 0.38) < s * 0.08 && y > s * 0.3 ? 0.92 : 0.03
    return Math.max(body, claw)
  },
]

function smoothKeepLargest(g: boolean[][]): boolean[][] {
  const h = g.length
  const w = g[0].length
  const cnt = (x: number, y: number) => {
    let n = 0
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && g[y + dy]?.[x + dx]) n++
    return n
  }
  const s = g.map((row, y) => row.map((v, x) => (v ? cnt(x, y) >= 2 : cnt(x, y) >= 5)))
  const seen = s.map((r) => r.map(() => false))
  let best: [number, number][] = []
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!s[y][x] || seen[y][x]) continue
      const comp: [number, number][] = []
      const st: [number, number][] = [[x, y]]
      seen[y][x] = true
      while (st.length) {
        const [cx, cy] = st.pop()!
        comp.push([cx, cy])
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const nx = cx + dx
          const ny = cy + dy
          if (nx >= 0 && ny >= 0 && nx < w && ny < h && s[ny][nx] && !seen[ny][nx]) {
            seen[ny][nx] = true
            st.push([nx, ny])
          }
        }
      }
      if (comp.length > best.length) best = comp
    }
  const out = s.map((r) => r.map(() => false))
  for (const [x, y] of best) out[y][x] = true
  return out
}

export function creaturePix(seed: number, size: number, body: number, fill: Col, eye: Col): Pix {
  const rng = new Rng(seed)
  const half = size / 2
  const prob = BODIES[body % BODIES.length]
  let g: boolean[][] = []
  let tries = 0
  do {
    g = []
    for (let y = 0; y < size; y++) {
      const row: boolean[] = new Array(size).fill(false)
      for (let x = 0; x < half; x++) {
        const v = 0.2 + rng.next() * 0.6 < prob(half - 1 - x + 0.5, y + 0.5, size)
        row[x] = v
        row[size - 1 - x] = v
      }
      g.push(row)
    }
    g = smoothKeepLargest(g)
    tries++
  } while (g.flat().filter(Boolean).length < size * size * (tries > 12 ? 0.22 : 0.36) && tries < 24)
  const p = new Pix(size, size)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (g[y][x]) p.set(x, y, fill)
  const seamA = Math.floor(size * (0.15 + rng.next() * 0.25))
  const seamB = Math.min(size - 2, seamA + Math.floor(size * (0.25 + rng.next() * 0.2)))
  for (let y = seamA; y <= seamB; y++) {
    const l = g[y].indexOf(true)
    if (l < 0 || half - l < 4) continue
    p.set(l + 1, y, C.SHADOW)
    p.set(size - 2 - l, y, C.SHADOW)
  }
  if (rng.chance(0.5))
    for (let y = Math.floor(size * 0.55); y < size - 1; y += 2) if (g[y][half - 1] && g[y - 1][half - 1]) {
      p.set(half - 1, y, C.SHADOW)
      p.set(half, y, C.SHADOW)
    }
  const eyeRows: number[] = []
  for (let y = Math.floor(size * 0.2); y < size * 0.55; y++) if (g[y].filter(Boolean).length >= 4) eyeRows.push(y)
  const ey = eyeRows.length ? rng.pick(eyeRows) : Math.floor(size * 0.35)
  const cyclops = rng.chance(0.25)
  if (cyclops) {
    p.set(half - 1, ey, eye)
    p.set(half, ey, eye)
    if (rng.chance(0.5)) {
      p.set(half - 1, ey + 1, eye)
      p.set(half, ey + 1, eye)
    }
  } else {
    const ex = rng.int(1, Math.max(1, Math.floor(half * 0.6)))
    p.set(half - 1 - ex, ey, eye)
    p.set(half + ex, ey, eye)
    if (rng.chance(0.3)) {
      p.set(half - 1 - ex, ey + 2, eye)
      p.set(half + ex, ey + 2, eye)
    }
  }
  return outline(p)
}


export interface CreatureSpec {
  seed: number
  body: number
  tier: "minion" | "normal" | "elite" | "boss" | "hero"
  behaviors?: string[]
  traits?: string[]
}

const M = 3

export function creatureSprite(o: CreatureSpec): Pix {
  const size = o.tier === "boss" ? 16 : o.tier === "minion" ? 10 : 12
  const fill: Col = o.tier === "hero" ? C.ACC : C.PAPER
  const hero = o.tier === "hero"
  const eyeCol: Col = C.INK
  const MK: Col = hero ? C.ACC : C.SHADOW
  const MD: Col = hero ? C.DIM : C.TDIM
  const base = creaturePix(o.seed, size, o.body, fill, eyeCol)
  const W = base.w - 2 + M * 2
  const H = base.h - 2 + M * 2
  const p = new Pix(W, H)
  const ox = M
  const oy = M
  for (let y = 1; y < base.h - 1; y++) for (let x = 1; x < base.w - 1; x++) {
    const c = base.get(x, y)
    if (c && c !== C.INK) p.set(ox + x - 1, oy + y - 1, c)
    else if (c === C.INK && x > 1 && y > 1 && x < base.w - 2 && y < base.h - 2) p.set(ox + x - 1, oy + y - 1, c)
  }
  const rng = new Rng(o.seed ^ 0x9e3779b9)
  const has = (y: number, x: number) => !!p.get(x, y) && p.get(x, y) !== C.INK
  const rows: { y: number; l: number; r: number }[] = []
  for (let y = 0; y < H; y++) {
    let l = -1
    let r = -1
    for (let x = 0; x < W; x++) if (has(y, x)) {
      if (l < 0) l = x
      r = x
    }
    if (l >= 0) rows.push({ y, l, r })
  }
  if (!rows.length) return outline(p)
  const top = rows[0].y
  const bot = rows[rows.length - 1].y
  const mid = Math.floor(W / 2)
  const rowAt = (y: number) => rows.find((r) => r.y === y) ?? rows[Math.floor(rows.length / 2)]
  const midY = Math.floor((top + bot) / 2)
  const minL = Math.min(...rows.map((r) => r.l))
  const sym = (x: number, y: number, c: Col) => {
    p.set(x, y, c)
    p.set(W - 1 - x, y, c)
  }
  const bodyPix = () => {
    const out: [number, number][] = []
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (has(y, x)) out.push([x, y])
    return out
  }
  const traits = new Set(o.traits ?? [])
  const beh = o.behaviors ?? []

  if (traits.has("flying")) {
    const r = rowAt(bot)
    const half = Math.max(2, Math.floor((r.r - r.l) / 2))
    for (let x = mid - half; x <= mid + half; x++) if ((x - mid) % 2 === 0) p.set(x, bot + 2, MK)
    for (let x = mid - half + 1; x <= mid + half - 1; x++) if ((x - mid) % 2 !== 0) p.set(x, bot + 3, MD)
  }
  if (traits.has("jammed")) for (const [x, y] of bodyPix()) if ((x + y) % 2 === 0) p.set(x, y, MD)
  if (traits.has("mirage")) for (const [x, y] of bodyPix()) if (!p.get(x - 2, y)) p.set(x - 2, y, MD)
  if (traits.has("explosive")) for (let i = 0; i < 4; i++) {
    const [x, y] = rng.pick(bodyPix())
    p.set(x, y, MK)
  }
  if (traits.has("regen")) for (let i = 0; i < 3; i++) {
    const [x, y] = rng.pick(bodyPix().filter(([, y]) => y > midY))
    p.set(x, y, MK)
  }
  if (traits.has("berserk")) for (let k = 0; k < 4; k++) if (has(midY - 1 + k, mid - 2 + k)) p.set(mid - 2 + k, midY - 1 + k, MK)
  if (traits.has("splitting")) for (let y = top + 1; y < bot; y++) if (has(y, mid)) p.set(mid, y, C.INK)
  if (traits.has("heavy")) {
    const r = rowAt(bot)
    for (let x = r.l - 1; x <= r.r + 1; x++) p.set(x, bot + 1, C.SHADOW)
  }
  if (traits.has("swift")) for (const dy of [-1, 1, 3]) {
    const r = rowAt(midY + dy)
    p.set(r.l - 2, r.y, C.SHADOW)
    p.set(r.l - 3, r.y, C.SHADOW)
  }
  if (traits.has("pyrophore")) {
    const r = rowAt(bot)
    for (let x = r.l; x <= r.r; x += 2) p.set(x, bot + 1, MK)
  }
  if (traits.has("thorns")) for (const r of rows) if ((r.y - top) % 2 === 0) {
    p.set(r.l - 1, r.y, C.PAPER)
    p.set(r.r + 1, r.y, C.PAPER)
  }
  if (traits.has("shielded")) {
    const x = Math.max(1, minL - 1)
    for (let y = midY - 3; y <= midY + 3; y++) {
      p.set(x, y, C.PAPER)
      if (Math.abs(y - midY) <= 2) p.set(x - 1, y, C.PAPER)
    }
    p.set(x - 1, midY, MK)
    p.set(x, midY, MK)
  }

  const prim = beh[0]
  for (const b of beh) {
    const main = b === prim
    switch (b) {
      case "brute": {
        const r = rowAt(midY)
        sym(r.l - 1, midY + 1, C.PAPER)
        sym(r.l - 2, midY, C.PAPER)
        sym(r.l - 2, midY - 1, C.PAPER)
        sym(r.l - 2, midY - 2, C.PAPER)
        sym(r.l - 1, midY - 3, MK)
        break
      }
      case "archer": {
        const r = rowAt(midY)
        const x = Math.max(0, r.l - 1)
        for (let y = midY - 2; y <= midY + 2; y++) sym(x, y, y === midY + 2 ? C.SHADOW : C.PAPER)
        sym(x, midY - 3, MK)
        break
      }
      case "mortar":
        for (let y = top - 3; y < top; y++) {
          p.set(mid - 1, y, C.PAPER)
          p.set(mid, y, C.PAPER)
        }
        p.set(mid - 1, top - 3, MK)
        p.set(mid, top - 3, MK)
        break
      case "charger": {
        const r = rowAt(top)
        sym(r.l, top - 1, C.PAPER)
        sym(r.l - 1, top - 2, C.PAPER)
        if (main) sym(r.l - 1, top - 3, C.PAPER)
        break
      }
      case "guardian": {
        const r = rowAt(bot - 2)
        for (let y = bot - 3; y <= bot; y++) for (let x = mid - 2; x <= mid + 1; x++) p.set(x, y, y === bot - 3 || x === mid - 2 || x === mid + 1 ? C.PAPER : C.SHADOW)
        p.set(mid - 1, bot - 2, MK)
        p.set(mid, bot - 2, MK)
        void r
        break
      }
      case "caller":
        for (let k = 1; k <= 3; k++) for (const x of [mid - 1, mid]) p.set(x, top - k, k === 3 ? MK : C.PAPER)
        for (const [dx, dy] of [[2, 4], [3, 3], [2, 2]]) {
          p.set(mid - 1 - dx, top - dy, MK)
          p.set(mid + dx, top - dy, MK)
        }
        break
      case "summoner":
        sym(1, top, MK)
        sym(2, top - 1, MK)
        sym(1, top - 1, C.PAPER)
        break
      case "hexer":
        for (let k = 0; k < 3; k++) for (let x = mid - 2 + k; x <= mid + 1 - k; x++) p.set(x, top - 1 - k, C.SHADOW)
        p.set(mid - 1, top - 3, MK)
        break
      case "pyro":
        for (const [dx, dy] of [[0, -1], [-1, -2], [0, -3]]) sym(mid - 1 + dx, top + dy, dy === -3 ? C.PAPER : MK)
        break
      case "blinker":
        for (const [x, y] of bodyPix()) if (!p.get(x + 2, y)) p.set(x + 2, y, MD)
        break
      case "kamikaze":
        sym(mid - 1, top - 1, C.SHADOW)
        sym(mid - 1, top - 2, C.SHADOW)
        sym(mid - 1, top - 3, MK)
        break
      case "leech":
        for (let y = bot + 1; y <= bot + 3; y++) {
          p.set(mid - 2, y, y === bot + 3 ? MK : C.PAPER)
          p.set(mid + 1, y, y === bot + 3 ? MK : C.PAPER)
        }
        break
      case "shover": {
        const y0 = top + 1
        const x0 = Math.max(0, minL - 2)
        for (let x = x0; x < x0 + 3; x++) {
          sym(x, y0, C.PAPER)
          sym(x, y0 + 1, x === x0 ? C.SHADOW : C.PAPER)
        }
        sym(x0, y0 - 1, C.PAPER)
        break
      }
      case "harpooner": {
        const r = rowAt(midY)
        const x = Math.max(1, r.l - 2)
        for (let y = top; y <= midY + 2; y++) sym(x, y, C.SHADOW)
        sym(x - 1, top, C.PAPER)
        sym(x - 1, top + 1, C.PAPER)
        sym(x, top - 1, C.PAPER)
        break
      }
      case "healer":
        for (const [dx, dy] of [[0, 0], [-1, 0], [0, -1], [0, 1]]) sym(mid - 1 + dx, midY + 1 + dy, MK)
        break
    }
  }

  if (o.tier === "elite") {
    const r = rowAt(top)
    sym(r.l, top - 1, MK)
    p.set(mid, top - 1, MK)
    p.set(mid - 1, top - 1, MK)
  }
  if (o.tier === "boss") {
    const r = rowAt(top)
    for (let x = r.l; x <= W - 1 - r.l; x++) p.set(x, top - 1, MK)
    for (const x of [r.l, mid - 1, mid, W - 1 - r.l]) p.set(x, top - 2, MK)
    sym(r.l, top - 3, C.PAPER)
  }
  if (!hero) {
    const solid = (x: number, y: number) => { const c = p.get(x, y); return !!c && c !== C.INK }
    const shade: [number, number][] = []
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (p.get(x, y) !== fill) continue
      if (!solid(x, y + 1) || (y > midY + 1 && (!solid(x + 1, y) || !solid(x - 1, y)))) shade.push([x, y])
    }
    for (const [x, y] of shade) p.set(x, y, C.TER)
  }
  return outline(crop(p))
}

function crop(p: Pix): Pix {
  let x0 = p.w
  let y0 = p.h
  let x1 = -1
  let y1 = -1
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++)
      if (p.get(x, y)) {
        x0 = Math.min(x0, x)
        y0 = Math.min(y0, y)
        x1 = Math.max(x1, x)
        y1 = Math.max(y1, y)
      }
  if (x1 < 0) return p
  const left = x0
  const right = p.w - 1 - x1
  const m = Math.min(left, right)
  const out = new Pix(p.w - 2 * m, y1 - y0 + 1)
  for (let y = y0; y <= y1; y++) for (let x = m; x < p.w - m; x++) out.set(x - m, y - y0, p.get(x, y))
  return out
}

const OBJ: Record<string, string[]> = {
  shield: ["..+++++++..", ".+.......+.", "+..#####..+", "..#ooooo#..", ".#o##+##o#.", ".#o#+++#o#.", ".#o##+##o#.", "..#ooooo#..", "...#####...", "....#o#....", "...#####..."],
  armor: ["##.....##", "###...###", "#########", "#o#+#+#o#", "#########", "#o#####o#", ".#ooooo#.", ".#######.", ".#o#o#o#.", "..#####.."],
  chip: [".#.#.#.#.", "#########", "#ooooooo#", "#o+++++o#", "#o+###+o#", "#o+###+o#", "#o+++++o#", "#ooooooo#", "#########", ".#.#.#.#."],
  cell: ["..####..", ".#o##o#.", "########", "#o++++o#", "#o++++o#", "#oooooo#", "#o++++o#", "#o++++o#", "########", ".#o##o#."],
  medkit: ["...###...", "..#ooo#..", "#########", "#o##+##o#", "#o##+##o#", "#o+++++o#", "#o##+##o#", "#o##+##o#", "#########"],
  core: ["#........#", "##.####.##", ".##++++##.", ".#++##++#.", ".#+####+#.", ".#+####+#.", ".#++##++#.", ".##++++##.", "##.####.##", "#........#"],
  blade: [".........++", "........+#+", ".......+#+.", "......+#+..", ".....+#+...", "..o.+#+....", "...o#+.....", "...##o.....", "..#o.oo....", ".#o........", "#o........."],
  drone: ["....##....", "...####...", "#..#++#..#", "##########", "#o######o#", "...#oo#...", "..##..##..", "..+....+.."],
  mine: ["#...#...#", ".#.###.#.", "..#ooo#..", ".#o#+#o#.", "###+++###", ".#o#+#o#.", "..#ooo#..", ".#.###.#.", "#...#...#"],
  torch: ["....+.....", "...+++....", "...+#+....", "....#.....", "...###....", "..#ooo#...", "..#o+o#...", "..#o+o#...", "..#ooo#...", "..#####...", "...#.#...."],
  reactor: ["....##....", "...#oo#...", "..######..", ".#oooooo#.", "#o+#++#+o#", "#o++##++o#", "#o+#++#+o#", ".#oooooo#.", "..######.."],
  drill: ["..######..", "..#oooo#..", "..######..", "..#o##o#..", "..######..", "...#++#...", "...+##+...", "....#+....", "....+#....", ".....+...."],
  chrono: ["..######..", ".#oooooo#.", "#o##+###o#", "#o##+###o#", "#o##++++o#", "#o######o#", "#o######o#", ".#oooooo#.", "..######..", "...#..#..."],
  injector: ["...###...", "....#....", "..#####..", "..#o+o#..", "..#o+o#..", "..#o+o#..", "..#o+o#..", "..#####..", "...#o#...", "....#....", "....#...."],
  xeno: ["...####...", "..######..", ".########.", "##########", "#++####++#", "#+++##+++#", ".#++##++#.", "..######..", "...#oo#...", "..#o..o#..", ".#o....o#."],
  gauntlet: [".#.#.#....", ".#.#.#.#..", ".#.#.#.#..", ".#######..", ".########.", ".#######o#", ".#######o.", ".######o..", "..#+#+#...", "..#####..."],
  boot: ["..#####...", "..#ooo#...", "..#####...", "..#o#o#...", "..#####...", "..#######.", ".#########", ".##o##o###", ".#########", "..+..+....", ".+..+....."],
  card: ["##########", "#oooooooo#", "#o++#####o", "#o++#oooo#", "#oooooooo#", "##########", "#o#o#o#o##", "##########"],
  coin: ["...####...", "..#oooo#..", ".#o####o#.", "#o##++##o#", "#o#+##+#o#", "#o#+####o#", "#o#+##+#o#", "#o##++##o#", ".#o####o#.", "..#oooo#..", "...####..."],
  gear: ["...#..#...", "..######..", ".########.", "####oo####", "###o..o###", "###o..o###", "####oo####", ".########.", "..######..", "...#..#..."],
  tags: [".#......#.", "#........#", ".#......#.", "..#....#..", "..######..", ".#oooooo#.", ".#o++++o#.", ".#o####o#.", ".#o++++o#.", ".#oooooo#.", "..######.."],
  insignia: ["+........+", "++......++", ".++....++.", "..++..++..", "...++++...", "#........#", "##......##", ".##....##.", "..##..##..", "...####..."],
  scope: ["....+....", "..##+##..", ".#o.+.o#.", "#o..+..o#", "++++.++++", "#o..+..o#", ".#o.+.o#.", "..##+##..", "....+...."],
  gun: ["....+......", "###########", "#o#o#o####+", "###########", ".##o#......", ".#o##......", "#o........."],
  beacon: ["#........", "##.....+.", ".##...+..", "..##.+...", "...###...", "..##.##..", ".##...##.", "....#....", "...###...", "..#####.."],
}

const NOUN_OBJ: [RegExp, string][] = [
  [/^(Deflector|Ion Shield|Ablative|Orbital Aegis|Hull Bulwark|Force Field|Shield)/, "shield"],
  [/^(Armor Plating|Exoskeleton|Breastplate|Cuirass)/, "armor"],
  [/^(Tactical Chip|Holo-Slate|Ship Codex|Neural Link)/, "chip"],
  [/^(Fusion Cell|Capacitor|Ion Coil|Backup Battery|Accumulator|Cell|Battery)/, "cell"],
  [/^(Medkit|Med Bay|Heart)/, "medkit"],
  [/^(Fusion Reactor|Captive Star|Reactor)/, "core"],
  [/^(Plasma Blade|Vibro-Knife|Stealth Blade|Dagger|Blade)/, "blade"],
  [/^(Point Defense|Counter Drone|Auto-Turret|Gun Drone|Flechette Pod)/, "drone"],
  [/^(Spike Mine|Spiked Hull|Shock Grid|Shock Collar|Thorn)/, "mine"],
  [/^(Flamer|Plasma Torch|Igniter|Plasma Injector|Burner|Torch)/, "torch"],
  [/^(Solar Bomb|Leaking Reactor)/, "reactor"],
  [/^(Drill|Armor Piercer|Breaching Ram|Shockwave)/, "drill"],
  [/^(Chrono-Core|Overclocker)|Hourglass/, "chrono"],
  [/^(Nanite|Injector|Viral Injector|Toxin Stinger)/, "injector"],
  [/^(Xeno Jaw|Hive Fang|Jaw|Fang)/, "xeno"],
  [/^(Power Gauntlet|Servo Fist|Cyber Arm|Gauntlet)/, "gauntlet"],
  [/^(Jet Boot|Jump Pack|Stabilizer|Fins|Mag Boots|Afterburner|Boot)/, "boot"],
  [/^(Credit Chip|Merc Contract|Looter's Hold|Purse)/, "card"],
  [/^(Bounty Token|Pay Strongbox|Coin)/, "coin"],
  [/^(Targeting Module|Scope Lens)/, "scope"],
  [/^(Rifled Barrel)/, "gun"],
  [/^(Data Beacon|Sector Scanner|Star Chart|Tractor Beam)/, "beacon"],
  [/^(Dog Tag)/, "tags"],
  [/^(Insignia)/, "insignia"],
  [/^(Module|Prototype|Cog)/, "gear"],
]

const PAYLOAD_OBJ: Record<string, string> = {
  block: "shield", draw: "chip", nextDraw: "beacon", energy: "cell", storeEnergy: "cell", dmgAdjacent: "mine", dmgRandom: "drone",
  burnRandom: "torch", burnAll: "reactor", fractureRandom: "drill", fractureAll: "drill", heal: "medkit", thorns: "mine", absorb: "xeno",
  empower: "gauntlet", moves: "boot", gold: "card", afflict: "injector", stat: "insignia",
}

const TRIGGER_BADGE: Record<string, string[]> = {
  combatStart: ["+.+", ".+.", "+.+"],
  turnStart: [".+.", "+++", ".+."],
  turnEnd: ["++.", "+..", "++."],
  kill: ["+++", "+.+", ".+."],
  damaged: ["+.+", "+++", "..."],
  move: ["..+", ".++", "+++"],
  cardsPlayed: ["+++", "+.+", "+++"],
  aspectPlayed: [".+.", "+.+", ".+."],
}

export function passiveObjectPix(seed: number, noun: string | undefined, trigger: string, effect: string): Pix {
  const rng = new Rng(seed)
  const key = (noun && NOUN_OBJ.find(([re]) => re.test(noun))?.[1]) || PAYLOAD_OBJ[effect] || "insignia"
  const g = OBJ[key]
  const w = Math.max(...g.map((r) => r.length))
  const flip = rng.chance(0.5) && ["blade", "boot", "gauntlet", "gun", "beacon", "injector"].includes(key)
  const badge = TRIGGER_BADGE[trigger]
  const p = new Pix(w + (badge ? 2 : 0), g.length + (badge ? 2 : 0))
  const swap = rng.chance(0.4)
  g.forEach((row, y) =>
    [...row].forEach((ch, x0) => {
      const x = flip ? w - 1 - x0 : x0
      if (ch === "#") p.set(x, y, C.PAPER)
      else if (ch === "o") p.set(x, y, C.SHADOW)
      else if (ch === "+") p.set(x, y, swap && rng.chance(0.25) ? C.PAPER : C.ACC)
    }),
  )
  if (badge) badge.forEach((row, y) => [...row].forEach((ch, x) => ch === "+" && p.set(w - 1 + x, g.length - 1 + y, C.ACC)))
  return outline(p)
}
