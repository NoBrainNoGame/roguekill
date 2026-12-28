import { cardAspects } from "../game/types"
import { Container, Graphics, Sprite, Text, type Texture } from "pixi.js"
import { audio } from "../engine/audio"
import { getLang, t } from "../engine/i18n"
import { kinetic, press } from "../engine/pixi"
import { G, W } from "../engine/services"
import type { Mods } from "../game/mods"
import { AUTO, autoDesc } from "../game/automata"
import { gaugeSteps } from "../game/combat"
import { cardReactions } from "../game/reactions"
import { pairSynergies, synergyText } from "../game/synergies"
import { ASPECT_DESC, ASPECT_PERK, ultiParts, REACTION, aspectName, cardArchetype, mainValue, targetFooter, targetingBrief, targetingTip, targetKeyword, absorbedKeyword, cardKeywords, cardLines, compactLine, KEYWORDS, summonFace, keywordLed, skipLead } from "../game/text"
import type { Aspect, Card, Rarity } from "../game/types"
import { INK, PAPER, SHADOW, hsl, palette } from "../gfx/palette"
import { aspectIconTexture, aspectTexture, cardIcon, glyphTexture } from "../gfx/sprites"

export const FONT = "VT323"
export const TITLE_FONT = "Silkscreen"

export interface TxtOpts {
  size?: number
  color?: number
  title?: boolean
  wrap?: number
  align?: "left" | "center" | "right"
  ax?: number
  ay?: number
  lineHeight?: number
}

export function txt(s: string, o: TxtOpts = {}): Text {
  const size = o.size ?? 16
  const tx = new Text({
    text: s,
    style: {
      fontFamily: o.title ? TITLE_FONT : FONT,
      fontSize: size,
      fill: o.color ?? PAPER,
      wordWrap: !!o.wrap,
      wordWrapWidth: o.wrap ?? 0,
      align: o.align ?? "left",
      lineHeight: o.lineHeight ?? Math.round(size * (o.title ? 1.25 : 0.95)),
    },
    resolution: G.textRes,
  })
  tx.anchor.set(o.ax ?? 0, o.ay ?? 0)
  return tx
}

export function box(w: number, h: number, o: { fill?: number; border?: number; thick?: number; alpha?: number } = {}): Graphics {
  const g = new Graphics()
  const b = o.thick ?? 2
  const border = o.border ?? PAPER
  const alpha = o.alpha ?? 1
  if (alpha >= 1) {
    g.rect(b, 0, w - 2 * b, h).fill({ color: border })
    g.rect(0, b, w, h - 2 * b).fill({ color: border })
    g.rect(b, b, w - 2 * b, h - 2 * b).fill({ color: o.fill ?? INK })
  } else {
    g.rect(b, 0, w - 2 * b, b).fill({ color: border })
    g.rect(b, h - b, w - 2 * b, b).fill({ color: border })
    g.rect(0, b, b, h - 2 * b).fill({ color: border })
    g.rect(w - b, b, b, h - 2 * b).fill({ color: border })
    g.rect(b, b, w - 2 * b, h - 2 * b).fill({ color: o.fill ?? INK, alpha })
  }
  return g
}

export function sprite(tex: Texture, scale = 2, ax = 0.5, ay = 0.5): Sprite {
  const s = new Sprite(tex)
  s.scale.set(scale)
  s.anchor.set(ax, ay)
  return s
}

export function glyph(name: string, color: "paper" | "accent" | "ink" = "paper", scale = 2): Sprite {
  return sprite(glyphTexture(name, color), scale, 0, 0.5)
}

export interface ButtonOpts {
  accent?: boolean
  disabled?: boolean
  size?: number
  sub?: string
  long?: () => void
  icon?: string
  allowWhenLocked?: boolean
  bgAlpha?: number
}

export function button(label: string, w: number, h: number, onTap: () => void, o: ButtonOpts = {}): Container {
  const c = new Container()
  const color = o.disabled ? SHADOW : o.accent ? palette.accent : PAPER
  const pad = o.icon ? 26 : 0
  const label1 = txt(label, { size: o.size ?? 20, color: o.disabled ? SHADOW : o.accent ? PAPER : PAPER, ax: 0.5, ay: 0.5, align: "center", wrap: w - 12 - pad })
  const s = o.sub ? txt(o.sub, { size: 14, color: o.disabled ? SHADOW : 0xa9a59b, ax: 0.5, ay: 0.5, align: "center", wrap: w - 12, lineHeight: 13 }) : null
  if (s) h = Math.max(h, Math.ceil(label1.height + s.height + 8))
  const bg = box(w, h, { border: color, fill: o.accent && !o.disabled ? palette.accentDim : INK, alpha: o.bgAlpha })
  c.addChild(bg)
  if (s) {
    const gap = (h - label1.height - s.height) / 3
    label1.position.set(w / 2 + pad / 2, gap + label1.height / 2)
    s.position.set(w / 2, gap * 2 + label1.height + s.height / 2)
  } else label1.position.set(w / 2 + pad / 2, h / 2)
  c.addChild(label1)
  if (o.icon) {
    const ic = new Sprite(glyphTexture(o.icon, o.disabled ? "ink" : o.accent ? "paper" : "accent"))
    ic.anchor.set(0.5)
    ic.scale.set(h < 40 ? 2 : 3)
    ic.position.set(16, h / 2)
    if (o.disabled) ic.alpha = 0.4
    c.addChild(ic)
  }
  if (s) c.addChild(s)
  press(c, {
    tap: () => {
      if (o.disabled) {
        audio.play("error")
        return
      }
      audio.play("ui")
      onTap()
    },
    long: o.long,
    allowWhenLocked: o.allowWhenLocked,
  })
  return c
}

