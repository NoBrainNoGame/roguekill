import { Rng } from "../engine/rng"
import { C, type Col, Pix, outline } from "./pixcore"

const N = 16
const enum M {
  None,
  Hull,
  Wing,
  Pod,
  Engine,
  Flame,
  Cockpit,
  Glow,
  Ink,
  Accent,
  Dim,
  Shadow,
}

type Frame = "dart" | "saucer" | "heavy" | "delta" | "organic" | "twin"

const FRAME: Record<string, Frame> = {
  predation: "dart",
  hemotech: "dart",
  ballistics: "dart",
  ionics: "dart",
  gravitics: "saucer",
  psionics: "saucer",
  frequency: "saucer",
  robotics: "heavy",
  tectonics: "heavy",
  terraforming: "heavy",
  fission: "heavy",
  stealth: "delta",
  refraction: "delta",
  cryogenics: "delta",
  chrono: "delta",
  biotech: "organic",
  hydraulics: "organic",
  nanites: "organic",
  plasma: "organic",
  quantum: "twin",
  photonics: "twin",
}

class Grid {
  m: M[][] = Array.from({ length: N }, () => new Array<M>(N).fill(M.None))
  set(x: number, y: number, v: M): void {
    if (x >= 0 && y >= 0 && x < N && y < N) this.m[y][x] = v
  }
  get(x: number, y: number): M {
    return x >= 0 && y >= 0 && x < N && y < N ? this.m[y][x] : M.None
  }
  sym(x: number, y: number, v: M): void {
    this.set(x, y, v)
    this.set(N - 1 - x, y, v)
  }
  symIfEmpty(x: number, y: number, v: M): void {
    if (!this.get(x, y)) this.sym(x, y, v)
  }
  solid(x: number, y: number): boolean {
    const v = this.get(x, y)
    return v !== M.None && v !== M.Flame
  }
}

interface Body {
  nose: number
  tail: number
  hw: (y: number) => number
  wingTop: number
  wingBot: number
  wingSpan: number
  engines: number[]
}

function hullProfile(rng: Rng, frame: Frame): Body {
  switch (frame) {
    case "dart": {
      const nose = rng.int(0, 1)
      const tail = rng.int(12, 13)
      const wingTop = rng.int(6, 8)
      return { nose, tail, hw: (y) => Math.min(y > tail - 3 ? 1 : 2, Math.floor((y - nose) / 2)), wingTop, wingBot: wingTop + rng.int(2, 3), wingSpan: rng.int(5, 7), engines: [6] }
    }
    case "saucer": {
      const cy = rng.int(7, 8)
      const r = rng.int(5, 6)
      return { nose: cy - 3, tail: cy + 3, hw: (y) => Math.round(Math.sqrt(Math.max(0, r * r - ((y - cy) * 1.8) ** 2))) - 1, wingTop: cy - 1, wingBot: cy + 1, wingSpan: 0, engines: [5, 7] }
    }
    case "heavy": {
      const nose = rng.int(2, 3)
      const tail = 13
      const max = rng.int(2, 3)
      return { nose, tail, hw: (y) => (y === nose ? max - 1 : max), wingTop: rng.int(6, 8), wingBot: 12, wingSpan: rng.int(5, 6), engines: [5, 7] }
    }
    case "delta": {
      const nose = rng.int(0, 1)
      const tail = rng.int(12, 13)
      return { nose, tail, hw: (y) => Math.min(6, Math.floor((y - nose) * 0.55)), wingTop: 99, wingBot: -1, wingSpan: 0, engines: [6] }
    }
    case "organic": {
      const cy = rng.int(6, 7)
      return { nose: 1, tail: 13, hw: (y) => Math.max(0, Math.round(2.6 * Math.sin(((y - 0.5) / 13.5) * Math.PI) + (y > cy ? -0.2 : 0.3))), wingTop: cy + 1, wingBot: cy + 4, wingSpan: rng.int(5, 6), engines: [7] }
    }
    case "twin": {
      return { nose: 1, tail: 13, hw: (y) => (y < 4 ? 0 : 1), wingTop: rng.int(6, 7), wingBot: rng.int(9, 10), wingSpan: 6, engines: [7] }
    }
  }
}

