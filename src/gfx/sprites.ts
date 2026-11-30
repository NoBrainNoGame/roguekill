import { Texture } from "pixi.js"
import { effectIconCells, type IconCell, miniGlyph, potionShape, relicFrame, relicPayloadShape } from "./effectIcons"
import { Rng } from "../engine/rng"
import type { Terrain } from "../game/types"
import { INK, PAPER, SHADOW, palette } from "./palette"

export const C = { T: 0, INK: 1, PAPER: 2, ACC: 3, DIM: 4, SHADOW: 5 } as const
type Col = (typeof C)[keyof typeof C]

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
  toTexture(): Texture {
    const cv = document.createElement("canvas")
    cv.width = this.w
    cv.height = this.h
    const ctx = cv.getContext("2d")!
    const img = ctx.createImageData(this.w, this.h)
    const cols = [0, INK, PAPER, palette.accent, palette.accentDim, SHADOW]
    for (let i = 0; i < this.data.length; i++) {
      const c = this.data[i]
      if (!c) continue
      const v = cols[c]
      img.data[i * 4] = (v >> 16) & 255
      img.data[i * 4 + 1] = (v >> 8) & 255
      img.data[i * 4 + 2] = v & 255
      img.data[i * 4 + 3] = 255
    }
    ctx.putImageData(img, 0, 0)
    const tex = Texture.from(cv)
    tex.source.scaleMode = "nearest"
    return tex
  }
}

const cache = new Map<string, Texture>()
export function cached(k: string, make: () => Pix): Texture {
  const full = `${k}|${palette.hue.toFixed(3)}`
  let t = cache.get(full)
  if (!t) {
    t = make().toTexture()
    cache.set(full, t)
  }
  return t
}

function outline(src: Pix, color: Col = C.INK): Pix {
  const out = new Pix(src.w + 2, src.h + 2)
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) if (src.get(x, y)) out.set(x + 1, y + 1, src.get(x, y))
  for (let y = 0; y < out.h; y++)
    for (let x = 0; x < out.w; x++) {
      if (out.get(x, y)) continue
      const n = out.get(x - 1, y) || out.get(x + 1, y) || out.get(x, y - 1) || out.get(x, y + 1)
      if (n && n !== color) out.set(x, y, color)
    }
  return out
}

type Prob = (x: number, y: number, s: number) => number

