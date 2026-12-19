import { Container, Graphics, Sprite, type FederatedPointerEvent, type Texture } from "pixi.js"
import { audio } from "../engine/audio"
import { buzz } from "../engine/haptics"
import { getLang, t, type UiKey } from "../engine/i18n"
import { Scene, tween } from "../engine/pixi"
import { Rng, seedFrom } from "../engine/rng"
import { G, W, exitQuickBattle, persist } from "../engine/services"
import { GEAR, hasKey, KEYS, takeKey } from "../game/inventory"
import { arcadeTier, finishArcade } from "../game/run"
import { mutationText } from "../game/text"
import type { ArcadeKind, Mutation } from "../game/types"
import { INK, PAPER, SHADOW, palette } from "../gfx/palette"
import { glyphTexture, heroTexture, itemTexture, mutationTexture, speciesTexture, tileTexture } from "../gfx/sprites"
import { box, button, sprite, txt } from "../ui/kit"
import { applyRunAccent } from "./menus"
import { enterQuickBattle, showQuickBattle } from "../ui/quick"

type Pt = { x: number; y: number }
type Dir = 0 | 1 | 2 | 3 | -1
const DX = [1, 0, -1, 0]
const DY = [0, 1, 0, -1]

interface Ctx {
  rng: Rng
  x0: number
  y0: number
  w: number
  h: number
  layer: Container
  hero: Texture
  foes: Texture[]
  hurt: () => boolean
  invuln: () => boolean
  burst: (x: number, y: number, color: number, n?: number) => void
  gear: boolean
}

function face(s: Sprite, dx: number, dy: number, dt: number): void {
  if (Math.hypot(dx, dy) < 1e-3) return
  const want = Math.atan2(dy, dx) + Math.PI / 2
  const d = Math.atan2(Math.sin(want - s.rotation), Math.cos(want - s.rotation))
  s.rotation += d * Math.min(1, dt * 14)
}

function spr(tex: Texture, size: number): Sprite {
  const s = new Sprite(tex)
  s.anchor.set(0.5)
  s.scale.set(size / Math.max(tex.width, tex.height))
  return s
}

function dot(color: number, w: number, h: number): Graphics {
  return new Graphics().rect(-w / 2, -h / 2, w, h).fill(color)
}

abstract class Mini {
  rngHit(): boolean {
    return this.c.rng.next() < 1 / 3
  }
  score = 0
  max = 1
  duration = 40
  constructor(protected c: Ctx) {}
  abstract update(dt: number, elapsed: number): void
  down(_p: Pt): void {}
  move(_p: Pt): void {}
  up(): void {}
}

class Stick {
  private o: Pt | null = null
  private p: Pt = { x: 0, y: 0 }
  private g = new Graphics()
  private readonly R = 46

  constructor(layer: Container) {
    layer.addChild(this.g)
  }

  down(p: Pt): void {
    this.o = { ...p }
    this.p = { ...p }
    this.draw()
  }

  move(p: Pt): void {
    if (!this.o) return
    this.p = { ...p }
    const dx = p.x - this.o.x
    const dy = p.y - this.o.y
    const d = Math.hypot(dx, dy)
    const lim = this.R * 1.5
    if (d > lim) {
      this.o.x += dx * (1 - lim / d)
      this.o.y += dy * (1 - lim / d)
    }
    this.draw()
  }

  up(): void {
    this.o = null
    this.g.clear()
  }

  vec(): Pt {
    if (!this.o) return { x: 0, y: 0 }
    const dx = (this.p.x - this.o.x) / this.R
    const dy = (this.p.y - this.o.y) / this.R
    const m = Math.hypot(dx, dy)
    if (m < 0.15) return { x: 0, y: 0 }
    const k = Math.min(1, m) / m
    return { x: dx * k, y: dy * k }
  }

  private draw(): void {
    if (!this.o) return
    this.g.parent?.addChild(this.g)
    const v = this.vec()
    this.g.clear()
    this.g.circle(this.o.x, this.o.y, this.R).stroke({ color: PAPER, alpha: 0.35, width: 2 })
    this.g.circle(this.o.x + v.x * this.R, this.o.y + v.y * this.R, 15).fill({ color: PAPER, alpha: 0.45 })
  }
}

class Invaders extends Mini {
  private foes: { s: Sprite; col: number; row: number; alive: boolean }[] = []
  private fx = 0
  private fy = 0
  private dir = 1
  private hero: Sprite
  private tx: number | null = null
  private shots: { g: Container; vy: number; foe: boolean }[] = []
  private cd = 0.4
  private foeCd = 1.2
  private readonly cols = 6
  private readonly rows = 3
  private readonly sx = 44
  private readonly sy = 38

  constructor(c: Ctx) {
    super(c)
    this.duration = 40
    this.max = this.cols * this.rows
    this.fx = c.x0 + (c.w - (this.cols - 1) * this.sx) / 2
    this.fy = c.y0 + 34
    for (let row = 0; row < this.rows; row++)
      for (let col = 0; col < this.cols; col++) {
        const s = spr(c.foes[row % c.foes.length], 28)
        c.layer.addChild(s)
        this.foes.push({ s, col, row, alive: true })
      }
    this.hero = spr(c.hero, 34)
    this.hero.position.set(c.x0 + c.w / 2, c.y0 + c.h - 28)
    c.layer.addChild(this.hero)
    this.place()
  }

  private place(): void {
    for (const f of this.foes) f.s.position.set(this.fx + f.col * this.sx, this.fy + f.row * this.sy)
  }

  down(p: Pt): void {
    this.tx = p.x
  }

  move(p: Pt): void {
    if (this.tx !== null) this.tx = p.x
  }

  up(): void {
    this.tx = null
  }

