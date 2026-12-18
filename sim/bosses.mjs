import { spawn } from "node:child_process"
import { availableParallelism } from "node:os"
import { readdirSync, readFileSync, rmSync, mkdirSync, writeFileSync } from "node:fs"

const DIR = `sim/out/bosses${process.env.SIM_TAGDIR ?? ""}`
const all = ["cores", "mirror", "back", "cataclysm", "devourer", "clockmaker", "swarm", "runekeeper", "tyrant", "collector", "lighthouse", "twins", "abyss"]
const pick = process.argv[2] ? process.argv[2].split(",") : all
rmSync(DIR, { recursive: true, force: true })
mkdirSync(DIR, { recursive: true })
const n = Math.min(availableParallelism(), pick.length)
const shards = Array.from({ length: n }, (_, i) => pick.filter((_, j) => j % n === i))
await Promise.all(
  shards.map(
    (s, i) =>
      new Promise((ok) => {
        const p = spawn("npx", ["vitest", "run", "--config", "sim/vitest.config.ts", "sim/bosses.sim.ts"], { env: { ...process.env, SIM_PURE: "1", SIM_MECHS: s.join(","), SIM_TAG: `s${i}` }, stdio: "ignore" })
        p.on("exit", ok)
      }),
  ),
)
const rows = readdirSync(DIR).filter((f) => /^s\d+\.json$/.test(f)).flatMap((f) => JSON.parse(readFileSync(`${DIR}/${f}`, "utf8")))
const by = {}
for (const r of rows) (by[`${r.mech}|${r.act}`] ??= []).push(r)
const L = ["| Mech | Act | Fights | Win | Avg turns | HP lost | Stalls |", "|---|---|---|---|---|---|---|"]
const tot = {}
for (const k of Object.keys(by).sort()) {
  const b = by[k]
  const [mech, act] = k.split("|")
  const w = b.filter((x) => x.won).length
  ;(tot[act] ??= [0, 0])[0] += w
  tot[act][1] += b.length
  L.push(`| ${mech} | ${act} | ${b.length} | ${Math.round((100 * w) / b.length)}% | ${(b.reduce((s, x) => s + x.turns, 0) / b.length).toFixed(1)} | ${Math.round(b.reduce((s, x) => s + x.hpIn - x.hpOut, 0) / b.length)} | ${b.filter((x) => x.stall).length} |`)
}
for (const [act, [w, f]] of Object.entries(tot)) L.push(`\nAct ${act}: ${w}/${f} = ${Math.round((100 * w) / f)}%`)
writeFileSync(`${DIR}/report.md`, L.join("\n") + "\n")
console.log(L.join("\n"))
