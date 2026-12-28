import { syncAchievements } from "../engine/playgames"
import { disablePush, enablePush, pushNow, pushSupported } from "../engine/push"
import { applyRunAccent } from "../scenes/menus"
import { BUILD, STANDALONE, updateInfo } from "../engine/version"
import { showVersions } from "./versions"
import { Container, Graphics, Rectangle } from "pixi.js"
import { audio } from "../engine/audio"
import { setHaptics } from "../engine/haptics"
import { getLang, setLang, t } from "../engine/i18n"
import { applyLayout, kinetic, press } from "../engine/pixi"
import { G, W, persist } from "../engine/services"
import { disableGod, enableGod, newMeta, recordRun } from "../game/meta"
import { computeMods } from "../game/mods"
import { actSteps, ROMAN } from "../game/run"
import { aspectName, mutationText, passiveHelp, passiveText } from "../game/text"
import type { Card, RunState } from "../game/types"
import { INK, PAPER, SHADOW, hsl, palette } from "../gfx/palette"
import { mutationTexture, potionTexture, passiveTex } from "../gfx/sprites"
import { showVessel } from "./vessel"
import { showCodex } from "./codex"
import { showScales } from "./scales"
import { box, button, cardView, CARD_H, CARD_ROW_GAP, CARD_W, closeInspector, glyph, hpBar, inspect, inspectAspect, inspectCard, type InspectLine, sprite, tip, toast, txt } from "./kit"

export function inspectPassive(r: RunState["passives"][number]): void {
  const lang = getLang()
  const lines: InspectLine[] = [{ text: passiveText(r, lang) }]
  const help = passiveHelp(r)
  if (help.length) lines.push({ text: "", chips: help.map((h) => tip(h[lang])) })
  lines.push({ text: t(r.rarity), color: 0xa9a59b, size: 15 })
  const as = r.aspects?.length ? r.aspects : r.aspect ? [r.aspect] : []
  if (as.length) lines.push({ text: `${t("aspect")} :`, color: 0xa9a59b, size: 15, chips: as.map((a) => ({ label: aspectName(a, lang), act: () => inspectAspect(a) })) })
  inspect(r.name[lang], lines, { icon: passiveTex(r), iconScale: 3 })
}

export function stripRows(run: RunState, maxW: number): number {
  const perRow = Math.max(1, Math.floor((maxW - 24) / 26) + 1)
  return Math.max(1, Math.ceil((run.passives.length + run.mutations.length) / perRow))
}

export function passiveStrip(run: RunState, maxW: number, onMore?: () => void, maxRows = Infinity): Container {
  const c = new Container()
  const perRow = Math.max(1, Math.floor((maxW - 24) / 26) + 1)
  const total = run.passives.length + run.mutations.length
  const cap = Number.isFinite(maxRows) ? perRow * Math.max(1, maxRows) : Infinity
  const shown = total > cap ? cap - 1 : total
  let i = 0
  const place = (s: Container) => {
    s.position.set((i % perRow) * 26, Math.floor(i / perRow) * 26)
    c.addChild(s)
    i++
  }
  for (const r of run.passives) {
    if (i >= shown) break
    const s = sprite(passiveTex(r), 2, 0, 0)
    press(s, { tap: () => inspectPassive(r), long: () => inspectPassive(r) })
    place(s)
  }
  for (const m of run.mutations) {
    if (i >= shown) break
    const s = sprite(mutationTexture(m.icon), 2, 0, 0)
    const show = () => inspect(m.name[getLang()], [...mutationText(m, getLang()), { text: t("mutations"), color: 0xa9a59b, size: 15 }], { icon: mutationTexture(m.icon) })
    press(s, { tap: show, long: show })
    place(s)
  }
  if (shown < total) {
    const more = new Container()
    const tt = txt(`+${total - shown}`, { size: 15, ax: 0.5, ay: 0.5, color: palette.accent })
    const bg = new Graphics().rect(0, 0, 22, 22).fill({ color: INK }).stroke({ color: palette.accent, width: 2, alignment: 1 })
    tt.position.set(11, 11)
    more.addChild(bg, tt)
    more.label = "more"
    const open = onMore ?? (() => showVessel("passives"))
    press(more, { tap: open, long: open })
    place(more)
  }
  return c
}

