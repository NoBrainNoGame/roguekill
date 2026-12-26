import { syncAchievements } from "../engine/playgames"
import { showTutorials } from "../ui/tutorials"
import { showCombatLog, showVessel } from "../ui/vessel"
import { itemDesc, itemLabel, scrollPanel, showCodex } from "../ui/codex"
import { isTrophy, nextReveal, revealOf, REVEALS, revealCost, TROPHIES } from "../game/unlocks"
import { DEPTH_MODS, depthLines, MAX_DEPTH } from "../game/depth"
import { BlurFilter, ColorMatrixFilter, Container, Graphics, Rectangle, Sprite } from "pixi.js"
import { audio } from "../engine/audio"
import { getLang, loc, t, tFor } from "../engine/i18n"
import { Sequence, Wait } from "@ghom/booyah"
import { Scene, press, triggerGlitch, tween, safeLambda } from "../engine/pixi"
import { buzz } from "../engine/haptics"
import { Rng, seedFrom } from "../engine/rng"
import { G, W, exitQuickBattle, persist } from "../engine/services"
import { enablePush, markAsked, pushAsked, pushState, pushSupported } from "../engine/push"
import { chosenLineages, forcedFrom, LINEAGE_WINS, maxLineages, slotAspects, recordRun, UNLOCKS, unlockedAspects, unlockedFamilies } from "../game/meta"
import { breedHero, DEFAULT_GENES, defaultGenes, type Gene, GENE_SOURCES, GENES, type GeneSrc, type Parent, pantheonParent } from "../game/genesis"
import { nextUid } from "../game/mods"
import { accentHue, chooseHero, newRun, rerollHero, rollHero } from "../game/run"
import { ASPECT_PERK, aspectName, cardText, passiveText, ultiText } from "../game/text"
import { computeMods } from "../game/mods"
import { ALL_ASPECTS, type Aspect, type Card, type HeroDef, type Legacy, type Loc, type RunState } from "../game/types"
import { generateHero } from "../gen/heroes"
import { INK, PAPER, SHADOW, palette, setAccentHue, setGhost } from "../gfx/palette"
import { aspectIconTexture, glyphTexture, heroTexture, potionTex, passiveTex, speciesTexture } from "../gfx/sprites"
import { abandonRun, inspectPassive, overlayBase, showDeck, showMenu } from "../ui/hud"
import { enterQuickBattle, showQuickBattle } from "../ui/quick"
import { aspectChip, box, button, cardView, CARD_H, CARD_ROW_GAP, CARD_W, closeInspector, inspect, inspectAspect, inspectCard, sprite, TALL_H, txt } from "../ui/kit"
import { inspectConsumable } from "./map"
import { pairSynergies, synergyText } from "../game/synergies"
import { setRainbow } from "../ui/screenfx"

export function applyRunAccent(): void {
  if (G.run && G.run.screen !== "heroSelect") setAccentHue(G.settings.hue ?? accentHue(G.run))
}

function starfield(root: Container, n = 50): void {
  const g = new Graphics()
  for (let i = 0; i < n; i++) {
    const x = Math.floor(Math.random() * W)
    const y = Math.floor(Math.random() * G.H)
    g.rect(x, y, 2, 2).fill({ color: i % 7 === 0 ? palette.accent : SHADOW })
  }
  root.addChild(g)
}

const DRIFT_BEH = ["brute", "archer", "mortar", "charger", "hexer", "summoner", "guardian", "kamikaze", "harpooner", "shover", "leech", "blinker", "pyro", "healer", "siege", "caller"]
const DRIFT_TR = ["shielded", "jammed", "flying", "mirage", "thorns", "heavy", "swift", "explosive", "regen", "splitting", "berserk", "pyrophore"]

interface Shot {
  g: Graphics
  vx: number
  vy: number
  owner: Drifter | HeroHunter
  fg: boolean
  depth: number
  fromHero?: boolean
}

interface HeroHunter {
  s: Sprite
  vx: number
  vy: number
  speed: number
  head: number
  cruise: number
  target: number
  mode: "cruise" | "turn" | "dash" | "stop" | "aim"
  modeUntil: number
  depth: number
  sx: number
  sweep: boolean
  bountyTarget: Drifter | null
  targetEnemy: Drifter | null
  fireReadyAt: number
  aimShotAt: number
  leaving: boolean
  leavePauseUntil: number
  leaveAngle: number
  dodgeUntil: number
  dodgeAngle: number
}

interface StarLayer {
  a: Graphics
  b: Graphics
  y: number
  speed: number
}

interface Boom {
  g: Graphics
  vx: number
  vy: number
  life: number
  max: number
  ring?: boolean
}

interface Drifter {
  s: Sprite
  vx: number
  vy: number
  spin: number
  turn: number
  speed: number
  head: number
  cruise: number
  target: number
  mode: "cruise" | "dash" | "turn" | "stop" | "aim"
  modeUntil: number
  sx: number
  depth: number
  base: number
  shade: number
  dieAt: number
  fg: boolean
  spec: { sprite: number; body: number; tier: string; behaviors: string[]; traits: string[] }
  glitchUntil: number
  nextGlitch: number
}

function rollSpec(rng: Rng): Drifter["spec"] {
  const r = rng.next()
  const tier = r < 0.12 ? "boss" : r < 0.35 ? "elite" : r < 0.45 ? "minion" : "normal"
  const behaviors = [rng.pick(DRIFT_BEH)]
  if (tier === "boss" || rng.chance(0.25)) behaviors.push(rng.pick(DRIFT_BEH.filter((b) => b !== behaviors[0])))
  const nt = tier === "minion" ? 0 : tier === "boss" ? rng.int(1, 3) : tier === "elite" ? rng.int(1, 2) : rng.int(0, 1)
  const traits = rng.sample(DRIFT_TR, nt)
  return { sprite: Math.floor(rng.next() * 2 ** 31), body: rng.int(0, 8), tier, behaviors, traits }
}

const BG_DRIFTERS = 14
const HERO_INTERVAL_MS = 60_000
const DEPTH_HIT_TOL = 0.14

export class TitleScene extends Scene {
  private armed = false
  private drifters: Drifter[] = []
  private shots: Shot[] = []
  private booms: Boom[] = []
  private starLayers: StarLayer[] = []
  private hero: HeroHunter | null = null
  private back!: Container
  private front!: Container
  private lastTick = 0
  private simMs = 0
  private nextHeroAt = HERO_INTERVAL_MS
  private nextRefillAt = 0
  private nextFgAt = 16_000
  private focus = 0
  private bgBlur = new BlurFilter({ strength: 0, quality: 3 })
  private fgBlur = new BlurFilter({ strength: 2, quality: 3 })
  private fgSolid = new ColorMatrixFilter()
  private driftRng = new Rng(Math.floor(Math.random() * 2 ** 31))

  build(): void {
    if (G.run?.quick) {
      exitQuickBattle()
      audio.setCombat(false)
      audio.setDoom(false)
    }
    setAccentHue((Date.now() / 60000) % 1)
    const scene = new Container()
    scene.filters = [this.bgBlur]
    this.bgBlur.enabled = false
    this.focus = 0
    this.root.addChild(scene)
    this.buildParallaxStars(scene)
    this.back = new Container()
    this.back.sortableChildren = true
    scene.addChild(this.back)
    this.drifters = []
    this.shots = []
    this.booms = []
    this.hero = null
    this.lastTick = 0
    this.simMs = 0
    this.nextHeroAt = HERO_INTERVAL_MS
    this.nextRefillAt = 0
    this.nextFgAt = this.driftRng.int(12_000, 24_000)
    for (let i = 0; i < BG_DRIFTERS; i++) this.spawnDrifter(false, true)
    const fadeH = 110
    const fadeG = new Graphics()
    for (let i = 0; i < fadeH; i += 2) {
      const p = i / fadeH
      fadeG.rect(0, G.H - fadeH + i, W, 2).fill({ color: INK, alpha: p * p })
    }
    fadeG.eventMode = "none"
    scene.addChild(fadeG)
    const bgHit = new Graphics().rect(0, 0, W, G.H).fill({ color: 0, alpha: 0.001 })
    bgHit.eventMode = "static"
    bgHit.on("pointertap", (e) => {
      const p = this.back.toLocal(e.global)
      this.onEnemyTap(p.x, p.y)
    })
    scene.addChild(bgHit)
    const ui = new Container()
    scene.addChild(ui)
    const studio = txt("NoBrainNoGame", { size: 13, ax: 0.5, color: 0x9a968c })
    studio.position.set(W / 2, G.H * 0.2 - 18)
    ui.addChild(studio)
    const shadow = txt("ROGUEKILL", { size: 40, title: true, ax: 0.5, color: palette.accent })
    shadow.position.set(W / 2 + 3, G.H * 0.2 + 3)
    ui.addChild(shadow)
    const title = txt("ROGUEKILL", { size: 40, title: true, ax: 0.5, color: PAPER })
    title.position.set(W / 2, G.H * 0.2)
    ui.addChild(title)
    const sub = txt(t("subtitle"), { size: 20, ax: 0.5, color: 0xa9a59b })
    sub.position.set(W / 2, G.H * 0.2 + 56)
    ui.addChild(sub)
    let y = G.H * 0.46
    const add = (label: string, fn: () => void, accent = false, sub2?: string, icon?: string) => {
      const b = button(label, 250, sub2 ? 54 : 46, fn, { accent, sub: sub2, icon, bgAlpha: 0.5 })
      b.position.set(W / 2 - 125, y)
      ui.addChild(b)
      y += sub2 ? 64 : 56
      return b
    }
    const run = G.run && !G.run.ended ? G.run : null
    if (run) add(t("continue"), () => this.go(), true, run.heroName[getLang()] ? `${loc(run.heroName).split(",")[0]} · ${t("act", { n: run.act })}` : undefined, "play")
    const nb = add(t("newRun"), () => {
      if (run && !this.armed) {
        this.armed = true
        ;(nb.children[1] as ReturnType<typeof txt>).text = t("abandonConfirm")
        return
      }
      if (run) abandonRun()
      this.startRun(Math.floor(Math.random() * 2 ** 31))
    }, !run, undefined, "door")
    add(t("quickBattle"), () => showQuickBattle((cfg) => {
      enterQuickBattle(cfg)
      this.go()
    }), false, undefined, "strike")
    const half = (label: string, fn: () => void, icon: string, x: number) => {
      const b = button(label, 122, 46, fn, { icon, bgAlpha: 0.5, size: 18 })
      b.position.set(x, y)
      ui.addChild(b)
    }
    half(t("codex"), () => this.showLore(), "book", W / 2 - 125)
    half(t("tutorials"), () => showTutorials(), "play", W / 2 + 3)
    y += 56
    add(t("settings"), () => showMenu(() => {}, () => {}, () => this.rebuild()), false, undefined, "gear")
    const foot = txt(t("stats", { r: G.meta.runs, w: G.meta.wins, b: G.meta.bestAct }), { size: 16, ax: 0.5, color: 0x77746c })
    foot.position.set(W / 2, G.H - 28)
    ui.addChild(foot)
    this.front = new Container()
    this.front.eventMode = "none"
    this.front.filters = [this.fgBlur, this.fgSolid]
    this.root.addChild(this.front)
    const shield = new Container()
    shield.eventMode = "static"
    shield.hitArea = { contains: (x: number, y: number) => this.fgFocused() || !!this.fgAt(x, y) }
    shield.on("pointertap", (e) => {
      const p = this.back.toLocal(e.global)
      this.onEnemyTap(p.x, p.y)
    })
    this.root.addChild(shield)
    if (G.meta.runs >= 1 && pushSupported() && !pushAsked()) {
      const root = this.root
      window.setTimeout(() => {
        if (root.destroyed || pushAsked()) return
        void pushState().then((st) => {
          if (st !== "off" || root.destroyed) return
          markAsked()
          const fr = getLang() === "fr"
          inspect(fr ? "Nouveautés" : "What's new", [
            fr ? "L'acte IV est arrivé : refinis l'acte III avec une lignée déjà victorieuse pour l'ouvrir." : "Act IV is here: finish act III again with a lineage that already did to open it.",
            fr ? "Veux-tu être prévenu des prochaines grandes mises à jour ? (Désactivable dans Paramètres › Jeu.)" : "Want to hear about the next big updates? (Can be turned off in Settings › Game.)",
            {
              text: "",
              chips: [
                { label: fr ? "Activer les notifications" : "Turn on notifications", act: () => { closeInspector(); void enablePush() } },
                { label: fr ? "Plus tard" : "Later", act: () => closeInspector() },
              ],
            },
          ])
        })
      }, 1500)
    }
  }