const BODIES: Prob[] = [
  (x, y, s) => 1.15 - Math.hypot(x / (s / 2), (y - s / 2) / (s / 2)),
  (x, y, s) => (y < s * 0.3 ? 0.95 - x / (s * 0.25) : y < s * 0.7 ? 1 - x / (s * 0.4) : x > s * 0.08 && x < s * 0.3 ? 0.8 : 0.1),
  (x, y, s) => (y > s * 0.25 && y < s * 0.7 ? 1 - x / (s * 0.55) + 0.2 : y >= s * 0.7 ? (x % 2 ? 0.7 : 0.1) : 0.25 - x / s),
  (x, y, s) => 0.55 + 0.4 * Math.sin(x * 2.1 + y * 1.3) - x / (s * 0.8),
  (x, y, s) => (y < s * 0.55 ? 1.1 - Math.hypot(x / (s * 0.45), (y - s * 0.35) / (s * 0.3)) : x % 2 === 0 ? 0.75 - x / s : 0.1),
  (x, y, s) => 1.2 - Math.hypot(x / (s * 0.42), (y - s / 2) / (s * 0.42)),
  (x, y, s) => {
    const d = Math.hypot(x, y - s / 2)
    const a = Math.atan2(y - s / 2, x)
    return d < s * 0.28 ? 1 : Math.cos(a * 6) > 0.75 && d < s * 0.5 ? 0.95 : 0.03
  },
  (x, y, s) => {
    const cx = s * 0.12 + Math.sin((y / s) * Math.PI * 2) * s * 0.08
    return y < s * 0.28 ? (x < s * 0.26 ? 0.95 : 0.05) : Math.abs(x - cx) < s * 0.12 ? 0.95 : 0.04
  },
  (x, y, s) => (y > s * 0.3 && y < s * 0.62 ? (x < s * 0.45 ? 0.95 : 0.1) : (y >= s * 0.62 || y < s * 0.3) && Math.floor(x) % 2 === 0 && x < s * 0.48 ? 0.8 : 0.03),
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
        const v = rng.next() < prob(half - 1 - x + 0.5, y + 0.5, size)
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
  for (let y = 1; y < size - 1; y++)
    for (let x = 1; x < half; x++) {
      if (g[y][x] && (x + y * 2) % 4 === 0 && rng.chance(0.25) && y > size * 0.5) {
        p.set(x, y, C.SHADOW)
        p.set(size - 1 - x, y, C.SHADOW)
      }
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

export function heroPix(seed: number, aspects: string[]): Pix {
  const rng = new Rng(seed)
  const N = 16
  const g: Col[][] = Array.from({ length: N }, () => new Array<Col>(N).fill(0))
  const set = (x: number, y: number, c: Col) => {
    if (x >= 0 && y >= 0 && x < N && y < N) g[y][x] = c
  }
  const get = (x: number, y: number): Col => (x >= 0 && y >= 0 && x < N && y < N ? g[y][x] : 0)
  const sym = (x: number, y: number, c: Col) => {
    set(x, y, c)
    set(N - 1 - x, y, c)
  }
  const headW = rng.int(1, 2)
  const headTop = 2
  const headBot = headTop + rng.int(2, 3)
  const torsoW = rng.int(2, 3)
  const shoulder = rng.int(0, 1)
  const torsoTop = headBot + 2
  const torsoBot = 11
  const legGap = rng.int(0, 1)
  const legW = rng.int(1, 2)
  const armX = Math.max(1, 7 - torsoW - shoulder - 1)
  const cape = rng.chance(0.45)

  for (let y = headTop; y <= headBot; y++) for (let x = 7 - headW; x <= 7; x++) sym(x, y, C.ACC)
  if (rng.chance(0.5)) sym(7, headTop - 1, C.ACC)
  sym(7, headBot + 1, C.ACC)
  for (let y = torsoTop; y <= torsoBot; y++) {
    const w = torsoW + (y <= torsoTop + 1 ? shoulder : 0) - (y >= torsoBot - 1 ? 1 : 0)
    for (let x = 7 - w; x <= 7; x++) sym(x, y, C.ACC)
  }
  for (let y = torsoTop + 1; y <= torsoTop + 4; y++) sym(armX, y, C.ACC)
  sym(armX, Math.min(13, torsoTop + 5), C.PAPER)
  for (let y = 12; y < N; y++) for (let x = 7 - legGap - legW + 1; x <= 7 - legGap; x++) sym(x, y, C.ACC)
  sym(7 - legGap - legW, N - 1, C.ACC)
  if (cape) for (let y = torsoTop; y <= 13; y++) if (!get(armX - 1, y)) sym(armX - 1, y, C.DIM)

  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      if (g[y][x] !== C.ACC) continue
      if (x >= 8 && !get(x + 1, y)) g[y][x] = C.DIM
      else if (y >= 14 && x >= 8) g[y][x] = C.DIM
      else if (x <= 7 && y <= torsoTop && !get(x - 1, y) && !get(x, y - 1)) g[y][x] = C.PAPER
    }
  const eyeY = headTop + 1 + (headBot - headTop >= 3 ? 1 : 0)
  const eyeL = headW === 2 ? 6 : 7
  const eyes = () => {
    set(eyeL, eyeY, C.PAPER)
    set(N - 1 - eyeL, eyeY, C.PAPER)
  }

  const feature = (a: string, big: boolean) => {
    switch (a) {
      case "void":
        if (big) {
          for (const x of [5, 7, 8, 10]) set(x, 0, C.PAPER)
          set(4, 1, C.PAPER)
          set(11, 1, C.PAPER)
        }
        set(7, torsoTop + 2, C.INK)
        set(8, torsoTop + 2, C.INK)
        if (big) {
          set(7, torsoTop + 3, C.INK)
          set(8, torsoTop + 3, C.INK)
        }
        break
      case "ember":
        if (big) {
          for (let x = 6 - headW; x <= 9 + headW; x++) {
            const inner = x >= 7 - headW && x <= 8 + headW
            const h = (x + seed) % 2 === 0 ? rng.int(2, 3) - (inner ? 0 : 1) : inner ? 1 : 0
            for (let k = 1; k <= h; k++) set(x, headTop - k, k === h ? C.PAPER : C.ACC)
          }
          sym(armX - 1, torsoTop + 5, C.PAPER)
        } else {
          set(armX, Math.min(13, torsoTop + 5) - 1, C.PAPER)
          set(N - 1 - armX, Math.min(13, torsoTop + 5) - 1, C.PAPER)
        }
        break
      case "crystal":
        if (big) {
          const sx = 7 - torsoW - shoulder
          sym(sx, torsoTop - 1, C.PAPER)
          sym(sx, torsoTop - 2, C.PAPER)
          sym(sx - 1, torsoTop - 1, C.PAPER)
        }
        set(7, torsoTop + 1, C.PAPER)
        set(8, torsoTop + 1, C.PAPER)
        set(7, torsoTop + 2, C.ACC)
        set(8, torsoTop + 2, C.ACC)
        break
      case "rift":
        if (big) {
          for (let y = headTop; y <= torsoBot; y++) if (get(7, y)) set(8, y, y % 2 ? C.INK : C.PAPER)
        } else {
          set(14, 6, C.PAPER)
          set(15, 7, C.ACC)
          set(14, 8, C.PAPER)
        }
        break
      case "entropy": {
        const holes = big ? 7 : 3
        for (let i = 0; i < holes; i++) {
          const x = rng.int(4, 11)
          const y = rng.int(torsoTop, 14)
          if (get(x, y)) set(x, y, big && i % 2 ? C.INK : 0)
        }
        if (big) for (let i = 0; i < 4; i++) set(6 + (i % 2), torsoTop + i, C.INK)
        break
      }
      case "echo":
        if (big) {
          for (let y = 0; y < N; y++)
            for (let x = N - 1; x >= 2; x--) if (g[y][x] && g[y][x] !== C.DIM && !get(x - 2, y)) set(x - 2, y, C.DIM)
        }
        set(1, eyeY, C.PAPER)
        set(0, eyeY - 1, C.PAPER)
        set(0, eyeY + 1, C.PAPER)
        break
      case "eye":
        if (big) {
          for (let x = 6; x <= 9; x++) set(x, eyeY, C.PAPER)
          set(7, eyeY - 1, C.PAPER)
          set(8, eyeY - 1, C.PAPER)
          set(7, eyeY, C.INK)
          set(8, eyeY, C.INK)
        } else {
          set(7, headTop, C.PAPER)
          set(8, headTop, C.PAPER)
        }
        break
      case "hunger":
        for (let x = 7 - headW; x <= 8 + headW; x++) set(x, headBot, x % 2 ? C.PAPER : C.INK)
        if (big) {
          sym(armX, Math.min(14, torsoTop + 6), C.PAPER)
          sym(armX - 1, Math.min(14, torsoTop + 6), C.PAPER)
        }
        break
      case "tide":
        for (let x = 1; x < N - 1; x++) if ((x + seed) % 3 !== 0 && !get(x, 15)) set(x, 15, C.ACC)
        sym(armX, torsoTop + 2, C.PAPER)
        break
      case "sap":
        sym(7 - headW - 1, headTop, C.ACC)
        sym(7 - headW - 2, headTop - 1, C.ACC)
        sym(7 - torsoW - shoulder - 1, torsoTop, C.ACC)
        break
      case "blood":
        for (let y = torsoTop; y <= torsoBot; y += 2) if (get(7, y)) set(7, y, C.INK)
        sym(armX, torsoTop + 4, C.ACC)
        break
      case "thunder":
        set(7, headTop - 1, C.PAPER)
        set(8, headTop - 2, C.PAPER)
        set(7, headTop - 3, C.ACC)
        sym(armX - 1, torsoTop + 1, C.ACC)
        break
      case "rust":
        for (let i = 0; i < 5; i++) {
          const x = rng.int(5, 10)
          const y = rng.int(torsoTop, torsoBot)
          if (get(x, y)) set(x, y, C.SHADOW)
        }
        break
      case "shadow":
        for (let y = headTop - 1; y <= headBot; y++) {
          sym(7 - headW - 1, y, C.DIM)
        }
        for (let x = 7 - headW; x <= 8 + headW; x++) set(x, headTop - 1, C.DIM)
        break
      case "choir":
        sym(7 - headW - 1, headTop + 1, C.PAPER)
        sym(7 - headW - 2, headTop, C.PAPER)
        set(14, 3, C.ACC)
        set(14, 4, C.ACC)
        set(13, 5, C.ACC)
        break
      case "moon":
        set(2, 1, C.PAPER)
        set(1, 2, C.PAPER)
        set(1, 3, C.PAPER)
        set(2, 4, C.PAPER)
        for (let x = 7 - headW; x <= 8 + headW; x++) set(x, headTop - 1, C.PAPER)
        break
      case "chance":
        set(5, headTop - 1, C.PAPER)
        set(10, headTop - 1, C.PAPER)
        set(4, headTop - 2, C.PAPER)
        set(11, headTop - 2, C.PAPER)
        sym(armX, torsoTop + 5, C.ACC)
        break
      case "aim":
        for (let y = torsoTop - 1; y <= torsoBot; y++) if (!get(N - armX, y)) set(N - armX, y, (y - torsoTop) % 3 === 0 ? C.ACC : C.PAPER)
        break
      case "rune":
        set(1, 2, C.ACC)
        set(14, 2, C.ACC)
        set(0, 8, C.ACC)
        set(15, 8, C.ACC)
        break
      case "forge":
        if (big) {
          for (let x = 7 - headW; x <= 8 + headW; x++) set(x, eyeY, C.PAPER)
          for (let y = torsoTop + 1; y <= torsoTop + 5; y++) {
            set(N - 1 - armX, y, C.PAPER)
            set(N - armX, y, y % 2 ? C.PAPER : C.SHADOW)
          }
        }
        set(7 - torsoW - shoulder, torsoTop, C.PAPER)
        set(7 - torsoW - shoulder - 1, torsoTop, C.SHADOW)
        set(7 - torsoW - shoulder, torsoTop - 1, C.SHADOW)
        break
    }
  }
  if (!aspects.includes("eye") && !aspects.includes("forge")) eyes()
  for (const a of [...aspects].reverse()) feature(a, true)
  if (rng.chance(0.5) && !aspects.includes("forge")) {
    const wx = N - 1 - armX + 1
    for (let y = torsoTop - 2; y <= torsoBot + 2; y++) if (!get(wx, y)) set(wx, y, y === torsoTop - 2 ? C.ACC : C.PAPER)
  }
  const p = new Pix(N, N)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (g[y][x]) p.set(x, y, g[y][x])
  return outline(p)
}

export function heroTexture(seed: number, aspects: string[]): Texture {
  return cached(`hero:${seed}:${aspects.join(",")}`, () => heroPix(seed, aspects))
}

export function creatureTexture(seed: number, size: number, body: number, kind: "enemy" | "hero" | "boss"): Texture {
  return cached(`cr:${seed}:${size}:${body}:${kind}`, () => {
    if (kind === "hero") return creaturePix(seed, size, [1, 4, 1, 3][seed % 4], C.ACC, C.INK)
    if (kind === "boss") return creaturePix(seed, size, body, C.PAPER, C.ACC)
    return creaturePix(seed, size, body, C.PAPER, C.INK)
  })
}

const MOTIF: Record<string, Prob> = {
  void: (x, y, s) => {
    const d = Math.hypot(x, y - s / 2)
    return d > s * 0.22 && d < s * 0.42 ? 0.95 : 0.05
  },
  ember: (x, y, s) => (y > s * 0.15 && x < (y / s) * s * 0.42 ? 0.8 : 0.03),
  crystal: (x, y, s) => (x + Math.abs(y - s / 2) < s * 0.45 ? 0.85 : 0.02),
  rift: (x, y, s) => (Math.abs(Math.sin((y + x * 1.5) / 2.2)) > 0.6 && x < s * 0.45 ? 0.85 : 0.05),
  entropy: (x, y, s) => (x < s * 0.45 ? 0.45 : 0),
  echo: (x, y, s) => (Math.floor(Math.hypot(x, y - s / 2)) % 3 === 1 ? 0.9 : 0.05),
  eye: (x, y, s) => (Math.abs(y - s / 2) < s * 0.3 - x * 0.45 ? (Math.hypot(x, y - s / 2) < s * 0.15 ? 0.1 : 0.9) : 0.02),
  hunger: (x, y, s) => (y > s * 0.3 && y < s * 0.7 && x < s * 0.45 ? (y > s * 0.45 && y < s * 0.55 ? 0.05 : 0.9) : 0.05),
  neutral: (x, y, s) => (x < s * 0.12 || Math.abs(y - s * 0.4) < s * 0.08 ? 0.9 : 0.05),
  forge: (x, y, s) => {
    const d = Math.hypot(x, y - s / 2)
    const ang = Math.atan2(y - s / 2, x)
    const tooth = Math.cos(ang * 8) > 0.3
    return d > s * 0.18 && (d < s * 0.33 || (tooth && d < s * 0.45)) ? 0.92 : d < s * 0.08 ? 0.8 : 0.03
  },
}

function proceduralMotif(seed: number): Prob {
  const r = new Rng(seed ^ 0x5bd1e995)
  const parts: Prob[] = []
  const n = r.int(2, 3)
  for (let i = 0; i < n; i++) {
    const kind = r.int(0, 5)
    const cy = r.float(0.25, 0.75)
    const a = r.float(0.08, 0.22)
    const b = r.float(0.18, 0.42)
    if (kind === 0) parts.push((x, y, sz) => (Math.abs(Math.hypot(x, y - sz * cy) - sz * b) < sz * 0.07 ? 0.92 : 0))
    if (kind === 1) parts.push((x, y, sz) => (x < sz * a && Math.abs(y - sz / 2) < sz * b ? 0.9 : 0))
    if (kind === 2) parts.push((x, y, sz) => (Math.abs(y - sz * cy) < sz * a * 0.6 && x < sz * b ? 0.9 : 0))
    if (kind === 3) parts.push((x, y, sz) => (x + Math.abs(y - sz * cy) < sz * b ? 0.85 : 0))
    if (kind === 4) parts.push((x, y, sz) => (y > sz * (cy - b) && y < sz * cy + 1 && x < ((y - sz * (cy - b)) / (sz * b + 1)) * sz * a * 2 ? 0.88 : 0))
    const teeth = r.int(3, 6)
    if (kind === 5) parts.push((x, y, sz) => {
      const d = Math.hypot(x, y - sz / 2)
      return d < sz * b && Math.cos(Math.atan2(y - sz / 2, x) * teeth) > 0.2 ? 0.8 : 0
    })
  }
  return (x, y, sz) => Math.max(0.03, ...parts.map((f) => f(x, y, sz)))
}

export function iconPix(seed: number, size: number, motif: string, fill: Col, accentRate = 0.15): Pix {
  const rng = new Rng(seed)
  const half = size / 2
  const prob = motif === "neutral" ? proceduralMotif(seed) : (MOTIF[motif] ?? MOTIF.neutral)
  const p = new Pix(size, size)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < half; x++) {
      const v = rng.next() < prob(half - 1 - x + 0.5, y + 0.5, size)
      if (!v) continue
      const c: Col = rng.chance(accentRate) ? C.ACC : fill
      p.set(x, y, c)
      p.set(size - 1 - x, y, c)
    }
  return p
}

