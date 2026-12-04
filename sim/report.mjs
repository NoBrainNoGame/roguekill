import { readdirSync, readFileSync, writeFileSync } from "node:fs"

const DIR = `sim/out${process.env.SIM_PURE === "1" ? "/pure" : ""}${process.env.SIM_ASSIST === "1" ? "/assist" : ""}`
const files = readdirSync(DIR).filter((f) => f.endsWith(".json") && f !== "report.json")
const pct = (a, b) => (b ? Math.round((100 * a) / b) : null)
const rows = files.map((f) => {
  const d = JSON.parse(readFileSync(`${DIR}/${f}`, "utf8"))
  const runs = d.runs
  const n = runs.length
  const bosses = [1, 2, 3].map((act) => {
    const b = runs.flatMap((r) => r.bosses.filter((x) => x.act === act))
    return { fought: b.length, won: b.filter((x) => x.won).length, hpLoss: b.length ? Math.round(b.reduce((s, x) => s + (x.hpIn - x.hpOut), 0) / b.length) : null, turns: b.length ? +(b.reduce((s, x) => s + x.turns, 0) / b.length).toFixed(1) : null }
  })
  const elites = runs.flatMap((r) => r.elites)
  const progress = runs.reduce((s, r) => s + (r.won ? 3 : r.act - 1 + Math.min(r.step, 8) / 9), 0) / n
  const deaths = {}
  for (const r of runs) if (!r.won && r.deathAt) {
    const k = r.deathAt.replace(/^\d+-\d+:/, "").replace(/^(\d)-\d+/, "$1")
    const key = `act${r.deathAt[0]}:${k}`
    deaths[key] = (deaths[key] ?? 0) + 1
  }
  const fx = Object.entries(d.tel.fx).map(([id, s]) => ({ id, inHand: s.inHand, playRate: pct(s.played, s.inHand), gain: s.played ? +(s.gain / s.played).toFixed(1) : 0 }))
  const needs = Object.fromEntries(Object.entries(d.tel.needs).map(([k, s]) => [k, { played: s.played, fizzle: pct(s.played - s.met, s.played) }]))
  return {
    aspect: d.aspect,
    runs: n,
    wins: runs.filter((r) => r.won).length,
    crashes: runs.filter((r) => r.deathAt?.startsWith("crash")).length,
    progress: +progress.toFixed(2),
    reachAct2: pct(runs.filter((r) => r.act >= 2 || r.won).length, n),
    reachAct3: pct(runs.filter((r) => r.act >= 3 || r.won).length, n),
    bosses,
    eliteWin: pct(elites.filter((e) => e.won).length, elites.length),
    ownPlayShare: pct(d.tel.ownPlays, d.tel.plays),
    cardsPerTurn: +(d.tel.plays / d.tel.turns).toFixed(2),
    ownInDeck: +(runs.reduce((s, r) => s + r.ownInDeck / Math.max(1, r.deck), 0) / n).toFixed(2),
    unsupportedCards: +(runs.reduce((s, r) => s + r.unsupportedCards, 0) / n).toFixed(2),
    unsupportedRelics: +(runs.reduce((s, r) => s + r.unsupportedRelics, 0) / n).toFixed(2),
    deaths,
    needs,
    fx: fx.sort((a, b) => b.inHand - a.inHand),
    audit: d.audit,
  }
})
rows.sort((a, b) => b.progress - a.progress)
const med = [...rows].sort((a, b) => a.progress - b.progress)[Math.floor(rows.length / 2)]?.progress ?? 0
const wr = rows.map((r) => r.wins / r.runs)
const meanW = wr.reduce((a, b) => a + b, 0) / wr.length
for (const r of rows) {
  const d = r.progress - med
  r.verdict = d > 0.35 ? "nerf" : d < -0.35 ? "buff" : "ok"
}
writeFileSync(`${DIR}/report.json`, JSON.stringify({ median: med, meanWin: meanW, rows }, null, 2))
const L = []
L.push(`# Lineage sweep\n\nMedian progress ${med} (0..3 acts), mean win rate ${(meanW * 100).toFixed(0)}%\n`)
L.push("| Lineage | Win | Progress | Act2 | Act3 | Boss1 | Boss2 | Boss3 | Elite | Own plays | Cards/turn | Verdict |")
L.push("|---|---|---|---|---|---|---|---|---|---|---|---|")
for (const r of rows) {
  const b = r.bosses.map((x) => (x.fought ? `${x.won}/${x.fought}` : "-"))
  L.push(`| ${r.aspect} | ${pct(r.wins, r.runs)}% | ${r.progress} | ${r.reachAct2}% | ${r.reachAct3}% | ${b[0]} | ${b[1]} | ${b[2]} | ${r.eliteWin ?? "-"}% | ${r.ownPlayShare}% | ${r.cardsPerTurn} | ${r.verdict} |`)
}
L.push("\n## Synergy checks\n")
for (const r of rows) {
  const needs = Object.entries(r.needs).map(([k, v]) => `${k} fizzle ${v.fizzle}% of ${v.played}`).join(", ")
  const orphan = Object.entries(r.audit.needsNoProvider).map(([k, v]) => `${k} ${v}/${r.audit.needCount[k]}`).join(", ")
  const dead = r.fx.filter((f) => f.inHand >= 40 && f.playRate !== null && f.playRate < 35).map((f) => `${f.id} ${f.playRate}%`).join(", ")
  L.push(`- **${r.aspect}** — played needs: ${needs || "none"}; templates needing an absent enabler: ${orphan || "none"}; rarely played: ${dead || "none"}; unsupported cards/run ${r.unsupportedCards}, relics ${r.unsupportedRelics}${r.crashes ? `; CRASHES ${r.crashes}` : ""}`)
}
writeFileSync(`${DIR}/report.md`, L.join("\n") + "\n")
console.log(L.join("\n"))
