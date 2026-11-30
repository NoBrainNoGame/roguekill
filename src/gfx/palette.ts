export const INK = 0x07070b
export const PAPER = 0xe9e5d9
export const SHADOW = 0x22212a

export const palette = {
  accent: 0xff4fa0,
  accentDim: 0x4a1830,
  hue: 0.9,
}

function hsl(h: number, s: number, l: number): number {
  const k = (n: number) => (n + h * 12) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return (Math.round(f(0) * 255) << 16) | (Math.round(f(8) * 255) << 8) | Math.round(f(4) * 255)
}

let listeners: (() => void)[] = []
export function onAccentChange(cb: () => void): () => void {
  listeners.push(cb)
  return () => {
    listeners = listeners.filter((l) => l !== cb)
  }
}

export function setAccentHue(h: number): void {
  if (Math.abs(h - palette.hue) < 1e-6) return
  palette.hue = h
  palette.accent = hsl(h, 0.95, 0.62)
  palette.accentDim = hsl(h, 0.6, 0.2)
  if (typeof document !== "undefined") document.documentElement.style.setProperty("--acc", "#" + palette.accent.toString(16).padStart(6, "0"))
  for (const l of listeners) l()
}

export const cssColor = (c: number) => "#" + c.toString(16).padStart(6, "0")
setAccentHue(0.0)
