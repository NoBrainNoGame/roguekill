import { Texture } from "pixi.js"
import { effectIconCells, type IconCell, potionShape } from "./effectIcons"
import { Rng } from "../engine/rng"
import { C, type Col, Pix, type Prob, creaturePix, creatureSprite, outline, passiveObjectPix } from "./pixcore"
export { C, Pix }
import type { Terrain } from "../game/types"
import { shipPix } from "./ships"
import { ASPECT_ART, ASPECT_GLYPHS } from "./aspectArt"
export { shipPix as heroPix }
import { INK, MECH, MECH_DIM, PAPER, SHADOW, TERRAIN, TERRAIN_DIM, palette } from "./palette"

function toTexture(p: Pix): Texture {
  const cv = document.createElement("canvas")
  cv.width = p.w
  cv.height = p.h
  const ctx = cv.getContext("2d")!
  const img = ctx.createImageData(p.w, p.h)
  const cols = [0, INK, PAPER, palette.accent, palette.accentDim, SHADOW, MECH, MECH_DIM, TERRAIN, TERRAIN_DIM]
  for (let i = 0; i < p.data.length; i++) {
    const c = p.data[i]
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
  let stern = 0
  for (let y = 0; y < p.h; y++)
    for (let x = Math.floor(p.w / 2) - 2; x <= Math.floor(p.w / 2) + 1; x++) if (![0, C.INK, C.SHADOW].includes(p.data[y * p.w + x])) stern = y + 1 - p.h / 2
  sterns.set(tex, stern)
  return tex
}

const sterns = new WeakMap<Texture, number>()

/** Distance from the centre of a ship texture to the back of its hull, in texture pixels. */
export const sternOf = (tex: Texture): number => sterns.get(tex) || tex.height * 0.36

const cache = new Map<string, Texture>()
export function cached(k: string, make: () => Pix): Texture {
  const full = `${k}|${palette.accent}`
  let t = cache.get(full)
  if (!t) {
    t = toTexture(make())
    cache.set(full, t)
  }
  return t
}

export function heroTexture(seed: number, aspects: string[]): Texture {
  return cached(`hero:${seed}:${aspects.join(",")}`, () => shipPix(seed, aspects))
}

export function speciesTexture(sp: { id?: string; sprite: number; body: number; tier: string; behaviors: string[]; traits: string[] }, invert = false): Texture {
  if (sp.id === "core") return automatonTexture("core", true)
  if (sp.id === "mine") return automatonTexture("mine", true)
  const make = () => creatureSprite({ seed: sp.sprite, body: sp.body, tier: sp.tier as "normal", behaviors: sp.behaviors, traits: sp.traits })
  return cached(`sp:${sp.sprite}:${sp.body}:${sp.tier}:${sp.behaviors.join(",")}:${sp.traits.join(",")}${invert ? ":inv" : ""}`, () => (invert ? invertPix(make()) : make()))
}

function invertPix(p: Pix): Pix {
  const swap: Record<number, number> = { [C.INK]: C.PAPER, [C.PAPER]: C.INK, [C.SHADOW]: C.PAPER, [C.TDIM]: C.INK }
  for (let i = 0; i < p.data.length; i++) p.data[i] = swap[p.data[i]] ?? p.data[i]
  return p
}

export function creatureTexture(seed: number, size: number, body: number, kind: "enemy" | "hero" | "boss"): Texture {
  return cached(`cr:${seed}:${size}:${body}:${kind}`, () => {
    if (kind === "hero") return creaturePix(seed, size, [1, 4, 1, 3][seed % 4], C.ACC, C.INK)
    if (kind === "boss") return creaturePix(seed, size, body, C.PAPER, C.INK)
    return creaturePix(seed, size, body, C.PAPER, C.INK)
  })
}

const MOTIF: Record<string, Prob> = {
  gravitics: (x, y, s) => {
    const d = Math.hypot(x, y - s / 2)
    return d > s * 0.22 && d < s * 0.42 ? 0.95 : 0.05
  },
  plasma: (x, y, s) => (y > s * 0.15 && x < (y / s) * s * 0.42 ? 0.8 : 0.03),
  refraction: (x, y, s) => (x + Math.abs(y - s / 2) < s * 0.45 ? 0.85 : 0.02),
  rift: (x, y, s) => (Math.abs(Math.sin((y + x * 1.5) / 2.2)) > 0.6 && x < s * 0.45 ? 0.85 : 0.05),
  fission: (x, y, s) => (x < s * 0.45 ? 0.45 : 0),
  chrono: (x, y, s) => (Math.floor(Math.hypot(x, y - s / 2)) % 3 === 1 ? 0.9 : 0.05),
  psionics: (x, y, s) => (Math.abs(y - s / 2) < s * 0.3 - x * 0.45 ? (Math.hypot(x, y - s / 2) < s * 0.15 ? 0.1 : 0.9) : 0.02),
  predation: (x, y, s) => (y > s * 0.3 && y < s * 0.7 && x < s * 0.45 ? (y > s * 0.45 && y < s * 0.55 ? 0.05 : 0.9) : 0.05),
  neutral: (x, y, s) => (x < s * 0.12 || Math.abs(y - s * 0.4) < s * 0.08 ? 0.9 : 0.05),
  robotics: (x, y, s) => {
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

export function cardIconTexture(seed: number, aspect: string, effects: string[] = [], targetKind?: string, range?: number | [number, number], radius?: number): Texture {
  return cached(`ci:${seed}:${aspect}:${effects.join(",")}:${targetKind ?? ""}:${range ?? ""}:${radius ?? ""}`, () => {
    if (!effects.length && !targetKind) {
      let p = iconPix(seed, 14, aspect, C.PAPER, 0.18)
      for (let k = 1; aspect === "neutral" && k < 6 && filled(p) < 30; k++) p = iconPix(seed + k * 7919, 14, aspect, C.PAPER, 0.18)
      return outline(p)
    }
    const p = new Pix(14, 14)
    for (const c of effectIconCells(seed, aspect, effects, targetKind, 14, range, radius)) p.set(c.x, c.y, CELL_COL[c.c])
    return outline(p)
  })
}

export function cardIcon(card: { icon: number; tpl?: string; aspect: string; effects: { k: string; auto?: string }[]; target: { kind: string; range?: number | [number, number]; radius?: number } }): Texture {
  if ((card.tpl === "ulti" || card.effects.some((e) => e.k === "ulti")) && card.aspect !== "neutral") return aspectIconTexture(card.aspect)
  return cardIconTexture(card.icon, card.aspect, card.effects.map((e) => (e.k === "summon" && e.auto === "condenser" ? "summon:condenser" : e.k)), card.target.kind, card.target.range, card.target.radius)
}


export function passiveTexture(seed: number, trigger?: string, effect?: { k: string; stat?: string }, noun?: string): Texture {
  return cached(`ri:${seed}:${trigger ?? ""}:${effect?.k ?? ""}:${noun ?? ""}`, () => passiveObjectPix(seed, noun, trigger ?? "", effect?.k ?? ""))
}

export function passiveTex(r: { icon: number; trigger: string; effect: { k: string; stat?: string }; name?: { en: string } }): Texture {
  return passiveTexture(r.icon, r.trigger, r.effect as { k: string; stat?: string }, r.name?.en)
}

const CONS_ART: Record<string, string[]> = {
  bomb: ["...###...", "...#+#.#.", "..#####.#", ".#ooooo##", "#o#####o#", "#o#+#+#o#", "#o#####o#", "#o#+#+#o#", "#o#####o#", ".#ooooo#.", "..#####.."],
  round: ["...###...", "....#....", "..#####..", "..#lll#..", "..#lll#..", "..#lll#..", "..#lll#..", "..#lll#..", "..#####..", "...#o#...", "....#...."],
  tall: ["...###...", "..#####..", ".#ooooo#.", ".#lllll#.", ".#ooooo#.", ".#lllll#.", ".#ooooo#.", ".#lllll#.", ".#ooooo#.", "..#####..", "...#.#..."],
  square: ["..+++++..", ".+.....+.", "+..###..+", "..#lll#..", ".#######.", ".#o###o#.", ".#lllll#.", ".#lllll#.", ".#o###o#.", ".#######.", "..#...#.."],
  vial: ["....#....", "...###...", "..#ooo#..", "..#lll#..", ".#lllll#.", ".#lllll#.", ".#lllll#.", ".#lllll#.", "..#lll#..", "..#ooo#..", "...###..."],
}

export function potionTexture(seed: number, effects?: string[], targetKind?: string): Texture {
  return cached(`po:${seed}:${effects?.join(",") ?? ""}:${targetKind ?? ""}`, () => {
    const rng = new Rng(seed)
    const shape = effects ? potionShape(effects, targetKind) : "vial"
    const art = CONS_ART[shape]
    const p = new Pix(9, 11)
    const level = rng.int(4, 8)
    const flip = rng.chance(0.5)
    art.forEach((row, y) =>
      [...row].forEach((ch, x0) => {
        const x = flip ? 8 - x0 : x0
        if (ch === "#") p.set(x, y, C.PAPER)
        else if (ch === "o") p.set(x, y, C.SHADOW)
        else if (ch === "+") p.set(x, y, C.ACC)
        else if (ch === "l") p.set(x, y, y >= 11 - level ? (rng.chance(0.12) ? C.PAPER : C.ACC) : C.SHADOW)
      }),
    )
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

const HOLE_Y = 1.15
const holeD = (x: number, y: number) => {
  const dx = x + 0.5 - HEX_W / 2
  const dy = (y + 0.5 - HEX_H / 2) * HOLE_Y
  return { d: Math.hypot(dx, dy), ang: Math.atan2(dy, dx) }
}

function holePix(v: number, core: number, bare = false): Pix {
  const p = new Pix(HEX_W, HEX_H)
  for (let y = 0; y < HEX_H; y++)
    for (let x = 0; x < HEX_W; x++) {
      if (!inMask(x, y)) continue
      if (bare && holeD(x, y).d > 10) continue
      if (isEdge(x, y)) {
        if (bare) continue
        if ((x + y) % 3 === 0) p.set(x, y, C.TDIM)
        continue
      }
      const { d, ang } = holeD(x, y)
      const swirl = Math.sin(ang * 3 - d * 1.1 + v * 1.6)
      if (d < core) p.set(x, y, C.INK)
      else if (d < core + 1.2) p.set(x, y, swirl > -0.5 ? C.PAPER : C.TER)
      else if (d < core + 3 && swirl > 0) p.set(x, y, C.TER)
      else if (d < 11 && swirl > 0.5) p.set(x, y, (x + y) % 2 === 0 ? C.TDIM : C.SHADOW)
      else if (d > 9 && (x * 3 + y * 5) % 4 === 0) p.set(x, y, C.SHADOW)
    }
  return p
}

export const RIFT_FRAMES = 8
const RIFT_CORE = 5.4

function riftPix(pair: number, frame: number): Pix {
  const p = holePix(pair, RIFT_CORE)
  const ph = frame / RIFT_FRAMES
  for (let y = 0; y < HEX_H; y++)
    for (let x = 0; x < HEX_W; x++) {
      if (!inMask(x, y)) continue
      const { d, ang } = holeD(x, y)
      if (d >= RIFT_CORE) continue
      let c: Col | 0 = 0
      if (pair === 0) {
        const w = (d / 1.8 - ph + 4) % 1
        if (w < 0.35) c = d < 2 ? C.PAPER : C.TER
      } else if (pair === 1) {
        if (Math.sin(ang * 3 - d * 1.3 + ph * Math.PI * 2) > 0.55) c = d < 2.5 ? C.PAPER : C.TER
      } else {
        const lag = (ph * Math.PI * 2 - ang + Math.PI * 4) % (Math.PI * 2)
        if (lag < 0.5) c = C.PAPER
        else if (lag < 1.4) c = C.TER
        else if (lag < 2.2 && (x + y) % 2 === 0) c = C.TDIM
      }
      if (c) p.set(x, y, c)
    }
  return p
}

export function riftTexture(pair: number, frame: number): Texture {
  return cached(`rift:${pair % 3}:${frame % RIFT_FRAMES}`, () => riftPix(pair % 3, frame % RIFT_FRAMES))
}

export const PLASMA_FRAMES = 6

export function tileTexture(t: Terrain, deco: number, bare = false, frame = 0): Texture {
  const v = deco % 4
  const fr = t === "plasma" ? frame % PLASMA_FRAMES : 0
  return cached(`tile:${t}:${v}:${bare}:${fr}`, () => {
    const p = new Pix(HEX_W, HEX_H)
    const rng = new Rng(deco * 31 + 7)
    if (t === "void") return bare ? outline(holePix(v, 4.2, true)) : holePix(v, 6.4)
    if (t === "rift") return riftPix(v % 3, 0)
    if (!bare) for (let y = 0; y < HEX_H; y++)
      for (let x = 0; x < HEX_W; x++) {
        if (!inMask(x, y)) continue
        if (isEdge(x, y)) p.set(x, y, (x + y) % 2 === 0 ? C.PAPER : C.SHADOW)
        else p.set(x, y, C.INK)
      }
    if (!bare) for (let i = 0; i < 2 + v; i++) {
      const x = rng.int(4, HEX_W - 5)
      const y = rng.int(5, HEX_H - 6)
      p.set(x, y, C.SHADOW)
    }
    const cx = HEX_W / 2
    const cy = HEX_H / 2
    if (t === "rock") {
      const R = 9 + (v % 2) * 0.6
      const L = [-0.55, -0.62, 0.56]
      const tilt = (v - 1.5) * 0.35
      for (let y = 0; y < HEX_H; y++)
        for (let x = 0; x < HEX_W; x++) {
          const dx = (x + 0.5 - cx) / R
          const dy = ((y + 0.5 - cy) * 1.1) / R
          const r2 = dx * dx + dy * dy
          if (r2 > 1) continue
          const nz = Math.sqrt(1 - r2)
          const lit = dx * L[0] + dy * L[1] + nz * L[2]
          if (r2 > 0.8) {
            p.set(x, y, lit > 0.1 ? C.TER : (x + y) % 2 === 0 ? C.TDIM : C.SHADOW)
            continue
          }
          const lat = dy + dx * tilt
          const band = Math.sin(lat * 7 + Math.sin(dx * 4 + v * 1.7) * 1.3 + v) + Math.sin(dx * 3.1 - lat * 2 + v * 2.3) * 0.5
          const k = lit + band * 0.18 + (((x + y) % 2) - 0.5) * 0.12
          p.set(x, y, k > 0.98 ? C.PAPER : k > 0.7 ? C.TER : k > 0.32 ? C.TDIM : k > -0.25 ? C.SHADOW : C.INK)
        }
      if (v === 1 || v === 3)
        for (let a = 0; a < 80; a++) {
          const ang = (a / 80) * Math.PI * 2
          const rx = Math.cos(ang) * (R + 3.5)
          const ry = Math.sin(ang) * (R + 3.5) * 0.28
          const x = Math.round(cx - 0.5 + rx)
          const y = Math.round(cy - 0.5 + ry + rx * tilt * 0.4)
          const front = Math.sin(ang) > 0
          if (!inMask(x, y)) continue
          const behind = Math.hypot((x + 0.5 - cx) / R, ((y + 0.5 - cy) * 1.1) / R) < 1
          if (front || !behind) p.set(x, y, (a % 3 === 0) ? C.TDIM : C.TER)
        }
    }
    if (t === "crystal") {
      for (let y = 0; y < HEX_H; y++)
        for (let x = 0; x < HEX_W; x++) {
          const dx = Math.abs(x + 0.5 - cx)
          const dy = y + 0.5 - cy
          if (dx * 1.6 + Math.abs(dy) < 9) p.set(x, y, dx * 1.6 + Math.abs(dy) > 7.5 ? C.PAPER : dx < 1 || dy < -3 ? C.TER : C.TDIM)
        }
    }
    if (t === "prism") {
      for (let y = 0; y < HEX_H; y++)
        for (let x = 0; x < HEX_W; x++) {
          const dy = y + 0.5 - (cy - 9)
          const dx = x + 0.5 - cx
          const half = dy * 0.6
          if (dy < 0 || dy > 17 || Math.abs(dx) > half) continue
          const edge = Math.abs(dx) > half - 1.3 || dy > 16
          const chk = (x + y) % 2 === 0
          p.set(x, y, edge ? C.PAPER : dx < -0.5 ? (chk ? C.TER : C.TDIM) : dx < 1.5 ? (chk ? C.PAPER : C.TER) : chk ? C.TDIM : C.SHADOW)
        }
      for (let i = 0; i < 8; i++) {
        p.set(Math.round(cx - 0.5 - 10 + i), Math.round(cy + 2 - i * 0.2), C.PAPER)
        p.set(Math.round(cx - 0.5 - 10 + i), Math.round(cy + 3 - i * 0.2), C.TER)
      }
      for (let i = 1; i <= 4; i++) {
        p.set(Math.round(cx + 6 + i), Math.round(cy + 1 - i * 0.9), C.PAPER)
        p.set(Math.round(cx + 6 + i), Math.round(cy + 2), C.PAPER)
        p.set(Math.round(cx + 6 + i), Math.round(cy + 3 + i * 0.9), C.PAPER)
      }
      for (let i = 1; i <= 3; i++) {
        p.set(Math.round(cx + 6 + i), Math.round(cy + 2 - i * 0.9), C.TER)
        p.set(Math.round(cx + 6 + i), Math.round(cy + 4 + i * 0.9), C.TER)
      }
    }
    if (t === "plasma") {
      for (let i = 0; i < 9; i++) {
        const x = rng.int(5, HEX_W - 6)
        const y0 = rng.int(9, HEX_H - 6)
        const base = rng.int(2, 5)
        const ph = rng.int(0, PLASMA_FRAMES - 1)
        const lean = rng.chance(0.5) ? 1 : -1
        const f = (fr + ph) % PLASMA_FRAMES
        const hgt = Math.max(1, base + [0, 1, 1, 0, -1, -1][f])
        const sway = [0, 0, 1, 1, 0, 0][f] * lean
        for (let k = 0; k < hgt; k++) {
          const xx = x + (k >= hgt - 2 && k > 0 ? sway : 0)
          if (!inMask(xx, y0 - k)) continue
          p.set(xx, y0 - k, k === hgt - 1 ? C.PAPER : k === 0 && f % 2 ? C.PAPER : C.TER)
        }
      }
    }
    if (t === "coolant") {
      for (let y = 0; y < HEX_H; y++)
        for (let x = 0; x < HEX_W; x++) {
          if (!inMask(x, y)) continue
          const w = Math.sin((x + y * 0.4 + v * 3) * 0.9)
          if ((y + (x > cx ? 1 : 0)) % 4 === 1 && w > 0.2 && Math.abs(x + 0.5 - cx) < 11) p.set(x, y, w > 0.75 ? C.PAPER : C.TER)
        }
    }
    if (t === "star") {
      for (let y = 0; y < HEX_H; y++)
        for (let x = 0; x < HEX_W; x++) {
          const dx = Math.abs(x + 0.5 - cx)
          const dy = Math.abs(y + 0.5 - cy)
          const d = Math.hypot(dx, dy)
          if (d < 4.2) p.set(x, y, d < 2.6 ? C.PAPER : C.TER)
          else if ((dx < 0.9 && dy < 11) || (dy < 0.9 && dx < 13)) p.set(x, y, C.PAPER)
          else if (Math.abs(dx - dy) < 0.8 && d < 8) p.set(x, y, C.TER)
        }
    }
    if (t === "pulsar") {
      for (let y = 0; y < HEX_H; y++)
        for (let x = 0; x < HEX_W; x++) {
          const d = Math.hypot(x + 0.5 - cx, (y + 0.5 - cy) * 1.15)
          if (d < 3) p.set(x, y, C.PAPER)
          else if (d > 5.2 && d < 6.2) p.set(x, y, C.TER)
          else if (d > 8.4 && d < 9.2 && (x + y) % 2 === 0) p.set(x, y, C.TDIM)
        }
      for (let i = -11; i <= 11; i++) if (Math.abs(i) > 3) p.set(Math.round(cx - 0.5 + i * 0.35), Math.round(cy - 0.5 + i), C.TER)
    }
    if (t === "trap") {
      for (let i = -4; i <= 4; i++) {
        p.set(cx + i, cy + i, C.TDIM)
        p.set(cx + i, cy - i, C.TDIM)
      }
    }
    if (t === "bomb") {
      for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (Math.hypot(x, y) < 4.2) p.set(cx + x, cy + y + 1, Math.hypot(x + 1.5, y + 1.5) < 1.2 ? C.PAPER : C.INK)
      p.set(cx + 1, cy - 4, C.PAPER)
      p.set(cx + 2, cy - 5, C.TER)
    }
    if (t === "spore") {
      for (let y = 0; y < 6; y++) for (let x = -1; x <= 0; x++) p.set(cx + x, cy + 2 - y, C.TER)
      for (const [dx, dy] of [[-3, -3], [-2, -4], [-4, -4], [1, -5], [2, -6], [3, -5]]) p.set(cx + dx, cy + dy, C.PAPER)
      for (let x = -3; x <= 2; x++) p.set(cx + x, cy + 3, C.TDIM)
    }
    if (t === "sanctum") {
      for (let y = 0; y < HEX_H; y++)
        for (let x = 0; x < HEX_W; x++) {
          const dx = x + 0.5 - cx
          const dy = (y + 0.5 - cy) * 1.6
          const d = Math.hypot(dx, dy)
          if (d > 5.4 && d < 6.6) p.set(x, y, dy < 0 ? C.TER : C.TDIM)
          else if (d < 2.4) p.set(x, y, d < 1.2 ? C.PAPER : C.TER)
        }
      for (const side of [-1, 1]) {
        for (let k = 3; k <= 5; k++) p.set(cx - 1 + side * k + (side < 0 ? 0 : 1), cy - 1, C.TDIM)
        for (let px = 0; px < 4; px++)
          for (let py = -3; py <= 1; py++) {
            const x = cx - 1 + side * (8 + px) + (side < 0 ? 0 : 1)
            if (!inMask(x, cy + py)) continue
            p.set(x, cy + py, py === -3 || py === 1 || px === 0 || px === 3 ? C.TER : (px + py) % 2 ? C.TDIM : C.SHADOW)
          }
      }
      for (let k = 1; k <= 4; k++) p.set(cx - 1, cy - 2 - k, k === 4 ? C.PAPER : C.TDIM)
    }
    return p
  })
}

export function overlayTexture(kind: "target" | "danger" | "select" | "path" | "rush" | "range" | "move" | "track" | "affect" | "fall" | "lethal"): Texture {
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
          case "lethal":
            if (edge || inner) p.set(x, y, C.PAPER)
            break
          case "select":
            if (edge || inner) p.set(x, y, C.ACC)
            break
          case "range":
            if (!edge && (x + y) % 4 === 0 && y % 2 === 0) p.set(x, y, C.ACC)
            break
          case "affect":
            if (!edge && (x + y) % 2 === 0) p.set(x, y, C.ACC)
            break
          case "danger":
            if (edge) p.set(x, y, C.PAPER)
            else if ((x + y) % 4 === 0 || (x + y) % 4 === 1) p.set(x, y, C.PAPER)
            break
          case "fall":
            if (edge) p.set(x, y, (x + y) % 3 === 0 ? 0 : C.PAPER)
            else if ((x * 3 + y * 5) % 11 < 2 || Math.abs((x - HEX_W / 2) - (y - HEX_H / 2) * 0.6) < 1) p.set(x, y, C.PAPER)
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
            if (dx + dy < 4.2) p.set(x, y, dx + dy < 2.2 ? C.INK : C.PAPER)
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

export const GLYPHS: Record<string, string[]> = {
  tgAdj: hexGlyph([[1, 0]], [0, 0]),
  aoeArc: hexGlyph([[0, -1], [1, -1], [1, 0]], [0, 0]),
  aoeNova: hexGlyph(RING, [0, 0]),
  aoeBeam: hexGlyph([[1, 0], [2, 0]], [0, 0]),
  aoeBlast: hexGlyph([[0, 0], ...RING], null),
  heart: [".##.##.", "#######", "#######", ".#####.", "..###..", "...#..."],
  block: ["#######", "#.....#", "#.....#", ".#...#.", "..#.#..", "...#..."],
  energy: [".###.", "##.##", "#.#.#", "##.##", ".###."],
  cell: [".##.", "####", "#..#", "####", "#..#", "####"],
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
  sort: ["#....", "##...", "###..", "####.", "#####"],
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
  globe: [".###.", "#.#.#", "#####", "#.#.#", ".###."],
  piano: ["#######", "#.#.#.#", "#.#.#.#", "#######", "#######"],
  note: ["..###", "..#.#", "..#..", "###..", "###.."],
  mute: ["#...#", ".#.#.", "..#..", ".#.#.", "#...#"],
  vibe: ["#.###.#", "#.#.#.#", "#.###.#", "#.###.#", "#.###.#"],
  margin: ["#####", ".....", "..#..", ".###.", "#####"],
  palette: [".###.", "#.#.#", "#####", "##...", ".###."],
  calendar: ["#.#.#", "#####", "#...#", "#.#.#", "#####"],
  book: ["##.##", "#.#.#", "#.#.#", "#.#.#", "##.##"],
  lock: [".###.", "#...#", "#####", "##.##", "#####"],
  flag: ["####.", "#####", "####.", "#....", "#...."],
  trash: [".###.", "#####", ".#.#.", ".#.#.", ".###."],
  dice: ["#####", "#.#.#", "#####", "#.#.#", "#####"],
  dna: [".#..#.", "#....#", "######", "#....#", ".#..#.", "..##..", ".#..#.", "#....#", "######", "#....#", ".#..#."],
  back: ["..#..", ".#...", "#####", ".#...", "..#.."],
}

export const AUTO_ART: Record<string, string[]> = {
  mine: ["....#.....", ".#..#..#..", "..######..", "..#aaaa#..", "###a##a###", "..#a##a#..", "..#aaaa#..", "..######..", ".#..#..#..", "....#....."],
  turret: ["..........", "...####...", "..#aaaa#..", "..#a##a###", "..#aaaa#..", "...####...", "..######..", ".#.#..#.#.", ".########.", ".........."],
  grapple: ["....##....", "...#..#...", "....##....", "....##....", "...####...", "..#aaaa#..", "..#a##a#..", "..######..", ".#......#.", ".########."],
  repulsor: ["..#....#..", ".#..##..#.", "#..#aa#..#", "..#aaaa#..", "..#aaaa#..", "#..#aa#..#", ".#..##..#.", "..#....#..", "...####...", ".########."],
  aegis: [".########.", ".#aaaaaa#.", ".#aa##aa#.", ".#a####a#.", ".#aa##aa#.", "..#aaaa#..", "..#aaaa#..", "...#aa#...", "....##....", ".........."],
  mender: ["...####...", "...#aa#...", ".###aa###.", ".#aaaaaa#.", ".#aaaaaa#.", ".###aa###.", "...#aa#...", "...####...", "..#....#..", "..######.."],
  drone: ["#........#", ".#......#.", "..######..", ".#aaaaaa#.", ".#a#aa#a#.", ".#aaaaaa#.", "..######..", ".#.#..#.#.", "#........#", ".........."],
  decoy: ["..######..", ".#......#.", "#..####..#", "#.#aaaa#.#", "#.#a##a#.#", "#.#aaaa#.#", "#..####..#", ".#......#.", "..######..", "....##...."],
  clone: ["...####...", "..#aaaa#..", "..#a##a#..", "..#aaaa#..", "...####...", "..######..", ".#.#aa#.#.", "...#aa#...", "..#....#..", ".#......#."],
  salamander: ["....#.....", "...###....", "..#aaa#...", ".#a#a#a#..", "..#aaa#.#.", "...#a###..", "..#aaa#...", ".#a#.#a#..", "#a#...#a#.", ".#.....#.."],
  golem: ["..######..", ".#aaaaaa#.", ".#a#aa#a#.", ".#aaaaaa#.", "##aaaaaa##", "#a#aaaa#a#", "#a#aaaa#a#", "..#a##a#..", "..#a##a#..", ".###..###."],
  bramble: ["...####...", "..#aaaa#..", ".#a##aaa#.", "#aa##a##a#", "#aaaaa##a#", "#a##aaaaa#", "#a##a##aa#", ".#aaa##a#.", "..#aaaa#..", ".########."],
  leak: ["....#.....", "...#a#....", "..#aaa#...", ".#aaaaa#..", ".#aa#aa#..", "..#aaa#...", "...###....", ".#.....#..", "#.#.#.#.#.", ".#.#.#.#.."],
  coil: ["..#....#..", "...#..#...", "..######..", "..#aaaa#..", "..######..", "..#aaaa#..", "..######..", "..#aaaa#..", "..######..", ".########."],
  shade: ["...####...", "..#aaaa#..", ".#a#aa#a#.", ".#aaaaaa#.", ".#a####a#.", ".#aaaaaa#.", ".#a#a#a##.", "#.#.#.#.#.", "..........", ".........."],
  singularity: ["..#....#..", "...#..#...", "#..####..#", ".##aaaa##.", "..#a##a#..", "..#a##a#..", ".##aaaa##.", "#..####..#", "...#..#...", "..#....#.."],
  core: ["....##....", "...#aa#...", "..#a##a#..", ".#a#aa#a#.", "#a#aaaa#a#", "#a#aaaa#a#", ".#a#aa#a#.", "..#a##a#..", "...#aa#...", "....##...."],
  seismic: ["....##....", "...#aa#...", "..#aaaa#..", ".##a##a##.", "#a######a#", "..#aaaa#..", "..#a##a#..", "..######..", "#.#....#.#", "##########"],
  condenser: [".....#....#.....", ".....#aaaa#.....", "......#aa#......", "......#aa#......", ".....######.....", "...###aaaa###...", "...#aaaaaaaa#...", "..##aa####aa##..", "..#aa##aa##aa#..", "..#aa#aaaa#aa#..", "..#aa#aaaa#aa#..", "..#aa##aa##aa#..", "..##aa####aa##..", "...#aaaaaaaa#...", "...###aaaa###...", ".....######.....", "................", "................", "................", "................"],
  prism: ["......##......", ".....#aa#.....", ".....#aa#.....", "....#a##a#....", "....#a##a#....", "...#aa##aa#...", "...#a#aa#a#...", "..#aa#aa#aa#..", "..#a#aaaa#a#..", ".#aa#aaaa#aa#.", ".#a#aaaaaa#a#.", "#aa#aaaaaa#aa#", "##############", ".............."],
  relay: ["....#.....", "...#a#....", "..#.#.#...", ".#..#..#..", "....#.....", "...###....", "..#aaa#...", "..#a#a#...", ".#aaaaa#..", ".#######.."],
  totem: ["..######..", "..#a##a#..", "..#aaaa#..", "..######..", "..#a##a#..", "..#aaaa#..", "..######..", "..#aaaa#..", "#.######.#", "##########"],
}

export const ITEM_ART: Record<string, string[]> = {
  chestLid0: ["..##########..",  ".#dddddddddd#.",  "#dddddddddddd#",  "##############"],
  chestBase0: ["##############",  "#dddddd#ddddd#",  "#ddddd##ddddd#",  "#ddddd##ddddd#",  "#dddddddddddd#",  "#dddddddddddd#",  "##############"],
  chestLid1: ["..############..",  ".#a#aaaaaaaa#a#.",  "#aa#aaaaaaaa#aa#",  "#aa#aaa##aaa#aa#",  "################"],
  chestBase1: ["################",  "#aa#aaa##aaa#aa#",  "#aa#aa#..#aa#aa#",  "#aa#aaa##aaa#aa#",  "#aa#aaaaaaaa#aa#",  "#aa#aaaaaaaa#aa#",  "#aa#aaaaaaaa#aa#",  "################"],
  chestLid3: ["....#....##....#....",  "...###..#aa#..###...",  "..################..",  ".#aaaaaaaaaaaaaaaa#.",  "#aa#aaaaaaaaaaaa#aa#",  "#aa#aaaa####aaaa#aa#",  "####################"],
  chestBase3: ["####################",  "#aa#aaa######aaa#aa#",  "#aa#aaa#....#aaa#aa#",  "#aa#aaa#a..a#aaa#aa#",  "#aa#aaa######aaa#aa#",  "#aa#aaaaaaaaaaaa#aa#",  "##d##d##d##d##d##d##",  "#aa#aaaaaaaaaaaa#aa#",  "####################"],
  chestLid2: ["......######......", "..##############..", ".#aaaa#aaaa#aaaa#.", "#aaaaa#a##a#aaaaa#", "#aaaaa#aaaa#aaaaa#", "##################"],
  chestBase2: ["##################", "#aaaaa#....#aaaaa#", "#aaaaa#.aa.#aaaaa#", "#aaaaa######aaaaa#", "#d#aaaaaaaaaaaa#d#", "#d#aaaaaaaaaaaa#d#", "#d#aaaaaaaaaaaa#d#", "##################"],
  chestLid4: ["#....#....##....#....#", "....###..#aa#..###....", "..##################..", ".#aaaaaaaaaaaaaaaaaa#.", "#aa#aaaa#aaaa#aaaa#aa#", "#aa#aaa#d#aa#d#aaa#aa#", "######################"],
  chestBase4: ["######################", "#aa#aaaa######aaaa#aa#", "#aa#aaaa#....#aaaa#aa#", "#aa#aaaa#.aa.#aaaa#aa#", "#aa#aaaa######aaaa#aa#", "#aa#aaaaaaaaaaaaaa#aa#", "#d#d#d#d#d##d#d#d#d#d#", "#aa#aaaaaaaaaaaaaa#aa#", "#aa#aaaaaaaaaaaaaa#aa#", "######################"],
  bag: ["...####...", "..#....#..", "..#....#..", ".########.", "#aaaaaaaa#", "#aa####aa#", "#aaa##aaa#", "#aaaaaaaa#", "#aaaaaaaa#", ".########."],
  key: ["..........", "##########", "#aaaaaaaa#", "#a##aaaaa#", "#a##aaaaa#", "#aaaaaaaa#", "##########", "#........#", "##########", ".........."],
  lantern: ["..........", "#........#", "##......##", ".###..###.", "..##aa##..", "..#aaaa#..", "..#aaaa#..", "...####...", "....##....", "...####..."],
  vial: ["...####...", "..######..", "...#..#...", "...#aa#...", "...#aa#...", "...#aa#...", "...#aa#...", "..######..", "...####...", ".........."],
  mask: ["#........#", ".#.####.#.", "..#aaaa#..", ".#aaaaaa#.", "#a##aa##a#", "#aaaaaaaa#", ".#aaaaaa#.", "..#.##.#..", ".#......#.", "#........#"],
  compass: ["##########", "#........#", "#...a....#", "#...a....#", "#.aaaaa..#", "#...a....#", "#...a....#", "##########", "...#..#...", "..######.."],
  heart: ["..#....#..", ".##.##.#..", "#aa#aa#a#.", "#aaaaaaa#.", "#a#aaa#a#.", ".#aaaaa#..", "..#aaa#...", "...#a#....", "....#.....", ".........."],
  die: ["########..", "#......##.", "#.a..a.#.#", "#......#.#", "#.a..a.#.#", "#......#.#", "#.a..a.##.", "########..", "..........", ".........."],
  chisel: ["........##", ".......###", "......###.", ".....###..", "....###...", "...###....", "..a##.....", ".a........", "a.........", ".........."],
  seal: ["....##....", "...#aa#...", "#########.", ".#aaaaa#..", "..#aaa#...", ".#aa#aa#..", ".#a#.#a#..", "##.....##.", ".........."],
  quiver: ["...####...", "...#aa#...", "...####...", "..######..", "..#aaaa#..", "..######..", "..#aaaa#..", "..######..", "..#aaaa#..", "..######.."],
  pouch: [".#..#..#..", "..#.#.#...", "....#.....", "...####...", "..######..", "..#aaaa#..", "..######..", "..#aaaa#..", "..#aaaa#..", "..######.."],
  powder: ["...####...", "..##..##..", ".#..aa..#.", "#..aaaa..#", "#.aaaaaa.#", "#..aaaa..#", ".#..aa..#.", "..##..##..", "...####...", ".........."],
  anchor: ["....##....", "...#aa#...", "....##....", "..######..", "....aa....", "....aa....", "#...aa...#", "##..aa..##", ".##aaaa##.", "..######.."],
  scrap: [".........", "...##....", "..#aa#.#.", ".#a##a##.", ".#a##aa#.", "..#aa##..", "...##.#..", ".........."],
  bone: ["...###...", "..#aaa#..", ".#a###a#.", "#aa#a#aa#", "#a#aaa#a#", ".#a###a#.", "..#aaa#..", "...###..."],
  ichor: ["....#....", "...#a#...", "..#aaa#..", ".#aaaaa#.", ".#aaaaa#.", ".#aa#aa#.", "..#aaa#..", "...###..."],
  ash: ["...#.....", "..#a#.#..", ".#aaa#a#.", "#aa#aaa#.", "#a#a#aa##", "#aaaaa#a#", ".#######.", "........."],
  dust: ["#...#...#", ".#..#..#.", "..#.a.#..", "###aaa###", "..#.a.#..", ".#..#..#.", "#...#...#", "........."],
}

for (const k of [0, 1, 2, 3, 4]) ITEM_ART[`chestIn${k}`] = ITEM_ART[`chestLid${k}`].map((row, y, all) => (y === all.length - 1 ? row.replace(/[ad]/g, "#") : row.replace(/[ad]/g, (c) => (c === "a" ? "d" : "s"))))

export function itemTexture(kind: string): Texture {
  return cached(`item:${kind}`, () => {
    const art = ITEM_ART[kind] ?? ITEM_ART.scrap
    const w = Math.max(...art.map((r) => r.length))
    const p = new Pix(w, art.length)
    art.forEach((row, y) => [...row].forEach((ch, x) => ch !== "." && p.set(x, y, ch === "a" ? C.ACC : ch === "d" ? C.DIM : ch === "s" ? C.SHADOW : C.PAPER)))
    return outline(p)
  })
}

export function automatonTexture(kind: string, foe = false): Texture {
  return cached(`auto:${kind}:${foe}`, () => {
    const art = AUTO_ART[kind] ?? AUTO_ART.turret
    const p = new Pix(art[0].length, art.length)
    art.forEach((row, y) => [...row].forEach((ch, x) => ch !== "." && p.set(x, y, ch === "a" ? (foe ? C.SHADOW : C.MECH) : C.PAPER)))
    return outline(p)
  })
}

export function glyphTexture(name: string, color: "paper" | "accent" | "ink" | "mech" = "paper"): Texture {
  return cached(`gl:${name}:${color}`, () => {
    const g = GLYPHS[name] ?? GLYPHS.veiled
    const w = Math.max(...g.map((r) => r.length))
    const p = new Pix(w, g.length)
    const c: Col = color === "paper" ? C.PAPER : color === "accent" ? C.ACC : color === "mech" ? C.MECH : C.INK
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

const NEUTRAL_GLYPH = ["...#...", "..#.#..", ".#...#.", "#..#..#", ".#...#.", "..#.#..", "...#..."]

function epx(g: string[]): boolean[][] {
  const h = g.length
  const w = Math.max(...g.map((r) => r.length))
  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && g[y][x] === "#"
  const out = Array.from({ length: h * 2 }, () => Array<boolean>(w * 2).fill(false))
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p = at(x, y)
      const a = at(x, y - 1)
      const b = at(x + 1, y)
      const c = at(x - 1, y)
      const d = at(x, y + 1)
      out[y * 2][x * 2] = c === a && c !== d && a !== b ? a : p
      out[y * 2][x * 2 + 1] = a === b && a !== c && b !== d ? b : p
      out[y * 2 + 1][x * 2] = d === c && d !== b && c !== a ? c : p
      out[y * 2 + 1][x * 2 + 1] = b === d && b !== a && d !== c ? d : p
    }
  return out
}

const ART_COLORS: Record<string, Col> = { P: C.PAPER, A: C.ACC, D: C.DIM, S: C.SHADOW, K: C.INK }

export function aspectIconTexture(aspect: string): Texture {
  const art = ASPECT_ART[aspect]
  const g = ASPECT_GLYPHS[aspect] ?? NEUTRAL_GLYPH
  return cached(`aspicon:${aspect}`, () => {
    if (art) {
      const p = new Pix(art[0].length, art.length)
      art.forEach((row, y) =>
        [...row].forEach((ch, x) => {
          const c = ART_COLORS[ch]
          if (c) p.set(x, y, c)
        }),
      )
      return outline(p)
    }
    const m = epx(g)
    const h = m.length
    const w = m[0].length
    const on = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && m[y][x]
    const p = new Pix(w, h)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (!m[y][x]) continue
        const lit = !on(x, y - 1)
        const shade = !on(x, y + 1)
        p.set(x, y, lit && !shade ? C.PAPER : shade && !lit ? C.DIM : C.ACC)
      }
    return outline(p)
  })
}

export function aspectTexture(aspect: string, dim = false): Texture | null {
  const g = ASPECT_GLYPHS[aspect]
  if (!g) return null
  return cached(`asp:${aspect}:${dim}`, () => {
    const w = Math.max(...g.map((r) => r.length))
    const p = new Pix(w, g.length)
    const c: Col = dim ? C.DIM : C.ACC
    g.forEach((row, y) => [...row].forEach((ch, x) => ch === "#" && p.set(x, y, c)))
    return outline(p)
  })
}
