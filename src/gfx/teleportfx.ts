import type { Graphics, Texture } from "pixi.js"

interface Mote {
  x: number
  y: number
  dx: number
  dy: number
  delay: number
  loose: boolean
}

const cache = new WeakMap<Texture, Mote[]>()
const LAG = 0.4

/** One mote per drawn pixel of the texture, relative to its centre, with its own drift. */
function motesOf(tex: Texture): Mote[] {
  const known = cache.get(tex)
  if (known) return known
  const out: Mote[] = []
  const ctx = (tex.source.resource as HTMLCanvasElement | undefined)?.getContext?.("2d")
  if (ctx) {
    const { x: fx, y: fy, width: w, height: h } = tex.frame
    const data = ctx.getImageData(fx, fy, w, h).data
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] < 128) continue
        const a = Math.random() * Math.PI * 2
        const reach = 8 + Math.random() * 18
        out.push({ x: x + 0.5 - w / 2, y: y + 0.5 - h / 2, dx: Math.cos(a) * reach, dy: Math.sin(a) * reach, delay: Math.random() * LAG, loose: Math.random() < 0.22 })
      }
  }
  cache.set(tex, out)
  return out
}

/** Fixed pseudo-random value in 0..1 for a slice of the ship. */
const sliceLag = (row: number): number => {
  const v = Math.sin(row * 127.1) * 43758.5453
  return v - Math.floor(v)
}

/**
 * White silhouette of the ship: whole at `k` = 0, gone at `k` = 1. In between it is cut into
 * horizontal slices that shoot off to both sides, while a few pixels break loose.
 */
export function drawVanish(g: Graphics, tex: Texture, k: number, scale: number, rotation: number, alpha = 1): void {
  g.clear()
  const c = Math.cos(rotation)
  const s = Math.sin(rotation)
  for (const m of motesOf(tex)) {
    const x = (m.x * c - m.y * s) * scale
    const y = (m.x * s + m.y * c) * scale
    const row = Math.floor(y / 2)
    const t = Math.max(0, Math.min(1, (k - (m.loose ? m.delay : sliceLag(row) * LAG)) / (1 - LAG)))
    if (t >= 1) continue
    if (m.loose) {
      const size = scale * (1 - t * 0.5)
      g.rect(x + m.dx * t - size / 2, y + m.dy * t - size / 2, size, size)
      continue
    }
    const w = scale * (1 + t * 9)
    const h = scale * (1 - t * 0.75)
    g.rect(x * (1 - t * 0.3) + (row % 2 ? 1 : -1) * t * t * 26 - w / 2, row * 2 + 1 - h / 2, w, h)
  }
  g.fill({ color: 0xffffff, alpha })
}