  update(dt: number, elapsed: number): void {
    const c = this.c
    const alive = this.foes.filter((f) => f.alive)
    const prog = this.score / this.max
    const speed = 30 + 90 * prog + elapsed * 0.8
    this.fx += this.dir * speed * dt
    if (alive.length) {
      const minX = Math.min(...alive.map((f) => this.fx + f.col * this.sx))
      const maxX = Math.max(...alive.map((f) => this.fx + f.col * this.sx))
      if ((this.dir > 0 && maxX > c.x0 + c.w - 16) || (this.dir < 0 && minX < c.x0 + 16)) {
        this.dir = -this.dir
        this.fy += 14
      }
    }
    this.place()
    if (this.tx !== null) {
      const d = this.tx - this.hero.x
      const step = Math.sign(d) * Math.min(Math.abs(d), 380 * dt)
      this.hero.x = Math.max(c.x0 + 16, Math.min(c.x0 + c.w - 16, this.hero.x + step))
    }
    this.hero.alpha = c.invuln() ? 0.4 + 0.6 * (Math.floor(elapsed * 12) % 2) : 1
    this.cd -= dt
    if (this.cd <= 0) {
      this.cd = c.gear ? 0.15 : 0.3
      const g = spr(tileTexture("star", 0, true), 14)
      g.position.set(this.hero.x, this.hero.y - 18)
      c.layer.addChild(g)
      this.shots.push({ g, vy: -470, foe: false })
      audio.play("tick")
    }
    this.foeCd -= dt
    if (this.foeCd <= 0 && alive.length) {
      this.foeCd = 1.05 - 0.55 * prog + c.rng.float(0, 0.3)
      const bottoms = new Map<number, (typeof alive)[number]>()
      for (const f of alive) if (!bottoms.has(f.col) || bottoms.get(f.col)!.row < f.row) bottoms.set(f.col, f)
      const shooter = c.rng.pick([...bottoms.values()])
      const g = spr(tileTexture("void", Math.floor(this.foeCd * 10), true), 20)
      g.position.set(shooter.s.x, shooter.s.y + 14)
      c.layer.addChild(g)
      this.shots.push({ g, vy: 190 + 80 * prog, foe: true })
    }
    for (const sh of [...this.shots]) {
      sh.g.y += sh.vy * dt
      if (sh.foe) sh.g.rotation += dt * 8
      let gone = sh.g.y < c.y0 - 10 || sh.g.y > c.y0 + c.h + 10
      if (!sh.foe) {
        const hit = alive.find((f) => f.alive && Math.abs(f.s.x - sh.g.x) < 15 && Math.abs(f.s.y - sh.g.y) < 15)
        if (hit) {
          hit.alive = false
          hit.s.visible = false
          this.score++
          c.burst(hit.s.x, hit.s.y, PAPER)
          audio.play("hit")
          gone = true
        }
      } else if (Math.abs(sh.g.x - this.hero.x) < 12 && Math.abs(sh.g.y - this.hero.y) < 15 && c.hurt()) {
        c.burst(this.hero.x, this.hero.y, palette.accent)
        gone = true
      }
      if (gone) {
        sh.g.destroy()
        this.shots.splice(this.shots.indexOf(sh), 1)
      }
    }
    const low = alive.length ? Math.max(...alive.map((f) => f.s.y)) : 0
    if (low > this.hero.y - 34) {
      c.hurt()
      this.fy -= 90
    }
  }
}

class Walker {
  cx: number
  cy: number
  tx: number
  ty: number
  t = 1
  dir: Dir = -1
  want: Dir = -1
  constructor(
    x: number,
    y: number,
    public speed: number,
  ) {
    this.cx = this.tx = x
    this.cy = this.ty = y
  }

  get x(): number {
    return this.cx + (this.tx - this.cx) * Math.min(1, this.t)
  }

  get y(): number {
    return this.cy + (this.ty - this.cy) * Math.min(1, this.t)
  }

  get cell(): [number, number] {
    return this.t < 0.5 ? [this.cx, this.cy] : [this.tx, this.ty]
  }

  reset(x: number, y: number): void {
    this.cx = this.tx = x
    this.cy = this.ty = y
    this.t = 1
    this.dir = -1
    this.want = -1
  }

  step(dt: number, choose: (w: Walker) => Dir): boolean {
    if (this.t < 1) {
      this.t += this.speed * dt
      if (this.t < 1) return false
    }
    this.cx = this.tx
    this.cy = this.ty
    const d = choose(this)
    this.dir = d
    if (d < 0) {
      this.t = 1
      return true
    }
    this.tx = this.cx + DX[d]
    this.ty = this.cy + DY[d]
    this.t = 0
    return true
  }
}

abstract class GridGame extends Mini {
  protected cols = 9
  protected rows = 11
  protected cell = 32
  protected ox = 0
  protected oy = 0
  protected wall: boolean[][] = []

  protected setup(cols: number, rows: number): void {
    const c = this.c
    this.cols = cols
    this.rows = rows
    this.cell = Math.floor(Math.min(c.w / cols, c.h / rows))
    this.ox = c.x0 + (c.w - this.cell * cols) / 2
    this.oy = c.y0 + (c.h - this.cell * rows) / 2
    this.wall = Array.from({ length: rows }, () => Array.from({ length: cols }, () => true))
  }

  protected px(x: number): number {
    return this.ox + (x + 0.5) * this.cell
  }

  protected py(y: number): number {
    return this.oy + (y + 0.5) * this.cell
  }

  protected drawWalls(): void {
    for (let y = 0; y < this.rows; y++)
      for (let x = 0; x < this.cols; x++) {
        if (!this.wall[y][x]) continue
        const s = spr(tileTexture("rock", x * 7 + y * 13, true), this.cell * 1.25)
        s.position.set(this.px(x), this.py(y))
        s.rotation = ((x * 3 + y * 5) % 7) * 0.12 - 0.36
        this.c.layer.addChild(s)
      }
  }

  protected isWall(x: number, y: number): boolean {
    return x < 0 || y < 0 || x >= this.cols || y >= this.rows || this.wall[y][x]
  }

  protected target: [number, number] | null = null
  private marker: Graphics | null = null

  protected aim(p: Pt): void {
    const x = Math.max(0, Math.min(this.cols - 1, Math.floor((p.x - this.ox) / this.cell)))
    const y = Math.max(0, Math.min(this.rows - 1, Math.floor((p.y - this.oy) / this.cell)))
    this.target = [x, y]
    if (!this.marker) {
      this.marker = new Graphics()
      this.c.layer.addChild(this.marker)
    }
    this.marker.clear().rect(-this.cell / 2 + 4, -this.cell / 2 + 4, this.cell - 8, this.cell - 8).stroke({ color: PAPER, alpha: 0.6, width: 2 })
    this.marker.position.set(this.px(x), this.py(y))
    this.marker.visible = true
  }

  protected clearAim(): void {
    this.target = null
    if (this.marker) this.marker.visible = false
  }

  protected route(x0: number, y0: number, blocked: (x: number, y: number) => boolean): Dir {
    const t = this.target
    if (!t) return -1
    const idx = (x: number, y: number) => y * this.cols + x
    const prev = new Map<number, number>([[idx(x0, y0), -1]])
    const queue: [number, number][] = [[x0, y0]]
    let best: [number, number] = [x0, y0]
    let bestD = Math.abs(x0 - t[0]) + Math.abs(y0 - t[1])
    for (let i = 0; i < queue.length && bestD > 0; i++) {
      const [x, y] = queue[i]
      for (let d = 0; d < 4; d++) {
        const nx = x + DX[d]
        const ny = y + DY[d]
        if (prev.has(idx(nx, ny)) || blocked(nx, ny)) continue
        prev.set(idx(nx, ny), idx(x, y))
        queue.push([nx, ny])
        const dd = Math.abs(nx - t[0]) + Math.abs(ny - t[1])
        if (dd < bestD) {
          bestD = dd
          best = [nx, ny]
        }
      }
    }
    if (best[0] === x0 && best[1] === y0) {
      this.clearAim()
      return -1
    }
    let cur = idx(best[0], best[1])
    while (prev.get(cur) !== idx(x0, y0)) cur = prev.get(cur)!
    const cx = cur % this.cols
    const cy = Math.floor(cur / this.cols)
    return [0, 1, 2, 3].find((d) => x0 + DX[d] === cx && y0 + DY[d] === cy) as Dir
  }
}