  private buildParallaxStars(root: Container): void {
    this.starLayers = []
    const specs = [
      { n: 34, speed: 1.6, alpha: 0.42, size: 1.5, accentEvery: 15 },
      { n: 24, speed: 3.8, alpha: 0.7, size: 2, accentEvery: 9 },
      { n: 16, speed: 7.2, alpha: 1, size: 2, accentEvery: 6 },
    ]
    for (const sp of specs) {
      const pts: { x: number; y: number; color: number }[] = []
      for (let i = 0; i < sp.n; i++) {
        pts.push({
          x: Math.floor(Math.random() * W),
          y: Math.floor(Math.random() * G.H),
          color: i % sp.accentEvery === 0 ? palette.accent : SHADOW,
        })
      }
      const makeTile = () => {
        const g = new Graphics()
        for (const p of pts) g.rect(p.x, p.y, sp.size, sp.size).fill({ color: p.color, alpha: sp.alpha })
        g.eventMode = "none"
        return g
      }
      const a = makeTile()
      const b = makeTile()
      b.y = -G.H
      root.addChild(a, b)
      this.starLayers.push({ a, b, y: 0, speed: sp.speed })
    }
  }

  private spawnDrifter(fg: boolean, anywhere = false): void {
    const rng = this.driftRng
    const spec = rollSpec(rng)
    const depth = fg ? 1 : rng.float(0.15, 0.75)
    const s = sprite(speciesTexture(spec), fg ? 8 : 1.5 + depth * 2.5)
    s.anchor.set(0.5)
    s.eventMode = "none"
    const speed = fg ? rng.float(70, 110) : 8 + depth * 26
    const ang = rng.float(0, Math.PI * 2)
    let vx = Math.cos(ang) * speed
    let vy = Math.sin(ang) * speed * 0.6
    const m = 60
    if (anywhere) s.position.set(rng.float(0, W), rng.float(0, G.H))
    else {
      const side = rng.int(0, 3)
      if (fg) {
        const edge = [
          [-m, rng.float(-m, G.H + m)],
          [W + m, rng.float(-m, G.H + m)],
          [rng.float(-m, W + m), -m],
          [rng.float(-m, W + m), G.H + m],
        ][side]
        s.position.set(edge[0], edge[1])
        const tx = rng.float(W * 0.15, W * 0.85)
        const ty = rng.float(G.H * 0.42, G.H * 0.8)
        const a = Math.atan2(ty - edge[1], tx - edge[0]) + rng.float(-0.25, 0.25)
        vx = Math.cos(a) * speed
        vy = Math.sin(a) * speed
      } else if (side === 0) {
        s.position.set(-m, rng.float(0, G.H))
        vx = Math.abs(vx)
      } else if (side === 1) {
        s.position.set(W + m, rng.float(0, G.H))
        vx = -Math.abs(vx)
      } else if (side === 2) {
        s.position.set(rng.float(0, W), -m)
        vy = Math.abs(vy) + 6
      } else {
        s.position.set(rng.float(0, W), G.H + m)
        vy = -Math.abs(vy) - 6
      }
    }
    const base = 1
    const v = Math.round(55 + depth * 170)
    const shade = fg ? 0xffffff : (v << 16) | (v << 8) | v
    s.alpha = base
    s.tint = shade
    const sx = Math.abs(s.scale.x)
    s.rotation = Math.atan2(vy, vx) + Math.PI / 2
    s.zIndex = Math.round(depth * 1000)
    ;(fg ? this.front : this.back).addChild(s)
    const cruise = Math.hypot(vx, vy)
    this.drifters.push({
      s,
      vx,
      vy,
      spin: 0,
      turn: 0,
      speed: cruise,
      head: Math.atan2(vy, vx),
      cruise,
      target: cruise,
      mode: "cruise",
      modeUntil: this.simMs + rng.int(1200, 3500),
      sx,
      depth,
      base,
      shade,
      dieAt: fg ? this.simMs + 14000 : Infinity,
      fg,
      spec,
      glitchUntil: 0,
      nextGlitch: this.simMs + rng.int(fg ? 3000 : 6000, fg ? 7000 : 16000),
    })
  }

  private fgFocused(): boolean {
    const pad = 48
    return this.drifters.some((d) => d.fg && !d.s.destroyed && d.s.x > pad && d.s.x < W - pad && d.s.y > pad && d.s.y < G.H - pad)
  }

  private fgAt(x: number, y: number): Drifter | undefined {
    return this.drifters.find((d) => d.fg && !d.s.destroyed && Math.hypot(d.s.x - x, d.s.y - y) <= Math.max(d.s.texture.width, d.s.texture.height) * d.sx * 0.6)
  }

  private onEnemyTap(x: number, y: number): void {
    const fg = this.fgAt(x, y)
    if (fg) {
      buzz(30)
      this.explode(fg)
      return
    }
    let picked: Drifter | null = null
    let bestScore = Infinity
    for (const d of this.drifters) {
      if (d.fg || d.s.destroyed) continue
      const rad = Math.max(24, Math.max(d.s.texture.width, d.s.texture.height) * d.sx * 0.75)
      const dist = Math.hypot(d.s.x - x, d.s.y - y)
      if (dist <= rad) {
        // Prefer closest to pointer, breaking ties by closer depth
        const score = dist - d.depth * 6
        if (score < bestScore) {
          bestScore = score
          picked = d
        }
      }
    }
    if (!picked) return
    audio.play("ui")
    // Subtle target lock ping ring around clicked enemy
    const ring = new Graphics()
    ring.circle(0, 0, Math.max(10, picked.sx * 5)).stroke({ color: palette.accent, width: 2 })
    ring.position.set(picked.s.x, picked.s.y)
    ring.zIndex = Math.round(picked.depth * 1000) + 1
    this.back.addChild(ring)
    this.booms.push({ g: ring, vx: 0, vy: 0, life: 0, max: 0.28, ring: true })

    if (!this.hero) {
      this.spawnHero(picked)
    } else if (!this.hero.sweep) {
      this.hero.bountyTarget = picked
      this.hero.targetEnemy = picked
      this.hero.leaving = false
      this.hero.leavePauseUntil = 0
      if (this.hero.mode === "aim") this.hero.mode = "stop"
    } else {
      this.hero.targetEnemy = picked
      if (this.hero.mode === "aim") this.hero.mode = "stop"
    }
  }

  private spawnHero(bountyTarget?: Drifter): void {
    const rng = this.driftRng
    const aspects = rng.sample([...ALL_ASPECTS], 2)
    const spriteSeed = Math.floor(rng.next() * 2 ** 31)
    const sweep = !bountyTarget
    const depth = bountyTarget ? Math.max(0.18, Math.min(0.72, bountyTarget.depth + rng.float(-0.18, 0.18))) : 0.5
    const sx = 1.5 + depth * 2.5
    const s = sprite(heroTexture(spriteSeed, aspects), sx)
    s.anchor.set(0.5)
    s.eventMode = "none"
    const v = Math.round(115 + depth * 140)
    s.tint = (v << 16) | (v << 8) | v
    s.zIndex = Math.round(depth * 1000)
    const m = 42
    let start: [number, number]
    if (bountyTarget) {
      const tx = Math.max(24, Math.min(W - 24, bountyTarget.s.x))
      const ty = Math.max(24, Math.min(G.H - 24, bountyTarget.s.y))
      const candidates: [number, [number, number]][] = [
        [tx, [-m, ty]],
        [W - tx, [W + m, ty]],
        [ty, [tx, -m]],
        [G.H - ty, [tx, G.H + m]],
      ]
      candidates.sort((a, b) => a[0] - b[0])
      start = candidates[0][1]
    } else {
      const side = rng.int(0, 3)
      const edges: [number, number][] = [
        [-m, rng.float(G.H * 0.15, G.H * 0.85)],
        [W + m, rng.float(G.H * 0.15, G.H * 0.85)],
        [rng.float(W * 0.15, W * 0.85), -m],
        [rng.float(W * 0.15, W * 0.85), G.H + m],
      ]
      start = edges[side]
    }
    s.position.set(start[0], start[1])
    const aimX = bountyTarget ? bountyTarget.s.x : W * 0.5
    const aimY = bountyTarget ? bountyTarget.s.y : G.H * 0.5
    const head = Math.atan2(aimY - start[1], aimX - start[0])
    const cruise = 60
    s.rotation = head + Math.PI / 2
    this.back.addChild(s)
    this.hero = {
      s,
      vx: Math.cos(head) * cruise,
      vy: Math.sin(head) * cruise,
      speed: cruise * 1.4,
      head,
      cruise,
      target: cruise * 1.4,
      mode: "cruise",
      modeUntil: this.simMs + 450,
      depth,
      sx,
      sweep,
      bountyTarget: bountyTarget ?? null,
      targetEnemy: bountyTarget ?? null,
      fireReadyAt: this.simMs + (bountyTarget ? 220 : 350),
      aimShotAt: 0,
      leaving: false,
      leavePauseUntil: 0,
      leaveAngle: head,
      dodgeUntil: 0,
      dodgeAngle: head,
    }
  }

  protected _onTick(): void {
    super._onTick()
    const rawNow = performance.now()
    const rawGap = this.lastTick ? rawNow - this.lastTick : 0
    this.lastTick = rawNow
    // Ignore large gaps after background pause so timers never burst
    const dt = rawGap > 250 ? 0 : Math.min(0.05, Math.max(0, rawGap / 1000))
    this.simMs += dt * 1000
    const now = this.simMs
    const rng = this.driftRng
    const m = 90

    // Very slow parallax starfield drift
    for (const l of this.starLayers) {
      l.y = (l.y + l.speed * dt) % G.H
      l.a.y = l.y
      l.b.y = l.y - G.H
    }

    // Spawn a random hero hunter every 60s of active title screen time
    if (!this.hero && now >= this.nextHeroAt && this.drifters.some((d) => !d.fg && !d.s.destroyed)) {
      this.spawnHero()
    }

    // Gradual repopulation & occasional foreground flyby when no full-sweep hero is active
    if (!this.hero?.sweep) {
      const bgCount = this.drifters.filter((d) => !d.fg && !d.s.destroyed).length
      if (bgCount < BG_DRIFTERS && now >= this.nextRefillAt) {
        this.spawnDrifter(false, false)
        this.nextRefillAt = now + 280
      }
      if (now >= this.nextFgAt && !this.drifters.some((d) => d.fg)) {
        this.spawnDrifter(true, false)
        this.nextFgAt = now + rng.int(16_000, 28_000)
      }
    }

    const over = this.fgFocused()
    this.focus = Math.max(0, Math.min(1, this.focus + (over ? 4 : -3) * dt))
    this.fgBlur.strength = 2 * (1 - this.focus)
    this.fgBlur.enabled = this.focus < 0.98
    this.fgSolid.enabled = this.fgBlur.enabled
    const k = 1 + 1.2 * (1 - this.focus)
    this.fgSolid.matrix = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, k, 0]
    this.bgBlur.strength = 4 * this.focus
    this.bgBlur.enabled = this.focus > 0.02

