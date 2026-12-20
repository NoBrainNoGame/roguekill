import { G } from "./services"
import { achievementIds } from "../game/meta"
import { isAndroidApp } from "./version"

// Google Play Games bridge: the Android shell opens a TWA postMessage channel and hands us a port.
type State = { available: boolean; auth: boolean }

let port: MessagePort | null = null
const state: State = { available: false, auth: false }
const listeners = new Set<() => void>()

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
  if (!port || !state.auth) return
  send({ t: "unlock", ids: G.meta ? achievementIds(G.meta) : [] })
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
