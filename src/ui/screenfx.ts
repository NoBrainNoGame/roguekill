import { ColorMatrixFilter, Container, Graphics } from "pixi.js"
import { G, W } from "../engine/services"

let layer: Container | null = null
let rainbow: ColorMatrixFilter | null = null
let rainbowUntil = 0
let rainbowSticky = false
let ticking = false

interface Particle {
  g: Graphics
  vx: number
  vy: number
  life: number
  max: number
  wobble: number
}

const particles: Particle[] = []
const flashes: { g: Graphics; t0: number; ms: number; a: number }[] = []

function fxLayer(): Container {
  if (!layer || layer.destroyed) {
    layer = new Container()
    layer.eventMode = "none"
    G.world.addChild(layer)
  }
  if (layer.parent && layer.parent.children[layer.parent.children.length - 1] !== layer) layer.parent.addChild(layer)
  ensureTicker()
  return layer
}

function ensureTicker(): void {
  if (ticking) return
  ticking = true
  let last = performance.now()
  G.app.ticker.add(() => {
    const now = performance.now()
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    for (const f of [...flashes]) {
      const k = (now - f.t0) / f.ms
      if (k >= 1 || f.g.destroyed) {
        if (!f.g.destroyed) f.g.destroy()
        flashes.splice(flashes.indexOf(f), 1)
      } else f.g.alpha = f.a * (1 - k) * (1 - k)
    }
    for (const p of [...particles]) {
      p.life += dt
      if (p.life >= p.max || p.g.destroyed) {
        if (!p.g.destroyed) p.g.destroy()
        particles.splice(particles.indexOf(p), 1)
        continue
      }
      p.g.x += (p.vx + Math.sin(p.life * 9 + p.wobble) * 12) * dt
      p.g.y += p.vy * dt
      const k = p.life / p.max
      p.g.alpha = k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8
      p.g.scale.set(1 + k * 0.3)
    }
    tickRainbow(now)
  })
}

function tickRainbow(now: number): void {
  const on = rainbowSticky || now < rainbowUntil
  if (!on) {
    if (rainbow && G.scenes.filters) {
      G.scenes.filters = (G.scenes.filters as unknown as ColorMatrixFilter[]).filter((f) => f !== rainbow)
      rainbow = null
    }
    return
  }
  if (!rainbow) {
    rainbow = new ColorMatrixFilter()
    const cur = (G.scenes.filters as unknown as ColorMatrixFilter[] | null) ?? []
    G.scenes.filters = [...cur, rainbow]
  }
  rainbow.hue((now / 6) % 360, false)
}

export function screenFlash(color: number, alpha = 0.35, ms = 380): void {
  const l = fxLayer()
  const g = new Graphics()
  g.rect(-200, -200, W + 400, G.H + 400).fill({ color })
  g.alpha = alpha
  l.addChild(g)
  flashes.push({ g, t0: performance.now(), ms, a: alpha })
}

function spawn(g: Graphics, x: number, y: number, vx: number, vy: number, max: number): void {
  g.position.set(x, y)
  g.alpha = 0
  fxLayer().addChild(g)
  particles.push({ g, vx, vy, life: 0, max, wobble: Math.random() * 6 })
}

export function damageFlash(amount: number): void {
  screenFlash(0xff2a2a, Math.min(0.5, 0.18 + amount / 30), 360)
}

export function healFx(amount: number): void {
  screenFlash(0x3cff78, Math.min(0.32, 0.12 + amount / 50), 450)
  const n = Math.min(18, 6 + amount)
  for (let i = 0; i < n; i++) {
    const s = 3 + Math.floor(Math.random() * 3)
    const g = new Graphics()
    g.rect(-s / 2, -s * 1.5, s, s * 3).fill({ color: 0x3cff78 })
    g.rect(-s * 1.5, -s / 2, s * 3, s).fill({ color: 0x3cff78 })
    spawn(g, 20 + Math.random() * (W - 40), G.H * (0.25 + Math.random() * 0.6), (Math.random() - 0.5) * 10, -30 - Math.random() * 40, 0.9 + Math.random() * 0.6)
  }
}

export function burnFx(amount: number): void {
  screenFlash(0xff8a1a, Math.min(0.38, 0.14 + amount / 30), 420)
  const n = Math.min(26, 10 + amount * 2)
  for (let i = 0; i < n; i++) {
    const left = i % 2 === 0
    const h = 10 + Math.random() * 18
    const w = h * 0.55
    const g = new Graphics()
    g.poly([0, -h, w / 2, 0, -w / 2, 0]).fill({ color: Math.random() < 0.5 ? 0xff8a1a : 0xffd23a })
    g.poly([0, -h * 0.55, w / 4, 0, -w / 4, 0]).fill({ color: 0xfff0a0 })
    const x = left ? Math.random() * 26 : W - Math.random() * 26
    spawn(g, x, G.H * (0.35 + Math.random() * 0.65), left ? 8 : -8, -60 - Math.random() * 60, 0.7 + Math.random() * 0.5)
  }
}

export function rainbowPulse(ms: number): void {
  fxLayer()
  rainbowUntil = Math.max(rainbowUntil, performance.now() + ms)
}

export function setRainbow(on: boolean): void {
  fxLayer()
  rainbowSticky = on
}