class Maze extends GridGame {
  private pellets = new Map<string, Sprite>()
  private hero: Walker
  private heroS: Sprite
  private foes: { w: Walker; s: Sprite; home: [number, number] }[] = []
  private start: [number, number]

  constructor(c: Ctx) {
    super(c)
    this.duration = 45
    this.setup(11, 13)
    this.carve()
    this.drawWalls()
    this.start = [5, this.rows - 2]
    const spots: [number, number][] = []
    for (let y = 0; y < this.rows; y++)
      for (let x = 0; x < this.cols; x++) if (!this.wall[y][x] && Math.abs(x - this.start[0]) + Math.abs(y - this.start[1]) > 1) spots.push([x, y])
    for (const [x, y] of c.rng.shuffle(spots).slice(0, 24)) {
      const s = spr(tileTexture("crystal", x * 3 + y, true), 15)
      s.position.set(this.px(x), this.py(y))
      c.layer.addChild(s)
      this.pellets.set(`${x},${y}`, s)
    }
    this.max = this.pellets.size
    this.hero = new Walker(this.start[0], this.start[1], 4.5)
    this.heroS = spr(c.hero, this.cell * 0.9)
    c.layer.addChild(this.heroS)
    const homes: [number, number][] = [
      [1, 1],
      [this.cols - 2, 1],
      [this.cols - 2, 5],
    ]
    homes.forEach((h, i) => {
      const s = spr(c.foes[i % c.foes.length], this.cell * 0.85)
      c.layer.addChild(s)
      this.foes.push({ w: new Walker(h[0], h[1], 2.6), s, home: h })
    })
  }

  private carve(): void {
    const rng = this.c.rng
    const rw = (this.cols - 1) / 2
    const rh = (this.rows - 1) / 2
    const seen = new Set<string>()
    const stack: [number, number][] = [[0, 0]]
    seen.add("0,0")
    this.wall[1][1] = false
    while (stack.length) {
      const [x, y] = stack[stack.length - 1]
      const opts = [0, 1, 2, 3].filter((d) => {
        const nx = x + DX[d]
        const ny = y + DY[d]
        return nx >= 0 && ny >= 0 && nx < rw && ny < rh && !seen.has(`${nx},${ny}`)
      })
      if (!opts.length) {
        stack.pop()
        continue
      }
      const d = rng.pick(opts)
      const nx = x + DX[d]
      const ny = y + DY[d]
      seen.add(`${nx},${ny}`)
      this.wall[2 * y + 1 + DY[d]][2 * x + 1 + DX[d]] = false
      this.wall[2 * ny + 1][2 * nx + 1] = false
      stack.push([nx, ny])
    }
    for (let y = 1; y < this.rows - 1; y += 2)
      for (let x = 1; x < this.cols - 1; x += 2) {
        const open = [0, 1, 2, 3].filter((d) => !this.wall[y + DY[d]][x + DX[d]])
        if (open.length > 1) continue
        const shut = [0, 1, 2, 3].filter((d) => this.wall[y + DY[d]][x + DX[d]] && !this.isWall(x + 2 * DX[d], y + 2 * DY[d]))
        if (shut.length) {
          const d = rng.pick(shut)
          this.wall[y + DY[d]][x + DX[d]] = false
        }
      }
    for (let y = 1; y < this.rows - 1; y++)
      for (let x = 1; x < this.cols - 1; x++)
        if ((x + y) % 2 === 1 && this.wall[y][x] && rng.chance(0.35)) this.wall[y][x] = false
    const mid = 2 * Math.floor(rh / 2) + 1
    for (let x = 1; x < this.cols - 1; x++) this.wall[mid][x] = false
  }

  down(p: Pt): void {
    this.aim(p)
  }

  move(p: Pt): void {
    this.aim(p)
  }

  private open = (x: number, y: number, d: number) => !this.isWall(x + DX[d], y + DY[d])

  update(dt: number, elapsed: number): void {
    const c = this.c
    const prog = this.score / this.max
    const arrived = this.hero.step(dt, (w) => this.route(w.cx, w.cy, (x, y) => this.isWall(x, y)))
    if (arrived) {
      const k = `${this.hero.cx},${this.hero.cy}`
      const s = this.pellets.get(k)
      if (s) {
        s.destroy()
        this.pellets.delete(k)
        this.score++
        audio.play("tick")
      }
    }
    face(this.heroS, this.px(this.hero.x) - this.heroS.x, this.py(this.hero.y) - this.heroS.y, dt)
    this.heroS.position.set(this.px(this.hero.x), this.py(this.hero.y))
    this.heroS.alpha = c.invuln() ? 0.4 + 0.6 * (Math.floor(elapsed * 12) % 2) : 1
    for (const f of this.foes) {
      f.w.speed = 0.8 * (3.1 + 1.8 * prog + elapsed * 0.02) * (c.gear ? 0.6 : 1)
      f.w.step(dt, (w) => {
        const back = w.dir >= 0 ? (w.dir + 2) % 4 : -1
        let opts = [0, 1, 2, 3].filter((d) => this.open(w.cx, w.cy, d) && d !== back)
        if (!opts.length) opts = [0, 1, 2, 3].filter((d) => this.open(w.cx, w.cy, d))
        if (!opts.length) return -1
        if (c.rng.chance(0.6)) {
          const dist = (d: number) => Math.abs(w.cx + DX[d] - this.hero.tx) + Math.abs(w.cy + DY[d] - this.hero.ty)
          return opts.reduce((a, b) => (dist(b) < dist(a) ? b : a)) as Dir
        }
        return c.rng.pick(opts) as Dir
      })
      f.s.position.set(this.px(f.w.x), this.py(f.w.y))
      if (Math.hypot(f.w.x - this.hero.x, f.w.y - this.hero.y) < 0.6 && c.hurt()) {
        c.burst(this.heroS.x, this.heroS.y, palette.accent)
        this.hero.reset(this.start[0], this.start[1])
        this.clearAim()
        for (const o of this.foes) o.w.reset(o.home[0], o.home[1])
        break
      }
    }
  }
}

class Bomber extends GridGame {
  private crates = new Map<string, Sprite>()
  private hero: Walker
  private heroS: Sprite
  private foes: { w: Walker; s: Sprite; alive: boolean }[] = []
  private bombs: { x: number; y: number; fuse: number; s: Sprite }[] = []
  private flames: { x: number; y: number; life: number; g: Sprite }[] = []
  private dropping = false

