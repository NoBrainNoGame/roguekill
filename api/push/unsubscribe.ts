import { configured, db, ensureSchema, json } from "../_lib/push.js"

export async function POST(request: Request): Promise<Response> {
  if (!configured()) return json({ ok: false, error: "not configured" }, 503)
  const b = (await request.json().catch(() => ({}))) as { endpoint?: string }
  if (!b.endpoint) return json({ ok: false }, 400)
  await ensureSchema()
  await db()`DELETE FROM push_subs WHERE endpoint = ${b.endpoint}`
  return json({ ok: true })
}
