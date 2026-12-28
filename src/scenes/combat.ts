import { cardAspects } from "../game/types"
import { type Chip, Functional, Parallel, Sequence, Wait, easeInQuad, easeOutQuad, linear } from "@ghom/booyah"
import { Container, type FederatedPointerEvent, type Filter, Graphics, Rectangle, Sprite, type Text, Texture } from "pixi.js"
import { audio, type Sfx } from "../engine/audio"
import { buzz } from "../engine/haptics"
import { type Hex, axialToOffset, dirTo, dist, eq, key, neighbor } from "../engine/hex"
import { getLang, loc, t } from "../engine/i18n"
import { Scene, press, toLocal, triggerGlitch, tween, safeLambda } from "../engine/pixi"
import { G, W, exitQuickBattle, persist } from "../engine/services"
import { startQuake } from "../gfx/quakefx"
import { drawVanish } from "../gfx/teleportfx"
import { type JetShip, Jets, cruise, makeTrack, tripMs } from "../gfx/thrust"
import {
  type GameEvent,
  affectedCells,
  waveCells,
  attackBonusNow,
  cardCost,
  cellAt,
  crystalHp,
  dangerMap,
  endTurn,
  freeMove,
  freeMoveTargets,
  inWormhole,
  ultiProgress,
  hasTrait,
  intentArea,
  isDeadlyHole,
  liveNote,
  recycleMax,
  isObstacle,
  cardSplits,
  BUMP_DMG,
  isJammed,
  seenPos,
  seenUnitAt,
  playCard,
  rangeCells,
  passiveProgress,
  passivesFedBy,
  resetTurn,
  speciesOf,
  unitAt,
  useConsumable,
  validTargets,
  mirrorReflecting,
  focusThreshold,
  surgeReady,
  surgeVictims,
  arcReach,
  type Snap,
  unitName,
  timing,
  mineCells,
  mineThreat,
  thornsHit,
  endTurnKills,
  pointDefense,
  pulsarRays,
  pulsarThreat,
  reinforceChance,
  gaugeSteps,
  willTimeout,
  overdriven,
  hasPerk,
  lineOfSight,
  photonPlan,
  condenserBand,
  condenserFacing,
} from "../game/combat"
import { BALANCE, rageBonus, retargetEvery } from "../game/balance"
import { computeMods } from "../game/mods"
import { actSteps, loseCombat, ROMAN, winCombat } from "../game/run"
import { pairSynergies, synergyText } from "../game/synergies"
import { KEYS } from "../game/inventory"
import { cardHasAspect } from "../game/types"
import { predictReactions } from "../game/reactions"
import { aspectName, BEHAVIOR, BOSS_MECH, REACTION, cardArchetype, cardText, intentText, KEYWORDS, passiveEffectShort, passiveText, TERRAIN, TRAIT, mutationText } from "../game/text"
import type { Cell, Card, CombatState, Consumable, Intent, Lang, Loc, RunState, Terrain, Unit } from "../game/types"
import { veilFilter, setVeilTime } from "../gfx/veil"
import { ULTI } from "../game/ulti"
import { INK, MECH, MECH_DIM, PAPER, SHADOW, TERRAIN as TERRAIN_COL, palette, setAccentHue, setGhost } from "../gfx/palette"
import { aspectIconTexture, automatonTexture, glyphTexture, itemTexture, heroTexture, overlayTexture, potionTex, PLASMA_FRAMES, RIFT_FRAMES, riftTexture, tileTexture, speciesTexture, sternOf } from "../gfx/sprites"
import { AUTO, autoDesc, MAX_AUTO_LEVEL, tunable } from "../game/automata"
import { passiveStrip, pickCards, showDeck, stripRows } from "../ui/hud"
import { showCombatLog } from "../ui/vessel"
import { aspectChip, box, button, cardView, CARD_H, CARD_W, closeInspector, glyph, inspect, inspectCard, sprite, TALL_H, targetIcons, tip, toast, txt, type InspectChip, type InspectLine, inspectAspect } from "../ui/kit"
import { inspectConsumable, topBarWithMenu } from "./map"
import { pixelLine, quip, type QuipKind } from "../game/quips"
import { creatureSprite } from "../gfx/pixcore"
import { setStatus, statusFilter, type StatusWeights } from "../gfx/statusfx"
import { burnFx, damageFlash, healFx, rainbowPulse, wavePulse } from "../ui/screenfx"
import { applyRunAccent } from "./menus"
import { enterQuickBattle, quickModeLabel, showQuickBattle } from "../ui/quick"

const CW = 44
const beamLook = (p: number, ref: number) => {
  const r = p / Math.max(1, ref)
  return { a: Math.max(0.15, Math.min(1, r)), w: r > 1 ? Math.min(1.5, 1 + (r - 1) * 0.25) : 1 }
}
const BEAM_COLORS = { white: 0, red: 0xff5a3c, violet: 0xb46cff, blue: 0x5ac8ff }
const beamTint = (c: keyof typeof BEAM_COLORS | undefined) => {
  if (!c || c === "white") return { glow: palette.accent, core: PAPER }
  const base = BEAM_COLORS[c]
  const r = (base >> 16) & 255
  const g = (base >> 8) & 255
  const b = base & 255
  return { glow: base, core: (Math.round(r + (255 - r) * 0.3) << 16) | (Math.round(g + (255 - g) * 0.3) << 8) | Math.round(b + (255 - b) * 0.3) }
}
type BeamGeo = { wide: number; dur: number; color?: keyof typeof BEAM_COLORS; p: number; a: { x: number; y: number }; b: { x: number; y: number }; parent: number; at: number; leaf: boolean; root: number; rel: number; depth: number }
type RayCtx = { geo: BeamGeo[]; per: number; base: Map<number, number>; clock: number; g: Graphics | null; i: number; done: boolean; ref: number; sparked: Set<number>; sparks: { s: Graphics; t0: number }[] }
const RS = 36
const CH = 48
const BOARD_W = 7 * CW + CW / 2
const GAUGE_Y = 64
const GAUGE_H = 26

interface UnitView {
  c: Container
  body: Sprite
  skin: Container
  fx?: Filter | null
  fxW?: StatusWeights
  hp: Text
  hpBox: Graphics
  blockBox: Graphics
  blockTxt: Text
  aura: Graphics
  extras: Container
  bottom: Container
  hud: Container
  shield: Graphics
  pos: Hex
  hpVal: number
  blockVal: number
  shown?: Snap
  jet?: JetShip
}

const STEP_MS = 95
const CRUISE_MS = 105
const AFTER_ANIMATION = -10
const TXT_WORM: Loc = { fr: "Tu es dans un trou noir : touche un trou noir de sortie.", en: "You are inside a black hole: tap an exit black hole." }
const DIR_ANG = [0, -60, -120, 180, 120, 60].map((d) => (d * Math.PI) / 180)

const SWEEP_STEP = 130
const SWEEP_REST = 450
const LETHAL_RED = 0xff2a2a

const BIG_HIT = 20

export class CombatScene extends Scene {
  private lastHitSfx = 0
  private measureSkip = false
  private board!: Container
  private tiles!: Container
  private overlays!: Container
  private beams!: Container
  private units!: Container
  private stats!: Container
  private intents!: Container
  private fx!: Container
  private jets!: Jets
  private hud!: Container
  private bar!: Container
  private hand!: Container
  private cellStats!: Container
  private cardFx!: Container
  private shownCards = new Map<string, { card: Card; x: number; y: number }>()
  private cardViews = new Map<string, Container>()
  private views = new Map<string, UnitView>()
  private tileSprites = new Map<string, Sprite>()
  private tileShown = new Map<string, Terrain>()
  private passiveSprites = new Map<string, Sprite>()
  private selected: Card | null = null
  private selectedCons: Consumable | null = null
  private preview: Hex | null = null
  private boardY = 0
  private hudExtra = 0
  private handY = 0
  private barY = 0
  private ghost: Container | null = null
  private tall = false
  private cardH = CARD_H
  private infoY = 0
  private infoH = 0
  private info!: Container
  private ending = false

  private get run(): RunState {
    return G.run!
  }
  private get cs(): CombatState {
    return G.run!.combat!
  }

  build(): void {
    applyRunAccent()
    audio.setDrone(this.run.act, this.run.corruption)
    audio.setCombat(true)
    this.views.clear()
    this.tileSprites.clear()
    this.tileShown.clear()
    this.passiveSprites.clear()
    this.selected = null
    this.selectedCons = null
    this.preview = null
    this.tall = G.H - (66 + GAUGE_H + 8 * RS + CH + 50 + CARD_H + 8) > 64
    this.cardH = this.tall ? TALL_H : CARD_H
    this.handY = G.H - this.cardH - 8
    this.barY = this.handY - 50
    const boardH = 8 * RS + CH
    {
      const nc = this.run.consumables.length
      const wantRows = Math.max(stripRows(this.run, W - 110), Math.ceil(nc / 3))
      const room = Math.max(0, Math.floor((this.barY - (66 + GAUGE_H) - boardH - 64) / 26))
      this.hudExtra = Math.min(wantRows - 1, room)
    }
    const top = 66 + GAUGE_H + this.hudExtra * 26
    const slack = this.barY - top - boardH
    this.boardY = top + (slack > 70 ? Math.min(14, Math.floor((slack - 60) / 2)) : Math.max(0, Math.floor(slack / 2)))
    this.infoY = this.boardY + boardH + 4
    this.infoH = Math.min(84, this.barY - this.infoY - 4)
    G.dbg = { boardX: Math.floor((W - BOARD_W) / 2), boardY: this.boardY, handY: this.handY, cardH: this.cardH, barY: this.barY }
    this.hud = new Container()
    this.board = new Container()
    this.board.position.set(Math.floor((W - BOARD_W) / 2), this.boardY)
    this.tiles = new Container()
    this.overlays = new Container()
    this.beams = new Container()
    this.beams.eventMode = "none"
    this.units = new Container()
    const jetLayer = new Graphics()
    this.jets = new Jets(jetLayer)
    this.stats = new Container()
    this.intents = new Container()
    this.fx = new Container()
    this.cellStats = new Container()
    this.board.addChild(this.tiles, this.overlays, this.beams, jetLayer, this.units, this.cellStats, this.stats, this.intents, this.fx)
    this.bar = new Container()
    this.hand = new Container()
    this.info = new Container()
    this.cardFx = new Container()
    this.shownCards.clear()
    this.cardViews.clear()
    this.root.addChild(this.board, this.hud, this.info, this.bar, this.hand, this.cardFx)
    this.board.hitArea = new Rectangle(-10, -10, BOARD_W + 20, boardH + 20)
    press(this.board, {
      tap: (e) => this.onBoardTap(this.hexAt(e)),
      long: (e) => this.inspectHex(this.hexAt(e)),
    })
    for (const c of Object.values(this.cs.cells)) {
      const s = new Sprite(this.tileTex(c))
      s.scale.set(2)
      const p = this.px(c)
      s.anchor.set(0.5)
      s.position.set(p.x, p.y)
      this.tiles.addChild(s)
      this.tileSprites.set(key(c), s)
      this.tileShown.set(key(c), c.t)
    }
    this.followShips()
    this.animateRifts()
    this.animatePlasma()
    this.animateVeil()
    this.intentsReady = true
    this.syncUnits()
    this.refresh()
    this.applyLabels()
    if (this.cs.phase !== "player") void this.finish()
    else this.rollIntro()
  }

  private rollIntro(): void {
    const cs = this.cs
    if (cs.turn !== 1 || cs.cardsThisTurn !== 0) return
    const run = this.run
    const roll = this.startRoulette(`c:${run.seed}:${run.act}:${run.step}:${run.currentDoor?.seed ?? 0}`, () => {
      this.overlays.visible = true
      this.intentsReady = true
      this.applyLabels()
      this.refresh()
      this.bossIntro()
    })
    if (!roll) {
      this.bossIntro()
      return
    }
    this.overlays.visible = false
    this.intentsReady = false
    this.intents.visible = false
    const terrains: Terrain[] = ["floor", "floor", "rock", "void", "crystal", "plasma", "rift", "sanctum"]
    for (const c of Object.values(cs.cells)) {
      const s = this.tileSprites.get(key(c))
      if (!s) continue
      const [col, row] = axialToOffset(c)
      roll.custom(
        250 + row * 85 + col * 12,
        () => (s.texture = tileTexture(terrains[Math.floor(Math.random() * terrains.length)], Math.floor(Math.random() * 4))),
        () => (s.texture = this.tileTex(c)),
      )
    }
    const best = run.bestiary[run.act - 1]
    const pool = [...best.species, best.minion, best.boss]
    cs.enemies.forEach((u, i) => {
      const v = this.views.get(u.id)
      const sp = speciesOf(cs, u)
      if (!v || !sp) return
      const real = v.body.texture
      v.hp.visible = false
      v.hpBox.visible = false
      roll.custom(
        1100 + i * 320,
        () => {
          const f = pool[Math.floor(Math.random() * pool.length)]
          v.body.texture = speciesTexture(f)
          v.body.alpha = 0.55
        },
        () => {
          v.body.texture = real
          v.body.alpha = 1
          v.hp.visible = true
          v.hpBox.visible = true
        },
      )
    })
  }

  private bossIntro(): void {
    const cs = this.cs
    if (cs.kind !== "boss" || cs.bossIntro) return
    const boss = cs.enemies.find((u) => speciesOf(cs, u)?.tier === "boss")
    const sp = boss ? speciesOf(cs, boss) : undefined
    const v = boss ? this.views.get(boss.id) : undefined
    if (!boss || !sp || !v) return
    cs.bossIntro = true
    persist()
    const lang = getLang()
    const pix = creatureSprite({ seed: sp.sprite, body: sp.body, tier: "boss", behaviors: sp.behaviors, traits: sp.traits })
    let n = 0
    for (const c of pix.data) if (c && c !== 1) n++
    const lines: { text: string; color: number }[] = [
      ...sp.behaviors.map((b) => ({ text: "▸ " + BEHAVIOR[b][lang].split(/ ?: /)[0], color: PAPER })),
      ...sp.traits.map((tr) => ({ text: "▸ " + TRAIT[tr].name[lang], color: PAPER })),
      { text: lang === "fr" ? `▸ Carapace ${BALANCE.bossCarapace[this.run.act] ?? 0} · Tenace · Phase 2 · Furie` : `▸ Carapace ${BALANCE.bossCarapace[this.run.act] ?? 0} · Tenacious · Phase 2 · Fury`, color: palette.accent },
      ...(sp.mech ? [{ text: (lang === "fr" ? "▸ Énigme : " : "▸ Puzzle: ") + BOSS_MECH[sp.mech].name[lang], color: palette.accent }] : []),
    ]
    G.lock += 1
    let closed = false
    const layer = new Container()
    const dim = new Graphics()
    dim.rect(-200, -200, W + 400, G.H + 400).fill({ color: INK, alpha: 0.45 })
    layer.addChild(dim)
    const band = new Container()
    band.rotation = -0.07
    const title = sp.name[lang].toUpperCase()
    const nsize = title.length > 26 ? 20 : title.length > 16 ? 24 : 30
    const finalAct = this.run.act >= 4
    const subText = finalAct ? (this.run.step >= actSteps(this.run.act) ? (lang === "fr" ? "SOUVERAIN DU VIDE" : "VOID SOVEREIGN") : lang === "fr" ? "ANCIEN GARDIEN" : "PAST GUARDIAN") : lang === "fr" ? `GARDIEN DE L'ACTE ${ROMAN[this.run.act - 1]}` : `ACT ${ROMAN[this.run.act - 1]} GUARDIAN`
    const sub = txt(subText, { size: 14, ax: 0.5, ay: 0, color: palette.accent, title: true })
    const name = txt(title, { size: nsize, ax: 0.5, ay: 0, color: PAPER, title: true, wrap: W - 40, align: "center" })
    const nameSh = txt(title, { size: nsize, ax: 0.5, ay: 0, color: palette.accent, title: true, wrap: W - 40, align: "center" })
    const pixelText = pixelLine(lang, n, pix.w, pix.h)
    const quipT = txt(pixelText, { size: 15, ax: 0.5, ay: 0, color: 0xa9a59b, wrap: W - 60, align: "center" })
    this.sceneLog(`✦ ${lang === "fr" ? `Gardien de l'acte ${ROMAN[this.run.act - 1]}` : `Act ${ROMAN[this.run.act - 1]} guardian`} : ${sp.name[lang]}. ${pixelText} — ${lang === "fr" ? "Présentation du gardien au début du combat de fin d'acte." : "Guardian introduction at the start of the act's final fight."}`, "bad")
    for (const l of lines) this.sceneLog(l.text, "info")
    let yy = 0
    sub.position.set(0, yy)
    yy += sub.height + 6
    name.position.set(0, yy)
    nameSh.position.set(3, yy + 3)
    yy += name.height + 8
    quipT.position.set(0, yy)
    yy += quipT.height
    for (const o of [sub, name, nameSh, quipT]) o.y -= yy / 2
    const half = yy / 2 + 14
    const slab = new Graphics()
    slab.rect(-W, -half, W * 2, half * 2).fill({ color: INK, alpha: 0.92 })
    slab.rect(-W, -half, W * 2, 4).fill({ color: palette.accent })
    slab.rect(-W, half - 4, W * 2, 4).fill({ color: palette.accent })
    const under = new Graphics()
    under.rect(-W, half - 4, W * 2, G.H * 2).fill({ color: INK, alpha: 0.9 })
    band.addChild(under, slab, sub, nameSh, name, quipT)
    band.position.set(W / 2, this.boardY + 200 + half)
    const rows = lines.map((l) => txt(l.text, { size: 17, color: l.color, wrap: W - 48 }))
    const listH = rows.reduce((a, r) => a + r.height + 2, 0)
    const over = band.y + half + 26 + listH - (G.H - 96 - 16)
    if (over > 0) band.y -= over
    layer.addChild(band)
    const list = new Container()
    list.position.set(24, band.y + half + 26)
    layer.addChild(list)
    let ry = 0
    for (const r of rows) {
      r.position.set(-40, ry)
      r.alpha = 0
      ry += r.height + 2
      list.addChild(r)
    }
    G.overlay.addChild(layer)
    const tex = v.body.texture
    const wrapAng = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
    const src = () => {
      const p = layer.toLocal(v.body.getGlobalPosition())
      const wt = v.body.worldTransform
      const lt = layer.worldTransform
      return { x: p.x, y: p.y, s: Math.hypot(wt.a, wt.b) / Math.hypot(lt.a, lt.b), r: wrapAng(v.body.rotation) }
    }
    const s0 = src()
    const bandTop = band.y - half
    const toS = Math.max(4, Math.floor(Math.min(190, bandTop - 80) / tex.height))
    const toX = W / 2 - 46
    const toY = bandTop + 22 - (tex.height * toS) / 2
    const echo = new Sprite(tex)
    echo.anchor.set(0.5)
    echo.tint = palette.accent
    echo.alpha = 0
    const big = new Sprite(tex)
    big.anchor.set(0.5)
    big.position.set(s0.x, s0.y)
    big.scale.set(s0.s)
    big.rotation = s0.r
    layer.addChildAt(echo, 1)
    layer.addChildAt(big, 2)
    v.body.alpha = 0
    const plate = new Container()
    plate.rotation = -0.07
    plate.position.set(W - 62, bandTop - 46)
    plate.scale.set(0)
    const pg = new Graphics()
    pg.rect(-50, -30, 100, 60).fill({ color: INK, alpha: 0.95 })
    pg.rect(-50, -30, 100, 60).stroke({ color: palette.accent, width: 2 })
    pg.rect(-46, -26, 92, 52).stroke({ color: palette.accent, width: 1, alpha: 0.35 })
    const hpLab = txt(lang === "fr" ? "PV" : "HP", { size: 13, ax: 0.5, ay: 0, color: palette.accent, title: true })
    hpLab.position.set(0, -27)
    const hpNum = txt("0", { size: 30, ax: 0.5, ay: 0, color: PAPER, title: true })
    hpNum.position.set(0, -14)
    const hpBar = new Graphics()
    hpBar.position.set(-40, 19)
    plate.addChild(pg, hpLab, hpNum, hpBar)
    layer.addChild(plate)
    const SEG = 12
    const drawBar = (k: number) => {
      hpBar.clear()
      for (let i = 0; i < SEG; i++) hpBar.rect(i * (80 / SEG), 0, 80 / SEG - 1, 5).fill({ color: i < Math.round(k * SEG) ? palette.accent : SHADOW })
    }
    drawBar(0)
    let landed = false
    const t0 = performance.now()
    const idle = () => {
      if (big.destroyed || closed) return G.app.ticker.remove(idle)
      if (!landed) return
      const tt = (performance.now() - t0) / 1000
      big.y = toY + Math.round(Math.sin(tt * 2.2) * 3)
      echo.position.set(big.x + 4 + Math.round(Math.sin(tt * 7) * 2), big.y + 2)
      echo.alpha = 0.35 + 0.15 * Math.sin(tt * 5)
      plate.y = bandTop - 46 + Math.sin(tt * 2.2 + 1.3) * 2
    }
    G.app.ticker.add(idle)
    this.spawn(
      new Sequence([
        new Wait(200),
        tween(620, (k) => {
          if (big.destroyed) return
          const f = src()
          const e = k < 1 ? 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2) : 1
          big.position.set(f.x + (toX - f.x) * e, f.y + (toY - f.y) * e - Math.sin(k * Math.PI) * 40)
          big.scale.set(f.s + (toS - f.s) * e)
          big.rotation = s0.r * (1 - easeOutQuad(Math.min(1, k * 1.25)))
        }, linear),
        safeLambda(() => {
          if (big.destroyed) return
          landed = true
          big.rotation = 0
          echo.scale.set(toS)
          echo.position.set(toX + 4, toY + 2)
          big.position.set(toX, toY)
          this.shake(6)
          buzz(40)
          audio.play("charge")
          triggerGlitch(0.5, 160)
        }),
        tween(240, (k) => {
          if (plate.destroyed) return
          plate.scale.set(k < 0.7 ? (k / 0.7) * 1.2 : 1.2 - 0.2 * ((k - 0.7) / 0.3))
        }, linear),
        tween(700, (k) => {
          if (hpNum.destroyed) return
          hpNum.text = String(Math.round(boss.maxHp * k))
          drawBar(k)
          if (Math.random() < 0.3) audio.play("ui")
        }, easeOutQuad),
        safeLambda(() => {
          if (hpNum.destroyed) return
          hpNum.text = String(boss.maxHp)
          hpNum.tint = palette.accent
          this.spawn(tween(180, (k) => !hpNum.destroyed && hpNum.scale.set(1 + 0.3 * (1 - k)), easeOutQuad))
        }),
      ]),
    )
    const focus = { x: v.c.x, y: v.c.y }
    const b = this.board
    const bx = Math.floor((W - BOARD_W) / 2)
    const zoom = (s: number) => {
      if (b.destroyed) return
      b.scale.set(s)
      b.position.set(bx + focus.x * (1 - s), this.boardY + focus.y * (1 - s))
    }
    const closeFrom = { x: 0, y: 0, s: 1 }
    const close = () => {
      if (closed) return
      closed = true
      audio.play("charge")
      buzz(30)
      this.spawn(
        new Sequence([
          safeLambda(() => {
            if (big.destroyed) return
            closeFrom.x = big.x
            closeFrom.y = big.y
            closeFrom.s = big.scale.x
          }),
          tween(420, (k) => {
            zoom(1.7 - 0.7 * k)
            if (!layer.destroyed) {
              for (const o of layer.children) if (o !== big) o.alpha = Math.min(o.alpha, 1 - k)
              const f = src()
              big.position.set(closeFrom.x + (f.x - closeFrom.x) * k, closeFrom.y + (f.y - closeFrom.y) * k - Math.sin(k * Math.PI) * 30)
              big.scale.set(closeFrom.s + (f.s - closeFrom.s) * k)
              big.rotation = f.r * k
            }
          }, easeInQuad),
          safeLambda(() => {
            if (!v.body.destroyed) v.body.alpha = 1
            G.lock = Math.max(0, G.lock - 1)
            if (!layer.destroyed) layer.destroy({ children: true })
            zoom(1)
          }),
        ]),
      )
    }
    dim.eventMode = "static"
    const fight = button(t("fight"), 220, 56, close, { accent: true, allowWhenLocked: true, size: 24, icon: "strike" })
    fight.position.set(W / 2 - 110, G.H - 96)
    fight.alpha = 0
    fight.eventMode = "none"
    layer.addChild(fight)
    audio.play("glitch")
    triggerGlitch(0.9, 300)
    rainbowPulse(3600)
    this.shake(8)
    buzz([40, 30, 80])
    this.spawn(tween(260, (k) => zoom(1 + 0.7 * k), easeOutQuad))
    band.x = -W
    this.spawn(
      new Sequence([
        tween(240, (k) => !band.destroyed && (band.x = -W + (W / 2 + W) * k), easeOutQuad),
        safeLambda(() => !band.destroyed && this.shake(5)),
        ...rows.map((tt) =>
          new Sequence([
            new Wait(110),
            safeLambda(() => {
              if (tt.destroyed) return
              audio.play("ui")
              this.spawn(tween(140, (k) => {
                if (tt.destroyed) return
                tt.x = -40 + 40 * k
                tt.alpha = k
              }, easeOutQuad))
            }),
          ]),
        ),
        new Wait(250),
        safeLambda(() => (fight.eventMode = "static")),
        tween(220, (k) => {
          if (fight.destroyed) return
          fight.alpha = k
          fight.y = G.H - 96 + 20 * (1 - k)
        }, easeOutQuad),
        safeLambda(() => {
          const t0 = performance.now()
          const pulse = () => {
            if (fight.destroyed || closed) return G.app.ticker.remove(pulse)
            fight.scale.set(1 + 0.04 * Math.sin((performance.now() - t0) / 160))
            fight.x = W / 2 - 110 * fight.scale.x
          }
          G.app.ticker.add(pulse)
        }),
      ]),
    )
  }

  private px(h: Hex): { x: number; y: number } {
    const [col, row] = axialToOffset(h)
    return { x: col * CW + (row & 1) * (CW / 2) + CW / 2, y: row * RS + CH / 2 }
  }

  private hexAt(e: FederatedPointerEvent): Hex | null {
    const p = toLocal(this.board, e)
    let best: Hex | null = null
    let bd = Infinity
    for (const c of Object.values(this.cs.cells)) {
      const q = this.px(c)
      const d = Math.hypot(q.x - p.x, q.y - p.y)
      if (d < bd) {
        bd = d
        best = { q: c.q, r: c.r }
      }
    }
    return bd < 26 ? best : null
  }

  private makeView(u: Unit): UnitView {
    const c = new Container()
    const sp = speciesOf(this.cs, u)
    const boss = sp?.tier === "boss"
    const tex = u.side === "hero" ? heroTexture(this.run.heroSprite, this.run.aspects) : u.side === "ally" ? automatonTexture(u.auto ?? "turret") : speciesTexture(sp!)
    const shield = new Graphics()
    c.addChild(shield)
    if (u.side === "hero") {
      const ring = new Graphics()
      ring.label = "heroRing"
      ring.ellipse(0, 12, 14, 5).stroke({ color: palette.accent, width: 2 })
      c.addChild(ring)
    }
    const aura = new Graphics()
    const body = new Sprite(tex)
    body.anchor.set(0.5, 0.5)
    body.scale.set(2)
    body.position.set(0, boss ? -4 : u.auto === "condenser" || u.auto === "prism" ? -6 : -2)
    if (u.side === "enemy" || u.auto === "condenser") body.rotation = DIR_ANG[u.facing] + Math.PI / 2
    const skin = new Container()
    skin.addChild(body)
    c.addChild(skin)
    c.addChild(aura)
    const hud = new Container()
    this.stats.addChild(hud)
    const bottom = new Container()
    hud.addChild(bottom)
    const hpBox = new Graphics()
    bottom.addChild(hpBox)
    const hp = txt("", { size: 14, ax: 0.5, ay: 0.5, color: PAPER })
    hp.position.set(0, 11)
    bottom.addChild(hp)
    const blockBox = new Graphics()
    bottom.addChild(blockBox)
    const blockTxt = txt("", { size: 14, ax: 0.5, ay: 0.5, color: INK })
    bottom.addChild(blockTxt)
    const extras = new Container()
    hud.addChild(extras)
    const p = this.px(seenPos(u))
    c.position.set(p.x, p.y)
    this.units.addChild(c)
    const v: UnitView = { c, body, skin, hp, hpBox, blockBox, blockTxt, aura, extras, bottom, hud, shield, pos: { ...seenPos(u) }, hpVal: u.hp, blockVal: u.block }
    if (u.side !== "ally" && !u.mine) {
      const h = tex.height * body.scale.y
      v.jet = { x: 0, y: 0, rot: 0, half: h * 0.36, stern: sternOf(tex) * body.scale.y - 2, wide: Math.max(4, Math.min(9, h * 0.13)), thrust: 0, power: 0, color: u.side === "hero" ? palette.accent : TERRAIN_COL, clock: 0 }
    }
    this.views.set(u.id, v)
    this.updateView(u, v)
    if (u === this.cs.hero && inWormhole(this.cs)) c.visible = false
    return v
  }

