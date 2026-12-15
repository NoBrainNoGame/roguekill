import { it } from "vitest"
import { mkdirSync, writeFileSync } from "node:fs"
import { Rng } from "../src/engine/rng"
import { cardNeeds, cardProvides } from "../src/game/synergy"
import { composeTemplates } from "../src/gen/cards"
import { ALL_ASPECTS, type Aspect, type Card } from "../src/game/types"
import { newTelemetry } from "./bot"
import { OUT, playRun, type RunResult } from "./driver"

const GROUPS = (process.env.SIM_GROUPS ? process.env.SIM_GROUPS.split(",") : [...ALL_ASPECTS]).map((g) => g.split("+") as Aspect[])
const RUNS = Number(process.env.SIM_RUNS ?? 40)
const SEED0 = Number(process.env.SIM_SEED ?? 0)

function staticAudit(as: Aspect[]) {
  const needsNoProvider: Record<string, number> = {}
  const needCount: Record<string, number> = {}
  const N = 100
  for (let s = 1; s <= N; s++) {
    const tpls = composeTemplates(new Rng(s * 31 + 7), ["neutral", ...as], () => true)
    const pseudo = tpls.map((d) => ({ aspect: d.aspect, cost: d.costs[0], target: d.target, exhaust: !!d.exhaust, effects: d.fx.map((x) => ("fixed" in x ? x.fixed : { k: x.s })) }) as unknown as Card)
    const provided = new Set(pseudo.flatMap((c) => cardProvides(c)))
    for (const c of pseudo) for (const n of cardNeeds(c)) {
      needCount[n] = (needCount[n] ?? 0) + 1
      if (!provided.has(n)) needsNoProvider[n] = (needsNoProvider[n] ?? 0) + 1
    }
  }
  return { runsSampled: N, needCount, needsNoProvider }
}

it("lineage sweep", () => {
  mkdirSync(OUT, { recursive: true })
  for (const as of GROUPS) {
    const name = as.join("+")
    const tel = newTelemetry()
    const t0 = Date.now()
    const runs: RunResult[] = []
    for (let i = 1; i <= RUNS; i++) {
      const seed = (SEED0 + i) * 7919 + 13
      try {
        runs.push(playRun(as, seed, tel))
      } catch (e) {
        runs.push({ seed, aspects: as, won: false, act: 0, step: 0, turns: 0, bosses: [], elites: [], deathAt: "crash:" + String((e as Error).stack ?? e).slice(0, 300), deck: 0, ownInDeck: 0, unsupportedCards: 0, unsupportedPassives: 0, passives: 0, ulti: { given: 0, played: 0, combats: 0 } })
      }
    }
    writeFileSync(`${OUT}/${name}.json`, JSON.stringify({ aspect: name, ms: Date.now() - t0, runs, tel, audit: staticAudit(as) }))
    console.log(name, "done", runs.filter((r) => r.won).length, "/", RUNS, "wins", ((Date.now() - t0) / 1000).toFixed(0) + "s")
  }
}, 24 * 3600_000)
