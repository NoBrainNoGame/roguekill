import { audio } from "../engine/audio"
import { getLang } from "../engine/i18n"
import { G, W } from "../engine/services"
import type { Loc } from "../game/types"
import { palette } from "../gfx/palette"
import { overlayBase } from "./hud"
import { scrollPanel } from "./codex"
import { button, txt } from "./kit"

export const TUTORIALS: { id: string; title: Loc }[] = [
  { id: "ReatnTXUZ3k", title: { fr: "Lire une carte du deck", en: "Reading a deck card" } },
  { id: "RrH0Mut18ug", title: { fr: "La jauge de timing", en: "The timing gauge" } },
  { id: "glqdvxS5qdo", title: { fr: "Les intentions ennemies", en: "Enemy intents" } },
  { id: "sKzDHbPUvZU", title: { fr: "Déplacements et terrains", en: "Movement & terrain" } },
  { id: "Jp6nW-JWRrM", title: { fr: "Les trous de ver", en: "Wormholes" } },
  { id: "y4kXn9zB9ro", title: { fr: "Les statuts", en: "Statuses" } },
  { id: "ma7yl5XtuoA", title: { fr: "Les traits d'ennemi", en: "Enemy traits" } },
  { id: "FYXBkc-YT7o", title: { fr: "Lignées et réactions", en: "Lineages & reactions" } },
  { id: "d73tTlKsfxA", title: { fr: "Les atouts de lignée", en: "Lineage perks" } },
  { id: "_if4kx7JmIE", title: { fr: "Surcharge et invocations", en: "Surge & summons" } },
  { id: "HFyri4Cq4dk", title: { fr: "La Corruption", en: "Corruption" } },
  { id: "zI_qj1DrWk4", title: { fr: "La méta-progression", en: "Meta-progression" } },
  { id: "pisynm1auLY", title: { fr: "Les ultis de lignée", en: "Lineage ultis" } },
  { id: "ubth_g60Q0Q", title: { fr: "Choisir ses lignées", en: "Choosing lineages" } },
  { id: "XruMkMTGo08", title: { fr: "Les synergies", en: "Synergies" } },
  { id: "H4RFjihPgxQ", title: { fr: "La Photonique : le Rayon", en: "Photonics: the Beam" } },
  { id: "SPew2ua_zsM", title: { fr: "Le Prisme et la Supernova", en: "The Prism and the Supernova" } },
  { id: "nQ4c_eQzRCA", title: { fr: "La Puissance", en: "Power" } },
  { id: "m-1Shw-84XE", title: { fr: "Tectonique et Terraformation", en: "Tectonics & Terraforming" } },
]

export function showTutorials(back?: () => void): void {
  const { layer, close } = overlayBase()
  const fr = getLang() === "fr"
  const head = txt(fr ? "Tutoriels" : "Tutorials", { size: 26, title: true, ax: 0.5, color: palette.accent })
  head.position.set(W / 2, 14)
  layer.addChild(head)
  const sub = txt(fr ? "Vidéos YouTube · 30 secondes" : "YouTube videos · narrated in French", { size: 15, ax: 0.5, color: 0xa9a59b })
  sub.position.set(W / 2, 46)
  layer.addChild(sub)
  const bw = Math.min(320, W - 40)
  const step = 52
  scrollPanel(layer, 76, G.H - 60, (c) => {
    TUTORIALS.forEach((v, i) => {
      const b = button(v.title[fr ? "fr" : "en"], bw, step - 8, () => playTutorial(v.id), { icon: "play" })
      b.position.set(W / 2 - bw / 2, 4 + i * step)
      c.addChild(b)
    })
    return 8 + TUTORIALS.length * step
  })
  const closeB = button(fr ? "Fermer" : "Close", 180, 42, () => {
    close()
    back?.()
  }, { icon: "back" })
  closeB.position.set(W / 2 - 90, G.H - 50)
  layer.addChild(closeB)
}

export function playTutorial(id: string): void {
  const fr = getLang() === "fr"
  const wrap = document.createElement("div")
  wrap.style.cssText = "position:fixed;inset:0;z-index:1000;background:rgba(10,9,8,.94);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom);font-family:inherit"
  const frame = document.createElement("iframe")
  frame.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0&modestbranding=1&hl=${fr ? "fr" : "en"}`
  frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen"
  frame.allowFullscreen = true
  frame.referrerPolicy = "strict-origin-when-cross-origin"
  frame.style.cssText = "border:0;border-radius:8px;background:#000;height:min(80vh,calc(92vw*16/9));aspect-ratio:9/16;max-width:92vw"
  const bar = document.createElement("div")
  bar.style.cssText = "display:flex;gap:10px"
  const mk = (label: string, fn: () => void) => {
    const b = document.createElement("button")
    b.textContent = label
    b.style.cssText = "font:inherit;font-size:16px;padding:10px 18px;border-radius:6px;border:2px solid #e8e2d2;background:#141210;color:#e8e2d2;cursor:pointer"
    b.onclick = fn
    bar.appendChild(b)
  }
  const wasPaused = document.hidden
  audio.setPaused(true)
  const close = () => {
    wrap.remove()
    window.removeEventListener("keydown", onKey)
    if (!wasPaused && !document.hidden) audio.setPaused(false)
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") close()
  }
  window.addEventListener("keydown", onKey)
  mk(fr ? "✕ Fermer" : "✕ Close", close)
  mk("YouTube ↗", () => window.open(`https://www.youtube.com/shorts/${id}`, "_blank", "noopener"))
  wrap.append(frame, bar)
  wrap.onclick = (e) => {
    if (e.target === wrap) close()
  }
  document.body.appendChild(wrap)
}