function filled(p: Pix): number {
  let n = 0
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.get(x, y)) n++
  return n
}

const CELL_COL: Record<IconCell["c"], Col> = { paper: C.PAPER, accent: C.ACC, shadow: C.SHADOW, dim: C.DIM, ink: C.INK }

export function cardIconTexture(seed: number, aspect: string, effects: string[] = [], targetKind?: string): Texture {
  return cached(`ci:${seed}:${aspect}:${effects.join(",")}:${targetKind ?? ""}`, () => {
    if (!effects.length && !targetKind) {
      let p = iconPix(seed, 14, aspect, C.PAPER, 0.18)
      for (let k = 1; aspect === "neutral" && k < 6 && filled(p) < 30; k++) p = iconPix(seed + k * 7919, 14, aspect, C.PAPER, 0.18)
      return outline(p)
    }
    const p = new Pix(14, 14)
    for (const c of effectIconCells(seed, aspect, effects, targetKind)) p.set(c.x, c.y, CELL_COL[c.c])
    return outline(p)
  })
}

export function cardIcon(card: { icon: number; aspect: string; effects: { k: string }[]; target: { kind: string } }): Texture {
  return cardIconTexture(card.icon, card.aspect, card.effects.map((e) => e.k), card.target.kind)
}

function miniInto(p: Pix, glyph: string[], ox: number, oy: number, c: Col): void {
  glyph.forEach((row, y) => [...row].forEach((ch, x) => ch === "#" && p.set(ox + x, oy + y, c)))
}

