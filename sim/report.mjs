import { readdirSync, readFileSync, writeFileSync } from "node:fs"

const DIR = process.argv[2] ?? `sim/out${process.env.SIM_ACT4 === "1" ? "/act4" : ""}${process.env.SIM_ASSIST === "1" ? "/assist" : ""}${process.env.SIM_DUMB === "1" ? "/dumb" : ""}`
const ACTN = process.env.SIM_ACT4 === "1" ? 4 : 3
const files = readdirSync(DIR).filter((f) => f.endsWith(".json") && f !== "report.json")
const pct = (a, b) => (b ? Math.round((100 * a) / b) : null)
const rows = files.map((f) => {
  const d = JSON.parse(readFileSync(`${DIR}/${f}`, "utf8"))
  const runs = d.runs
  const n = runs.length
  const bosses = [1, 2, 3, 4].slice(0, ACTN).map((act) => {
    const b = runs.flatMap((r) => r.bosses.filter((x) => x.act === act))
    return { fought: b.length, won: b.filter((x) => x.won).length }
  })
  const elites = runs.flatMap((r) => r.elites)
  const progress = runs.reduce((s, r) => s + (r.won ? ACTN : r.act - 1 + Math.min(r.step, 8) / 9), 0) / n
  const deaths = {}
  for (const r of runs) if (!r.won && r.deathAt) {
    const k = r.deathAt.startsWith("crash") ? "crash" : `act${r.deathAt[0]}:${r.deathAt.replace(/^\d+-\d+:/, "")}`
    deaths[k] = (deaths[k] ?? 0) + 1
  }
  const fx = Object.entries(d.tel.fx).map(([id, s]) => ({ id, inHand: s.inHand, playRate: pct(s.played, s.inHand), gain: s.played ? +(s.gain / s.played).toFixed(1) : 0 }))
  const needs = Object.fromEntries(Object.entries(d.tel.needs).map(([k, s]) => [k, { played: s.played, fizzle: pct(s.played - s.met, s.played) }]))
  return {
    aspect: d.aspect,
    pair: d.aspect.includes("+"),
    runs: n,
    wins: runs.filter((r) => r.won).length,
    crashes: runs.filter((r) => r.deathAt?.startsWith("crash")),
    progress: +progress.toFixed(2),
    reachAct2: pct(runs.filter((r) => r.act >= 2 || r.won).length, n),
    reachAct3: pct(runs.filter((r) => r.act >= 3 || r.won).length, n),
    reachAct4: pct(runs.filter((r) => r.act >= 4 || (r.won && ACTN === 4)).length, n),
    bosses,
    eliteWin: pct(elites.filter((e) => e.won).length, elites.length),
    stalls: runs.filter((r) => r.deathAt?.includes("stall")).length,
    ownPlayShare: pct(d.tel.ownPlays, d.tel.plays),
    cardsPerTurn: +(d.tel.plays / d.tel.turns).toFixed(2),
    ultiRate: pct(d.tel.ultiGiven, d.tel.combats),
    ultiUse: pct(d.tel.ultiPlayed, d.tel.ultiGiven),
    deck: +(runs.reduce((s, r) => s + r.deck, 0) / n).toFixed(1),
    unsupportedCards: +(runs.reduce((s, r) => s + r.unsupportedCards, 0) / n).toFixed(2),
    unsupportedPassives: +(runs.reduce((s, r) => s + r.unsupportedPassives, 0) / n).toFixed(2),
    deaths,
    needs,
    cond: d.tel.cond,
    fx: fx.sort((a, b) => b.inHand - a.inHand),
    audit: d.audit,
  }
})
rows.sort((a, b) => b.progress - a.progress)
const solo = rows.filter((r) => !r.pair)
const pairs = rows.filter((r) => r.pair)
const median = (list) => {
  const s = [...list].map((r) => r.progress).sort((a, b) => a - b)
  return s.length ? s[Math.floor(s.length / 2)] : 0
}
const mean = (list, f) => (list.length ? list.reduce((s, r) => s + f(r), 0) / list.length : 0)
const med = median(solo.length ? solo : rows)
const FXS = {}
for (const r of rows) for (const f of r.fx) { const a = (FXS[f.id] ??= { inHand: 0, played: 0, gain: 0 }); a.inHand += f.inHand; a.played += Math.round((f.playRate ?? 0) * f.inHand / 100); a.gain += f.gain * Math.round((f.playRate ?? 0) * f.inHand / 100) }
for (const r of rows) {
  const d = r.progress - med
  r.verdict = d > 0.3 ? "nerf" : d < -0.3 ? "buff" : "ok"
}
writeFileSync(`${DIR}/report.json`, JSON.stringify({ median: med, rows }, null, 2))
const L = []
const table = (title, list) => {
  if (!list.length) return
  const r0 = list[0]
  L.push(`\n## ${title}\n\nMedian progress ${median(list)} (0..${ACTN} acts), mean win rate ${(mean(list, (r) => r.wins / r.runs) * 100).toFixed(1)}%, runs ${list.reduce((s, r) => s + r.runs, 0)}\n`)
  L.push(`| Lineage | Win | Progress | Act2 | Act3 | Act4 | ${r0.bosses.map((_, i) => `Boss${i + 1}`).join(" | ")} | Elite | Stalls | Own plays | Cards/turn | Ulti got/used | Deck | Verdict |`)
  L.push("|" + "---|".repeat(14 + r0.bosses.length))
  for (const r of list) {
    const b = r.bosses.map((x) => (x.fought ? `${x.won}/${x.fought}` : "-"))
    L.push(`| ${r.aspect} | ${pct(r.wins, r.runs)}% | ${r.progress} | ${r.reachAct2}% | ${r.reachAct3}% | ${r.reachAct4}% | ${b.join(" | ")} | ${r.eliteWin ?? "-"}% | ${r.stalls} | ${r.ownPlayShare}% | ${r.cardsPerTurn} | ${r.ultiRate}% / ${r.ultiUse}% | ${r.deck} | ${r.verdict} |`)
  }
}
L.push("# Lineage sweep")
table("Single lineage", solo)
table("Two lineages", pairs)
L.push("\n## Effects (all lineages)\n")
L.push("| Effect | In hand | Play rate | Gain/play |")
L.push("|---|---|---|---|")
for (const [id, a] of Object.entries(FXS).sort((x, y) => y[1].inHand - x[1].inHand)) L.push(`| ${id} | ${a.inHand} | ${pct(a.played, a.inHand)}% | ${a.played ? (a.gain / a.played).toFixed(1) : "-"} |`)
L.push("\n## Condenser\n")
for (const r of rows) if (r.cond && r.cond.summoned) L.push(`- **${r.aspect}**: summoned ${r.cond.summoned}, alive-turns ${r.cond.turnsAlive}, beams fed ${r.cond.fed}, releases ${r.cond.releases}, release dmg ${r.cond.releaseDmg}, blast dmg ${r.cond.boomDmg}`)
L.push("\n## Deaths\n")
for (const r of rows) L.push(`- **${r.aspect}**: ${Object.entries(r.deaths).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(", ")}`)
L.push("\n## Synergy checks\n")
for (const r of rows) {
  const needs = Object.entries(r.needs).map(([k, v]) => `${k} fizzle ${v.fizzle}% of ${v.played}`).join(", ")
  const orphan = Object.entries(r.audit.needsNoProvider).map(([k, v]) => `${k} ${v}/${r.audit.needCount[k]}`).join(", ")
  const dead = r.fx.filter((f) => f.inHand >= 40 && f.playRate !== null && f.playRate < 30).map((f) => `${f.id} ${f.playRate}%`).join(", ")
  L.push(`- **${r.aspect}**: needs ${needs || "none"}; orphan templates ${orphan || "none"}; rarely played ${dead || "none"}; unsupported cards/run ${r.unsupportedCards}, passives ${r.unsupportedPassives}${r.crashes.length ? `; CRASHES ${r.crashes.length}: ${r.crashes[0].deathAt.slice(0, 200)}` : ""}`)
}
writeFileSync(`${DIR}/report.md`, L.join("\n") + "\n")
console.log(L.join("\n"))
