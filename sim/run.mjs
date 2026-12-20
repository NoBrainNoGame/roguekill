import { spawn } from "node:child_process"
import { availableParallelism } from "node:os"

const ALL = ["gravitics", "plasma", "refraction", "fission", "chrono", "psionics", "predation", "robotics", "hydraulics", "biotech", "hemotech", "ionics", "nanites", "stealth", "frequency", "terraforming", "quantum", "ballistics", "photonics", "tectonics", "cryogenics"]

function pairs(n, seed = 1) {
  const all = []
  for (let i = 0; i < ALL.length; i++) for (let j = i + 1; j < ALL.length; j++) all.push(`${ALL[i]}+${ALL[j]}`)
  let s = seed
  const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648)
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[all[i], all[j]] = [all[j], all[i]]
  }
  return n >= all.length ? all : all.slice(0, n)
}

const arg = process.argv[2] ?? "solo"
const pick = arg === "solo" ? ALL : arg.startsWith("pairs") ? pairs(Number(arg.slice(5) || 40)) : arg.split(",")
const n = Math.min(Number(process.env.SIM_JOBS ?? availableParallelism()), pick.length)
const shards = Array.from({ length: n }, (_, i) => pick.filter((_, j) => j % n === i))
await Promise.all(
  shards.map(
    (s) =>
      new Promise((ok) => {
        const p = spawn("npx", ["vitest", "run", "--config", "sim/vitest.config.ts", "sim/lineages.sim.ts"], { env: { ...process.env, SIM_GROUPS: s.join(",") }, stdio: "inherit" })
        p.on("exit", ok)
      }),
  ),
)
const { execSync } = await import("node:child_process")
execSync("node sim/report.mjs", { stdio: "inherit" })