export function relicTexture(seed: number, trigger?: string, effect?: { k: string; stat?: string }): Texture {
  return cached(`ri:${seed}:${trigger ?? ""}:${effect?.k ?? ""}:${effect?.stat ?? ""}`, () => {
    const rng = new Rng(seed)
    if (!trigger || !effect) {
      const s = 10
      const shape = rng.int(0, 3)
      const p = new Pix(s, s)
      for (let y = 0; y < s; y++)
        for (let x = 0; x < s / 2; x++) {
          const cx = s / 2 - 1 - x + 0.5
          const cy = y + 0.5 - s / 2
          const d = Math.hypot(cx, cy)
          let on = false
          if (shape === 0) on = d > 2.2 && d < 4.6
          if (shape === 1) on = cx + Math.abs(cy) < 4.6
          if (shape === 2) on = Math.abs(cy) < 4.6 && cx < 3.5 - cy * 0.3
          if (shape === 3) on = d < 4.6 && (Math.abs(cx) < 1.2 || Math.abs(cy) < 1.2 || d < 2.6)
          if (!on || rng.chance(0.08)) continue
          const c: Col = d < 1.8 ? C.ACC : rng.chance(0.12) ? C.SHADOW : C.PAPER
          p.set(x, y, c)
          p.set(s - 1 - x, y, c)
        }
      return outline(p)
    }
    const s = 12
    const frame = relicFrame(trigger)
    const p = new Pix(s, s)
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s / 2; x++) {
        if (!frame(s / 2 - 1 - x + 0.5, y)) continue
        const c: Col = rng.chance(0.15) ? C.SHADOW : C.PAPER
        p.set(x, y, c)
        p.set(s - 1 - x, y, c)
      }
    miniInto(p, miniGlyph(relicPayloadShape(effect.k, effect.stat)), 4 + (rng.chance(0.5) ? 0 : 1) - 0, 4, C.ACC)
    return outline(p)
  })
}