export function topBar(run: RunState, onMenu: () => void, hp = run.hp, maxHp = run.maxHp, block = 0): Container {
  const c = new Container()
  const heart = glyph("heart", "accent", 2)
  heart.position.set(10, 16)
  c.addChild(heart)
  const bar = hpBar(hp, maxHp, 54, 8)
  bar.position.set(28, 12)
  c.addChild(bar)
  const hpZone = new Container()
  hpZone.hitArea = new Rectangle(0, 0, 150, 30)
  press(hpZone, { tap: () => (audio.play("ui"), showVessel()) })
  c.addChild(hpZone)
  const hpT = txt(`${Math.max(0, hp)}/${maxHp}`, { size: 18 })
  hpT.position.set(87, 5)
  c.addChild(hpT)
  let gx = 160
  if (block > 0) {
    const bx = 87 + hpT.width + 6
    const bt = txt(`◆${block}`, { size: 18, color: INK })
    const bg = new Graphics()
    bg.rect(bx, 6, bt.width + 8, 20).fill({ color: PAPER })
    bt.position.set(bx + 4, 5)
    c.addChild(bg, bt)
    gx = Math.max(gx, bx + bt.width + 16)
  }
  const gold = glyph("gold", "paper", 2)
  gold.position.set(gx, 16)
  c.addChild(gold)
  const gT = txt(String(run.gold), { size: 18 })
  gT.label = "goldCount"
  gT.position.set(gx + 14, 5)
  c.addChild(gT)
  if (run.corruption > 0) {
    const cg = glyph("corruption", "accent", 2)
    cg.position.set(gx + 48, 16)
    c.addChild(cg)
    const cT = txt(String(run.corruption), { size: 18, color: palette.accent })
    cT.position.set(gx + 62, 5)
    c.addChild(cT)
    press(cg, { tap: () => inspect(t("corruption") + " " + run.corruption, [{ text: getLang() === "fr" ? "Tous les 10 points, une mutation néfaste. Le monde se dérègle." : "Every 10 points, a harmful mutation. The world comes undone." }]) })
  }
  const boss = run.step >= actSteps(run.act)
  const actT = txt(`${ROMAN[run.act - 1] ?? run.act} · ${boss ? "" : `${run.step + 1}/${actSteps(run.act)}`}`, { size: 18, color: 0xa9a59b, ax: 1 })
  actT.position.set(boss ? W - 60 : W - 46, 5)
  c.addChild(actT)
  if (boss) {
    const sk = glyph("skull", "accent", 2)
    sk.position.set(W - 56, 16)
    c.addChild(sk)
  }
  const menu = new Container()
  const mb = box(32, 28, { border: PAPER })
  menu.addChild(mb)
  const mg = glyph("gear", "paper", 3)
  mg.anchor.set(0.5, 0.5)
  mg.position.set(16, 14)
  menu.addChild(mg)
  menu.position.set(W - 40, 2)
  press(menu, { tap: () => (audio.play("ui"), onMenu()) })
  c.addChild(menu)
  return c
}

export function overlayBase(): { layer: Container; close: () => void } {
  closeInspector()
  const layer = new Container()
  const bg = new Graphics()
  bg.rect(-200, -200, W + 400, G.H + 400).fill({ color: INK, alpha: 0.94 })
  bg.eventMode = "static"
  layer.addChild(bg)
  G.overlay.addChild(layer)
  const close = () => {
    if (!layer.destroyed) layer.destroy({ children: true })
  }
  return { layer, close }
}

export type DeckSection = { label: string; cards: Card[] }