  constructor(c: Ctx) {
    super(c)
    this.duration = 45
    this.setup(9, 11)
    for (let y = 1; y < this.rows - 1; y++) for (let x = 1; x < this.cols - 1; x++) this.wall[y][x] = x % 2 === 0 && y % 2 === 0
    this.drawWalls()
    const free: [number, number][] = []
    for (let y = 1; y < this.rows - 1; y++) for (let x = 1; x < this.cols - 1; x++) if (!this.wall[y][x] && x + y > 3) free.push([x, y])
    c.rng.shuffle(free)
    const foeCells = free.filter(([x, y]) => x + y >= 7).slice(0, 5)
    for (const [x, y] of foeCells) {
      const s = spr(c.foes[this.foes.length % c.foes.length], this.cell * 0.85)
      this.foes.push({ w: new Walker(x, y, 2.3), s, alive: true })
    }
    for (const [x, y] of free) {
      if (foeCells.some(([a, b]) => a === x && b === y) || !c.rng.chance(0.42)) continue
      const s = spr(tileTexture("crystal", x + y, true), this.cell * 1.1)
      s.position.set(this.px(x), this.py(y))
      c.layer.addChild(s)
      this.crates.set(`${x},${y}`, s)
    }
    for (const f of this.foes) c.layer.addChild(f.s)
    this.max = this.foes.length
    this.hero = new Walker(1, 1, 4.6)
    this.heroS = spr(c.hero, this.cell * 0.9)
    c.layer.addChild(this.heroS)
  }

  private blocked(x: number, y: number): boolean {
    return this.isWall(x, y) || this.crates.has(`${x},${y}`) || this.bombs.some((b) => b.x === x && b.y === y)
  }

  down(p: Pt): void {
    this.dropping = Math.hypot(p.x - this.heroS.x, p.y - this.heroS.y) < this.cell * 0.8
    if (this.dropping) this.drop()
    else this.aim(p)
  }

  move(p: Pt): void {
    if (!this.dropping) this.aim(p)
  }

  up(): void {
    this.dropping = false
  }

  private drop(): void {
    if (this.bombs.length >= 2) return
    const [x, y] = this.hero.cell
    if (this.bombs.some((b) => b.x === x && b.y === y)) return
    const s = spr(tileTexture("bomb", 0, true), this.cell * 2.2)
    s.position.set(this.px(x), this.py(y))
    this.c.layer.addChildAt(s, 1)
    this.bombs.push({ x, y, fuse: 1.6, s })
    audio.play("ui")
  }

  private explode(b: (typeof this.bombs)[number]): void {
    b.s.destroy()
    this.bombs.splice(this.bombs.indexOf(b), 1)
    audio.play("blast")
    buzz(20)
    const cells: [number, number][] = [[b.x, b.y]]
    for (let d = 0; d < 4; d++)
      for (let r = 1; r <= (this.c.gear ? 3 : 2); r++) {
        const x = b.x + DX[d] * r
        const y = b.y + DY[d] * r
        if (this.isWall(x, y)) break
        cells.push([x, y])
        const k = `${x},${y}`
        const cr = this.crates.get(k)
        if (cr) {
          cr.destroy()
          this.crates.delete(k)
          this.c.burst(this.px(x), this.py(y), PAPER, 5)
          break
        }
      }
    for (const [x, y] of cells) {
      const g = spr(tileTexture("void", x * 5 + y * 3, true), this.cell * 1.35)
      g.position.set(this.px(x), this.py(y))
      this.c.layer.addChild(g)
      this.flames.push({ x, y, life: 0.45, g })
      const other = this.bombs.find((o) => o.x === x && o.y === y)
      if (other) other.fuse = Math.min(other.fuse, 0.06)
    }
  }

  update(dt: number, elapsed: number): void {
    const c = this.c
    this.hero.step(dt, (w) => this.route(w.cx, w.cy, (x, y) => this.blocked(x, y)))
    face(this.heroS, this.px(this.hero.x) - this.heroS.x, this.py(this.hero.y) - this.heroS.y, dt)
    this.heroS.position.set(this.px(this.hero.x), this.py(this.hero.y))
    this.heroS.alpha = c.invuln() ? 0.4 + 0.6 * (Math.floor(elapsed * 12) % 2) : 1
    for (const b of [...this.bombs]) {
      b.fuse -= dt
      b.s.scale.set(((this.cell * 2.2) / 24) * (1 + 0.15 * Math.sin(elapsed * 20)))
      if (b.fuse <= 0) this.explode(b)
    }
    for (const f of [...this.flames]) {
      f.life -= dt
      f.g.alpha = Math.max(0, f.life / 0.45)
      f.g.rotation += dt * 6
      if (f.life <= 0) {
        f.g.destroy()
        this.flames.splice(this.flames.indexOf(f), 1)
      }
    }
    const inFlame = (cell: [number, number]) => this.flames.some((f) => f.x === cell[0] && f.y === cell[1] && f.life > 0.1)
    if (inFlame(this.hero.cell) && c.hurt()) c.burst(this.heroS.x, this.heroS.y, palette.accent)
    for (const f of this.foes) {
      if (!f.alive) continue
      f.w.speed = 2.2 + elapsed * 0.03
      f.w.step(dt, (w) => {
        const opts = [0, 1, 2, 3].filter((d) => !this.blocked(w.cx + DX[d], w.cy + DY[d]))
        if (!opts.length) return -1
        if (w.dir >= 0 && opts.includes(w.dir) && c.rng.chance(0.65)) return w.dir
        return c.rng.pick(opts) as Dir
      })
      f.s.position.set(this.px(f.w.x), this.py(f.w.y))
      if (inFlame(f.w.cell)) {
        f.alive = false
        f.s.visible = false
        this.score++
        c.burst(f.s.x, f.s.y, PAPER, 10)
        audio.play("death")
        continue
      }
      if (Math.hypot(f.w.x - this.hero.x, f.w.y - this.hero.y) < 0.6 && c.hurt()) c.burst(this.heroS.x, this.heroS.y, palette.accent)
    }
  }
}

class Rocks extends Mini {
  private ship: Sprite
  private stick: Stick
  x: number
  y: number
  private vx = 0
  private vy = 0
  private ang = -Math.PI / 2
  private cd = 0
  private shots: { g: Container; vx: number; vy: number; life: number }[] = []
  private rocks: { s: Sprite; x: number; y: number; vx: number; vy: number; size: number; r: number; spin: number; tex: Texture }[] = []

