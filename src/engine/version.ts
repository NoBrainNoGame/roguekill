import { getLang } from "./i18n"

declare const __BUILD__: string
export const BUILD: string = __BUILD__

export function showVersionTag(): void {
  const el = document.createElement("div")
  el.textContent = `v${BUILD}`
  el.style.cssText = "position:fixed;right:4px;bottom:2px;font:11px VT323,monospace;color:#fff;opacity:.28;pointer-events:none;z-index:50;user-select:none"
  document.body.appendChild(el)
}

function prompt(): void {
  if (document.getElementById("rk-update")) return
  const fr = getLang() === "fr"
  const el = document.createElement("button")
  el.id = "rk-update"
  el.textContent = fr ? "Mise à jour disponible · Actualiser" : "Update available · Refresh"
  el.style.cssText = "position:fixed;left:50%;top:calc(env(safe-area-inset-top) + 8px);transform:translateX(-50%);z-index:60;font:18px VT323,monospace;padding:6px 14px;background:#07070b;color:#f2efe6;border:2px solid #f2efe6;border-radius:6px;box-shadow:3px 3px 0 #000;cursor:pointer"
  el.onclick = async () => {
    el.disabled = true
    try {
      const r = await navigator.serviceWorker?.getRegistration()
      await r?.update()
    } catch {}
    location.reload()
  }
  document.body.appendChild(el)
}

export function watchUpdates(ms = 10000): void {
  if (BUILD.endsWith("+dev") || import.meta.env.DEV) return
  const check = async () => {
    try {
      const res = await fetch(`/version.json?t=${Date.now()}`, { cache: "no-store" })
      if (!res.ok) return
      const { build } = (await res.json()) as { build?: string }
      if (build && build !== BUILD) prompt()
    } catch {}
  }
  setInterval(() => void check(), ms)
}
