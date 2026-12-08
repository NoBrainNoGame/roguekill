import { Container } from "pixi.js"
import { audio } from "../engine/audio"
import { getLang, t, type UiKey } from "../engine/i18n"
import { triggerGlitch } from "../engine/pixi"
import { G, W } from "../engine/services"
import { createQuickRun } from "../game/run"
import type { ArcadeKind, QuickConfig, QuickMode } from "../game/types"
import { palette } from "../gfx/palette"
import { overlayBase } from "./hud"
import { button, txt } from "./kit"

let lastCfg: QuickConfig = { act: 1, mode: "normal" }

const MINI_META: { id: ArcadeKind; fr: string; en: string; descFr: string; descEn: string; icon: string }[] = [
  { id: "invaders", fr: "La Brèche", en: "The Rift", descFr: "Tir arcade contre une horde descendante", descEn: "Arcade shooter against a descending horde", icon: "shoot" },
  { id: "maze", fr: "Les Galeries", en: "The Galleries", descFr: "Labyrinthe d'éclats face aux chasseurs", descEn: "Shard maze evading hunters", icon: "boot" },
  { id: "bomber", fr: "L'Arène", en: "The Arena", descFr: "Pose de charges explosives dans l'arène", descEn: "Plant explosive charges in the arena", icon: "boom" },
  { id: "rocks", fr: "La Dérive", en: "The Drift", descFr: "Esquive et tir dans un champ de débris", descEn: "Dodge and shoot through drifting shards", icon: "spark" },
]

export function quickModeLabel(mode: QuickMode): string {
  const fr = getLang() === "fr"
  if (mode === "normal") return t("quickNormal")
  if (mode === "elite") return t("quickElite")
  if (mode === "boss") return t("quickBoss")
  const m = MINI_META.find((x) => x.id === mode)
  return m ? (fr ? m.fr : m.en) : mode
}

export function enterQuickBattle(cfg: QuickConfig): void {
  lastCfg = { act: cfg.act, mode: cfg.mode }
  if (G.run && !G.run.quick) G.savedRun = G.run
  audio.play("door")
  triggerGlitch(0.8, 250)
  G.run = createQuickRun(G.meta, lastCfg)
}

export function showQuickBattle(onLaunch: (cfg: QuickConfig) => void, onClose?: () => void): void {
  const { layer, close } = overlayBase()
  const body = new Container()
  layer.addChild(body)
  let act: 1 | 2 | 3 = lastCfg.act
  let mode: QuickMode = lastCfg.mode

  const render = () => {
    body.removeChildren().forEach((c) => c.destroy({ children: true }))
    const fr = getLang() === "fr"

    const head = txt(t("quickBattle").toUpperCase(), { size: 26, title: true, ax: 0.5, color: palette.accent })
    head.position.set(W / 2, 22)
    body.addChild(head)

    const sub = txt(t("quickSub"), { size: 16, ax: 0.5, align: "center", wrap: W - 36, color: 0xa9a59b })
    sub.position.set(W / 2, 56)
    body.addChild(sub)

    // Act selector
    const actLbl = txt(fr ? "Acte" : "Act", { size: 17, ax: 0.5, color: palette.accent })
    actLbl.position.set(W / 2, 102)
    body.addChild(actLbl)

    const actW = 98
    const actGap = 8
    const actX0 = Math.floor((W - (actW * 3 + actGap * 2)) / 2)
    ;([1, 2, 3] as const).forEach((a, i) => {
      const b = button(t("act", { n: a }), actW, 42, () => {
        act = a
        audio.setDrone(a, [0, 5, 10][a - 1])
        render()
      }, { accent: act === a, size: 18 })
      b.position.set(actX0 + i * (actW + actGap), 126)
      body.addChild(b)
    })

    const actHint = txt(t(`quickActHint${act}` as UiKey), { size: 15, ax: 0.5, align: "center", wrap: W - 36, color: 0xa9a59b })
    actHint.position.set(W / 2, 174)
    body.addChild(actHint)

    // Combat nature selector
    const cmbLbl = txt(t("quickModeCombat"), { size: 17, ax: 0.5, color: palette.accent })
    cmbLbl.position.set(W / 2, 206)
    body.addChild(cmbLbl)

    const combats: { id: QuickMode; label: string; icon: string }[] = [
      { id: "normal", label: t("quickNormal"), icon: "strike" },
      { id: "elite", label: t("quickElite"), icon: "fire" },
      { id: "boss", label: t("quickBoss"), icon: "skull" },
    ]
    combats.forEach((c, i) => {
      const b = button(c.label, actW, 44, () => {
        mode = c.id
        render()
      }, { accent: mode === c.id, size: 17, icon: c.icon })
      b.position.set(actX0 + i * (actW + actGap), 230)
      body.addChild(b)
    })

    // Minigame selector
    const miniLbl = txt(t("quickModeMini"), { size: 17, ax: 0.5, color: palette.accent })
    miniLbl.position.set(W / 2, 290)
    body.addChild(miniLbl)

    const miniW = 150
    const miniGap = 10
    const miniX0 = Math.floor((W - (miniW * 2 + miniGap)) / 2)
    MINI_META.forEach((m, i) => {
      const col = i % 2
      const row = Math.floor(i / 2)
      const b = button(fr ? m.fr : m.en, miniW, 44, () => {
        mode = m.id
        render()
      }, { accent: mode === m.id, size: 17, icon: m.icon })
      b.position.set(miniX0 + col * (miniW + miniGap), 314 + row * 52)
      body.addChild(b)
    })

    // Selected mode hint
    const miniInfo = MINI_META.find((m) => m.id === mode)
    const modeDesc = miniInfo
      ? (fr ? miniInfo.descFr : miniInfo.descEn)
      : mode === "boss"
        ? (fr ? "Affronte un gardien d'acte généré aléatoirement" : "Face a randomly generated act guardian")
        : mode === "elite"
          ? (fr ? "Combat élite intense avec ennemis renforcés" : "Intense elite encounter with tougher foes")
          : (fr ? "Escarmouche tactique rapide" : "Quick tactical skirmish")
    const descT = txt(modeDesc, { size: 15, ax: 0.5, align: "center", wrap: W - 40, color: 0xa9a59b })
    descT.position.set(W / 2, 424)
    body.addChild(descT)

    // Launch + Close buttons
    const launch = button(t("quickLaunch"), 240, 48, () => {
      const cfg: QuickConfig = { act, mode }
      close()
      onLaunch(cfg)
    }, { accent: true, icon: "play" })
    launch.position.set(W / 2 - 120, G.H - 114)
    body.addChild(launch)

    const done = button(t("close"), 160, 40, () => {
      close()
      onClose?.()
    }, { icon: "back" })
    done.position.set(W / 2 - 80, G.H - 56)
    body.addChild(done)
  }

  render()
}