  constructor(c: Ctx) {
    super(c)
    this.duration = 45
    this.x = c.x0 + c.w / 2
    this.y = c.y0 + c.h / 2
    this.ship = spr(c.hero, 30)
    c.layer.addChild(this.ship)
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + c.rng.float(-0.4, 0.4)
      const rx = this.x + Math.cos(a) * c.w * 0.42
      const ry = this.y + Math.sin(a) * c.h * 0.4
      const v = c.rng.float(30, 55)
      const va = c.rng.float(0, Math.PI * 2)
      this.spawn(c.foes[i % c.foes.length], 3, rx, ry, Math.cos(va) * v, Math.sin(va) * v)
    }
    this.max = 4 * 7
    this.stick = new Stick(c.layer)
  }

  private spawn(tex: Texture, size: number, x: number, y: number, vx: number, vy: number): void {
    const r = [0, 9, 15, 24][size]
    const s = spr(tex, r * 2.3)
    s.position.set(x, y)
    this.c.layer.addChildAt(s, 0)
    this.rocks.push({ s, x, y, vx, vy, size, r, spin: this.c.rng.float(-2, 2), tex })
  }

  down(p: Pt): void {
    this.stick.down(p)
  }

  move(p: Pt): void {
    this.stick.move(p)
  }

  up(): void {
    this.stick.up()
  }

  private wrap(o: { x: number; y: number }): void {
    const c = this.c
    if (o.x < c.x0) o.x += c.w
    if (o.x > c.x0 + c.w) o.x -= c.w
    if (o.y < c.y0) o.y += c.h
    if (o.y > c.y0 + c.h) o.y -= c.h
  }

  update(dt: number, elapsed: number): void {
    const c = this.c
    const v = this.stick.vec()
    const k = 1 - Math.exp(-10 * dt)
    this.vx += (v.x * 200 - this.vx) * k
    this.vy += (v.y * 200 - this.vy) * k
    this.x += this.vx * dt
    this.y += this.vy * dt
    this.wrap(this)
    this.ship.position.set(this.x, this.y)
    this.ship.alpha = c.invuln() ? 0.4 + 0.6 * (Math.floor(elapsed * 12) % 2) : 1
    this.cd -= dt
    const near = this.rocks.reduce<(typeof this.rocks)[number] | null>((a, r) => (!a || Math.hypot(r.x - this.x, r.y - this.y) < Math.hypot(a.x - this.x, a.y - this.y) ? r : a), null)
    if (near) face(this.ship, near.x - this.x, near.y - this.y, dt)
    else face(this.ship, this.vx, this.vy, dt)
    if (this.cd <= 0 && near) {
      this.cd = 0.24
      const lead = Math.hypot(near.x - this.x, near.y - this.y) / 400
      this.ang = Math.atan2(near.y + near.vy * lead - this.y, near.x + near.vx * lead - this.x)
      const g = spr(tileTexture("star", 0, true), 12)
      g.position.set(this.x + Math.cos(this.ang) * 16, this.y + Math.sin(this.ang) * 16)
      c.layer.addChild(g)
      this.shots.push({ g, vx: Math.cos(this.ang) * 400, vy: Math.sin(this.ang) * 400, life: 0.75 })
      audio.play("tick")
    }
    const drift = c.gear ? 0.6 : 1
    for (const r of this.rocks) {
      r.x += r.vx * dt * drift
      r.y += r.vy * dt * drift
      this.wrap(r)
      r.s.position.set(r.x, r.y)
      r.s.rotation += r.spin * dt
    }
    for (const sh of [...this.shots]) {
      sh.g.x += sh.vx * dt
      sh.g.y += sh.vy * dt
      this.wrap(sh.g)
      sh.life -= dt
      const hit = this.rocks.find((r) => Math.hypot(r.x - sh.g.x, r.y - sh.g.y) < r.r + 3)
      if (hit) this.smash(hit)
      if (hit || sh.life <= 0) {
        sh.g.destroy()
        this.shots.splice(this.shots.indexOf(sh), 1)
      }
    }
    for (const r of this.rocks)
      if (Math.hypot(r.x - this.x, r.y - this.y) < r.r + 9 && c.hurt()) {
        c.burst(this.x, this.y, palette.accent)
        break
      }
  }

  private smash(r: (typeof this.rocks)[number]): void {
    const c = this.c
    this.rocks.splice(this.rocks.indexOf(r), 1)
    r.s.destroy()
    this.score++
    c.burst(r.x, r.y, PAPER, 4 + r.size * 2)
    audio.play(r.size > 1 ? "hit" : "death")
    if (r.size <= 1) return
    const sp = Math.hypot(r.vx, r.vy) * 1.25 + 25
    const base = Math.atan2(r.vy, r.vx)
    for (const s of [-1, 1]) {
      const a = base + s * c.rng.float(0.5, 1.1)
      this.spawn(r.tex, r.size - 1, r.x, r.y, Math.cos(a) * sp, Math.sin(a) * sp)
    }
  }
}

type L = { fr: string; en: string }

const GAMES: Record<ArcadeKind, { make: (c: Ctx) => Mini; name: L; how: L; close: (d: number) => L; closed: L }> = {
  invaders: {
    make: (c) => new Invaders(c),
    name: { fr: "La Brèche", en: "The Rift" },
    how: { fr: "Pose le doigt où tu veux : ton vaisseau s'en rapproche. Il frappe de lui-même. Abats toute la horde.", en: "Hold your finger anywhere: your ship moves toward it. It strikes on their own. Slay the whole horde." },
    close: (d) => ({ fr: `La brèche se referme dans ${d} secondes.`, en: `The rift closes in ${d} seconds.` }),
    closed: { fr: "La brèche s'est refermée", en: "The rift has closed" },
  },
  maze: {
    make: (c) => new Maze(c),
    name: { fr: "Les Galeries", en: "The Galleries" },
    how: { fr: "Touche une case : tu t'y rends par le plus court chemin. Récolte tous les éclats, évite les chasseurs.", en: "Tap a tile: you walk there by the shortest path. Gather every shard, avoid the hunters." },
    close: (d) => ({ fr: `Les galeries s'effondrent dans ${d} secondes.`, en: `The galleries collapse in ${d} seconds.` }),
    closed: { fr: "Les galeries se sont effondrées", en: "The galleries have collapsed" },
  },
  bomber: {
    make: (c) => new Bomber(c),
    name: { fr: "L'Arène", en: "The Arena" },
    how: { fr: "Touche une case pour t'y rendre. Touche ton vaisseau pour poser une charge. Fais sauter toutes les créatures.", en: "Tap a tile to walk there. Tap your ship to set a charge. Blow up every creature." },
    close: (d) => ({ fr: `L'arène s'écroule dans ${d} secondes.`, en: `The arena crumbles in ${d} seconds.` }),
    closed: { fr: "L'arène s'est écroulée", en: "The arena has crumbled" },
  },
  rocks: {
    make: (c) => new Rocks(c),
    name: { fr: "La Dérive", en: "The Drift" },
    how: { fr: "Pose le doigt n'importe où et glisse : tu files dans cette direction. Ton vaisseau vise et frappe de lui-même. Brise chaque fragment.", en: "Put your finger anywhere and slide: you dash that way. Your ship aims and strikes on its own. Shatter every fragment." },
    close: (d) => ({ fr: `La dérive se disperse dans ${d} secondes.`, en: `The drift scatters in ${d} seconds.` }),
    closed: { fr: "La dérive s'est dispersée", en: "The drift has scattered" },
  },
}