    for (const sh of [...this.shots]) {
      sh.g.x += sh.vx * dt
      sh.g.y += sh.vy * dt
      let hit: Drifter | undefined
      if (!sh.g.destroyed) {
        // Enemy shots on the same depth plane approaching the hero are deflected cleanly
        if (!sh.fromHero && !sh.fg && this.hero && !this.hero.s.destroyed && Math.abs(sh.depth - this.hero.depth) < DEPTH_HIT_TOL) {
          const hd = Math.hypot(sh.g.x - this.hero.s.x, sh.g.y - this.hero.s.y)
          if (hd < 15) {
            this.spark(sh.g.x, sh.g.y, this.hero.depth)
            sh.g.destroy()
            this.shots.splice(this.shots.indexOf(sh), 1)
            continue
          }
        }
        hit = this.drifters.find(
          (d) =>
            d !== sh.owner &&
            d.fg === sh.fg &&
            !d.s.destroyed &&
            (d.fg || Math.abs(sh.depth - d.depth) < DEPTH_HIT_TOL) &&
            Math.hypot(sh.g.x - d.s.x, sh.g.y - d.s.y) < Math.max(d.s.texture.width, d.s.texture.height) * d.sx * (sh.fromHero ? 0.55 : 0.45),
        )
      }
      if (hit) {
        sh.g.destroy()
        this.shots.splice(this.shots.indexOf(sh), 1)
        this.explode(hit)
      } else if (sh.g.destroyed || sh.g.x < -m || sh.g.x > W + m || sh.g.y < -m || sh.g.y > G.H + m) {
        if (!sh.g.destroyed) sh.g.destroy()
        this.shots.splice(this.shots.indexOf(sh), 1)
      }
    }

    for (const b of [...this.booms]) {
      b.life += dt
      const p = b.life / b.max
      if (b.g.destroyed || p >= 1) {
        if (!b.g.destroyed) b.g.destroy()
        this.booms.splice(this.booms.indexOf(b), 1)
        continue
      }
      if (b.ring) {
        b.g.scale.set(0.4 + p * 2.2)
        b.g.alpha = (1 - p) * 0.8
      } else {
        b.g.x += b.vx * dt
        b.g.y += b.vy * dt
        b.g.alpha = 1 - p
      }
    }

    for (const d of [...this.drifters]) {
      if (d.s.destroyed) continue
      this.steer(d, now, dt)
      d.s.x += d.vx * dt
      d.s.y += d.vy * dt
      const glitching = now < d.glitchUntil
      if (now > d.nextGlitch) {
        d.glitchUntil = now + rng.int(80, 220)
        d.nextGlitch = now + rng.int(d.fg ? 3500 : 9000, d.fg ? 8000 : 22000)
        if (rng.chance(0.15)) {
          d.spec = rollSpec(rng)
          d.s.texture = speciesTexture(d.spec)
        }
      }
      if (glitching) {
        d.s.tint = rng.chance(0.5) ? palette.accent : 0xffffff
        d.s.skew.x = rng.float(-0.4, 0.4)
        d.s.alpha = rng.chance(0.3) ? d.base * 0.3 : d.base
        d.s.x += rng.int(-3, 3)
        if (rng.chance(0.08)) d.s.texture = speciesTexture(rollSpec(rng))
      } else {
        d.s.tint = d.shade
        d.s.skew.x = 0
        d.s.alpha = d.base
        if (d.s.texture !== speciesTexture(d.spec)) d.s.texture = speciesTexture(d.spec)
      }
      if (!d.fg) {
        // Background enemies wrap seamlessly to the opposite screen edge
        const wm = Math.max(20, Math.max(d.s.texture.width, d.s.texture.height) * d.sx * 0.55)
        if (d.s.x < -wm) d.s.x = W + wm
        else if (d.s.x > W + wm) d.s.x = -wm
        if (d.s.y < -wm) d.s.y = G.H + wm
        else if (d.s.y > G.H + wm) d.s.y = -wm
      } else {
        const dying = now > d.dieAt
        if (dying) d.s.alpha = Math.max(0, d.base * (1 - (now - d.dieAt) / 1200))
        if (d.s.x < -m || d.s.x > W + m || d.s.y < -m || d.s.y > G.H + m || (dying && now - d.dieAt > 1200)) {
          d.s.destroy()
          this.drifters.splice(this.drifters.indexOf(d), 1)
          this.nextFgAt = now + rng.int(16_000, 28_000)
        }
      }
    }

    if (this.hero) this.tickHero(this.hero, now, dt)
  }

  private tickHero(h: HeroHunter, now: number, dt: number): void {
    if (h.s.destroyed) {
      this.hero = null
      return
    }
    const SHOT_V = 290
    const angleDiff = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from))
    const bgFoes = this.drifters.filter((d) => !d.fg && !d.s.destroyed)

    // 1. Check if mission is complete (full sweep cleaned OR clicked bounty target eliminated)
    const missionDone = h.sweep
      ? bgFoes.length === 0
      : !h.bountyTarget || h.bountyTarget.s.destroyed || !bgFoes.includes(h.bountyTarget)
    if (missionDone) {
      if (!h.leaving) {
        if (!h.leavePauseUntil) {
          h.leavePauseUntil = now + (h.sweep ? 450 : 280)
          h.mode = "stop"
          h.target = 0
        }
        if (now >= h.leavePauseUntil) {
          h.leaving = true
          h.mode = "dash"
          h.target = h.cruise * 2.4
          // Head toward nearest edge to exit cleanly
          const dists: [number, number][] = [
            [h.s.x, Math.PI],
            [W - h.s.x, 0],
            [h.s.y, -Math.PI / 2],
            [G.H - h.s.y, Math.PI / 2],
          ]
          dists.sort((a, b) => a[0] - b[0])
          h.leaveAngle = dists[0][1]
        }
      }
    } else {
      h.leaving = false
      h.leavePauseUntil = 0
    }

    // 2. Smart AI steering: calm tactical range control + 3D depth matching
    let wantHead = h.head
    let wantDepth = h.depth
    let turnRate = 7.5
    const MAX_RANGE = 210
    const STOP_RANGE = 150
    const DEPTH_SPEED = 0.75

    if (h.leaving) {
      wantHead = h.leaveAngle
      wantDepth = 0.65
      h.mode = "dash"
      h.target = h.cruise * 2.4
    } else if (missionDone) {
      h.mode = "stop"
      h.target = 0
    } else {
      // Lock onto one enemy at a time (bounty target in click mode, or nearest in 3D in sweep mode)
      if (!h.sweep) {
        h.targetEnemy = h.bountyTarget
      } else if (!h.targetEnemy || h.targetEnemy.s.destroyed || !bgFoes.includes(h.targetEnemy)) {
        let best: Drifter | null = null
        let bestD = Infinity
        for (const f of bgFoes) {
          const d = Math.hypot(f.s.x - h.s.x, f.s.y - h.s.y, (f.depth - h.depth) * 190)
          if (d < bestD) {
            bestD = d
            best = f
          }
        }
        h.targetEnemy = best
        if (h.mode === "aim") h.mode = "stop"
      }

      // Only dodge enemy shots that are on the same depth plane
      if (now >= h.dodgeUntil && h.mode !== "aim") {
        for (const sh of this.shots) {
          if (sh.fromHero || sh.fg || sh.g.destroyed) continue
          if (Math.abs(sh.depth - h.depth) >= DEPTH_HIT_TOL) continue
          const rx = h.s.x - sh.g.x
          const ry = h.s.y - sh.g.y
          const v2 = sh.vx * sh.vx + sh.vy * sh.vy
          if (v2 < 1) continue
          const tClosest = (rx * sh.vx + ry * sh.vy) / v2
          if (tClosest > 0 && tClosest < 0.55) {
            const cx = sh.g.x + sh.vx * tClosest - h.s.x
            const cy = sh.g.y + sh.vy * tClosest - h.s.y
            if (Math.hypot(cx, cy) < 22) {
              const shotAng = Math.atan2(sh.vy, sh.vx)
              const cross = sh.vx * ry - sh.vy * rx
              h.dodgeAngle = shotAng + (cross >= 0 ? Math.PI / 2 : -Math.PI / 2)
              h.dodgeUntil = now + 240
              h.mode = "dash"
              h.target = h.cruise * 2.1
              break
            }
          }
        }
      }

      const tgt = h.targetEnemy
      if (now < h.dodgeUntil) {
        wantHead = h.dodgeAngle
        turnRate = 9
        h.mode = "dash"
        h.target = h.cruise * 2.1
      } else if (tgt && !tgt.s.destroyed) {
        wantDepth = tgt.depth
        const depthDiff = Math.abs(h.depth - tgt.depth)
        const depthReady = depthDiff < 0.08

        // Two-pass predictive lead calculation so shots hit moving enemies dead-center
        const dx0 = tgt.s.x - h.s.x
        const dy0 = tgt.s.y - h.s.y
        const dist0 = Math.hypot(dx0, dy0)
        const t1 = Math.min(0.65, dist0 / SHOT_V)
        const px1 = tgt.s.x + tgt.vx * t1
        const py1 = tgt.s.y + tgt.vy * t1
        const t2 = Math.min(0.65, Math.hypot(px1 - h.s.x, py1 - h.s.y) / SHOT_V)
        const predX = tgt.s.x + tgt.vx * t2
        const predY = tgt.s.y + tgt.vy * t2
        const interceptAng = Math.atan2(predY - h.s.y, predX - h.s.x)
        const heroOnScreen = h.s.x > 18 && h.s.x < W - 18 && h.s.y > 18 && h.s.y < G.H - 18

        if (h.mode === "aim") {
          wantHead = interceptAng
          turnRate = 12
          h.target = 0
          if (!depthReady) {
            h.mode = "stop"
          } else if (now >= h.aimShotAt) {
            h.head = interceptAng
            this.fireHero(h, dist0)
            h.fireReadyAt = now + 320
            h.mode = "stop"
            h.target = 0
          }
        } else if (!heroOnScreen || dist0 > (h.mode === "cruise" || h.mode === "dash" ? STOP_RANGE : MAX_RANGE)) {
          // Only move closer when out of comfortable shooting range (never hug!)
          wantHead = Math.atan2(dy0, dx0)
          turnRate = 8
          if (dist0 > 240 || !heroOnScreen) {
            h.mode = "dash"
            h.target = h.cruise * 1.95
          } else {
            h.mode = "cruise"
            h.target = h.cruise * 1.15
          }
        } else {
          // Already in comfortable range: hold position, match depth, pivot cleanly and fire!
          wantHead = interceptAng
          turnRate = 11
          h.mode = "stop"
          h.target = 0
          if (depthReady && now >= h.fireReadyAt && Math.abs(angleDiff(h.head, interceptAng)) < 0.14) {
            h.mode = "aim"
            h.target = 0
            h.aimShotAt = now + 135
          }
        }
      }
    }

    // 3. Move smoothly in depth (updates scale, shading & zIndex to match enemy depth planes)
    const dd = wantDepth - h.depth
    h.depth += Math.sign(dd) * Math.min(Math.abs(dd), DEPTH_SPEED * dt)
    h.sx = 1.5 + h.depth * 2.5
    h.s.zIndex = Math.round(h.depth * 1000)
    const hv = Math.round(115 + h.depth * 140)
    h.s.tint = (hv << 16) | (hv << 8) | hv

    // Apply identical acceleration, steering, rotation, and squash-and-stretch as Drifter
    const acc = h.target > h.speed ? h.cruise * 3.0 : h.cruise * 4.2
    h.speed += Math.sign(h.target - h.speed) * Math.min(Math.abs(h.target - h.speed), acc * dt)
    const hd = angleDiff(h.head, wantHead)
    h.head += Math.sign(hd) * Math.min(Math.abs(hd), turnRate * dt)
    h.vx = Math.cos(h.head) * h.speed
    h.vy = Math.sin(h.head) * h.speed
    h.s.x += h.vx * dt
    h.s.y += h.vy * dt

    // Keep hero gracefully inside the screen while hunting
    if (!h.leaving && h.s.x > -30 && h.s.x < W + 30 && h.s.y > -30 && h.s.y < G.H + 30) {
      if (h.s.x < 18 && h.vx < 0) h.s.x = 18
      else if (h.s.x > W - 18 && h.vx > 0) h.s.x = W - 18
      if (h.s.y < 18 && h.vy < 0) h.s.y = 18
      else if (h.s.y > G.H - 18 && h.vy > 0) h.s.y = G.H - 18
    }

    const aiming = h.mode === "aim" ? Math.sin(now / 26) * 0.05 : 0
    const wantRot = h.head + Math.PI / 2 + aiming
    const rDiff = angleDiff(h.s.rotation, wantRot)
    h.s.rotation += rDiff * Math.min(1, dt * 11)
    const stretch = h.mode === "dash" ? 1.14 : h.mode === "stop" || h.mode === "aim" ? 0.94 : 1
    h.s.scale.set(h.sx / Math.sqrt(stretch), h.sx * stretch)

    // 4. Clean up after exiting the screen
    const exitM = 60
    if (h.leaving && (h.s.x < -exitM || h.s.x > W + exitM || h.s.y < -exitM || h.s.y > G.H + exitM)) {
      h.s.destroy()
      this.hero = null
      if (h.sweep) {
        this.nextHeroAt = now + HERO_INTERVAL_MS
        this.nextRefillAt = now + 600
        this.nextFgAt = now + this.driftRng.int(14_000, 24_000)
      }
    }
  }

  private fireHero(h: HeroHunter, distToTarget = Infinity): void {
    const ang = h.head
    const len = 7 + h.sx * 2.2
    const g = new Graphics()
    g.moveTo(0, 0).lineTo(len, 0).stroke({ color: palette.accent, width: Math.max(1.8, h.sx * 0.9) })
    g.moveTo(1.5, 0).lineTo(len - 1.5, 0).stroke({ color: PAPER, width: Math.max(0.9, h.sx * 0.45) })
    g.rotation = ang
    g.zIndex = Math.round(h.depth * 1000)
    const off = Math.min(h.s.texture.height * h.sx * 0.5, distToTarget * 0.4)
    g.position.set(h.s.x + Math.cos(ang) * off, h.s.y + Math.sin(ang) * off)
    this.back.addChild(g)
    const v = 290
    this.shots.push({ g, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, owner: h, fg: false, depth: h.depth, fromHero: true })
    h.speed = -h.cruise * 0.25
    h.target = 0
  }

  private spark(x: number, y: number, depth: number): void {
    const rng = this.driftRng
    const z = Math.round(depth * 1000)
    for (let i = 0; i < 5; i++) {
      const a = rng.float(0, Math.PI * 2)
      const sp = rng.float(40, 110)
      const g = new Graphics().rect(-1.5, -1.5, 3, 3).fill(PAPER)
      g.position.set(x, y)
      g.zIndex = z
      this.back.addChild(g)
      this.booms.push({ g, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: 0.24 })
    }
  }

  private steer(d: Drifter, now: number, dt: number): void {
    const rng = this.driftRng
    if (now > d.modeUntil) {
      if (d.mode === "stop") {
        d.mode = "aim"
        d.modeUntil = now + rng.int(250, 450)
      } else if (d.mode === "aim") {
        this.fire(d)
        d.mode = "dash"
        d.target = d.cruise * 1.8
        d.turn = 0
        d.modeUntil = now + rng.int(500, 900)
      } else {
        const r = rng.next()
        d.turn = 0
        if (r < 0.35) {
          d.mode = "cruise"
          d.target = d.cruise
        } else if (r < 0.6) {
          d.mode = "turn"
          d.target = d.cruise * 0.8
          d.turn = (rng.chance(0.5) ? 1 : -1) * rng.float(0.6, 1.4)
        } else if (r < 0.78) {
          d.mode = "dash"
          d.target = d.cruise * 2.2
        } else {
          d.mode = "stop"
          d.target = 0
        }
        d.modeUntil = now + (d.mode === "stop" ? rng.int(700, 1400) : rng.int(1000, 2800))
      }
    }
    const acc = d.target > d.speed ? d.cruise * 2.5 : d.cruise * 3
    d.speed += Math.sign(d.target - d.speed) * Math.min(Math.abs(d.target - d.speed), acc * dt)
    if (d.turn) d.head += d.turn * dt
    const ang = d.head
    d.vx = Math.cos(ang) * d.speed
    d.vy = Math.sin(ang) * d.speed
    const aiming = d.mode === "aim" ? Math.sin(now / 30) * 0.06 : 0
    const want = ang + Math.PI / 2 + aiming
    const diff = Math.atan2(Math.sin(want - d.s.rotation), Math.cos(want - d.s.rotation))
    d.s.rotation += diff * Math.min(1, dt * 8)
    const stretch = d.mode === "dash" ? 1.12 : d.mode === "stop" || d.mode === "aim" ? 0.94 : 1
    d.s.scale.set(d.sx / Math.sqrt(stretch), d.sx * stretch)
  }

  private fire(d: Drifter): void {
    const ang = d.head
    const len = d.fg ? 22 : 6 + d.sx * 2
    const g = new Graphics()
    g.moveTo(0, 0).lineTo(len, 0).stroke({ color: palette.accent, width: d.fg ? 4 : 1.5 })
    g.rotation = ang
    const off = d.s.texture.height * d.sx * 0.5
    g.position.set(d.s.x + Math.cos(ang) * off, d.s.y + Math.sin(ang) * off)
    g.alpha = d.fg ? 1 : Math.min(1, d.base * 2)
    g.zIndex = Math.round(d.depth * 1000)
    ;(d.fg ? this.front : this.back).addChild(g)
    const v = d.fg ? 520 : 90 + d.sx * 30
    this.shots.push({ g, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, owner: d, fg: d.fg, depth: d.depth })
    d.speed = -d.cruise * 0.4
    d.target = d.cruise
  }

  private explode(d: Drifter): void {
    const rng = this.driftRng
    const layer = d.fg ? this.front : this.back
    const count = d.fg ? 16 : 10
    const z = Math.round(d.depth * 1000)
    const ring = new Graphics()
    ring.circle(0, 0, Math.max(12, d.sx * 6)).stroke({ color: palette.accent, width: d.fg ? 3 : 1.5 })
    ring.position.set(d.s.x, d.s.y)
    ring.zIndex = z
    layer.addChild(ring)
    this.booms.push({ g: ring, vx: 0, vy: 0, life: 0, max: 0.38, ring: true })
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + rng.float(-0.25, 0.25)
      const sp = (d.fg ? 220 : 45 + d.sx * 16) * rng.float(0.5, 1.3)
      const sz = d.fg ? rng.int(4, 8) : Math.max(2, Math.round(d.sx * rng.float(0.8, 1.5)))
      const g = new Graphics()
      g.rect(-sz / 2, -sz / 2, sz, sz).fill(rng.chance(0.55) ? palette.accent : PAPER)
      g.position.set(d.s.x, d.s.y)
      g.alpha = d.fg ? 1 : Math.min(1, d.base * 2.5)
      g.zIndex = z
      layer.addChild(g)
      this.booms.push({ g, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: rng.float(0.3, 0.65) })
    }
    audio.explosion(d.fg ? 1 : 0.12 + d.depth * 0.55)
    d.s.destroy()
    this.drifters.splice(this.drifters.indexOf(d), 1)
    if (!this.hero?.sweep) {
      const hasFg = this.drifters.some((x) => x.fg)
      this.spawnDrifter(!d.fg && !hasFg && rng.chance(0.08))
    }
  }

  private startRun(seed: number, legacy?: Legacy): void {
    audio.play("door")
    triggerGlitch(0.8, 250)
    G.run = newRun(seed, G.meta, legacy)
    this.go()
  }

  private showLore(): void {
    showCodex("progress", (l) => {
      if (G.run && !G.run.ended) abandonRun()
      this.startRun(Math.floor(Math.random() * 2 ** 31), l)
    })
  }
}

