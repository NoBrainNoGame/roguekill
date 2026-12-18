import { it } from "vitest"
import { mkdirSync, writeFileSync } from "node:fs"
import { ALL_ASPECTS, BOSS_MECHS, type Aspect } from "../src/game/types"
import { newTelemetry, playTurn } from "./bot"
import { endTurnSafe, playRun } from "./driver"

const MECHS = process.env.SIM_MECHS ? process.env.SIM_MECHS.split(",") : BOSS_MECHS
const ACTS = (process.env.SIM_ACTS ?? "1,2").split(",").map(Number)
const SEEDS = Number(process.env.SIM_SEEDS ?? 6)
const ASPECTS = (process.env.SIM_ASPECTS ? process.env.SIM_ASPECTS.split(",") : [...ALL_ASPECTS]) as Aspect[]
const OUT = `sim/out/bosses${process.env.SIM_TAGDIR ?? ""}`

it("boss bench", () => {
  mkdirSync(OUT, { recursive: true })
  const rows: { mech: string; act: number; aspect: string; won: boolean; turns: number; hpIn: number; hpOut: number; stall: boolean }[] = []
  for (const mech of MECHS)
    for (const act of ACTS)
      for (const a of ASPECTS)
        for (let s = 1; s <= SEEDS; s++) {
          const tel = newTelemetry()
          let res
          try {
            res = playRun([a], s * 104729 + act * 31, tel, act, mech)
          } catch {
            continue
          }
          const run = res.run
          if (!run?.combat) continue
          const hpIn = run.combat.hero.hp
          try {
            while (run.combat.phase === "player" && run.combat.turn <= 40) {
              playTurn(run, tel, [a], true)
              if (run.combat.phase === "player") endTurnSafe(run)
            }
          } catch {
            continue
          }
          const cs = run.combat
          rows.push({ mech, act, aspect: a, won: cs.phase === "won", turns: cs.turn, hpIn, hpOut: Math.max(0, cs.hero.hp), stall: cs.turn > 40 })
        }
  const tag = process.env.SIM_TAG ?? "all"
  writeFileSync(`${OUT}/${tag}.json`, JSON.stringify(rows))
  console.log(tag, "rows", rows.length)
}, 24 * 3600_000)