export function relicTex(r: { icon: number; trigger: string; effect: { k: string; stat?: string } }): Texture {
  return relicTexture(r.icon, r.trigger, r.effect as { k: string; stat?: string })
}

export function potionTexture(seed: number, effects?: string[], targetKind?: string): Texture {
  return cached(`po:${seed}:${effects?.join(",") ?? ""}:${targetKind ?? ""}`, () => {
    const rng = new Rng(seed)
    const shape = effects ? potionShape(effects, targetKind) : "vial"
    const p = new Pix(9, 11)
    const neck = shape === "tall" ? 1 : rng.int(1, 2)
    const level = rng.int(4, 7)
    for (let y = 0; y < 11; y++)
      for (let x = 0; x < 9; x++) {
        const cx = Math.abs(x - 4)
        let on = false
        if (shape === "bomb") {
          if (y < 3) on = (x === 5 && y === 2) || (x === 6 && y === 1) || (x === 7 && y === 0)
          else on = Math.hypot(cx, y - 7) < 3.9
        } else if (y < 3) on = cx <= neck - 1 || (y === 0 && cx <= neck)
        else if (shape === "tall") on = cx <= 2 && y <= 10
        else if (shape === "square") on = cx <= 3 && y >= 4
        else if (shape === "round") on = Math.hypot(cx, y - 7) < 4.3
        else on = Math.hypot(cx * 1.4, y - 7) < 4.3
        if (!on) continue
        let c: Col = y >= 11 - level && y > 3 ? C.ACC : C.PAPER
        if (shape === "bomb") c = y < 3 ? C.ACC : C.PAPER
        if (c === C.ACC && rng.chance(0.12)) c = C.PAPER
        p.set(x, y, c)
      }
    if (shape === "bomb") p.set(4, 7, C.ACC)
    return outline(p)
  })
}

export function potionTex(k: { icon: number; card: { effects: { k: string }[]; target: { kind: string } } }): Texture {
  return potionTexture(k.icon, k.card.effects.map((e) => e.k), k.card.target.kind)
}

export function mutationTexture(seed: number): Texture {
  return cached(`mu:${seed}`, () => outline(creaturePix(seed, 8, seed % 6, C.ACC, C.INK)))
}

export const HEX_W = 22
export const HEX_H = 24
export const HEX_STEP = 18

function hexMask(): boolean[][] {
  const out: boolean[][] = []
  for (let y = 0; y < HEX_H; y++) {
    const row: boolean[] = []
    for (let x = 0; x < HEX_W; x++) {
      const dx = Math.abs(x + 0.5 - HEX_W / 2)
      const dy = Math.abs(y + 0.5 - HEX_H / 2)
      row.push(dx <= HEX_W / 2 && dy <= HEX_H / 2 - (dx / (HEX_W / 2)) * (HEX_H / 4))
    }
    out.push(row)
  }
  return out
}
const MASK = hexMask()
const inMask = (x: number, y: number) => !!MASK[y]?.[x]
const isEdge = (x: number, y: number) => inMask(x, y) && (!inMask(x - 1, y) || !inMask(x + 1, y) || !inMask(x, y - 1) || !inMask(x, y + 1))