type Boon = "vigor" | "regen" | "aegis" | "veil" | "dodge" | "slow" | "time"

const BOON_OF: Record<string, Boon> = {
  hemotech: "vigor", predation: "vigor", chrono: "vigor",
  biotech: "regen", hydraulics: "regen", frequency: "regen",
  robotics: "aegis", refraction: "aegis", nanites: "aegis", tectonics: "aegis", plasma: "aegis",
  gravitics: "veil", stealth: "veil", terraforming: "veil",
  quantum: "dodge", ballistics: "dodge", ionics: "dodge",
  cryogenics: "slow", fission: "slow",
  psionics: "time", photonics: "time",
}

const BOON_TEXT: Record<Boon, L> = {
  vigor: { fr: "Vigueur : tu encaisses une blessure de plus avant de devoir fuir.", en: "Vigor: you can take one more wound before you must flee." },
  regen: { fr: "Sève : une blessure se referme toutes les 15 secondes.", en: "Sap: a wound closes every 15 seconds." },
  aegis: { fr: "Égide : le premier coup est absorbé.", en: "Aegis: the first blow is absorbed." },
  veil: { fr: "Voile : tu restes insaisissable plus longtemps après un coup.", en: "Veil: you stay untouchable longer after a hit." },
  dodge: { fr: "Instinct : un coup sur trois est esquivé.", en: "Instinct: one blow in three is dodged." },
  slow: { fr: "Engourdissement : le monde autour de toi ralentit.", en: "Numbness: the world around you slows down." },
  time: { fr: "Clairvoyance : 8 secondes de plus.", en: "Foresight: 8 more seconds." },
}

export class ArcadeScene extends Scene {
  private game: Mini | null = null
  private phase: "intro" | "count" | "play" | "end" = "intro"
  private lives = 3
  private maxLives = 3
  private boons = new Set<Boon>()
  private gear = false
  private aegis = false
  private regenT = 0
  private closed: L = { fr: "", en: "" }
  private inv = 0
  private elapsed = 0
  private last = 0
  private shake = 0
  private play_!: Container
  private hud!: { score: ReturnType<typeof txt>; hearts: Sprite[]; bar: Graphics; barW: number; clock: ReturnType<typeof txt> }
  private parts: { g: Graphics; vx: number; vy: number; life: number }[] = []

  build(): void {
    const run = G.run!
    const a = run.arcade
    if (!a) {
      run.screen = "event"
      this.go()
      return
    }
    const info = GAMES[a.kind]
    const lang = getLang()
    if (run.quick) {
      applyRunAccent()
      audio.setDrone(run.act, run.corruption)
    }
    for (const asp of run.aspects) if (BOON_OF[asp]) this.boons.add(BOON_OF[asp])
    this.gear = !a.started && hasKey(run, GEAR[a.kind])
    if (this.boons.has("vigor")) this.lives = this.maxLives = 4
    this.aegis = this.boons.has("aegis")
    this.closed = info.closed
    const x0 = 10
    const y0 = 74
    const w = W - 20
    const h = G.H - y0 - 14
    const frame = box(w + 4, h + 4, { fill: INK, border: palette.accent })
    frame.position.set(x0 - 2, y0 - 2)
    this.root.addChild(frame)
    const title = txt(info.name[lang].toUpperCase(), { size: 18, title: true, ax: 0.5, color: palette.accent })
    title.position.set(W / 2, 10)
    this.root.addChild(title)
    const score = txt("", { size: 22, ax: 0, color: PAPER })
    score.position.set(12, 38)
    this.root.addChild(score)
    const hearts: Sprite[] = []
    for (let i = 0; i < this.maxLives; i++) {
      const s = sprite(glyphTexture("heart", "accent"), 2)
      s.position.set(W - 20 - i * 24, 50)
      this.root.addChild(s)
      hearts.push(s)
    }
    const bar = new Graphics()
    this.root.addChild(bar)
    const clock = txt("", { size: 22, ax: 0.5, color: PAPER })
    clock.position.set(W / 2, 38)
    this.root.addChild(clock)
    this.hud = { score, hearts, bar, barW: w, clock }
    this.play_ = new Container()
    const mask = new Graphics().rect(x0, y0, w, h).fill(0xffffff)
    this.root.addChild(this.play_, mask)
    this.play_.mask = mask
    const rng = new Rng(seedFrom(a.seed, a.kind))
    const best = run.bestiary[Math.max(0, run.act - 1)] ?? run.bestiary[0]
    const foes = rng.shuffle([...best.species]).map((sp) => speciesTexture(sp))
    if (!foes.length) foes.push(speciesTexture(best.minion))
    const ctx: Ctx = {
      rng,
      x0,
      y0,
      w,
      h,
      layer: this.play_,
      hero: heroTexture(run.heroSprite, run.aspects),
      foes,
      hurt: () => this.hurt(),
      invuln: () => this.inv > 0,
      burst: (x, y, color, n = 8) => this.burst(x, y, color, n),
      gear: this.gear,
    }
    this.game = info.make(ctx)
    if (this.boons.has("time")) this.game.duration += 8
    this.refreshHud()
    const hit = new Graphics().rect(0, 0, W, G.H).fill({ color: 0, alpha: 0.001 })
    hit.eventMode = "static"
    const local = (e: FederatedPointerEvent): Pt => this.root.toLocal(e.global)
    let held = false
    hit.on("pointerdown", (e) => {
      if (this.phase !== "play") return
      held = true
      this.game?.down(local(e))
    })
    hit.on("globalpointermove", (e) => {
      if (held && this.phase === "play") this.game?.move(local(e))
    })
    const release = () => {
      if (!held) return
      held = false
      if (this.phase === "play") this.game?.up()
    }
    hit.on("pointerup", release)
    hit.on("pointerupoutside", release)
    this.root.addChild(hit)
    if (run.quick) {
      const quit = button("", 32, 26, () => {
        exitQuickBattle()
        audio.setCombat(false)
        audio.setDoom(false)
        this.go("title")
      }, { icon: "back" })
      quit.position.set(10, 6)
      this.root.addChild(quit)
    }
    if (a.started) {
      this.finish(true)
      return
    }
    this.intro(info.name[lang], info.how[lang], info.close(this.game.duration)[lang])
  }