  private showLive(id: string, v: UnitView, snap?: Snap): void {
    if (v.c.destroyed) return
    if (snap) {
      v.hpVal = snap.hp
      v.blockVal = snap.block
    }
    const u = id === "hero" ? this.cs.hero : [...this.cs.enemies, ...(this.cs.allies ?? [])].find((x) => x.id === id)
    if (u) this.updateView({ ...u, ...(snap ?? {}), hp: v.hpVal, block: v.blockVal }, v)
    if (id === "hero") this.drawTopBar(Math.max(0, v.hpVal), v.blockVal)
  }

  private updateView(u: Unit, v: UnitView): void {
    v.shown = { hp: u.hp, block: u.block, burn: u.burn, fracture: u.fracture, stun: u.stun, hijack: u.hijack, bleed: u.bleed, corrode: u.corrode, snare: u.snare, lockon: u.lockon, chill: u.chill, guns: pointDefense(this.cs, u) }
    v.hpVal = u.hp
    v.blockVal = u.block
    v.hp.text = String(Math.max(0, u.hp))
    const w = Math.max(16, v.hp.width + 6)
    v.blockBox.clear()
    v.aura.clear()
    let hpX = 0
    if (u.block > 0) {
      v.blockTxt.text = `◆${u.block}`
      const bw = v.blockTxt.width + 6
      const total = bw + 2 + w
      const bx = -total / 2
      hpX = bx + bw + 2 + w / 2
      v.blockBox.rect(bx, 4, bw, 12).fill({ color: u.side === "enemy" ? PAPER : MECH })
      v.blockTxt.position.set(bx + bw / 2, 10)
      v.blockTxt.visible = true
      const pts: number[] = []
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI / 3) * i - Math.PI / 2
        pts.push(Math.cos(ang) * 19, Math.sin(ang) * 20 - 2)
      }
      v.aura.poly(pts, true).stroke({ color: INK, width: 4 })
      v.aura.poly(pts, true).stroke({ color: u.side === "enemy" ? PAPER : MECH, width: 2 })
    } else v.blockTxt.visible = false
    v.hp.position.set(hpX, 10)
    v.hpBox.clear()
    const mine = u.side !== "enemy"
    const ally = u.side === "ally"
    v.hpBox.rect(hpX - w / 2, 4, w, 12).fill({ color: ally ? MECH_DIM : mine ? palette.accentDim : INK })
    v.hpBox.rect(hpX - w / 2, 4, w, 12).stroke({ color: ally ? MECH : mine ? palette.accent : PAPER, width: 1 })
    const bottomW = u.block > 0 ? v.blockTxt.width + 6 + 2 + w : w
    v.bottom.scale.set(bottomW > BAND_W ? BAND_W / bottomW : 1)
    v.bottom.y = (1 - v.bottom.scale.y) * 10
    for (const ch of v.extras.removeChildren()) ch.destroy({ children: true })
    const mid: [string, number, boolean][] = []
    const foe = u.side === "enemy"
    if (u.burn > 0) mid.push(["burn", u.burn, foe])
    if (u.fracture > 0) mid.push(["fracture", u.fracture, foe])
    if (u.stun > 0 && u.side !== "enemy") mid.push(["stun", u.stun, false])
    if (u.hijack) mid.push(["charm", u.hijack, foe])
    if (u.bleed) mid.push(["drop", u.bleed, foe])
    if (u.corrode) mid.push(["corruption", u.corrode, foe])
    if (u.snare) mid.push(["leaf", u.snare, foe])
    if (u.lockon) mid.push(["eye", u.lockon, foe])
    if (u.chill) mid.push(["crystal", u.chill, foe])
    if (mid.length) {
      const band = statBand(mid, 0.8)
      band.y = 22
      v.extras.addChild(band)
    }
    v.shield.clear()
    const ang = [0, -60, -120, 180, 120, 60][u.facing] * (Math.PI / 180)
    if (u.side === "enemy" && hasTrait(this.cs, u, "shielded")) {
      v.shield.arc(0, -2, 17, ang - 1.1, ang + 1.1).stroke({ color: PAPER, width: 3 })
    } else if (u.side === "enemy" && computeMods(this.run).backstabBonus) {
      v.shield.arc(0, -2, 17, ang - 0.5, ang + 0.5).stroke({ color: PAPER, width: 2 })
      v.shield.arc(0, -2, 17, ang + Math.PI - 1.4, ang + Math.PI + 1.4).stroke({ color: MECH, width: 1 })
    }
  }

  private names = new Map<string, Loc>()
  private defeated = false
  private victory = false

  protected rainbowWanted(): boolean {
    return this.victory
  }

  protected ghostWanted(): boolean {
    return this.defeated
  }
  private lastAction: Loc | null = null

  private nameOf(id: string | undefined, l: Lang): string {
    const cs = this.cs
    const u = id ? [cs.hero, ...cs.enemies, ...(cs.allies ?? [])].find((x) => x.id === id) : undefined
    if (u) return unitName(cs, u, l)
    return (id && this.names.get(id)?.[l]) ?? (l === "fr" ? "la cible" : "the target")
  }

  private syncUnits(): void {
    const cs = this.cs
    const alive = new Set<string>()
    for (const u of [cs.hero, ...cs.enemies, ...(cs.allies ?? [])]) {
      this.names.set(u.id, { fr: unitName(cs, u, "fr"), en: unitName(cs, u, "en") })
      if (u.hp <= 0 && u.side === "enemy") continue
      alive.add(u.id)
      let v = this.views.get(u.id)
      if (!v) v = this.makeView(u)
      const p = this.px(seenPos(u))
      v.c.position.set(p.x, p.y)
      v.hud.position.set(p.x, p.y)
      v.c.alpha = 1
      v.c.scale.set(1)
      v.c.rotation = 0
      v.pos = { ...seenPos(u) }
      if (v.jet) v.jet.thrust = 0
      this.updateView(u, v)
    }
    for (const [id, v] of this.views) {
      if (!alive.has(id)) {
        v.c.destroy({ children: true })
        v.hud.destroy({ children: true })
        this.views.delete(id)
      }
    }
    this.units.children.sort((a, b) => a.y - b.y)
  }

  private drawCellStats(): void {
    for (const ch of this.cellStats.removeChildren()) ch.destroy({ children: true })
    for (const c of Object.values(this.cs.cells)) {
      if (c.t !== "crystal" && c.t !== "spore" && c.t !== "bomb" && !(c.t === "trap" && c.store)) continue
      const band = c.t === "trap" ? statBand([["dmg", c.store ?? 0, true]]) : c.t === "bomb" ? statBand([["boom", 2 - (c.g ?? 0), true]]) : c.t === "spore" ? statBand([["leaf", (c.g ?? 0) + 1, true]]) : statBand([[c.ck === "heal" ? "heart" : c.ck === "block" ? "block" : "dmg", crystalHp(this.cs, c), true]])
      const p = this.px(c)
      band.position.set(p.x + band.x, p.y + 14)
      this.cellStats.addChild(band)
    }
  }

  private refresh(): void {
    this.drawCellStats()
    this.drawOverlays()
    this.drawIntents()
    this.drawHud()
    this.drawBar()
    this.drawHand()
    this.updateDoom()
  }

  private updateDoom(): void {
    const sel = this.selected ?? this.selectedCons?.card ?? null
    const on = !!sel && this.cs.phase === "player" && this.canAfford(sel) && willTimeout(this.cs, sel)
    audio.onDoomTick = on ? (tac) => this.clockTick(tac) : null
    audio.setDoom(on)
  }

  private clock: { c: Container; face: Graphics; hand: Graphics } | null = null
  private gaugeShown: number | null = null

  private shownTiming(): number {
    return this.gaugeShown ?? timing(this.cs)
  }

  private buildClock(): Container {
    const cs = this.cs
    const every = retargetEvery(cs)
    const c = new Container()
    c.position.set(121, 22)
    const hit = new Graphics()
    hit.rect(-21, -20, 42, 40).fill({ color: INK, alpha: 0.001 })
    const face = new Graphics()
    const hand = new Graphics()
    c.addChild(hit, face, hand)
    this.clock = { c, face, hand }
    this.paintClock(this.shownTiming())
    press(c, {
      tap: () => {
        const step = timing(cs)
        const odds = Math.round(reinforceChance(cs) * 100)
        inspect(getLang() === "fr" ? "Timing" : "Timing", [
          {
            text:
              getLang() === "fr"
                ? `Jauge de timing : ${step}/${every}. Elle gagne un cran au début de ton tour, à la fin de chaque tour ennemi et avec les cartes à horloge. Pleine, c'est le timeout : les ennemis réajustent leurs attaques sur ta position et la jauge se vide.`
                : `Timing gauge: ${step}/${every}. It gains a notch at the start of your turn, at the end of every enemy turn and with clock cards. When full, it times out: enemies re-aim their attacks at your position and the gauge empties.`,
            color: palette.accent,
          },
          ...(odds > 0
            ? [getLang() === "fr" ? `Renforts ennemis : ${odds} % de chance au prochain timeout. Le risque monte à chaque timeout calme et baisse de moitié si le plateau est déjà chargé.` : `Enemy reinforcements: ${odds}% chance on the next timeout. The risk grows with every quiet timeout and is halved when the board is already crowded.`]
            : []),
        ])
      },
    })
    return c
  }

  private paintClock(step: number, flash = -1, all = false): void {
    const k = this.clock
    if (!k || k.c.destroyed) return
    const every = retargetEvery(this.cs)
    const { face, hand } = k
    face.clear()
    face.rect(-3, -22, 6, 3).fill({ color: PAPER })
    face.rect(-1, -20, 2, 2).fill({ color: PAPER })
    face.circle(0, 0, 18).fill({ color: INK }).stroke({ color: PAPER, width: 2 })
    const gap = 0.32
    for (let i = 0; i < every; i++) {
      const a0 = -Math.PI / 2 + (i / every) * Math.PI * 2 + gap / 2
      const a1 = -Math.PI / 2 + ((i + 1) / every) * Math.PI * 2 - gap / 2
      const color = all || i === flash ? PAPER : i < step ? palette.accent : SHADOW
      face.moveTo(Math.cos(a0) * 9, Math.sin(a0) * 9).arc(0, 0, 14, a0, a1).arc(0, 0, 9, a1, a0, true).closePath().fill({ color })
    }
    hand.clear()
    hand.moveTo(0, 0).lineTo(0, -12).stroke({ color: PAPER, width: 2 })
    hand.circle(0, 0, 2.5).fill({ color: PAPER })
    hand.rotation = (step / every) * Math.PI * 2
  }

  private clockGauge(n: number): void {
    this.gaugeShown = n
    const k = this.clock
    if (!k || k.c.destroyed) return
    const every = retargetEvery(this.cs)
    this.paintClock(n, n - 1)
    const from = ((n - 1) / every) * Math.PI * 2
    const to = (n / every) * Math.PI * 2
    this.spawn(
      new Sequence([
        tween(220, (e) => {
          if (k.c.destroyed) return
          const pop = Math.sin(e * Math.PI)
          k.c.scale.set(1 + 0.22 * pop)
          k.hand.rotation = from + (to - from) * (1 - Math.pow(1 - e, 3)) + 0.12 * pop
        }),
        safeLambda(() => this.paintClock(n)),
      ]),
    )
  }

  private clockTimeout(): void {
    this.gaugeShown = 0
    const k = this.clock
    if (!k || k.c.destroyed) return
    this.paintClock(retargetEvery(this.cs), -1, true)
    const r0 = k.hand.rotation
    this.spawn(
      new Sequence([
        tween(420, (e) => {
          if (k.c.destroyed) return
          const pop = Math.sin(e * Math.PI)
          k.c.scale.set(1 + 0.4 * pop)
          k.c.rotation = Math.sin(e * Math.PI * 6) * 0.18 * (1 - e)
          k.hand.rotation = r0 + e * Math.PI * 2
        }),
        safeLambda(() => {
          if (k.c.destroyed) return
          k.c.rotation = 0
          this.paintClock(0)
        }),
      ]),
    )
  }

  private clockTick(tac: boolean): void {
    const k = this.clock
    if (k && !k.c.destroyed) {
      const every = retargetEvery(this.cs)
      const step = this.shownTiming()
      this.paintClock(step, tac ? -1 : Math.min(every - 1, step), false)
      this.spawn(
        tween(260, (e) => {
          if (k.c.destroyed) return
          const pop = Math.sin(e * Math.PI)
          k.c.scale.set(1 + 0.12 * pop)
          k.c.rotation = (tac ? -1 : 1) * 0.1 * pop
          if (e >= 1) this.paintClock(this.shownTiming())
        }),
      )
    }
    const sel = this.selected
    if (!sel) return
    const cv = this.cardViews.get(sel.uid)
    const face = cv && !cv.destroyed ? (cv.getChildByLabel("clockBadge")?.getChildByLabel("clock") ?? null) : null
    if (!face) return
    const base = face.scale.x > 1.2 ? 1.5 : 1
    const dir = tac ? -1 : 1
    this.spawn(
      tween(260, (k) => {
        if (face.destroyed) return
        const pop = Math.sin(k * Math.PI)
        face.scale.set(base * (1 + 0.45 * pop))
        face.rotation = dir * 0.35 * pop * (1 - k * 0.5)
      }),
    )
  }

  private intentsReady = true

  private applyLabels(): void {
    const on = G.settings.showStats !== false
    this.stats.visible = on
    this.cellStats.visible = on
    this.intents.visible = on && this.intentsReady
  }

  protected _onTick(): void {
    super._onTick()
    const hero = this.cs.hero
    if (!this.ending && hero.maxHp > 0) audio.setDanger(1 - Math.max(0, hero.hp) / hero.maxHp)
    this.tickStatusFx()
    this.tickHeroFacing()
  }

  /** Runs between the animations and the render, so what is attached to a ship never lags behind it. */
  private followShips(): void {
    const layer = this.units
    const tick = () => {
      if (layer.destroyed) return G.app.ticker.remove(tick)
      for (const v of this.views.values()) {
        if (v.c.destroyed || v.hud.destroyed) continue
        v.hud.position.set(v.c.x, v.c.y)
        v.hud.alpha = v.c.alpha
        v.hud.visible = v.c.visible
      }
      this.tickJets()
    }
    G.app.ticker.add(tick, undefined, AFTER_ANIMATION)
  }

  private tickJets(): void {
    const ships: JetShip[] = []
    for (const v of this.views.values()) {
      const j = v.jet
      if (!j || v.c.destroyed || v.body.destroyed) continue
      if (!v.c.visible || v.c.alpha < 0.5 || v.c.rotation !== 0) {
        j.prevRot = undefined
        j.power = 0
        continue
      }
      j.x = v.c.x + v.body.x
      j.y = v.c.y + v.body.y
      j.rot = v.body.rotation
      ships.push(j)
    }
    this.jets.tick(Math.min(0.05, G.app.ticker.deltaMS / 1000), ships)
  }

  private travelChip(id: string, path: Hex[]): Chip {
    const track = makeTrack(path.map((h) => this.px(h)))
    const ms = tripMs(track.legs, CRUISE_MS)
    let v: UnitView | undefined
    let t0 = 0
    let ticked = 0
    const place = (t: number) => {
      if (!v || v.c.destroyed || v.body.destroyed) return
      const { k, thrust } = cruise(t, track.legs)
      const p = track.at(k)
      v.c.position.set(p.x, p.y)
      v.body.rotation = p.ang + Math.PI / 2
      if (id === "hero") this.heroAngle = v.body.rotation
      if (v.jet) v.jet.thrust = thrust
      const cell = Math.floor(k * track.legs + 0.5)
      if (cell > ticked) {
        ticked = cell
        audio.play("move")
      }
    }
    return new Functional({
      activate: () => {
        v = this.views.get(id)
        t0 = performance.now()
        ticked = 0
        this.turning.add(id)
        place(0)
      },
      tick: () => place((performance.now() - t0) / ms),
      terminate: () => {
        place(1)
        if (v?.jet) v.jet.thrust = 0
        this.turning.delete(id)
      },
      shouldTerminate: () => !v || v.c.destroyed || performance.now() - t0 >= ms,
    })
  }

  private explosionFx(v: UnitView): void {
    const hv = this.views.get("hero")
    const far = hv && !hv.c.destroyed ? Math.hypot(hv.c.x - v.c.x, hv.c.y - v.c.y) : 0
    const size = Math.max(v.body.texture.width, v.body.texture.height)
    const big = size >= 20
    audio.explosion(Math.max(0.3, 1 - far / 420) * (big ? 1 : 0.85))
    this.explode(v.c.x, v.c.y - 2, big)
  }

  private planetFx(at: Hex, deco: number): void {
    const hv = this.views.get("hero")
    const p = this.px(at)
    const far = hv && !hv.c.destroyed ? Math.hypot(hv.c.x - p.x, hv.c.y - p.y) : 0
    audio.explosion(Math.max(0.45, 1 - far / 420))
    this.explode(p.x, p.y, true, tileTexture("rock", deco, true))
  }

  private explode(x: number, y: number, big: boolean, shell?: Texture): void {
    const layer = new Container()
    layer.position.set(x, y)
    this.fx.addChild(layer)
    const flash = new Graphics().circle(0, 0, big ? 22 : 14).fill({ color: PAPER })
    const ring = new Graphics().circle(0, 0, 10).stroke({ color: palette.accent, width: 3 })
    layer.addChild(ring, flash)
    const bits: { g: Container; vx: number; vy: number; spin: number; life: number }[] = []
    const n = big ? 26 : 16
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.5
      const sp = (big ? 170 : 120) * (0.4 + Math.random())
      const sz = 2 + Math.floor(Math.random() * (big ? 5 : 4))
      const r = Math.random()
      const g = new Graphics().rect(-sz / 2, -sz / 2, sz, sz).fill({ color: r < 0.4 ? palette.accent : r < 0.75 ? PAPER : SHADOW })
      layer.addChild(g)
      bits.push({ g, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, spin: (Math.random() - 0.5) * 12, life: 0.35 + Math.random() * 0.45 })
    }
    const cuts: Texture[] = []
    if (shell) {
      const CUT = 5
      const f = shell.frame
      const reach = 11
      for (let cx = f.width / 2 - 10; cx < f.width / 2 + 10; cx += CUT)
        for (let cy = f.height / 2 - 10; cy < f.height / 2 + 10; cy += CUT) {
          const ox = cx + CUT / 2 - f.width / 2
          const oy = cy + CUT / 2 - f.height / 2
          const d = Math.hypot(ox, oy)
          if (d > reach) continue
          const tex = new Texture({ source: shell.source, frame: new Rectangle(f.x + Math.floor(cx), f.y + Math.floor(cy), CUT, CUT) })
          cuts.push(tex)
          const s = new Sprite(tex)
          s.anchor.set(0.5)
          s.scale.set(2)
          s.position.set(ox * 2, oy * 2)
          layer.addChildAt(s, 0)
          const a = Math.atan2(oy, ox) + (Math.random() - 0.5) * 0.5
          const sp = 60 + Math.random() * 90
          bits.push({ g: s, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, spin: (Math.random() - 0.5) * 7, life: 0.7 + Math.random() * 0.4 })
        }
    }
    let t = 0
    const tick = (tk: { deltaMS: number }) => {
      if (layer.destroyed) return G.app.ticker.remove(tick)
      const dt = tk.deltaMS / 1000
      t += dt
      flash.alpha = Math.max(0, 1 - t / 0.12)
      flash.scale.set(1 + t * 4)
      ring.scale.set(1 + t * (big ? 14 : 10))
      ring.alpha = Math.max(0, 1 - t / 0.4)
      let alive = false
      for (const b of bits) {
        const k = t / b.life
        if (k >= 1) {
          b.g.visible = false
          continue
        }
        alive = true
        const drag = Math.exp(-dt * 3)
        b.vx *= drag
        b.vy *= drag
        b.g.x += b.vx * dt
        b.g.y += b.vy * dt
        b.g.rotation += b.spin * dt
        b.g.alpha = 1 - k * k
      }
      if (!alive && t > 0.4) {
        G.app.ticker.remove(tick)
        layer.destroy({ children: true })
        for (const c of cuts) c.destroy()
      }
    }
    G.app.ticker.add(tick)
  }

  private heroAngle = 0
  private turning = new Set<string>()

  private turnChip(id: string, to: () => { x: number; y: number } | null): Chip {
    let from = 0
    let delta = 0
    let dur = 0
    let t0 = 0
    let v: UnitView | undefined
    const end = () => {
      this.turning.delete(id)
      if (v && !v.body.destroyed && dur) v.body.rotation = from + delta
    }
    return new Functional({
      activate: () => {
        dur = 0
        t0 = performance.now()
        v = this.views.get(id)
        const p = to()
        if (!v || v.body.destroyed || !p) return
        const dx = p.x - v.c.x
        const dy = p.y - v.c.y
        if (Math.hypot(dx, dy) < 2) return
        const goal = Math.atan2(dy, dx) + Math.PI / 2
        from = v.body.rotation
        delta = Math.atan2(Math.sin(goal - from), Math.cos(goal - from))
        if (id === "hero") this.heroAngle = goal
        if (Math.abs(delta) < 0.05) return
        dur = 80 + (Math.abs(delta) / Math.PI) * 180
        this.turning.add(id)
      },
      tick: () => {
        if (!dur || !v || v.body.destroyed) return
        const k = Math.min(1, (performance.now() - t0) / dur)
        v.body.rotation = from + delta * easeOutQuad(k)
      },
      terminate: end,
      shouldTerminate: () => !dur || !v || v.body.destroyed || performance.now() - t0 >= dur,
    })
  }

  private dirPoint(id: string, dir: number): { x: number; y: number } | null {
    const v = this.views.get(id)
    if (!v) return null
    return { x: v.c.x + Math.cos(DIR_ANG[dir]) * 20, y: v.c.y + Math.sin(DIR_ANG[dir]) * 20 }
  }

  private shooterAt(h: Hex): string | null {
    for (const [id, v] of this.views) if (eq(v.pos, h) && !v.c.destroyed) return id
    return null
  }

  private tickHeroFacing(): void {
    const v = this.views.get("hero")
    if (!v || v.c.destroyed || v.body.destroyed) return
    let goal: number | null = null
    if (this.preview && (this.selected || this.selectedCons)) {
      const p = this.px(this.preview)
      const dx = p.x - v.c.x
      const dy = p.y - v.c.y
      if (Math.hypot(dx, dy) > 4) goal = Math.atan2(dy, dx) + Math.PI / 2
    }
    if (this.turning.has("hero")) return
    if (goal !== null) this.heroAngle = goal
    let d = this.heroAngle - v.body.rotation
    d = Math.atan2(Math.sin(d), Math.cos(d))
    const k = 1 - Math.exp(-G.app.ticker.deltaMS / 70)
    v.body.rotation += d * k
  }

  private tickStatusFx(): void {
    const cs = this.cs
    const now = performance.now()
    const sc = 2 * G.scale
    for (const [id, v] of this.views) {
      if (v.c.destroyed || v.skin.destroyed) continue
      // The engine state is already final while a turn animates: only read what the view has shown so far.
      const u = v.shown
      const alive = !!u && u.hp > 0
      const on = (n?: number) => (alive && (n ?? 0) > 0 ? 1 : 0)
      const target: StatusWeights = { defense: alive ? (u?.guns ?? 0) : 0, soak: alive && this.tileShown.get(key(v.pos)) === "coolant" ? 1 : 0, shock: id === "hero" && alive ? Math.min(3, cs.charge ?? 0) / 3 : 0, burn: on(u?.burn), chill: on(u?.chill), bleed: on(u?.bleed), corrode: on(u?.corrode), fracture: on(u?.fracture), stun: on(u?.stun), snare: on(u?.snare), lockon: on(u?.lockon), hijack: on(u?.hijack) }
      const w = (v.fxW ??= { defense: 0, soak: 0, shock: 0, burn: 0, chill: 0, bleed: 0, corrode: 0, fracture: 0, stun: 0, snare: 0, lockon: 0, hijack: 0 })
      let any = false
      for (const k of Object.keys(w) as (keyof StatusWeights)[]) {
        w[k] += (target[k] - w[k]) * 0.12
        if (Math.abs(w[k] - target[k]) < 0.01) w[k] = target[k]
        if (w[k] > 0) any = true
      }
      if (!any) {
        if (v.skin.filters) v.skin.filters = null
        continue
      }
      if (v.fx === undefined) v.fx = statusFilter(sc)
      if (!v.fx) continue
      if (!v.skin.filters) v.skin.filters = [v.fx]
      setStatus(v.fx, w, sc, now)
    }
  }

  private viewMods(): ReturnType<typeof computeMods> {
    const m = computeMods(this.run)
    const p = this.cs.empower ?? 0
    return { ...m, attackBonus: attackBonusNow(this.cs, this.run, m) + p, blockBonus: m.blockBonus + p }
  }

  private activeCard(): Card | null {
    return this.selected ?? this.selectedCons?.card ?? null
  }

  private canAfford(card: Card): boolean {
    if (this.selectedCons && card === this.selectedCons.card) return true
    return cardCost(this.cs, this.run, card) <= this.cs.energy
  }

  private dangerBadges: Container[] = []

  private riftFrame = 0

  private riftPair(c: { q: number; r: number; pair?: string }): number {
    const k = key(c)
    const roots = Object.values(this.cs.cells)
      .filter((x) => x.t === "rift" && x.pair && key(x) < x.pair)
      .map(key)
      .sort()
    const root = c.pair && c.pair < k ? c.pair : k
    return Math.max(0, roots.indexOf(root))
  }

  private tileTex(c: { q: number; r: number; t: Terrain; deco: number; pair?: string }): Texture {
    if (c.t === "rift" && c.pair && this.shipShownAt(c.pair)) return tileTexture("void", c.deco)
    return c.t === "rift" ? riftTexture(this.riftPair(c), this.riftFrame) : tileTexture(c.t, c.deco, false, this.plasmaFrame)
  }

  private shipShownAt(k: string): boolean {
    for (const v of this.views.values()) if (!v.c.destroyed && v.c.visible && v.c.alpha > 0.3 && key(v.pos) === k) return true
    return false
  }

  private animateRifts(): void {
    const tiles = this.tiles
    let last = -1
    const tick = () => {
      if (tiles.destroyed) return G.app.ticker.remove(tick)
      const f = Math.floor(performance.now() / 130) % RIFT_FRAMES
      if (f === last) return
      last = f
      this.riftFrame = f
      for (const c of Object.values(this.cs.cells)) {
        if (c.t !== "rift") continue
        const s = this.tileSprites.get(key(c))
        if (s && !s.destroyed) s.texture = this.tileTex(c)
      }
    }
    G.app.ticker.add(tick)
  }

  private plasmaFrame = 0
  private animatePlasma(): void {
    const tiles = this.tiles
    const tick = () => {
      if (tiles.destroyed) {
        G.app.ticker.remove(tick)
        return
      }
      const f = Math.floor(performance.now() / 130) % PLASMA_FRAMES
      if (f === this.plasmaFrame) return
      this.plasmaFrame = f
      for (const c of Object.values(this.cs.cells)) {
        if ((this.tileShown.get(key(c)) ?? c.t) !== "plasma") continue
        const s = this.tileSprites.get(key(c))
        if (s && !s.destroyed) s.texture = tileTexture("plasma", c.deco, false, f)
      }
    }
    G.app.ticker.add(tick)
  }

  private animateVeil(): void {
    const units = this.units
    let heroF: Filter | null = null
    let echoF: Filter | null = null
    let echo: Sprite | null = null
    let body: Sprite | null = null
    const tick = () => {
      if (units.destroyed) {
        G.app.ticker.remove(tick)
        heroF?.destroy()
        echoF?.destroy()
        return
      }
      const v = this.views.get("hero")
      const on = !!this.cs.cloak && !!v && !v.c.destroyed && this.cs.phase === "player"
      if (body && (body.destroyed || body !== v?.body || !on)) {
        if (!body.destroyed) body.filters = null
        body = null
      }
      if (!on) {
        if (echo) echo.visible = false
        return
      }
      const now = performance.now()
      const sc = 2 * G.scale
      heroF ??= veilFilter(palette.accent, false, sc)
      echoF ??= veilFilter(0xf4f7ff, true, sc)
      if (heroF && !body) {
        body = v!.body
        body.filters = [heroF]
      }
      if (heroF) setVeilTime(heroF, now, palette.accent)
      const at = this.cs.lastSeen
      if (!echo || echo.destroyed) {
        echo = new Sprite(v!.body.texture)
        echo.anchor.set(0.5)
        echo.scale.set(2)
        if (echoF) echo.filters = [echoF]
        else echo.alpha = 0.4
        units.addChildAt(echo, 0)
      }
      echo.visible = !!at && (at.q !== this.cs.hero.pos.q || at.r !== this.cs.hero.pos.r)
      if (at) {
        const p = this.px(at)
        echo.texture = v!.body.texture
        echo.position.set(p.x, p.y + v!.body.y)
      }
      if (echoF) setVeilTime(echoF, now + 700)
    }
    G.app.ticker.add(tick)
  }

  private drawRiftLinks(): void {
    const cs = this.cs
    const g = new Graphics()
    for (const c of Object.values(cs.cells)) {
      if (c.t !== "rift" || !c.pair || key(c) > c.pair) continue
      const o = cs.cells[c.pair]
      if (!o || o.t !== "rift") continue
      const a = this.px(c)
      const b = this.px(o)
      const len = Math.hypot(b.x - a.x, b.y - a.y)
      const ux = (b.x - a.x) / len
      const uy = (b.y - a.y) / len
      const pad = 16
      for (let d = pad; d < len - pad; d += 10) {
        const e = Math.min(d + 4, len - pad)
        g.moveTo(a.x + ux * d, a.y + uy * d).lineTo(a.x + ux * e, a.y + uy * e)
      }
      g.stroke({ width: 2, color: TERRAIN_COL, alpha: 0.7 })
    }
    this.overlays.addChild(g)
  }

  private drawOverlays(): void {
    for (const ch of this.overlays.removeChildren()) ch.destroy()
    for (const b of this.dangerBadges) b.destroy({ children: true })
    this.dangerBadges = []
    const cs = this.cs
    const put = (h: Hex, kind: Parameters<typeof overlayTexture>[0], alpha = 1) => {
      const s = new Sprite(overlayTexture(kind))
      s.anchor.set(0.5)
      s.scale.set(2)
      const p = this.px(h)
      s.position.set(p.x, p.y)
      s.alpha = alpha
      this.overlays.addChild(s)
      return s
    }
    this.drawRiftLinks()
    if (this.focusId && !cs.enemies.some((u) => u.id === this.focusId)) this.focusId = null
    if (this.focusCell && cs.cells[this.focusCell]?.t !== "pulsar") this.focusCell = null
    const focus = this.focusId ?? this.focusCell ?? undefined
    const danger = dangerMap(cs, focus)
    const arrows: { from: Hex; to: Hex }[] = []
    for (const u of cs.enemies) {
      if (u.stun > 0 || isJammed(cs, u) || (focus && u.id !== focus)) continue
      for (const it of u.intents) {
        const a = intentArea(cs, u, it)
        if (it.k === "charge") {
          const to = a.path[a.path.length - 1] ?? a.cells[0]
          if (to) arrows.push({ from: u.pos, to })
          continue
        }
        if (it.k === "blink") {
          const p = this.px(it.cell)
          const s = sprite(glyphTexture("blink"), 3, 0.5, 0.5)
          s.position.set(p.x, p.y)
          this.overlays.addChild(s)
          if (eq(it.cell, cs.hero.pos)) put(it.cell, "danger", 0.5)
          continue
        }
        for (const h of a.path) if (!a.cells.some((c) => eq(c, h))) put(h, "path")
      }
    }
    const hp = Math.max(1, cs.hero.hp)
    for (const [k, d] of danger) {
      const [q, r] = k.split(",").map(Number)
      const a = Math.max(0.2, Math.min(1, d.dmg / hp)) * (cs.cells[k]?.t === "void" ? 0.4 : 1)
      put({ q, r }, d.tracking ? "track" : "danger", d.dmg > 0 ? a : 0.2)
    }
    for (const ar of arrows) this.drawChargeArrow(ar.from, ar.to)
    for (const b of this.dangerBadges) this.intents.addChild(b)
    const card = inWormhole(cs) ? null : this.activeCard()
    const turns = card && cs.phase === "player" && this.canAfford(card) && willTimeout(cs, card) ? 1 : 0
    const hazards = Object.values(cs.cells).flatMap((cl) => (cl.t === "pulsar" && (!this.focusCell || this.focusCell === key(cl)) ? pulsarRays(cs, cl, turns) : []))
    if (cs.phase === "player" && timing(cs) === retargetEvery(cs) - 1 && !this.focusCell) hazards.push(...mineCells(cs))
    for (const h of new Map(hazards.map((x) => [key(x), x])).values()) put(h, "danger", 0.9)
    if (this.focusCell && !card && cs.phase === "player") this.sweepPulsar(cs.cells[this.focusCell], put)
    for (const u of cs.enemies) for (const it of u.intents) if (it.k === "devour") for (const h of it.cells) put(h, "fall")
    if (card) {
      const affordable = this.canAfford(card)
      const waveNow = affordable ? waveCells(cs, card, card.target.kind === "nova" ? null : this.preview) : null
      const inWave = new Set((waveNow ?? []).map((w) => key(w.h)))
      for (const h of rangeCells(cs, card)) if (!inWave.has(key(h))) put(h, "range")
      if (affordable) {
        for (const h of this.forbidden(card)) {
          const p = this.px(h)
          const s = sprite(glyphTexture("lock", "paper"), 2, 0.5, 0.5)
          s.position.set(p.x, p.y)
          s.alpha = 0.55
          this.overlays.addChild(s)
        }
        const valid = validTargets(cs, card)
        for (const h of valid) if (!inWave.has(key(h))) put(h, "target")
        if (this.preview) {
          const cells = affectedCells(cs, card, this.preview)
          const wave = waveNow
          if (wave) for (const w of wave) put(w.h, "affect", Math.max(0.2, w.n / Math.max(...wave.map((x) => x.n))))
          else for (const h of cells) put(h, "affect")
          if (surgeReady(cs, card)) for (const v of surgeVictims(cs, cells.map((h) => unitAt(cs, h)).filter((u): u is Unit => !!u), arcReach(card))) put(v.pos, "affect")
          put(this.preview, "select")
          this.drawPushPreview(card, this.preview)
          this.drawPhotonPreview(card, this.preview)
          this.drawCondenserFacing(card, this.preview)
        } else if (card.target.kind === "nova" || card.target.kind === "self") {
          const wave = waveNow
          if (wave) for (const w of wave) put(w.h, "affect", Math.max(0.2, w.n / Math.max(...wave.map((x) => x.n))))
          else for (const h of affectedCells(cs, card, null)) put(h, "affect")
          put(cs.hero.pos, "select")
        }
      }
    } else if (cs.phase === "player") {
      for (const h of freeMoveTargets(cs)) put(h, "move")
    }
    if (this.dying()) this.blinkLethal(put(cs.hero.pos, "lethal"))
  }

  /** Free cells in range that the card may not block, as it would cut the board in two. */
  private forbidden(card: Card): Hex[] {
    const cs = this.cs
    const range = card.target.range ?? 1
    return Object.values(cs.cells).filter((c) => c.t === "floor" && dist(c, cs.hero.pos) <= range && dist(c, cs.hero.pos) > 0 && !unitAt(cs, c) && cardSplits(cs, card, c))
  }

  private dying(): boolean {
    try {
      return endTurnKills(this.run)
    } catch {
      return false
    }
  }

  private blinkLethal(s: Sprite): void {
    s.tint = LETHAL_RED
    const tick = () => {
      if (s.destroyed) return void G.app.ticker.remove(tick)
      s.alpha = performance.now() % 500 < 300 ? 1 : 0.15
    }
    G.app.ticker.add(tick)
  }

  private focusId: string | null = null
  private focusCell: string | null = null

  private setFocus(id: string | null, cell: string | null): void {
    if (id === this.focusId && cell === this.focusCell) return
    this.focusId = id
    this.focusCell = cell
    this.drawOverlays()
    this.drawIntents()
  }

  private sweepPulsar(cl: Cell, put: (h: Hex, kind: "danger" | "select", alpha?: number) => Sprite): void {
    put(cl, "select")
    const steps = [1, 2, 3, 4, 5].map((n) => pulsarRays(this.cs, cl, n).map((h) => put(h, "danger", 0)))
    const t0 = performance.now()
    const tick = () => {
      if (steps.flat().some((s) => s.destroyed)) return void G.app.ticker.remove(tick)
      const at = ((performance.now() - t0) % (steps.length * SWEEP_STEP + SWEEP_REST)) - SWEEP_REST
      steps.forEach((cells, i) => {
        const age = at - i * SWEEP_STEP
        const a = age < 0 ? 0 : Math.max(0, 1 - age / (SWEEP_STEP * 1.6))
        for (const s of cells) s.alpha = a * 0.8
      })
    }
    G.app.ticker.add(tick)
  }

  private drawChargeArrow(from: Hex, to: Hex): void {
    const a = this.px(from)
    const b = this.px(to)
    const ang = Math.atan2(b.y - a.y, b.x - a.x)
    const col = 0xffffff
    const sx = a.x + Math.cos(ang) * 14
    const sy = a.y + Math.sin(ang) * 14
    const ex = b.x + Math.cos(ang) * 6
    const ey = b.y + Math.sin(ang) * 6
    const g = new Graphics()
    g.moveTo(sx, sy).lineTo(ex, ey).stroke({ color: INK, width: 4, alpha: 0.5 })
    g.moveTo(sx, sy).lineTo(ex, ey).stroke({ color: col, width: 1.5, alpha: 0.7 })
    const tip = [ex + Math.cos(ang) * 4, ey + Math.sin(ang) * 4, ex - Math.cos(ang - 0.55) * 7, ey - Math.sin(ang - 0.55) * 7, ex - Math.cos(ang + 0.55) * 7, ey - Math.sin(ang + 0.55) * 7]
    g.poly(tip).fill({ color: col, alpha: 0.7 })
    g.eventMode = "none"
    this.overlays.addChild(g)
  }

  private drawCondenserFacing(card: Card, at: Hex): void {
    if (!card.effects.some((e) => e.k === "summon" && e.auto === "condenser")) return
    const d = condenserFacing(this.cs, at)
    const { line } = condenserBand(this.cs, at, d)
    const g = new Graphics()
    g.eventMode = "none"
    if (line.length) {
      const wide = this.beamGeo([{ from: at, to: line[line.length - 1], p: 1, color: "white", wide: true }])[0]
      this.wideStroke(g, wide.a, wide.b, wide.wide, 0.55, true)
    }
    const o = this.px(at)
    const ang = DIR_ANG[d]
    const tx = o.x + Math.cos(ang) * 26
    const ty = o.y - 4 + Math.sin(ang) * 26
    g.moveTo(o.x, o.y - 4).lineTo(tx, ty).stroke({ width: 5, color: INK, alpha: 0.85 })
    g.moveTo(o.x, o.y - 4).lineTo(tx, ty).stroke({ width: 2, color: PAPER })
    g.poly([tx + Math.cos(ang) * 9, ty + Math.sin(ang) * 9, tx + Math.cos(ang + 2.4) * 8, ty + Math.sin(ang + 2.4) * 8, tx + Math.cos(ang - 2.4) * 8, ty + Math.sin(ang - 2.4) * 8]).fill({ color: PAPER }).stroke({ width: 1.5, color: INK })
    this.overlays.addChild(g)
  }

  private drawPhotonPreview(card: Card, at: Hex): void {
    const plan = photonPlan(this.cs, this.run, card, at)
    if (!plan) return
    const pv = new Container()
    pv.eventMode = "none"
    const g = new Graphics()
    const rays: { from: Hex; to: Hex; p: number; color?: keyof typeof BEAM_COLORS; wide?: boolean }[] = plan.segs.flatMap((seg, i) => (seg.length > 1 || plan.segOut[i] ? [{ from: seg[0], to: plan.segOut[i] ?? seg[seg.length - 1], p: plan.segPower[i] ?? plan.base, color: plan.segColor[i] }] : []))
    for (const r of plan.releases) rays.push({ from: r.from, to: r.line[r.line.length - 1], p: r.p, color: "white", wide: true })
    const geo = this.beamGeo(rays)
    const lines = new Graphics()
    lines.eventMode = "none"
    const ref = geo.find((s) => s.parent < 0)?.p || plan.base || 1
    for (const s of geo) {
      if (s.wide) {
        this.wideStroke(lines, s.a, s.b, s.wide, 1, true)
        continue
      }
      const k = beamLook(s.p, ref)
      const tint = beamTint(s.color)
      lines.moveTo(s.a.x, s.a.y - 4).lineTo(s.b.x, s.b.y - 4).stroke({ width: 7 * k.w, color: tint.glow, alpha: 0.28 * k.a })
      lines.moveTo(s.a.x, s.a.y - 4).lineTo(s.b.x, s.b.y - 4).stroke({ width: 2 * k.w, color: tint.core, alpha: 0.95 * k.a })
    }
    this.overlays.addChild(lines)
    for (const h of plan.bouncesAt) {
      const p = this.px(h)
      g.circle(p.x, p.y - 4, 5).fill({ color: INK, alpha: 0.85 }).stroke({ width: 2, color: PAPER })
    }
    for (const h of plan.splitsAt) {
      const p = this.px(h)
      if (cellAt(this.cs, h)?.t === "prism" || this.cs.allies?.some((a) => a.hp > 0 && a.auto === "prism" && eq(a.pos, h))) {
        g.circle(p.x, p.y - 4, 8).fill({ color: INK, alpha: 0.85 })
        plan.segs.forEach((sg, i) => {
          const col = plan.segColor[i]
          if (sg.length < 2 || !eq(sg[0], h) || col === "white") return
          const q = this.px(sg[1])
          const len = Math.hypot(q.x - p.x, q.y - p.y) || 1
          g.moveTo(p.x, p.y - 4).lineTo(p.x + ((q.x - p.x) / len) * 15, p.y - 4 + ((q.y - p.y) / len) * 15).stroke({ width: 3, color: BEAM_COLORS[col] })
        })
        continue
      }
      g.poly([p.x, p.y - 12, p.x + 8, p.y - 4, p.x, p.y + 4, p.x - 8, p.y - 4]).fill({ color: INK, alpha: 0.85 }).stroke({ width: 2, color: palette.accent })
    }
    for (const hit of plan.hits) {
      const p = this.px(hit.h)
      g.circle(p.x, p.y - 4, 15).stroke({ width: 2, color: palette.accent })
    }
    for (const h of plan.diffractAt) {
      const p = this.px(h)
      g.poly([p.x, p.y - 14, p.x + 8, p.y - 6, p.x, p.y + 2, p.x - 8, p.y - 6]).fill({ color: INK, alpha: 0.85 }).stroke({ width: 2, color: palette.accent })
    }
    for (const r of plan.releases) {
      const p = this.px(r.from)
      g.circle(p.x, p.y - 4, 13).stroke({ width: 2.5, color: PAPER })
      g.moveTo(p.x - 7, p.y - 11).lineTo(p.x + 7, p.y + 3).stroke({ width: 6, color: INK })
      g.moveTo(p.x + 7, p.y - 11).lineTo(p.x - 7, p.y + 3).stroke({ width: 6, color: INK })
      g.moveTo(p.x - 7, p.y - 11).lineTo(p.x + 7, p.y + 3).stroke({ width: 3, color: palette.accent })
      g.moveTo(p.x + 7, p.y - 11).lineTo(p.x - 7, p.y + 3).stroke({ width: 3, color: palette.accent })
      for (const h of r.rocks) {
        const q = this.px(h)
        g.moveTo(q.x - 8, q.y - 12).lineTo(q.x + 8, q.y + 4).stroke({ width: 3, color: PAPER })
        g.moveTo(q.x + 8, q.y - 12).lineTo(q.x - 8, q.y + 4).stroke({ width: 3, color: PAPER })
      }
      for (const hit of [...r.hits, ...r.boom]) {
        const q = this.px(hit.h)
        g.circle(q.x, q.y - 4, 15).stroke({ width: 2, color: PAPER })
      }
    }
    pv.addChild(g)
    const labels = plan.hits.map((hit) => ({ h: hit.h, n: hit.n, color: hit.color }))
    for (const r of plan.releases) {
      for (const hit of [...r.hits, ...r.boom]) {
        const at = labels.find((l) => eq(l.h, hit.h))
        if (at) at.n += hit.n
        else labels.push({ h: hit.h, n: hit.n, color: "white" })
      }
    }
    for (const hit of labels) {
      const p = this.px(hit.h)
      const label = txt(`-${hit.n}`, { size: 18, color: PAPER, ax: 0.5, ay: 0.5 })
      const w = label.width + 12
      const bg = new Graphics()
      bg.roundRect(p.x - w / 2, p.y - 54, w, 26, 6).fill({ color: INK, alpha: 0.92 }).stroke({ width: 1.5, color: palette.accent })
      label.position.set(p.x, p.y - 41)
      pv.addChild(bg)
      pv.addChild(label)
      if (hit.color !== "white") {
        const dot = new Graphics()
        dot.circle(p.x + w / 2 + 8, p.y - 41, 7).fill({ color: BEAM_COLORS[hit.color] }).stroke({ width: 1.5, color: INK })
        pv.addChild(dot)
      }
    }
    for (const r of plan.releases) {
      const p = this.px(r.from)
      const label = txt(`${r.p}`, { size: 16, color: INK, ax: 0.5, ay: 0.5 })
      const w = label.width + 14
      const bg = new Graphics()
      bg.roundRect(p.x - w / 2, p.y - 46, w, 22, 6).fill({ color: PAPER, alpha: 0.95 }).stroke({ width: 1.5, color: palette.accent })
      label.position.set(p.x, p.y - 35)
      pv.addChild(bg)
      pv.addChild(label)
    }
    this.intents.addChild(pv)
    this.dangerBadges.push(pv)
  }

  private pushCache: { k: string; moves: { from: Hex; to: Hex; fell: boolean }[] } | null = null

  private drawPushPreview(card: Card, at: Hex): void {
    if (!card.effects.some((e) => e.k === "push" || e.k === "pull" || e.k === "swap")) return
    const k = `${card.uid}:${key(at)}:${this.cs.turn}:${this.cs.energy}:${this.cs.enemies.map((u) => `${u.id}@${key(u.pos)}`).join("|")}`
    if (this.pushCache?.k !== k) {
      let moves: { from: Hex; to: Hex; fell: boolean }[] = []
      try {
        const run2 = JSON.parse(JSON.stringify(this.run)) as RunState
        const cs2 = run2.combat!
        const c2 = cs2.hand.find((x) => x.uid === card.uid)
        if (c2) {
          playCard(cs2, run2, c2, at)
          moves = this.cs.enemies.flatMap((u) => {
            const v = cs2.enemies.find((x) => x.id === u.id)
            if (!v) return []
            if (eq(v.pos, u.pos)) return []
            return [{ from: u.pos, to: v.pos, fell: v.hp <= 0 }]
          })
        }
      } catch {
        moves = []
      }
      this.pushCache = { k, moves }
    }
    for (const m of this.pushCache.moves) {
      const a = this.px(m.from)
      const b = this.px(m.to)
      const g = new Graphics()
      const ang = Math.atan2(b.y - a.y, b.x - a.x)
      const col = m.fell ? palette.accent : PAPER
      g.moveTo(a.x, a.y).lineTo(b.x - Math.cos(ang) * 6, b.y - Math.sin(ang) * 6).stroke({ color: INK, width: 5, alpha: 0.8 })
      g.moveTo(a.x, a.y).lineTo(b.x - Math.cos(ang) * 6, b.y - Math.sin(ang) * 6).stroke({ color: col, width: 2 })
      g.poly([b.x, b.y, b.x - Math.cos(ang - 0.5) * 10, b.y - Math.sin(ang - 0.5) * 10, b.x - Math.cos(ang + 0.5) * 10, b.y - Math.sin(ang + 0.5) * 10]).fill({ color: col })
      g.circle(b.x, b.y, 9).stroke({ color: col, width: 2, alpha: 0.8 })
      g.eventMode = "none"
      this.overlays.addChild(g)
    }
  }

  private drawIntents(): void {
    for (const ch of this.intents.removeChildren()) if (!this.dangerBadges.includes(ch)) ch.destroy({ children: true })
    const cs = this.cs
    for (const b of this.dangerBadges) this.intents.addChild(b)
    for (const a of cs.allies ?? []) {
      const v = this.views.get(a.id)
      if (!v) continue
      const c = new Container()
      const g = new Graphics()
      const ic = sprite(glyphTexture(AUTO[a.auto ?? "turret"].glyph, "mech"), 1, 0, 0.5)
      ic.position.set(2, 0)
      const p = (a.power ?? 0) + computeMods(this.run).automatonPower
      const tt = txt(a.auto === "decoy" ? "!" : a.auto === "condenser" || a.auto === "prism" ? "" : String(p), { size: 12, ay: 0.5, color: PAPER })
      tt.position.set(ic.width + 4, -1)
      const wdt = ic.width + tt.width + 7
      if (wdt > BAND_W) c.scale.set(BAND_W / wdt)
      g.rect(0, -6, wdt, 12).fill({ color: MECH_DIM, alpha: 0.9 })
      c.addChild(g, ic, tt)
      c.position.set(v.c.x - (wdt * c.scale.x) / 2, v.c.y - 25)
      this.intents.addChild(c)
    }
    cs.enemies.forEach((u, idx) => {
      const v = this.views.get(u.id)
      if (!v) return
      const c = new Container()
      const veiled = isJammed(cs, u)
      const its = u.intents
      let x = 0
      const g = new Graphics()
      c.addChild(g)
      const bigHit = Math.max(8, Math.round(this.cs.hero.maxHp * 0.2))
      let big = false
      const addIcon = (name: string, n?: number, color: "paper" | "accent" = "paper") => {
        const s = sprite(glyphTexture(name, color), 1, 0, 0.5)
        s.position.set(x + 2, 0)
        c.addChild(s)
        x += s.width + 3
        if (n !== undefined) {
          const tt = txt(String(n), { size: 13, ay: 0.5, color: color === "accent" ? palette.accent : PAPER })
          tt.position.set(x, -1)
          c.addChild(tt)
          x += tt.width + 3
        }
      }
      const mirrorSp = speciesOf(this.cs, u)
      if (mirrorSp?.mech === "mirror") {
        const on = mirrorReflecting(this.cs)
        if (!v.body.destroyed) v.body.texture = speciesTexture(mirrorSp, on)
        if (on) addIcon("charm")
      }
      if (u.stun > 0) addIcon("stun")
      else if (veiled) addIcon("veiled")
      else
        for (const it of its) {
          const ICON: Record<string, string> = { strike: "strike", shoot: "shoot", lob: "lob", charge: "charge", curse: "curse", summon: "summon", guard: "guard", explode: "boom", hook: "hook", shove: "pushg", drain: "fang", blink: "blink", firebomb: "fire", heal: "heart", idle: "idle", zone: "boom", cataclysm: "skull", devour: "skull", rewind: "reset", wind: "lob", call: "summon" }
          const name = ICON[it.k] ?? "idle"
          addIcon(name)
          if ("dmg" in it) {
            const hot = it.dmg >= bigHit
            if (hot) big = true
            addIcon("dmg", it.dmg, hot ? "accent" : "paper")
          }
          else if (it.k === "guard") addIcon("block", it.n, "paper")
          else if (it.k === "heal") addIcon("heart", it.n, "paper")
          if (it.k === "firebomb") addIcon("burn", it.burn, "paper")
          if (it.k === "cataclysm") addIcon("reset", it.n, "paper")
          if (it.k === "rewind") addIcon("idle", it.n, "paper")
          if (it.k === "wind" || it.k === "call") addIcon("reset", it.n, it.k === "call" && it.n <= 2 ? "accent" : "paper")
          if (it.k === "curse" && it.status && it.n) addIcon(it.status, it.n, "paper")
        }
      const ord = txt(String(idx + 1), { size: 11, ay: 0.5, color: 0x8a877f })
      ord.position.set(x + 1, -1)
      c.addChild(ord)
      x += ord.width + 3
      g.rect(0, -6, x, 12).fill({ color: INK, alpha: 0.85 })
      g.rect(0, -6, x, 12).stroke({ color: big ? palette.accent : SHADOW, width: big ? 2 : 1 })
      if (x > BAND_W) c.scale.set(BAND_W / x)
      c.position.set(v.c.x - (x * c.scale.x) / 2, v.c.y - 25)
      if (this.focusCell || (this.focusId && this.focusId !== u.id)) c.alpha = 0.3
      this.intents.addChild(c)
    })
  }

  private topBar?: Container

  private drawTopBar(hp: number, block: number): void {
    const bar = topBarWithMenu(this, hp, this.cs.hero.maxHp, block)
    if (this.topBar && this.topBar.parent === this.hud) {
      const i = this.hud.getChildIndex(this.topBar)
      this.hud.removeChild(this.topBar)
      this.topBar.destroy({ children: true })
      this.hud.addChildAt(bar, i)
    } else this.hud.addChild(bar)
    this.topBar = bar
  }

  private drawHud(): void {
    for (const ch of this.hud.removeChildren()) ch.destroy({ children: true })
    this.passiveSprites.clear()
    const cs = this.cs
    this.topBar = undefined
    const hv = this.views.get("hero")
    this.drawTopBar(hv && !hv.c.destroyed ? Math.max(0, hv.hpVal) : cs.hero.hp, hv && !hv.c.destroyed ? hv.blockVal : cs.hero.block)
    this.drawGauges()
    const nc = this.run.consumables.length
    const consCols = this.hudExtra > 0 || nc <= 3 ? Math.min(3, nc) : nc
    const consStep = consCols > 3 ? 22 : 26
    const strip = passiveStrip(this.run, W - 24 - Math.max(3, consCols) * consStep, undefined, 1 + this.hudExtra)
    strip.position.set(8, 34)
    this.hud.addChild(strip)
    const fed = new Set((this.activeCard() ? passivesFedBy(cs, this.run, this.activeCard()!) : []).map((r) => r.uid))
    this.run.passives.forEach((r, i) => {
      const s = strip.children[i] as Sprite
      if (!s || s.label === "more") return
      this.passiveSprites.set(r.uid, s)
      const cx = strip.x + s.x + s.width / 2
      if (fed.has(r.uid)) {
        const g = new Graphics()
        g.rect(strip.x + s.x - 2, strip.y + s.y - 2, s.width + 4, s.height + 4).stroke({ color: palette.accent, width: 2 })
        this.hud.addChildAt(g, this.hud.getChildIndex(strip))
      }
      const pr = passiveProgress(cs, r)
      if (pr) {
        const ready = pr[0] === pr[1] - 1
        const tt = txt(`${pr[0]}/${pr[1]}`, { size: 12, ax: 0.5, ay: 0, color: ready ? palette.accent : 0xa9a59b })
        tt.position.set(cx, strip.y + s.y + s.height - 3)
        this.hud.addChild(tt)
      }
    })
    const x0 = W - 8 - consCols * consStep
    this.run.consumables.forEach((k, i) => {
      const x = x0 + (i % consCols) * consStep
      const y = 34 + Math.floor(i / consCols) * 26
      const sel = this.selectedCons?.uid === k.uid
      const s = sprite(potionTex(k), 2, 0, 0)
      s.position.set(x, y)
      if (cs.phase === "player" && !validTargets(cs, k.card).length) s.alpha = 0.4
      if (sel) {
        const g = new Graphics()
        g.rect(x - 2, y - 2, s.width + 4, s.height + 4).stroke({ color: palette.accent, width: 2 })
        this.hud.addChild(g)
      }
      press(s, { tap: () => this.selectConsumable(k), long: () => inspectConsumable(k) })
      this.hud.addChild(s)
    })
  }

  private gaugeChip(icon: Texture, pips: { n: number; of: number } | null, label: string, hot: boolean, onTap: () => void): Container {
    const c = new Container()
    const ic = sprite(icon, 2, 0, 0.5)
    ic.position.set(4, 11)
    c.addChild(ic)
    let x = 4 + ic.width + 3
    if (pips && pips.of <= 6) {
      for (let i = 0; i < pips.of; i++) {
        const g = new Graphics()
        g.rect(0, 0, 5, 10).fill({ color: i < pips.n ? (hot ? palette.accent : PAPER) : SHADOW })
        g.position.set(x, 6)
        c.addChild(g)
        x += 7
      }
      x += 1
    } else if (pips) {
      const bw = 34
      const g = new Graphics()
      g.rect(0, 0, bw, 6).fill({ color: SHADOW })
      g.rect(0, 0, Math.round((bw * Math.min(pips.n, pips.of)) / Math.max(1, pips.of)), 6).fill({ color: hot ? palette.accent : PAPER })
      g.position.set(x, 8)
      c.addChild(g)
      x += bw + 3
    }
    if (label) {
      const tt = txt(label, { size: 15, ay: 0.5, color: hot ? palette.accent : PAPER })
      tt.position.set(x, 10)
      c.addChild(tt)
      x += tt.width + 3
    }
    const bg = box(x + 2, 22, { border: hot ? palette.accent : SHADOW, fill: INK })
    c.addChildAt(bg, 0)
    press(c, { tap: onTap, long: onTap })
    return c
  }

  private drawGauges(): void {
    const cs = this.cs
    const lang = getLang()
    const fr = lang === "fr"
    const chips: Container[] = []
    const threat = cs.phase === "player" ? (dangerMap(cs).get(key(cs.hero.pos))?.dmg ?? 0) : 0
    if (threat > 0) {
      const net = Math.max(0, threat - cs.hero.block)
      chips.push(
        this.gaugeChip(glyphTexture("dmg", "accent"), null, net < threat ? `-${net} (${threat})` : `-${threat}`, net >= Math.max(6, cs.hero.maxHp * 0.2), () =>
          inspect(fr ? "Menace" : "Threat", [
            fr ? `Si tu restes sur cette case, les ennemis t'infligeront ${threat} dégâts au prochain tour ennemi${cs.hero.block ? `, ${net} après ton Armure (${cs.hero.block})` : ""}.` : `If you stay on this cell, enemies will deal ${threat} damage on their next turn${cs.hero.block ? `, ${net} after your Block (${cs.hero.block})` : ""}.`,
            fr ? "Les intentions encadrées en couleur sont les gros coups." : "Intents framed in colour are the big hits.",
          ]),
        ),
      )
    }
    const prog = ultiProgress(cs)
    const ultiTip = () =>
      inspect("ULTI", [
        fr ? "Un seul ulti par combat : le premier objectif rempli ajoute sa carte cosmique (coût 3) à ta main." : "One ulti per combat: the first goal you complete adds its cosmic card (cost 3) to your hand.",
        ...prog.map((p) => `${aspectName(p.a, lang)} — ${ULTI[p.a].name[lang]} : ${ULTI[p.a].need[lang].replace("{g}", String(p.goal))} (${p.n}/${p.goal})`),
      ])
    if (cs.ultiGiven) chips.push(this.gaugeChip(aspectIconTexture(cs.ultiGiven), null, `ULTI ✓`, false, ultiTip))
    else for (const p of prog) chips.push(this.gaugeChip(aspectIconTexture(p.a), { n: p.n, of: p.goal }, `${p.n}/${p.goal}`, p.n >= p.goal - 1, ultiTip))
    if (hasPerk(cs, "ionics") || cs.charge)
      chips.push(
        this.gaugeChip(glyphTexture("cell"), { n: Math.min(3, cs.charge ?? 0), of: 3 }, "", (cs.charge ?? 0) >= 3, () =>
          inspect(fr ? "Charges" : "Charges", [fr ? `Charges ${cs.charge ?? 0}/3 : chaque carte Ionique en ajoute 1. À 3, ta prochaine attaque qui touche déclenche une Surcharge : Chaîne d'éclairs de ${BALANCE.surge} dégâts qui saute d'ennemi en ennemi collé.` : `Charges ${cs.charge ?? 0}/3: every Ionics card adds 1. At 3, your next attack that hits triggers an Overcharge: a ${BALANCE.surge}-damage chain lightning hopping between touching enemies.`]),
        ),
      )
    if (cs.focus)
      chips.push(
        this.gaugeChip(glyphTexture("crystal"), null, `${fr ? "Focalisation" : "Focus"} +${cs.focus.dmg}`, true, () =>
          inspect(fr ? "Focalisation" : "Focus", [fr ? `Focalisation : ton prochain Rayon photonique gagne +${cs.focus!.dmg} de puissance, et son premier rebond double sa puissance.` : `Focus: your next Photonic beam gains +${cs.focus!.dmg} power, and its first bounce doubles its power.`]),
        ),
      )
    if (cs.empower) chips.push(this.gaugeChip(glyphTexture("power"), null, `+${cs.empower}`, true, () => inspect(fr ? "Puissance" : "Power", [fr ? `Puissance ${cs.empower} : +${cs.empower} sur ta prochaine carte de dégâts ou d'Armure.` : `Power ${cs.empower}: +${cs.empower} on your next damage or Block card.`])))
    if (cs.absorb) chips.push(this.gaugeChip(glyphTexture("fang"), null, `+${cs.absorb}`, true, () => inspect(fr ? "Absorption" : "Absorb", [fr ? `Absorption ${cs.absorb} : +${cs.absorb} dégâts sur toutes tes attaques ce combat.` : `Absorb ${cs.absorb}: +${cs.absorb} damage on all your attacks this combat.`])))
    if (cs.cloak) chips.push(this.gaugeChip(glyphTexture("veiled"), null, fr ? "Camouflé" : "Cloaked", true, () => inspect(fr ? "Camouflé" : "Cloaked", [fr ? "Les ennemis visent ta dernière position connue." : "Enemies aim at your last known position."])))
    if (cs.observed) chips.push(this.gaugeChip(glyphTexture("gold"), null, fr ? "Observé" : "Observed", true, () => inspect(fr ? "Observation" : "Observe", [fr ? "Prochaine mesure quantique sur Haut." : "Next quantum measurement lands Up."])))
    if (cs.protect) chips.push(this.gaugeChip(glyphTexture("shield"), null, `${fr ? "Protection" : "Protection"} ${cs.protect}`, false, () => inspect("Protection", [fr ? `Les ${cs.protect} prochaines instances de dégâts que tu subis sont annulées.` : `The next ${cs.protect} instances of damage you take are cancelled.`])))
    if (cs.spikes) chips.push(this.gaugeChip(glyphTexture("fang"), null, `${fr ? "Charge réactive" : "Reactive Charge"} ${cs.spikes}`, false, () => inspect(fr ? "Charge réactive" : "Reactive Charge", [fr ? `Le prochain ennemi qui te frappe au corps à corps subit ${cs.spikes}, puis la charge est consommée.` : `The next enemy that hits you in melee takes ${cs.spikes}, then the charge is used up.`])))
    if (cs.keepEnergy) chips.push(this.gaugeChip(glyphTexture("energy"), null, "Conservation", true, () => inspect("Conservation", [fr ? `Ton Énergie non dépensée passera au tour suivant (${BALANCE.conserveMax} maximum).` : `Your unspent Energy will carry over to the next turn (${BALANCE.conserveMax} at most).`])))
    if (cs.storedEnergy || cs.bonusDraw || cs.storedMoves)
      chips.push(
        this.gaugeChip(glyphTexture("calendar"), null, fr ? "Prochain tour" : "Next turn", false, () =>
          inspect(fr ? "Prochain tour" : "Next turn", [
            [cs.storedEnergy ? (fr ? `+${cs.storedEnergy} Énergie` : `+${cs.storedEnergy} Energy`) : "", cs.bonusDraw ? (fr ? `pioche +${cs.bonusDraw}` : `draw +${cs.bonusDraw}`) : "", cs.storedMoves ? (fr ? `+${cs.storedMoves} déplacement(s)` : `+${cs.storedMoves} move(s)`) : ""].filter(Boolean).join(", "),
          ]),
        ),
      )
    const chainN = cs.chainSet?.length ?? 0
    chips.push(
      this.gaugeChip(glyphTexture("link"), null, `×${chainN}`, chainN >= 2, () =>
        inspect(fr ? "Chaîne de réactions" : "Reaction chain", [fr ? `Chaîne ×${chainN} : chaque type de réaction différent déclenché ce tour compte. 3 : +1 Puissance · 5 : pioche 1 · 7 : +1 Énergie.` : `Chain ×${chainN}: every different kind of reaction triggered this turn counts. 3: +1 Power · 5: draw 1 · 7: +1 Energy.`]),
      ),
    )
    const boss = cs.enemies.some((e) => cs.species[e.species!]?.tier === "boss")
    const rage = rageBonus(cs.turn, cs.depth, boss)
    let wait = 0
    while (wait < 4 && rageBonus(cs.turn + wait, cs.depth, boss) <= 0) wait++
    if (cs.enemies.length && (rage > 0 || wait <= 3))
      chips.push(
        this.gaugeChip(glyphTexture("skull"), null, rage > 0 ? `+${rage}` : fr ? `dans ${wait}` : `in ${wait}`, rage > 0, () =>
          inspect(fr ? "Rage du vide" : "Void rage", [
            rage > 0 ? (fr ? `Toutes les attaques ennemies infligent +${rage}. La rage augmente de 1 à chaque tour.` : `All enemy attacks deal +${rage}. Rage grows by 1 every turn.`) : fr ? `Dans ${wait} tour(s), toutes les attaques ennemies gagnent +1, puis +1 de plus à chaque tour. Ne traîne pas.` : `In ${wait} turn(s), all enemy attacks gain +1, then +1 more every turn. Don't dawdle.`,
          ]),
        ),
      )
    const row = new Container()
    let x = 0
    for (const ch of chips) {
      ch.position.set(x, 0)
      row.addChild(ch)
      x += ch.width + 4
    }
    const room = W - 16
    if (x - 4 > room) row.scale.set(room / (x - 4))
    row.position.set(8, GAUGE_Y + this.hudExtra * 26)
    this.hud.addChild(row)
  }

  private drawLogFeed(): void {
    const cs = this.cs
    const log = (cs.log ?? []).filter((e) => !e.text.fr.startsWith("—"))
    const lang = getLang()
    const panel = box(W - 16, this.infoH, { border: SHADOW })
    panel.position.set(8, this.infoY)
    this.info.addChild(panel)
    const head = txt(t("combatLog"), { size: 13, color: SHADOW + 0x404040, ax: 1 })
    head.position.set(W - 14, this.infoY + 2)
    this.info.addChild(head)
    const rows = Math.max(1, Math.floor((this.infoH - 18) / 15))
    const last = log.slice(-rows)
    let y = this.infoY + this.infoH - 4
    for (let i = last.length - 1; i >= 0; i--) {
      const e = last[i]
      const fresh = i >= last.length - 2
      const tt = txt(e.text[lang], { size: 14, color: e.tone === "info" ? 0x8a877f : e.tone === "good" ? palette.accent : PAPER, ay: 1, wrap: 9999 })
      if (tt.width > W - 40) {
        const full = tt.text
        let lo = 0
        let hi = full.length
        while (lo < hi) {
          const mid = Math.ceil((lo + hi) / 2)
          tt.text = full.slice(0, mid) + "…"
          if (tt.width <= W - 40) lo = mid
          else hi = mid - 1
        }
        tt.text = full.slice(0, lo).trimEnd() + "…"
      }
      tt.position.set(16, y)
      tt.alpha = fresh ? 1 : 0.7
      this.info.addChild(tt)
      y -= 15
      if (y < this.infoY + 4) break
    }
    press(panel, { tap: () => showCombatLog(cs.log ?? []), long: () => showCombatLog(cs.log ?? []) })
  }

  private drawInfo(card: Card): void {
    const cs = this.cs
    const lang = getLang()
    const mods = this.viewMods()
    const affordable = this.canAfford(card)
    const valid = affordable ? validTargets(cs, card) : []
    const hint = !affordable ? t("noEnergy") : !valid.length ? t("noTarget") : card.target.kind === "self" || card.target.kind === "nova" ? t("tapConfirm") : this.preview ? t("tapConfirmTarget") : t("tapTarget")
    const panel = box(W - 16, this.infoH, { border: palette.accent })
    panel.position.set(8, this.infoY)
    this.info.addChild(panel)
    const name = aspectChip(card.aspect, `${cardArchetype(card, lang)} · ` + cardAspects(card).map((a) => aspectName(a, lang)).join(" + ") + (card.upgraded ? " +" : ""), 16)
    name.position.set(14, this.infoY + 4)
    this.info.addChild(name)
    const tl = targetIcons(card.target, 16, 2, 0xa9a59b)
    tl.position.set(W - 16 - tl.width, this.infoY + 20)
    this.info.addChild(tl)
    const desc = txt(cardTextShort(card, mods), { size: 17, wrap: W - 34, lineHeight: 15 })
    desc.position.set(16, this.infoY + 24)
    this.info.addChild(desc)
    const tgtNow = card.target.kind === "self" || card.target.kind === "nova" ? null : this.preview
    const reacts = tgtNow || card.target.kind === "self" || card.target.kind === "nova" ? predictReactions(this.cs, card, tgtNow) : []
    const thunder = cardHasAspect(card, "ionics")
    const ch = this.cs.charge ?? 0
    const chargeLine = !thunder && !surgeReady(this.cs, card)
      ? ""
      : surgeReady(this.cs, card)
        ? lang === "fr" ? `Surcharge : Chaîne d'éclairs, ${BALANCE.surge} à chacun` : `Overcharge: Chain lightning, ${BALANCE.surge} each`
        : lang === "fr" ? `Charges ${ch} → ${Math.min(3, ch + 1)}/3 (Surcharge à 3)` : `Charges ${ch} → ${Math.min(3, ch + 1)}/3 (Overcharge at 3)`
    const live = liveNote(cs, card)?.[lang]
    const hintText = reacts.length ? "→ " + reacts.map((r) => REACTION[r].name[lang]).join(", ") + " !" : chargeLine && affordable && valid.length ? chargeLine : live && affordable && valid.length ? live : hint
    const h = txt(hintText, { size: 15, color: reacts.length || (chargeLine && hintText === chargeLine) ? palette.accent : affordable && valid.length ? PAPER : 0x9a6a6a, ay: 1 })
    h.position.set(16, this.infoY + this.infoH - 3)
    if (24 + desc.height + 16 <= this.infoH) this.info.addChild(h)
    else h.destroy()
    press(panel, { tap: () => inspectCard(card, mods), long: () => inspectCard(card, mods) })
  }

  private lockTarget(card: Card): Hex | null {
    if (!this.canAfford(card) || !validTargets(this.cs, card).length) return null
    if (card.target.kind === "self" || card.target.kind === "nova") return this.cs.hero.pos
    return this.preview
  }

  private drawLockTip(card: Card, at: Hex): void {
    const lang = getLang()
    const mods = this.viewMods()
    const self = card.target.kind === "self" || card.target.kind === "nova"
    const reacts = predictReactions(this.cs, card, self ? null : at)
    const ch = this.cs.charge ?? 0
    const surge = surgeReady(this.cs, card)
    const extra = reacts.length
      ? "→ " + reacts.map((r) => REACTION[r].name[lang]).join(", ") + " !"
      : surge
        ? lang === "fr" ? `Surcharge : ${BALANCE.surge} à chacun` : `Overcharge: ${BALANCE.surge} each`
        : cardHasAspect(card, "ionics")
          ? `Charges ${ch} → ${Math.min(3, ch + 1)}/3`
          : liveNote(this.cs, card)?.[lang] ?? ""
    const tw = 136
    const pad = 6
    const tip = new Container()
    const parts: Text[] = [txt(cardTextShort(card, mods), { size: 15, wrap: tw, lineHeight: 14 })]
    if (extra) parts.push(txt(extra, { size: 14, wrap: tw, color: palette.accent, lineHeight: 13 }))
    parts.push(txt(self ? t("tapConfirm") : t("tapConfirmTarget"), { size: 13, wrap: tw, color: 0xa9a59b, lineHeight: 12 }))
    let y = pad
    let bw = 0
    for (const p of parts) {
      p.position.set(pad, y)
      y += p.height + 2
      bw = Math.max(bw, p.width)
    }
    bw += pad * 2
    const bh = y + pad - 2
    const bg = box(bw, bh, { border: palette.accent })
    bg.alpha = 0.94
    tip.addChild(bg, ...parts)
    const c = this.px(at)
    const cx = this.board.x + c.x
    const cy = this.board.y + c.y
    const boardBottom = this.infoY - 4
    const below = this.barY - 2 - boardBottom >= bh
    const off = CW / 2 + 4
    const right = cx + off
    const left = cx - off - bw
    const x = below ? (cx > W / 2 ? 8 : W - 8 - bw) : right + bw <= W - 4 ? right : left >= 4 ? left : Math.max(4, Math.min(W - 4 - bw, cx - bw / 2))
    const yy = below ? this.barY - bh - 2 : Math.max(4, Math.min(this.barY - bh - 2, cy - bh / 2))
    tip.position.set(Math.round(x), Math.round(yy))
    press(tip, { tap: () => inspectCard(card, mods), long: () => inspectCard(card, mods) })
    this.info.addChild(tip)
  }

  private drawBar(): void {
    for (const ch of this.bar.removeChildren()) ch.destroy({ children: true })
    for (const ch of this.info.removeChildren()) ch.destroy({ children: true })
    const cs = this.cs
    this.bar.position.set(0, this.barY)
    const card = this.activeCard()
    const lockAt = card ? this.lockTarget(card) : null
    if ((!card || lockAt) && this.infoH >= 34) this.drawLogFeed()
    if (card && lockAt) this.drawLockTip(card, lockAt)
    if (card && !lockAt && this.infoH >= 56) this.drawInfo(card)
    else if (card && !lockAt) {
      const mods = this.viewMods()
      const panel = box(W - 108, 44, { border: palette.accent })
      panel.position.set(8, 0)
      this.bar.addChild(panel)
      const affordable = this.canAfford(card)
      const valid = affordable ? validTargets(cs, card) : []
      const hint = !affordable ? t("noEnergy") : !valid.length ? t("noTarget") : card.target.kind === "self" || card.target.kind === "nova" ? t("tapConfirm") : this.preview ? t("tapConfirmTarget") : t("tapTarget")
      const name = txt(cardTextShort(card, mods), { size: 16, wrap: W - 126, lineHeight: 15 })
      name.position.set(16, 4)
      this.bar.addChild(name)
      const h = txt(hint, { size: 14, color: affordable && valid.length ? palette.accent : 0x9a6a6a })
      h.position.set(16, 27)
      this.bar.addChild(h)
      if (name.height > 22) h.visible = false
      press(panel, { tap: () => inspectCard(card, mods), long: () => inspectCard(card, mods) })
      const back = button(t("back"), 88, 44, () => this.deselect(), { size: 18 })
      back.position.set(W - 96, 0)
      this.bar.addChild(back)
      return
    }
    const en = new Container()
    en.addChild(box(50, 40, { border: palette.accent, fill: palette.accentDim }))
    const eg = glyph("energy", "paper", 2)
    eg.position.set(7, 20)
    en.addChild(eg)
    const et = txt(`${cs.energy}/${3 + computeMods(this.run).maxEnergy}`, { size: 19, ax: 0, ay: 0.5 })
    et.position.set(21, 19)
    en.addChild(et)
    en.position.set(8, 2)
    press(en, { tap: () => inspect(t("energy"), [getLang() === "fr" ? "Chaque carte coûte de l'énergie. Elle revient à chaque tour. Tu as aussi 1 déplacement d'une case par tour : touche une case adjacente en pointillés." : "Each card costs energy. It refills every turn. You also get 1 one-cell move per turn: tap a dotted adjacent cell."]) })
    this.bar.addChild(en)
    const mv = new Container()
    mv.addChild(box(34, 40, { border: cs.freeMoves > 0 ? PAPER : SHADOW }))
    const bg = glyph("boot", cs.freeMoves > 0 ? "paper" : "ink", 2)
    bg.position.set(4, 20)
    mv.addChild(bg)
    const mt = txt(String(cs.freeMoves), { size: 19, ay: 0.5, color: cs.freeMoves > 0 ? PAPER : 0x6a6a6a })
    mt.position.set(20, 19)
    mv.addChild(mt)
    mv.position.set(62, 2)
    press(mv, {
      tap: () =>
        inspect(t("moves"), [
          getLang() === "fr"
            ? `Déplacements restants : ${cs.freeMoves}. Touche une case adjacente en pointillés pour bouger.`
            : `Moves left: ${cs.freeMoves}. Tap a dotted adjacent cell to move.`,
        ]),
    })
    this.bar.addChild(mv)
    this.bar.addChild(this.buildClock())
    const piles = new Container()
    piles.addChild(box(46, 40, { border: SHADOW }))
    const dg = glyph("deck", "paper", 2)
    dg.position.set(4, 20)
    piles.addChild(dg)
    const pt = txt(`${cs.draw.length}·${cs.discard.length}`, { size: 16, ay: 0.5 })
    pt.position.set(17, 19)
    piles.addChild(pt)
    piles.position.set(146, 2)
    press(piles, {
      tap: () => {
        const sorted = (list: Card[]) => [...list].sort((x, y) => cardArchetype(x, getLang()).localeCompare(cardArchetype(y, getLang())) || x.cost - y.cost)
        showDeck([
          { label: `${t("draw")} (${cs.draw.length})`, cards: sorted(cs.draw) },
          { label: `${t("discard")} (${cs.discard.length})`, cards: cs.discard },
        ], `${t("draw")} ${cs.draw.length} · ${t("discard")} ${cs.discard.length}`)
      },
    })
    this.bar.addChild(piles)
    const eye = new Container()
    const on = G.settings.showStats !== false
    eye.addChild(box(26, 40, { border: on ? PAPER : SHADOW, fill: INK }))
    const eg2 = sprite(glyphTexture("eye", on ? "paper" : "ink"), 3)
    eg2.position.set(13, 20)
    eye.addChild(eg2)
    if (!on) {
      const slash = new Graphics()
      slash.moveTo(4, 32).lineTo(22, 8).stroke({ color: SHADOW + 0x333333, width: 2 })
      eye.addChild(slash)
    }
    eye.position.set(196, 2)
    press(eye, {
      tap: () => {
        G.settings.showStats = !on
        persist()
        audio.play("ui")
        this.applyLabels()
        this.drawBar()
      },
      long: () => inspect(t("toggleStats"), [t("toggleStatsHint")]),
    })
    this.bar.addChild(eye)
    const reset = new Container()
    const canReset = cs.resetAvailable && cs.turn >= 1
    reset.addChild(box(26, 40, { border: canReset ? PAPER : SHADOW }))
    const rg = sprite(glyphTexture("reset", canReset ? "paper" : "ink"), 3)
    rg.position.set(13, 20)
    reset.addChild(rg)
    reset.position.set(225, 2)
    press(reset, {
      tap: () => this.doReset(),
      long: () => inspect(t("reset"), [canReset ? (getLang() === "fr" ? "Restaure le début de ce tour. Une seule fois par combat." : "Restores the start of this turn. Once per combat.") : t("resetUsed")]),
    })
    this.bar.addChild(reset)
    const log = new Container()
    log.addChild(box(26, 40, { border: PAPER }))
    const lg = sprite(glyphTexture("book", "paper"), 3)
    lg.position.set(13, 20)
    log.addChild(lg)
    log.position.set(254, 2)
    press(log, {
      tap: () => (audio.play("ui"), showCombatLog(cs.log ?? [])),
      long: () => inspect(t("combatLog"), [getLang() === "fr" ? "Ouvre le journal complet du combat." : "Opens the full combat log."]),
    })
    this.bar.addChild(log)
    const sort = new Container()
    sort.addChild(box(26, 40, { border: cs.hand.length > 1 ? PAPER : SHADOW }))
    const sg = sprite(glyphTexture("sort", cs.hand.length > 1 ? "paper" : "ink"), 3)
    sg.position.set(13, 20)
    sort.addChild(sg)
    sort.position.set(283, 2)
    press(sort, {
      tap: () => this.sortHand(),
      long: () => inspect(getLang() === "fr" ? "Trier la main" : "Sort hand", [getLang() === "fr" ? "Range ta main par coût, puis par type de carte." : "Sorts your hand by cost, then by card type."]),
    })
    this.bar.addChild(sort)
    const end = card
      ? button(t("back"), W - 320, 40, () => this.deselect(), { size: 15 })
      : button(t("endTurn"), W - 320, 40, () => this.doEndTurn(), { accent: true, size: 15 })
    end.position.set(312, 2)
    this.bar.addChild(end)
  }

  private sortHand(): void {
    const cs = this.cs
    if (cs.hand.length < 2 || cs.phase !== "player") return
    const order: Record<string, number> = { attack: 0, skill: 1, move: 2 }
    const before = cs.hand.map((c) => c.uid).join()
    cs.hand.sort((a, b) => cardCost(cs, this.run, a) - cardCost(cs, this.run, b) || (order[a.kind] ?? 3) - (order[b.kind] ?? 3) || cardArchetype(a, getLang()).localeCompare(cardArchetype(b, getLang())))
    if (cs.hand.map((c) => c.uid).join() === before) cs.hand.reverse()
    audio.play("draw")
    persist()
    this.relayoutHand()
  }

  private handSlots(n: number): { x0: number; spacing: number } {
    const spacing = n <= 5 ? CARD_W + 6 : (W - 16 - CARD_W) / (n - 1)
    return { x0: (W - (spacing * (n - 1) + CARD_W)) / 2, spacing }
  }

  private slide(cv: Container, from: { x: number; y: number; s: number; r: number; a: number }): void {
    const to = { x: cv.x, y: cv.y }
    if (Math.abs(from.x - to.x) < 0.5 && Math.abs(from.y - to.y) < 0.5 && from.s === 1 && from.r === 0 && from.a === 1) return
    cv.position.set(from.x, from.y)
    cv.scale.set(from.s)
    cv.rotation = from.r
    cv.alpha = from.a
    this.spawn(
      tween(210, (k) => {
        if (cv.destroyed) return
        cv.position.set(from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k)
        cv.scale.set(from.s + (1 - from.s) * k)
        cv.rotation = from.r * (1 - k)
        cv.alpha = from.a + (1 - from.a) * k
      }),
    )
  }

  private relayoutHand(): void {
    const cs = this.cs
    const { x0, spacing } = this.handSlots(cs.hand.length)
    cs.hand.forEach((card, i) => {
      const cv = this.cardViews.get(card.uid)
      if (!cv || cv.destroyed) return
      const sel = this.selected?.uid === card.uid
      const from = { x: cv.x, y: cv.y, s: cv.scale.x, r: cv.rotation, a: cv.alpha }
      cv.position.set(x0 + i * spacing, this.handY - (sel ? 14 : 0))
      this.hand.setChildIndex(cv, Math.min(i, this.hand.children.length - 1))
      const s = this.shownCards.get(card.uid)
      if (s) s.x = x0 + i * spacing
      this.slide(cv, from)
    })
    const sv = this.selected && this.cardViews.get(this.selected.uid)
    if (sv && !sv.destroyed) this.hand.setChildIndex(sv, this.hand.children.length - 1)
  }

  private settleHandForEnemyTurn(kept: Set<string>): void {
    for (const [uid, cv] of [...this.cardViews]) {
      if (kept.has(uid)) continue
      const s = this.shownCards.get(uid)
      if (s && !cv.destroyed) this.animCloak(s.card, cv.x, cv.y, true)
      if (!cv.destroyed) cv.destroy({ children: true })
      this.cardViews.delete(uid)
      this.shownCards.delete(uid)
    }
    const views = [...this.cardViews.entries()].filter(([, v]) => !v.destroyed).sort((a, b) => a[1].x - b[1].x)
    const { x0, spacing } = this.handSlots(views.length)
    views.forEach(([uid, cv], i) => {
      const from = { x: cv.x, y: cv.y, s: cv.scale.x, r: cv.rotation, a: cv.alpha }
      cv.position.set(x0 + i * spacing, this.handY)
      const s = this.shownCards.get(uid)
      if (s) s.x = cv.x
      this.slide(cv, from)
      cv.eventMode = "none"
    })
  }

  private drawHand(): void {
    const before = new Map<string, { x: number; y: number; s: number; r: number; a: number }>()
    for (const [uid, v] of this.cardViews) if (!v.destroyed) before.set(uid, { x: v.x, y: v.y, s: v.scale.x, r: v.rotation, a: v.alpha })
    this.cardViews.clear()
    for (const ch of this.hand.removeChildren()) ch.destroy({ children: true })
    const cs = this.cs
    const n = cs.hand.length
    for (const [uid, s] of this.shownCards) if (s.card.temporal && !cs.hand.some((c) => c.uid === uid)) this.animCloak(s.card, s.x, s.y, true)
    if (!n) {
      this.shownCards.clear()
      return
    }
    const { x0, spacing } = this.handSlots(n)
    const mods = this.viewMods()
    const prev = this.shownCards
    this.shownCards = new Map()
    let fresh = 0
    cs.hand.forEach((card, i) => {
      const cost = cardCost(cs, this.run, card)
      const sel = this.selected?.uid === card.uid
      const broke = cost > cs.energy
      const blind = !validTargets(cs, card).length
      const od = cs.phase === "player" && hasPerk(cs, "frequency") && willTimeout(cs, card)
      const shown = od ? { ...card, effects: card.effects.map(overdriven) } : card
      const cv = cardView(shown, { cost, mods, playable: cs.hero.hp > 0 && cs.phase !== "lost" && !broke && !blind, tall: this.tall })
      if (od) {
        const tag = txt("×2", { size: 15, ax: 0.5, ay: 0.5, color: palette.accent })
        tag.position.set(CARD_W - 36, 10)
        cv.addChild(tag)
      }
      if (cs.phase === "player" && cs.hero.hp > 0 && (broke || blind)) {
        const fr = getLang() === "fr"
        const why = txt(broke ? (fr ? `Énergie -${cost - cs.energy}` : `Energy -${cost - cs.energy}`) : fr ? "Aucune cible" : "No target", { size: 12, ax: 0.5, ay: 0.5, color: palette.accent })
        const bg = new Graphics()
        bg.rect(-why.width / 2 - 3, -7, why.width + 6, 14).fill({ color: INK, alpha: 0.9 })
        const tag = new Container()
        tag.addChild(bg, why)
        tag.position.set(CARD_W / 2, this.cardH - 14)
        if (tag.width > CARD_W - 2) tag.scale.set((CARD_W - 2) / tag.width)
        cv.addChild(tag)
      }
      cv.position.set(x0 + i * spacing, this.handY - (sel ? 14 : 0))
      this.shownCards.set(card.uid, { card, x: x0 + i * spacing, y: this.handY })
      this.cardViews.set(card.uid, cv)
      const feeds = passivesFedBy(cs, this.run, card)
      if (feeds.length) {
        const mk = sprite(glyphTexture("spark", "accent"), 2, 0.5, 0.5)
        mk.position.set(CARD_W - 8, gaugeSteps(card) > 0 ? 24 : card.upgraded ? 22 : 8)
        cv.addChild(mk)
        if (feeds.length > 1) {
          const nt = txt(String(feeds.length), { size: 12, ax: 1, ay: 0.5, color: palette.accent })
          nt.position.set(CARD_W - 14, mk.y)
          cv.addChild(nt)
        }
      }
      const was = before.get(card.uid)
      if (was) this.slide(cv, was)
      else if (!prev.has(card.uid)) {
        if (card.temporal) this.animCreate(cv, fresh)
        else this.animDraw(cv, fresh)
        fresh++
      }
      if (sel) {
        const g = new Graphics()
        g.rect(-3, -3, CARD_W + 6, this.cardH + 6).stroke({ color: palette.accent, width: 2 })
        cv.addChildAt(g, 0)
      }
      press(cv, {
        tap: () => this.onCardTap(card),
        long: () => inspectCard(card, mods, this.feedLines(card)),
        dragStart: (e) => this.dragStart(card, e),
        dragMove: (e) => this.dragMove(e),
        dragEnd: (e) => this.dragEnd(card, e),
      })
      this.hand.addChild(cv)
    })
    if (this.selected) {
      const selIdx = cs.hand.findIndex((c) => c.uid === this.selected!.uid)
      if (selIdx >= 0) {
        const selView = this.hand.children[selIdx]
        this.hand.setChildIndex(selView, this.hand.children.length - 1)
      }
    }
  }

  private feedLines(card: Card): { text: string; color?: number; size?: number }[] {
    const lang = getLang()
    const feeds = passivesFedBy(this.cs, this.run, card)
    if (!feeds.length) return []
    const out: { text: string; color?: number; size?: number }[] = [{ text: lang === "fr" ? "Déclenche tes passifs :" : "Triggers your passives:", color: palette.accent, size: 16 }]
    for (const r of feeds) {
      const pr = passiveProgress(this.cs, r)
      out.push({ text: `${r.name[lang]}${pr ? ` (${pr[0]}/${pr[1]})` : ""} — ${passiveText(r, lang)}`, size: 15 })
    }
    return out
  }

  private passiveCombo = 0
  private comboText: Container | null = null

  private hudFloat(x: number, y: number, text: string, color = PAPER, size = 14): void {
    const tt = txt(text, { size, ax: 0.5, ay: 0.5, color })
    const bg = new Graphics()
    bg.rect(-tt.width / 2 - 3, -tt.height / 2, tt.width + 6, tt.height).fill({ color: INK, alpha: 0.85 })
    bg.rect(-tt.width / 2 - 3, -tt.height / 2, tt.width + 6, tt.height).stroke({ color, width: 1 })
    const c = new Container()
    c.addChild(bg, tt)
    c.position.set(Math.max(tt.width / 2 + 4, Math.min(W - tt.width / 2 - 4, x)), y)
    this.cardFx.addChild(c)
    const y0 = c.y
    this.spawn(
      new Sequence([
        tween(900, (k) => {
          if (c.destroyed) return
          c.y = y0 + k * 14
          c.alpha = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1
        }),
        safeLambda(() => !c.destroyed && c.destroy({ children: true })),
      ]),
    )
  }

  private passiveFx(uid: string, n: number): void {
    const s = this.passiveSprites.get(uid)
    const r = this.run.passives.find((x) => x.uid === uid)
    if (r && !s) {
      const more = this.hud.getChildByLabel("more", true)
      if (more && !more.destroyed) {
        audio.play(r.effect.k === "gold" ? "coin" : "passive")
        this.spawn(tween(360, (k) => !more.destroyed && more.scale.set(1 + Math.sin(Math.PI * k) * 0.35)))
        this.floatText(this.root.toLocal(more.toGlobal({ x: 11, y: 30 })), r.name[getLang()], palette.accent, 14)
      }
      return
    }
    if (!s || s.destroyed || !r) return
    const sx = s.x
    const sy = s.y
    const base = s.scale.x
    const parent = s.parent
    const p = this.root.toLocal(s.toGlobal({ x: s.texture.width / 2, y: s.texture.height / 2 }))
    audio.play(r.effect.k === "gold" ? "coin" : "passive")
    if (r.effect.k === "gold") this.measureSkip = true
    const ring = new Graphics()
    this.cardFx.addChild(ring)
    this.spawn(
      new Sequence([
        tween(380, (k) => {
          if (!s.destroyed && s.parent === parent) {
            const sc = base * (1 + Math.sin(k * Math.PI) * 0.6)
            s.scale.set(sc)
            s.position.set(sx - (s.texture.width * (sc - base)) / 2, sy - (s.texture.height * (sc - base)) / 2)
          }
          if (ring.destroyed) return
          ring.clear()
          const rr = 10 + k * 22
          ring.rect(p.x - rr, p.y - rr, rr * 2, rr * 2).stroke({ color: palette.accent, width: 2, alpha: 1 - k })
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + k
            ring.rect(p.x + Math.cos(a) * rr * 1.2 - 1, p.y + Math.sin(a) * rr * 1.2 - 1, 3, 3).fill({ color: PAPER, alpha: 1 - k })
          }
        }),
        safeLambda(() => {
          if (!s.destroyed) {
            s.scale.set(base)
            s.position.set(sx, sy)
          }
          if (!ring.destroyed) ring.destroy()
        }),
      ]),
    )
    const label = passiveEffectShort(r, n, getLang())
    if (label) this.hudFloat(p.x, p.y + 24, label, palette.accent, 14)
    const selfFx = ["block", "heal", "draw", "energy", "empower", "absorb", "storeEnergy", "nextDraw"]
    const hv = this.views.get(this.cs.hero.id)
    if (selfFx.includes(r.effect.k) && hv) {
      const to = { x: this.board.x + hv.c.x, y: this.board.y + hv.c.y - 10 }
      const dot = new Graphics()
      dot.rect(-3, -3, 6, 6).fill({ color: palette.accent })
      const trail = new Graphics()
      this.cardFx.addChild(trail, dot)
      this.spawn(
        new Sequence([
          tween(420, (k) => {
            if (dot.destroyed) return
            const x = p.x + (to.x - p.x) * k
            const y = p.y + (to.y - p.y) * k - Math.sin(k * Math.PI) * 30
            dot.position.set(x, y)
            trail.rect(x - 1, y - 1, 2, 2).fill({ color: palette.accent, alpha: 0.6 })
            trail.alpha = 1 - k * 0.5
          }, easeInQuad),
          safeLambda(() => {
            if (!dot.destroyed) dot.destroy()
            if (!trail.destroyed) trail.destroy()
          }),
        ]),
      )
    }
    this.passiveCombo += 1
    if (this.passiveCombo >= 2) {
      if (this.comboText && !this.comboText.destroyed) this.comboText.destroy({ children: true })
      const c = new Container()
      const tt = txt(`${getLang() === "fr" ? "SYNERGIE" : "SYNERGY"} ×${this.passiveCombo}`, { size: 16, ax: 0.5, ay: 0.5, color: INK, title: true })
      const bg = new Graphics()
      bg.rect(-tt.width / 2 - 6, -tt.height / 2 - 2, tt.width + 12, tt.height + 4).fill({ color: palette.accent })
      c.addChild(bg, tt)
      c.position.set(W / 2, this.barY - 18)
      this.cardFx.addChildAt(c, 0)
      this.comboText = c
      if (this.passiveCombo >= 3) triggerGlitch(0.25, 140)
      this.spawn(
        new Sequence([
          tween(160, (k) => !c.destroyed && c.scale.set(1.5 - 0.5 * k)),
          new Wait(700),
          tween(300, (k) => !c.destroyed && (c.alpha = 1 - k)),
          safeLambda(() => !c.destroyed && c.destroy({ children: true })),
        ]),
      )
    }
  }

  private pileCenter(): { x: number; y: number } {
    return { x: 169 - CARD_W / 2, y: this.barY + 22 - this.cardH / 2 }
  }

  private animDraw(cv: Container, order: number): void {
    const to = { x: cv.x, y: cv.y }
    const from = this.pileCenter()
    cv.alpha = 0
    cv.scale.set(0.3)
    cv.position.set(from.x + CARD_W * 0.35, from.y + this.cardH * 0.35)
    const alive = () => !cv.destroyed
    this.spawn(
      new Sequence([
        new Wait(order * 75),
        safeLambda(() => alive() && audio.play("draw")),
        tween(260, (k) => {
          if (!alive()) return
          cv.alpha = Math.min(1, k * 2.5)
          const s = 0.3 + 0.7 * k
          cv.scale.set(s)
          cv.position.set(from.x + (to.x - from.x) * k + CARD_W * 0.35 * (1 - k), from.y + (to.y - from.y) * k - Math.sin(k * Math.PI) * 26 + this.cardH * 0.35 * (1 - k))
          cv.rotation = -0.35 * (1 - k)
        }),
        safeLambda(() => {
          if (!alive()) return
          cv.position.set(to.x, to.y)
          cv.scale.set(1)
          cv.rotation = 0
          cv.alpha = 1
        }),
      ]),
    )
  }

  private animCreate(cv: Container, order: number): void {
    const to = { x: cv.x, y: cv.y }
    const flash = new Graphics()
    flash.rect(-4, -4, CARD_W + 8, this.cardH + 8).fill({ color: palette.accent })
    flash.alpha = 0
    cv.addChild(flash)
    cv.alpha = 0
    const alive = () => !cv.destroyed
    this.spawn(
      new Sequence([
        new Wait(120 + order * 75),
        safeLambda(() => alive() && audio.play("create")),
        tween(340, (k) => {
          if (!alive()) return
          cv.alpha = Math.min(1, k * 2)
          const s = 1.35 - 0.35 * k
          cv.scale.set(s)
          cv.position.set(to.x - (CARD_W * (s - 1)) / 2, to.y - (this.cardH * (s - 1)) / 2 + Math.sin(k * 18) * (1 - k) * 3)
          flash.alpha = k < 0.3 ? k / 0.3 * 0.8 : 0.8 * (1 - (k - 0.3) / 0.7)
        }),
        safeLambda(() => {
          if (!alive()) return
          cv.position.set(to.x, to.y)
          cv.scale.set(1)
          cv.alpha = 1
          if (!flash.destroyed) flash.destroy()
        }),
      ]),
    )
  }

  private animDiscard(card: Card, x: number, y: number): void {
    const cv = cardView(card, { tall: this.tall })
    cv.position.set(x, y)
    this.cardFx.addChild(cv)
    const to = this.pileCenter()
    this.spawn(
      new Sequence([
        tween(220, (k) => {
          if (cv.destroyed) return
          const s = 1 - 0.7 * k
          cv.scale.set(s)
          cv.alpha = 1 - k * 0.6
          cv.position.set(x + (to.x + CARD_W * 0.35 - x) * k, y + (to.y + this.cardH * 0.35 - y) * k - Math.sin(k * Math.PI) * 30)
          cv.rotation = 0.4 * k
        }, easeInQuad),
        safeLambda(() => !cv.destroyed && cv.destroy({ children: true })),
      ]),
    )
  }

  private animCloak(card: Card, x: number, y: number, exhaust: boolean): void {
    const cv = cardView(card, { tall: this.tall })
    cv.position.set(x, y)
    this.cardFx.addChild(cv)
    const bits = new Graphics()
    this.cardFx.addChild(bits)
    const h = this.cardH
    const parts = Array.from({ length: exhaust ? 34 : 20 }, () => ({
      x: x + Math.random() * CARD_W,
      y: y + Math.random() * h,
      vx: (Math.random() - 0.5) * 50,
      vy: -30 - Math.random() * 70,
      s: 2 + Math.floor(Math.random() * 3),
      d: Math.random() * 0.35,
    }))
    const color = exhaust ? palette.accent : PAPER
    if (exhaust) {
      audio.play("exhaust")
      triggerGlitch(0.25, 160)
    } else audio.play("draw")
    this.spawn(
      new Sequence([
        tween(exhaust ? 620 : 380, (k) => {
          if (cv.destroyed || bits.destroyed) return
          const cut = Math.max(0, Math.min(1, k * 1.4))
          cv.alpha = 1 - cut
          cv.y = y - 10 * k
          const m = cv.mask as Graphics | null
          if (exhaust) {
            const g = m ?? new Graphics()
            if (!m) {
              this.cardFx.addChild(g)
              cv.mask = g
            }
            g.clear()
            g.rect(x - 6, y - 20, CARD_W + 12, (h + 26) * (1 - cut)).fill({ color: 0xffffff })
          }
          bits.clear()
          for (const p of parts) {
            const t = Math.max(0, (k - p.d) / (1 - p.d))
            if (t <= 0) continue
            bits.rect(p.x + p.vx * t, p.y + p.vy * t, p.s, p.s).fill({ color, alpha: 1 - t })
          }
        }, linear),
        safeLambda(() => {
          const m = cv.mask as Graphics | null
          if (m && !m.destroyed) m.destroy()
          if (!cv.destroyed) cv.destroy({ children: true })
          if (!bits.destroyed) bits.destroy()
        }),
      ]),
    )
  }

  private deselect(): void {
    this.selected = null
    this.selectedCons = null
    this.preview = null
    this.refresh()
  }

  private confirmSelected(card: Card): void {
    if (card.target.kind === "self" || card.target.kind === "nova") {
      void this.tryPlay(card, null)
      return
    }
    if (this.preview) {
      void this.tryPlay(card, this.preview)
      return
    }
    audio.play("error")
    toast(this.canAfford(card) ? t("tapTarget") : t("noEnergy"), this.barY - 30)
  }

  private autoTarget(card: Card): Hex | null {
    if (card.target.kind === "self" || card.target.kind === "nova" || !this.canAfford(card)) return null
    const cs = this.cs
    const valid = validTargets(cs, card)
    if (valid.length === 1) return valid[0]
    if (!["ranged", "line", "beam", "photon"].includes(card.target.kind)) return null
    const hits = valid
      .map((h) => ({ h, ids: affectedCells(cs, card, h).map((x) => seenUnitAt(cs, x)).filter((u): u is Unit => !!u && cs.enemies.includes(u)).map((u) => u.id).sort().join(",") }))
      .filter((x) => x.ids)
    if (!hits.length || new Set(hits.map((x) => x.ids)).size !== 1) return null
    return (hits.find((x) => { const u = seenUnitAt(cs, x.h); return !!u && cs.enemies.includes(u) }) ?? hits[0]).h
  }

  private onCardTap(card: Card): void {
    closeInspector()
    if (this.selected?.uid === card.uid) {
      this.confirmSelected(card)
      return
    }
    audio.play("ui")
    this.selected = card
    this.selectedCons = null
    this.preview = this.autoTarget(card)
    if (!this.canAfford(card)) audio.play("error")
    this.refresh()
  }

  private selectConsumable(k: Consumable): void {
    closeInspector()
    if (this.selectedCons?.uid === k.uid) {
      this.confirmSelected(k.card)
      return
    }
    audio.play("ui")
    this.selected = null
    this.selectedCons = k
    this.preview = this.autoTarget(k.card)
    this.refresh()
  }

  private onBoardTap(h: Hex | null): void {
    closeInspector()
    if (!h) {
      if (this.activeCard()) this.deselect()
      else this.setFocus(null, null)
      return
    }
    const cs = this.cs
    const card = inWormhole(cs) ? null : this.activeCard()
    if (card) {
      const self = card.target.kind === "self" || card.target.kind === "nova"
      if (self) {
        if (eq(h, cs.hero.pos)) void this.tryPlay(card, null)
        else this.deselect()
        return
      }
      if (!this.canAfford(card)) {
        audio.play("error")
        toast(t("noEnergy"))
        return
      }
      const valid = validTargets(cs, card)
      if (!valid.some((v) => eq(v, h))) {
        if (this.forbidden(card).some((x) => eq(x, h))) {
          audio.play("error")
          toast(getLang() === "fr" ? "Interdit : ce terrain couperait la carte en deux." : "Not allowed: this terrain would cut the map in two.", this.barY - 30)
          return
        }
        const u = seenUnitAt(cs, h)
        if (u && u.side !== "hero") {
          audio.play("error")
          toast(this.whyInvalid(card, h), this.barY - 30)
          return
        }
        this.deselect()
        toast(getLang() === "fr" ? "Carte reposée" : "Card put back", this.barY - 30)
        return
      }
      if (this.preview && eq(this.preview, h)) {
        void this.tryPlay(card, h)
        return
      }
      audio.play("ui")
      this.preview = h
      this.drawOverlays()
      this.drawIntents()
      this.drawBar()
      return
    }
    if (freeMoveTargets(cs).some((m) => eq(m, h))) {
      const ev = freeMove(cs, this.run, h)
      persist()
      void this.animate(ev)
      return
    }
    const u = seenUnitAt(cs, h)
    const pulsar = !u && cs.cells[key(h)]?.t === "pulsar"
    this.setFocus(u && cs.enemies.includes(u) && this.focusId !== u.id ? u.id : null, pulsar && this.focusCell !== key(h) ? key(h) : null)
    if (pulsar) return audio.play("ui")
    if (u && cs.enemies.includes(u)) return
    if (u) return this.inspectHex(h)
    const tc = cs.cells[key(h)]?.t
    if (tc && tc !== "floor" && !(tc === "void" && dist(cs.hero.pos, h) === 1)) return this.inspectHex(h)
    if (cs.phase === "player" && dist(cs.hero.pos, h) === 1) {
      const fr = getLang() === "fr"
      const t0 = cs.cells[key(h)]?.t
      const why = t0 === "void" ? (fr ? "Vide : on ne peut pas s'y déplacer." : "Void: you cannot move there.") : t0 === "rock" || t0 === "crystal" ? (fr ? "Case bloquée par un obstacle." : "Cell blocked by an obstacle.") : cs.freeMoves <= 0 ? (fr ? "Plus de déplacement libre ce tour." : "No free move left this turn.") : null
      if (why) {
        audio.play("error")
        toast(why)
      }
    }
  }

  private whyInvalid(card: Card, h: Hex): string {
    const cs = this.cs
    const fr = getLang() === "fr"
    const hero = cs.hero.pos
    const d = dist(hero, h)
    const range = card.target.range ?? 1
    const kind = card.target.kind
    if (!validTargets(cs, card).length) return t("noTarget")
    if ((kind === "adjacent" || kind === "arc") && d > 1) return fr ? "Contact : la cible doit être collée à toi." : "Contact: the target must be next to you."
    if (kind === "photon") return fr ? "Aucun ennemi touché dans cette direction." : "No enemy hit in that direction."
    if (d > range) return fr ? `Hors de portée : portée ${range}, cible à ${d} cases.` : `Out of range: range ${range}, target ${d} cells away.`
    if ((kind === "ranged" || kind === "line" || kind === "beam") && !lineOfSight(cs, hero, h)) return fr ? "Ligne de tir bloquée : un obstacle ou une unité est sur le chemin." : "Line of fire blocked: an obstacle or a unit is in the way."
    if (kind === "line" || kind === "beam") return fr ? "Tir en ligne droite : la cible doit être alignée avec toi." : "Straight shot: the target must be in line with you."
    return fr ? "Cette carte ne peut pas viser cette unité." : "This card can't target that unit."
  }

  onInventoryChanged(): void {
    this.selectedCons = null
    this.preview = null
    this.drawHud()
    this.drawOverlays()
    this.drawBar()
  }

  private vortexAnim(c: Container, at: Hex, out: boolean): Chip {
    const o = this.px(at)
    return tween(out ? 520 : 620, (k0) => {
      const k = out ? 1 - k0 : k0
      c.visible = out || k0 < 1
      const ang = k * Math.PI * 5
      const r = 14 * Math.sin(Math.PI * Math.min(1, k * 1.3))
      c.position.set(o.x + Math.cos(ang) * r, o.y + Math.sin(ang) * r * 0.6)
      c.scale.set(Math.max(0, 1 - k) * (1 + 0.35 * Math.sin(k * 14)), Math.max(0, 1 - k) * (1 - 0.35 * Math.sin(k * 14)))
      c.skew.set(Math.sin(k * 11) * 0.7 * k, Math.cos(k * 9) * 0.5 * k)
      c.rotation = k * 9
      c.alpha = 1 - k * 0.4
      if (k0 >= 1 && out) {
        c.position.set(o.x, o.y)
        c.skew.set(0, 0)
        c.rotation = 0
        c.scale.set(1)
        c.alpha = 1
      }
    }, out ? easeOutQuad : easeInQuad)
  }

  private async tryPlay(card: Card, target: Hex | null, picks?: string[]): Promise<void> {
    const cs = this.cs
    if (inWormhole(cs)) {
      audio.play("error")
      toast(loc(TXT_WORM))
      return
    }
    const cons = this.selectedCons && this.selectedCons.card === card ? this.selectedCons : null
    if (!cons && cardCost(cs, this.run, card) > cs.energy) {
      audio.play("error")
      toast(t("noEnergy"))
      return
    }
    const swap = cons || picks ? 0 : recycleMax(cs, card)
    const others = cs.hand.filter((h) => h.uid !== card.uid)
    if (swap && others.length) {
      const fr = getLang() === "fr"
      const max = Math.min(swap, others.length)
      pickCards(others, max, {
        title: fr ? `Recyclage : choisis jusqu'à ${max} carte${max > 1 ? "s" : ""}` : `Recycle: choose up to ${max} card${max > 1 ? "s" : ""}`,
        confirm: (n) => (fr ? `Recycler ${n}` : `Recycle ${n}`),
        cost: (h) => cardCost(cs, this.run, h),
        onPick: (chosen) => void this.tryPlay(card, target, chosen.map((h) => h.uid)),
      })
      return
    }
    const from = this.shownCards.get(card.uid)
    this.lastAction = (cons ? cons.name : card.name) ?? null
    const ev = cons ? useConsumable(cs, this.run, cons.uid, target) : playCard(cs, this.run, card, target, false, picks)
    if (cons && ev.length) audio.play("gulp")
    if (!ev.length) {
      audio.play("error")
      toast(t("noTarget"), this.barY - 30)
      return
    }
    if (from && !cons) {
      this.shownCards.delete(card.uid)
      if (card.exhaust || card.temporal) this.animCloak(card, from.x, from.y - 14, !card.temporal)
      else this.animDiscard(card, from.x, from.y - 14)
    }
    for (const h of others) {
      const at = picks?.includes(h.uid) ? this.shownCards.get(h.uid) : undefined
      if (!at) continue
      this.shownCards.delete(h.uid)
      this.animDiscard(h, at.x, at.y)
    }
    audio.play("card")
    buzz(10)
    this.selected = null
    this.selectedCons = null
    this.preview = null
    persist()
    this.drawHand()
    this.drawBar()
    this.drawHud()
    this.drawOverlays()
    this.drawIntents()
    if (card.effects.some((e) => e.k === "spill" || e.k === "immerse" || e.k === "siphon")) wavePulse("coolant", 1300, "coolant")
    else if (card.effects.some((e) => e.k === "corrupt")) wavePulse("trip", 1800, "corrupt")
    await this.animate(ev, "play")
  }

  private dragStart(card: Card, e: FederatedPointerEvent): void {
    closeInspector()
    this.selected = card
    this.selectedCons = null
    this.preview = null
    this.drawHand()
    const g = cardView(card, { cost: cardCost(this.cs, this.run, card) })
    g.alpha = 0.85
    g.scale.set(0.8)
    g.visible = false
    G.overlay.addChild(g)
    this.ghost = g
    this.ghostGoal = null
    const follow = (tk: { deltaMS: number }) => {
      if (g.destroyed || this.ghost !== g) return G.app.ticker.remove(follow)
      if (!this.ghostGoal) return
      const k = 1 - Math.exp(-tk.deltaMS / 70)
      g.x += (this.ghostGoal.x - g.x) * k
      g.y += (this.ghostGoal.y - g.y) * k
    }
    G.app.ticker.add(follow)
    this.dragMove(e)
    const goal = this.ghostGoal as { x: number; y: number } | null
    if (goal) g.position.set(goal.x, goal.y)
  }

  private ghostGoal: { x: number; y: number } | null = null

  private nearestTarget(e: FederatedPointerEvent, valid: Hex[]): Hex | null {
    const p = toLocal(this.board, e)
    let best: Hex | null = null
    let bd = Infinity
    for (const v of valid) {
      const q = this.px(v)
      const d = Math.hypot(q.x - p.x, q.y - p.y)
      if (d < bd) {
        bd = d
        best = v
      }
    }
    return best
  }

  private dragMove(e: FederatedPointerEvent): void {
    if (!this.ghost) return
    const p = toLocal(G.overlay, e)
    const ox = CARD_W * 0.4
    const oy = CARD_H * 0.9
    this.ghostGoal = { x: p.x - ox, y: p.y - oy }
    const card = this.selected
    if (!card) return
    const rp = toLocal(this.root, e)
    if (rp.y > this.handY - 24) {
      this.ghost.visible = false
      const cs = this.cs
      const { x0, spacing } = this.handSlots(cs.hand.length)
      const to = Math.max(0, Math.min(cs.hand.length - 1, Math.round((rp.x - x0 - CARD_W / 2) / spacing)))
      const next = cs.hand[to]
      if (next && next.uid !== card.uid) {
        this.selected = next
        audio.play("draw")
        buzz(8)
        this.drawHand()
        const old = this.ghost
        const g = cardView(next, { cost: cardCost(cs, this.run, next) })
        g.alpha = 0.85
        g.scale.set(0.8)
        g.visible = false
        g.position.set(old.x, old.y)
        G.overlay.addChild(g)
        this.ghost = g
        old.destroy({ children: true })
        const follow = (tk: { deltaMS: number }) => {
          if (g.destroyed || this.ghost !== g) return G.app.ticker.remove(follow)
          if (!this.ghostGoal) return
          const k = 1 - Math.exp(-tk.deltaMS / 70)
          g.x += (this.ghostGoal.x - g.x) * k
          g.y += (this.ghostGoal.y - g.y) * k
        }
        G.app.ticker.add(follow)
      }
      if (this.preview) {
        this.preview = null
        this.drawOverlays()
        this.drawIntents()
        this.drawBar()
      }
      return
    }
    this.ghost.visible = true
    const valid = this.canAfford(card) ? validTargets(this.cs, card) : []
    const self = card.target.kind === "self" || card.target.kind === "nova"
    const next = !self && rp.y < this.barY ? this.nearestTarget(e, valid) : null
    if (next) {
      const g = G.overlay.toLocal(this.board.toGlobal(this.px(next)))
      this.ghostGoal = { x: g.x - ox, y: g.y - oy }
    }
    if ((next && (!this.preview || !eq(next, this.preview))) || (!next && this.preview)) {
      this.preview = next
      this.drawOverlays()
      this.drawIntents()
      this.drawBar()
    }
  }

  private dragEnd(pressed: Card, e: FederatedPointerEvent): void {
    const card = this.selected ?? pressed
    if (this.ghost) {
      this.ghost.destroy({ children: true })
      this.ghost = null
    }
    this.ghostGoal = null
    const p = toLocal(this.root, e)
    const self = card.target.kind === "self" || card.target.kind === "nova"
    if (self && p.y < this.barY) {
      void this.tryPlay(card, null)
      return
    }
    if (!self && this.preview && p.y < this.barY) {
      void this.tryPlay(card, this.preview)
      return
    }
    if (p.y > this.handY - 24) persist()
    this.preview = null
    this.refresh()
  }

  private doReset(): void {
    const cs = this.cs
    if (!cs.resetAvailable) {
      audio.play("error")
      toast(t("resetUsed"))
      return
    }
    if (resetTurn(this.run)) {
      audio.play("glitch")
      triggerGlitch(1, 350)
      persist()
      this.rebuild()
      toast(t("reset"))
    }
  }

  private async doEndTurn(): Promise<void> {
    if (this.cs.phase !== "player") return
    if (inWormhole(this.cs)) {
      audio.play("error")
      toast(loc(TXT_WORM))
      this.drawOverlays()
      return
    }
    closeInspector()
    this.selected = null
    this.selectedCons = null
    this.preview = null
    const kept = new Set(this.cs.hand.filter((c) => !c.temporal).map((c) => c.uid))
    const ev = endTurn(this.cs, this.run)
    persist()
    this.settleHandForEnemyTurn(kept)
    for (const ch of this.intents.removeChildren()) ch.destroy({ children: true })
    for (const ch of this.overlays.removeChildren()) ch.destroy()
    this.drawBar()
    await this.animate(ev, "enemy")
  }

  private lastQuip = 0
  private comboTurn = -1
  private lastDeath: { x: number; y: number } | null = null

  private planDrama(ev: GameEvent[], src: "play" | "enemy" | "other"): { at: number; kind: QuipKind; id?: string; hex?: Hex; why: (l: Lang) => string } | null {
    const cs = this.cs
    const now = performance.now()
    const act = this.lastAction
    const by = (l: Lang) => (src === "play" && act ? (l === "fr" ? ` avec ${act.fr}` : ` with ${act.en}`) : "")
    const phase2 = ev.findIndex((e) => e.t === "text" && e.text.fr === "Phase 2")
    if (phase2 >= 0) {
      const at = (ev[phase2] as { at: Hex }).at
      const u = cs.enemies.find((x) => eq(x.pos, at))
      return { at: phase2, kind: "phase2", hex: at, why: (l) => (l === "fr" ? `${this.nameOf(u?.id, l)} passe sous la moitié de ses PV et entre en phase 2.` : `${this.nameOf(u?.id, l)} drops below half HP and enters phase 2.`) }
    }
    if (now - this.lastQuip < 3000) return null
    if (src === "play") {
      const kills: number[] = []
      ev.forEach((e, i) => {
        if (e.t === "death" && e.id !== "hero" && !e.illusion && !e.id.startsWith("a")) kills.push(i)
      })
      if (kills.length >= 2) {
        const who = (l: Lang) => kills.map((i) => this.nameOf((ev[i] as { id: string }).id, l)).join(", ")
        return { at: kills[kills.length - 1], kind: "multiKill", why: (l) => (l === "fr" ? `${kills.length} ennemis tués en une seule action${by(l)} (${who(l)}).` : `${kills.length} enemies killed in a single action${by(l)} (${who(l)}).`) }
      }
      let big = -1
      ev.forEach((e, i) => {
        if (e.t === "damage" && e.id !== "hero" && e.amount >= 14 && (big < 0 || e.amount > (ev[big] as { amount: number }).amount)) big = i
      })
      if (big >= 0) {
        const id = (ev[big] as { id: string }).id
        const died = ev.slice(big).some((e) => e.t === "death" && e.id === id)
        const target = cs.enemies.find((u) => u.id === id)
        const amt = (ev[big] as { amount: number }).amount
        const over = died && !target && amt >= 22
        return {
          at: big,
          kind: over ? "overkill" : "bigHit",
          id,
          why: (l) =>
            over
              ? l === "fr" ? `Coup mortel de ${amt} dégâts sur ${this.nameOf(id, l)}${by(l)} (22 ou plus).` : `Killing blow of ${amt} damage on ${this.nameOf(id, l)}${by(l)} (22 or more).`
              : l === "fr" ? `Coup de ${amt} dégâts sur ${this.nameOf(id, l)}${by(l)} (14 ou plus).` : `Hit of ${amt} damage on ${this.nameOf(id, l)}${by(l)} (14 or more).`,
        }
      }
      const nr = ev.filter((e) => e.t === "passive").length
      if (nr >= 3) return { at: ev.length - 1, kind: "synergy", why: (l) => (l === "fr" ? `${nr} déclenchements de passifs en une seule action${by(l)} (3 ou plus).` : `${nr} passive triggers in a single action${by(l)} (3 or more).`) }
      if (cs.cardsThisTurn >= 5 && this.comboTurn !== cs.turn) {
        this.comboTurn = cs.turn
        const n = cs.cardsThisTurn
        return { at: ev.length - 1, kind: "combo", why: (l) => (l === "fr" ? `${n} cartes jouées ce tour (5 ou plus).` : `${n} cards played this turn (5 or more).`) }
      }
    }
    if (src === "enemy" && cs.hero.hp > 0) {
      let taken = 0
      for (const e of ev.flatMap((x) => (x.t === "chain" ? x.hits : [x]))) if (e.t === "damage" && e.id === "hero") taken += e.amount
      const hp = cs.hero.hp
      const max = cs.hero.maxHp
      if (taken >= 5 && hp <= max * 0.15) return { at: ev.length - 1, kind: "closeCall", id: "hero", why: (l) => (l === "fr" ? `Tu prends ${taken} dégâts et survis avec ${hp}/${max} PV (15 % ou moins).` : `You take ${taken} damage and survive on ${hp}/${max} HP (15% or less).`) }
      if (taken >= max * 0.35) return { at: ev.length - 1, kind: "ouch", id: "hero", why: (l) => (l === "fr" ? `Tu prends ${taken} dégâts pendant ce tour ennemi (35 % de tes PV max ou plus).` : `You take ${taken} damage this enemy turn (35% of your max HP or more).`) }
    }
    return null
  }

  private zoomTo(focus: () => { x: number; y: number } | null, scale: number, inMs: number, holdMs: number, outMs: number): Chip {
    const b = this.board
    const bx = Math.floor((W - BOARD_W) / 2)
    const by = this.boardY
    let p: { x: number; y: number } | null | undefined
    const set = (s: number) => {
      if (p === undefined) p = focus()
      if (b.destroyed || !p) return
      b.scale.set(s)
      b.position.set(bx + p.x * (1 - s), by + p.y * (1 - s))
    }
    return new Sequence([
      tween(inMs, (k) => set(1 + (scale - 1) * k), easeOutQuad),
      new Wait(holdMs),
      tween(outMs, (k) => set(scale - (scale - 1) * k), easeInQuad),
      safeLambda(() => {
        if (b.destroyed) return
        b.scale.set(1)
        b.position.set(bx, by)
      }),
    ])
  }

  private sceneLog(text: string, tone: "good" | "bad" | "info" = "info"): void {
    const cs = this.cs
    cs.log ??= []
    cs.log.push({ turn: cs.turn, enemy: false, tone, text: { fr: text, en: text } })
  }

  private quipText(text: string, ms: number, big = false, why?: string): void {
    this.sceneLog(`✦ « ${text} »${why ? ` — ${why}` : ""}`, "good")
    ms += 1500
    const c = new Container()
    const size = big ? 30 : 24
    const sh = txt(text, { size, title: true, ax: 0.5, ay: 0.5, color: palette.accent, wrap: W - 40, align: "center" })
    sh.position.set(3, 3)
    const tt = txt(text, { size, title: true, ax: 0.5, ay: 0.5, color: PAPER, wrap: W - 40, align: "center" })
    const bg = new Graphics()
    bg.rect(-tt.width / 2 - 14, -tt.height / 2 - 8, tt.width + 28, tt.height + 16).fill({ color: INK, alpha: 0.82 })
    bg.rect(-tt.width / 2 - 14, tt.height / 2 + 6, tt.width + 28, 2).fill({ color: palette.accent })
    c.addChild(bg, sh, tt)
    c.position.set(W / 2, this.boardY + (big ? 72 : 48))
    c.rotation = (Math.random() - 0.5) * 0.12
    G.overlay.addChild(c)
    this.spawn(
      new Sequence([
        tween(140, (k) => !c.destroyed && c.scale.set(0.4 + k * 0.8), easeOutQuad),
        tween(90, (k) => !c.destroyed && c.scale.set(1.2 - k * 0.2)),
        new Wait(ms),
        tween(220, (k) => {
          if (c.destroyed) return
          c.alpha = 1 - k
          c.y -= 0.6
        }),
        safeLambda(() => !c.destroyed && c.destroy({ children: true })),
      ]),
    )
  }

  private dramaChip(kind: QuipKind, focus: () => { x: number; y: number } | null, why?: (l: Lang) => string): Chip {
    const strong = kind === "multiKill" || kind === "overkill" || kind === "phase2"
    return new Sequence([
      safeLambda(() => {
        this.lastQuip = performance.now()
        if (strong || kind === "bigHit" || kind === "combo" || kind === "synergy") rainbowPulse(strong ? 1600 : 1000)
        this.quipText(quip(kind, getLang()), strong ? 900 : 700, false, why?.(getLang()))
        if (strong) audio.drumBreak()
        this.shake(strong ? 7 : 4)
        triggerGlitch(strong ? 0.5 : 0.25, 160)
        buzz(strong ? [30, 20, 50] : 25)
      }),
      this.zoomTo(focus, strong ? 1.22 : 1.14, 140, strong ? 520 : 380, 260),
    ])
  }

  private beamGeo(rays: { from: Hex; to: Hex; p: number; color?: keyof typeof BEAM_COLORS; wide?: boolean }[]): BeamGeo[] {
    const pts = rays.map((r) => ({ a: this.px(r.from), b: this.px(r.to) }))
    const geo: BeamGeo[] = []
    const bx = Math.floor((W - BOARD_W) / 2)
    const rect = { x0: -bx, x1: W - bx, y0: -this.boardY, y1: G.H - this.boardY }
    pts.forEach((s, i) => {
      let parent = -1
      let at = 0
      for (let j = i - 1; j >= 0; j--) {
        const o = pts[j]
        const dx = o.b.x - o.a.x
        const dy = o.b.y - o.a.y
        const len2 = dx * dx + dy * dy
        if (len2 < 1) continue
        const t = ((s.a.x - o.a.x) * dx + (s.a.y - o.a.y) * dy) / len2
        if (t <= 0.02 || t > 1.02) continue
        if (Math.hypot(o.a.x + dx * t - s.a.x, o.a.y + dy * t - s.a.y) > 3) continue
        if (rays[i].wide && parent >= 0 && geo[j].rel + Math.min(1, t) <= geo[parent].rel + at) continue
        parent = j
        at = Math.min(1, t)
        if (!rays[i].wide) break
      }
      const root = parent < 0 ? i : geo[parent].root
      let wide = 0
      if (rays[i].wide) {
        const r = rays[i]
        const d = dirTo(r.from, r.to)
        const u = { x: s.b.x - s.a.x, y: s.b.y - s.a.y }
        const lat = this.px(neighbor(r.from, d + 1))
        const o = this.px(r.from)
        wide = (3 * Math.abs(u.x * (lat.y - o.y) - u.y * (lat.x - o.x))) / (Math.hypot(u.x, u.y) || 1)
      }
      geo.push({ wide, dur: wide ? 3 : 1, color: rays[i].color, p: rays[i].p, a: s.a, b: s.b, parent, at, leaf: true, root, rel: parent < 0 ? 0 : geo[parent].rel + at, depth: parent < 0 ? 1 : geo[parent].depth + 1 })
    })
    for (const g of geo) if (g.parent >= 0 && g.at > 0.98) geo[g.parent].leaf = false
    for (const g of geo) {
      const dx = g.b.x - g.a.x
      const dy = g.b.y - g.a.y
      const len = Math.hypot(dx, dy)
      if (len < 1) continue
      const ux = dx / len
      const uy = dy / len
      if (g.parent < 0 && eq(rays[geo.indexOf(g)].from, this.cs.hero.pos) && len > 24) g.a = { x: g.a.x + ux * 20, y: g.a.y + uy * 20 }
      const r = rays[geo.indexOf(g)]
      const dq = r.to.q - r.from.q
      const dr = r.to.r - r.from.r
      const gcd = (x: number, y: number): number => (y ? gcd(y, x % y) : Math.abs(x))
      const n = gcd(dq, dr) || 1
      const exits = !this.cs.cells[key({ q: r.to.q + dq / n, r: r.to.r + dr / n })]
      if (g.leaf && exits) {
        const tx = ux > 0 ? (rect.x1 - g.b.x) / ux : ux < 0 ? (rect.x0 - g.b.x) / ux : Infinity
        const ty = uy > 0 ? (rect.y1 - g.b.y) / uy : uy < 0 ? (rect.y0 - g.b.y) / uy : Infinity
        const t = Math.max(0, Math.min(tx, ty))
        if (Number.isFinite(t)) g.b = { x: g.b.x + ux * t, y: g.b.y + uy * t }
      }
    }
    return geo
  }

  private pulsarChip(at: Hex, ends: Hex[], cells: Hex[]): Chip {
    const o = this.px(at)
    const tips = ends.map((h) => this.px(h))
    const tiles: Sprite[] = []
    const g = new Graphics()
    const wave = new Graphics()
    const beams = (k: number, alpha: number) => {
      g.clear()
      for (const p of tips) {
        const x = o.x + (p.x - o.x) * k
        const y = o.y + (p.y - o.y) * k
        g.moveTo(o.x, o.y).lineTo(x, y).stroke({ width: 14, color: palette.accent, alpha: 0.35 * alpha, cap: "round" })
        g.moveTo(o.x, o.y).lineTo(x, y).stroke({ width: 5, color: PAPER, alpha, cap: "round" })
      }
      g.circle(o.x, o.y, 9).fill({ color: PAPER, alpha })
    }
    const ripple = (ms: number) => {
      wave.clear()
      for (const delay of [0, 110]) {
        const k = (ms - delay) / 420
        if (k <= 0 || k >= 1) continue
        wave.circle(o.x, o.y, 8 + 46 * easeOutQuad(k)).stroke({ width: 4 * (1 - k) + 1, color: PAPER, alpha: 1 - k })
      }
    }
    return new Sequence([
      safeLambda(() => {
        audio.play("windup")
        this.fx.addChild(g, wave)
      }),
      tween(180, (k) => {
        g.clear()
        g.circle(o.x, o.y, 26 - 17 * k).stroke({ width: 3, color: palette.accent, alpha: k })
        g.circle(o.x, o.y, 9 * k).fill({ color: PAPER, alpha: k })
      }, linear),
      safeLambda(() => {
        audio.play("blast")
        this.spawn(
          new Sequence([
            tween(530, (k) => !wave.destroyed && ripple(k * 530), linear),
            safeLambda(() => !wave.destroyed && wave.destroy()),
          ]),
        )
      }),
      tween(200, (k) => beams(k, 1), linear),
      safeLambda(() => {
        for (const h of cells) {
          if (!cellAt(this.cs, h)) continue
          const s = new Sprite(overlayTexture("affect"))
          s.anchor.set(0.5)
          s.scale.set(2)
          const p = this.px(h)
          s.position.set(p.x, p.y)
          this.fx.addChildAt(s, 0)
          tiles.push(s)
        }
        this.spawn(
          new Sequence([
            tween(420, (k) => {
              if (!g.destroyed) beams(1, k < 0.35 ? 1 : 1 - (k - 0.35) / 0.65)
              for (const s of tiles) if (!s.destroyed) s.alpha = 1 - k
            }, linear),
            safeLambda(() => {
              if (!g.destroyed) g.destroy()
              for (const s of tiles) if (!s.destroyed) s.destroy()
            }),
          ]),
        )
      }),
    ])
  }

  private rayCtx: RayCtx = { geo: [], per: 50, base: new Map(), clock: 0, g: null, i: 0, done: false, ref: 1, sparked: new Set(), sparks: [] }

  private rayStart(): RayCtx {
    return { geo: [], per: 50, base: new Map(), clock: 0, g: null, i: 0, done: false, ref: 1, sparked: new Set(), sparks: [] }
  }

  private rayChip(idx: number): Chip {
    const ctx = this.rayCtx
    return safeLambda(() => {
      const g = ctx.geo[idx]
      if (!g || g.root !== idx) return
      ctx.base.set(idx, ctx.clock)
      audio.play("shoot")
    })
  }

  private rayGate(cur: number, e: GameEvent): Chip | null {
    const ctx = this.rayCtx
    const g = ctx.geo[cur]
    if (!g) return null
    const id = (e as { id?: string }).id
    const at = (e as { at?: Hex }).at ?? (g.wide ? (e as { cells?: Hex[] }).cells?.[0] : undefined)
    const v = id ? this.views.get(id) : undefined
    const p = v && !v.c.destroyed ? { x: v.c.x, y: v.c.y } : at ? this.px(at) : null
    let frac = 1
    if (p) {
      const dx = g.b.x - g.a.x
      const dy = g.b.y - g.a.y
      const len2 = dx * dx + dy * dy
      if (len2 > 1) {
        const t = ((p.x - g.a.x) * dx + (p.y - g.a.y) * dy) / len2
        const off = Math.hypot(g.a.x + dx * t - p.x, g.a.y + dy * t - p.y)
        if (off < (g.wide ? g.wide / 2 : CW * 0.7)) frac = Math.max(0, Math.min(1, t))
      }
    }
    const rel = g.rel + frac * g.dur
    return new Functional({
      shouldTerminate: () => {
        const b = ctx.base.get(g.root)
        return b === undefined || ctx.clock >= b + rel * ctx.per
      },
    })
  }

  private wideStroke(g: Graphics, a: { x: number; y: number }, b: { x: number; y: number }, w: number, alpha: number, preview = false): void {
    const dx = b.x - a.x
    const dy = b.y - a.y
    const len = Math.hypot(dx, dy)
    if (len < 1) return
    const ux = dx / len
    const uy = dy / len
    const k = preview ? 0.7 : 1
    const ramp = Math.min(len, 36)
    const band = (f: number, color: number, al: number) => {
      const h = (w * f) / 2
      const s = h * 0.2
      const p1 = { x: a.x + ux * ramp, y: a.y - 4 + uy * ramp }
      g.poly([a.x - uy * s, a.y - 4 + ux * s, p1.x - uy * h, p1.y + ux * h, b.x - uy * h, b.y - 4 + ux * h, b.x + uy * h, b.y - 4 - ux * h, p1.x + uy * h, p1.y - ux * h, a.x + uy * s, a.y - 4 - ux * s]).fill({ color, alpha: al * alpha * k })
    }
    band(1, palette.accent, 0.3)
    band(0.6, PAPER, 0.3)
    band(0.22, PAPER, 0.6)
    g.moveTo(a.x, a.y - 4).lineTo(b.x, b.y - 4).stroke({ width: 5, color: 0xffffff, alpha: alpha * (preview ? 0.9 : 1), cap: "butt" })
  }

  private beamChip(): Chip {
    const ctx = this.rayCtx
    const groupEnd = (root: number) => (ctx.base.get(root) ?? 0) + Math.max(...ctx.geo.filter((g) => g.root === root).map((g) => g.rel + g.dur)) * ctx.per
    const FADE_AT = 80
    const FADE = 320
    const draw = () => {
      const g = ctx.g
      if (!g || g.destroyed) return
      g.clear()
      for (const [root, base] of ctx.base) {
        const end = groupEnd(root)
        const alpha = ctx.clock <= end + FADE_AT ? 1 : Math.max(0, 1 - (ctx.clock - end - FADE_AT) / FADE)
        if (alpha <= 0) continue
        const segs: { a: { x: number; y: number }; b: { x: number; y: number }; look: { a: number; w: number }; tint: { glow: number; core: number }; wide: number }[] = []
        ctx.geo.forEach((s, i) => {
          if (s.root !== root) return
          const k = Math.max(0, Math.min(1, (ctx.clock - (base + s.rel * ctx.per)) / (ctx.per * s.dur)))
          if (k <= 0) return
          segs.push({ wide: s.wide, look: s.wide ? { a: 1, w: 1 } : beamLook(s.p, ctx.ref), tint: beamTint(s.color), a: s.a, b: { x: s.a.x + (s.b.x - s.a.x) * k, y: s.a.y + (s.b.y - s.a.y) * k } })
          if (k >= 1 && !s.leaf && !ctx.sparked.has(i)) {
            ctx.sparked.add(i)
            const sp = new Graphics()
            sp.circle(0, 0, 11).fill({ color: palette.accent, alpha: 0.5 })
            sp.circle(0, 0, 5).fill({ color: PAPER })
            sp.position.set(s.b.x, s.b.y - 4)
            this.fx.addChild(sp)
            ctx.sparks.push({ s: sp, t0: ctx.clock })
          }
        })
        for (const s of segs) {
          if (s.wide) {
            this.wideStroke(g, s.a, s.b, s.wide, alpha)
            continue
          }
          g.moveTo(s.a.x, s.a.y - 4).lineTo(s.b.x, s.b.y - 4).stroke({ width: 7 * s.look.w, color: s.tint.glow, alpha: 0.4 * alpha * s.look.a })
          g.moveTo(s.a.x, s.a.y - 4).lineTo(s.b.x, s.b.y - 4).stroke({ width: 2 * s.look.w, color: s.tint.core, alpha: alpha * s.look.a })
        }
      }
      for (const sp of ctx.sparks) {
        if (sp.s.destroyed) continue
        const k = Math.min(1, (ctx.clock - sp.t0) / 240)
        sp.s.alpha = 1 - k
        sp.s.scale.set(1 + k * 1.2)
        if (k >= 1) sp.s.destroy()
      }
    }
    return new Functional({
      activate: () => {
        ctx.g = new Graphics()
        ctx.g.eventMode = "none"
        this.beams.addChild(ctx.g)
      },
      tick: () => {
        ctx.clock += G.app.ticker.deltaMS
        try {
          draw()
        } catch (err) {
          console.warn("beam draw skipped", err)
        }
      },
      terminate: () => {
        if (ctx.g && !ctx.g.destroyed) ctx.g.destroy()
        ctx.g = null
        for (const sp of ctx.sparks) if (!sp.s.destroyed) sp.s.destroy()
        ctx.sparks = []
      },
      shouldTerminate: () => ctx.done && [...ctx.base.keys()].every((r) => ctx.clock >= groupEnd(r) + FADE_AT + FADE),
    })
  }

  private boltChip(from: Hex, to: Hex, hold: number, fade: number, quiet = false): Chip {
    const a = this.px(from)
    const b = this.px(to)
    const g = new Graphics()
    const draw = () => {
      g.clear()
      const segs = Math.max(4, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 10))
      const pts: number[] = []
      for (let i = 0; i <= segs; i++) {
        const k = i / segs
        const j = i === 0 || i === segs ? 0 : (Math.random() - 0.5) * 14
        const nx = -(b.y - a.y)
        const ny = b.x - a.x
        const len = Math.hypot(nx, ny) || 1
        pts.push(a.x + (b.x - a.x) * k + (nx / len) * j, a.y - 6 + (b.y - a.y) * k + (ny / len) * j)
      }
      g.poly(pts, false).stroke({ width: 6, color: MECH, alpha: 0.45 })
      g.poly(pts, false).stroke({ width: 2, color: PAPER })
    }
    const flash = new Graphics()
    flash.circle(0, 0, 18).fill({ color: PAPER, alpha: 0.5 })
    flash.position.set(b.x, b.y - 6)
    return new Sequence([
      safeLambda(() => {
        if (!quiet) audio.play("zap")
        draw()
        this.fx.addChild(g, flash)
      }),
      tween(hold, () => !g.destroyed && draw()),
      tween(fade, (k) => {
        if (g.destroyed) return
        draw()
        g.alpha = 1 - k
        flash.alpha = 1 - k
        flash.scale.set(1 + k)
      }),
      safeLambda(() => {
        g.destroy()
        flash.destroy()
      }),
    ])
  }

  private tallyState = { foe: 0, foeHits: 0, hero: 0, heroHits: 0, pts: [] as { x: number; y: number }[] }

  private tally(id: string, amount: number): void {
    if (amount <= 0) return
    const ts = this.tallyState
    const v = this.views.get(id)
    if (id === "hero") {
      ts.hero += amount
      ts.heroHits++
      return
    }
    const u = this.cs.enemies.find((x) => x.id === id)
    if (!u) return
    ts.foe += amount
    ts.foeHits++
    if (v) ts.pts.push({ x: v.c.x, y: v.c.y })
  }

  private totalChip(src: "play" | "enemy" | "other"): Chip {
    return safeLambda(() => {
      const ts = this.tallyState
      if (src !== "enemy" && ts.foeHits > 1 && ts.pts.length) {
        const cx = ts.pts.reduce((a, p) => a + p.x, 0) / ts.pts.length
        const cy = Math.min(...ts.pts.map((p) => p.y))
        const x = Math.max(60, Math.min(W - 60, cx))
        this.floatText({ x, y: cy - 34 }, `TOTAL ${ts.foe}`, palette.accent, Math.max(24, this.dmgSize(ts.foe)), { pop: true, hold: 500, slot: false })
      }
      if (ts.heroHits > 1) {
        const v = this.views.get("hero")
        if (v && !v.c.destroyed) this.floatText({ x: Math.max(60, Math.min(W - 60, v.c.x)), y: v.c.y - 34 }, `TOTAL -${ts.hero}`, palette.accent, Math.max(24, this.dmgSize(ts.hero)), { pop: true, hold: 500, slot: false })
      }
    })
  }

  private async animate(ev: GameEvent[], src: "play" | "enemy" | "other" = "other"): Promise<void> {
    this.passiveCombo = 0
    this.tallyState = { foe: 0, foeHits: 0, hero: 0, heroHits: 0, pts: [] }
    const chips: Chip[] = []
    const rays = ev.filter((e): e is Extract<GameEvent, { t: "ray" }> => e.t === "ray")
    this.rayCtx = this.rayStart()
    if (rays.length) {
      this.rayCtx.geo = this.beamGeo(rays)
      this.rayCtx.ref = this.rayCtx.geo[0].p || 1
      this.rayCtx.per = Math.min(50, 1800 / Math.max(...this.rayCtx.geo.map((g) => g.depth)))
    }
    let curRay = -1
    const drama = this.planDrama(ev, src)
    ev.forEach((e, i) => {
      let c = this.eventChip(e)
      if (e.t === "ray") curRay++
      else if (c && curRay >= 0) {
        const gate = this.rayGate(curRay, e)
        if (gate) c = new Sequence([gate, c])
      }
      if (c) chips.push(c)
      if (drama && drama.at === i) {
        chips.push(
          this.dramaChip(drama.kind, () => {
            if (drama.hex) return this.px(drama.hex)
            const id = drama.id ?? (e as { id?: string }).id
            const v = id ? this.views.get(id) : undefined
            return v && !v.c.destroyed ? { x: v.c.x, y: v.c.y } : this.lastDeath
          }, drama.why),
        )
      }
    })
    if (chips.length) {
      chips.push(this.totalChip(src))
      const ctx = this.rayCtx
      if (rays.length) {
        chips.push(safeLambda(() => (ctx.done = true)))
        await this.play(new Parallel([new Sequence(chips), this.beamChip()]))
      } else await this.play(new Sequence(chips))
    }
    this.syncUnits()
    this.refresh()
    if (this.cs.phase !== "player") await this.finish()
  }

  private async finish(): Promise<void> {
    if (this.ending) return
    this.ending = true
    const won = this.cs.phase === "won"
    const boss = this.cs.kind === "boss"
    if (!won) {
      this.defeated = true
      setGhost()
      const cs = this.cs
      for (const u of [cs.hero, ...cs.enemies, ...(cs.allies ?? [])]) {
        const v = this.views.get(u.id)
        const sp = speciesOf(cs, u)
        if (!v || v.body.destroyed) continue
        const ring = v.c.getChildByLabel("heroRing") as Graphics | null
        if (ring) ring.clear().ellipse(0, 12, 14, 5).stroke({ color: palette.accent, width: 2 })
        v.body.texture = u.side === "hero" ? heroTexture(this.run.heroSprite, this.run.aspects) : u.side === "ally" ? automatonTexture(u.auto ?? "turret") : sp ? speciesTexture(sp, sp.mech === "mirror" && mirrorReflecting(cs)) : v.body.texture
      }
      this.refresh()
    }
    const heroV = this.views.get("hero")
    const focus = won ? this.lastDeath : heroV && !heroV.c.destroyed ? { x: heroV.c.x, y: heroV.c.y } : null
    this.lastQuip = performance.now()
    const lang = getLang()
    const cs0 = this.cs
    const why = won
      ? lang === "fr"
        ? `${boss ? "Le gardien est vaincu" : "Tous les ennemis sont vaincus"} au tour ${cs0.turn}.`
        : `${boss ? "The guardian is defeated" : "All enemies are defeated"} on turn ${cs0.turn}.`
      : lang === "fr"
        ? `Tes PV tombent à 0 au tour ${cs0.turn}.`
        : `Your HP drops to 0 on turn ${cs0.turn}.`
    const endQuip = quip(won ? (boss ? "bossWin" : "win") : "lose", lang)
    this.sceneLog(`✦ « ${endQuip} »`, "good")
    this.shake(won ? (boss ? 9 : 5) : 8)
    if (focus) this.spawn(this.zoomTo(() => focus, won ? 1.25 : 1.35, 220, won ? 900 : 1300, 400))
    if (won) {
      rainbowPulse(boss ? 3200 : 1800)
      this.victory = true
    }
    const canRetry = !won && cs0.resetAvailable && !!cs0.snapshot
    const fr = lang === "fr"
    const nSyn = Object.values(cs0.synFired ?? {}).reduce((a, b) => a + b, 0)
    const recap = [
      fr ? `${cs0.turn} tour${cs0.turn > 1 ? "s" : ""}` : `${cs0.turn} turn${cs0.turn > 1 ? "s" : ""}`,
      fr ? `${cs0.damageDealt ?? 0} dégâts infligés` : `${cs0.damageDealt ?? 0} damage dealt`,
      fr ? `${cs0.damageTaken} subis` : `${cs0.damageTaken} taken`,
      ...(nSyn ? [fr ? `${nSyn} synergie${nSyn > 1 ? "s" : ""}` : `${nSyn} synerg${nSyn > 1 ? "ies" : "y"}`] : []),
    ].join(" · ")
    const jokerNote = canRetry ? (fr ? "Joker : 1 par combat. Revient au début de ce tour, gratuitement." : "Joker: 1 per fight. Rewinds to the start of this turn, for free.") : ""
    const held = this.heldBanner(won ? t("victoryCombat") : t("gameOver"), canRetry, [`« ${endQuip} »`, won ? recap : why, ...(won ? [] : [recap]), ...(jokerNote ? [jokerNote] : [])])
    this.sceneLog(`✦ ${won ? t("victoryCombat") : t("gameOver")} — ${why}`, won ? "good" : "bad")
    audio.setDoom(false)
    audio.combatEnd(won)
    audio.play(won ? "reward" : "death")
    if (!won) {
      buzz([60, 40, 120])
      triggerGlitch(1, 700)
    }
    await this.play(new Wait(won ? 900 : 1300))
    const again = await held()
    this.victory = false
    if (again) {
      if (resetTurn(this.run)) {
        setAccentHue(palette.hue)
        this.defeated = false
        this.ending = false
        audio.setCombat(true)
        audio.play("glitch")
        triggerGlitch(1, 350)
        persist()
        this.rebuild()
        toast(t("reset"))
        return
      }
    }
    if (this.run.quick) {
      this.showQuickEnd(won)
      return
    }
    if (won) winCombat(this.run)
    else loseCombat(this.run)
    persist()
    this.go()
  }

  private showQuickEnd(won: boolean): void {
    const q = this.run.quick!
    const fr = getLang() === "fr"
    const o = new Container()
    o.addChild(new Graphics().rect(0, 0, W, G.H).fill({ color: INK, alpha: 0.88 }))
    o.eventMode = "static"

    const hs = sprite(heroTexture(this.run.heroSprite, this.run.aspects), 4)
    hs.position.set(W / 2, G.H * 0.22)
    o.addChild(hs)

    const head = txt(won ? t("victoryCombat") : t("gameOver"), { size: 30, title: true, ax: 0.5, color: won ? palette.accent : PAPER })
    head.position.set(W / 2, G.H * 0.22 + 52)
    o.addChild(head)

    const meta = txt(`${t("act", { n: q.act })} · ${quickModeLabel(q.mode)}`, { size: 19, ax: 0.5, color: palette.accent })
    meta.position.set(W / 2, head.y + 42)
    o.addChild(meta)

    const hpLeft = Math.max(0, this.cs.hero.hp)
    const info = txt(
      fr
        ? `${loc(this.run.heroName)}\n${this.cs.turn} tour${this.cs.turn > 1 ? "s" : ""} · ${hpLeft}/${this.cs.hero.maxHp} PV`
        : `${loc(this.run.heroName)}\n${this.cs.turn} turn${this.cs.turn > 1 ? "s" : ""} · ${hpLeft}/${this.cs.hero.maxHp} HP`,
      { size: 18, ax: 0.5, align: "center", wrap: W - 48, color: 0xb8b3a6 },
    )
    info.position.set(W / 2, meta.y + 34)
    o.addChild(info)

    let y = Math.max(info.y + info.height + 34, G.H - 210)
    const replay = button(t("quickReplay"), 240, 48, () => {
      o.destroy({ children: true })
      enterQuickBattle(q)
      this.go()
    }, { accent: true, icon: "play" })
    replay.position.set(W / 2 - 120, y)
    o.addChild(replay)
    y += 58

    const change = button(t("quickChange"), 240, 44, () => {
      showQuickBattle((cfg) => {
        o.destroy({ children: true })
        enterQuickBattle(cfg)
        this.go()
      })
    }, { icon: "dice" })
    change.position.set(W / 2 - 120, y)
    o.addChild(change)
    y += 54

    const back = button(t("backToTitle"), 240, 44, () => {
      o.destroy({ children: true })
      exitQuickBattle()
      audio.setCombat(false)
      audio.setDoom(false)
      this.go("title")
    }, { icon: "back" })
    back.position.set(W / 2 - 120, y)
    o.addChild(back)

    G.overlay.addChild(o)
  }

  private heldBanner(text: string, retry = false, subs: string[] = []): () => Promise<boolean> {
    const layer = new Container()
    const dim = new Graphics().rect(0, 0, W, G.H).fill({ color: INK })
    dim.eventMode = "none"
    dim.alpha = 0
    layer.addChild(dim)
    this.spawn(tween(500, (k) => !dim.destroyed && (dim.alpha = 0.62 * k), easeOutQuad))
    const c = new Container()
    const tt = txt(text, { size: 28, title: true, ax: 0.5, ay: 0.5, color: PAPER })
    const g = new Graphics()
    g.rect(-W / 2, -24, W, 48).fill({ color: INK, alpha: 0.85 })
    g.rect(-W / 2, -24, W, 2).fill({ color: palette.accent })
    g.rect(-W / 2, 22, W, 2).fill({ color: palette.accent })
    c.addChild(g, tt)
    c.position.set(W / 2, this.boardY + 160)
    c.scale.y = 0
    layer.addChild(c)
    let sy = c.y + 34
    subs.forEach((line, i) => {
      const st = txt(line, { size: i === 0 ? 20 : 15, title: i === 0, ax: 0.5, align: "center", wrap: W - 40, color: i === 0 ? palette.accent : PAPER })
      const pad = new Graphics().rect(-st.width / 2 - 8, -3, st.width + 16, st.height + 6).fill({ color: INK, alpha: 0.8 })
      const row = new Container()
      row.addChild(pad, st)
      row.position.set(W / 2, sy)
      row.alpha = 0
      layer.addChild(row)
      sy += st.height + 8
      this.spawn(new Sequence([new Wait(260 + i * 160), tween(220, (k) => !row.destroyed && (row.alpha = k))]))
    })
    G.overlay.addChild(layer)
    this.spawn(tween(160, (k) => !c.destroyed && (c.scale.y = k)))
    return () =>
      new Promise<boolean>((resolve) => {
        if (layer.destroyed) return resolve(false)
        let done = false
        let again = false
        const go = () => {
          if (done) return
          done = true
          this.spawn(
            new Sequence([
              tween(200, (k) => !layer.destroyed && (layer.alpha = 1 - k)),
              safeLambda(() => {
                if (!layer.destroyed) layer.destroy({ children: true })
                resolve(again)
              }),
            ]),
          )
        }
        const btns: Container[] = []
        if (retry) {
          const r = button(t("retryTurn"), 260, 52, () => ((again = true), go()), { accent: true, allowWhenLocked: true, size: 20 })
          r.position.set(W / 2 - 130, G.H - 160)
          btns.push(r)
        }
        const btn = button(retry ? t("giveUp") : t("next"), retry ? 260 : 220, 52, go, { accent: !retry, allowWhenLocked: true, size: retry ? 18 : 22 })
        btn.position.set(W / 2 - (retry ? 130 : 110), G.H - 96)
        btns.push(btn)
        const fr = getLang() === "fr"
        const peek = button(fr ? "Inspecter" : "Inspect", 160, 40, () => {
          if (done || layer.destroyed) return
          layer.visible = false
          const back = button(fr ? "◂ Retour" : "◂ Back", 160, 44, () => {
            back.destroy({ children: true })
            if (!layer.destroyed) layer.visible = true
          }, { accent: true, allowWhenLocked: true, size: 18 })
          back.position.set(W / 2 - 80, G.H - 92)
          G.overlay.addChild(back)
        }, { allowWhenLocked: true, size: 16 })
        peek.position.set(W / 2 - 80, (retry ? G.H - 160 : G.H - 96) - 64)
        btns.push(peek)
        const bandTop = Math.min(...btns.map((b) => b.y)) - 16
        const band = new Graphics().rect(0, bandTop, W, G.H - bandTop).fill({ color: INK, alpha: 0.9 })
        band.rect(0, bandTop, W, 2).fill({ color: palette.accent, alpha: 0.6 })
        band.alpha = 0
        layer.addChild(band)
        this.spawn(tween(220, (k) => !band.destroyed && (band.alpha = k)))
        for (const b of btns) {
          const y0 = b.y
          b.alpha = 0
          layer.addChild(b)
          this.spawn(tween(220, (k) => {
            if (b.destroyed) return
            b.alpha = k
            b.y = y0 + 20 * (1 - k)
          }, easeOutQuad))
        }
      })
  }

  private banner(text: string, hold = 500): void {
    const c = new Container()
    const tt = txt(text, { size: 28, title: true, ax: 0.5, ay: 0.5, color: PAPER })
    const g = new Graphics()
    g.rect(-W / 2, -24, W, 48).fill({ color: INK, alpha: 0.85 })
    g.rect(-W / 2, -24, W, 2).fill({ color: palette.accent })
    g.rect(-W / 2, 22, W, 2).fill({ color: palette.accent })
    c.addChild(g, tt)
    c.position.set(W / 2, this.boardY + 160)
    G.overlay.addChild(c)
    this.spawn(
      new Sequence([
        tween(160, (k) => !c.destroyed && (c.scale.y = k)),
        new Wait(hold),
        tween(200, (k) => !c.destroyed && (c.alpha = 1 - k)),
        safeLambda(() => !c.destroyed && c.destroy({ children: true })),
      ]),
    )
  }

  private lootFly(at: Hex, res: string, n: number, name: string): void {
    const p = this.px(at)
    const s = sprite(itemTexture(res), 2, 0.5, 0.5)
    s.position.set(p.x, p.y)
    s.eventMode = "none"
    G.overlay.addChild(s)
    this.floatText({ x: p.x, y: p.y - 10 }, `+${n} ${name}`, PAPER, 15, { hold: 300 })
    const to = { x: W - 24, y: 20 }
    this.spawn(
      new Sequence([
        tween(160, (k) => !s.destroyed && s.scale.set(2 + k * 1.2), easeOutQuad),
        new Wait(220),
        tween(520, (k) => {
          if (s.destroyed) return
          const q = k * k
          s.x = p.x + (to.x - p.x) * q
          s.y = p.y + (to.y - p.y) * q - Math.sin(Math.PI * k) * 50
          s.scale.set(3.2 - 1.8 * k)
          s.alpha = 1 - Math.max(0, k - 0.8) * 5
        }),
        safeLambda(() => {
          if (!s.destroyed) s.destroy()
          audio.play("coin")
        }),
      ]),
    )
  }

  private synSlots = 0

  private synergyBanner(a: string, b: string, name: string, desc: string): void {
    const fr = getLang() === "fr"
    const c = new Container()
    const ia = sprite(aspectIconTexture(a), 2, 0, 0.5)
    const plus = txt("+", { size: 18, ay: 0.5, color: palette.accent })
    const ib = sprite(aspectIconTexture(b), 2, 0, 0.5)
    const head = txt(`${fr ? "SYNERGIE" : "SYNERGY"} · ${name}`, { size: 17, ay: 0, color: palette.accent })
    const body = txt(desc, { size: 14, ay: 0, color: PAPER, wrap: W - 96, lineHeight: 13 })
    const iconsW = ia.width + plus.width + ib.width + 8
    ia.position.set(10, 20)
    plus.position.set(10 + ia.width + 2, 19)
    ib.position.set(plus.x + plus.width + 2, 20)
    head.position.set(14 + iconsW, 4)
    body.position.set(14 + iconsW, 4 + head.height)
    if (body.height > 28) {
      body.style.wordWrap = false
      const full = body.text
      body.text = full.length > 70 ? full.slice(0, 68).trimEnd() + "…" : full
      if (body.width > W - 30 - body.x) body.scale.set((W - 30 - body.x) / body.width)
    }
    const h = Math.max(40, body.y + body.height + 5)
    const bg = box(W - 16, h, { border: palette.accent, fill: INK })
    bg.alpha = 0.95
    c.addChild(bg, ia, plus, ib, head, body)
    const slot = this.synSlots++
    const y = this.boardY + 4 + slot * (h + 4)
    c.position.set(8, y)
    this.root.addChild(c)
    audio.play("charge")
    this.spawn(
      new Sequence([
        tween(160, (k) => !c.destroyed && (c.x = 8 - (1 - k) * (W * 0.6))),
        new Wait(1100),
        tween(220, (k) => !c.destroyed && (c.alpha = 1 - k)),
        safeLambda(() => {
          if (!c.destroyed) c.destroy({ children: true })
          this.synSlots = Math.max(0, this.synSlots - 1)
        }),
      ]),
    )
  }

  private floatStack = new Map<string, { t: number; n: number }>()

  private floatSlot(at: { x: number; y: number }): number {
    const k = `${Math.round(at.x / 12)},${Math.round(at.y / 12)}`
    const now = performance.now()
    const s = this.floatStack.get(k)
    const n = s && now - s.t < 520 ? s.n + 1 : 0
    this.floatStack.set(k, { t: now, n })
    return n
  }

  private dmgSize(amount: number): number {
    return Math.min(46, Math.round(12 + 5 * Math.sqrt(Math.max(1, amount))))
  }

  private floatText(at: { x: number; y: number }, text: string, color = PAPER, size = 16, o: { pop?: boolean; hold?: number; slot?: boolean } = {}): void {
    const tt = txt(text, { size, ax: 0.5, ay: 0.5, color })
    const bg = new Graphics()
    bg.rect(-tt.width / 2 - 3, -tt.height / 2, tt.width + 6, tt.height).fill({ color: INK, alpha: 0.75 })
    const c = new Container()
    c.addChild(bg, tt)
    const n = o.slot === false ? 0 : this.floatSlot(at)
    const dx = n ? (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 16 : 0
    c.position.set(at.x + dx, at.y - 14 - n * 13)
    this.fx.addChild(c)
    const y0 = c.y
    const life = (o.hold ?? 0) + (size >= 26 ? 900 : 650)
    this.spawn(
      new Sequence([
        tween(life, (k) => {
          if (c.destroyed) return
          const ms = k * life
          if (o.pop) c.scale.set(ms < 140 ? 0.4 + (ms / 140) * 0.9 : ms < 240 ? 1.3 - ((ms - 140) / 100) * 0.3 : 1)
          c.y = y0 - k * 18
          c.alpha = k > 0.65 ? 1 - (k - 0.65) / 0.35 : 1
        }, linear),
        safeLambda(() => !c.destroyed && c.destroy({ children: true })),
      ]),
    )
  }

  private sfx(name: Sfx): Chip {
    return safeLambda(() => audio.play(name))
  }

  private lastQuake = -Infinity
  private quake(from: Hex, reach: number, step: number, amp: number, gap: number): void {
    const now = performance.now()
    if (now - this.lastQuake < gap) return
    this.lastQuake = now
    const board = this.board
    const c = this.px(from)
    const o = board.toGlobal(c)
    const n = this.px({ q: from.q + 1, r: from.r })
    const cell = Math.hypot(n.x - c.x, n.y - c.y) * G.scale
    const shock = startQuake(board, o.x, o.y, cell * 1.5)
    if (!shock) return
    const travel = (reach + 0.5) * step
    const ms = travel + 300
    this.spawn(
      new Sequence([
        tween(ms, (k) => {
          const t = k * ms
          shock.set((t / step) * cell, amp * G.scale * (1 - k) ** 1.2)
        }, linear),
        safeLambda(() => shock.end()),
      ]),
    )
  }

  private blastChip(cells: Hex[], from: Hex | undefined, quake: boolean): Chip {
    const STEP = quake ? 95 : 60
    const FADE = quake ? 320 : 200
    const shown = cells.filter((h) => cellAt(this.cs, h)).map((h) => ({ h, d: from ? dist(h, from) : 0 }))
    if (!shown.length) return safeLambda(() => audio.play("blast"))
    const near = Math.min(...shown.map((x) => x.d))
    const far = Math.max(...shown.map((x) => x.d)) - near
    const total = far * STEP + FADE
    const sprites: { s: Sprite; at: number; peak: number }[] = []
    const paint = (ms: number) => {
      for (const { s, at, peak } of sprites) {
        if (s.destroyed) continue
        const k = (ms - at) / FADE
        s.alpha = k < 0 || k >= 1 ? 0 : peak * (1 - k)
      }
    }
    const start = safeLambda(() => {
      audio.play("blast")
      for (const { h, d } of shown) {
        const s = new Sprite(overlayTexture("affect"))
        s.anchor.set(0.5)
        s.scale.set(2)
        const p = this.px(h)
        s.position.set(p.x, p.y)
        this.fx.addChildAt(s, 0)
        sprites.push({ s, at: (d - near) * STEP, peak: Math.max(0.2, 0.75 ** (d - near)) })
      }
      paint(0)
      if (quake && from) this.quake(from, far + near, STEP, far > 2 ? 5 : 3.5, 350)
    })
    const clear = safeLambda(() => sprites.forEach(({ s }) => !s.destroyed && s.destroy()))
    const play = tween(total, (k) => paint(k * total), linear)
    if (!quake) return new Sequence([start, play, clear])
    return new Sequence([start, safeLambda(() => this.spawn(new Sequence([play, clear]))), new Wait(120)])
  }

  private eventChip(e: GameEvent): Chip | null {
    const lang = getLang()
    switch (e.t) {
      case "move": {
        const v = this.views.get(e.id)
        if (!v) return null
        if (e.path.length < 2) return null
        return new Sequence([
          this.turnChip(e.id, () => this.px(e.path[1])),
          this.travelChip(e.id, e.path),
          safeLambda(() => (v.pos = e.path[e.path.length - 1])),
        ])
      }
      case "charge": {
        const v = this.views.get(e.id)
        if (!v || e.path.length < 2) return null
        const pts = e.path.map((h) => this.px(h))
        const ang = [0, -60, -120, 180, 120, 60][e.dir] * (Math.PI / 180)
        const a = pts[0]
        const b = pts[pts.length - 1]
        const ghosts: Sprite[] = []
        const n = pts.length - 1
        return new Sequence([
          this.turnChip(e.id, () => b),
          safeLambda(() => {
            audio.play("windup")
            v.body.tint = palette.accent
          }),
          tween(170, (k) => {
            const back = Math.sin(k * Math.PI * 0.5) * 6
            v.c.x = a.x - Math.cos(ang) * back + (Math.random() - 0.5) * 2 * k
            v.c.y = a.y - Math.sin(ang) * back
          }, linear),
          safeLambda(() => {
            audio.play("charge")
            buzz(15)
            if (v.jet) v.jet.thrust = 1
          }),
          tween(45 * n + 40, (k) => {
            v.c.x = a.x + (b.x - a.x) * k
            v.c.y = a.y + (b.y - a.y) * k
            if (ghosts.length < Math.floor(k * n * 2)) {
              const gs = new Sprite(v.body.texture)
              gs.anchor.set(0.5)
              gs.scale.copyFrom(v.body.scale)
              gs.tint = palette.accent
              gs.alpha = 0.5
              gs.position.set(v.c.x, v.c.y + v.body.y)
              this.fx.addChild(gs)
              ghosts.push(gs)
            }
          }, easeInQuad),
          safeLambda(() => {
            v.body.tint = 0xffffff
            if (v.jet) v.jet.thrust = 0
            v.pos = e.path[e.path.length - 1]
          }),
          tween(160, (k) => {
            for (const gs of ghosts) if (!gs.destroyed) gs.alpha = 0.5 * (1 - k)
            const o = Math.sin(k * Math.PI) * 3
            v.c.x = b.x + Math.cos(ang) * o
            v.c.y = b.y + Math.sin(ang) * o
          }),
          safeLambda(() => {
            for (const gs of ghosts) if (!gs.destroyed) gs.destroy()
            v.c.position.set(b.x, b.y)
          }),
        ])
      }
      case "teleport": {
        const v = this.views.get(e.id)
        if (!v) return null
        const b = this.px(e.to)
        const g = new Graphics()
        const draw = (gone: number, white: number) => {
          if (g.destroyed || v.c.destroyed || v.body.destroyed) return
          g.position.set(v.c.x + v.body.x, v.c.y + v.body.y)
          drawVanish(g, v.body.texture, gone, v.body.scale.y, v.body.rotation, white)
        }
        return new Sequence([
          safeLambda(() => {
            audio.play("teleport")
            this.fx.addChild(g)
          }),
          tween(80, (k) => draw(0, k), linear),
          safeLambda(() => (v.c.alpha = 0)),
          tween(170, (k) => draw(k, 1), linear),
          safeLambda(() => {
            v.c.position.set(b.x, b.y)
            v.pos = { ...e.to }
            audio.play("teleport")
          }),
          tween(170, (k) => draw(1 - k, 1), linear),
          safeLambda(() => (v.c.alpha = 1)),
          tween(150, (k) => draw(0, 1 - k), linear),
          safeLambda(() => g.destroy()),
        ])
      }
      case "push": {
        const v = this.views.get(e.id)
        if (!v) return null
        const a = this.px(e.from)
        const b = this.px(e.to)
        return new Sequence([
          this.sfx("push"),
          tween(STEP_MS, (k) => {
            v.c.x = a.x + (b.x - a.x) * k
            v.c.y = a.y + (b.y - a.y) * k
          }),
          safeLambda(() => (v.pos = { ...e.to })),
        ])
      }
      case "bump": {
        const v = this.views.get(e.id)
        if (!v) return null
        const ang = [0, -60, -120, 180, 120, 60][e.dir] * (Math.PI / 180)
        const base = this.px(e.at)
        return new Sequence([
          safeLambda(() => {
            audio.play("bump")
            buzz(30)
          }),
          tween(130, (k) => {
            const o = Math.sin(k * Math.PI) * 7
            v.c.x = base.x + Math.cos(ang) * o
            v.c.y = base.y + Math.sin(ang) * o
          }),
        ])
      }
      case "fall": {
        const v = this.views.get(e.id)
        if (!v) return null
        return new Sequence([this.sfx("fall"), this.vortexAnim(v.c, e.at, false)])
      }
      case "vortex": {
        const v = this.views.get(e.id)
        if (!v) return null
        return new Sequence([this.sfx(e.out ? "glitch" : "fall"), this.vortexAnim(v.c, e.at, !!e.out)])
      }
      case "damage": {
        const v = this.views.get(e.id)
        if (!v) return null
        const hero = e.id === "hero"
        return new Sequence([
          safeLambda(() => {
            const nowMs = performance.now()
            if (hero || nowMs - this.lastHitSfx > 45) audio.play(e.amount <= 0 && e.blocked > 0 ? "parry" : e.kind === "burn" ? "burn" : hero ? "heroHit" : "hit")
            if (!hero) this.lastHitSfx = nowMs
            if (hero && e.amount > 0) {
              if (e.kind === "burn") burnFx(e.amount)
              else damageFlash(e.amount)
              buzz(e.amount >= 8 ? [40, 30, 60] : 35)
              triggerGlitch(Math.min(1, 0.2 + e.amount / 15), 140)
              this.shake(e.amount >= 6 ? 5 : 3)
            }
            if (e.amount > BIG_HIT && (e.kind === "normal" || e.kind === "bump")) this.quake(v.pos, 2, 95, 4, 1500)
            const p = { x: v.c.x, y: v.c.y }
            if (e.amount > 0) this.floatText(p, `-${e.amount}`, hero ? palette.accent : PAPER, this.dmgSize(e.amount), { pop: true })
            if (e.blocked > 0) this.floatText({ x: p.x + 14, y: p.y + 8 }, `◆${e.blocked}`, 0xa9a59b, 13)
            this.tally(e.id, e.amount)
            v.hpVal -= e.amount
            v.blockVal = Math.max(0, v.blockVal - e.blocked)
            this.showLive(e.id, v, e.snap)
          }),
          tween(200, (k) => {
            v.body.visible = Math.floor(k * 6) % 2 === 0
            v.body.x = Math.sin(k * 30) * 2 * (1 - k)
          }, linear),
          safeLambda(() => {
            v.body.visible = true
            v.body.x = 0
          }),
        ])
      }
      case "heal": {
        const v = this.views.get(e.id)
        if (!v) return null
        return safeLambda(() => {
          audio.play("heal")
          v.hpVal += e.amount
          this.showLive(e.id, v, e.snap)
          if (e.id === "hero") healFx(e.amount)
          this.floatText({ x: v.c.x, y: v.c.y }, `+${e.amount}`, palette.accent, this.dmgSize(e.amount), { pop: true })
        })
      }
      case "block": {
        const v = this.views.get(e.id)
        if (!v) return null
        return new Sequence([
          safeLambda(() => {
            audio.play("block")
            v.blockVal += e.amount
            this.showLive(e.id, v, e.snap)
            this.floatText({ x: v.c.x, y: v.c.y }, `◆+${e.amount}`, palette.accent, 14)
          }),
          new Wait(60),
        ])
      }
      case "status": {
        const v = this.views.get(e.id)
        if (!v) return null
        const names = { burn: { fr: "Brûlure", en: "Burn" }, fracture: { fr: "Fracture", en: "Fracture" }, stun: { fr: "Étourdi", en: "Stunned" } }
        return new Sequence([
          safeLambda(() => {
            this.floatText({ x: v.c.x, y: v.c.y - 8 }, `${names[e.status][lang]} ${e.status === "stun" ? "" : e.n}`, PAPER, 13)
            this.showLive(e.id, v, e.snap)
            if (e.id === "hero" && e.status === "burn") burnFx(e.n)
          }),
          new Wait(70),
        ])
      }
      case "sync": {
        const v = this.views.get(e.id)
        if (!v || !e.snap) return null
        const snap = e.snap
        return safeLambda(() => this.showLive(e.id, v, snap))
      }
      case "death": {
        const v = this.views.get(e.id)
        if (!v) return null
        return new Sequence([
          e.id === "hero" ? this.sfx("death") : new Wait(0),
          safeLambda(() => {
            if (e.id !== "hero") buzz(15)
            if (e.id !== "hero") this.lastDeath = { x: v.c.x, y: v.c.y }
            for (const ch of this.intents.children) {
              if (Math.abs(ch.y - (v.c.y - 25)) < 4 && ch.x <= v.c.x && ch.x + ch.width >= v.c.x) ch.visible = false
            }
            if (e.id !== "hero") this.explosionFx(v)
            if (!e.illusion && v.c.visible && v.c.alpha > 0.5 && this.tileShown.get(key(v.pos)) !== "void") this.quake(v.pos, 2, 95, 4, 600)
          }),
          tween(320, (k) => {
            v.c.alpha = 1 - k
            v.body.scale.set(2 + k * 1.2, 2 * (1 - k))
          }),
          safeLambda(() => {
            v.c.visible = false
          }),
        ])
      }
      case "face":
        return this.turnChip(e.id, () => this.dirPoint(e.id, e.dir))
      case "attack": {
        const v = this.views.get(e.id)
        if (!v) return null
        const ang = [0, -60, -120, 180, 120, 60][e.dir] * (Math.PI / 180)
        let bx = 0
        let by = 0
        return new Sequence([
          this.turnChip(e.id, () => this.dirPoint(e.id, e.dir)),
          safeLambda(() => {
            bx = v.c.x
            by = v.c.y
          }),
          tween(150, (k) => {
            const o = Math.sin(k * Math.PI) * 10
            v.c.x = bx + Math.cos(ang) * o
            v.c.y = by + Math.sin(ang) * o
          }),
        ])
      }
      case "bolt":
        return this.boltChip(e.from, e.to, 70, 110)
      case "ray":
        return this.rayChip(this.rayCtx.i++)
      case "chain": {
        const maxD = e.links.reduce((m, l) => Math.max(m, l.depth), 0)
        const step = 220
        return new Sequence([
          new Parallel(e.links.map((l) => new Sequence([new Wait(l.depth * step), safeLambda(() => e.links.find((x) => x.depth === l.depth) === l && audio.play("zap")), this.boltChip(l.from, l.to, step, 160 + (maxD - l.depth) * step, true)]))),
          new Parallel(e.hits.map((h) => this.eventChip(h)).filter((x): x is Chip => !!x)),
        ])
      }
      case "projectile": {
        const a = this.px(e.from)
        const b = this.px(e.to)
        const g = new Graphics()
        g.rect(-3, -3, 6, 6).fill({ color: e.enemy ? PAPER : MECH })
        const who = this.shooterAt(e.from)
        return new Sequence([
          ...(who && (e.enemy || who === "hero") ? [this.turnChip(who, () => b)] : []),
          safeLambda(() => {
            audio.play("shoot")
            this.fx.addChild(g)
          }),
          tween(Math.max(110, dist(e.from, e.to) * 40), (k) => g.position.set(a.x + (b.x - a.x) * k, a.y - 4 + (b.y - a.y) * k), linear),
          safeLambda(() => g.destroy()),
        ])
      }
      case "lob": {
        const a = this.px(e.from)
        const b = this.px(e.to)
        const g = new Graphics()
        g.rect(-4, -4, 8, 8).fill({ color: PAPER })
        const who = this.shooterAt(e.from)
        return new Sequence([
          ...(who ? [this.turnChip(who, () => b)] : []),
          safeLambda(() => {
            audio.play("lob")
            this.fx.addChild(g)
          }),
          tween(320, (k) => g.position.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k - Math.sin(k * Math.PI) * 60), linear),
          safeLambda(() => g.destroy()),
        ])
      }
      case "blast":
        return this.blastChip(e.cells, e.from, !!e.quake)
      case "pulsar":
        return this.pulsarChip(e.at, e.ends, e.cells)
      case "terrain":
        return safeLambda(() => {
          const s = this.tileSprites.get(key(e.at))
          const c = cellAt(this.cs, e.at)
          if (s) s.texture = c && c.t === e.terrain ? this.tileTex(c) : tileTexture(e.terrain, c?.deco ?? 0)
          const shattered = e.terrain === "floor" && this.tileShown.get(key(e.at)) === "rock"
          if (shattered) {
            this.planetFx(e.at, c?.deco ?? 0)
            this.quake(e.at, 2, 95, 5, 350)
          }
          this.tileShown.set(key(e.at), e.terrain)
          this.drawCellStats()
          if (!shattered) audio.play(e.terrain === "floor" ? "bump" : "blast")
        })
      case "spawn":
        return new Sequence([
          safeLambda(() => {
            const u = this.cs.enemies.find((x) => x.id === e.id) ?? this.cs.allies?.find((x) => x.id === e.id)
            if (!u || this.views.has(e.id)) return
            const v = this.makeView(u)
            v.c.alpha = 0
            audio.play("summon")
          }),
          tween(e.edge ? 420 : 200, (k) => {
            const v = this.views.get(e.id)
            if (!v) return
            v.c.alpha = Math.min(1, k * (e.edge ? 2 : 1))
            if (!e.edge) return
            const p = this.px(v.pos)
            const dx = p.x - BOARD_W / 2
            const dy = p.y - (8 * RS + CH) / 2
            const far = (90 * (1 - k)) / (Math.hypot(dx, dy) || 1)
            v.c.position.set(p.x + dx * far, p.y + dy * far)
          }),
        ])
      case "curse": {
        const from = this.views.get(e.id)
        const to = this.views.get(e.to)
        if (!from || !to) return null
        const g = new Graphics()
        return new Sequence([
          safeLambda(() => {
            audio.play("curse")
            this.fx.addChild(g)
          }),
          tween(240, (k) => {
            g.clear()
            const n = 10
            for (let i = 0; i <= n; i++) {
              const x = from.c.x + ((to.c.x - from.c.x) * i) / n + (Math.random() - 0.5) * 6
              const y = from.c.y + ((to.c.y - from.c.y) * i) / n + (Math.random() - 0.5) * 6
              if (i / n <= k) g.rect(x - 2, y - 2, 4, 4).fill({ color: PAPER })
            }
          }, linear),
          safeLambda(() => g.destroy()),
        ])
      }
      case "decrypt": {
        const v = this.views.get(e.id)
        if (!v) return null
        return safeLambda(() => this.floatText({ x: v.c.x, y: v.c.y }, "!", palette.accent, 22))
      }
      case "text":
        return new Sequence([safeLambda(() => {
          const s = loc(e.text)
          if (/^\+\d+ (éclats|shards)/.test(s)) {
            if (!this.measureSkip) audio.play("coin")
            this.measureSkip = false
          }
          this.floatText(this.px(e.at), s, palette.accent, 15)
        }), new Wait(120)])
      case "passive":
        return new Sequence([safeLambda(() => this.passiveFx(e.uid, e.n)), new Wait(140)])
      case "synergy":
        return new Sequence([safeLambda(() => this.synergyBanner(e.a, e.b, e.name[lang], e.desc[lang])), new Wait(220)])
      case "loot":
        return new Sequence([safeLambda(() => this.lootFly(e.at, e.res, e.n, e.name[lang])), new Wait(120)])
      case "draw":
      case "played":
        return null
      case "cellHit": {
        const p = this.px(e.at)
        const s = this.tileSprites.get(key(e.at))
        return new Sequence([
          safeLambda(() => {
            audio.play("hit")
            this.floatText(p, `-${e.amount}`, PAPER, this.dmgSize(e.amount), { pop: true })
          }),
          tween(160, (k) => {
            if (s && !s.destroyed) s.x = p.x + Math.sin(k * Math.PI * 4) * 3 * (1 - k)
          }),
          safeLambda(() => {
            if (s && !s.destroyed) s.x = p.x
            this.drawCellStats()
          }),
        ])
      }
      case "phase":
        return new Sequence([
          safeLambda(() => {
            audio.play("turn")
            if (e.side === "player") {
              this.syncUnits()
              this.refresh()
            } else {
              for (const ch of this.overlays.removeChildren()) ch.destroy()
              for (const ch of this.intents.removeChildren()) ch.destroy({ children: true })
            }
            this.banner(e.side === "enemy" ? t("enemyTurn") : t("yourTurn"))
          }),
          new Wait(e.side === "enemy" ? 380 : 260),
        ])
      case "corrupt":
        return safeLambda(() => {
          audio.play("glitch")
          triggerGlitch(0.8, 300)
        })
      case "gauge":
        return safeLambda(() => (audio.play("tick"), this.clockGauge(e.n)))
      case "timeout":
        return new Sequence([safeLambda(() => (audio.play("timeout"), this.clockTimeout())), new Wait(90)])
    }
  }

  private shake(px: number): void {
    const r = this.root
    this.spawn(
      new Sequence([
        tween(180, (k) => {
          r.x = Math.round((Math.random() - 0.5) * px * 2 * (1 - k))
          r.y = Math.round((Math.random() - 0.5) * px * 2 * (1 - k))
        }, linear),
        safeLambda(() => r.position.set(0, 0)),
      ]),
    )
  }

  private inspectHero(u: Unit): void {
    const cs = this.cs
    const run = this.run
    const lang = getLang()
    const fr = lang === "fr"
    const mods = computeMods(run)
    const lines: InspectLine[] = []
    const row = (t2: string, color = PAPER, size = 16) => lines.push({ text: t2, color, size })

    const maxE = 3 + mods.maxEnergy
    row(`${t("hp")} ${u.hp}/${u.maxHp}${u.block ? ` · ◆ ${u.block}` : ""} · ${fr ? "Énergie" : "Energy"} ${cs.energy}/${maxE} · ${fr ? "Déplacements" : "Moves"} ${cs.freeMoves}${run.corruption ? ` · ${fr ? "Corruption" : "Corruption"} ${run.corruption}` : ""}`, PAPER, 17)

    const status: string[] = []
    if (u.burn) status.push(fr ? `Brûlure ${u.burn} : ${u.burn} dégâts à la fin de ton tour, puis -1.` : `Burn ${u.burn}: ${u.burn} damage at the end of your turn, then -1.`)
    if (u.fracture) status.push(fr ? `Fracture ${u.fracture} : +${u.fracture} dégâts sur chaque coup reçu.` : `Fracture ${u.fracture}: +${u.fracture} damage from every hit taken.`)
    if (u.stun) status.push(fr ? `Étourdi (${u.stun})` : `Stunned (${u.stun})`)
    if (cs.protect) status.push(fr ? `Protection ${cs.protect} : annule les ${cs.protect} prochaines instances de dégâts subis.` : `Protection ${cs.protect}: cancels the next ${cs.protect} instances of damage taken.`)
    if (cs.spikes) status.push(fr ? `Charge réactive ${cs.spikes} : le prochain ennemi qui te frappe au corps à corps subit ${cs.spikes}, puis la charge est consommée.` : `Reactive Charge ${cs.spikes}: the next enemy that hits you in melee takes ${cs.spikes}, then the charge is used up.`)
    const chipRow = (label: string, xs: string[]) => xs.length && lines.push({ text: label, color: palette.accent, size: 15, chips: xs.map((x) => tip(x)) })
    chipRow(fr ? "Statuts :" : "Statuses:", status)

    const buffs: string[] = []
    if (cs.empower) buffs.push(fr ? `Puissance ${cs.empower} : +${cs.empower} sur ta prochaine carte de dégâts ou d'Armure.` : `Power ${cs.empower}: +${cs.empower} on your next damage or Block card.`)
    if (cs.absorb) buffs.push(fr ? `Absorption ${cs.absorb} : +${cs.absorb} dégâts sur toutes tes attaques ce combat.` : `Absorb ${cs.absorb}: +${cs.absorb} damage on all your attacks this combat.`)
    if (cs.escalation) buffs.push(fr ? `Escalade : prochaine Escalade +${3 * cs.escalation}.` : `Escalation: next Escalation +${3 * cs.escalation}.`)
    if (cs.keepBlock) buffs.push(fr ? "Rémanence : ton Armure sera conservée au prochain tour." : "Persistence: your Block will be kept next turn.")
    if (mods.lowHpAttack && u.hp <= u.maxHp / 2) buffs.push(fr ? `Rage : +${mods.lowHpAttack} dégâts par coup (PV sous la moitié).` : `Rage: +${mods.lowHpAttack} damage per hit (below half HP).`)
    chipRow(fr ? "Bonus :" : "Bonuses:", buffs)

    const res: string[] = []
    if (cs.charge) res.push(fr ? `Charges ${cs.charge}/3 : chaque carte Ionique en ajoute 1 ; à 3, n'importe quelle attaque qui touche déclenche une Surcharge (Chaîne d'éclairs : ${BALANCE.surge} dégâts à ses cibles et aux ennemis collés à toi, propagée à chaque ennemi collé à un ennemi touché, tous en même temps) et consomme 3 Charges.` : `Charges ${cs.charge}/3: every Ionics card adds 1; at 3, any attack that hits triggers an Overcharge (Chain lightning: ${BALANCE.surge} damage to its targets and enemies next to you, spreading to every enemy next to a hit enemy, all at once) and spends 3 Charges.`)
    if (cs.focus) res.push(fr ? `Focalisation : prochain Rayon +${cs.focus.dmg} de puissance, premier rebond doublé.` : `Focus: next Beam +${cs.focus.dmg} power, first bounce doubled.`)
    if (cs.observed) res.push(fr ? "Observation : prochaine mesure quantique sur Haut." : "Observe: next quantum measurement lands Up.")
    if (cs.cloak) res.push(fr ? "Camouflé : les ennemis visent ta dernière position connue." : "Cloaked: enemies aim at your last known position.")
    chipRow(fr ? "Ressources :" : "Resources:", res)

    const next: string[] = []
    if (cs.storedEnergy) next.push(fr ? `+${cs.storedEnergy} Énergie` : `+${cs.storedEnergy} Energy`)
    if (cs.bonusDraw) next.push(fr ? `pioche +${cs.bonusDraw}` : `draw +${cs.bonusDraw}`)
    if (cs.keepEnergy) next.push(fr ? "Énergie non dépensée conservée" : "unspent Energy kept")
    if (cs.storedMoves) next.push(fr ? `+${cs.storedMoves} déplacement(s)` : `+${cs.storedMoves} move(s)`)
    if (next.length) row((fr ? "Prochain tour : " : "Next turn: ") + next.join(", "), PAPER, 15)
    const every = retargetEvery(cs)
    const chainN = cs.chainSet?.length ?? 0
    const asp = Object.keys(cs.turnAspects ?? {})
    lines.push({
      text: fr ? "Ce tour :" : "This turn:",
      color: palette.accent,
      size: 15,
      chips: [
        tip(KEYWORDS.timeout[lang], `${fr ? "Jauge" : "Gauge"} ${(cs.moveCount ?? 0) % every}/${every}`),
        tip(fr ? "Chaîne : chaque type de réaction différent déclenché ce tour (élimination, contagion, déplacement…) compte. 3 : +1 Puissance · 5 : pioche 1 · 7 : +1 Énergie." : "Chain: every different kind of reaction triggered this turn (kill, contagion, displacement…) counts. 3: +1 Power · 5: draw 1 · 7: +1 Energy.", `${fr ? "Chaîne" : "Chain"} ×${chainN}`),
        ...(asp.length ? [tip(`${fr ? "Lignées jouées" : "Lineages played"} : ${asp.map((a) => aspectName(a, lang)).join(", ")}${cs.harmony ? (fr ? " · Harmonie ✓" : " · Harmony ✓") : ""}${cs.devotion ? (fr ? " · Dévotion ✓" : " · Devotion ✓") : ""}.`, `${fr ? "Lignées" : "Lineages"} ${asp.length}`)] : []),
      ],
    })

    if (run.aspects.length) {
      lines.push({ text: fr ? "Lignées :" : "Lineages:", color: palette.accent, size: 15, chips: run.aspects.map((a) => ({ label: aspectName(a, lang), act: () => inspectAspect(a) })) })
      const hy = pairSynergies(run.aspects)
      if (hy.length) lines.push({ text: fr ? "Synergies :" : "Synergies:", color: palette.accent, size: 15, chips: hy.map((s) => ({ label: s.name[lang], act: () => inspect(s.name[lang], synergyText(s, (a) => aspectName(a, lang), lang).split("\n"), { stack: true }) })) })
    }

    if (run.mutations?.length) lines.push({ text: "Mutations :", color: palette.accent, size: 15, chips: run.mutations.map((m) => ({ label: m.name[lang], act: () => inspect(m.name[lang], mutationText(m, lang), { stack: true }) })) })

    const bottom = inspect(loc(run.heroName), lines, { icon: heroTexture(run.heroSprite, run.aspects) })
    this.inspectCell(u.pos, bottom + 6)
  }

  private inspectHex(h: Hex | null): void {
    if (!h) return
    const cs = this.cs
    const lang = getLang()
    const u = seenUnitAt(cs, h)
    const cell = cellAt(cs, h)
    if (u && u.side === "ally" && u.auto) {
      const p = (u.power ?? 0) + computeMods(this.run).automatonPower + (u.lvl ?? 1) - 1
      const bottom = inspect(`${AUTO[u.auto].name[lang]} ${"★".repeat(u.lvl ?? 1)}`, [`${t("hp")} ${u.hp}/${u.maxHp}${u.block ? ` · ◆${u.block}` : ""}`, { text: AUTO[u.auto].desc[lang].replace(/\{n\}/g, String(p)), color: palette.accent }, { text: "", chips: [...(tunable(u.auto) ? [tip(autoDesc(u.auto, p, lang, u.lvl ?? 1).replace(/^[\s\S]*?\s(Accordage|Tuning)/, "$1"), `${lang === "fr" ? "Accordage" : "Tuning"} ${u.lvl ?? 1}/${MAX_AUTO_LEVEL}`)] : []), tip(KEYWORDS.automaton[lang])] }], { icon: automatonTexture(u.auto), iconScale: 3 })
      this.inspectCell(h, bottom + 6)
      return
    }
    if (u && u.side === "hero") {
      this.inspectHero(u)
      return
    }
    if (u) {
      const sp = speciesOf(cs, u)!
      const idx = cs.enemies.indexOf(u) + 1
      const lines: InspectLine[] = []
      lines.push({ text: `${t("hp")} ${u.hp}/${u.maxHp}`, size: 17 })
      const kw = (k: string, n?: number) => {
        const full = KEYWORDS[k][lang]
        const i = full.indexOf(":")
        const name = full.slice(0, i).trim().replace(/\s*X$/, "")
        return tip(`${name} : ${full.slice(i + 1).trim()}`, n === undefined ? name : `${name} ${n}`)
      }
      const st: InspectChip[] = []
      if (u.block) st.push(kw("block", u.block))
      if (u.burn) st.push(kw("burn", u.burn))
      if (u.fracture) st.push(kw("fracture", u.fracture))
      if (u.chill) st.push(kw("chill", u.chill))
      if (u.bleed) st.push(kw("bleed", u.bleed))
      if (u.corrode) st.push(kw("acid", u.corrode))
      if (u.lockon) st.push(kw("lockon", u.lockon))
      if (u.snare) st.push(kw("snare"))
      if (u.stun > 0) st.push(kw("stun"))
      if (u.hijack) st.push(kw("hijack", u.hijack))
      if (st.length) lines.push({ text: lang === "fr" ? "Statuts :" : "Statuses:", color: palette.accent, size: 15, chips: st })
      if (u.stun > 0) lines.push({ text: t("stunnedLabel"), color: palette.accent })
      else if (isJammed(cs, u)) lines.push({ text: t("hidden"), color: palette.accent })
      else for (const it of u.intents) lines.push({ text: intentText(it as Intent, lang), color: palette.accent })
      if (sp.traits.includes("thorns")) {
        const th = thornsHit(cs, u)
        const guns = pointDefense(cs, u)
        const sum = th.parts.length > 1 ? ` (${th.parts.map((p) => p[lang]).join(" + ")})` : ""
        if (!guns) lines.push({ text: lang === "fr" ? "Défense rapprochée : plus aucune tourelle." : "Point Defense: no turret left.", size: 15, color: 0xa9a59b })
        else         lines.push({ text: lang === "fr" ? `Défense rapprochée ${guns} : riposte de ${th.total} dégâts${sum} si tu frappes depuis une case voisine, puis tombe à ${Math.floor(guns / 2)}.` : `Point Defense ${guns}: ${th.total} return damage${sum} if you hit from a neighbouring cell, then drops to ${Math.floor(guns / 2)}.`, color: palette.accent })
      }
      lines.push({ text: t("order", { n: idx }), size: 14, color: 0xa9a59b })
      const kit: InspectChip[] = [...sp.behaviors.map((b) => tip(BEHAVIOR[b][lang])), ...sp.traits.map((tr) => tip(`${TRAIT[tr].name[lang]} : ${TRAIT[tr].desc[lang]}`))]
      if (sp.tier === "boss") {
        if (sp.mech) kit.push(tip(BOSS_MECH[sp.mech].desc[lang], (lang === "fr" ? "Énigme : " : "Puzzle: ") + BOSS_MECH[sp.mech].name[lang]))
        kit.push(tip(KEYWORDS.bossKit[lang].replace("{c}", String(BALANCE.bossCarapace[this.run.act] ?? 0))))
        if (!sp.traits.includes("flying") && sp.mech !== "abyss") kit.push(tip(KEYWORDS.bossEdge[lang]))
      }
      lines.push({ text: "", chips: kit })
      if (sp.traits.includes("mirage")) lines.push({ text: t("illusionHint"), size: 14, color: 0xa9a59b })
      if (sp.tier === "boss") {
        if (sp.mech) {
          const state =
            sp.mech === "cores"
              ? (lang === "fr" ? `Noyaux restants : ${cs.enemies.filter((e) => e.core).length}` : `Cores left: ${cs.enemies.filter((e) => e.core).length}`)
              : sp.mech === "mirror"
                ? mirrorReflecting(cs) ? (lang === "fr" ? "Reflet actif ce tour." : "Reflecting this turn.") : lang === "fr" ? "Ouvert ce tour : +25 % de dégâts." : "Open this turn: +25% damage."
                : sp.mech === "cataclysm"
                  ? (lang === "fr" ? `Cataclysme dans ${u.cata ?? 3} tour(s). Concentration : ${cs.bossBurst ?? 0}/${focusThreshold(u)} dégâts ce tour.` : `Cataclysm in ${u.cata ?? 3} turn(s). Focus: ${cs.bossBurst ?? 0}/${focusThreshold(u)} damage this turn.`)
                  : sp.mech === "clockmaker"
                    ? (lang === "fr" ? `Rembobinage à la fin du tour ${Math.ceil(cs.turn / 4) * 4}.` : `Rewind at the end of turn ${Math.ceil(cs.turn / 4) * 4}.`)
                    : sp.mech === "swarm"
                      ? (lang === "fr" ? `Fragments restants : ${cs.enemies.filter((e) => e.swarm).length}.` : `Fragments left: ${cs.enemies.filter((e) => e.swarm).length}.`)
                      : sp.mech === "tyrant"
                        ? cs.tyrant ? (lang === "fr" ? `Lignée opprimée : ${aspectName(cs.tyrant, lang)} (+1 coût).` : `Oppressed lineage: ${aspectName(cs.tyrant, lang)} (+1 cost).`) : (lang === "fr" ? "Aucune lignée opprimée pour l'instant." : "No lineage oppressed yet.")
                        : sp.mech === "abyss"
                          ? (lang === "fr" ? `Chutes : ${u.falls ?? 0}/3. Il ne subit que 20 % des dégâts.` : `Falls: ${u.falls ?? 0}/3. It takes only 20% of damage.`)
                        : sp.mech === "collector" && cs.stolen
                          ? (lang === "fr" ? `A volé : ${cs.stolen.passive ? cs.stolen.passive.name.fr : KEYS[cs.stolen.key!].name.fr}. ${cs.turn <= 6 ? `Tue-le avant la fin du tour 6 (tour ${cs.turn}).` : "Trop tard : il le garde."}` : `Stole: ${cs.stolen.passive ? cs.stolen.passive.name.en : KEYS[cs.stolen.key!].name.en}. ${cs.turn <= 6 ? `Kill it before the end of turn 6 (turn ${cs.turn}).` : "Too late: it keeps it."}`)
                          : sp.mech === "twins" && u.struck === cs.turn && !cs.enemies.some((e) => e.id === u.twin && e.hp > 0 && e.struck === cs.turn)
                            ? (lang === "fr" ? "Frappé ce tour : il n'attaquera pas." : "Hit this turn: it will not attack.")
                            : ""
          if (state) lines.push({ text: state, size: 15, color: palette.accent })
        }
        lines.push({ text: lang === "fr" ? "Ses attaques épargnent ses alliés." : "Its attacks spare its allies.", size: 15, color: PAPER })
        if (u.stunGuard) lines.push({ text: lang === "fr" ? `Tenace : immunisé à l'étourdissement (${u.stunGuard} tours).` : `Tenacious: immune to stun (${u.stunGuard} turns).`, size: 15, color: palette.accent })
        if (u.fury) lines.push({ text: lang === "fr" ? `Furie : attaques +${u.fury}.` : `Fury: attacks +${u.fury}.`, size: 15, color: palette.accent })
      }
      const bottom = inspect(sp.name[lang], lines, { icon: speciesTexture(sp) })
      this.inspectCell(h, bottom + 6)
      return
    }
    if (cell) this.inspectCell(h)
  }

  private inspectCell(h: Hex, top?: number): void {
    const info = this.cellInfo(h)
    if (!info) return
    inspect(info.title, info.lines, { icon: info.icon, iconScale: 2, stack: top !== undefined, top })
  }

  private cellInfo(h: Hex): { title: string; lines: (string | InspectLine)[]; icon: Texture } | null {
    const cs = this.cs
    const lang = getLang()
    const cell = cellAt(cs, h)
    if (!cell) return null
    const tr = TERRAIN[cell.t]
    const danger = dangerMap(cs).get(key(h))
    const lines: (string | InspectLine)[] = [tr.desc[lang]]
    if (cell.t === "rift" && cell.pair && this.shipShownAt(cell.pair)) lines.push({ text: lang === "fr" ? "Bouché de l'autre côté : c'est un trou noir en ce moment." : "Blocked on the other side: it is a black hole right now.", color: palette.accent })
    if (cell.t === "crystal") lines.unshift(`${t("hp")} ${crystalHp(cs, h)}/${BALANCE.crystalHp}`)
    if (cell.t === "spore") lines.unshift(lang === "fr" ? `Croissance ${(cell.g ?? 0) + 1}/${BALANCE.sporeGrowth}` : `Growth ${(cell.g ?? 0) + 1}/${BALANCE.sporeGrowth}`)
    if (cell.t === "trap" && cell.store) lines.unshift(lang === "fr" ? `Stocke ${cell.store} dégâts${cell.zone ? `, zone ${cell.zone}` : ""}` : `Stores ${cell.store} damage${cell.zone ? `, area ${cell.zone}` : ""}`)
    if (cell.t === "bomb") lines.unshift(lang === "fr" ? `Explose dans ${2 - (cell.g ?? 0)} tour(s)` : `Explodes in ${2 - (cell.g ?? 0)} turn(s)`)
    const beam = pulsarThreat(cs, h)
    const mines = cs.phase === "player" ? mineThreat(cs, h) : 0
    if (danger || beam || mines) {
      const total = (danger?.dmg ?? 0) + beam + mines
      lines.push({ text: lang === "fr" ? `Menacée : ${total} dégâts au total.` : `Threatened: ${total} damage in total.`, color: palette.accent })
    }
    const immune = cs.perks?.includes("terraforming") ? (lang === "fr" ? " Toi, tu renvoies le rayon." : " You reflect the beam.") : ""
    if (beam) {
      lines.push({ text: lang === "fr" ? "▸ Pulsar (à la fin de ton tour)" : "▸ Pulsar (at the end of your turn)", color: PAPER, size: 15 })
      lines.push({ text: (lang === "fr" ? `Double rayon : ${beam} dégâts.` : `Double beam: ${beam} damage.`) + immune, color: 0xa9a59b, size: 14 })
    }
    if (mines) {
      lines.push({ text: lang === "fr" ? "▸ Mine stellaire (au prochain Timeout)" : "▸ Stellar mine (on the next Timeout)", color: PAPER, size: 15 })
      lines.push({ text: lang === "fr" ? `Explosion : ${mines} dégâts.` : `Explosion: ${mines} damage.`, color: 0xa9a59b, size: 14 })
    }
    const nextBeam = cs.phase === "player" && timing(cs) === retargetEvery(cs) - 1 ? pulsarThreat(cs, h, 1) : 0
    if (nextBeam) {
      lines.push({ text: lang === "fr" ? "▸ Pulsar (après le prochain Timeout)" : "▸ Pulsar (after the next Timeout)", color: PAPER, size: 15 })
      lines.push({ text: (lang === "fr" ? `En tournant, il visera cette case : ${nextBeam} dégâts.` : `Once turned, it will aim at this cell: ${nextBeam} damage.`) + immune, color: 0xa9a59b, size: 14 })
    }
    cs.enemies.forEach((u, idx) => {
      if (u.stun > 0 || isJammed(cs, u)) return
      for (const it of u.intents) {
        const area = intentArea(cs, u, it)
        const sp = speciesOf(cs, u)
        const name = sp ? sp.name[lang] : "?"
        if (!area.cells.some((c) => eq(c, h))) {
          if (!area.path.some((c) => eq(c, h))) continue
          const hole = isDeadlyHole(cs, h, u)
          const wall = !hole && isObstacle(cs, h)
          const bump = BUMP_DMG + computeMods(this.run).bumpBonus
          const shared = unitAt(cs, h) ? (lang === "fr" ? " chacun" : " each") : ""
          const what = hole && it.k === "blink" ? (lang === "fr" ? "Va se téléporter dans ce trou noir à son tour." : "Will teleport into this black hole on its turn.") : hole && it.k === "charge" ? (lang === "fr" ? "Sa charge finira dans ce trou noir." : "Its charge will end in this black hole.") : wall && it.k === "blink" ? (lang === "fr" ? `Case occupée : sa téléportation finira en collision, ${bump} dégâts${shared}.` : `Occupied cell: its teleport will end in a collision, ${bump} damage${shared}.`) : wall && it.k === "charge" ? (lang === "fr" ? `Sa charge finira contre cet obstacle : ${bump} dégâts pour lui.` : `Its charge will end against this obstacle: ${bump} damage to it.`) : it.k === "blink" ? (lang === "fr" ? "Va se téléporter sur cette case à son tour." : "Will teleport to this cell on its turn.") : it.k === "charge" ? (lang === "fr" ? "Sa charge passe par cette case." : "Its charge goes through this cell.") : lang === "fr" ? "Son tir passe par cette case." : "Its shot goes through this cell."
          lines.push({ text: `▸ ${name} (${lang === "fr" ? "agit en" : "acts"} ${idx + 1}${lang === "fr" ? "e" : ""})`, color: PAPER, size: 15 })
          lines.push({ text: what, color: 0xa9a59b, size: 14 })
          continue
        }
        const zone = area.cells.length > 1 ? (lang === "fr" ? ` — zone de ${area.cells.length} cases` : ` — ${area.cells.length}-cell area`) : ""
        lines.push({ text: `▸ ${name} (${lang === "fr" ? "agit en" : "acts"} ${idx + 1}${lang === "fr" ? "e" : ""})${zone}${area.tracking ? (lang === "fr" ? ", te suit" : ", tracks you") : ""}`, color: PAPER, size: 15 })
        lines.push({ text: intentText(it, lang), color: 0xa9a59b, size: 14 })
      }
    })
    return { title: tr.name[lang], lines, icon: tileTexture(cell.t, cell.deco) }
  }
}

