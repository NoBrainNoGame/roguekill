import type { IconCell } from "./effectIcons"

export type Ink = IconCell["c"]
type Put = (x: number, y: number, c: Ink) => void

const S = 14
const CX = 7
const CY = 7

function sphere(put: Put, cx: number, cy: number, r: number, squash = 1, bands = 0, seed = 0): void {
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const dx = (x + 0.5 - cx) / r
      const dy = ((y + 0.5 - cy) * squash) / r
      const r2 = dx * dx + dy * dy
      if (r2 > 1) continue
      const nz = Math.sqrt(1 - r2)
      let k = -0.55 * dx - 0.6 * dy + 0.58 * nz
      if (bands) k += Math.sin((dy + dx * 0.25) * bands + seed) * 0.18
      put(x, y, k > 0.78 ? "paper" : k > 0.3 ? "accent" : k > -0.1 ? "dim" : "shadow")
    }
}

function ring(put: Put, cx: number, cy: number, rx: number, ry: number, front: Ink, back: Ink, inside: (x: number, y: number) => boolean): void {
  for (let a = 0; a < 90; a++) {
    const ang = (a / 90) * Math.PI * 2
    const x = Math.round(cx - 0.5 + Math.cos(ang) * rx)
    const y = Math.round(cy - 0.5 + Math.sin(ang) * ry)
    const isFront = Math.sin(ang) > 0
    if (isFront || !inside(x, y)) put(x, y, isFront ? front : back)
  }
}

function planet(put: Put, seed: number): void {
  const r = 4.6
  sphere(put, CX, CY, r, 1, 7, seed)
  ring(put, CX, CY + 0.3, 6.6, 1.8, "paper", "dim", (x, y) => Math.hypot(x + 0.5 - CX, y + 0.5 - CY) < r)
}

function star(put: Put): void {
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const dx = Math.abs(x + 0.5 - CX)
      const dy = Math.abs(y + 0.5 - CY)
      const d = Math.hypot(dx, dy)
      if (d < 2.8) put(x, y, d < 1.6 ? "paper" : "accent")
      else if ((dx < 0.9 && dy < 7) || (dy < 0.9 && dx < 7)) put(x, y, d < 4.5 ? "paper" : "accent")
      else if (Math.abs(dx - dy) < 0.7 && d < 5) put(x, y, "dim")
    }
}

function pulsar(put: Put): void {
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const d = Math.hypot(x + 0.5 - CX, (y + 0.5 - CY) * 1.15)
      if (d < 2) put(x, y, "paper")
      else if (d > 3.6 && d < 4.5) put(x, y, "accent")
      else if (d > 5.6 && d < 6.4 && (x + y) % 2 === 0) put(x, y, "dim")
    }
  for (let i = -7; i <= 7; i++) if (Math.abs(i) > 2) put(Math.round(CX - 0.5 + i * 0.35), Math.round(CY - 0.5 + i), "paper")
}

function blackhole(put: Put, seed: number): void {
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - CX
      const dy = y + 0.5 - CY
      const d = Math.hypot(dx, dy)
      const ang = Math.atan2(dy, dx)
      const sw = Math.sin(ang * 3 - d * 1.2 + seed)
      if (d < 2.6) put(x, y, "ink")
      else if (d < 3.6) put(x, y, sw > -0.5 ? "paper" : "accent")
      else if (d < 5.4 && sw > 0) put(x, y, "accent")
      else if (d < 6.8 && sw > 0.55) put(x, y, "dim")
    }
}

function crystal(put: Put): void {
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - CX
      const dy = y + 0.5 - CY
      const ax = Math.abs(dx)
      const shape = ax * 1.35 + Math.abs(dy - (dy < 0 ? 0 : 0)) * (dy < 0 ? 1.15 : 0.8)
      if (shape > 6.4) continue
      const edge = shape > 5.2
      put(x, y, edge ? "paper" : dx < -0.5 ? (dy < 0 ? "paper" : "accent") : ax < 0.6 ? "paper" : dy < 0 ? "accent" : "dim")
    }
}

