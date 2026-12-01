import { showCombatLog, showVessel } from "../ui/vessel"
import { itemLabel, scrollPanel, showCodex } from "../ui/codex"
import { allPacks, nextPack, type Pack, revealCost } from "../game/unlocks"
import { DEPTH_MODS, depthLines, MAX_DEPTH } from "../game/depth"
import { Container, Graphics, Rectangle, Sprite } from "pixi.js"
import { audio } from "../engine/audio"
import { getLang, loc, t, tFor } from "../engine/i18n"
import { Sequence, Wait } from "@ghom/booyah"
import { Scene, press, triggerGlitch, tween, safeLambda } from "../engine/pixi"
import { buzz } from "../engine/haptics"
import { Rng, seedFrom } from "../engine/rng"
import { G, W, persist } from "../engine/services"
import { recordRun, UNLOCKS, unlockedAspects, unlockedFamilies } from "../game/meta"
import { accentHue, chooseHero, newRun, rerollHero } from "../game/run"
import { ASPECT_PERK, aspectName, cardText, relicText } from "../game/text"
import { computeMods } from "../game/mods"
import type { Aspect, Card, HeroDef, Legacy, Loc } from "../game/types"
import { generateHero } from "../gen/heroes"
import { INK, PAPER, SHADOW, palette, setAccentHue } from "../gfx/palette"
import { heroTexture, potionTex, relicTex, speciesTexture } from "../gfx/sprites"
import { enemyName } from "../gen/lexicon"
import { abandonRun, inspectRelic, showDeck, showMenu } from "../ui/hud"
import { aspectChip, box, button, cardView, CARD_H, CARD_W, inspect, inspectCard, sprite, TALL_H, txt } from "../ui/kit"
import { inspectConsumable } from "./map"