export function tileTexture(t: Terrain, deco: number): Texture {
  const v = deco % 4
  return cached(`tile:${t}:${v}`, () => {
    const p = new Pix(HEX_W, HEX_H)
    const rng = new Rng(deco * 31 + 7)
    if (t === "void") {
      for (let y = 0; y < HEX_H; y++)
        for (let x = 0; x < HEX_W; x++) {
          if (!inMask(x, y)) continue
          if (isEdge(x, y)) {
            if ((x + y) % 3 === 0) p.set(x, y, C.DIM)
            continue
          }
          const d = Math.hypot(x + 0.5 - HEX_W / 2, (y + 0.5 - HEX_H / 2) * 1.1)
          if (d > 8.5 && (x * 3 + y * 5) % 4 === 0) p.set(x, y, C.SHADOW)
        }
      for (let i = 0; i < 3; i++) {
        const x = rng.int(6, HEX_W - 7)
        const y = rng.int(6, HEX_H - 7)
        p.set(x, y, i === 0 ? C.ACC : C.DIM)
      }
      return p
    }
    for (let y = 0; y < HEX_H; y++)
      for (let x = 0; x < HEX_W; x++) {
        if (!inMask(x, y)) continue
        if (isEdge(x, y)) p.set(x, y, (x + y) % 2 === 0 ? C.PAPER : C.SHADOW)
        else p.set(x, y, C.INK)
      }
    for (let i = 0; i < 2 + v; i++) {
      const x = rng.int(4, HEX_W - 5)
      const y = rng.int(5, HEX_H - 6)
      p.set(x, y, C.SHADOW)
    }
    const cx = HEX_W / 2
    const cy = HEX_H / 2
    if (t === "rock") {
      for (let y = 0; y < HEX_H; y++)
        for (let x = 0; x < HEX_W; x++) {
          const d = Math.hypot(x + 0.5 - cx, (y + 0.5 - cy) * 1.15)
          if (d < 8.5 + rng.next() * 0.8) p.set(x, y, d > 7 ? C.INK : (x + y) % 2 === 0 || y < cy - 2 ? C.PAPER : C.SHADOW)
        }
      for (let i = 0; i < 4; i++) p.set(Math.round(cx - 2 + i), Math.round(cy - 1 + (i % 2)), C.INK)
    }
    if (t === "crystal") {
      for (let y = 0; y < HEX_H; y++)
        for (let x = 0; x < HEX_W; x++) {
          const dx = Math.abs(x + 0.5 - cx)
          const dy = y + 0.5 - cy
          if (dx * 1.6 + Math.abs(dy) < 9) p.set(x, y, dx * 1.6 + Math.abs(dy) > 7.5 ? C.PAPER : dx < 1 || dy < -3 ? C.ACC : C.DIM)
        }
    }
    if (t === "ember") {
      for (let i = 0; i < 9; i++) {
        const x = rng.int(5, HEX_W - 6)
        const y0 = rng.int(9, HEX_H - 6)
        const hgt = rng.int(2, 5)
        for (let k = 0; k < hgt; k++) p.set(x + (k % 2 && rng.chance(0.5) ? 1 : 0), y0 - k, k === hgt - 1 ? C.PAPER : C.ACC)
      }
    }
    if (t === "rift") {
      for (let a = 0; a < 40; a++) {
        const ang = a * 0.45
        const r = 1 + a * 0.17
        p.set(Math.round(cx - 0.5 + Math.cos(ang) * r), Math.round(cy - 0.5 + Math.sin(ang) * r * 1.1), a % 5 === 0 ? C.PAPER : C.ACC)
      }
    }
    if (t === "water") {
      for (let y = 0; y < HEX_H; y++)
        for (let x = 0; x < HEX_W; x++) {
          if (!inMask(x, y)) continue
          const w = Math.sin((x + y * 0.4 + v * 3) * 0.9)
          if ((y + (x > cx ? 1 : 0)) % 4 === 1 && w > 0.2 && Math.abs(x + 0.5 - cx) < 11) p.set(x, y, w > 0.75 ? C.PAPER : C.ACC)
        }
    }
    if (t === "trap") {
      for (let i = -4; i <= 4; i++) {
        p.set(cx + i, cy + i, C.DIM)
        p.set(cx + i, cy - i, C.DIM)
      }
    }
    if (t === "bomb") {
      for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (Math.hypot(x, y) < 4.2) p.set(cx + x, cy + y + 1, Math.hypot(x + 1.5, y + 1.5) < 1.2 ? C.PAPER : C.INK)
      p.set(cx + 1, cy - 4, C.PAPER)
      p.set(cx + 2, cy - 5, C.ACC)
    }
    if (t === "seed") {
      for (let y = 0; y < 6; y++) for (let x = -1; x <= 0; x++) p.set(cx + x, cy + 2 - y, C.ACC)
      for (const [dx, dy] of [[-3, -3], [-2, -4], [-4, -4], [1, -5], [2, -6], [3, -5]]) p.set(cx + dx, cy + dy, C.PAPER)
      for (let x = -3; x <= 2; x++) p.set(cx + x, cy + 3, C.DIM)
    }
    if (t === "sanctum") {
      for (let a = 0; a < 32; a++) {
        const ang = (a / 32) * Math.PI * 2
        p.set(Math.round(cx - 0.5 + Math.cos(ang) * 6), Math.round(cy - 0.5 + Math.sin(ang) * 6), C.PAPER)
      }
      p.set(cx - 1, cy - 1, C.PAPER)
      p.set(cx, cy - 1, C.PAPER)
      p.set(cx - 1, cy, C.PAPER)
      p.set(cx, cy, C.PAPER)
    }
    return p
  })
}