function station(put: Put): void {
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - CX
      const dy = (y + 0.5 - CY - 1) * 1.6
      const d = Math.hypot(dx, dy)
      if (d > 3.6 && d < 4.8) put(x, y, dy < 0 ? "accent" : "dim")
      else if (d < 1.8) put(x, y, d < 0.9 ? "paper" : "accent")
    }
  for (const side of [-1, 1])
    for (let px = 0; px < 2; px++)
      for (let py = -2; py <= 1; py++) {
        const x = side < 0 ? px : S - 1 - px
        put(x, CY + 1 + py, py === -2 || py === 1 ? "accent" : (px + py) % 2 ? "dim" : "paper")
      }
  for (const side of [-1, 1]) put(side < 0 ? 2 : S - 3, CY + 1, "dim")
  for (let k = 1; k <= 4; k++) put(CX - 1, CY - k, k === 4 ? "paper" : "dim")
}

function trap(put: Put): void {
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - CX
      const dy = y + 0.5 - 8
      const d = Math.hypot(dx, dy * 1.5)
      if (Math.abs(d - 5.2) < 0.7 && dy > -0.5) put(x, y, dx < 0 ? "paper" : "accent")
      if (Math.abs(d - 5.2) < 0.7 && dy <= -0.5 && dy > -3) put(x, y, "dim")
    }
  for (const x of [2, 4, 6, 8, 10]) {
    put(x, 7, "paper")
    put(x + 1, 6, "paper")
    put(x, 6, "accent")
  }
  for (let x = 3; x <= 10; x++) put(x, 11, x % 2 ? "dim" : "accent")
  put(CX - 1, 12, "shadow")
  put(CX, 12, "shadow")
}

function bomb(put: Put): void {
  sphere(put, CX - 0.5, CY + 1.5, 4.6)
  put(CX + 2, CY - 3, "dim")
  put(CX + 3, CY - 4, "accent")
  put(CX + 4, CY - 5, "paper")
  put(CX + 5, CY - 6, "accent")
  put(CX + 3, CY - 6, "paper")
}

function sprout(put: Put): void {
  for (let y = 5; y <= 11; y++) put(CX - 1, y, y < 8 ? "accent" : "dim")
  for (const [x, y, c] of [[3, 4, "paper"], [4, 3, "paper"], [4, 4, "accent"], [5, 5, "accent"], [2, 3, "accent"], [8, 2, "paper"], [9, 2, "paper"], [9, 3, "accent"], [7, 4, "accent"], [8, 3, "accent"], [10, 1, "accent"]] as [number, number, Ink][]) put(x, y, c)
  for (let x = 3; x <= 10; x++) put(x, 12, x % 3 ? "dim" : "shadow")
}

function coolant(put: Put): void {
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - CX
      const drop = Math.hypot(dx, y + 0.5 - 6) < 3.2 || (y < 6 && y >= 0 && Math.abs(dx) < (y + 0.5) * 0.5)
      if (drop) put(x, y, dx < -0.8 && y < 7 ? "paper" : dx > 1.5 || y > 7 ? "dim" : "accent")
    }
  for (let x = 0; x < S; x++) {
    const w = Math.sin(x * 1.1)
    put(x, w > 0 ? 11 : 12, w > 0.6 ? "paper" : "accent")
    if ((x + 2) % 4 === 0) put(x, 13, "dim")
  }
}

function flames(put: Put, seed: number): void {
  const tongues = [[3, 6], [7, 9], [11, 5], [5, 4], [9, 6]]
  tongues.forEach(([x0, h], i) => {
    for (let k = 0; k < h; k++) {
      const x = x0 + (k > h - 3 ? ((seed + i) % 2 ? 1 : 0) : 0)
      put(x, 12 - k, k === h - 1 ? "paper" : k < 2 ? "dim" : "accent")
      if (k < h - 2) put(x - 1, 12 - k, k < 1 ? "dim" : "accent")
    }
  })
  for (let x = 1; x <= 12; x++) put(x, 13, "dim")
}