interface Slot {
  c: Container
  lockAt: number
  next: number
  locked: boolean
  spin: (k: number) => void
  land: () => void
}

export class HeroSelectScene extends Scene {
  private slots: Slot[] = []
  private start = 0
  private spinning = false
  private fakes: HeroDef[] = []
  private lastTick = 0
  private gen: { sel: number[]; edit: boolean; genes: Record<Gene, GeneSrc> } | null = null

  build(): void {
    const run = G.run!
    setAccentHue(G.settings.hue ?? run.hue)
    starfield(this.root, 30)
    if (this.gen) return this.buildGenesis()
    if (this.prepApplies(run) && !run.prepped) return this.buildPrep()
    const lang = getLang()
    const hero = run.heroChoices![0]
    const rng = new Rng(Math.floor(Math.random() * 2 ** 31))
    let fakeUid = 0
    this.fakes = Array.from({ length: 6 }, () =>
      generateHero(rng.fork(fakeUid), unlockedAspects(run.unlocked), unlockedFamilies(run.unlocked), () => `f${fakeUid++}`, run.lineages ?? 2, run.cardTpls),
    )
    const pick = () => this.fakes[Math.floor(Math.random() * this.fakes.length)]
    this.slots = []
    this.start = performance.now()
    this.spinning = true
    this.lastTick = 0

    const head = txt(t("yourVessel"), { size: 24, title: true, ax: 0.5, color: palette.accent, align: "center", wrap: W - 20 })
    head.position.set(W / 2, 10)
    this.root.addChild(head)
    const tallCards = G.H >= 720
    const cardH = tallCards ? TALL_H : CARD_H
    const extra = Math.max(0, G.H - 600 - (tallCards ? TALL_H - CARD_H : 0))
    const gap = Math.min(10, Math.floor(extra / 8))
    let y = 10 + head.height + 6 + gap

    const slot = (x: number, yy: number, lockAt: number, spin: (c: Container) => void, land: (c: Container) => void): Container => {
      const c = new Container()
      c.position.set(x, yy)
      this.root.addChild(c)
      const clear = () => {
        for (const ch of c.removeChildren()) ch.destroy({ children: true })
      }
      this.slots.push({
        c,
        lockAt,
        next: 0,
        locked: false,
        spin: () => {
          clear()
          spin(c)
        },
        land: () => {
          clear()
          land(c)
        },
      })
      spin(c)
      return c
    }

    const frameS = 96
    const frame = box(frameS, frameS, { border: SHADOW })
    frame.position.set(10, y)
    this.root.addChild(frame)
    const spriteSlot = slot(10 + frameS / 2, y + frameS / 2, 450, (c) => c.addChild(sprite(heroTexture(pick().sprite, pick().aspects), 5)), (c) => c.addChild(sprite(heroTexture(hero.sprite, hero.aspects), 5)))
    press(spriteSlot, { tap: () => this.spinning && this.skip(), long: () => showDeck(hero.deck, `${loc(hero.name)} — ${t("deck")}`) })

    const colX = 10 + frameS + 8
    const colW = W - 10 - colX
    const nameH = Math.max(
      ...[hero, ...this.fakes].map((h) => {
        const probe = txt(h.name[lang], { size: 18, wrap: colW })
        const hh = probe.height
        probe.destroy()
        return hh
      }),
    )
    slot(colX, y, 750, (c) => c.addChild(txt(pick().name[lang], { size: 18, wrap: colW, color: SHADOW + 0x444444 })), (c) => c.addChild(txt(hero.name[lang], { size: 18, wrap: colW, color: palette.accent })))
    const statY = y + nameH + 2
    const statLine = (h: HeroDef) => `${t("hp")} ${h.maxHp} · ${h.aspects.map((a) => aspectName(a, lang)).join(" / ")}`
    slot(colX, statY, 1000, (c) => c.addChild(txt(statLine(pick()), { size: 16, color: 0x77746c })), (c) => {
      const row = new Container()
      const hpT = txt(`${t("hp")} ${hero.maxHp}`, { size: 17, ay: 0 })
      row.addChild(hpT)
      let x = hpT.width + 8
      for (const a of hero.aspects) {
        const chip = aspectChip(a, undefined, 15, true)
        chip.position.set(x, 0)
        row.addChild(chip)
        x += chip.width + 4
      }
      if (x - 4 > colW) row.scale.set(colW / (x - 4))
      c.addChild(row)
    })

    const pWrap = colW - 40
    const passiveH = Math.max(
      44,
      ...[hero, ...this.fakes].map((h) => {
        const probe = txt(passiveText(h.passive, lang), { size: 15, wrap: pWrap, lineHeight: 13 })
        const hh = 17 + probe.height + 5
        probe.destroy()
        return hh
      }),
    )
    const passiveRow = (h: HeroDef, dim: boolean) => {
      const row = new Container()
      row.addChild(box(colW, passiveH, { border: dim ? SHADOW : PAPER }))
      const ic = sprite(passiveTex(h.passive), 2, 0.5, 0.5)
      ic.position.set(18, passiveH / 2)
      if (dim) ic.alpha = 0.4
      row.addChild(ic)
      const head2 = txt(t("passive"), { size: 13, color: dim ? SHADOW : palette.accent })
      head2.position.set(34, 3)
      row.addChild(head2)
      const tt = txt(passiveText(h.passive, lang), { size: 15, wrap: pWrap, lineHeight: 13, color: dim ? 0x77746c : PAPER })
      tt.position.set(34, 17)
      row.addChild(tt)
      return row
    }
    const passiveY = statY + 22
    const passiveSlot = slot(colX, passiveY, 1300, (c) => c.addChild(passiveRow(pick(), true)), (c) => c.addChild(passiveRow(hero, false)))
    press(passiveSlot, { long: () => inspectPassive(hero.passive), tap: () => (this.spinning ? this.skip() : inspectPassive(hero.passive)) })
    y = Math.max(y + frameS, passiveY + passiveH) + 6 + gap

    const consLabel = (h: HeroDef) => (h.consumable ? `${h.consumable.name[lang]} — ${cardText(h.consumable.card, lang)}` : "")
    const consH = Math.max(
      22,
      ...[hero, ...this.fakes].map((h) => {
        const probe = txt(consLabel(h), { size: 15, wrap: W - 60 })
        const hh = probe.height
        probe.destroy()
        return hh
      }),
    )
    const consRow = (h: HeroDef, dim: boolean) => {
      const row = new Container()
      if (h.consumable) {
        const ic = sprite(potionTex(h.consumable), 2, 0, 0.5)
        ic.position.set(14, 11)
        if (dim) ic.alpha = 0.4
        row.addChild(ic)
        const tt = txt(consLabel(h), { size: 15, wrap: W - 60, color: dim ? 0x77746c : PAPER })
        tt.position.set(40, 11 - Math.min(tt.height, 22) / 2)
        row.addChild(tt)
      } else {
        const tt = txt(t("noConsumable"), { size: 15, ay: 0.5, color: 0x77746c })
        tt.position.set(14, 11)
        row.addChild(tt)
      }
      return row
    }
    const consSlot = slot(10, y, 1550, (c) => c.addChild(consRow(pick(), true)), (c) => c.addChild(consRow(hero, false)))
    press(consSlot, { tap: () => (this.spinning ? this.skip() : hero.consumable && inspectConsumable(hero.consumable)), long: () => hero.consumable && inspectConsumable(hero.consumable) })
    y += consH + 2 + gap

    const synLine = (h: HeroDef) => {
      const ss = pairSynergies(h.aspects)
      return ss.length ? `${t("synergyHead")} ${ss.map((s) => s.name[lang]).join(" · ")}` : ""
    }
    if (synLine(hero)) {
      const synRow = (h: HeroDef, dim: boolean) => {
        const tt = txt(synLine(h), { size: 15, color: dim ? 0x77746c : palette.accent })
        if (tt.width > W - 28) tt.scale.set((W - 28) / tt.width)
        tt.position.set(14, 0)
        return tt
      }
      const synSlot = slot(0, y, 1650, (c) => c.addChild(synRow(pick(), true)), (c) => c.addChild(synRow(hero, false)))
      const showSyn = () => {
        const ss = pairSynergies(hero.aspects)
        inspect(
          t("synergyTitle"),
          ss.flatMap((s) => ["", ...synergyText(s, (a) => aspectName(a, lang), lang).split("\n")]).slice(1),
        )
      }
      press(synSlot, { tap: () => (this.spinning ? this.skip() : showSyn()), long: showSyn })
      y += 18 + gap
    }

    const groups = groupDeck(hero.deck)
    slot(
      10,
      y,
      1800,
      (c) => c.addChild(txt(`${t("deck")} (${pick().deck.length})`, { size: 16, color: SHADOW + 0x444444 })),
      (c) => c.addChild(txt(`${t("deck")} (${hero.deck.length})`, { size: 16, color: 0xa9a59b })),
    )
    y += 20
    const n = groups.length
    const nMax = Math.max(n, ...this.fakes.map((h) => groupDeck(h.deck).length))
    const cols = Math.max(1, Math.ceil(nMax / 2))
    const rows = nMax > cols ? 2 : 1
    const deckBottom = G.H - 68
    const scale = Math.min(1.5, (W - 20 - (cols - 1) * 6) / (cols * CARD_W), (deckBottom - y - (rows - 1) * CARD_ROW_GAP) / (rows * cardH))
    const cw = CARD_W * scale
    const ch = cardH * scale
    const posAt = (i: number, k: number) => {
      const c = Math.max(1, Math.ceil(k / 2))
      const row = Math.floor(i / c)
      const inRow = row === 0 ? Math.min(c, k) : k - c
      const col = i - row * c
      return { x: (W - (inRow * cw + (inRow - 1) * 6)) / 2 + col * (cw + 6), y: y + row * (ch + CARD_ROW_GAP) }
    }
    const mods = computeMods(run)
    const fakeCard = () => {
      const fh = pick()
      return fh.deck[Math.floor(Math.random() * fh.deck.length)]
    }
    for (let i = n; i < nMax; i++) {
      const cs = slot(
        posAt(i, nMax).x,
        posAt(i, nMax).y,
        1800 + i * 220,
        (c) => {
          const cv = cardView(fakeCard(), { mods, tall: tallCards, playable: false })
          cv.scale.set(scale)
          c.addChild(cv)
        },
        () => {},
      )
      press(cs, { tap: () => this.spinning && this.skip() })
    }
    const deckSlots: Container[] = []
    groups.forEach((g, i) => {
      const draw = (c: Container, card: Card, count: number, dim: boolean) => {
        const cv = cardView(card, { mods, tall: tallCards, playable: !dim })
        cv.scale.set(scale)
        c.addChild(cv)
        if (count > 1 && !dim) {
          const b = new Graphics()
          b.rect(0, 0, 26, 16).fill({ color: palette.accent })
          b.position.set(cw - 24, cardH * scale - 10)
          c.addChild(b)
          const bt = txt(`×${count}`, { size: 15, ax: 0.5, ay: 0.5, color: INK })
          bt.position.set(cw - 11, cardH * scale - 2)
          c.addChild(bt)
        }
      }
      const cs = slot(
        posAt(i, nMax).x,
        posAt(i, nMax).y,
        1800 + i * 220,
        (c) => draw(c, fakeCard(), 1, true),
        (c) => draw(c, g.card, g.count, false),
      )
      deckSlots.push(cs)
      press(cs, { long: () => inspectCard(g.card, mods), tap: () => (this.spinning ? this.skip() : inspectCard(g.card, mods)) })
    })

    if (nMax > n)
      slot(0, 0, 1800 + (nMax - 1) * 220 + 1, () => {}, () => {
        deckSlots.forEach((c, i) => {
          const from = { x: c.x, y: c.y }
          const to = posAt(i, n)
          this.spawn(
            tween(220, (k) => {
              if (c.destroyed) return
              c.x = from.x + (to.x - from.x) * k
              c.y = from.y + (to.y - from.y) * k
            }),
          )
        })
      })

    const canGenesis = (G.meta.pantheon ?? []).length > 0
    const rerollTap = () => {
      if (this.spinning) return this.skip()
      rerollHero(run)
      persist()
      audio.play("glitch")
      triggerGlitch(0.7, 220)
      this.rebuild()
    }
    const reroll = canGenesis ? iconButton("dice", 56, 48, rerollTap) : button(t("reroll"), 150, 48, rerollTap, { icon: "dice" })
    reroll.position.set(10, G.H - 60)
    this.root.addChild(reroll)
    if (canGenesis) {
      const gb = iconButton("dna", 56, 48, () => {
        if (this.spinning) return this.skip()
        this.gen = { sel: [], edit: false, genes: { ...DEFAULT_GENES } }
        triggerGlitch(0.5, 160)
        this.rebuild()
      })
      gb.position.set(72, G.H - 60)
      this.root.addChild(gb)
    }
    const home = button("‹", 40, 36, () => {
      if (this.spinning) return this.skip()
      audio.play("ui")
      if (this.prepApplies(run)) {
        run.prepped = false
        persist()
        this.rebuild()
        return
      }
      G.run = null
      persist()
      this.go("title")
    })
    home.position.set(8, 8)
    this.root.addChild(home)
    const goX = canGenesis ? 134 : 170
    const go = button(t("start"), W - goX - 10, 48, () => {
      if (this.spinning) return this.skip()
      chooseHero(run, run.heroChoices![0])
      audio.play("door")
      triggerGlitch(0.6, 200)
      this.go()
    }, { accent: true, icon: "play" })
    go.position.set(goX, G.H - 60)
    this.root.addChild(go)

    this.root.hitArea = new Rectangle(0, 0, W, G.H)
    press(this.root, { tap: () => this.spinning && this.skip() })
    if (REVEALED.has(this.rollKey())) {
      for (const s of this.slots) {
        s.locked = true
        s.land()
      }
      this.spinning = false
    }
  }

