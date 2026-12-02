import { Container, Graphics } from "pixi.js"
import { ACT_ROOT_SEMI, audio, DEFAULT_SCALES, SCALES } from "../engine/audio"
import { getLang, t } from "../engine/i18n"
import { G, W, persist } from "../engine/services"
import { INK, PAPER, SHADOW, palette } from "../gfx/palette"
import { overlayBase } from "./hud"
import { button, txt } from "./kit"

const NOTE_NAMES = { fr: ["Do", "Do♯", "Ré", "Ré♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯", "La", "La♯", "Si"], en: ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"] }
const WHITE = [0, 2, 4, 5, 7, 9, 11]

export function showScales(onClose?: () => void): void {
  const { layer, close } = overlayBase()
  const lang = getLang() === "fr" ? "fr" : "en"
  const name = (id: string) => SCALES.find((s) => s.id === id)?.[lang] ?? id
  let act = audio.currentAct()
  let lit = -1
  const timers: number[] = []
  const stop = () => timers.splice(0).forEach((h) => window.clearTimeout(h))

  const head = txt(t("scaleTitle"), { size: 26, title: true, ax: 0.5, color: palette.accent })
  head.position.set(W / 2, 22)
  layer.addChild(head)
  const body = new Container()
  layer.addChild(body)

  const chosen = () => G.settings.scales?.[act] ?? null
  const effective = () => chosen() ?? DEFAULT_SCALES[act]

  const drawPiano = (y: number) => {
    const g = new Graphics()
    const root = ACT_ROOT_SEMI[act]
    const sc = SCALES.find((s) => s.id === effective())!.s
    const inScale = new Set<number>([...sc.map((v) => v + root), ...sc.map((v) => v + root + 12), root + 24])
    const keys = 15
    const kw = Math.floor((W - 24) / keys)
    const x0 = Math.floor((W - kw * keys) / 2)
    const wh = 92
    const bh = 56
    const first = WHITE.indexOf(root)
    const semiAt = (i: number) => Math.floor((first + i) / 7) * 12 + WHITE[(first + i) % 7]
    const labels = new Container()
    for (let i = 0; i < keys; i++) {
      const semi = semiAt(i)
      const on = inScale.has(semi)
      const isRoot = on && (semi - root) % 12 === 0
      const isLit = semi === lit
      g.rect(x0 + i * kw, y, kw - 2, wh).fill({ color: isLit ? PAPER : on ? (isRoot ? palette.accent : PAPER) : SHADOW + 0x222222 })
      if (on) g.rect(x0 + i * kw + 3, y + wh - 10, kw - 8, 5).fill({ color: isRoot ? PAPER : palette.accent, alpha: isLit ? 0.3 : 1 })
      if (isLit) g.rect(x0 + i * kw, y, kw - 2, wh).stroke({ color: palette.accent, width: 3 })
      if (on && isRoot) {
        const l = txt(NOTE_NAMES[lang][semi % 12], { size: 13, ax: 0.5, color: INK })
        l.position.set(x0 + i * kw + (kw - 2) / 2, y + wh - 26)
        labels.addChild(l)
      }
    }
    for (let i = 0; i < keys - 1; i++) {
      const w = WHITE[(first + i) % 7]
      if (w === 4 || w === 11) continue
      const semi = semiAt(i) + 1
      const on = inScale.has(semi)
      const isRoot = on && (semi - root) % 12 === 0
      const bx = x0 + i * kw + kw * 0.65
      const bw = kw * 0.66
      g.rect(bx, y, bw, bh).fill({ color: semi === lit ? PAPER : on ? (isRoot ? palette.accent : palette.accentDim) : INK })
      g.rect(bx, y, bw, bh).stroke({ color: on ? palette.accent : SHADOW, width: 1.5 })
      if (on) g.rect(bx + 3, y + bh - 9, bw - 6, 4).fill({ color: isRoot ? PAPER : palette.accent })
    }
    body.addChild(g, labels)
    return y + wh
  }

  const render = () => {
    body.removeChildren().forEach((c) => c.destroy({ children: true }))
    let y = 54
    const tabW = Math.floor((W - 40) / 3)
    for (let a = 0; a < 3; a++) {
      const b = button(t("scaleAct", { n: a + 1 }), tabW - 6, 34, () => {
        stop()
        lit = -1
        act = a
        render()
      }, { accent: a === act, size: 17 })
      b.position.set(20 + a * tabW + 3, y)
      body.addChild(b)
    }
    y += 46
    const cap = txt(`${NOTE_NAMES[lang][ACT_ROOT_SEMI[act]]} · ${name(effective())}`, { size: 20, ax: 0.5, color: palette.accent })
    cap.anchor.set(0.5, 0)
    cap.position.set(W / 2, y)
    body.addChild(cap)
    y += cap.height + 10
    y = drawPiano(y) + 10
    const hint = txt(t("scaleHint"), { size: 14, ax: 0.5, align: "center", wrap: W - 40, color: SHADOW + 0x777777 })
    hint.position.set(W / 2, y)
    body.addChild(hint)
    y += hint.height + 8
    const items: (string | null)[] = [null, ...SCALES.map((s) => s.id)]
    const colW = Math.floor((W - 30) / 2)
    const rows = Math.ceil(items.length / 2)
    const rowH = Math.max(30, Math.min(40, Math.floor((G.H - y - 64) / rows)))
    items.forEach((id, i) => {
      const label = id ? name(id) : t("scaleDefault")
      const sel = chosen() === id
      const b = button(label, colW - 6, rowH - 5, () => pick(id), { accent: sel, size: rowH < 36 ? 14 : 16 })
      b.position.set(15 + (i % 2) * colW + 3, y + Math.floor(i / 2) * rowH)
      body.addChild(b)
    })
  }

  const pick = (id: string | null) => {
    const arr = [...(G.settings.scales ?? [null, null, null])]
    while (arr.length < 3) arr.push(null)
    arr[act] = id
    G.settings.scales = arr
    audio.setScales(arr)
    persist()
    stop()
    lit = -1
    render()
    const sid = id ?? DEFAULT_SCALES[act]
    const gap = audio.previewScale(act, sid)
    if (!gap) return
    const sc = SCALES.find((s) => s.id === sid)!.s
    const root = ACT_ROOT_SEMI[act]
    for (let i = 0; i <= 7; i++) {
      const semi = root + sc[i % 7] + (i === 7 ? 12 : 0)
      timers.push(window.setTimeout(() => {
        if (layer.destroyed) return
        lit = semi
        render()
      }, i * gap * 1000))
    }
    timers.push(window.setTimeout(() => {
      if (layer.destroyed) return
      lit = -1
      render()
    }, 9 * gap * 1000))
  }

  render()
  const done = button(t("close"), 160, 40, () => {
    stop()
    close()
    onClose?.()
  }, { icon: "back" })
  done.position.set(W / 2 - 80, G.H - 52)
  layer.addChild(done)
}
