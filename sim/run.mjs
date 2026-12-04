import { spawn } from "node:child_process"
import { availableParallelism } from "node:os"

const all = ["void", "ember", "crystal", "entropy", "echo", "eye", "hunger", "forge", "tide", "sap", "blood", "thunder", "rust", "shadow", "choir", "moon", "chance", "aim", "rune", "quake", "frost"]
const pick = process.argv[2] ? process.argv[2].split(",") : all
const n = Math.min(availableParallelism(), pick.length)
const shards = Array.from({ length: n }, (_, i) => pick.filter((_, j) => j % n === i))
await Promise.all(
  shards.map(
    (s) =>
      new Promise((ok) => {
        const p = spawn("npx", ["vitest", "run", "--config", "sim/vitest.config.ts"], { env: { ...process.env, SIM_ASPECTS: s.join(",") }, stdio: "inherit" })
        p.on("exit", ok)
      }),
  ),
)
const { execSync } = await import("node:child_process")
execSync("node sim/report.mjs", { stdio: "inherit" })
