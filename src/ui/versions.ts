import { Container, Graphics } from "pixi.js"
import { getLang } from "../engine/i18n"
import { G, W } from "../engine/services"
import { applyUpdate, BUILD, CHANGELOG, type ChangeEntry, compareVersions, setUpdateAlertVisible, updateInfo, VERSION } from "../engine/version"
import { PAPER, SHADOW, palette } from "../gfx/palette"
import { scrollPanel } from "./codex"
import { overlayBase } from "./hud"
import { button, txt } from "./kit"

const GREY = 0xa9a59b

export function showVersions(onlyPending = false, back?: () => void): void {
  const { layer, close } = overlayBase()
  setUpdateAlertVisible(false)
  layer.on("destroyed", () => setUpdateAlertVisible(true))
  const fr = getLang() === "fr"
  const info = updateInfo()
  const pending = info?.pending ?? []
  const head = txt(onlyPending && info ? (fr ? "Mise à jour disponible" : "Update available") : "Versions", { size: 26, title: true, ax: 0.5, color: palette.accent })
  head.position.set(W / 2, 14)
  layer.addChild(head)
  const sub = txt(info ? `v${VERSION} → v${info.version}` : `v${BUILD}`, { size: 16, ax: 0.5, color: GREY })
  sub.position.set(W / 2, 44)
  layer.addChild(sub)
  const installed = CHANGELOG.filter((e) => compareVersions(e.version, VERSION) <= 0)
  const render = (c: Container): number => {
    let y = 6
    const heading = (s: string, color: number) => {
      const tt = txt(s, { size: 15, color })
      tt.position.set(12, y)
      c.addChild(tt)
      const line = new Graphics()
      line.rect(12, y + 20, W - 24, 1).fill({ color })
      c.addChild(line)
      y += 30
    }
    const entry = (e: ChangeEntry, fresh: boolean) => {
      const tt = txt(`v${e.version}`, { size: 20, color: fresh ? palette.accent : PAPER })
      tt.position.set(12, y)
      c.addChild(tt)
      const d = txt(e.date + (e.store && fresh ? " · Play Store" : ""), { size: 14, ax: 1, color: GREY })
      d.position.set(W - 12, y + 4)
      c.addChild(d)
      y += 26
      for (const line of fr ? e.fr : e.en) {
        const b = txt(`• ${line}`, { size: 16, color: fresh ? PAPER : GREY, wrap: W - 40 })
        b.position.set(20, y)
        c.addChild(b)
        y += b.height + 4
      }
      y += 12
    }
    if (info) {
      heading(fr ? "À installer" : "To install", palette.accent)
      if (pending.length) pending.forEach((e) => entry(e, true))
      else {
        const m = txt(fr ? "• Correctifs mineurs." : "• Minor fixes.", { size: 16, color: PAPER })
        m.position.set(20, y)
        c.addChild(m)
        y += 32
      }
      if (!onlyPending) heading(fr ? "Installées" : "Installed", SHADOW + 0x555555)
    }
    if (!onlyPending || !info) installed.forEach((e) => entry(e, false))
    return y
  }
  scrollPanel(layer, 70, G.H - 58, render)
  const done = () => {
    close()
    back?.()
  }
  if (info) {
    const bw = (W - 36) / 2
    const closeB = button(fr ? "Plus tard" : "Later", bw, 42, done, { icon: "back" })
    closeB.position.set(12, G.H - 50)
    layer.addChild(closeB)
    const label = info.store ? "Play Store" : fr ? "Mettre à jour" : "Update"
    const go = button(label, bw, 42, () => void applyUpdate(info), { accent: true, icon: "reset" })
    go.position.set(24 + bw, G.H - 50)
    layer.addChild(go)
  } else {
    const closeB = button(fr ? "Fermer" : "Close", 180, 42, done, { icon: "back" })
    closeB.position.set(W / 2 - 90, G.H - 50)
    layer.addChild(closeB)
  }
}