export function applyRunAccent(): void {
  if (G.run && G.run.screen !== "heroSelect") setAccentHue(accentHue(G.run))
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

const PARADE_BEH = ["brute", "archer", "mortar", "charger", "hexer", "summoner", "guardian", "kamikaze", "harpooner", "shover", "leech", "blinker", "pyro", "healer"]
const PARADE_TR = ["shielded", "veiled", "flying", "mirage", "thorns", "heavy", "swift", "explosive", "regen", "splitting", "berserk", "pyrophore"]

interface ParadeSlot {
  c: Container
  body: Sprite
  label: ReturnType<typeof txt>
  x: number
  y: number
  phase: "in" | "idle" | "out" | "wait"
  t0: number
  dur: number
  from: number
  glitchUntil: number
  nextGlitch: number
  spec: { sprite: number; body: number; tier: string; behaviors: string[]; traits: string[] }
}

function rollSpec(rng: Rng): ParadeSlot["spec"] {
  const r = rng.next()
  const tier = r < 0.12 ? "boss" : r < 0.35 ? "elite" : r < 0.45 ? "minion" : "normal"
  const behaviors = [rng.pick(PARADE_BEH)]
  if (tier === "boss" || rng.chance(0.25)) behaviors.push(rng.pick(PARADE_BEH.filter((b) => b !== behaviors[0])))
  const nt = tier === "minion" ? 0 : tier === "boss" ? rng.int(1, 3) : tier === "elite" ? rng.int(1, 2) : rng.int(0, 1)
  const traits = rng.sample(PARADE_TR, nt)
  return { sprite: Math.floor(rng.next() * 2 ** 31), body: rng.int(0, 8), tier, behaviors, traits }
}

export class TitleScene extends Scene {
  private armed = false
  private floaters: Sprite[] = []
  private parade: ParadeSlot[] = []
  private paradeRng = new Rng(Math.floor(Math.random() * 2 ** 31))

  build(): void {
    setAccentHue((Date.now() / 60000) % 1)
    starfield(this.root, 70)
    this.floaters = []
    for (let i = 0; i < 4; i++) {
      const s = sprite(speciesTexture(rollSpec(this.paradeRng)), 3)
      s.anchor.set(0.5)
      s.alpha = 0.1
      s.position.set(30 + i * 100, G.H * 0.08 + (i % 2) * G.H * 0.62)
      this.root.addChild(s)
      this.floaters.push(s)
    }
    this.parade = []
    const subY = G.H * 0.2 + 56
    const lane = subY + (G.H * 0.46 - subY) * 0.7
    const scale = Math.max(2, Math.min(4, (lane - subY - 26) / 22))
    const n = 3
    for (let i = 0; i < n; i++) {
      const c = new Container()
      const body = sprite(speciesTexture(rollSpec(this.paradeRng)), scale)
      body.anchor.set(0.5, 1)
      const label = txt("", { size: 13, ax: 0.5, color: 0x77746c, wrap: W / 3 - 8, align: "center" })
      label.position.set(0, 4)
      c.addChild(body, label)
      c.visible = false
      this.root.addChild(c)
      const x = (W / (n + 1)) * (i + 1)
      this.parade.push({ c, body, label, x, y: lane, phase: "wait", t0: performance.now() + 300 + i * 650, dur: 0, from: 0, glitchUntil: 0, nextGlitch: 0, spec: rollSpec(this.paradeRng) })
    }
    const title = txt("ROGUEKILL", { size: 40, title: true, ax: 0.5, color: PAPER })
    title.position.set(W / 2, G.H * 0.2)
    this.root.addChild(title)
    const shadow = txt("ROGUEKILL", { size: 40, title: true, ax: 0.5, color: palette.accent })
    shadow.position.set(W / 2 + 3, G.H * 0.2 + 3)
    this.root.addChildAt(shadow, this.root.children.length - 1)
    const sub = txt(t("subtitle"), { size: 20, ax: 0.5, color: 0xa9a59b })
    sub.position.set(W / 2, G.H * 0.2 + 56)
    this.root.addChild(sub)
    let y = G.H * 0.46
    const add = (label: string, fn: () => void, accent = false, sub2?: string) => {
      const b = button(label, 250, sub2 ? 54 : 46, fn, { accent, sub: sub2 })
      b.position.set(W / 2 - 125, y)
      this.root.addChild(b)
      y += sub2 ? 64 : 56
      return b
    }
    const run = G.run && !G.run.ended ? G.run : null
    if (run) add(t("continue"), () => this.go(), true, run.heroName[getLang()] ? `${loc(run.heroName).split(",")[0]} · ${t("act", { n: run.act })}` : undefined)
    const nb = add(t("newRun"), () => {
      if (run && !this.armed) {
        this.armed = true
        ;(nb.children[1] as ReturnType<typeof txt>).text = t("abandonConfirm")
        return
      }
      if (run) abandonRun()
      this.startRun(Math.floor(Math.random() * 2 ** 31), false)
    }, !run)
    add(t("daily"), () => {
      if (run) abandonRun()
      const d = new Date()
      this.startRun(seedFrom("daily", d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()), true)
    })
    add(t("codex"), () => this.showLore())
    add(t("settings"), () => showMenu(() => {}, () => {}, () => this.rebuild()))
    const foot = txt(t("stats", { r: G.meta.runs, w: G.meta.wins, b: G.meta.bestAct }), { size: 16, ax: 0.5, color: 0x77746c })
    foot.position.set(W / 2, G.H - 28)
    this.root.addChild(foot)
  }

  protected _onTick(): void {
    super._onTick()
    const now = performance.now()
    const tm = now / 1000
    this.floaters.forEach((s, i) => {
      if (s.destroyed) return
      s.y += Math.sin(tm * 0.6 + i) * 0.15
      s.x += Math.cos(tm * 0.3 + i * 2) * 0.1
    })
    for (const p of this.parade) if (!p.c.destroyed) this.tickParade(p, now)
  }

  private tickParade(p: ParadeSlot, now: number): void {
    const rng = this.paradeRng
    const k = p.dur ? Math.min(1, (now - p.t0) / p.dur) : 1
    const ease = (x: number) => 1 - Math.pow(1 - x, 3)
    const glitching = now < p.glitchUntil
    p.body.tint = glitching && rng.chance(0.5) ? palette.accent : 0xffffff
    p.body.skew.x = glitching ? rng.float(-0.35, 0.35) : 0
    switch (p.phase) {
      case "wait":
        if (now < p.t0) return
        p.spec = rollSpec(rng)
        p.body.texture = speciesTexture(p.spec)
        p.label.text = enemyName(p.spec.behaviors, p.spec.traits, p.spec.tier, rng)[getLang()]
        p.label.style.fill = p.spec.tier === "boss" ? palette.accent : p.spec.tier === "elite" ? PAPER : 0x77746c
        p.from = rng.chance(0.5) ? -60 : W + 60
        p.phase = "in"
        p.t0 = now
        p.dur = 700
        p.c.visible = true
        p.c.alpha = 1
        p.glitchUntil = now + 180
        return
      case "in":
        p.c.position.set(p.from + (p.x - p.from) * ease(k), p.y)
        if (k >= 1) {
          p.phase = "idle"
          p.t0 = now
          p.dur = rng.int(2200, 4200)
          p.nextGlitch = now + rng.int(500, 1400)
        }
        return
      case "idle": {
        const bob = Math.sin(now / 260 + p.x) * 2
        p.c.position.set(p.x + (glitching ? rng.int(-3, 3) : 0), p.y + bob)
        p.c.alpha = glitching && rng.chance(0.3) ? 0.4 : 1
        if (now > p.nextGlitch) {
          p.glitchUntil = now + rng.int(70, 220)
          p.nextGlitch = now + rng.int(700, 1800)
          if (rng.chance(0.35)) p.body.texture = speciesTexture(rollSpec(rng))
        } else if (!glitching && p.body.texture !== speciesTexture(p.spec)) p.body.texture = speciesTexture(p.spec)
        if (k >= 1) {
          p.phase = "out"
          p.t0 = now
          p.dur = 520
          p.glitchUntil = now + 520
          p.from = rng.chance(0.5) ? -80 : W + 80
        }
        return
      }
      case "out": {
        const e = k * k
        p.c.position.set(p.x + (p.from - p.x) * e + rng.int(-4, 4), p.y)
        p.c.alpha = 1 - k
        if (rng.chance(0.4)) p.body.texture = speciesTexture(rollSpec(rng))
        if (k >= 1) {
          p.c.visible = false
          p.phase = "wait"
          p.t0 = now + rng.int(150, 700)
        }
        return
      }
    }
  }

  private startRun(seed: number, daily: boolean, legacy?: Legacy): void {
    audio.play("door")
    triggerGlitch(0.8, 250)
    G.run = newRun(seed, G.meta, daily, legacy)
    this.go()
  }

  private showLore(): void {
    showCodex("progress", (l) => {
      if (G.run && !G.run.ended) abandonRun()
      this.startRun(Math.floor(Math.random() * 2 ** 31), false, l)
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

  build(): void {
    const run = G.run!
    setAccentHue(run.hue)
    starfield(this.root, 30)
    const lang = getLang()
    const hero = run.heroChoices![0]
    const rng = new Rng(Math.floor(Math.random() * 2 ** 31))
    let fakeUid = 0
    this.fakes = Array.from({ length: 6 }, () =>
      generateHero(rng.fork(fakeUid), unlockedAspects(run.unlocked), unlockedFamilies(run.unlocked), () => `f${fakeUid++}`, run.unlocked.includes("hero:triple"), run.cardTpls),
    )
    const pick = () => this.fakes[Math.floor(Math.random() * this.fakes.length)]
    this.slots = []
    this.start = performance.now()
    this.spinning = true

    const head = txt(t("yourVessel"), { size: 24, title: true, ax: 0.5, color: palette.accent, align: "center", wrap: W - 20 })
    head.position.set(W / 2, 10)
    this.root.addChild(head)
    const tallCards = G.H >= 720
    const cardH = tallCards ? TALL_H : CARD_H
    const extra = Math.max(0, G.H - 600 - (tallCards ? TALL_H - CARD_H : 0))
    const gap = Math.min(26, Math.floor(extra / 6))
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

    const frame = box(110, 96, { border: SHADOW })
    frame.position.set(W / 2 - 55, y)
    this.root.addChild(frame)
    const spriteSlot = slot(W / 2, y + 48, 450, (c) => c.addChild(sprite(heroTexture(pick().sprite, pick().aspects), 5)), (c) => c.addChild(sprite(heroTexture(hero.sprite, hero.aspects), 5)))
    press(spriteSlot, { tap: () => this.spinning && this.skip(), long: () => showDeck(hero.deck, `${loc(hero.name)} — ${t("deck")}`) })
    y += 96 + 6 + gap

    slot(W / 2, y, 750, (c) => c.addChild(txt(pick().name[lang], { size: 20, ax: 0.5, align: "center", wrap: W - 20, color: SHADOW + 0x444444 })), (c) => c.addChild(txt(hero.name[lang], { size: 20, ax: 0.5, align: "center", wrap: W - 20, color: palette.accent })))
    y += 26 + gap

    const statLine = (h: HeroDef) => `${t("hp")} ${h.maxHp} · ${h.aspects.map((a) => aspectName(a, lang)).join(" / ")}`
    slot(W / 2, y, 1000, (c) => c.addChild(txt(statLine(pick()), { size: 18, ax: 0.5, color: 0x77746c })), (c) => {
      const row = new Container()
      const hpT = txt(`${t("hp")} ${hero.maxHp}`, { size: 18, ay: 0 })
      row.addChild(hpT)
      let x = hpT.width + 8
      for (const a of hero.aspects) {
        const chip = aspectChip(a, undefined, 17)
        chip.position.set(x, 0)
        row.addChild(chip)
        x += chip.width + 6
      }
      row.x = -x / 2
      c.addChild(row)
    })
    y += 26 + gap

    const passiveH = (() => {
      const probe = txt(relicText(hero.passive, lang), { size: 16, wrap: W - 76, lineHeight: 14 })
      const hh = Math.max(50, 19 + probe.height + 7)
      probe.destroy()
      return hh
    })()
    const passiveRow = (h: HeroDef, dim: boolean) => {
      const row = new Container()
      row.addChild(box(W - 20, passiveH, { border: dim ? SHADOW : PAPER }))
      const ic = sprite(relicTex(h.passive), 2.5, 0.5, 0.5)
      ic.position.set(24, passiveH / 2)
      if (dim) ic.alpha = 0.4
      row.addChild(ic)
      const head2 = txt(t("passive"), { size: 14, color: dim ? SHADOW : palette.accent })
      head2.position.set(46, 4)
      row.addChild(head2)
      const tt = txt(relicText(h.passive, lang), { size: 16, wrap: W - 76, lineHeight: 14, color: dim ? 0x77746c : PAPER })
      tt.position.set(46, 19)
      row.addChild(tt)
      return row
    }
    const passiveSlot = slot(10, y, 1300, (c) => c.addChild(passiveRow(pick(), true)), (c) => c.addChild(passiveRow(hero, false)))
    press(passiveSlot, { long: () => inspectRelic(hero.passive), tap: () => (this.spinning ? this.skip() : inspectRelic(hero.passive)) })
    y += passiveH + 6 + gap

    const consRow = (h: HeroDef, dim: boolean) => {
      const row = new Container()
      if (h.consumable) {
        const ic = sprite(potionTex(h.consumable), 2, 0, 0.5)
        ic.position.set(14, 11)
        if (dim) ic.alpha = 0.4
        row.addChild(ic)
        const tt = txt(`${h.consumable.name[lang]} — ${cardText(h.consumable.card, lang)}`, { size: 15, ay: 0.5, wrap: W - 60, color: dim ? 0x77746c : PAPER })
        tt.position.set(40, 11)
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
    y += 24 + gap

    const groups = groupDeck(hero.deck)
    const dh = txt(`${t("deck")} (${hero.deck.length})`, { size: 16, color: 0xa9a59b })
    dh.position.set(10, y)
    this.root.addChild(dh)
    y += 20
    const n = groups.length
    const scale = Math.min(1, (W - 12) / (n * CARD_W + (n - 1) * 6))
    const cw = CARD_W * scale
    const x0 = (W - (n * cw + (n - 1) * 6)) / 2
    const mods = computeMods(run)
    groups.forEach((g, i) => {
      const fakeCard = () => {
        const fh = pick()
        return fh.deck[Math.floor(Math.random() * fh.deck.length)]
      }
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
      const cs = slot(x0 + i * (cw + 6), y, 1800 + i * 220, (c) => draw(c, fakeCard(), 1, true), (c) => draw(c, g.card, g.count, false))
      press(cs, { long: () => inspectCard(g.card, mods), tap: () => (this.spinning ? this.skip() : inspectCard(g.card, mods)) })
    })

    const reroll = button(t("reroll"), 150, 48, () => {
      if (this.spinning) return this.skip()
      rerollHero(run)
      persist()
      audio.play("glitch")
      triggerGlitch(0.7, 220)
      this.rebuild()
    })
    reroll.position.set(10, G.H - 60)
    this.root.addChild(reroll)
    const home = button("‹", 40, 36, () => {
      if (this.spinning) return this.skip()
      audio.play("ui")
      G.run = null
      persist()
      this.go("title")
    })
    home.position.set(8, 8)
    this.root.addChild(home)
    const maxD = G.meta.maxDepth ?? 0
    if (maxD > 0) {
      const chosen = Math.min(maxD, G.meta.depth ?? 0)
      run.depth = chosen
      const row = new Container()
      const label = txt(chosen ? t("depth", { n: chosen }) : t("depthNone"), { size: 18, ax: 0.5, ay: 0.5, color: chosen ? palette.accent : PAPER })
      label.position.set(W / 2, 16)
      const set = (d: number) => {
        G.meta.depth = Math.max(0, Math.min(maxD, d))
        persist()
        audio.play("ui")
        this.rebuild()
      }
      const minus = button("‹", 44, 32, () => set(chosen - 1), { size: 20, disabled: chosen <= 0 })
      minus.position.set(W / 2 - 120, 0)
      const plus = button("›", 44, 32, () => set(chosen + 1), { size: 20, disabled: chosen >= maxD })
      plus.position.set(W / 2 + 76, 0)
      const hit = new Container()
      hit.hitArea = new Rectangle(W / 2 - 70, 0, 140, 32)
      press(hit, { tap: () => showDepthInfo(chosen), long: () => showDepthInfo(chosen) })
      row.addChild(minus, plus, label, hit)
      row.position.set(0, G.H - 98)
      this.root.addChild(row)
    }
    const go = button(t("start"), W - 180, 48, () => {
      if (this.spinning) return this.skip()
      chooseHero(run, run.heroChoices![0])
      audio.play("door")
      triggerGlitch(0.6, 200)
      this.go()
    }, { accent: true })
    go.position.set(170, G.H - 60)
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

  private rollKey(): string {
    const run = G.run!
    return `${run.seed}:${run.heroRoll ?? 0}`
  }

  private skip(): void {
    const now = performance.now() - this.start
    for (const s of this.slots) if (!s.locked) s.lockAt = Math.min(s.lockAt, now)
  }

  protected _onTick(): void {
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
  build(): void {
    const run = G.run!
    const won = run.screen === "victory"
    if (!run.ended) {
      run.newUnlocks = recordRun(G.meta, run, won)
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
    const lines = [loc(run.heroName), t("reachedAct", { n: run.act }), t("kills", { n: run.stats.kills }), t("seed", { n: run.seed })]
    let y = G.H * 0.36 + 50
    for (const l of lines) {
      const tl = txt(l, { size: 18, ax: 0.5, align: "center", wrap: W - 30 })
      tl.position.set(W / 2, y)
      this.root.addChild(tl)
      y += tl.height + 4
    }
    void y
    if (run.log?.length) {
      const jb = button(t("showJournal"), 220, 42, () => showVessel("journal"))
      jb.position.set(W / 2 - 110, G.H - 120)
      this.root.addChild(jb)
    }
    const finalLog = run.combat?.log ?? (won ? run.lastCombatLog : undefined)
    if (finalLog?.length) {
      const cb = button(won ? t("lastCombatLog") : t("combatLog"), 220, 42, () => showCombatLog(finalLog, won ? t("lastCombatLog") : t("combatLog")))
      cb.position.set(W / 2 - 110, G.H - 172)
      this.root.addChild(cb)
    }
    const next = button(`${t("revealGo")} ›`, 220, 46, () => this.go("reveal"), { accent: true })
    next.position.set(W / 2 - 110, G.H - 66)
    this.root.addChild(next)
    void INK
  }
}

export class RevealScene extends Scene {
  build(): void {
    const run = G.run
    const lang = getLang()
    starfield(this.root, 90)
    const title = txt(t("revealTitle"), { size: 30, title: true, ax: 0.5, color: palette.accent })
    title.position.set(W / 2, 30)
    this.root.addChild(title)
    const fresh = run?.newUnlocks ?? []
    const packs = fresh.map((id) => allPacks().find((p) => p.id === id)).filter((p): p is Pack => !!p)
    const feats: { name: Loc; sub?: string }[] = fresh.map((id) => UNLOCKS.find((u) => u.id === id)).filter((u): u is (typeof UNLOCKS)[number] => !!u).map((u) => ({ name: u.name }))
    for (const id of fresh) {
      if (id.startsWith("aspect:")) {
        const a = id.slice(7) as Aspect
        feats.push({ name: { fr: tFor("revealAspect", "fr", { a: aspectName(a, "fr") }), en: tFor("revealAspect", "en", { a: aspectName(a, "en") }) }, sub: ASPECT_PERK[a][lang] })
      } else if (id.startsWith("depth:")) {
        const n = Number(id.slice(6))
        feats.push({ name: { fr: tFor("depthUnlocked", "fr", { n }), en: tFor("depthUnlocked", "en", { n }) }, sub: DEPTH_MODS[n - 1][lang] })
      } else if (id === "pantheon") feats.push({ name: { fr: tFor("revealPantheon", "fr"), en: tFor("revealPantheon", "en") }, sub: "" })
    }
    const appear: Container[] = []
    scrollPanel(this.root, 80, G.H - 130, (c) => {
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
      const nextP = nextPack(G.meta.unlocked)
      if (nextP) {
        const nl = txt(`${t("cxNext")} : ${nextP.name[lang]}`, { size: 16, color: PAPER, wrap: W - 32 })
        nl.position.set(16, y)
        c.addChild(nl)
        y += nl.height + 4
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
      if (!packs.length && !feats.length) y = txtBlock(c, y, t("revealNone"), 0xa9a59b)
      for (const f of feats) {
        const box1 = new Container()
        const head = txt(f.sub !== undefined || f.name[lang].includes(":") ? f.name[lang] : `${t("revealFeat")} ${f.name[lang]}`, { size: 18, color: palette.accent, wrap: W - 48 })
        head.position.set(10, 8)
        let bh = head.height + 16
        box1.addChild(head)
        if (f.sub) {
          const st = txt(f.sub, { size: 15, color: PAPER, wrap: W - 52, lineHeight: 14 })
          st.position.set(10, head.height + 10)
          box1.addChild(st)
          bh += st.height + 4
        }
        box1.addChildAt(box(W - 32, bh, { border: palette.accent }), 0)
        box1.position.set(16, y)
        c.addChild(box1)
        appear.push(box1)
        y += bh + 8
      }
      for (const p of packs) {
        const card = new Container()
        const head = txt(`${t("revealNew")} ${p.name[lang]}`, { size: 19, color: palette.accent, wrap: W - 48 })
        head.position.set(10, 8)
        card.addChild(head)
        let hh = 8 + head.height + 4
        for (const id of p.items) {
          const it = txt("• " + itemLabel(id, lang), { size: 15, color: PAPER, wrap: W - 56, lineHeight: 14 })
          it.position.set(14, hh)
          card.addChild(it)
          hh += it.height + 2
        }
        hh += 8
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
            audio.play(i >= appear.length - packs.length - feats.length ? "reward" : "ui")
            if (i >= appear.length - packs.length) triggerGlitch(0.5, 200)
          }),
          tween(260, (k) => {
            if (a.destroyed) return
            a.alpha = k
            a.x = x0 + (1 - k) * 24
          }),
        ]),
      )
    })
    const again = button(t("newRun"), 220, 46, () => {
      G.run = newRun(Math.floor(Math.random() * 2 ** 31), G.meta)
      this.go()
    }, { accent: true })
    again.position.set(W / 2 - 110, G.H - 120)
    this.root.addChild(again)
    const codexB = button(t("codex"), 106, 42, () =>
      showCodex("progress", (l) => {
        G.run = newRun(Math.floor(Math.random() * 2 ** 31), G.meta, false, l)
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
