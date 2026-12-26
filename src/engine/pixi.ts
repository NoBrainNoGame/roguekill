import { Composite, Lambda, Signal, Tween, type Chip, easeOutQuad } from "@ghom/booyah"
import { Application, Container, Filter, type FederatedPointerEvent, type FederatedWheelEvent, GlProgram, Graphics, Rectangle, TextureStyle } from "pixi.js"
import { INK } from "../gfx/palette"
import { setGhostFx, setRainbow, setScan } from "../ui/screenfx"
import { audio } from "./audio"
import { G, W, locked, persist, screenFor } from "./services"
import { firstTime, Roulette } from "./roulette"

const VERTEX = `in vec2 aPosition;
out vec2 vTextureCoord;
uniform vec4 uInputSize;
uniform vec4 uOutputFrame;
uniform vec4 uOutputTexture;
vec4 filterVertexPosition(void){
  vec2 position = aPosition * uOutputFrame.zw + uOutputFrame.xy;
  position.x = position.x * (2.0 / uOutputTexture.x) - 1.0;
  position.y = position.y * (2.0*uOutputTexture.z / uOutputTexture.y) - uOutputTexture.z;
  return vec4(position, 0.0, 1.0);
}
vec2 filterTextureCoord(void){ return aPosition * (uOutputFrame.zw * uInputSize.zw); }
void main(void){ gl_Position = filterVertexPosition(); vTextureCoord = filterTextureCoord(); }`

const FRAGMENT = `in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform float uTime;
uniform float uAmount;
float rand(vec2 co){ return fract(sin(dot(co, vec2(12.9898,78.233))) * 43758.5453); }
void main(){
  vec2 uv = vTextureCoord;
  float band = floor(uv.y * 48.0 + uTime * 9.0);
  float r = rand(vec2(band, floor(uTime * 24.0)));
  if (r < uAmount * 0.5) uv.x += (rand(vec2(band, 3.0)) - 0.5) * 0.05 * uAmount;
  float split = 0.003 * uAmount;
  vec4 c = texture(uTexture, uv);
  float rr = texture(uTexture, uv + vec2(split, 0.0)).r;
  float bb = texture(uTexture, uv - vec2(split, 0.0)).b;
  finalColor = vec4(rr, c.g, bb, c.a);
}`

let glitch: Filter | null = null
let glitchUntil = 0
let glitchAmount = 0

export async function initApp(): Promise<void> {
  TextureStyle.defaultOptions.scaleMode = "nearest"
  const app = new Application()
  await app.init({
    background: INK,
    resizeTo: window,
    antialias: false,
    resolution: Math.min(window.devicePixelRatio || 1, 3),
    autoDensity: true,
    preference: "webgl",
    roundPixels: true,
  })
  document.getElementById("app")!.appendChild(app.canvas)
  G.app = app
  G.world = new Container()
  G.scenes = new Container()
  G.overlay = new Container()
  G.fx = new Container()
  G.fx.eventMode = "none"
  G.world.addChild(G.scenes, G.overlay, G.fx)
  frameMask = new Graphics()
  app.stage.addChild(G.world, frameMask)
  G.world.mask = frameMask
  app.stage.eventMode = "static"
  applyLayout()
  try {
    glitch = new Filter({
      glProgram: new GlProgram({ vertex: VERTEX, fragment: FRAGMENT, name: "glitch" }),
      resources: { glitchUniforms: { uTime: { value: 0, type: "f32" }, uAmount: { value: 0, type: "f32" } } },
    })
  } catch {
    glitch = null
  }
  app.ticker.add(() => tickGlitch())
}

export function safeArea(): { top: number; right: number; bottom: number; left: number } {
  const el = document.getElementById("safe")
  if (!el) return { top: 0, right: 0, bottom: 0, left: 0 }
  const cs = getComputedStyle(el)
  const n = (v: string) => parseFloat(v) || 0
  return { top: n(cs.paddingTop), right: n(cs.paddingRight), bottom: n(cs.paddingBottom), left: n(cs.paddingLeft) }
}

let frameMask: Graphics | null = null
export const gameFrame = new Rectangle()
export const sceneFrame = new Rectangle()

export function applyLayout(): void {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const sa = safeArea()
  const top = sa.top + (G.settings?.extraTop ?? 0)
  const usableW = Math.max(200, vw - sa.left - sa.right)
  const usableH = Math.max(300, vh - top - sa.bottom)
  const scale = Math.min(usableW / W, usableH / 600)
  G.scale = scale
  G.H = Math.max(600, Math.floor(usableH / scale))
  G.world.scale.set(scale)
  G.world.x = Math.floor(sa.left + (usableW - W * scale) / 2)
  G.world.y = Math.floor(top)
  G.textRes = Math.min(4, Math.max(1, (window.devicePixelRatio || 1) * scale))
  G.app.stage.hitArea = new Rectangle(0, 0, vw, vh)
  gameFrame.x = G.world.x
  gameFrame.y = 0
  gameFrame.width = Math.ceil(W * scale)
  gameFrame.height = vh
  sceneFrame.x = 0
  sceneFrame.y = -G.world.y / scale
  sceneFrame.width = W
  sceneFrame.height = vh / scale
  frameMask?.clear().rect(gameFrame.x, gameFrame.y, gameFrame.width, gameFrame.height).fill({ color: 0xffffff })
}