function cardTextShort(card: Card, mods: ReturnType<typeof computeMods>): string {
  return cardText(card, getLang(), mods)
}

const BAND_W = 42

function statBand(items: [string, number, boolean][], max = 1): Container {
  const band = new Container()
  let x = 0
  for (const [g, n, accent] of items) {
    const chip = statChip(g, n, accent)
    chip.x = x
    band.addChild(chip)
    x += chip.width + 1
  }
  const w = x - 1
  const k = Math.min(max, w > BAND_W ? BAND_W / w : 1)
  band.scale.set(k)
  band.x = -(w * k) / 2
  return band
}

function statChip(glyphName: string, n: number, mech: boolean): Container {
  const c = new Container()
  const g = new Graphics()
  const ic = sprite(glyphTexture(glyphName, mech ? "mech" : "paper"), 1, 0, 0.5)
  ic.position.set(2, 0)
  const tt = txt(String(n), { size: 13, ay: 0.5, color: PAPER })
  tt.position.set(ic.width + 3, -1)
  const w = ic.width + tt.width + 5
  g.rect(0, -6, w, 12).fill({ color: INK, alpha: 0.9 })
  g.rect(0, -6, w, 12).stroke({ color: mech ? MECH : PAPER, width: 1 })
  c.addChild(g, ic, tt)
  return c
}