export const CARD_W = 64
export const CARD_H = 138
export const BIG_H = 240

export function rarityColor(r: Card["rarity"]): number {
  return r === "common" ? PAPER : palette.accent
}

export const TALL_H = 146
export const CARD_ROW_GAP = 18

const RARITY_RANK: Record<Rarity, number> = { common: 0, rare: 1, epic: 2, legendary: 3, cosmic: 4 }
export const rarityThick = (r: Rarity) => (RARITY_RANK[r] >= 2 ? 3 : 2)

interface Spark {
  x: number
  y: number
  t0: number
  dur: number
  hue: number
}

export function rarityFx(c: Container, w: number, h: number, rarity: Rarity, clearTop: number, clearBottom: number, px = 1): void {
  const rank = RARITY_RANK[rarity]
  if (rank < 2) return
  const t = rarityThick(rarity)
  const cosmic = rarity === "cosmic"
  if (cosmic) {
    const bg = new Graphics()
    const n = 14
    const bh = (h - 2 * t) / n
    for (let i = 0; i < n; i++) {
      const y0 = t + i * bh
      const inText = y0 + bh > clearTop && y0 < clearBottom
      bg.rect(t, Math.floor(y0), w - 2 * t, Math.ceil(bh)).fill({ color: hsl(i / n, 0.9, 0.6), alpha: inText ? 0.11 : 0.2 })
    }
    c.addChildAt(bg, 1)
  }
  const ew = w - 2 * t
  const eh = h - 2 * t
  const P = 2 * ew + 2 * eh
  const step = 3
  const seg = (g: Graphics, d: number, color: number, alpha: number) => {
    d = ((d % P) + P) % P
    if (d < ew) g.rect(t + d, 0, step, t)
    else if (d < ew + eh) g.rect(w - t, t + d - ew, t, step)
    else if (d < 2 * ew + eh) g.rect(w - t - (d - ew - eh) - step, h - t, step, t)
    else g.rect(0, h - t - (d - 2 * ew - eh) - step, t, step)
    g.fill({ color, alpha })
  }
  const onRing = (d: number): [number, number] => {
    if (d < ew) return [t + d, t / 2]
    if (d < ew + eh) return [w - t / 2, t + d - ew]
    if (d < 2 * ew + eh) return [w - t - (d - ew - eh), h - t / 2]
    return [t / 2, h - t - (d - 2 * ew - eh)]
  }
  const count = (rank === 2 ? 4 : rank === 3 ? 5 : 7) * (px > 1 ? 2 : 1)
  const sparks: Spark[] = []
  const place = (s: Spark, now: number) => {
    for (let k = 0; k < 8; k++) {
      if (Math.random() < 0.55) {
        ;[s.x, s.y] = onRing(Math.random() * P)
        if (s.y > clearTop - 2 && s.y < clearBottom + 2 && (s.x < t + 1 || s.x > w - t - 1)) continue
        if (s.y < 22 * px && (s.x < 20 * px || s.x > w - 20 * px)) continue
      } else {
        s.x = 6 * px + Math.random() * (w - 12 * px)
        s.y = 6 * px + Math.random() * Math.max(1, clearTop - 10 * px)
        if (s.y < 22 * px && (s.x < 20 * px || s.x > w - 20 * px)) continue
      }
      break
    }
    s.t0 = now + Math.random() * 0.9
    s.dur = 0.5 + Math.random() * 0.6
    s.hue = Math.random()
  }
  const start = performance.now() / 1000
  for (let i = 0; i < count; i++) {
    const s: Spark = { x: 0, y: 0, t0: 0, dur: 0, hue: 0 }
    place(s, start - Math.random() * 1.2)
    sparks.push(s)
  }
  const fx = new Graphics()
  c.addChildAt(fx, cosmic ? 2 : 1)
  const draw = () => {
    if (fx.destroyed) return G.app.ticker.remove(draw)
    const now = performance.now() / 1000
    fx.clear()
    if (rank === 3) {
      const L = P * 0.3
      const head = (now - start) * P * 0.32
      for (const h0 of [head, head + P / 2])
        for (let o = 0; o < L; o += step) {
          const k = 1 - o / L
          seg(fx, h0 - o, hsl((o / L + now * 0.35) % 1, 1, 0.6 + 0.2 * k), 0.35 + 0.65 * k)
        }
    } else if (cosmic) {
      for (let d = 0; d < P; d += step) seg(fx, d, hsl((d / P - now * 0.3 + 1) % 1, 1, 0.62), 1)
    }
    for (const s of sparks) {
      const p = (now - s.t0) / s.dur
      if (p >= 1) {
        place(s, now)
        continue
      }
      if (p < 0) continue
      const env = Math.sin(Math.PI * p)
      const arm = Math.round((1.5 + 3 * env) * px)
      const color = cosmic ? hsl(s.hue, 1, 0.75) : rank === 3 ? (s.hue < 0.5 ? 0xffffff : 0xffe7a0) : 0xffffff
      const a = Math.min(1, env * 1.4)
      const x = Math.round(s.x)
      const y = Math.round(s.y)
      fx.rect(x - px, y - arm, px * 2, arm * 2).fill({ color, alpha: a })
      fx.rect(x - arm, y - px, arm * 2, px * 2).fill({ color, alpha: a })
      if (env > 0.6) fx.rect(x - px, y - px, px * 2, px * 2).fill({ color: 0xffffff, alpha: 1 })
    }
  }
  draw()
  G.app.ticker.add(draw)
  c.on("destroyed", () => G.app.ticker.remove(draw))
}

