import { neon } from "@neondatabase/serverless"
import webpush from "web-push"

type Entry = { version: string; fr: string[]; en: string[]; push?: { fr: string; en: string } }
type Row = { endpoint: string; p256dh: string; auth: string; lang: string }

export const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } })

export function db() {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error("DATABASE_URL missing")
  return neon(url)
}

let ready = false
export async function ensureSchema(): Promise<void> {
  if (ready) return
  const sql = db()
  await sql`CREATE TABLE IF NOT EXISTS push_subs (
    endpoint text PRIMARY KEY,
    p256dh text NOT NULL,
    auth text NOT NULL,
    lang text NOT NULL DEFAULT 'fr',
    last_version text,
    created_at timestamptz NOT NULL DEFAULT now()
  )`
  ready = true
}

export function configured(): boolean {
  return !!(process.env.DATABASE_URL && process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY)
}

const semver = (v: string): number[] => v.split(".").map((x) => parseInt(x, 10) || 0)
const newer = (a: string, b: string): boolean => {
  const x = semver(a)
  const y = semver(b)
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]
  return false
}

export function announcement(changelog: Entry[]): Entry | null {
  let best: Entry | null = null
  for (const e of changelog) if (semver(e.version)[2] === 0 && (!best || newer(e.version, best.version))) best = e
  return best
}

export async function loadChangelog(origin: string): Promise<Entry[]> {
  const r = await fetch(new URL("/version.json", origin), { cache: "no-store" })
  if (!r.ok) throw new Error(`version.json ${r.status}`)
  const v = (await r.json()) as { changelog?: Entry[] }
  return v.changelog ?? []
}

function payload(e: Entry, lang: string): string {
  const l = lang === "en" ? "en" : "fr"
  const body = e.push?.[l] ?? e[l].slice(0, 2).join(" ")
  return JSON.stringify({ title: `RogueKill ${e.version}`, body, url: "/", tag: `release-${e.version}` })
}

export async function deliver(e: Entry, only?: string): Promise<{ sent: number; gone: number }> {
  await ensureSchema()
  const sql = db()
  webpush.setVapidDetails(process.env.VAPID_SUBJECT ?? "https://roguekill.nobrainnogame.ghom.fr", process.env.VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!)
  const rows = (only
    ? await sql`UPDATE push_subs SET last_version = ${e.version} WHERE endpoint = ${only} AND last_version IS DISTINCT FROM ${e.version} RETURNING endpoint, p256dh, auth, lang`
    : await sql`UPDATE push_subs SET last_version = ${e.version} WHERE last_version IS DISTINCT FROM ${e.version} RETURNING endpoint, p256dh, auth, lang`) as Row[]
  let sent = 0
  let gone = 0
  for (let i = 0; i < rows.length; i += 50) {
    await Promise.all(
      rows.slice(i, i + 50).map(async (r) => {
        try {
          await webpush.sendNotification({ endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } }, payload(e, r.lang), { TTL: 7 * 24 * 3600 })
          sent++
        } catch (err) {
          const code = (err as { statusCode?: number }).statusCode
          if (code === 404 || code === 410) {
            gone++
            await sql`DELETE FROM push_subs WHERE endpoint = ${r.endpoint}`
          }
        }
      }),
    )
  }
  return { sent, gone }
}