  private intro(name: string, how: string, close: string): void {
    const o = new Container()
    const bg = new Graphics().rect(0, 0, W, G.H).fill({ color: INK, alpha: 0.82 })
    bg.eventMode = "static"
    o.addChild(bg)
    const lang = getLang()
    const hs = sprite(heroTexture(G.run!.heroSprite, G.run!.aspects), 4)
    hs.position.set(W / 2, G.H / 2 - 150)
    const n = txt(name, { size: 30, title: true, ax: 0.5, color: palette.accent, align: "center", wrap: W - 40 })
    n.position.set(W / 2, G.H / 2 - 100)
    const d = txt(how, { size: 20, ax: 0.5, align: "center", wrap: W - 50 })
    d.position.set(W / 2, G.H / 2 - 40)
    const rules = txt(
      G.run!.quick
        ? lang === "fr"
          ? `${close}\nTu as ${this.maxLives} vies. Abats tout avant la fin du temps.`
          : `${close}\nYou have ${this.maxLives} lives. Clear everything before time runs out.`
        : lang === "fr"
          ? `${close}\nChaque blessure laisse une mutation néfaste. Après ${this.maxLives}, tu dois fuir.\nTout abattre : un coffre cosmique.`
          : `${close}\nEach wound leaves a harmful mutation. After ${this.maxLives}, you must flee.\nSlay them all: a cosmic chest.`,
      { size: 18, ax: 0.5, align: "center", wrap: W - 50, color: 0xb8b3a6 },
    )
    rules.position.set(W / 2, d.y + d.height + 20)
    o.addChild(hs, n, d, rules)
    let gy = rules.y + rules.height + 16
    if (this.boons.size) {
      const bl = txt(lang === "fr" ? "Ta lignée s'éveille :" : "Your lineage awakens:", { size: 18, ax: 0.5, color: palette.accent })
      bl.position.set(W / 2, gy)
      o.addChild(bl)
      gy += bl.height + 6
      for (const bo of this.boons) {
        const bt = txt(BOON_TEXT[bo][lang], { size: 16, ax: 0.5, align: "center", wrap: W - 60, color: PAPER })
        bt.position.set(W / 2, gy)
        o.addChild(bt)
        gy += bt.height + 4
      }
    }
    if (this.gear) {
      const k = GEAR[G.run!.arcade!.kind]
      const gl = txt(lang === "fr" ? "Ton équipement :" : "Your gear:", { size: 18, ax: 0.5, color: palette.accent })
      gl.position.set(W / 2, gy + 6)
      o.addChild(gl)
      gy += gl.height + 12
      const ic = sprite(itemTexture(k), 3, 0.5, 0)
      ic.position.set(W / 2, gy)
      o.addChild(ic)
      gy += ic.height + 6
      const gt = txt(`${KEYS[k].name[lang]} — ${KEYS[k].desc[lang]}`, { size: 16, ax: 0.5, align: "center", wrap: W - 60, color: PAPER })
      gt.position.set(W / 2, gy)
      o.addChild(gt)
      gy += gt.height + 4
    }
    const go = txt(lang === "fr" ? "Toucher pour t'élancer" : "Tap to charge in", { size: 22, ax: 0.5, color: palette.accent })
    go.position.set(W / 2, gy + 24)
    o.addChild(go)
    for (const c of o.children) if (c !== bg) c.eventMode = "none"
    bg.on("pointertap", () => {
      o.destroy({ children: true })
      const run = G.run!
      if (run.arcade) {
        run.arcade.started = true
        if (this.gear) takeKey(run, GEAR[run.arcade.kind])
      }
      if (run.quick) audio.setCombat(true)
      persist()
      audio.play("door")
      this.countdown()
    })
    if (G.run!.quick) {
      const back = button(t("backToTitle"), 200, 40, () => {
        o.destroy({ children: true })
        exitQuickBattle()
        audio.setCombat(false)
        audio.setDoom(false)
        this.go("title")
      }, { icon: "back" })
      back.position.set(W / 2 - 100, G.H - 58)
      o.addChild(back)
    }
    this.root.addChild(o)
    let tt = 0
    const blink = () => {
      if (o.destroyed) return
      tt++
      go.alpha = tt % 2 ? 0.35 : 1
      window.setTimeout(blink, 450)
    }
    blink()
  }

  private countdown(): void {
    this.phase = "count"
    this.game?.update(0, 0)
    const lang = getLang()
    const steps = ["3", "2", "1", lang === "fr" ? "GO !" : "GO!"]
    const veil = new Graphics().rect(0, 0, W, G.H).fill({ color: INK, alpha: 0.45 })
    this.root.addChild(veil)
    const show = (i: number) => {
      if (this.root.destroyed) return
      const go = i === steps.length - 1
      const n = txt(steps[i], { size: go ? 56 : 72, title: true, ax: 0.5, ay: 0.5, color: go ? palette.accent : PAPER })
      n.position.set(W / 2, G.H / 2)
      this.root.addChild(n)
      audio.play(go ? "door" : "ui")
      this.spawn(
        tween(go ? 500 : 800, (k) => {
          if (n.destroyed) return
          n.scale.set(1.6 - 0.6 * Math.min(1, k * 3))
          n.alpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3
        }),
      )
      window.setTimeout(() => {
        if (!n.destroyed) n.destroy()
        if (go) veil.destroy()
        if (go) {
          this.phase = "play"
          this.last = performance.now()
        } else show(i + 1)
      }, go ? 450 : 800)
    }
    show(0)
  }

  private hurt(): boolean {
    if (this.inv > 0 || this.phase !== "play") return false
    if (this.aegis || (this.boons.has("dodge") && this.game!.rngHit())) {
      this.aegis = false
      this.inv = 0.9
      audio.play("block")
      return true
    }
    this.lives--
    this.regenT = 0
    this.inv = this.boons.has("veil") ? 2.8 : 1.6
    this.shake = 0.3
    this.hitFlash()
    audio.play("heroHit")
    buzz([30, 40, 30])
    this.refreshHud()
    if (this.lives <= 0) this.finish()
    return true
  }

  private hitFlash(): void {
    const f = new Graphics().rect(0, 0, W, G.H).fill({ color: palette.accent, alpha: 0.35 })
    this.root.addChild(f)
    const heart = this.hud.hearts[this.lives]
    this.spawn(
      tween(450, (k) => {
        if (!f.destroyed) f.alpha = 1 - k
        if (heart && !heart.destroyed) heart.scale.set(2 * (1 + 0.8 * Math.sin(k * Math.PI)))
        if (k >= 1 && !f.destroyed) f.destroy()
      }),
    )
  }

  private burst(x: number, y: number, color: number, n: number): void {
    for (let i = 0; i < n; i++) {
      const g = dot(color, 3, 3)
      g.position.set(x, y)
      const a = Math.random() * Math.PI * 2
      const v = 40 + Math.random() * 110
      this.play_.addChild(g)
      this.parts.push({ g, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.3 + Math.random() * 0.3 })
    }
  }