const CLOCK = ["..ooooo..", ".o.....o.", "o...#...o", "o...#...o", "o...#...o", "o....##.o", "o.......o", ".o.....o.", "..ooooo.."]

function clockBadge(x: number, y: number, border: number, playable: boolean, gs: number): Container {
  const b = new Container()
  b.label = "clockBadge"
  b.position.set(x, y)
  const px = 2
  const n = CLOCK.length
  const face = new Graphics()
  const each = (fn: (i: number, j: number, ch: string) => void) => CLOCK.forEach((row, j) => [...row].forEach((ch, i) => ch !== " " && fn(i, j, ch)))
  const inside = (i: number, j: number) => CLOCK[j][i] === "o" || Math.hypot(i - 4, j - 4) < 4
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (inside(i, j)) face.rect((i - 1) * px, j * px, px * 3, px).rect(i * px, (j - 1) * px, px, px * 3).fill({ color: border })
  const fill = !playable ? INK : border === PAPER ? palette.accent : PAPER
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (inside(i, j)) face.rect(i * px, j * px, px, px).fill({ color: fill })
  each((i, j, ch) => ch !== "." && face.rect(i * px, j * px, px, px).fill({ color: INK }))
  face.pivot.set((n / 2) * px, (n / 2) * px)
  const sz = (n + 2) * px * (gs === 3 ? 1.5 : 1)
  face.position.set(-sz / 2, sz / 2)
  if (gs === 3) face.scale.set(1.5)
  face.label = "clock"
  b.addChild(face)
  return b
}

const CORE = [".###.", "##o##", "#o#o#", "##o##", ".###."]

function costView(cost: number, border: number, playable: boolean, px: number, maxW: number): Container {
  const c = new Container()
  c.label = "cost"
  c.position.set(-3, -3)
  const fill = !playable ? INK : border === PAPER ? palette.accent : PAPER
  if (cost <= 0) {
    const label = txt(cost < 0 ? "?" : "FREE", { size: px === 3 ? 16 : 12, color: playable ? PAPER : SHADOW, ax: 0, ay: 0 })
    const bg = new Graphics()
    bg.rect(0, 0, label.width + px * 2, label.height).fill({ color: INK }).stroke({ color: border, width: px, alignment: 1 })
    label.position.set(px, 0)
    c.addChild(bg, label)
    return c
  }
  const bw = CORE[0].length + 2
  const step = Math.max(4, Math.min(6, Math.floor((maxW / px - bw) / Math.max(1, cost - 1))))
  const g = new Graphics()
  const pix = (ox: number, fn: (x: number, y: number, ch: string) => void) => CORE.forEach((row, y) => [...row].forEach((ch, x) => ch !== "." && fn(ox + x + 1, y + 1, ch)))
  for (let i = 0; i < cost; i++) pix(i * step, (x, y) => g.rect((x - 1) * px, y * px, px * 3, px).rect(x * px, (y - 1) * px, px, px * 3).fill({ color: border }))
  for (let i = 0; i < cost; i++) pix(i * step, (x, y, ch) => g.rect(x * px, y * px, px, px).fill({ color: ch === "o" ? INK : fill }))
  c.addChild(g)
  return c
}

