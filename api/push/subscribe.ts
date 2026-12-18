import { announcement, configured, db, deliver, ensureSchema, json, loadChangelog } from "../_lib/push.js"

type Body = { subscription?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } }; lang?: string }

export async function POST(request: Request): Promise<Response> {
  if (!configured()) return json({ ok: false, error: "not configured" }, 503)
  const b = (await request.json().catch(() => ({}))) as Body
  const s = b.subscription
  if (!s?.endpoint || !s.keys?.p256dh || !s.keys.auth || !/^https:\/\//.test(s.endpoint) || s.endpoint.length > 1000) return json({ ok: false, error: "bad subscription" }, 400)
  const lang = b.lang === "en" ? "en" : "fr"
  await ensureSchema()
  const sql = db()
  await sql`INSERT INTO push_subs (endpoint, p256dh, auth, lang) VALUES (${s.endpoint}, ${s.keys.p256dh}, ${s.keys.auth}, ${lang})
    ON CONFLICT (endpoint) DO UPDATE SET p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth, lang = EXCLUDED.lang`
  const e = announcement(await loadChangelog(request.url).catch(() => []))
  const r = e ? await deliver(e, s.endpoint) : { sent: 0, gone: 0 }
  return json({ ok: true, ...r })
}