export function showDeck(cards: Card[] | DeckSection[], title: string, onPick?: (c: Card) => void, cancelLabel?: string, onCancel?: () => void): () => void {
  const { layer, close } = overlayBase()
  const head = txt(title, { size: 22, color: palette.accent, ax: 0.5, align: "center", wrap: W - 20 })
  head.position.set(W / 2, 10)
  layer.addChild(head)
  const view = new Container()
  const content = new Container()
  const kin = kinetic(content, (dy) => scrollBy(dy))
  view.addChild(content)
  const top = 14 + head.height + 8
  view.position.set(0, top)
  const mask = new Graphics()
  const viewH = G.H - top - 60
  mask.rect(0, top, W, viewH).fill({ color: 0xffffff })
  layer.addChild(mask)
  view.mask = mask
  layer.addChild(view)
  const cols = 4
  const gap = (W - cols * CARD_W) / (cols + 1)
  const mods = G.run ? computeMods(G.run) : undefined
  const sections: DeckSection[] = cards.length && "label" in cards[0] ? (cards as DeckSection[]) : [{ label: "", cards: cards as Card[] }]
  let y0 = 4
  for (const sec of sections) {
    if (sec.label) {
      const st = txt(sec.label, { size: 17, color: 0xa9a59b })
      st.position.set(gap, y0)
      content.addChild(st)
      y0 += st.height + 6
    }
    sec.cards.forEach((card, i) => {
      const cv = cardView(card, { mods })
      cv.position.set(gap + (i % cols) * (CARD_W + gap), y0 + Math.floor(i / cols) * (CARD_H + CARD_ROW_GAP))
      press(cv, {
        tap: () => {
          if (onPick) {
            audio.play("card")
            close()
            onPick(card)
          } else inspectCard(card, mods)
        },
        long: () => inspectCard(card, mods),
        ...kin,
      })
      content.addChild(cv)
    })
    y0 += Math.ceil(sec.cards.length / cols) * (CARD_H + CARD_ROW_GAP) + (sec.label ? 10 : 0)
  }
  const contentH = y0 + 6
  let scrollY = 0
  const scrollBy = (dy: number) => {
    scrollY = Math.max(Math.min(0, viewH - contentH), Math.min(0, scrollY + dy))
    content.y = scrollY
  }
  content.hitArea = new Rectangle(0, 0, W, Math.max(viewH, contentH))
  press(content, kin)
  const btn = button(cancelLabel ?? t("close"), 160, 40, () => {
    close()
    onCancel?.()
  })
  btn.position.set(W / 2 - 80, G.H - 52)
  layer.addChild(btn)
  return close
}

export interface PickCardsOpts {
  title: string
  confirm: (n: number) => string
  cost?: (c: Card) => number
  onPick: (chosen: Card[]) => void
}

/** Lets the player tick up to `max` cards, then confirm. Leaving changes nothing. */
export function pickCards(cards: Card[], max: number, o: PickCardsOpts): void {
  const { layer, close } = overlayBase()
  const head = txt(o.title, { size: 22, color: palette.accent, ax: 0.5, align: "center", wrap: W - 20 })
  head.position.set(W / 2, 10)
  layer.addChild(head)
  const chosen: Card[] = []
  const mods = G.run ? computeMods(G.run) : undefined
  const cols = 4
  const gap = (W - cols * CARD_W) / (cols + 1)
  const top = 14 + head.height + 14
  const rows = Math.ceil(cards.length / cols)
  const fit = Math.min(1, (G.H - top - 64) / (rows * (CARD_H + CARD_ROW_GAP)))
  const body = new Container()
  body.scale.set(fit)
  body.position.set((W * (1 - fit)) / 2, top)
  const bar = new Container()
  layer.addChild(body, bar)
  const render = () => {
    for (const c of [...body.removeChildren(), ...bar.removeChildren()]) c.destroy({ children: true })
    cards.forEach((card, i) => {
      const on = chosen.includes(card)
      const cv = cardView(card, { mods, cost: o.cost?.(card) })
      cv.position.set(gap + (i % cols) * (CARD_W + gap), Math.floor(i / cols) * (CARD_H + CARD_ROW_GAP) - (on ? 5 : 0))
      if (!on && chosen.length >= max) cv.tint = 0x666666
      if (on) cv.addChild(new Graphics().rect(-4, -4, CARD_W + 8, CARD_H + 8).stroke({ color: palette.accent, width: 4 }))
      press(cv, {
        tap: () => {
          if (on) chosen.splice(chosen.indexOf(card), 1)
          else if (chosen.length < max) chosen.push(card)
          else return audio.play("error")
          audio.play("ui")
          render()
        },
        long: () => inspectCard(card, mods),
      })
      body.addChild(cv)
    })
    const bw = (W - 36) / 2
    const back = button(t("back"), bw, 42, close, { icon: "back" })
    back.position.set(12, G.H - 52)
    const go = button(o.confirm(chosen.length), bw, 42, () => {
      close()
      o.onPick(chosen)
    }, { accent: true, disabled: !chosen.length })
    go.position.set(24 + bw, G.H - 52)
    bar.addChild(back, go)
  }
  render()
}