  private buildGenesis(): void {
    const run = G.run!
    const gen = this.gen!
    const lang = getLang()
    const list = G.meta.pantheon ?? []
    this.slots = []
    this.spinning = false
    const head = txt(t("genesis"), { size: 24, title: true, ax: 0.5, color: palette.accent })
    head.position.set(W / 2, 10)
    this.root.addChild(head)
    const dna = sprite(glyphTexture("dna", "accent"), 3, 0.5, 0.5)
    dna.position.set(W / 2 - head.width / 2 - 18, 10 + head.height / 2)
    this.root.addChild(dna)
    const back = button("‹", 40, 36, () => {
      audio.play("ui")
      if (gen.edit) gen.edit = false
      else this.gen = null
      this.rebuild()
    })
    back.position.set(8, 8)
    this.root.addChild(back)
    const current: Parent = { ...run.heroChoices![0] }
    const parents = (): [Parent, Parent] => [gen.sel.length === 2 ? pantheonParent(list[gen.sel[0]]) : current, pantheonParent(list[gen.sel[gen.sel.length - 1]])]
    const chips = (aspects: Aspect[], size = 15, maxW = W) => {
      const row = new Container()
      let x = 0
      for (const a of aspects) {
        const ch = aspectChip(a, undefined, size, true)
        if (x + ch.width > maxW) {
          ch.destroy({ children: true })
          break
        }
        ch.x = x
        row.addChild(ch)
        x += ch.width + 4
      }
      row.eventMode = "none"
      return row
    }
    if (!gen.edit) {
      const hint = txt(t("genesisPick"), { size: 15, color: 0xa9a59b, wrap: W - 24, align: "center", ax: 0.5 })
      hint.position.set(W / 2, 50)
      this.root.addChild(hint)
      const top = 50 + hint.height + 10
      scrollPanel(this.root, top, G.H - 72, (c) => {
        let y = 0
        list.forEach((e, i) => {
          const at = gen.sel.indexOf(i)
          const tag = at < 0 ? "" : gen.sel.length === 1 ? "B" : at === 0 ? "A" : "B"
          const row = new Container()
          row.addChild(box(W - 24, 62, { border: tag ? palette.accent : SHADOW, fill: tag ? palette.accentDim : INK }))
          const sp = sprite(heroTexture(e.sprite, e.aspects), 2, 0.5, 0.5)
          sp.position.set(32, 31)
          row.addChild(sp)
          const nm = txt(e.name[lang], { size: 16, color: tag ? PAPER : palette.accent, wrap: W - 130 })
          nm.position.set(62, 6)
          row.addChild(nm)
          const ch = chips(e.aspects)
          ch.position.set(62, 38)
          row.addChild(ch)
          const hp = txt(`${t("hp")} ${e.maxHp}`, { size: 14, color: 0xa9a59b, ax: 1 })
          hp.position.set(W - 34, 40)
          row.addChild(hp)
          if (tag) {
            const tt = txt(tag, { size: 22, title: true, ax: 1, color: palette.accent })
            tt.position.set(W - 34, 4)
            row.addChild(tt)
          }
          row.position.set(12, y)
          press(row, {
            tap: () => {
              audio.play("ui")
              if (at >= 0) gen.sel.splice(at, 1)
              else {
                gen.sel.push(i)
                if (gen.sel.length > 2) gen.sel.shift()
              }
              this.rebuild()
            },
            long: () => showDeck(e.deck, `${e.name[lang]} — ${t("deck")}`),
          })
          c.addChild(row)
          y += 68
        })
        return y
      })
      const next = button(t("genesisNext"), W - 20, 48, () => {
        gen.edit = true
        gen.genes = defaultGenes(...parents())
        run.genesisRoll ??= 0
        triggerGlitch(0.5, 160)
        this.rebuild()
      }, { accent: true, icon: "dna", disabled: !gen.sel.length })
      next.position.set(10, G.H - 60)
      this.root.addChild(next)
      return
    }
    const [a, b] = parents()
    let y = 46
    const labels: Record<Gene, string> = { lineages: t("geneLineages"), passive: t("genePassive"), deck: t("geneDeck"), consumable: t("geneConsumable") }
    const midW = 46
    const sideW = (W - 20 - midW - 12) / 2
    const rowH = Math.max(58, Math.min(104, Math.floor((G.H - y - 72 - 132) / GENES.length)))
    const cellH = rowH - 18
    const gene = (g: Gene, p: Parent, x: number, cy: number, src: GeneSrc) => {
      const on = gen.genes[g] === src
      const cell = new Container()
      cell.addChild(box(sideW, cellH, { border: on ? palette.accent : SHADOW, fill: on ? palette.accentDim : INK }))
      const inner = sideW - 12
      const add = (c: Container, dx = 6, dy = cellH / 2) => {
        c.position.set(dx, dy)
        cell.addChild(c)
      }
      const line = (s: string, o: { size?: number; color?: number } = {}) => txt(s, { size: o.size ?? 14, color: o.color ?? (on ? PAPER : 0xd8d4c8), wrap: inner, ay: 0.5, lineHeight: 13 })
      let inspectIt: (() => void) | undefined
      if (g === "lineages") {
        let cy2 = 6
        for (const asp of p.aspects) {
          const ch = aspectChip(asp, undefined, 13)
          ch.eventMode = "none"
          add(ch, 6, cy2)
          cy2 += ch.height + 3
        }
        inspectIt = () => inspect(t("geneLineages"), p.aspects.flatMap((a) => [{ text: aspectName(a, lang), color: palette.accent, size: 17 }, ASPECT_PERK[a]?.[lang] ?? "", ultiText(a, lang)]))
      } else if (g === "passive") {
        const pt = txt(p.passive ? passiveText(p.passive, lang) : "—", { size: 12, color: on ? PAPER : 0xd8d4c8, wrap: inner, lineHeight: 12 })
        add(pt, 6, Math.max(4, cellH / 2 - pt.height / 2))
        if (p.passive) inspectIt = () => inspectPassive(p.passive!)
      } else if (g === "deck") {
        const counts = new Map<string, number>()
        for (const c of p.deck) {
          const k = c.aspects?.length ? c.aspects.join("+") : c.aspect ?? "neutral"
          counts.set(k, (counts.get(k) ?? 0) + 1)
        }
        const rows = [...counts].sort((x, y2) => y2[1] - x[1])
        const lines = rows.map(([k, n]) => `${n} × ${k.split("+").map((x) => (x === "neutral" ? t("geneNeutral") : aspectName(x as Aspect, lang))).join(" + ")}`)
        const dt = txt(lines.join("\n"), { size: 12, color: on ? PAPER : 0xd8d4c8, wrap: inner, lineHeight: 12 })
        add(dt, 6, Math.max(4, cellH / 2 - dt.height / 2))
        inspectIt = () => showDeck(p.deck, `${p.name[lang]} — ${t("deck")}`)
      } else {
        add(line(p.consumable ? p.consumable.name[lang] : "—"))
        if (p.consumable) inspectIt = () => inspectConsumable(p.consumable!)
      }
      const mask = new Graphics().rect(0, 0, sideW, cellH).fill(0xffffff)
      cell.addChild(mask)
      cell.mask = mask
      cell.position.set(x, cy)
      press(cell, {
        tap: () => {
          audio.play("ui")
          gen.genes[g] = src
          this.rebuild()
        },
        long: inspectIt,
      })
      this.root.addChild(cell)
    }
    for (const g of GENES) {
      const lb = txt(labels[g], { size: 13, color: 0xa9a59b, ax: 0.5 })
      lb.position.set(W / 2, y)
      this.root.addChild(lb)
      const cy = y + 16
      gene(g, a, 10, cy, "a")
      gene(g, b, W - 10 - sideW, cy, "b")
      const mx = 10 + sideW + 6
      const mids = (["fuse", "rand"] as GeneSrc[]).filter((src) => GENE_SOURCES[g].includes(src))
      const bh = mids.length === 2 ? (cellH - 4) / 2 : cellH
      mids.forEach((src, k) => {
        const o = iconButton(src === "fuse" ? "dna" : "dice", midW, bh, () => {
          audio.play("ui")
          gen.genes[g] = src
          this.rebuild()
        }, { accent: gen.genes[g] === src })
        o.position.set(mx, cy + k * (bh + 4))
        this.root.addChild(o)
      })
      y += rowH
    }
    const opts = (uid: () => string) => ({ count: run.lineages ?? chosenLineages(G.meta), pool: unlockedAspects(run.unlocked), families: unlockedFamilies(run.unlocked), unlocked: run.unlocked, tpls: run.cardTpls, uid })
    const seed = () => new Rng(seedFrom(run.seed, "genesis", run.genesisRoll ?? 0))
    let k = 0
    const child = breedHero(seed(), a, b, gen.genes, opts(() => `g${k++}`))
    y += 4
    const prevH = Math.max(120, G.H - 72 - y)
    this.root.addChild(Object.assign(box(W - 20, prevH, { border: palette.accent }), { x: 10, y }))
    const sp = sprite(heroTexture(child.sprite, child.aspects), 3, 0.5, 0.5)
    sp.position.set(46, y + 40)
    this.root.addChild(sp)
    press(sp, { tap: () => showDeck(child.deck, `${loc(child.name)} — ${t("deck")}`), long: () => showDeck(child.deck, `${loc(child.name)} — ${t("deck")}`) })
    const nm = txt(child.name[lang], { size: 17, color: palette.accent, wrap: W - 110 })
    nm.position.set(86, y + 6)
    this.root.addChild(nm)
    const hp = txt(`${t("hp")} ${child.maxHp} · ${t("deck")} ${child.deck.length}`, { size: 14, color: 0xa9a59b })
    hp.position.set(86, y + 8 + nm.height)
    this.root.addChild(hp)
    const ch = chips(child.aspects)
    ch.position.set(86, hp.y + hp.height + 4)
    this.root.addChild(ch)
    const py = Math.max(y + 84, ch.y + 26)
    const pt = txt(`${t("passive")} — ${passiveText(child.passive, lang)}`, { size: 14, wrap: W - 40, lineHeight: 13 })
    pt.position.set(20, py)
    this.root.addChild(pt)
    const ph = new Container()
    ph.hitArea = new Rectangle(10, py, W - 20, pt.height)
    press(ph, { tap: () => inspectPassive(child.passive), long: () => inspectPassive(child.passive) })
    this.root.addChild(ph)
    if (child.consumable) {
      const ct = txt(`${child.consumable.name[lang]} — ${cardText(child.consumable.card, lang)}`, { size: 14, wrap: W - 40, color: 0xa9a59b })
      ct.position.set(20, py + pt.height + 6)
      this.root.addChild(ct)
    }
    const dice = iconButton("dice", 56, 48, () => {
      run.genesisRoll = (run.genesisRoll ?? 0) + 1
      persist()
      audio.play("glitch")
      triggerGlitch(0.4, 140)
      this.rebuild()
    })
    dice.position.set(10, G.H - 60)
    this.root.addChild(dice)
    const create = button(t("genesisCreate"), W - 82, 48, () => {
      const hero = breedHero(seed(), a, b, gen.genes, opts(() => nextUid(run, "c")))
      run.heroChoices = [hero]
      run.heroRoll = (run.heroRoll ?? 0) + 1
      run.genesisRoll = (run.genesisRoll ?? 0) + 1
      this.gen = null
      persist()
      audio.play("door")
      triggerGlitch(0.7, 240)
      this.rebuild()
    }, { accent: true, icon: "dna" })
    create.position.set(72, G.H - 60)
    this.root.addChild(create)
  }