function boulder(put: Put, seed: number): void {
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const dx = (x + 0.5 - CX) / 5.6
      const dy = (y + 0.5 - CY - 0.5) / 5
      const r = Math.abs(dx) ** 1.6 + Math.abs(dy) ** 1.6
      if (r > 1) continue
      const k = -0.6 * dx - 0.7 * dy
      put(x, y, k > 0.35 ? "paper" : k > -0.25 ? "accent" : "dim")
    }
  let x = 5 + (seed % 2)
  for (let y = 3; y <= 11; y++) {
    put(x, y, "ink")
    put(x + 1, y, "shadow")
    if (y % 2 === 0) x += y < 7 ? 1 : -1
  }
  for (let k = 1; k <= 3; k++) put(x + 1 + k, 7 + Math.floor(k / 2), "ink")
}

function weakArt(put: Put): void {
  const map = [
    "..............",
    ".....PAAD.....",
    ".....PAAD.....",
    ".....PAAD.....",
    ".....PAAD.....",
    ".....PAAD.....",
    ".....PAAD.....",
    "..PPPPAADDDD..",
    "...PAAAAAAD...",
    "....PAAAAD....",
    ".....PAAD.....",
    "......AD......",
    "..............",
    "..............",
  ]
  const ink: Record<string, Ink> = { P: "paper", A: "accent", D: "dim" }
  map.forEach((row, y) => [...row].forEach((ch, x) => ink[ch] && put(x, y + 1, ink[ch])))
}

function seismic(put: Put): void {
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const d = Math.hypot(x + 0.5 - CX, (y + 0.5 - 12) * 1.3)
      if (y > 12) continue
      if (d < 2.2) put(x, y, "paper")
      else if (Math.abs(d - 4.6) < 0.6) put(x, y, "accent")
      else if (Math.abs(d - 7.4) < 0.6) put(x, y, (x + y) % 2 ? "dim" : "accent")
      else if (Math.abs(d - 10) < 0.5 && (x + y) % 2 === 0) put(x, y, "dim")
    }
  for (let x = 0; x < S; x++) put(x, 13, x % 2 ? "dim" : "shadow")
}

function coin(put: Put): void {
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - CX
      const dy = y + 0.5 - CY
      const d = Math.hypot(dx, dy * 1.1)
      if (d > 5.8) continue
      if (d > 4.6) put(x, y, dx + dy < -1 ? "paper" : dx + dy > 2 ? "dim" : "accent")
      else if (d > 3.8) put(x, y, "dim")
      else put(x, y, dx + dy < -2.5 ? "paper" : "accent")
    }
  for (let y = 4; y <= 9; y++) put(CX - 1, y, "paper")
  put(CX, 4, "paper")
  put(CX - 2, 9, "paper")
  put(CX, 6, "paper")
  put(CX - 2, 7, "paper")
}

function gear(put: Put): void {
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - CX
      const dy = y + 0.5 - CY
      const d = Math.hypot(dx, dy)
      const ang = Math.atan2(dy, dx)
      const tooth = Math.cos(ang * 8) > 0.25 && d < 6.4
      if (d < 1.7 || !(d < 4.6 || tooth)) continue
      const k = -0.6 * dx - 0.6 * dy
      put(x, y, k > 1.2 ? "paper" : k > -1.2 ? "accent" : "dim")
    }
}

function heart(put: Put): void {
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const ax = Math.abs(x + 0.5 - CX)
      const inLobe = Math.hypot(ax - 2.7, y + 0.5 - 5) < 2.9
      const inTip = y + 0.5 >= 5 && ax < 5.5 - (y + 0.5 - 5) * 0.82
      if (!inLobe && !inTip) continue
      const left = x + 0.5 < CX
      const hl = Math.hypot(x + 0.5 - (CX - 3.2), y + 0.5 - 4.2) < 1.2
      put(x, y, hl ? "paper" : left ? "accent" : y > 7 ? "dim" : "accent")
    }
}

