import { announcement, configured, deliver, json, loadChangelog } from "../_lib/push.js"

async function run(request: Request): Promise<Response> {
  if (!configured()) return json({ ok: false, error: "not configured" }, 503)
  const e = announcement(await loadChangelog(request.url))
  if (!e) return json({ ok: true, sent: 0 })
  return json({ ok: true, version: e.version, ...(await deliver(e)) })
}

export const GET = run
export const POST = run
