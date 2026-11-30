import { Container, Graphics, Sprite } from "pixi.js"
import { audio } from "../engine/audio"
import { getLang, loc, t } from "../engine/i18n"
import { Scene, press, triggerGlitch } from "../engine/pixi"
import { seedFrom } from "../engine/rng"
import { G, W, persist } from "../engine/services"
import { recordRun, UNLOCKS, unlockedAspects } from "../game/meta"
import { accentHue, chooseHero, newRun } from "../game/run"
import { ASPECT_DESC, aspectName, cardText, relicText } from "../game/text"
import type { HeroDef } from "../game/types"
import { INK, PAPER, SHADOW, palette, setAccentHue } from "../gfx/palette"
import { creatureTexture, relicTexture } from "../gfx/sprites"
import { abandonRun, showDeck, showMenu } from "../ui/hud"
import { box, button, inspect, sprite, txt } from "../ui/kit"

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

export class TitleScene extends Scene {
  private armed = false
  private floaters: Sprite[] = []

  build(): void {
    setAccentHue((Date.now() / 60000) % 1)
    starfield(this.root, 70)
    const seedBase = Math.floor(Date.now() / 3600000)
    for (let i = 0; i < 5; i++) {
      const s = sprite(creatureTexture(seedFrom(seedBase, i), i === 2 ? 16 : 12, i, i === 2 ? "boss" : "enemy"), i === 2 ? 4 : 3)
      s.alpha = 0.18
      s.position.set(40 + i * 70, 120 + (i % 2) * 70)
      this.root.addChild(s)
      this.floaters.push(s)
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
    const tm = performance.now() / 1000
    this.floaters.forEach((s, i) => {
      s.y += Math.sin(tm * 0.6 + i) * 0.15
      s.x += Math.cos(tm * 0.3 + i * 2) * 0.1
    })
  }

  private startRun(seed: number, daily: boolean): void {
    audio.play("door")
    triggerGlitch(0.8, 250)
    G.run = newRun(seed, G.meta, daily)
    this.go()
  }

  private showLore(): void {
    const lang = getLang()
    const lines = UNLOCKS.map((u) => {
      const ok = G.meta.unlocked.includes(u.id)
      return { text: `${ok ? "◆" : "◇"} ${u.name[lang]} — ${ok ? t("unlocked") : u.cond[lang]}`, color: ok ? palette.accent : PAPER, size: 16 }
    })
    const asp = unlockedAspects(G.meta.unlocked).map((a) => ASPECT_DESC[a][lang]).join(" ")
    inspect(t("codex"), [...lines, { text: asp, color: 0xa9a59b, size: 15 }, { text: t("stats", { r: G.meta.runs, w: G.meta.wins, b: G.meta.bestAct }), color: 0xa9a59b, size: 15 }])
  }
}

export class HeroSelectScene extends Scene {
  private selected = -1

  build(): void {
    const run = G.run!
    setAccentHue(run.hue)
    starfield(this.root, 30)
    const head = txt(t("chooseHero"), { size: 26, title: true, ax: 0.5, color: palette.accent, align: "center", wrap: W - 20 })
    head.position.set(W / 2, 12)
    this.root.addChild(head)
    const heroes = run.heroChoices!
    const top = 12 + head.height + 10
    const avail = G.H - top - 70
    const ph = Math.min(150, Math.floor(avail / heroes.length) - 8)
    heroes.forEach((h, i) => {
      const panel = this.heroPanel(h, W - 20, ph, i === this.selected)
      panel.position.set(10, top + i * (ph + 8))
      press(panel, {
        tap: () => {
          audio.play("ui")
          this.selected = i
          this.rebuild()
        },
        long: () => showDeck(h.deck, `${h.name[getLang()]} — ${t("deck")}`),
      })
      this.root.addChild(panel)
    })
    const go = button(t("start"), 200, 48, () => {
      if (this.selected < 0) return
      chooseHero(run, heroes[this.selected])
      audio.play("door")
      triggerGlitch(0.6, 200)
      this.go()
    }, { accent: this.selected >= 0, disabled: this.selected < 0 })
    go.position.set(W / 2 - 100, G.H - 60)
    this.root.addChild(go)
  }

  private heroPanel(h: HeroDef, w: number, ph: number, sel: boolean): Container {
    const lang = getLang()
    const c = new Container()
    c.addChild(box(w, ph, { border: sel ? palette.accent : PAPER, thick: sel ? 3 : 2 }))
    const s = sprite(creatureTexture(h.sprite, 12, 1, "hero"), 4, 0.5, 0.5)
    s.position.set(36, ph / 2)
    c.addChild(s)
    const name = txt(h.name[lang], { size: 20, color: sel ? palette.accent : PAPER, wrap: w - 84, lineHeight: 18 })
    name.position.set(74, 8)
    c.addChild(name)
    let y = 8 + name.height + 2
    const line1 = txt(`${t("hp")} ${h.maxHp} · ${h.aspects.map((a) => aspectName(a, lang)).join(" / ")}${h.consumable ? " · " + t("consumable") : ""}`, { size: 16, color: 0xa9a59b, wrap: w - 84 })
    line1.position.set(74, y)
    c.addChild(line1)
    y += line1.height + 2
    if (y < ph - 18) {
      const rs = sprite(relicTexture(h.passive.icon), 2, 0, 0)
      rs.position.set(74, y + 2)
      c.addChild(rs)
      const pt = txt(relicText(h.passive, lang), { size: 16, wrap: w - 112, lineHeight: 15 })
      pt.position.set(100, y)
      c.addChild(pt)
      y += Math.max(22, pt.height + 2)
    }
    if (y < ph - 16) {
      const dt = txt(h.deck.slice(6).map((c2) => cardText(c2, lang).replace(/\.$/, "")).join(" · "), { size: 14, color: 0x8a877f, wrap: w - 84, lineHeight: 13 })
      dt.position.set(74, y)
      c.addChild(dt)
    }
    return c
  }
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
    const hs = sprite(creatureTexture(run.heroSprite, 12, 1, "hero"), 5)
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
    if (run.newUnlocks.length) {
      y += 10
      const h = txt(t("newUnlocks"), { size: 20, ax: 0.5, color: palette.accent })
      h.position.set(W / 2, y)
      this.root.addChild(h)
      y += 26
      for (const id of run.newUnlocks) {
        const u = UNLOCKS.find((x) => x.id === id)
        if (!u) continue
        const tl = txt("◆ " + loc(u.name), { size: 18, ax: 0.5 })
        tl.position.set(W / 2, y)
        this.root.addChild(tl)
        y += 22
      }
    }
    const again = button(t("newRun"), 220, 46, () => {
      G.run = newRun(Math.floor(Math.random() * 2 ** 31), G.meta)
      this.go()
    }, { accent: true })
    again.position.set(W / 2 - 110, G.H - 120)
    this.root.addChild(again)
    const back = button(t("backToTitle"), 220, 42, () => {
      G.run = null
      this.go("title")
    })
    back.position.set(W / 2 - 110, G.H - 66)
    this.root.addChild(back)
    void INK
  }
}