function skull(put: Put): void {
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - CX
      const ax = Math.abs(dx)
      const head = Math.hypot(dx, (y + 0.5 - 5.5) * 1.05) < 4.8
      const jaw = y >= 9 && y <= 11 && ax < 3
      if (!head && !jaw) continue
      if (head && Math.hypot(ax - 2, y + 0.5 - 6) < 1.25) {
        put(x, y, "ink")
        continue
      }
      if (jaw && y >= 10 && Math.floor(x) % 2 === 0) {
        put(x, y, "ink")
        continue
      }
      if (y === 8 && ax < 0.8) {
        put(x, y, "ink")
        continue
      }
      put(x, y, dx < -1.5 && y < 6 ? "paper" : dx > 2 || y > 8 ? "dim" : "accent")
    }
}

function bolt(put: Put): void {
  const pts: [number, number][] = [[9, 0], [8, 1], [7, 2], [6, 3], [5, 4], [4, 5], [5, 6], [6, 6], [7, 6], [8, 6], [7, 7], [6, 8], [5, 9], [4, 10], [3, 11], [2, 12]]
  for (const [x, y] of pts) {
    put(x, y, "paper")
    put(x + 1, y, "accent")
    if (y > 6) put(x + 2, y, "dim")
  }
  put(9, 5, "accent")
  put(10, 0, "accent")
}

function cards(put: Put): void {
  for (let y = 2; y <= 11; y++)
    for (let x = 5; x <= 11; x++) {
      const edge = y === 2 || y === 11 || x === 5 || x === 11
      put(x, y, edge ? "dim" : "shadow")
    }
  for (let y = 3; y <= 12; y++)
    for (let x = 2; x <= 8; x++) {
      const edge = y === 3 || y === 12 || x === 2 || x === 8
      put(x, y, edge ? (x === 2 || y === 3 ? "paper" : "dim") : (x + y) % 5 === 0 ? "accent" : "accent")
    }
  put(5, 6, "paper")
  put(4, 7, "paper")
  put(6, 7, "paper")
  put(5, 8, "paper")
}

function eye(put: Put): void {
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - CX
      const dy = y + 0.5 - CY
      if (Math.abs(dy) > 4 - Math.abs(dx) * 0.55) continue
      const d = Math.hypot(dx, dy)
      put(x, y, d < 1.2 ? "ink" : d < 2.8 ? (dx < 0 && dy < 0 ? "paper" : "accent") : Math.abs(dy) > 3 - Math.abs(dx) * 0.55 ? "dim" : "paper")
    }
}

function crosshair(put: Put): void {
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - CX
      const dy = y + 0.5 - CY
      const d = Math.hypot(dx, dy)
      if (Math.abs(d - 4.6) < 0.6) put(x, y, dx + dy < 0 ? "paper" : "accent")
      else if ((Math.abs(dx) < 0.6 && Math.abs(dy) > 2 && Math.abs(dy) < 7) || (Math.abs(dy) < 0.6 && Math.abs(dx) > 2 && Math.abs(dx) < 7)) put(x, y, "paper")
      else if (d < 0.8) put(x, y, "accent")
    }
}

function chain(put: Put): void {
  const links: [number, number, boolean][] = [[3.5, 3.5, true], [7, 7, false], [10.5, 10.5, true]]
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++)
      for (const [cx, cy, a] of links) {
        const u = (x + 0.5 - cx + (y + 0.5 - cy)) / Math.SQRT2
        const v = (x + 0.5 - cx - (y + 0.5 - cy)) / Math.SQRT2
        const e = a ? Math.hypot(u / 2.9, v / 1.7) : Math.hypot(u / 1.7, v / 2.9)
        if (e > 0.62 && e < 1.05) put(x, y, u + v < 0 ? "paper" : e > 0.9 ? "dim" : "accent")
      }
}

function burst(put: Put, seed: number): void {
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - CX
      const dy = y + 0.5 - CY
      const d = Math.hypot(dx, dy)
      const ang = Math.atan2(dy, dx)
      const spike = 4 + 2.6 * Math.max(0, Math.cos(ang * 4 + seed * 0.3))
      if (d > spike) continue
      put(x, y, d < 2.2 ? "paper" : d < spike - 1.4 ? "accent" : "dim")
    }
}