const HUES: [number | null, string, string][] = [
  [null, "Auto", "Auto"], [0, "Rouge", "Red"], [0.07, "Orange", "Orange"], [0.14, "Jaune", "Yellow"], [0.3, "Vert", "Green"],
  [0.47, "Turquoise", "Teal"], [0.58, "Bleu", "Blue"], [0.72, "Violet", "Purple"], [0.88, "Rose", "Pink"],
]

export function showColors(onClose?: () => void, extra?: () => void): void {
  const { layer, close } = overlayBase()
  const body = new Container()
  layer.addChild(body)
  const render = () => {
    body.removeChildren().forEach((c) => c.destroy({ children: true }))
    const head = txt(t("colorTitle"), { size: 26, title: true, ax: 0.5, color: palette.accent })
    head.position.set(W / 2, 22)
    body.addChild(head)
    const cur = G.settings.hue ?? null
    const rowH = Math.min(52, Math.floor((G.H - 150) / HUES.length))
    HUES.forEach(([h, fr, en], i) => {
      const b = button(getLang() === "fr" ? fr : en, 240, rowH - 8, () => {
        G.settings.hue = h
        persist()
        applyRunAccent()
        extra?.()
        render()
      }, { accent: h === cur, icon: h === null ? "dice" : undefined })
      const y = 70 + i * rowH
      b.position.set(W / 2 - 100, y)
      body.addChild(b)
      const sw = new Graphics()
      sw.rect(0, 0, 34, rowH - 8).fill({ color: h === null ? palette.accent : hsl(h, 0.95, 0.62) })
      sw.rect(0, 0, 34, rowH - 8).stroke({ color: PAPER, width: 2 })
      sw.position.set(W / 2 - 146, y)
      body.addChild(sw)
    })
    const done = button(t("close"), 160, 40, () => {
      close()
      onClose?.()
    }, { icon: "back" })
    done.position.set(W / 2 - 80, G.H - 52)
    body.addChild(done)
  }
  render()
}

type MenuCat = "display" | "audio" | "game"