  private prepApplies(run: RunState): boolean {
    return !run.legacy || (G.meta.maxDepth ?? 0) > 0
  }

  private applyLineages(run: RunState, slots: (Aspect | "")[]): void {
    G.meta.lineages = slots.length
    G.meta.pickedAspects = slots
    run.lineages = chosenLineages(G.meta)
    run.forcedAspects = forcedFrom(slotAspects(G.meta))
    persist()
    audio.play("ui")
    this.rebuild()
  }

  private buildPrep(): void {
    const run = G.run!
    const lang = getLang()
    const maxD = G.meta.maxDepth ?? 0
    const home = button("‹", 40, 36, () => {
      audio.play("ui")
      G.run = null
      persist()
      this.go("title")
    })
    home.position.set(8, 8)
    this.root.addChild(home)
    const head = txt(t("prepTitle"), { size: 24, title: true, ax: 0.5, color: palette.accent, align: "center", wrap: W - 100 })
    head.position.set(W / 2, 10)
    this.root.addChild(head)
    let y = Math.max(10 + head.height, 44) + 12
    const section = (title: string, hintKey: "prepLineagesHint" | "depthHint") => {
      const h = txt(title, { size: 20, color: palette.accent, ax: 0.5, align: "center", wrap: W - 20 })
      h.position.set(W / 2, y)
      const hi = txt(t(hintKey), { size: 13, color: 0xa9a59b, ax: 0.5, align: "center", wrap: W - 32 })
      hi.position.set(W / 2, y + h.height + 4)
      this.root.addChild(h, hi)
      y += h.height + 4 + hi.height + 10
    }
    if (!run.legacy) {
      section(t("prepLineages"), "prepLineagesHint")
      const slots = slotAspects(G.meta)
      const maxL = maxLineages(G.meta)
      const tw = 64
      const gap = 8
      const items: Container[] = []
      slots.forEach((a, i) => {
        const tile = new Container()
        tile.addChild(box(tw, tw, { border: a ? palette.accent : PAPER, fill: a ? palette.accentDim : INK }))
        if (a) {
          const ic = sprite(aspectIconTexture(a), 2)
          ic.position.set(tw / 2, 24)
          const nm = txt(aspectName(a, lang), { size: 11, ax: 0.5, ay: 0.5, align: "center", color: palette.accent })
          if (nm.width > tw - 6) nm.scale.set((tw - 6) / nm.width)
          nm.position.set(tw / 2, tw - 13)
          tile.addChild(ic, nm)
        } else {
          const q = txt("?", { size: 24, ax: 0.5, ay: 0.5, align: "center", color: 0xa9a59b })
          q.position.set(tw / 2, 24)
          const nm = txt(t("pickRandom"), { size: 11, ax: 0.5, ay: 0.5, align: "center", color: 0xa9a59b })
          if (nm.width > tw - 6) nm.scale.set((tw - 6) / nm.width)
          nm.position.set(tw / 2, tw - 13)
          tile.addChild(q, nm)
        }
        const open = () => {
          audio.play("ui")
          this.openSlotPick(run, slots, i)
        }
        press(tile, { tap: open, long: open })
        items.push(tile)
      })
      if (slots.length < maxL) items.push(button("+", tw, tw, () => this.applyLineages(run, [...slots, ""]), { size: 28 }))
      if (maxL < LINEAGE_WINS.length) {
        const next = maxL + 1
        items.push(
          iconButton("lock", tw, tw, () => {
            const w = LINEAGE_WINS[next - 1]
            inspect(t("lineageLock", { n: next }), [{ text: t("lineageLockHint", { w, c: G.meta.wins ?? 0 }), color: 0xa9a59b, size: 16 }], { icon: glyphTexture("lock", "paper"), iconScale: 4 })
          }),
        )
      }
      const cols = Math.max(1, Math.floor((W - 20 + gap) / (tw + gap)))
      for (let r = 0; r * cols < items.length; r++) {
        const row = items.slice(r * cols, (r + 1) * cols)
        const x0 = (W - (row.length * tw + (row.length - 1) * gap)) / 2
        row.forEach((it, k) => {
          it.position.set(x0 + k * (tw + gap), y)
          this.root.addChild(it)
        })
        y += tw + gap
      }
      y += 6
    }
    if (maxD > 0) {
      section(t("depthTitle"), "depthHint")
      scrollPanel(this.root, y, G.H - 72, (c) => this.depthRows(c, maxD))
    }
    const go = button(t("prepGo"), W - 20, 48, () => {
      if (maxD > 0) run.depth = Math.min(maxD, G.meta.depth ?? 0)
      if (!run.legacy) {
        run.lineages = chosenLineages(G.meta)
        run.forcedAspects = forcedFrom(slotAspects(G.meta))
      }
      run.heroChoices = [rollHero(run)]
      run.prepped = true
      REVEALED.delete(this.rollKey())
      persist()
      audio.play("glitch")
      triggerGlitch(0.5, 160)
      this.rebuild()
    }, { accent: true, icon: "dice" })
    go.position.set(10, G.H - 60)
    this.root.addChild(go)
  }