function drop(put: Put): void {
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - CX
      const inDrop = Math.hypot(dx, y + 0.5 - 8.5) < 4.2 || (y < 8.5 && y >= 1 && Math.abs(dx) < (y - 0.5) * 0.48)
      if (!inDrop) continue
      const hl = Math.hypot(dx + 1.6, y + 0.5 - 8) < 1.1
      put(x, y, hl ? "paper" : dx > 1.8 || y > 11 ? "dim" : "accent")
    }
}

function shield(put: Put): void {
  for (let y = 1; y <= 12; y++)
    for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - CX
      const ax = Math.abs(dx)
      if (ax > 5.6 - Math.max(0, y - 6) * 0.95) continue
      const rim = ax > 4.6 - Math.max(0, y - 6) * 0.95 || y === 1
      put(x, y, rim ? (dx < 0 ? "paper" : "dim") : dx < -0.5 ? "accent" : ax < 0.6 ? "paper" : "dim")
    }
}

function portal(put: Put, seed: number): void {
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const dx = (x + 0.5 - CX) * 1.4
      const dy = y + 0.5 - CY
      const d = Math.hypot(dx, dy)
      const ang = Math.atan2(dy, dx)
      if (d > 6.6) continue
      const sw = Math.sin(ang * 2 + d * 1.4 + seed)
      if (d > 5.4) put(x, y, dx < 0 ? "paper" : "accent")
      else if (d < 1.4) put(x, y, "paper")
      else put(x, y, sw > 0.4 ? "accent" : sw > -0.4 ? "dim" : "shadow")
    }
}

function cloak(put: Put): void {
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - CX
      const head = Math.hypot(dx, y + 0.5 - 4) < 2.6
      const body = y >= 5 && y <= 12 && Math.abs(dx) < 2 + (y - 5) * 0.55
      if (!head && !body) continue
      if (head && Math.abs(dx) < 1.6 && y >= 4 && y <= 5) {
        put(x, y, "ink")
        continue
      }
      put(x, y, (x + y) % 2 === 0 ? (dx < 0 ? "paper" : "accent") : "dim")
    }
}

function battery(put: Put): void {
  for (let y = 2; y <= 12; y++)
    for (let x = 3; x <= 10; x++) {
      const edge = x === 3 || x === 10 || y === 2 || y === 12
      put(x, y, edge ? (x === 3 ? "paper" : "dim") : y >= 6 ? "accent" : "shadow")
    }
  for (let x = 5; x <= 8; x++) put(x, 1, "paper")
  put(6, 8, "paper")
  put(7, 7, "paper")
  put(6, 9, "paper")
}

function laser(put: Put): void {
  for (let i = 0; i <= 8; i++) {
    const x = 5 + i
    const y = 8 - i
    put(x, y, "paper")
    put(x - 1, y, "paper")
    put(x - 1, y - 1, i % 3 === 0 ? "accent" : "dim")
    put(x + 1, y + 1, i % 3 === 1 ? "accent" : "dim")
  }
  for (const [x, y, c] of [[12, 0, "paper"], [13, 1, "accent"], [11, 0, "accent"], [13, 0, "paper"], [10, 1, "accent"], [12, 2, "accent"]] as [number, number, Ink][]) put(x, y, c)
  for (let y = 8; y <= 12; y++)
    for (let x = 1; x <= 5; x++) {
      if ((y === 8 && x < 3) || (y === 12 && x > 4)) continue
      const edge = x === 1 || y === 12 || x === 5
      put(x, y, y === 8 || (x === 2 && y < 11) ? "paper" : edge ? "dim" : "accent")
    }
  put(4, 9, "paper")
  put(5, 8, "paper")
  for (let x = 0; x <= 6; x++) put(x, 13, x % 2 ? "shadow" : "dim")
}