export function showMenu(onTitle: () => void, onAbandon: () => void, extra?: () => void, cat?: MenuCat): void {
  const { layer, close } = overlayBase()
  const run = G.run
  const fr = getLang() === "fr"
  const open = (c?: MenuCat) => showMenu(onTitle, onAbandon, extra, c)
  const again = () => open(cat)
  const CATS: Record<MenuCat, { label: string; icon: string }> = {
    display: { label: fr ? "Affichage" : "Display", icon: "palette" },
    audio: { label: fr ? "Son & vibrations" : "Sound & haptics", icon: "note" },
    game: { label: fr ? "Jeu & données" : "Game & data", icon: "gear" },
  }
  const head = txt(cat ? CATS[cat].label : t("menu"), { size: 26, title: true, ax: 0.5, color: palette.accent })
  head.position.set(W / 2, 22)
  layer.addChild(head)
  let y = 70
  const step = 48
  const add = (label: string, fn: () => void, accent = false, icon?: string) => {
    const b = button(label, 240, step - 8, fn, { accent, icon })
    b.position.set(W / 2 - 120, y)
    layer.addChild(b)
    y += step
    return b
  }
  const confirmBtn = (label: string, confirm: string, icon: string, fn: () => void) => {
    let armed = false
    const b = add(label, () => {
      if (!armed) {
        armed = true
        ;(b.children[1] as ReturnType<typeof txt>).text = confirm
        audio.play("error")
        return
      }
      fn()
    }, false, icon)
  }
  const sub = (c: MenuCat, badge = false) =>
    add(`${CATS[c].label}${badge ? " !" : ""}  ›`, () => {
      close()
      open(c)
    }, badge, CATS[c].icon)
  const backBtn = () => {
    const done = button(t("back"), 160, 40, () => {
      close()
      open()
    }, { icon: "back" })
    done.position.set(W / 2 - 80, G.H - 52)
    layer.addChild(done)
  }

  if (cat === "display") {
    add(t("language"), () => {
      G.settings.lang = getLang() === "fr" ? "en" : "fr"
      setLang(G.settings.lang)
      persist()
      close()
      extra?.()
      again()
    }, false, "globe")
    const hueNow = HUES.find(([h]) => h === (G.settings.hue ?? null)) ?? HUES[0]
    add(t("accentColor", { v: hueNow[fr ? 1 : 2] }), () => {
      close()
      showColors(() => again(), extra)
    }, false, "palette")
    const steps = [0, 16, 32, 48]
    const cur = G.settings.extraTop ?? 0
    add(t("topMargin", { v: cur ? `${t("auto")} +${cur}` : t("auto") }), () => {
      G.settings.extraTop = steps[(steps.indexOf(cur) + 1) % steps.length]
      persist()
      close()
      applyLayout()
      window.dispatchEvent(new Event("resize"))
      extra?.()
      again()
    }, false, "margin")
    backBtn()
    return
  }
  if (cat === "audio") {
    add(t("sound", { v: G.settings.sound ? t("on") : t("off") }), () => {
      G.settings.sound = !G.settings.sound
      audio.setEnabled(G.settings.sound)
      persist()
      close()
      again()
    }, false, G.settings.sound ? "note" : "mute")
    const customScales = (G.settings.scales ?? []).some((x) => x)
    add(t("scaleMenu", { v: customScales ? t("scaleCustom") : t("auto") }), () => {
      close()
      showScales(() => again())
    }, false, "piano")
    add(t("haptics", { v: G.settings.haptics ? t("on") : t("off") }), () => {
      G.settings.haptics = !G.settings.haptics
      setHaptics(G.settings.haptics)
      persist()
      close()
      again()
    }, false, "vibe")
    backBtn()
    return
  }
  if (cat === "game") {
    if (pushSupported()) {
      const st = pushNow()
      const v = st === "on" ? t("on") : st === "denied" ? (fr ? "bloquées" : "blocked") : t("off")
      add(fr ? `Notifications : ${v}` : `Notifications: ${v}`, () => {
        close()
        void (st === "on" ? disablePush() : enablePush()).then((r) => {
          if (r === "denied") toast(fr ? "Notifications bloquées : autorise-les dans les réglages du téléphone." : "Notifications blocked: allow them in your phone settings.")
          again()
        })
      }, false, "vibe")
    }
    add(updateInfo() ? (fr ? "Versions · mise à jour !" : "Versions · update!") : "Versions", () => {
      close()
      showVersions(false, () => again())
    }, !!updateInfo(), "book")
    add(fr ? "Crédits & légal" : "Credits & legal", () => {
      close()
      showCredits(() => again())
    }, false, "book")
    add(t("reloadGame"), () => {
      persist()
      const idle = (window as unknown as { __rkIdle?: { reload: () => void } }).__rkIdle
      if (idle) idle.reload()
      else location.reload()
    }, false, "reset")
    y += 12
    confirmBtn(t("wipeSave"), t("wipeConfirm"), "trash", () => {
      G.run = null
      G.savedRun = null
      G.meta = newMeta()
      persist()
      location.reload()
    })
    const foot = txt(t("stats", { r: G.meta.runs, w: G.meta.wins, b: G.meta.bestAct }), { size: 15, color: SHADOW + 0x555555, ax: 0.5 })
    foot.position.set(W / 2, y + 8)
    layer.addChild(foot)
    backBtn()
    return
  }

  add(t("resume"), close, true, "play")
  if (run && run.deck.length)
    add(t("vessel"), () => {
      close()
      showVessel()
    }, false, "deck")
  add(t("cxGlossary"), () => {
    close()
    showCodex("glossary")
  }, false, "book")
  y += 8
  sub("display")
  sub("audio")
  sub("game", !!updateInfo())
  if (run) {
    y += 8
    add(t("backToTitle"), () => {
      close()
      onTitle()
    }, false, "back")
    if (!run.quick)
      confirmBtn(t("abandon"), t("abandonConfirm"), "flag", () => {
        close()
        onAbandon()
      })
  }
  const foot = txt(t("stats", { r: G.meta.runs, w: G.meta.wins, b: G.meta.bestAct }), { size: 15, color: SHADOW + 0x555555, ax: 0.5 })
  foot.position.set(W / 2, G.H - 30)
  layer.addChild(foot)
}

