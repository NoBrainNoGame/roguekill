import log from "../../changelog.json"
import { getLang } from "./i18n"

declare const __BUILD__: string
declare const __STANDALONE__: boolean
export const BUILD: string = __BUILD__
export const STANDALONE: boolean = typeof __STANDALONE__ !== "undefined" && __STANDALONE__

export type ChangeEntry = { version: string; date: string; fr: string[]; en: string[]; store?: number; push?: { fr: string; en: string } }
export type UpdateInfo = { build: string; version: string; pending: ChangeEntry[]; store: boolean }

export const CHANGELOG: ChangeEntry[] = log as ChangeEntry[]
export const VERSION: string = BUILD.split("+")[0]
export const PLAY_URL = "https://play.google.com/store/apps/details?id=fr.nobrainnogame.roguekill"

export function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map(Number)
  const pb = b.split(".").map(Number)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0)
    if (d) return d
  }
  return 0
}

function detectShell(): number {
  try {
    const q = new URLSearchParams(location.search).get("twa")
    if (q) sessionStorage.setItem("rk-twa", q)
    else if (document.referrer.startsWith("android-app://")) sessionStorage.setItem("rk-twa", sessionStorage.getItem("rk-twa") ?? "1")
    return Number(sessionStorage.getItem("rk-twa") ?? 0) || 0
  } catch {
    return 0
  }
}

export const SHELL: number = detectShell()
export const isAndroidApp = (): boolean => SHELL > 0

export function pendingUpdates(remote: ChangeEntry[], local = VERSION): ChangeEntry[] {
  return remote.filter((e) => compareVersions(e.version, local) > 0)
}

export function needsStore(pending: ChangeEntry[], shell = SHELL): boolean {
  return shell > 0 && pending.some((e) => (e.store ?? 0) > shell)
}

let latest: UpdateInfo | null = null
export const updateInfo = (): UpdateInfo | null => latest

export function showVersionTag(): void {
  const el = document.createElement("div")
  el.textContent = `v${BUILD}`
  el.style.cssText = "position:fixed;right:4px;bottom:2px;font:11px VT323,monospace;color:#fff;opacity:.28;pointer-events:none;z-index:50;user-select:none"
  document.body.appendChild(el)
}

export async function applyUpdate(info: UpdateInfo | null = latest): Promise<void> {
  if (info?.store) {
    window.open(PLAY_URL, "_blank", "noopener")
    return
  }
  try {
    const r = await navigator.serviceWorker?.getRegistration()
    await r?.update()
    await r?.unregister()
  } catch {}
  try {
    const keys = await caches.keys()
    await Promise.all(keys.map((k) => caches.delete(k)))
  } catch {}
  const url = new URL(location.href)
  url.searchParams.set("v", String(Date.now()))
  location.replace(url.toString())
}

function alertButton(info: UpdateInfo, onOpen: (info: UpdateInfo) => void): void {
  const fr = getLang() === "fr"
  const n = Math.max(1, info.pending.length)
  const label = fr ? (n > 1 ? `${n} mises à jour disponibles` : "1 mise à jour disponible") : n > 1 ? `${n} updates available` : "1 update available"
  let el = document.getElementById("rk-update") as HTMLButtonElement | null
  if (!el) {
    el = document.createElement("button")
    el.id = "rk-update"
    el.style.cssText = "position:fixed;left:50%;top:calc(env(safe-area-inset-top) + 8px);transform:translateX(-50%);z-index:60;font:18px VT323,monospace;padding:6px 14px;background:#07070b;color:#f2efe6;border:2px solid #f2efe6;border-radius:6px;box-shadow:3px 3px 0 #000;cursor:pointer;white-space:nowrap"
    document.body.appendChild(el)
  }
  el.textContent = `⟳ ${label}`
  el.onclick = () => onOpen(latest ?? info)
}

export function setUpdateAlertVisible(on: boolean): void {
  const el = document.getElementById("rk-update")
  if (el) el.style.visibility = on ? "visible" : "hidden"
}

export function watchUpdates(onOpen: (info: UpdateInfo) => void, ms = 10000): void {
  if (BUILD.endsWith("+dev") || import.meta.env.DEV) return
  const check = async () => {
    try {
      const res = await fetch(`/version.json?t=${Date.now()}`, { cache: "no-store" })
      if (!res.ok) return
      const data = (await res.json()) as { build?: string; version?: string; changelog?: ChangeEntry[] }
      if (!data.build || data.build === BUILD) return
      const pending = pendingUpdates(data.changelog ?? [])
      latest = { build: data.build, version: data.version ?? data.build.split("+")[0], pending, store: needsStore(pending) }
      alertButton(latest, onOpen)
    } catch {}
  }
  setInterval(() => void check(), ms)
  setTimeout(() => void check(), 2500)
}