export function cardView(card: Card, o: { cost?: number; mods?: Mods; playable?: boolean; big?: boolean; tall?: boolean; hide?: { cost?: boolean; target?: boolean; text?: boolean } } = {}): Container {
  const c = new Container()
  const w = o.big ? 150 : CARD_W
  const h = o.big ? BIG_H : o.tall ? TALL_H : CARD_H
  const playable = o.playable ?? true
  const border = playable ? rarityColor(card.rarity) : SHADOW
  c.addChild(box(w, h, { border, thick: rarityThick(card.rarity) }))
  if (card.temporal) {
    const veil = new Graphics()
    for (let y = 4; y < h - 4; y += 4) veil.rect(3, y, w - 6, 1).fill({ color: palette.accent, alpha: 0.18 })
    c.addChild(veil)
    c.alpha = 0.92
  }
  const cost = o.cost ?? card.cost
  const cr = o.big ? 12 : 9
  const gs = o.big ? 3 : 2
  c.addChild(costView(o.hide?.cost ? -1 : cost, border, playable, gs, w - cr * 2))
  const clocked = gaugeSteps(card) > 0
  if (clocked) c.addChild(clockBadge(w + 3, -3, border, playable, gs))
  const texs = cardAspects(card).map((a) => aspectTexture(a, !playable)).filter((t): t is Texture => !!t)
  let tagH = 0
  let tagX = cr - 3
  texs.forEach((tex) => {
    const s = sprite(tex, gs, 0.5, 0.5)
    s.position.set(Math.round(tagX), h - 1)
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const sh = sprite(tex, gs, 0.5, 0.5)
      sh.tint = INK
      sh.position.set(s.x + dx * gs, s.y + dy * gs)
      c.addChild(sh)
    }
    c.addChild(s)
    tagX += s.width + gs + 1
    tagH = s.height / 2 + gs
  })
  const icon = sprite(cardIcon(card), o.big ? 5 : 2)
  icon.position.set(w / 2, o.big ? 64 : 32)
  if (!playable) icon.alpha = 0.5
  c.addChild(icon)
  if (card.upgraded) {
    const up = txt("+", { size: o.big ? 30 : 22, ax: 1, ay: 0, color: palette.accent })
    up.position.set(clocked ? w - (o.big ? 31 : 19) : w - 3, o.big ? -2 : -4)
    c.addChild(up)
  }
  const top = o.big ? 106 : 50
  const m = o.big ? 10 : 6
  const fcol = playable ? palette.accent : SHADOW
  const footTop = h - Math.max(m, tagH + 2)
  const area = targetIcons(card.target, o.big ? 18 : 12, gs + 1, fcol, playable, "area")
  const showArea = !o.hide?.target && area.width > 0
  const ab = area.getLocalBounds()
  const areaH = showArea ? ab.height + (o.big ? 8 : 4) : 0
  const placeArea = (from: number) => {
    if (!showArea) return area.destroy()
    area.pivot.set(ab.x + ab.width / 2, ab.y + ab.height / 2)
    area.position.set(Math.round(w / 2), Math.round(Math.max(from + areaH / 2, (from + footTop) / 2)))
    c.addChild(area)
  }
  if (playable) rarityFx(c, w, h, card.rarity, top, footTop, o.big ? 2 : 1)
  if (o.hide?.text) {
    placeArea(top)
    return c
  }
  const sf = summonFace(card, getLang(), o.mods)
  const mv = sf ? null : mainValue(card, o.mods)
  const room = footTop - top - areaH
  const mvBase = sf || !o.mods ? mv : mainValue(card)
  const baseLines = sf || !o.mods || card.tpl === "ulti" ? null : cardLines(card, getLang()).slice(skipLead(card) ? 1 : 0)
  const lines = sf ? sf.lines : card.tpl === "ulti" && card.name ? [card.name[getLang()], ...(card.effects.some((e) => e.k === "dmg") ? [] : [getLang() === "fr" ? "Touche pour lire" : "Tap to read"])] : cardLines(card, getLang(), o.mods).slice(skipLead(card, o.mods) ? 1 : 0)
  const tfr = targetFooter(card.target).range
  const kw0 = targetKeyword(card, getLang())
  const fr = getLang() === "fr"
  const kw: string[] = []
  if (o.hide?.target) kw.length = 0
  else if (card.target.kind === "self") kw.push(fr ? "Cible : moi" : "Target: me")
  else {
    if (!(card.target.kind === "blink" && card.target.range === 0) && tfr !== null && tfr !== "1") kw.push(fr ? `Portée ${tfr}` : `Range ${tfr}`)
    if (kw0 && !absorbedKeyword(card)) kw.push(kw0)
  }
  const title = (sf ? sf.title : cardArchetype(card, getLang())).toUpperCase()
  let size = o.big ? 22 : o.tall ? 15 : 14
  const hot = { lines: baseLines ? lines.map((l, i) => baseLines[i] !== undefined && baseLines[i] !== l) : [], value: !!mv && mv !== mvBase }
  let desc = linesBlock(lines, size, w - 6, playable, kw, title, mv, hot)
  while (desc.height > room && size > 10) {
    desc.destroy({ children: true })
    size -= 1
    desc = linesBlock(lines, size, w - 6, playable, kw, title, mv, hot)
  }
  if (desc.height > room) desc.scale.set(room / desc.height)
  desc.position.set(Math.round(w / 2 - desc.width / 2), top)
  c.addChild(desc)
  placeArea(top + desc.height)
  return c
}

const BOOSTED = 0x7ee08a

const SHORT_TITLE: Record<string, string> = { "TÉLÉPORTATION": "TÉLÉPORT", "CONSERVATION": "CONSERVE", "À COUVERT": "COUVERT", "SALVE FINALE": "SALVE", "FINAL SALVO": "SALVO", "REPRÉSAILLES": "REPRÉS.", "RETALIATION": "RETAL." }

export function shortTitle(title: string): string {
  if (SHORT_TITLE[title]) return SHORT_TITLE[title]
  const words = title.split(" ")
  if (words.length < 2) return title
  const i = words.reduce((b, w, j) => (w.length > words[b].length ? j : b), 0)
  if (words[i].length <= 4) return title
  return words.map((w, j) => (j === i ? w.slice(0, 3) + "." : w)).join(" ")
}