function buildFrame(g: Grid, rng: Rng, frame: Frame): Body {
  const b = hullProfile(rng, frame)
  if (frame === "twin") {
    for (let y = b.nose; y <= b.tail; y++) {
      const w = y < 3 ? 0 : 1
      for (let x = 4 - w; x <= 4 + w; x++) g.sym(x, y, M.Hull)
    }
    for (let y = b.wingTop; y <= b.wingBot; y++) for (let x = 5; x <= 7; x++) g.sym(x, y, M.Wing)
    for (let y = b.wingTop - 2; y <= b.wingBot + 1; y++) g.sym(7, y, M.Hull)
    b.engines = [4]
    return b
  }
  for (let y = b.nose; y <= b.tail; y++) {
    const w = Math.max(0, b.hw(y))
    for (let x = 7 - w; x <= 7; x++) g.sym(x, y, M.Hull)
  }
  if (frame === "delta") {
    const cut = rng.int(2, 3)
    for (let y = b.tail - cut + 1; y <= b.tail; y++) for (let x = 7 - (y - (b.tail - cut)) + 1; x <= 7; x++) if (x >= 5) g.sym(x, y, M.None)
    b.engines = [4]
  }
  if (b.wingSpan > 0) {
    const sweep = frame === "dart" ? 1 : frame === "organic" ? 0.5 : 0
    for (let x = 7 - b.wingSpan; x <= 7; x++) {
      const d = 7 - x
      const top = b.wingTop + Math.floor(d * sweep * 0.8)
      const bot = Math.min(14, b.wingBot + Math.floor(d * sweep * 0.5))
      for (let y = top; y <= bot; y++) if (!g.get(x, y)) g.sym(x, y, M.Wing)
    }
  }
  if (frame === "saucer") {
    const cy = Math.round((b.nose + b.tail) / 2)
    for (let x = 0; x <= 7; x++) for (const y of [cy, cy + 1]) if (!g.get(x, y) && x >= 1) g.sym(x, y, M.Wing)
  }
  if (frame === "heavy") {
    for (let y = b.wingTop; y <= b.wingBot; y++) for (let x = 7 - b.wingSpan; x <= 7 - b.wingSpan + 1; x++) g.symIfEmpty(x, y, M.Pod)
    for (let x = 7 - b.wingSpan + 2; x <= 7; x++) for (const y of [b.wingTop + 2, b.wingTop + 3]) g.symIfEmpty(x, y, M.Wing)
  }
  return b
}

function addEngines(g: Grid, b: Body, flame: boolean, big: boolean): void {
  for (const ex of b.engines) {
    let y = N - 1
    while (y > 0 && !g.solid(ex, y)) y--
    if (y >= N - 2) {
      g.sym(ex, y, M.Engine)
      continue
    }
    g.sym(ex, y + 1, M.Engine)
    if (flame) {
      g.sym(ex, y + 2, M.Flame)
      if (big) g.sym(ex, y + 3, M.Flame)
    }
  }
}

function cockpit(g: Grid, b: Body, frame: Frame): number {
  const y = frame === "saucer" ? b.nose + 1 : frame === "heavy" ? b.nose + 1 : b.nose + 3
  g.sym(7, y, M.Cockpit)
  if (frame !== "dart") g.sym(7, y + 1, M.Cockpit)
  return y
}