function sniper(put: Put): void {
  for (let y = 1; y <= 12; y++) {
    const w = y === 1 ? 0 : y === 2 ? 1 : y <= 3 ? 1.5 : 2
    for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - CX
      if (Math.abs(dx) > w) continue
      const c: Ink = y === 9 ? "dim" : y >= 10 ? (dx < 0 ? "accent" : "dim") : dx < -0.6 ? "paper" : dx < 0.6 ? "accent" : "dim"
      put(x, y, c)
    }
  }
  for (const [x0, y0, dx, dy] of [[0, 0, 1, 1], [13, 0, -1, 1], [0, 13, 1, -1], [13, 13, -1, -1]] as [number, number, number, number][]) {
    put(x0, y0, "paper")
    put(x0 + dx, y0, "accent")
    put(x0, y0 + dy, "accent")
    put(x0 + 2 * dx, y0, "dim")
    put(x0, y0 + 2 * dy, "dim")
  }
  for (const y of [6]) {
    put(1, y, "accent")
    put(2, y, "dim")
    put(12, y, "accent")
    put(11, y, "dim")
  }
}

function prismArt(put: Put): void {
  for (let y = 2; y <= 11; y++) {
    const w = (y - 2) * 0.5 + 0.5
    for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - CX
      if (Math.abs(dx) > w) continue
      const edge = Math.abs(dx) > w - 1 || y === 11
      put(x, y, edge ? "paper" : dx < -0.4 ? "accent" : dx < 0.6 ? "paper" : "dim")
    }
  }
  for (let x = 0; x <= 4; x++) put(x, 8, x < 3 ? "paper" : "accent")
  for (let i = 0; i < 3; i++) {
    put(10 + i, 7 - i, "paper")
    put(10 + i, 9 + i, "paper")
    put(11 + i, 7 - i, "accent")
    put(11 + i, 9 + i, "accent")
  }
  for (let x = 10; x <= 13; x++) put(x, 8, x < 12 ? "paper" : "accent")
}

function beamArt(put: Put): void {
  for (let x = 0; x < S; x++) put(x, 12, x % 2 ? "dim" : "shadow")
  for (let i = 0; i <= 10; i++) {
    put(i, 2 + i, "paper")
    put(i + 1, 2 + i, i % 2 ? "accent" : "dim")
  }
  for (let i = 1; i <= 3; i++) {
    put(10 + i, 12 - i, "paper")
    put(10 + i, 13 - i, i % 2 ? "accent" : "dim")
  }
  put(10, 11, "paper")
  put(9, 12, "paper")
  put(11, 12, "paper")
  put(10, 13, "accent")
  put(0, 1, "accent")
}

function condenserArt(put: Put): void {
  for (let x = 0; x <= 3; x++) put(x, 7, x % 2 ? "accent" : "paper")
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - 6.5
      const dy = y + 0.5 - 7
      const d = Math.hypot(dx, dy)
      if (d > 3.6) continue
      const k = -0.5 * dx - 0.6 * dy + 0.6 * Math.sqrt(Math.max(0, 1 - (d / 3.6) ** 2))
      put(x, y, d > 2.8 ? "paper" : k > 0.5 ? "paper" : k > 0.1 ? "accent" : "dim")
    }
  for (const y of [4, 7, 10]) for (let x = 10; x < S; x++) put(x, y, x % 2 ? "accent" : "paper")
  for (const y of [5, 6, 8, 9]) for (let x = 11; x < S; x++) put(x, y, "dim")
}

function antimatterArt(put: Put): void {
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - CX
      const dy = y + 0.5 - CY
      const d = Math.hypot(dx, dy)
      const ang = Math.atan2(dy, dx)
      if (d < 3.3) put(x, y, d < 2.2 ? "ink" : "shadow")
      else if (d < 5.2) put(x, y, d < 4.1 && (dx + dy < 0 ? true : Math.sin(ang * 2) > 0.2) ? (dx + dy < -1 ? "paper" : "accent") : "dim")
      else if (d < 6.7 && Math.sin(ang * 4) > 0.75) put(x, y, "accent")
    }
}