export function triggerGlitch(amount: number, ms: number): void {
  if (!glitch) return
  glitchAmount = Math.max(glitchAmount, amount)
  glitchUntil = Math.max(glitchUntil, performance.now() + ms)
}

function tickGlitch(): void {
  if (!glitch) return
  const now = performance.now()
  const corr = G.run?.corruption ?? 0
  if (corr > 0 && now > glitchUntil && Math.random() < Math.min(0.004, corr * 0.00015 + G.glitchBoost)) {
    triggerGlitch(Math.min(1, 0.25 + corr / 40), 90 + Math.random() * 200)
  }
  const active = now < glitchUntil
  const u = glitch.resources.glitchUniforms.uniforms
  if (active) {
    u.uTime = now / 1000
    u.uAmount = glitchAmount
    if (G.world.filters !== null && (G.world.filters as Filter[])?.[0] === glitch) return
    G.world.filters = [glitch]
  } else if (G.world.filters) {
    G.world.filters = null
    glitchAmount = 0
  }
}

export interface PressHandlers {
  tap?: (e: FederatedPointerEvent) => void
  long?: (e: FederatedPointerEvent) => void
  dragStart?: (e: FederatedPointerEvent) => void
  dragMove?: (e: FederatedPointerEvent) => void
  dragEnd?: (e: FederatedPointerEvent) => void
  allowWhenLocked?: boolean
}

type DragHandlers = Pick<PressHandlers, "dragStart" | "dragMove" | "dragEnd">

const scrollers = new WeakMap<Container, DragHandlers>()

/** Makes `obj` scroll when dragged, including when the drag starts on a pressable child. */
export function pressScroll(obj: Container, drag: DragHandlers, scrollBy: (dy: number) => void): void {
  scrollers.set(obj, drag)
  press(obj, drag)
  obj.on("wheel", (e: FederatedWheelEvent) => {
    if (locked()) return
    scrollBy((-e.deltaY * (e.deltaMode === 1 ? 20 : 1)) / G.scale)
  })
}

function scrollerOf(obj: Container): DragHandlers | undefined {
  for (let p: Container | null = obj.parent; p; p = p.parent) {
    const s = scrollers.get(p)
    if (s) return s
  }
  return undefined
}

export function press(obj: Container, h: PressHandlers): void {
  obj.eventMode = "static"
  obj.cursor = "pointer"
  obj.on("pointerdown", (e: FederatedPointerEvent) => {
    if (locked() && !h.allowWhenLocked) return
    e.stopPropagation()
    const sx = e.global.x
    const sy = e.global.y
    const snap = { global: e.global.clone(), movementX: 0, movementY: 0 } as unknown as FederatedPointerEvent
    let moved = false
    let longFired = false
    let dragging = false
    let lastY = sy
    const drag: DragHandlers = h.dragStart ? h : (scrollerOf(obj) ?? h)
    const stage = G.app.stage
    const timer = window.setTimeout(() => {
      if (!moved && h.long) {
        longFired = true
        h.long(snap)
      }
    }, 380)
    const onMove = (ev: FederatedPointerEvent) => {
      const d = Math.hypot(ev.global.x - sx, ev.global.y - sy)
      if (!moved && d > 10 * G.scale) {
        moved = true
        clearTimeout(timer)
        if (drag.dragStart && !longFired) {
          dragging = true
          drag.dragStart(ev)
        }
        lastY = ev.global.y
      }
      if (dragging) {
        const dy = ev.global.y - lastY
        lastY = ev.global.y
        ;(ev as unknown as { dragDY: number }).dragDY = dy
        drag.dragMove?.(ev)
      }
    }
    const onUp = (ev: FederatedPointerEvent) => {
      clearTimeout(timer)
      stage.off("pointermove", onMove)
      stage.off("pointerup", onUp)
      stage.off("pointerupoutside", onUp)
      if (dragging) drag.dragEnd?.(ev)
      else if (!moved && !longFired) h.tap?.(ev)
    }
    stage.on("pointermove", onMove)
    stage.on("pointerup", onUp)
    stage.on("pointerupoutside", onUp)
  })
}

export function toLocal(c: Container, e: FederatedPointerEvent): { x: number; y: number } {
  const p = c.toLocal(e.global)
  return { x: p.x, y: p.y }
}