function signature(g: Grid, rng: Rng, a: string, b: Body, eyeY: number, primary: boolean): void {
  const mid = Math.round((b.nose + b.tail) / 2)
  const edgeX = (y: number) => {
    for (let x = 0; x <= 7; x++) if (g.solid(x, y)) return x
    return 7
  }
  switch (a) {
    case "gravitics": {
      g.sym(7, mid, M.Ink)
      g.sym(7, mid + 1, M.Ink)
      if (primary) for (let x = 0; x <= 2; x++) g.symIfEmpty(x, mid - 2 + x, M.Glow)
      break
    }
    case "plasma":
      if (primary) for (const ex of b.engines) for (let y = 0; y < N; y++) if (g.get(ex, y) === M.Flame) g.symIfEmpty(ex - 1, y, M.Flame)
      g.sym(edgeX(mid), mid, M.Glow)
      break
    case "refraction": {
      const x = edgeX(mid + 1)
      g.sym(x, mid, M.Glow)
      g.sym(x + 1, mid + 1, M.Glow)
      g.symIfEmpty(Math.max(0, x - 1), mid + 1, M.Glow)
      break
    }
    case "fission":
      g.sym(6, mid, M.Glow)
      g.sym(7, mid, M.Glow)
      g.sym(6, mid + 1, M.Accent)
      g.sym(7, mid + 1, M.Glow)
      break
    case "chrono":
      for (let y = N - 1; y >= 2; y--) for (let x = 0; x < N; x++) if (g.solid(x, y - 2) && !g.get(x, y) && primary) g.set(x, y, M.Dim)
      g.sym(7, mid, M.Glow)
      g.sym(6, mid - 1, M.Shadow)
      g.sym(6, mid + 1, M.Shadow)
      break
    case "psionics":
      g.sym(7, eyeY, M.Glow)
      g.sym(6, eyeY, M.Ink)
      if (primary) {
        g.sym(7, eyeY - 1, M.Accent)
        g.sym(7, eyeY + 1, M.Accent)
      }
      break
    case "predation": {
      const y0 = b.nose + 2
      g.symIfEmpty(4, y0, M.Hull)
      g.symIfEmpty(4, y0 - 1, M.Hull)
      g.symIfEmpty(5, y0 - 2, M.Glow)
      g.symIfEmpty(3, y0 + 1, M.Hull)
      break
    }
    case "robotics": {
      const x = edgeX(mid) - 1
      for (let y = mid - 1; y <= mid + 2; y++) g.symIfEmpty(x, y, M.Pod)
      g.symIfEmpty(x, mid - 2, M.Glow)
      g.sym(7, eyeY, M.Glow)
      break
    }
    case "hydraulics":
      for (let x = 1; x <= 7; x += 2) g.symIfEmpty(x, 15, M.Accent)
      g.sym(edgeX(mid + 1), mid + 1, M.Glow)
      break
    case "biotech": {
      const x = edgeX(mid - 1)
      g.symIfEmpty(x - 1, mid - 2, M.Accent)
      g.symIfEmpty(x - 2, mid - 3, M.Glow)
      g.symIfEmpty(x - 1, mid - 3, M.Accent)
      break
    }
    case "hemotech":
      for (let y = b.nose + 5; y <= b.tail - 1; y += 3) if (g.solid(7, y)) g.sym(7, y, M.Ink)
      g.sym(edgeX(mid), mid, M.Ink)
      break
    case "ionics": {
      const x = edgeX(b.wingTop >= 0 && b.wingTop < N ? b.wingTop : mid)
      const y0 = b.wingTop >= 0 && b.wingTop < N ? b.wingTop : mid
      g.symIfEmpty(x, y0 - 1, M.Shadow)
      g.symIfEmpty(x, y0 - 2, M.Shadow)
      g.symIfEmpty(x, y0 - 3, M.Glow)
      g.symIfEmpty(x + 1, y0 - 4, M.Accent)
      break
    }
    case "nanites":
      for (let i = 0; i < 4; i++) {
        const x = rng.int(0, 7)
        const y = rng.int(b.nose, b.tail)
        if (g.solid(x, y)) g.sym(x, y, i % 2 ? M.Shadow : M.Dim)
        else if (primary) g.sym(x, y, M.Accent)
      }
      break
    case "stealth":
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (g.get(x, y) === M.Wing || (g.get(x, y) === M.Hull && ((x < 8 ? x : 15 - x) + y) % 3 === 0)) g.set(x, y, M.Shadow)
      g.sym(7, eyeY, M.Dim)
      break
    case "frequency": {
      const y = b.nose - 1
      g.sym(7, Math.max(0, y), M.Shadow)
      g.sym(6, Math.max(0, y - 1), M.Glow)
      g.sym(5, Math.max(0, y - 1), M.Accent)
      g.sym(5, Math.max(0, y), M.Accent)
      break
    }
    case "terraforming":
      g.sym(6, mid, M.Glow)
      g.sym(5, mid, M.Accent)
      g.sym(6, mid - 1, M.Glow)
      g.sym(edgeX(mid + 2), mid + 2, M.Glow)
      break
    case "quantum":
      for (let y = 0; y < N; y++) for (let x = 1; x < N; x++) if (g.solid(x - 1, y) && !g.get(x, y) && (x + y) % 2 === 0) g.set(x, y, M.Dim)
      g.sym(7, mid, M.Glow)
      break
    case "ballistics": {
      const x = Math.max(3, edgeX(b.wingTop >= 0 && b.wingTop < N ? b.wingTop : mid))
      for (let y = 1; y < (b.wingTop < N ? b.wingTop : mid); y++) g.symIfEmpty(x, y, y === 1 ? M.Glow : M.Shadow)
      break
    }
    case "photonics": {
      const y = Math.max(0, b.nose)
      g.sym(7, y, M.Glow)
      g.sym(6, y + 1, M.Glow)
      g.sym(7, y + 1, M.Accent)
      g.sym(5, y + 2, M.Accent)
      for (let yy = y + 3; yy <= b.tail; yy += 3) if (g.solid(7, yy)) g.sym(7, yy, M.Glow)
      break
    }
    case "tectonics": {
      for (let y = Math.max(0, b.nose - 2); y < b.nose; y++) g.sym(7, y, M.Shadow)
      g.sym(6, b.nose, M.Shadow)
      for (let y = mid; y <= b.tail; y += 3) if (g.solid(7, y)) g.sym(7, y, M.Ink)
      break
    }
    case "cryogenics": {
      for (let x = 0; x <= 7; x++) {
        let y = N - 1
        while (y >= 0 && !g.solid(x, y)) y--
        if (y >= 0 && y < N - 1 && (x + b.tail) % 2 === 0) g.symIfEmpty(x, y + 1, M.Glow)
      }
      break
    }
  }
}

