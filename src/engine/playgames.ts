import { G } from "./services"
import { achievementIds } from "../game/meta"
import { isAndroidApp } from "./version"

// Bridges achievements to Google Play Games (Android TWA postMessage) and Steam (Electron preload).
type State = { available: boolean; auth: boolean }
export type DesktopBridge = {
  platform: string
  openExternal?: (url: string) => void
  steam?: {
    available: boolean
    unlock: (ids: string[]) => void
  }
}

declare global {
  interface Window {
    rkDesktop?: DesktopBridge
  }
}

let port: MessagePort | null = null
const state: State = { available: false, auth: false }
const listeners = new Set<() => void>()
const steamSynced = new Set<string>()

const send = (msg: object) => port?.postMessage(JSON.stringify(msg))

function onMessage(e: MessageEvent): void {
  let m: { t?: string; available?: boolean; auth?: boolean }
  try {
    m = typeof e.data === "string" ? JSON.parse(e.data) : e.data
  } catch {
    return
  }
  if (m?.t !== "state") return
  const wasAuth = state.auth
  state.available = !!m.available
  state.auth = !!m.auth
  if (state.auth && !wasAuth) syncAchievements()
  listeners.forEach((f) => f())
}

export function initPlayGames(): void {
  if (window.rkDesktop?.steam?.available) syncAchievements()
  if (!isAndroidApp()) return
  window.addEventListener("message", (e) => {
    const p = e.ports?.[0]
    if (!p) return
    port?.close()
    port = p
    port.onmessage = onMessage
    send({ t: "hello" })
  })
}

export function syncAchievements(): void {
  const ids = G.meta ? achievementIds(G.meta) : []
  if (port && state.auth) send({ t: "unlock", ids })
  const steam = window.rkDesktop?.steam
  if (steam?.available) {
    const fresh = ids.filter((id) => !steamSynced.has(id))
    if (fresh.length) {
      for (const id of fresh) steamSynced.add(id)
      steam.unlock(fresh)
    }
  }
}

const openUi = (path: "achievements" | "signin"): void => {
  location.href = `intent://playgames/${path}#Intent;scheme=roguekill;package=fr.nobrainnogame.roguekill;end`
}

export const playGames = {
  get available(): boolean {
    return !!port && state.available
  },
  get signedIn(): boolean {
    return state.auth
  },
  signIn: () => openUi("signin"),
  showAchievements: () => openUi("achievements"),
  onChange(f: () => void): () => void {
    listeners.add(f)
    return () => listeners.delete(f)
  },
}