function linesBlock(lines: string[], size: number, maxW: number, playable: boolean, keyword: string[] = [], title: string | null = null, value: string | null = null, hot: { lines: boolean[]; value: boolean } = { lines: [], value: false }): Container {
  const block = new Container()
  const lh = Math.round(size * 0.92)
  let y = 0
  const parts: { c: Container; gap: number }[] = []
  if (title) {
    const row = new Container()
    const vw = value ? txt(value, { size }).width + Math.round(size * 0.3) : 0
    let tt = txt(title, { size, color: playable ? palette.accent : SHADOW })
    const short = shortTitle(title)
    if (tt.width + vw > maxW && short !== title) tt = txt(short, { size, color: playable ? palette.accent : SHADOW })
    row.addChild(tt)
    if (value) {
      const vt = txt(value, { size, color: playable ? (hot.value ? BOOSTED : PAPER) : 0x8a877f })
      vt.x = tt.width + Math.round(size * 0.3)
      row.addChild(vt)
    }
    if (row.width > maxW) row.scale.set(maxW / row.width)
    parts.push({ c: row, gap: 0 })
  }
  for (const k of keyword) parts.push({ c: fitLine(k, size, maxW, playable ? palette.accent : 0x8a877f, playable), gap: 0 })
  lines.forEach((l, i) => parts.push({ c: fitLine(l, size, maxW, playable ? (hot.lines[i] ? BOOSTED : PAPER) : 0x8a877f, playable), gap: 0 }))
  if (!parts.length) return block
  const bw = Math.max(...parts.map((p) => p.c.width))
  for (const p of parts) {
    p.c.position.set(Math.round((bw - p.c.width) / 2), y)
    block.addChild(p.c)
    y += lh + p.gap
  }
  return block
}

export function fitLine(line: string, size: number, maxW: number, color: number = PAPER, accentIcons = true): Container {
  const c = new Container()
  const plain = txt(line.replace(/\.$/, ""), { size, color })
  if (plain.width <= maxW) {
    c.addChild(plain)
    return c
  }
  plain.destroy()
  const lang = getLang()
  const words = compactLine(line, lang, false).map((tk) => ("t" in tk ? tk.t : "")).join(" ")
  const short = txt(words, { size, color })
  if (short.width <= maxW) {
    c.addChild(short)
    return c
  }
  short.destroy()
  const scale = Math.max(1, Math.round(size / 7))
  let x = 0
  const mid = Math.round(size * 0.5)
  for (const tk of compactLine(line, lang)) {
    if ("icon" in tk) {
      const s = sprite(glyphTexture(tk.icon, accentIcons ? "accent" : "paper"), scale, 0, 0.5)
      s.position.set(x, mid)
      c.addChild(s)
      x += s.width + 2
    } else {
      const tt = txt(tk.t, { size, color })
      tt.position.set(x, 0)
      c.addChild(tt)
      x += tt.width + Math.round(size * 0.25)
    }
  }
  if (c.width > maxW) c.scale.set(maxW / c.width)
  return c
}

export function targetIcons(target: Card["target"], fsize: number, gs: number, fcol: number, bright = true, part: "all" | "reach" | "area" = "all"): Container {
  const tf0 = targetFooter(target)
  const tf = { lead: part === "area" ? null : tf0.lead, range: part === "area" ? null : tf0.range, aoe: part === "reach" ? null : tf0.aoe }
  const foot = new Container()
  const gap = gs >= 3 ? 6 : 3

  let fx = 0
  const addIcon = (name: string) => {
    const big = name.startsWith("aoe") || name === "tgAdj"
    const ic = sprite(glyphTexture(name, "accent"), big ? Math.max(1, gs - 1) : gs, 0, 0.5)
    if (!bright) ic.alpha = 0.35
    ic.position.set(fx, -Math.round(fsize * 0.42))
    foot.addChild(ic)
    fx += ic.width + gap
  }
  if (tf.lead) addIcon(tf.lead)
  if (tf.range !== null) {
    const rt = txt(tf.range, { size: fsize, ay: 1, color: fcol })
    rt.position.set(fx - gap + (gs >= 3 ? 3 : 1), 0)
    foot.addChild(rt)
    fx = rt.x + rt.width + gap
  }
  if (tf.aoe) addIcon(tf.aoe)
  return foot
}

let inspectorStack: Container[] = []
let stackPanels: { panel: Container; baseY: number; h: number }[] = []
let stackOffset = 0

export function closeInspector(): void {
  for (const l of inspectorStack) if (!l.destroyed) l.destroy({ children: true })
  inspectorStack = []
  stackPanels = []
  stackOffset = 0
}

function scrollStack(dy: number): void {
  stackPanels = stackPanels.filter((p) => !p.panel.destroyed)
  if (!stackPanels.length) return
  const bottom = Math.max(...stackPanels.map((p) => p.baseY + p.h))
  const min = Math.min(0, G.H - 10 - bottom)
  stackOffset = Math.max(min, Math.min(0, stackOffset + dy))
  for (const p of stackPanels) p.panel.y = p.baseY + stackOffset
}

const linkedLayers = new WeakSet<Container>()