const PAINTERS: Record<string, (put: Put, seed: number) => void> = {
  laser: (p) => laser(p),
  sniper: (p) => sniper(p),
  planet,
  star: (p) => star(p),
  pulsar: (p) => pulsar(p),
  blackhole,
  crystalGem: (p) => crystal(p),
  station: (p) => station(p),
  trap: (p) => trap(p),
  bomb: (p) => bomb(p),
  sprout: (p) => sprout(p),
  coolant: (p) => coolant(p),
  flames,
  boulder,
  weakArt: (p) => weakArt(p),
  seismic: (p) => seismic(p),
  coinArt: (p) => coin(p),
  gearArt: (p) => gear(p),
  heartArt: (p) => heart(p),
  skullArt: (p) => skull(p),
  boltArt: (p) => bolt(p),
  cards: (p) => cards(p),
  eyeArt: (p) => eye(p),
  crosshair: (p) => crosshair(p),
  chainArt: (p) => chain(p),
  burstArt: burst,
  dropArt: (p) => drop(p),
  shieldArt: (p) => shield(p),
  portalArt: portal,
  cloak: (p) => cloak(p),
  battery: (p) => battery(p),
  prismArt: (p) => prismArt(p),
  beamArt: (p) => beamArt(p),
  antimatterArt: (p) => antimatterArt(p),
  condenserArt: (p) => condenserArt(p),
}

export const ART_OF: Record<string, string> = {
  planet: "planet",
  kindle: "star",
  pulsar: "pulsar",
  blackhole: "blackhole",
  voidify: "blackhole",
  singularity: "blackhole",
  crystal: "crystalGem",
  chill: "crystalGem",
  sanctify: "station",
  trap: "trap",
  bomb: "bomb",
  spore: "sprout",
  catalyze: "sprout",
  spill: "coolant",
  coolshell: "coolant",
  plasma: "flames",
  fracture: "boulder",
  irradiate: "boulder",
  weaken: "weakArt",
  geostrike: "boulder",
  photon: "beamArt",
  dazzle: "beamArt",
  prism: "prismArt",
  focus: "crosshair",
  antimatter: "antimatterArt",
  tremor: "seismic",
  ripple: "seismic",
  aftershock: "seismic",
  plunder: "coinArt",
  loot: "coinArt",
  bribe: "coinArt",
  hoard: "coinArt",
  ricochet: "coinArt",
  bifurcate: "coinArt",
  superpose: "coinArt",
  observe: "coinArt",
  summon: "gearArt",
  "summon:condenser": "condenserArt",
  activate: "gearArt",
  repair: "gearArt",
  overclock: "gearArt",
  salvage: "gearArt",
  fluctuate: "gearArt",
  heal: "heartArt",
  lifesteal: "heartArt",
  nanoheal: "heartArt",
  transfuse: "heartArt",
  selfdmg: "heartArt",
  execute: "skullArt",
  absorb: "skullArt",
  corrupt: "skullArt",
  redline: "skullArt",
  zap: "boltArt",
  static: "boltArt",
  overload: "boltArt",
  draw: "cards",
  tutor: "cards",
  hijack: "eyeArt",
  decrypt: "eyeArt",
  lockon: "crosshair",
  chain: "chainArt",
  echo: "chainArt",
  replay: "chainArt",
  snare: "chainArt",
  combust: "burstArt",
  impact: "burstArt",
  shatter: "burstArt",
  hatch: "burstArt",
  discharge: "burstArt",
  quakeshell: "burstArt",
  immerse: "dropArt",
  bleed: "dropArt",
  acid: "dropArt",
  dissolve: "dropArt",
  block: "shieldArt",
  blockdmg: "shieldArt",
  protect: "shieldArt",
  persist: "shieldArt",
  swap: "portalArt",
  portal: "portalArt",
  recall: "portalArt",
  cloak: "cloak",
  energy: "battery",
  snipe: "sniper",
  recoil: "sniper",
}

export function paintArt(art: string, seed: number, put: Put): boolean {
  const f = PAINTERS[art]
  if (!f) return false
  f(put, seed)
  return true
}