export function overlayTexture(kind: "target" | "danger" | "select" | "path" | "rush" | "range" | "move" | "track" | "affect"): Texture {
  return cached(`ov:${kind}`, () => {
    const p = new Pix(HEX_W, HEX_H)
    for (let y = 0; y < HEX_H; y++)
      for (let x = 0; x < HEX_W; x++) {
        if (!inMask(x, y)) continue
        const edge = isEdge(x, y)
        const inner = !edge && (!inMask(x - 2, y) || !inMask(x + 2, y) || !inMask(x, y - 2) || !inMask(x, y + 2))
        switch (kind) {
          case "target":
            if (edge || inner) p.set(x, y, C.ACC)
            break
          case "move":
            if (edge) p.set(x, y, (x + y) % 2 === 0 ? C.ACC : 0)
            break
          case "select":
            if (edge || inner) p.set(x, y, C.PAPER)
            break
          case "range":
            if (!edge && (x + y) % 4 === 0 && y % 2 === 0) p.set(x, y, C.DIM)
            break
          case "affect":
            if (!edge && (x + y) % 2 === 0) p.set(x, y, C.ACC)
            break
          case "danger":
            if (edge) p.set(x, y, C.PAPER)
            else if ((x + y) % 4 === 0 || (x + y) % 4 === 1) p.set(x, y, C.PAPER)
            break
          case "track":
            if (edge) p.set(x, y, C.PAPER)
            else if ((x - y + 64) % 6 === 0) p.set(x, y, C.PAPER)
            break
          case "path":
            if (Math.hypot(x + 0.5 - HEX_W / 2, y + 0.5 - HEX_H / 2) < 1.6) p.set(x, y, C.PAPER)
            break
          case "rush": {
            const dx = Math.abs(x + 0.5 - HEX_W / 2)
            const dy = Math.abs(y + 0.5 - HEX_H / 2)
            if (dx + dy < 4.2) p.set(x, y, dx + dy < 2.2 ? C.PAPER : C.ACC)
            break
          }
        }
      }
    return p
  })
}

function hexGlyph(filled: [number, number][], hero: [number, number] | null): string[] {
  const cells = [...filled, ...(hero ? [hero] : [])]
  const pos = (q: number, r: number) => [4 * q + 2 * r, 3 * r]
  const xs = cells.map(([q, r]) => pos(q, r)[0])
  const ys = cells.map(([q, r]) => pos(q, r)[1])
  const minX = Math.min(...xs)
  const minY = Math.min(...ys)
  const w = Math.max(...xs) - minX + 3
  const h = Math.max(...ys) - minY + 2
  const g = Array.from({ length: h }, () => new Array<string>(w).fill("."))
  for (const [q, r] of filled) {
    const [x, y] = pos(q, r)
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 3; dx++) g[y - minY + dy][x - minX + dx] = "#"
  }
  if (hero) {
    const [x, y] = pos(hero[0], hero[1])
    g[y - minY][x - minX + 1] = "#"
    g[y - minY + 1][x - minX + 1] = "#"
  }
  return g.map((row) => row.join(""))
}

const RING: [number, number][] = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]]

const GLYPHS: Record<string, string[]> = {
  tgAdj: hexGlyph([[1, 0]], [0, 0]),
  aoeArc: hexGlyph([[0, -1], [1, -1], [1, 0]], [0, 0]),
  aoeNova: hexGlyph(RING, [0, 0]),
  aoeBeam: hexGlyph([[1, 0], [2, 0]], [0, 0]),
  aoeBlast: hexGlyph([[0, 0], ...RING], null),
  heart: [".##.##.", "#######", "#######", ".#####.", "..###..", "...#..."],
  block: ["#######", "#.....#", "#.....#", ".#...#.", "..#.#..", "...#..."],
  energy: ["...##", "..##.", ".####", "..##.", ".##..", "##..."],
  leaf: ["..##.", ".###.", "####.", ".#...", "#...."],
  drop: ["..#..", ".###.", "#####", "#####", ".###."],
  moon: [".###.", "##...", "#....", "##...", ".###."],
  trophy: ["#######", "#.###.#", ".#####.", "..###..", "...#...", "..###..", ".#####."],
  gold: ["..#..", ".###.", "##.##", ".###.", "..#.."],
  deck: [".####", ".#..#", "####.", "#..#.", "####."],
  burn: ["..#...", ".##.#.", ".####.", "######", "##..##", ".####."],
  fracture: ["#..#..", ".#..#.", "..##..", ".#.#..", "#...#.", "..#..#"],
  stun: ["#.#.#", ".###.", "##.##", ".###.", "#.#.#"],
  strike: ["....##", "...##.", "#.##..", ".##...", "##.#..", "#....."],
  shoot: ["......", "...#..", "####.#", "...#..", "......"],
  lob: ["..#..", ".###.", "#####", "#####", ".###."],
  charge: ["##....", ".##...", "..####", ".##...", "##...."],
  curse: [".###.", "#.#.#", "#####", ".#.#.", "#.#.#"],
  summon: [".##.", "#..#", "#..#", ".##."],
  guard: ["#####", "#...#", "#.#.#", ".#.#.", "..#.."],
  idle: [".....", ".....", "#.#.#"],
  veiled: [".###.", "#...#", "...#.", "..#..", ".....", "..#.."],
  gear: [".#.#.", "#####", "##.##", "#####", ".#.#."],
  reset: [".###.", "#...#", "#.#..", "#..#.", ".##.#"],
  door: [".###.", "#...#", "#...#", "#..##", "#...#"],
  skull: [".###.", "#####", "#.#.#", "#####", ".#.#."],
  eye: [".###.", "#.#.#", ".###."],
  corruption: ["#.#.#", ".#.#.", "#.#.#", ".#.#.", "#.#.#"],
  play: ["#...", "##..", "###.", "##..", "#..."],
  power: ["..#..", ".###.", "#.#.#", "..#..", "..#.."],
  pullg: ["..#..", "..#..", "#.#.#", ".###.", "..#.."],
  pushg: ["..#..", ".###.", "#.#.#", "..#..", "..#.."],
  lure: [".###.", "#...#", "#.#.#", "#...#", ".###."],
  dmg: ["#...#", ".#.#.", "..#..", ".#.#.", "#...#"],
  boom: ["#.#.#", ".###.", "##.##", ".###.", "#.#.#"],
  hook: ["..##.", "...#.", "...#.", "#..#.", ".##.."],
  blink: ["#...#", ".#.#.", "#...#", ".#.#.", "#...#"],
  fang: ["#...#", "##.##", "#####", ".#.#.", ".#.#."],
  fire: ["..#..", ".##..", ".###.", "#####", ".###."],
  charm: [".###.", "#...#", "#.#.#", "#..#.", ".##.."],
  spark: ["..#..", ".###.", "#####", ".###.", "..#.."],
  range: [".#...", "#.#..", "#.###", "#.#..", ".#..."],
  tgLine: ["....#.", "######", "....#."],
  tgCell: [".#.#.", "#...#", "..#..", "#...#", ".#.#."],
  crystal: ["..#..", ".###.", "##.##", ".###.", "..#.."],
  boot: [".##..", ".##..", ".##..", ".####", "#####"],
  link: ["##...", "#.##.", ".##.#", "...##"],
  ghost: [".###.", "#.#.#", "#####", "#####", "#.#.#"],
  exhaust: ["#...#", ".#.#.", "..#..", ".#.#.", "#.#.#"],
}