function closeLayer(layer: Container): void {
  const i = inspectorStack.indexOf(layer)
  let j = i + 1
  while (j < inspectorStack.length && linkedLayers.has(inspectorStack[j])) j++
  const gone = i < 0 ? [layer] : inspectorStack.slice(i, j)
  for (const l of gone) if (!l.destroyed) l.destroy({ children: true })
  inspectorStack = inspectorStack.filter((l) => !gone.includes(l))
}

export interface InspectChip {
  label: string
  act: () => void
}

export interface InspectLine {
  text: string
  color?: number
  size?: number
  chips?: InspectChip[]
  gap?: number
}

export interface InspectAction {
  label: string
  act: () => void
  accent?: boolean
  disabled?: boolean
}

export function tip(text: string, label?: string): InspectChip {
  const m = text.match(/^([^:]{1,48}?)\s?:\s*([\s\S]+)$/)
  const name = m ? m[1] : text
  const body = m ? m[2].charAt(0).toUpperCase() + m[2].slice(1) : text
  return { label: label ?? name, act: () => inspect(name, [body], { stack: true }) }
}

export function chipView(label: string, size = 16): Container {
  const c = new Container()
  const tt = txt(label, { size, color: palette.accent })
  const g = new Graphics()
  g.rect(0, 0, tt.width + 10, tt.height + 2).fill({ color: palette.accentDim })
  g.rect(0, 0, tt.width + 10, tt.height + 2).stroke({ color: palette.accent, width: 1 })
  tt.position.set(5, 1)
  c.addChild(g, tt)
  return c
}

export function aspectChip(aspect: Aspect | "neutral", label?: string, size = 16, perk?: boolean): Container {
  const c = chipView(label ?? aspectName(aspect, getLang()), size)
  press(c, { tap: () => inspectAspect(aspect, perk), long: () => inspectAspect(aspect, perk), allowWhenLocked: true })
  return c
}

export function inspectAspect(aspect: Aspect | "neutral", showPerk = !G.run || G.run.aspects.includes(aspect as Aspect)): void {
  const lang = getLang()
  const d = ASPECT_DESC[aspect][lang].replace(/^[^:]+:\s*/, "")
  const perk = showPerk ? ASPECT_PERK[aspect]?.[lang] : undefined
  const u = aspect === "neutral" ? null : ultiParts(aspect, lang)
  const colon = lang === "fr" ? " :" : ":"
  const ultiLines: InspectLine[] = u
    ? [
        { text: u.title, color: palette.accent, size: 17, gap: 8 },
        { text: u.condLabel + colon, color: 0xf2c14e, size: 14 },
        { text: u.cond, size: 16 },
        { text: u.note, color: 0xa9a59b, size: 13, gap: 2 },
        { text: u.fxLabel + colon, color: 0x6fd3c8, size: 14, gap: 6 },
        { text: u.fx, size: 16 },
      ]
    : []
  inspect(aspectName(aspect, lang), [d.charAt(0).toUpperCase() + d.slice(1), ...(perk ? [{ text: perk, color: palette.accent, size: 17 }] : []), ...ultiLines], { stack: true, icon: aspectIconTexture(aspect), iconScale: 2 })
}

export function inspect(title: string, lines: (string | InspectLine)[], o: { icon?: Texture; iconScale?: number; view?: Container; at?: "top" | "bottom"; stack?: boolean; top?: number; actions?: InspectAction[] } = {}): number {
  if (!o.stack) closeInspector()
  audio.play("ui")
  const layer = new Container()
  const linked = o.stack && o.top !== undefined
  if (linked) linkedLayers.add(layer)
  else {
    const catcher = new Graphics()
    catcher.rect(-200, -200, W + 400, G.H + 400).fill({ color: INK, alpha: 0.55 })
    layer.addChild(catcher)
    press(catcher, { tap: () => closeLayer(layer), allowWhenLocked: true, ...kinetic(catcher, scrollStack) })
  }
  const closeIt = () => (linked ? closeInspector() : closeLayer(layer))
  const panel = new Container()
  const pad = 10
  const inner = new Container()
  let y = 0
  let x0 = 0
  let headH = 0
  const head = o.view ?? (o.icon ? sprite(o.icon, o.iconScale ?? 3, 0, 0) : undefined)
  if (head) {
    inner.addChild(head)
    x0 = head.width + 8
    headH = head.height + 4
  }
  const tt = txt(title, { size: 22, color: palette.accent, wrap: W - 2 * pad - 20 - x0 })
  tt.position.set(x0, 0)
  inner.addChild(tt)
  y = tt.height + 4
  if (!o.view) y = Math.max(y, headH)
  for (const l of lines) {
    const line = typeof l === "string" ? { text: l } : l
    y += line.gap ?? 0
    const side = o.view && y < headH ? x0 : 0
    let x = side
    let rowH = 0
    if (line.text) {
      const t2 = txt(line.text, { size: line.size ?? 17, color: line.color ?? PAPER, wrap: W - 2 * pad - 24 - side, lineHeight: 16 })
      t2.position.set(side, y)
      inner.addChild(t2)
      if (!line.chips) {
        y += t2.height + 4
        continue
      }
      x = side + t2.width + 6
      rowH = t2.height
    }
    for (const ch of line.chips ?? []) {
      const cv = chipView(ch.label, line.size ?? 16)
      if (x + cv.width > W - 2 * pad - 24 && x > side) {
        x = side
        y += Math.max(rowH, cv.height) + 4
      }
      cv.position.set(x, y)
      press(cv, { tap: ch.act, long: ch.act, allowWhenLocked: true })
      inner.addChild(cv)
      x += cv.width + 6
      rowH = Math.max(rowH, cv.height)
    }
    y += rowH + 4
  }
  y = Math.max(y, headH)
  const bw = W - 16
  let bh = y + pad * 2
  const bg = box(bw, bh, { border: palette.accent })
  panel.addChild(bg)
  inner.position.set(pad, pad)
  panel.addChild(inner)
  if (o.actions?.length) {
    const gap = 8
    const aw = (bw - gap * (o.actions.length - 1)) / o.actions.length
    o.actions.forEach((a, i) => {
      const b = button(a.label, aw, 48, () => {
        closeInspector()
        a.act()
      }, { accent: a.accent && !a.disabled, disabled: a.disabled })
      b.position.set(i * (aw + gap), bh + gap)
      panel.addChild(b)
    })
    bh += gap + 48
  }
  const baseY = o.top ?? (o.at === "bottom" ? G.H - bh - 10 : 10)
  panel.position.set(8, baseY + (o.stack ? stackOffset : 0))
  layer.addChild(panel)
  stackPanels.push({ panel, baseY, h: bh })
  press(panel, { tap: closeIt, allowWhenLocked: true, ...kinetic(panel, scrollStack) })
  G.overlay.addChild(layer)
  inspectorStack.push(layer)
  return baseY + bh
}