  private refreshHud(): void {
    const g = this.game
    if (!g) return
    this.hud.score.text = `${g.score} / ${g.max}`
    this.hud.hearts.forEach((s, i) => (s.alpha = i < this.lives ? 1 : 0.2))
    const left = Math.max(0, 1 - this.elapsed / g.duration)
    this.hud.bar.clear()
    this.hud.bar.rect(10, 66, this.hud.barW, 4).fill(SHADOW)
    this.hud.bar.rect(10, 66, this.hud.barW * left, 4).fill(left < 0.2 ? palette.accent : PAPER)
    const secs = Math.ceil(Math.max(0, g.duration - this.elapsed))
    this.hud.clock.text = `${secs}s`
    this.hud.clock.style.fill = left < 0.2 ? palette.accent : PAPER
  }

  protected _onTick(): void {
    super._onTick()
    const now = performance.now()
    const gap = now - this.last
    const dt = gap > 250 ? 0 : Math.min(0.05, Math.max(0, gap / 1000))
    this.last = now
    for (const p of [...this.parts]) {
      p.life -= dt
      p.g.x += p.vx * dt
      p.g.y += p.vy * dt
      p.g.alpha = Math.max(0, p.life * 2)
      if (p.life <= 0) {
        p.g.destroy()
        this.parts.splice(this.parts.indexOf(p), 1)
      }
    }
    if (this.phase !== "play" || !this.game) return
    const gdt = this.boons.has("slow") ? dt * 0.82 : dt
    this.elapsed += gdt
    this.inv = Math.max(0, this.inv - dt)
    if (this.boons.has("regen") && this.lives < this.maxLives) {
      this.regenT += dt
      if (this.regenT >= 15) {
        this.regenT = 0
        this.lives++
        this.refreshHud()
        audio.play("heal")
      }
    }
    this.shake = Math.max(0, this.shake - dt)
    this.play_.position.set(this.shake ? (Math.random() - 0.5) * 8 : 0, this.shake ? (Math.random() - 0.5) * 8 : 0)
    const before = this.game.score
    this.game.update(gdt, this.elapsed)
    if (this.phase !== "play") return
    if (this.game.score !== before || Math.floor(this.elapsed * 10) !== Math.floor((this.elapsed - gdt) * 10)) this.refreshHud()
    if (this.game.score >= this.game.max || this.elapsed >= this.game.duration) this.finish()
  }

  private finish(aborted = false): void {
    if (this.phase === "end") return
    this.phase = "end"
    const run = G.run!
    const g = this.game!
    const score = aborted ? 0 : g.score
    const lost = aborted ? 0 : this.maxLives - this.lives
    const max = g.max
    if (run.quick) {
      const tier = arcadeTier(score, max)
      audio.combatEnd(this.lives > 0 && score > 0)
      if (tier === 4) audio.play("passive")
      else if (this.lives <= 0) audio.play("death")
      else audio.play("reward")
      this.showEnd(score, max, lost, tier, [], aborted, this.closed)
      return
    }
    const res = finishArcade(run, score, max, lost)
    persist()
    if (res.tier === 4) audio.play("passive")
    else if (lost >= 3) audio.play("death")
    else audio.play("reward")
    this.showEnd(score, max, lost, res.tier, res.banes, aborted, this.closed)
  }

  private showEnd(score: number, max: number, lost: number, tier: number, banes: Mutation[], aborted: boolean, closed: L): void {
    const lang = getLang()
    const o = new Container()
    o.addChild(new Graphics().rect(0, 0, W, G.H).fill({ color: INK, alpha: 0.88 }))
    o.eventMode = "static"
    let y = 90
    const head = aborted
      ? lang === "fr" ? "Tu as rompu le combat" : "You broke off the fight"
      : score >= max
        ? lang === "fr" ? "PLUS RIEN NE BOUGE !" : "NOTHING STIRS ANYMORE!"
        : this.lives <= 0
          ? lang === "fr" ? "Tu as dû fuir" : "You had to flee"
          : closed[lang]
    const h = txt(head, { size: 28, title: true, ax: 0.5, color: palette.accent, align: "center", wrap: W - 30 })
    h.position.set(W / 2, y)
    o.addChild(h)
    y += h.height + 14
    const sc = txt(`${score} / ${max}`, { size: 40, ax: 0.5 })
    sc.position.set(W / 2, y)
    o.addChild(sc)
    y += sc.height + 10
    const chest = sprite(itemTexture(`chestBase${tier}`), 3)
    chest.position.set(W / 2, y + 24)
    o.addChild(chest)
    y += 56
    const cn = txt(t(`chest${tier}` as UiKey), { size: 22, ax: 0.5, color: tier >= 3 ? palette.accent : PAPER })
    cn.position.set(W / 2, y)
    o.addChild(cn)
    y += 40
    if (banes.length) {
      const bt = txt(lang === "fr" ? `${lost} blessure${lost > 1 ? "s" : ""} :` : `${lost} wound${lost > 1 ? "s" : ""}:`, { size: 19, ax: 0.5, color: 0xb8b3a6 })
      bt.position.set(W / 2, y)
      o.addChild(bt)
      y += 28
      for (const mu of banes) {
        const ic = sprite(mutationTexture(mu.icon), 2)
        ic.position.set(30, y + 12)
        const nm = txt(`${mu.name[lang]} — ${mutationText(mu, lang).join(" · ")}`, { size: 17, wrap: W - 70, color: PAPER })
        nm.position.set(50, y)
        o.addChild(ic, nm)
        y += Math.max(30, nm.height + 8)
      }
    }
    const quick = G.run?.quick
    if (quick) {
      let by = Math.max(y + 18, G.H - 204)
      const replay = button(t("quickReplay"), 240, 48, () => {
        o.destroy({ children: true })
        enterQuickBattle(quick)
        this.go()
      }, { accent: true, icon: "play" })
      replay.position.set(W / 2 - 120, by)
      o.addChild(replay)
      by += 56

      const change = button(t("quickChange"), 240, 44, () => {
        showQuickBattle((cfg) => {
          o.destroy({ children: true })
          enterQuickBattle(cfg)
          this.go()
        })
      }, { icon: "dice" })
      change.position.set(W / 2 - 120, by)
      o.addChild(change)
      by += 52

      const back = button(t("backToTitle"), 240, 44, () => {
        o.destroy({ children: true })
        exitQuickBattle()
        audio.setCombat(false)
        audio.setDoom(false)
        this.go("title")
      }, { icon: "back" })
      back.position.set(W / 2 - 120, by)
      o.addChild(back)
    } else {
      const b = button(lang === "fr" ? "Ouvrir le coffre" : "Open the chest", W - 80, 56, () => {
        persist()
        this.go()
      }, { accent: true })
      b.position.set(40, Math.max(y + 16, G.H - 110))
      o.addChild(b)
    }
    this.root.addChild(o)
  }
}