export function abandonRun(): void {
  const run = G.run
  if (!run) return
  if (!run.ended) run.newUnlocks = recordRun(G.meta, run, false)
  syncAchievements()
  run.ended = true
  run.screen = "gameover"
  persist()
}

export function potionIcon(seed: number) {
  return potionTexture(seed)
}

export function showCredits(back: () => void): void {
  const { layer, close } = overlayBase()
  const fr = getLang() === "fr"
  const head = txt(fr ? "Crédits" : "Credits", { size: 26, title: true, ax: 0.5, color: palette.accent })
  head.position.set(W / 2, 22)
  layer.addChild(head)
  const lines = [
    fr ? "Studio : NoBrainNoGame" : "Studio: NoBrainNoGame",
    fr ? "Développeur : Ghom" : "Developer: Ghom",
    fr ? "Graphismes, musiques et sons générés procéduralement." : "Graphics, music and sounds generated procedurally.",
    "",
    "PixiJS · MIT",
    "@ghom/booyah · MIT",
    "Workbox · MIT",
    "VT323 · SIL OFL 1.1",
    "Silkscreen · SIL OFL 1.1",
    "",
  ]
  const body = txt(lines.join("\n"), { size: 18, ax: 0.5, align: "center", color: PAPER, wrap: W - 40 })
  body.position.set(W / 2, 64)
  layer.addChild(body)
  const info = txt(`v${BUILD}  ·  © 2026 NoBrainNoGame · GPL-3.0`, { size: 18, ax: 0.5, align: "center", color: PAPER, wrap: W - 40 })
  info.position.set(W / 2, 64 + body.height + 4)
  info.eventMode = "static"
  let taps: number[] = []
  info.on("pointertap", () => {
    const now = performance.now()
    taps = [...taps.filter((x) => now - x < 3000), now]
    if (taps.length >= 7) {
      taps = []
      if (G.meta.god) disableGod(G.meta)
      else enableGod(G.meta)
      persist()
      syncAchievements()
      toast(G.meta.god ? (fr ? "Mode dieu activé : tout est débloqué." : "God mode on: everything unlocked.") : fr ? "Mode dieu désactivé." : "God mode off.", G.H - 140)
    } else if (taps.length >= 4) toast(fr ? `Encore ${7 - taps.length}…` : `${7 - taps.length} more…`, G.H - 140)
  })
  layer.addChild(info)
  let y = info.y + info.height + 20
  const link = (label: string, page: string) => {
    const open = () => {
      if (window.rkDesktop?.openExternal) window.rkDesktop.openExternal(`https://roguekill.nobrainnogame.ghom.fr/legal/${page}.html`)
      else window.open(STANDALONE ? `./legal/${page}.html` : `/legal/${page}.html`, "_blank", "noopener")
    }
    const b = button(label, 240, 38, open, { size: 17 })
    b.position.set(W / 2 - 120, y)
    layer.addChild(b)
    y += 46
  }
  link(fr ? "Confidentialité" : "Privacy policy", "privacy")
  link(fr ? "Conditions d'utilisation" : "Terms of use", "terms")
  link(fr ? "Mentions légales" : "Legal notice", "legal")
  link(fr ? "Licences tierces" : "Third-party licences", "credits")
  const done = button(t("close"), 160, 40, () => {
    close()
    back()
  }, { icon: "back" })
  done.position.set(W / 2 - 80, G.H - 52)
  layer.addChild(done)
}