export function inspectCard(card: Card, mods?: Mods, extra: InspectLine[] = [], actions?: InspectAction[]): void {
  const lang = getLang()
  const mv = mainValue(card, mods)
  const lines: InspectLine[] = [
    { text: `${t(card.rarity)}${card.upgraded ? " · " + t("upgraded") : ""}`, color: rarityColor(card.rarity), size: 16 },
    { text: targetingBrief(card.target, lang, card.effects.some((e) => e.k === "antimatter")), color: palette.accent, size: 16 },
    { text: `${t("aspect")} :`, color: 0xa9a59b, size: 15, chips: cardAspects(card).map((a) => ({ label: aspectName(a, lang), act: () => inspectAspect(a) })) },
    { text: cardLines(card, lang, mods).slice(keywordLed(card) && skipLead(card, mods) ? 1 : 0).map((l) => l.replace(/\.$/, "") + ".").join("\n"), size: 18 },
  ]
  const TARGET_KEYS = new Set(["self", "adjacent", "line", "ranged", "arc", "beam", "nova", "cell", "blink", "dash"])
  const chips: InspectChip[] = []
  const aim = targetingTip(card.target, lang)
  if (aim) chips.push(tip(aim))
  for (const e of card.effects) if (e.k === "summon") chips.push({ label: AUTO[e.auto].name[lang], act: () => inspect(AUTO[e.auto].name[lang], [autoDesc(e.auto, e.n + (mods?.automatonPower ?? 0), lang)], { stack: true }) })
  for (const k of cardKeywords(card)) if (KEYWORDS[k] && (!TARGET_KEYS.has(k) || k === "blink" || k === "dash")) chips.push(tip(KEYWORDS[k][lang]))
  if (chips.length) lines.push({ text: lang === "fr" ? "Mots-clés :" : "Keywords:", color: 0xa9a59b, size: 15, chips })
  const reacts: InspectChip[] = cardReactions(card).map((id) => ({ label: REACTION[id].name[lang], act: () => inspect(REACTION[id].name[lang], [REACTION[id].desc[lang]], { stack: true }) }))
  const owned = G.run?.aspects ?? []
  const as = cardAspects(card).filter((a): a is Aspect => a !== "neutral")
  if (reacts.length) lines.push({ text: lang === "fr" ? "Réaction :" : "Reaction:", color: 0xa9a59b, size: 15, chips: reacts })
  if (as.length >= 2 && as.every((a) => owned.includes(a))) {
    const syn = pairSynergies(as).map((s) => ({ label: s.name[lang], act: () => inspect(s.name[lang], synergyText(s, (a) => aspectName(a, lang), lang).split("\n"), { stack: true }) }))
    if (syn.length) lines.push({ text: lang === "fr" ? "Synergie :" : "Synergy:", color: 0xa9a59b, size: 15, chips: syn })
  }
  lines.push(...extra)
  inspect(`${cardArchetype(card, lang)}${mv ? " " + mv : ""}${card.upgraded ? " +" : ""}`, lines, { view: cardView(card, { big: true, mods }), actions })
}

export function toast(s: string, y = G.H / 2): void {
  const c = new Container()
  const tt = txt(s, { size: 20, ax: 0.5, ay: 0.5, align: "center", wrap: W - 60 })
  const bg = box(Math.min(W - 20, tt.width + 24), tt.height + 14, { border: palette.accent })
  bg.position.set(-bg.width / 2, -bg.height / 2)
  c.addChild(bg, tt)
  c.position.set(W / 2, y)
  G.fx.addChild(c)
  const start = performance.now()
  const tick = () => {
    const e = performance.now() - start
    if (c.destroyed) return G.app.ticker.remove(tick)
    c.alpha = e < 900 ? 1 : Math.max(0, 1 - (e - 900) / 300)
    if (e > 1200) {
      G.app.ticker.remove(tick)
      c.destroy({ children: true })
    }
  }
  G.app.ticker.add(tick)
}