const AUTO_ART: Record<string, string[]> = {
  turret: ["..........", "...####...", "..#aaaa#..", "..#a##a###", "..#aaaa#..", "...####...", "..######..", ".#.#..#.#.", ".########.", ".........."],
  grapple: ["....##....", "...#..#...", "....##....", "....##....", "...####...", "..#aaaa#..", "..#a##a#..", "..######..", ".#......#.", ".########."],
  repulsor: ["..#....#..", ".#..##..#.", "#..#aa#..#", "..#aaaa#..", "..#aaaa#..", "#..#aa#..#", ".#..##..#.", "..#....#..", "...####...", ".########."],
  aegis: [".########.", ".#aaaaaa#.", ".#aa##aa#.", ".#a####a#.", ".#aa##aa#.", "..#aaaa#..", "..#aaaa#..", "...#aa#...", "....##....", ".........."],
  mender: ["...####...", "...#aa#...", ".###aa###.", ".#aaaaaa#.", ".#aaaaaa#.", ".###aa###.", "...#aa#...", "...####...", "..#....#..", "..######.."],
  drone: ["#........#", ".#......#.", "..######..", ".#aaaaaa#.", ".#a#aa#a#.", ".#aaaaaa#.", "..######..", ".#.#..#.#.", "#........#", ".........."],
  decoy: ["..######..", ".#......#.", "#..####..#", "#.#aaaa#.#", "#.#a##a#.#", "#.#aaaa#.#", "#..####..#", ".#......#.", "..######..", "....##...."],
}

export function automatonTexture(kind: string): Texture {
  return cached(`auto:${kind}`, () => {
    const art = AUTO_ART[kind] ?? AUTO_ART.turret
    const p = new Pix(art[0].length, art.length)
    art.forEach((row, y) => [...row].forEach((ch, x) => ch !== "." && p.set(x, y, ch === "a" ? C.ACC : C.PAPER)))
    return outline(p)
  })
}

export function glyphTexture(name: string, color: "paper" | "accent" | "ink" = "paper"): Texture {
  return cached(`gl:${name}:${color}`, () => {
    const g = GLYPHS[name] ?? GLYPHS.veiled
    const w = Math.max(...g.map((r) => r.length))
    const p = new Pix(w, g.length)
    const c: Col = color === "paper" ? C.PAPER : color === "accent" ? C.ACC : C.INK
    g.forEach((row, y) => [...row].forEach((ch, x) => ch === "#" && p.set(x, y, c)))
    return p
  })
}

export function doorTexture(type: string, veiled: boolean, seed: number): Texture {
  return cached(`door:${type}:${veiled}:${seed % 7}`, () => {
    const w = 26
    const h = 36
    const p = new Pix(w, h)
    const rng = new Rng(seed)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const cx = x + 0.5 - w / 2
        const archTop = 11
        const inside = Math.abs(cx) < w / 2 - 1 && (y > archTop || Math.hypot(cx, y - archTop) < w / 2 - 1)
        const frame = Math.abs(cx) < w / 2 && (y > archTop || Math.hypot(cx, y - archTop) < w / 2) && !inside
        if (frame) p.set(x, y, C.PAPER)
        else if (inside) {
          const inner = Math.abs(cx) < w / 2 - 3 && (y > archTop || Math.hypot(cx, y - archTop) < w / 2 - 3)
          if (!inner) p.set(x, y, (x + y) % 2 ? C.PAPER : C.SHADOW)
          else p.set(x, y, veiled ? ((x * 7 + y * 3 + rng.int(0, 1)) % 5 === 0 ? C.DIM : C.INK) : C.INK)
        }
      }
    if (type === "boss" || type === "elite") {
      for (let i = 0; i < 5; i++) {
        p.set(w / 2 - 3 + i + (i > 2 ? 1 : 0), 1, C.ACC)
      }
    }
    return p
  })
}
