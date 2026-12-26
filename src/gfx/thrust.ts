import type { Graphics } from "pixi.js"
import { PAPER } from "./palette"

export interface Pt {
  x: number
  y: number
}

export interface Track {
  legs: number
  at: (k: number) => Pt & { ang: number }
}

const CORNER = 0.42
const TURN_STEPS = 10

/** A route through the given points with rounded corners. `at` takes the fraction of the distance travelled. */
export function makeTrack(pts: Pt[]): Track {
  const out: Pt[] = [{ ...pts[0] }]
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i]
    const mix = (o: Pt): Pt => ({ x: p.x + (o.x - p.x) * CORNER, y: p.y + (o.y - p.y) * CORNER })
    const a = mix(pts[i - 1])
    const b = mix(pts[i + 1])
    for (let s = 0; s <= TURN_STEPS; s++) {
      const t = s / TURN_STEPS
      const u = 1 - t
      out.push({ x: u * u * a.x + 2 * u * t * p.x + t * t * b.x, y: u * u * a.y + 2 * u * t * p.y + t * t * b.y })
    }
  }
  out.push({ ...pts[pts.length - 1] })
  const sums = [0]
  for (let i = 1; i < out.length; i++) sums.push(sums[i - 1] + Math.hypot(out[i].x - out[i - 1].x, out[i].y - out[i - 1].y))
  const total = sums[sums.length - 1]
  const pos = (d: number): Pt => {
    const x = Math.max(0, Math.min(total, d))
    let i = 1
    while (i < sums.length - 1 && sums[i] < x) i++
    const len = sums[i] - sums[i - 1] || 1
    const f = (x - sums[i - 1]) / len
    return { x: out[i - 1].x + (out[i].x - out[i - 1].x) * f, y: out[i - 1].y + (out[i].y - out[i - 1].y) * f }
  }
  return {
    legs: pts.length - 1,
    at: (k) => {
      const d = k * total
      const a = pos(d - 3)
      const b = pos(d + 3)
      return { ...pos(d), ang: Math.atan2(b.y - a.y, b.x - a.x) }
    },
  }
}

const RAMP = 0.5

/** Duration of a trip of `legs` cells at `cell` ms per cell once at full speed. */
export const tripMs = (legs: number, cell: number): number => (legs + 2 * RAMP) * cell

/** Constant acceleration over half a cell, constant speed, then constant braking over half a cell. */
export function cruise(t: number, legs: number): { k: number; thrust: number } {
  const T = legs + 2 * RAMP
  const x = Math.max(0, Math.min(1, t)) * T
  const ramp = 2 * RAMP
  if (x < ramp) return { k: (x * x) / (2 * ramp) / legs, thrust: 1 }
  if (x > T - ramp) return { k: 1 - (T - x) ** 2 / (2 * ramp) / legs, thrust: -1 }
  return { k: (x - RAMP) / legs, thrust: 0.6 }
}

export interface JetShip {
  x: number
  y: number
  rot: number
  prevRot?: number
  half: number
  stern: number
  wide: number
  thrust: number
  power: number
  color: number
  clock: number
}

interface Puff extends Pt {
  vx: number
  vy: number
  age: number
  life: number
  size: number
  color: number
}

const SPIN_MIN = 1.6
const PUFF_EVERY = 0.028

/** Main engine flames and manoeuvring jets of every ship, drawn as pixels under the ships. */
export class Jets {
  private puffs: Puff[] = []
  private dirty = false

  constructor(private g: Graphics) {}

  private px(x: number, y: number, size: number, color: number, alpha = 1): void {
    this.g.rect(Math.round((x - size / 2) / 2) * 2, Math.round((y - size / 2) / 2) * 2, size, size).fill({ color, alpha })
  }

  private puff(x: number, y: number, a: number, speed: number, life: number, size: number, color: number): void {
    const d = a + (Math.random() - 0.5) * 0.5
    const v = speed * (0.7 + Math.random() * 0.6)
    this.puffs.push({ x, y, vx: Math.cos(d) * v, vy: Math.sin(d) * v, age: 0, life, size, color })
  }

  tick(dt: number, ships: Iterable<JetShip>): void {
    if (this.g.destroyed) return
    if (this.dirty) this.g.clear()
    this.dirty = false
    for (const s of ships) {
      const spin = s.prevRot === undefined || dt <= 0 ? 0 : Math.atan2(Math.sin(s.rot - s.prevRot), Math.cos(s.rot - s.prevRot)) / dt
      s.prevRot = s.rot
      s.power += (Math.max(0, s.thrust) - s.power) * (1 - Math.exp(-dt / 0.035))
      if (s.power < 0.03) s.power = 0
      const fwd = { x: Math.sin(s.rot), y: -Math.cos(s.rot) }
      const side = { x: Math.cos(s.rot), y: Math.sin(s.rot) }
      const local = (f: number, r: number): Pt => ({ x: s.x + fwd.x * f + side.x * r, y: s.y + fwd.y * f + side.y * r })
      const back = Math.atan2(-fwd.y, -fwd.x)
      s.clock += dt
      const emit = s.clock >= PUFF_EVERY
      if (emit) s.clock = 0
      if (s.power > 0) {
        this.dirty = true
        const len = (10 + 16 * s.power) * (0.8 + Math.random() * 0.4)
        for (let d = 0; d < len; d += 2) {
          const q = d / len
          const w = (1 - q) * s.wide * (0.6 + 0.4 * s.power)
          for (let r = -w; r <= w; r += 2) {
            const p = local(-s.stern - d, r)
            this.px(p.x, p.y, 2, q < 0.4 && Math.abs(r) < w * 0.6 + 1 ? PAPER : s.color, q > 0.7 ? 0.6 : 1)
          }
        }
        if (emit) {
          const p = local(-s.stern - len * 0.7, (Math.random() - 0.5) * s.wide)
          this.puff(p.x, p.y, back, 30, 0.28, 2, s.color)
        }
      }
      if (!emit) continue
      if (s.thrust < 0)
        for (const r of [-1, 1]) {
          const p = local(s.half * 0.6, r * s.half * 0.6)
          this.puff(p.x, p.y, back + Math.PI - r * -0.5, 70, 0.16, 2, PAPER)
        }
      if (Math.abs(spin) > SPIN_MIN) {
        const dir = Math.sign(spin)
        const nose = local(s.half * 0.7, -dir * s.half * 0.35)
        const tail = local(-s.half * 0.7, dir * s.half * 0.35)
        const right = Math.atan2(side.y, side.x)
        for (let i = 0; i < 2; i++) {
          this.puff(nose.x, nose.y, dir > 0 ? right + Math.PI : right, 80, 0.2, 2, PAPER)
          this.puff(tail.x, tail.y, dir > 0 ? right : right + Math.PI, 80, 0.2, 2, PAPER)
        }
      }
    }
    if (!this.puffs.length) return
    this.dirty = true
    this.puffs = this.puffs.filter((p) => (p.age += dt) < p.life)
    for (const p of this.puffs) {
      p.x += p.vx * dt
      p.y += p.vy * dt
      this.px(p.x, p.y, p.size, p.color, 1 - p.age / p.life)
    }
  }
}
