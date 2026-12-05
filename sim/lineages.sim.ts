import { it } from "vitest"
import { mkdirSync, writeFileSync } from "node:fs"
import { Rng } from "../src/engine/rng"
import { cardNeeds, cardProvides } from "../src/game/synergy"
import { composeTemplates } from "../src/gen/cards"
import { ALL_ASPECTS, type Aspect, type Card } from "../src/game/types"
import { newTelemetry } from "./bot"
import { OUT, playRun, type RunResult } from "./driver"

const ASPECTS = (process.env.SIM_ASPECTS ? process.env.SIM_ASPECTS.split(",") : [...ALL_ASPECTS]) as Aspect[]
const RUNS = Number(process.env.SIM_RUNS ?? 100)

function staticAudit(a: Aspect) {
  const needsNoProvider: Record<string, number> = {}
  const needCount: Record<string, number> = {}
  const provideCount: Record<string, number> = {}
  const N = 200
  for (let s = 1; s <= N; s++) {
    const tpls = composeTemplates(new Rng(s * 31 + 7), ["neutral", a], () => true)
    const pseudo = tpls.map((d) => ({ aspect: d.aspect, cost: d.costs[0], target: d.target, exhaust: !!d.exhaust, effects: d.fx.map((x) => ("fixed" in x ? x.fixed : { k: x.s })) }) as unknown as Card)
    const provided = new Set(pseudo.flatMap((c) => cardProvides(c)))
    for (const p of provided) provideCount[p] = (provideCount[p] ?? 0) + 1
    for (const c of pseudo) for (const n of cardNeeds(c)) {
      needCount[n] = (needCount[n] ?? 0) + 1
      if (!provided.has(n)) needsNoProvider[n] = (needsNoProvider[n] ?? 0) + 1
    }
  }
  return { runsSampled: N, needCount, needsNoProvider, provideRuns: provideCount }
}

it("lineage sweep", () => {
  mkdirSync(OUT, { recursive: true })
  for (const a of ASPECTS) {
    const tel = newTelemetry()
    const t0 = Date.now()
    const runs: RunResult[] = []
    for (let i = 1; i <= RUNS; i++) {
      try {
        runs.push(playRun(a, i * 7919 + 13, tel))
      } catch (e) {
        runs.push({ seed: i, won: false, act: 0, step: 0, turns: 0, bosses: [], elites: [], deathAt: "crash:" + String(e).slice(0, 120), deck: 0, ownInDeck: 0, unsupportedCards: 0, unsupportedRelics: 0, relics: 0 })
      }
    }
    writeFileSync(`${OUT}/${a}.json`, JSON.stringify({ aspect: a, ms: Date.now() - t0, runs, tel, audit: staticAudit(a) }))
    console.log(a, "done", runs.filter((r) => r.won).length, "wins", ((Date.now() - t0) / 1000).toFixed(0) + "s")
  }
}, 24 * 3600_000)