export function gainFx(s: string, color: number = palette.accent, y = G.H * 0.3, sub?: string): void {
  const c = new Container()
  const tt = txt(s, { size: 34, title: true, ax: 0.5, ay: 0.5, align: "center", wrap: W - 40, color })
  const sh = txt(s, { size: 34, title: true, ax: 0.5, ay: 0.5, align: "center", wrap: W - 40, color: INK })
  sh.position.set(3, 3)
  c.addChild(sh, tt)
  if (sub) {
    const st = txt(sub, { size: 17, ax: 0.5, ay: 0, align: "center", wrap: W - 40, color: PAPER })
    st.position.set(0, tt.height / 2 + 4)
    const bg = new Graphics().rect(-st.width / 2 - 8, st.y - 3, st.width + 16, st.height + 6).fill({ color: INK, alpha: 0.8 })
    c.addChild(bg, st)
  }
  c.position.set(W / 2, y)
  c.eventMode = "none"
  G.fx.addChild(c)
  const start = performance.now()
  const tick = () => {
    const e = performance.now() - start
    if (c.destroyed) return G.app.ticker.remove(tick)
    const k = Math.min(1, e / 180)
    c.scale.set(e < 180 ? 0.4 + k * 0.8 : Math.max(1, 1.2 - (e - 180) / 600))
    c.y = y - Math.max(0, e - 900) * 0.04
    c.alpha = e < 1100 ? 1 : Math.max(0, 1 - (e - 1100) / 400)
    if (e > 1500) {
      G.app.ticker.remove(tick)
      c.destroy({ children: true })
    }
  }
  G.app.ticker.add(tick)
}

export function shardFly(n: number, from: { x: number; y: number }, before: number): void {
  const to = { x: 160, y: 16 }
  const count = Math.max(3, Math.min(12, Math.round(n / 5)))
  const start = performance.now()
  const bits = Array.from({ length: count }, (_, i) => {
    const s = glyph("gold", "paper", 2)
    s.position.set(from.x + (Math.random() - 0.5) * 60, from.y + (Math.random() - 0.5) * 20)
    s.eventMode = "none"
    G.fx.addChild(s)
    return { s, x0: s.x, y0: s.y, d: i * 45, arc: 40 + Math.random() * 60 }
  })
  const plus = txt(`+${n}`, { size: 18, title: true, ax: 0, ay: 0.5, color: palette.accent })
  const g0 = (G.scene as { root?: Container } | null)?.root?.getChildByLabel("goldCount", true) as Text | null
  if (g0 && !g0.destroyed) {
    const p = G.fx.toLocal(g0.toGlobal({ x: 0, y: 0 }))
    plus.position.set(p.x + g0.width * (1 - g0.anchor.x) + 12, p.y + g0.height * (0.5 - g0.anchor.y))
  } else plus.position.set(to.x + 46, to.y + 2)
  plus.alpha = 0
  plus.eventMode = "none"
  G.fx.addChild(plus)
  const DUR = 520
  const total = DUR + count * 45
  let ticked = 0
  const tick = () => {
    const e = performance.now() - start
    for (const b of bits) {
      if (b.s.destroyed) continue
      const k = Math.max(0, Math.min(1, (e - b.d) / DUR))
      const q = k * k * (3 - 2 * k)
      b.s.x = b.x0 + (to.x - b.x0) * q
      b.s.y = b.y0 + (to.y - b.y0) * q - Math.sin(Math.PI * q) * b.arc
      b.s.scale.set(2 * (1 - 0.4 * q))
      if (k >= 1) {
        b.s.destroy()
        ticked++
        if (ticked % 2 === 1) audio.play("coin")
      }
    }
    const gT = (G.scene as { root?: Container } | null)?.root?.getChildByLabel("goldCount", true) as Text | null
    const kk = Math.max(0, Math.min(1, (e - DUR * 0.6) / (total - DUR * 0.6)))
    if (gT && !gT.destroyed) gT.text = String(Math.round(before + n * kk))
    plus.alpha = e < DUR * 0.6 ? 0 : e < total + 500 ? 1 : Math.max(0, 1 - (e - total - 500) / 300)
    if (e > total + 800) {
      G.app.ticker.remove(tick)
      for (const b of bits) if (!b.s.destroyed) b.s.destroy()
      if (gT && !gT.destroyed) gT.text = String(before + n)
      plus.destroy()
    }
  }
  G.app.ticker.add(tick)
}

export function hpBar(hp: number, max: number, w: number, h = 6): Graphics {
  const g = new Graphics()
  g.rect(0, 0, w, h).fill({ color: SHADOW })
  const f = Math.max(0, Math.min(1, hp / max))
  g.rect(0, 0, Math.round(w * f), h).fill({ color: palette.accent })
  return g
}
