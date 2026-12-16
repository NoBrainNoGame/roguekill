import { ColorMatrixFilter, Container } from "pixi.js"
import { audio } from "./audio"
import { buzz } from "./haptics"
import { G } from "./services"

interface Slot {
  lockAt: number
  next: number
  locked: boolean
  spin: () => void
  land: () => void
}

const revealed = new Set<string>()

export function firstTime(key: string): boolean {
  if (revealed.has(key)) return false
  revealed.add(key)
  return true
}

export class Roulette {
  private slots: Slot[] = []
  private start = performance.now()
  private lastTick = 0
  private maxLock = 0
  private watchdog = 0
  done = false

  constructor(private onDone?: () => void) {
    G.lock += 1
    this.armWatchdog(4000)
  }

  private armWatchdog(ms: number): void {
    clearTimeout(this.watchdog)
    this.watchdog = window.setTimeout(() => {
      if (!this.done) this.finish()
    }, ms)
  }

  private addSlot(s: Slot): void {
    this.slots.push(s)
    if (s.lockAt > this.maxLock) {
      this.maxLock = s.lockAt
      this.armWatchdog(Math.max(4000, this.maxLock + 1200))
    }
  }

  wrap(real: Container, lockAt: number, fake: () => Container): void {
    const parent = real.parent
    if (!parent) return
    const layer = new Container()
    layer.position.copyFrom(real.position)
    layer.scale.copyFrom(real.scale)
    parent.addChildAt(layer, parent.getChildIndex(real) + 1)
    real.visible = false
    const spin = () => {
      for (const ch of layer.removeChildren()) ch.destroy({ children: true })
      const f = fake()
      f.alpha = 0.4
      const gray = new ColorMatrixFilter()
      gray.desaturate()
      f.filters = [gray]
      layer.addChild(f)
    }
    spin()
    this.addSlot({
      lockAt,
      next: 0,
      locked: false,
      spin,
      land: () => {
        if (!layer.destroyed) layer.destroy({ children: true })
        real.visible = true
      },
    })
  }

  reveal(lockAt: number, ...objs: (Container | null | undefined)[]): void {
    const list = objs.filter((o): o is Container => !!o)
    for (const o of list) o.visible = false
    this.addSlot({
      lockAt,
      next: Infinity,
      locked: false,
      spin: () => {},
      land: () => {
        for (const o of list) if (!o.destroyed) o.visible = true
      },
    })
  }

  custom(lockAt: number, spin: () => void, land: () => void): void {
    spin()
    this.addSlot({ lockAt, next: 0, locked: false, spin, land })
  }

  skip(): void {
    const now = performance.now() - this.start
    for (const s of this.slots) if (!s.locked) s.lockAt = Math.min(s.lockAt, now)
    this.tick()
  }

  finish(): void {
    if (this.done) return
    clearTimeout(this.watchdog)
    for (const s of this.slots) {
      if (s.locked) continue
      s.locked = true
      try {
        s.land()
      } catch {
        /* target destroyed */
      }
    }
    this.done = true
    G.lock = Math.max(0, G.lock - 1)
    this.onDone?.()
  }

  tick(): void {
    if (this.done) return
    const now = performance.now() - this.start
    let landed = false
    let ticked = false
    for (const s of this.slots) {
      if (s.locked) continue
      if (now >= s.lockAt) {
        s.locked = true
        try {
          s.land()
        } catch {
          /* target destroyed */
        }
        landed = true
        continue
      }
      if (now >= s.next) {
        try {
          s.spin()
        } catch {
          s.locked = true
        }
        s.next = now + 45 + Math.max(0, 260 - (s.lockAt - now)) * 0.6
        ticked = true
      }
    }
    if (landed) {
      audio.play("card")
      buzz(8)
    } else if (ticked && now - this.lastTick > 80) {
      this.lastTick = now
      audio.play("draw")
    }
    if (this.slots.every((s) => s.locked)) {
      this.finish()
      audio.play("reward")
    }
  }
}
