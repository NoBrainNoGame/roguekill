import { getLang } from "./i18n"
import { STANDALONE } from "./version"

const VAPID_PUBLIC = "BFqq4OTrcGSqiMdQPxWWPWtFdBMZ4YmTEzWwQS0vH5ORDHvYP_tNjDTnFF5POjI9Cc-Nyv92EzqYP2NLgQmyS0M"
const SCOPE = "/push/"
const K_ASKED = "roguekill.push.asked"
const K_PING = "roguekill.push.ping"

export type PushState = "unsupported" | "denied" | "on" | "off"

let known: PushState = "off"
export const pushNow = (): PushState => (pushSupported() ? (typeof Notification !== "undefined" && Notification.permission === "denied" ? "denied" : known) : "unsupported")

const b64 = (s: string): Uint8Array<ArrayBuffer> => {
  const p = (s + "=".repeat((4 - (s.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/")
  const raw = atob(p)
  const out = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

export const pushSupported = (): boolean => !STANDALONE && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && location.protocol === "https:"

async function registration(): Promise<ServiceWorkerRegistration> {
  const r = (await navigator.serviceWorker.getRegistration(SCOPE)) ?? (await navigator.serviceWorker.register("/push/sw.js", { scope: SCOPE }))
  if (r.active) return r
  await new Promise<void>((res) => {
    const w = r.installing ?? r.waiting
    if (!w) return res()
    w.addEventListener("statechange", () => w.state === "activated" && res())
    setTimeout(res, 4000)
  })
  return r
}

async function current(): Promise<PushSubscription | null> {
  const r = await navigator.serviceWorker.getRegistration(SCOPE)
  return (await r?.pushManager.getSubscription()) ?? null
}

export async function pushState(): Promise<PushState> {
  if (!pushSupported()) return "unsupported"
  if (Notification.permission === "denied") return "denied"
  try {
    known = Notification.permission === "granted" && (await current()) ? "on" : "off"
  } catch {
    known = "off"
  }
  return known
}

async function send(sub: PushSubscription): Promise<boolean> {
  const r = await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ subscription: sub.toJSON(), lang: getLang() }),
  })
  return r.ok
}

export async function enablePush(): Promise<PushState> {
  if (!pushSupported()) return "unsupported"
  markAsked()
  const perm = await Notification.requestPermission()
  if (perm !== "granted") return perm === "denied" ? "denied" : "off"
  try {
    const r = await registration()
    const sub = (await r.pushManager.getSubscription()) ?? (await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(VAPID_PUBLIC) }))
    known = (await send(sub)) ? "on" : "off"
  } catch {
    known = "off"
  }
  return known
}

export async function disablePush(): Promise<PushState> {
  try {
    const sub = await current()
    if (sub) {
      await fetch("/api/push/unsubscribe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => undefined)
      await sub.unsubscribe()
    }
  } catch {}
  return pushState()
}

const read = (k: string): string | null => {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
const write = (k: string, v: string): void => {
  try {
    localStorage.setItem(k, v)
  } catch {}
}

export const pushAsked = (): boolean => !!read(K_ASKED)
export const markAsked = (): void => write(K_ASKED, "1")

export async function pushBoot(version: string): Promise<void> {
  if (!pushSupported() || location.hostname === "localhost") return
  await pushState()
  try {
    const sub = await current()
    if (sub && Notification.permission === "granted") await send(sub)
  } catch {}
  if (read(K_PING) === version) return
  write(K_PING, version)
  fetch("/api/push/notify", { method: "POST" }).catch(() => undefined)
}