  private depthRows(c: Container, maxD: number): number {
    const lang = getLang()
    const cur = Math.min(maxD, G.meta.depth ?? 0)
    const last = Math.min(MAX_DEPTH, maxD + 1)
    let y = 0
    for (let d = 0; d <= last; d++) {
      const locked = d > maxD
      const on = d === cur
      const title = d ? t("depth", { n: d }) : t("depthNone")
      const body = locked ? t("depthLockHint") : d ? DEPTH_MODS[d - 1][lang] : t("depthNoMod")
      const tc = locked ? 0x77746c : on ? palette.accent : PAPER
      const row = new Container()
      const nm = txt(title, { size: 17, color: tc, wrap: W - 80 })
      nm.position.set(locked ? 44 : 12, 7)
      const ds = txt(body, { size: 14, color: locked ? 0x77746c : 0xa9a59b, wrap: W - (locked ? 80 : 50) })
      ds.position.set(locked ? 44 : 12, 9 + nm.height)
      const h = Math.max(locked ? 44 : 0, Math.ceil(ds.y + ds.height + 8))
      row.addChild(box(W - 24, h, { border: on ? palette.accent : SHADOW, fill: on ? palette.accentDim : INK }), nm, ds)
      if (locked) {
        const lk = sprite(glyphTexture("lock", "paper"), 3, 0.5, 0.5)
        lk.position.set(22, h / 2)
        lk.alpha = 0.6
        row.addChild(lk)
      }
      row.position.set(12, y)
      if (!locked) {
        press(row, {
          tap: () => {
            G.meta.depth = d
            persist()
            audio.play("ui")
            this.rebuild()
          },
          long: () => showDepthInfo(d),
        })
      }
      c.addChild(row)
      y += h + 6
    }
    return y
  }

  private openSlotPick(run: RunState, slots: (Aspect | "")[], idx: number): void {
    const lang = getLang()
    const others = slots.filter((_, i) => i !== idx)
    const pool = unlockedAspects(run.unlocked).filter((a) => !others.includes(a))
    const { layer, close } = overlayBase()
    const head = txt(t("pickLineages", { n: idx + 1 }), { size: 22, color: palette.accent, ax: 0.5, align: "center", wrap: W - 20 })
    head.position.set(W / 2, 12)
    layer.addChild(head)
    const hint = txt(t("pickLineagesHint"), { size: 14, color: 0xa9a59b, ax: 0.5, align: "center", wrap: W - 32 })
    hint.position.set(W / 2, 14 + head.height + 6)
    layer.addChild(hint)
    const cols = 5
    const gap = 5
    const tw = (W - 20 - (cols - 1) * gap) / cols
    const th = 70
    const top = hint.y + hint.height + 14
    const choose = (a: Aspect | "") => {
      close()
      const next = [...slots]
      next[idx] = a
      this.applyLineages(run, next)
    }
    pool.forEach((a, i) => {
      const on = slots[idx] === a
      const tile = new Container()
      tile.position.set(10 + (i % cols) * (tw + gap), top + Math.floor(i / cols) * (th + gap))
      tile.addChild(box(tw, th, { border: on ? palette.accent : SHADOW, fill: on ? palette.accentDim : INK }))
      const ic = sprite(aspectIconTexture(a), 2)
      ic.position.set(tw / 2, 24)
      tile.addChild(ic)
      const nm = txt(aspectName(a, lang), { size: 11, ax: 0.5, ay: 0.5, align: "center", color: on ? palette.accent : PAPER })
      if (nm.width > tw - 6) nm.scale.set((tw - 6) / nm.width)
      nm.position.set(tw / 2, th - 13)
      tile.addChild(nm)
      press(tile, { tap: () => choose(a), long: () => inspectAspect(a, false), allowWhenLocked: true })
      layer.addChild(tile)
    })
    const canRemove = idx >= 1
    const bw = canRemove ? (W - 30) / 3 : (W - 20) / 2
    const back = button("‹", 48, 48, close)
    back.position.set(10, G.H - 60)
    const rnd = button(t("pickRandom"), bw, 48, () => choose(""), { icon: "dice", accent: !slots[idx] })
    rnd.position.set(66, G.H - 60)
    layer.addChild(back, rnd)
    if (canRemove) {
      const rm = button(t("slotRemove"), W - 66 - rnd.width - 14 - 10 + 4, 48, () => {
        close()
        this.applyLineages(run, slots.filter((_, i) => i !== idx))
      })
      rm.position.set(66 + rnd.width + 8, G.H - 60)
      layer.addChild(rm)
    }
  }

  private rollKey(): string {
    const run = G.run!
    return `${run.seed}:${run.heroRoll ?? 0}`
  }

  private skip(): void {
    const now = performance.now() - this.start
    for (const s of this.slots) if (!s.locked) s.lockAt = Math.min(s.lockAt, now)
  }

  private hueFx: ColorMatrixFilter | null = null

  private tickHue(): void {
    const total = Math.max(1, ...this.slots.map((s) => s.lockAt))
    const k = Math.min(1, (performance.now() - this.start) / total)
    if (!this.spinning || k >= 1) {
      if (this.hueFx) {
        this.root.filters = null
        this.hueFx = null
      }
      return
    }
    if (!this.hueFx) {
      this.hueFx = new ColorMatrixFilter()
      this.root.filters = [this.hueFx]
    }
    this.hueFx.hue((1 - k) * (1 - k) * 720, false)
  }

  protected _onTick(): void {
    setRainbow(this.spinning)
    if (!this.root.destroyed) this.tickHue()
    if (!this.spinning) return
    const now = performance.now() - this.start
    let ticked = false
    let landed = false
    for (const s of this.slots) {
      if (s.locked) continue
      if (now >= s.lockAt) {
        s.locked = true
        s.land()
        landed = true
        continue
      }
      if (now >= s.next) {
        s.spin(now / s.lockAt)
        const remaining = s.lockAt - now
        s.next = now + 45 + Math.max(0, 260 - remaining) * 0.6
        ticked = true
      }
    }
    if (landed) {
      audio.play("card")
      buzz(12)
    } else if (ticked && now - this.lastTick > 70) {
      this.lastTick = now
      audio.play("draw")
    }
    if (this.slots.every((s) => s.locked)) {
      this.spinning = false
      REVEALED.add(this.rollKey())
      audio.play("reward")
    }
  }
}

const REVEALED = new Set<string>()

function groupDeck(deck: Card[]): { card: Card; count: number }[] {
  const out: { card: Card; count: number }[] = []
  for (const c of deck) {
    const key = JSON.stringify({ e: c.effects, t: c.target, k: c.cost, a: c.aspect })
    const g = out.find((x) => JSON.stringify({ e: x.card.effects, t: x.card.target, k: x.card.cost, a: x.card.aspect }) === key)
    if (g) g.count++
    else out.push({ card: c, count: 1 })
  }
  return out
}

export class EndScene extends Scene {
  protected rainbowWanted(): boolean {
    return G.run?.screen === "victory"
  }

  protected ghostWanted(): boolean {
    return G.run?.screen === "gameover"
  }

  build(): void {
    const run = G.run!
    const won = run.screen === "victory"
    if (!won) setGhost()
    if (!run.ended) {
      run.newUnlocks = recordRun(G.meta, run, won)
      syncAchievements()
      run.ended = true
      persist()
    }
    starfield(this.root, won ? 120 : 20)
    audio.play(won ? "reward" : "death")
    triggerGlitch(1, 600)
    const title = txt(won ? t("victory") : t("gameOver"), { size: 32, title: true, ax: 0.5, align: "center", wrap: W - 20, color: won ? palette.accent : PAPER })
    title.position.set(W / 2, G.H * 0.12)
    this.root.addChild(title)
    const sub = txt(won ? t("victorySub") : t("gameOverSub"), { size: 20, ax: 0.5, color: 0xa9a59b, align: "center", wrap: W - 30 })
    sub.position.set(W / 2, G.H * 0.12 + title.height + 10)
    this.root.addChild(sub)
    const hs = sprite(heroTexture(run.heroSprite, run.aspects), 5)
    hs.position.set(W / 2, G.H * 0.36)
    if (!won) hs.alpha = 0.35
    this.root.addChild(hs)
    const fr = getLang() === "fr"
    let y = G.H * 0.36 + 46
    const name = txt(loc(run.heroName), { size: 20, ax: 0.5, align: "center", wrap: W - 30, color: won ? palette.accent : PAPER })
    name.position.set(W / 2, y)
    this.root.addChild(name)
    y += name.height + 4
    if (!won && run.deathCause) {
      const dc = txt(fr ? `Détruit par ${loc(run.deathCause)} · acte ${run.act}` : `Destroyed by ${loc(run.deathCause)} · act ${run.act}`, { size: 17, ax: 0.5, align: "center", wrap: W - 30, color: palette.accent })
      dc.position.set(W / 2, y)
      this.root.addChild(dc)
      y += dc.height + 6
    } else {
      const ra = txt(t("reachedAct", { n: run.act }), { size: 17, ax: 0.5, color: 0xa9a59b })
      ra.position.set(W / 2, y)
      this.root.addChild(ra)
      y += ra.height + 6
    }
    const st = run.stats
    const cells: [string, string | number][] = [
      [fr ? "Combats gagnés" : "Fights won", st.combatsWon ?? 0],
      [fr ? "Ennemis tués" : "Enemies killed", st.kills],
      [fr ? "Tours joués" : "Turns played", st.turns],
      [fr ? "Dégâts infligés" : "Damage dealt", st.damageDealt ?? 0],
      [fr ? "Dégâts subis" : "Damage taken", st.damageTaken],
      [fr ? "Cartes · passifs" : "Cards · passives", `${run.deck.length} · ${run.passives.length}`],
    ]
    const cw = Math.min(180, (W - 30) / 2)
    const x0 = W / 2 - cw
    const bottomLimit = G.H - 186
    const rowH = 38
    cells.forEach(([label, val], i) => {
      const cx = x0 + (i % 2) * cw
      const cy = y + Math.floor(i / 2) * rowH
      if (cy + rowH > bottomLimit) return
      const v = txt(String(val), { size: 19, ax: 0.5, color: PAPER })
      v.position.set(cx + cw / 2, cy)
      const l = txt(label, { size: 13, ax: 0.5, color: 0x8a867c })
      l.position.set(cx + cw / 2, cy + 20)
      this.root.addChild(v, l)
    })
    y += Math.ceil(cells.length / 2) * rowH + 4
    const nu = run.newUnlocks?.length ?? 0
    if (y + 20 < bottomLimit) {
      const sd = txt(`${nu ? (fr ? `${nu} nouveauté${nu > 1 ? "s" : ""} débloquée${nu > 1 ? "s" : ""} · ` : `${nu} new unlock${nu > 1 ? "s" : ""} · `) : ""}${t("seed", { n: run.seed })}`, { size: 14, ax: 0.5, color: nu ? palette.accent : 0x77746c })
      sd.position.set(W / 2, y)
      this.root.addChild(sd)
    }
    if (run.log?.length) {
      const jb = button(t("showJournal"), 220, 42, () => showVessel("journal"), { icon: "book" })
      jb.position.set(W / 2 - 110, G.H - 120)
      this.root.addChild(jb)
    }
    const finalLog = run.combat?.log ?? (won ? run.lastCombatLog : undefined)
    if (finalLog?.length) {
      const cb = button(t("lastCombatLog"), 220, 42, () => showCombatLog(finalLog, t("lastCombatLog")), { icon: "deck" })
      cb.position.set(W / 2 - 110, G.H - 172)
      this.root.addChild(cb)
    }
    const next = button(`${t("revealGo")} ›`, 220, 46, () => this.go("reveal"), { accent: true, icon: "trophy" })
    next.position.set(W / 2 - 110, G.H - 66)
    this.root.addChild(next)
    void INK
  }
}