function render(g: Grid): Pix {
  const p = new Pix(N, N)
  const fixed: [M, Col][] = [
    [M.Engine, C.SHADOW],
    [M.Cockpit, C.INK],
    [M.Glow, C.PAPER],
    [M.Ink, C.INK],
    [M.Accent, C.ACC],
    [M.Dim, C.DIM],
    [M.Shadow, C.SHADOW],
  ]
  const fx = new Map(fixed)
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const v = g.get(x, y)
      if (!v) continue
      if (v === M.Flame) {
        const above = g.get(x, y - 1) === M.Flame
        p.set(x, y, above ? C.ACC : C.PAPER)
        continue
      }
      const f = fx.get(v)
      if (f !== undefined) {
        p.set(x, y, f)
        continue
      }
      const below = !g.solid(x, y + 1)
      const above = !g.solid(x, y - 1)
      const mx = x < N / 2 ? x : N - 1 - x
      const side = !g.solid(mx - 1, y)
      let c: Col = C.ACC
      if (v === M.Hull) {
        if (below) c = C.DIM
        else if (above && mx === 7) c = C.PAPER
        else if (mx === 6 && g.solid(5, y) && y < 10) c = C.PAPER
        else if (mx === 7 && !g.solid(6, y) && y < 9) c = C.PAPER
        else if (side && mx < 6) c = C.DIM
      } else if (v === M.Wing || v === M.Pod) {
        if (below) c = C.DIM
        else if (above && side) c = C.PAPER
        else if (side && !above) c = C.DIM
      }
      p.set(x, y, c)
    }
  for (let y = 0; y < N; y++)
    if (g.get(7, y) === M.Cockpit && g.get(7, y - 1) !== M.Cockpit) {
      p.set(7, y, C.PAPER)
      p.set(8, y, C.PAPER)
    }
  return p
}

export function shipPix(seed: number, aspects: string[]): Pix {
  const rng = new Rng(seed)
  const primary = aspects[0] ?? "neutral"
  const frame: Frame = FRAME[primary] ?? (["dart", "delta", "heavy"] as Frame[])[seed % 3]
  const g = new Grid()
  const b = buildFrame(g, rng, frame)
  const eyeY = cockpit(g, b, frame)
  addEngines(g, b, primary !== "stealth", primary === "plasma")
  aspects.forEach((a, i) => signature(g, rng, a, b, eyeY, i === 0))
  return outline(render(g))
}