export function tween(duration: number, onTick: (t: number) => void, ease: (t: number) => number = easeOutQuad): Tween {
  let broken = false
  return new Tween({
    from: 0,
    to: 1,
    duration,
    easing: ease,
    onTick: (v: number) => {
      if (broken) return
      try {
        onTick(v)
      } catch (err) {
        broken = true
        console.warn("tween aborted", err)
      }
    },
  })
}

export abstract class Scene extends Composite {
  root!: Container
  roulette: Roulette | null = null
  private _builtH = 0
  private _resizeTimer = 0

  protected _onActivate(): void {
    this.root = new Container()
    G.scenes.addChild(this.root)
    this._builtH = G.H
    G.scene = this
    setRainbow(false)
    setScan(false)
    setGhostFx(this.ghostWanted())
    audio.setCombat(false)
    this.build()
  }

  protected _onTerminate(): void {
    this.roulette?.finish()
    this.roulette = null
    clearTimeout(this._resizeTimer)
    G.lock = 0
    this.root.destroy({ children: true })
    for (const c of [...G.overlay.children]) c.destroy({ children: true })
  }

  protected _onResize(): void {
    if (!this.root) return
    clearTimeout(this._resizeTimer)
    this._resizeTimer = window.setTimeout(() => {
      applyLayout()
      if (Math.abs(G.H - this._builtH) > 30 && this.state === "active") this.rebuild()
    }, 180)
  }

  abstract build(): void

  protected rainbowWanted(): boolean {
    return false
  }

  protected ghostWanted(): boolean {
    return false
  }

  protected _onTick(): void {
    this.roulette?.tick()
    const finale = G.run?.act === 4 && !G.run.quick
    setRainbow(this.rainbowWanted() || finale, this.rainbowWanted() ? 1 : 0.4)
    setGhostFx(this.ghostWanted())
    setScan(!!this.roulette)
  }

  startRoulette(key: string, onDone?: () => void): Roulette | null {
    if (!firstTime(key)) return null
    const r = new Roulette(() => {
      if (this.roulette === r) {
        this.roulette = null
        setScan(false)
      }
      if (this.state === "active") onDone?.()
    })
    this.roulette = r
    this.root.hitArea = new Rectangle(-60, -60, W + 120, G.H + 120)
    press(this.root, { tap: () => r.skip(), allowWhenLocked: true })
    return r
  }

  rebuild(): void {
    this.roulette?.finish()
    this.roulette = null
    this._builtH = G.H
    for (const c of this.root.removeChildren()) c.destroy({ children: true })
    this.build()
  }

  go(screen?: string): void {
    if (this.state !== "active") return
    persist()
    this.terminate(new Signal(screen ?? screenFor(G.run)))
  }

  play(chip: Chip): Promise<void> {
    return new Promise((resolve) => {
      G.lock += 1
      let done = false
      const finish = () => {
        if (done) return
        done = true
        clearTimeout(watchdog)
        G.lock = Math.max(0, G.lock - 1)
        resolve()
      }
      const watchdog = window.setTimeout(() => {
        console.warn("animation watchdog")
        try {
          if (c.state !== "inactive") c.terminate()
        } catch {
          /* already gone */
        }
        finish()
      }, 12000)
      let c: Chip
      try {
        c = this._activateChildChip(chip)
      } catch (err) {
        console.warn(err)
        finish()
        return
      }
      if (c.state === "inactive") finish()
      else c.once("terminated", finish)
    })
  }

  spawn(chip: Chip): void {
    if (this.state !== "active") return
    this._activateChildChip(chip)
  }
}

export function kinetic(owner: Container, scrollBy: (dy: number) => void): Pick<PressHandlers, "dragStart" | "dragMove" | "dragEnd"> {
  let vel = 0
  let lastT = 0
  let raf = 0
  const stop = () => {
    if (raf) cancelAnimationFrame(raf)
    raf = 0
  }
  return {
    dragStart: () => {
      stop()
      vel = 0
      lastT = performance.now()
    },
    dragMove: (e) => {
      const dy = (e as unknown as { dragDY: number }).dragDY / G.scale
      const now = performance.now()
      const dt = Math.max(1, now - lastT)
      lastT = now
      vel = vel * 0.6 + (dy / dt) * 16 * 0.4
      scrollBy(dy)
    },
    dragEnd: () => {
      if (performance.now() - lastT > 90) vel = 0
      let prev = performance.now()
      const step = (t: number) => {
        if (owner.destroyed || Math.abs(vel) < 0.3) return stop()
        const f = Math.min(4, (t - prev) / 16)
        prev = t
        scrollBy(vel * f)
        vel *= Math.pow(0.94, f)
        raf = requestAnimationFrame(step)
      }
      raf = requestAnimationFrame(step)
    },
  }
}

export function safeLambda(f: () => unknown): Chip {
  return new Lambda(() => {
    try {
      f()
    } catch (err) {
      console.warn("animation step skipped", err)
    }
  })
}