export class RevealScene extends Scene {
  protected ghostWanted(): boolean {
    return G.run?.screen === "gameover"
  }

  build(): void {
    const run = G.run
    const lang = getLang()
    starfield(this.root, 90)
    const title = txt(t("revealTitle"), { size: 30, title: true, ax: 0.5, color: palette.accent })
    title.position.set(W / 2, 30)
    this.root.addChild(title)
    const fresh = run?.newUnlocks ?? []
    const items = fresh.filter((id) => !!revealOf(id))
    const feats: { name: Loc; sub?: string; aspect?: Aspect }[] = fresh.map((id) => UNLOCKS.find((u) => u.id === id)).filter((u): u is (typeof UNLOCKS)[number] => !!u).map((u) => ({ name: u.name }))
    for (const id of fresh) {
      if (id.startsWith("aspect:")) {
        const a = id.slice(7) as Aspect
        feats.push({ name: { fr: tFor("revealAspect", "fr", { a: aspectName(a, "fr") }), en: tFor("revealAspect", "en", { a: aspectName(a, "en") }) }, sub: ASPECT_PERK[a][lang], aspect: a })
      } else if (id.startsWith("depth:")) {
        const n = Number(id.slice(6))
        feats.push({ name: { fr: tFor("depthUnlocked", "fr", { n }), en: tFor("depthUnlocked", "en", { n }) }, sub: DEPTH_MODS[n - 1][lang] })
      } else if (id.startsWith("lineages:")) {
        const n = Number(id.slice(9))
        feats.push({ name: { fr: tFor("revealLineages", "fr", { n }), en: tFor("revealLineages", "en", { n }) }, sub: t("revealLineagesSub") })
      } else if (id === "pantheon") feats.push({ name: { fr: tFor("revealPantheon", "fr"), en: tFor("revealPantheon", "en") }, sub: "" })
    }
    const appear: Container[] = []
    const rolls: { at: number; head: ReturnType<typeof txt>; real: string; fake: () => string; hide: Container[] }[] = []
    const spinRng = new Rng(seedFrom("roll", run?.seed ?? 0, G.meta.runs))
    const scroll = scrollPanel(this.root, 80, G.H - 130, (c) => {
      let y = 0
      const ins = run?.insight
      if (ins) {
        const h = txt(t("revealEarned"), { size: 18, color: PAPER })
        h.position.set(16, y)
        c.addChild(h)
        y += 26
        for (const p of ins.parts) {
          const row = new Container()
          const l = txt(p.label[lang], { size: 17, color: 0xa9a59b })
          const n = txt(`+${p.n}`, { size: 17, ax: 1, color: palette.accent })
          n.position.set(W - 32, 0)
          row.addChild(l, n)
          row.position.set(16, y)
          c.addChild(row)
          appear.push(row)
          y += 22
        }
        y += 8
      }
      const nextP = nextReveal(G.meta)
      if (nextP) {
        const nl = txt(t("cxNextItem", { x: itemLabel(nextP.id, lang) }), { size: 16, color: PAPER, wrap: W - 32 })
        nl.position.set(16, y)
        c.addChild(nl)
        y += nl.height + 4
        const nd = itemDesc(nextP.id, lang)
        if (nd) {
          const ndt = txt(nd, { size: 14, color: 0xa9a59b, wrap: W - 32, lineHeight: 13 })
          ndt.position.set(16, y)
          c.addChild(ndt)
          y += ndt.height + 6
        }
        const cost = revealCost(G.meta.unlocked)
        const g = new Graphics()
        g.rect(16, y, W - 32, 12).fill({ color: SHADOW })
        const fill = new Graphics()
        fill.rect(16, y, Math.round(((W - 32) * Math.min(G.meta.insight ?? 0, cost)) / cost), 12).fill({ color: palette.accent })
        fill.scale.x = 0
        fill.pivot.x = 16
        fill.x = 16
        c.addChild(g, fill)
        this.spawn(new Sequence([new Wait(400 + appear.length * 220), tween(700, (k) => !fill.destroyed && (fill.scale.x = k))]))
        const ct = txt(`${Math.min(G.meta.insight ?? 0, cost)}/${cost}`, { size: 14, ax: 1, color: PAPER })
        ct.position.set(W - 16, y + 13)
        c.addChild(ct)
        y += 34
      } else {
        y = txtBlock(c, y, t("cxAllDone"), palette.accent)
      }
      if (!items.length && !feats.length) y = txtBlock(c, y, t("revealNone"), 0xa9a59b)
      for (const f of feats) {
        const box1 = new Container()
        const head = txt(f.sub !== undefined || f.name[lang].includes(":") ? f.name[lang] : `${t("revealFeat")} ${f.name[lang]}`, { size: 18, color: palette.accent, wrap: W - 48 })
        head.position.set(10, 8)
        let bh = head.height + 16
        box1.addChild(head)
        const hide: Container[] = []
        if (f.sub) {
          const st = txt(f.sub, { size: 15, color: PAPER, wrap: W - 52, lineHeight: 14 })
          st.position.set(10, head.height + 10)
          box1.addChild(st)
          hide.push(st)
          bh += st.height + 4
        }
        if (f.aspect)
          for (const a of ALL_ASPECTS) {
            const ph = txt(tFor("revealAspect", lang, { a: aspectName(a, lang) }), { size: 18, wrap: W - 48 })
            bh = Math.max(bh, bh - head.height + ph.height)
            ph.destroy()
          }
        if (f.aspect) rolls.push({ at: appear.length, head, real: head.text, fake: () => tFor("revealAspect", lang, { a: aspectName(spinRng.pick(ALL_ASPECTS), lang) }), hide })
        box1.addChildAt(box(W - 32, bh, { border: palette.accent }), 0)
        box1.position.set(16, y)
        c.addChild(box1)
        appear.push(box1)
        y += bh + 8
      }
      for (const id of items) {
        const card = new Container()
        const pool = (isTrophy(id) ? TROPHIES : REVEALS).map((x) => x.id)
        const label = (i: string) => `${i.startsWith("enemy:") || i.startsWith("trait:") ? (lang === "fr" ? "Nouvelle menace" : "New threat") : t("revealNew")}\n${itemLabel(i, lang)}`
        const head = txt(label(id), { size: 19, color: palette.accent, wrap: W - 48 })
        head.position.set(10, 8)
        card.addChild(head)
        const headH = Math.max(...pool.map((i) => {
          const m = txt(label(i), { size: 19, wrap: W - 48 })
          const h = m.height
          m.destroy()
          return h
        }))
        const hide: Container[] = []
        let descH = 0
        const desc = itemDesc(id, lang)
        if (desc) {
          const st = txt(desc, { size: 15, color: PAPER, wrap: W - 52, lineHeight: 14 })
          st.position.set(10, 8 + head.height + 6)
          card.addChild(st)
          hide.push(st)
          descH = st.height + 6
        }
        rolls.push({ at: appear.length, head, real: head.text, fake: () => label(spinRng.pick(pool)), hide })
        const hh = Math.max(8 + headH + 10, 8 + head.height + descH + 10)
        card.addChildAt(box(W - 32, hh, { border: palette.accent, thick: 3 }), 0)
        card.position.set(16, y)
        c.addChild(card)
        appear.push(card)
        y += hh + 10
      }
      return y + 10
    })
    appear.forEach((a, i) => {
      a.alpha = 0
      const x0 = a.x
      this.spawn(
        new Sequence([
          new Wait(300 + i * 220),
          safeLambda(() => {
            audio.play(i >= appear.length - items.length - feats.length ? "reward" : "ui")
            if (i >= appear.length - items.length) triggerGlitch(0.5, 200)
            const want = scroll.view - (a.y + a.height + 10)
            const from = scroll.y()
            if (want < from) this.spawn(tween(380, (k) => !a.destroyed && scroll.set(from + (want - from) * k)))
          }),
          tween(260, (k) => {
            if (a.destroyed) return
            a.alpha = k
            a.x = x0 + (1 - k) * 24
          }),
        ]),
      )
    })
    const roll = rolls.length ? this.startRoulette(`u:${run?.seed ?? 0}:${G.meta.runs}`) : null
    if (roll)
      for (const r of rolls)
        roll.custom(
          560 + r.at * 220 + 900,
          () => {
            if (r.head.destroyed) return
            r.head.text = r.fake()
            r.head.alpha = 0.6
            for (const h of r.hide) h.visible = false
          },
          () => {
            if (r.head.destroyed) return
            r.head.text = r.real
            r.head.alpha = 1
            for (const h of r.hide) h.visible = true
          },
        )
    const again = button(t("newRun"), 220, 46, () => {
      G.run = newRun(Math.floor(Math.random() * 2 ** 31), G.meta)
      this.go()
    }, { accent: true, icon: "door" })
    again.position.set(W / 2 - 110, G.H - 120)
    this.root.addChild(again)
    const codexB = button(t("codex"), 106, 42, () =>
      showCodex("progress", (l) => {
        G.run = newRun(Math.floor(Math.random() * 2 ** 31), G.meta, l)
        this.go()
      }),
    )
    codexB.position.set(W / 2 - 110, G.H - 66)
    this.root.addChild(codexB)
    const back = button(t("backToTitle"), 106, 42, () => {
      G.run = null
      this.go("title")
    }, { size: 15 })
    back.position.set(W / 2 + 4, G.H - 66)
    this.root.addChild(back)
  }
}

function iconButton(icon: string, w: number, h: number, onTap: () => void, o: { accent?: boolean; disabled?: boolean } = {}): Container {
  const b = button("", w, h, onTap, { icon, ...o })
  b.children[b.children.length - 1].x = w / 2
  return b
}

function showDepthInfo(d: number): void {
  const lang = getLang()
  const lines = depthLines(MAX_DEPTH, lang).map((l, i) => ({ text: l, color: i < d ? palette.accent : 0x77746c, size: 16 }))
  inspect(d ? t("depth", { n: d }) : t("depthNone"), [{ text: t("depthHint"), color: 0xa9a59b, size: 15 }, ...lines])
}

function txtBlock(c: Container, y: number, s: string, color: number): number {
  const tt = txt(s, { size: 16, color, wrap: W - 32 })
  tt.position.set(16, y)
  c.addChild(tt)
  return y + tt.height + 8
}
