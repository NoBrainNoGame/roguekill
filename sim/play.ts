import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { axialToOffset, dist, eq, key, offsetToAxial, type Hex } from "../src/engine/hex"
import { affectedCells, cardCost, dangerMap, endTurn, freeMove, freeMoveTargets, mirrorReflecting, playCard, timing, useConsumable, validTargets } from "../src/game/combat"
import * as R from "../src/game/run"
import { ROWS, COLS } from "../src/gen/terrain"
import type { Aspect, Card, Intent, RunState, Unit } from "../src/game/types"
import { newTelemetry } from "./bot"
import { playRun } from "./driver"

const FILE = process.env.PLAY_FILE ?? "play-state.json"
const HIST = FILE.replace(/\.json$/, ".hist.json")
const LOG = FILE.replace(/\.json$/, ".log.txt")

const load = (): RunState => JSON.parse(readFileSync(FILE, "utf8"))
const save = (run: RunState) => writeFileSync(FILE, JSON.stringify(run))
const pushHist = (run: RunState) => {
  const h: string[] = existsSync(HIST) ? JSON.parse(readFileSync(HIST, "utf8")) : []
  h.push(JSON.stringify(run))
  writeFileSync(HIST, JSON.stringify(h.slice(-30)))
}
const log = (s: string) => writeFileSync(LOG, (existsSync(LOG) ? readFileSync(LOG, "utf8") : "") + s + "\n")

const cell = (s: string): Hex => {
  const [c, r] = s.split(",").map(Number)
  return offsetToAxial(c, r)
}
const off = (h: Hex) => axialToOffset(h).join(",")

const T: Record<string, string> = { floor: ".", void: " ", rock: "#", crystal: "*", rift: "@", plasma: "^", sanctum: "S", coolant: "~", spore: "s", trap: "x", bomb: "b", star: "+", pulsar: "P" }

function fx(c: Card): string {
  return c.effects.map((e) => Object.entries(e).map(([k, v]) => (k === "k" ? v : `${k}=${JSON.stringify(v)}`)).join(" ")).join(" | ")
}

function intentStr(it: Intent): string {
  const o = it as Record<string, unknown>
  return Object.entries(o)
    .filter(([k]) => k !== "cells")
    .map(([k, v]) => (k === "k" ? v : k === "cell" ? `@${off(v as Hex)}` : `${k}=${typeof v === "object" ? JSON.stringify(v) : v}`))
    .join(" ") + ("cells" in o ? ` cells=[${(o.cells as Hex[]).map(off).join(" ")}]` : "")
}

function show(run: RunState) {
  const cs = run.combat!
  const out: string[] = []
  const danger = dangerMap(cs)
  const glyph = (u: Unit, i: number) => (u === cs.hero ? "H" : u.side === "ally" ? "a" : u.mine ? "m" : u.core ? "C" : cs.species[u.species!]?.tier === "boss" ? "B" : String.fromCharCode(97 + i))
  out.push(`turn ${cs.turn} phase ${cs.phase} energy ${cs.energy} freeMoves ${cs.freeMoves} hp ${cs.hero.hp}/${cs.hero.maxHp} block ${cs.hero.block} burn ${cs.hero.burn} charge ${cs.charge ?? 0} mirrorReflect ${mirrorReflecting(cs)} TIMING ${timing(cs)}/3`)
  out.push("     " + Array.from({ length: COLS }, (_, c) => `  ${c} `).join(""))
  for (let r = 0; r < ROWS; r++) {
    let line = (r & 1 ? "  " : "") + `${r}  `.padStart(5)
    for (let c = 0; c < COLS; c++) {
      const h = offsetToAxial(c, r)
      const cl = cs.cells[key(h)]
      const units = [cs.hero, ...(cs.allies ?? []), ...cs.enemies]
      const ui = units.findIndex((u) => eq(u.pos, h))
      const u = units[ui]
      const d = danger.get(key(h))?.dmg ?? 0
      const t = cl ? T[cl.t] ?? "?" : " "
      const g = u ? glyph(u, cs.enemies.indexOf(u)) : t
      const dd = d ? String(Math.min(d, 99)) : u ? t : ""
      line += ` ${g}${dd.padEnd(2)}`.slice(0, 4)
    }
    out.push(line)
  }
  for (const [i, e] of cs.enemies.entries()) {
    const sp = cs.species[e.species!]
    const tag = e.core ? "C" : sp?.tier === "boss" ? "B" : String.fromCharCode(97 + i)
    const st = ["burn", "bleed", "corrode", "fracture", "mark", "chill", "root", "stun", "charm", "fury", "cata", "stunGuard"].filter((k) => (e as unknown as Record<string, number>)[k]).map((k) => `${k}${(e as unknown as Record<string, number>)[k]}`)
    out.push(`${tag} ${e.id} ${sp?.name.fr} [${sp?.behaviors.join("+")}] ${sp?.mech ?? ""} traits:${sp?.traits.join(",")} @${off(e.pos)} face${e.facing} hp ${e.hp}/${e.maxHp} blk ${e.block} ${st.join(" ")} ${e.phase2 ? "P2" : ""}${e.twin ? " twin" : ""}${e.swarm ? " swarm" : ""}${e.illusion ? " ILLU?" : ""}`)
    for (const it of e.intents) out.push(`    -> ${intentStr(it)}`)
  }
  for (const a of cs.allies ?? []) out.push(`ally ${a.id} ${a.auto} @${off(a.pos)} hp ${a.hp}`)
  out.push(`hand (draw ${cs.draw.length} discard ${cs.discard.length}):`)
  cs.hand.forEach((c, i) => out.push(`  [${i}] ${c.name?.fr ?? c.tpl} cost ${cardCost(cs, run, c)} ${c.target.kind}${c.target.range ? ` r${c.target.range}` : ""}${c.exhaust ? " EXH" : ""} :: ${fx(c)}`))
  if (run.consumables.length) out.push("items: " + run.consumables.map((k, i) => `[i${i}] ${k.card.name?.fr} ${k.card.target.kind} :: ${fx(k.card)}`).join("  "))
  out.push("passives: " + run.passives.map((r) => r.name?.fr).join(", "))
  out.push("moves: " + freeMoveTargets(cs).map(off).join(" "))
  console.log(out.join("\n"))
}

function cmd(args: string[]) {
  const [c, ...rest] = args
  if (c === "new") {
    const [a, seed, act] = rest
    process.env.SIM_PURE = "1"
    process.env.SIM_ASSIST = "1"
    const r = playRun(a.split("+") as Aspect[], Number(seed), newTelemetry(), Number(act ?? 1))
    if (!r.run || r.run.screen !== "combat") return console.log("no boss reached", r.deathAt)
    const h = r.run.combat!.hero
    if (process.env.PLAY_HEAL) h.hp = Math.max(h.hp, Math.ceil(h.maxHp * Number(process.env.PLAY_HEAL)))
    writeFileSync(HIST, "[]")
    writeFileSync(LOG, `NEW ${a} seed ${seed} act ${act}\n`)
    save(r.run)
    return show(r.run)
  }
  const run = load()
  const cs = run.combat!
  if (c === "show") return show(run)
  if (c === "undo") {
    const h: string[] = JSON.parse(readFileSync(HIST, "utf8"))
    const prev = h.pop()
    writeFileSync(HIST, JSON.stringify(h))
    if (prev) save(JSON.parse(prev))
    log("UNDO")
    return show(load())
  }
  if (c === "targets") {
    const card = cs.hand[Number(rest[0])]
    return console.log(validTargets(cs, card).map((t) => `${off(t)}{${affectedCells(cs, card, t).map(off).join(" ")}}`).join("  "))
  }
  if (c === "deck") return console.log([...cs.draw, ...cs.discard].map((x) => `${x.name?.fr} c${x.cost} ${fx(x)}`).join("\n"))
  pushHist(run)
  if (c === "play" || c === "item") {
    const i = rest[0]
    const t = rest[1] ? cell(rest[1]) : null
    const ev = c === "play" ? playCard(cs, run, cs.hand[Number(i)], t) : useConsumable(cs, run, run.consumables[Number(i)].uid, t)
    log(`${c} ${i} ${rest[1] ?? ""}`)
    if (!ev.length) console.log("!! invalid")
  } else if (c === "move") {
    freeMove(cs, run, cell(rest[0]))
    log(`move ${rest[0]}`)
  } else if (c === "end") {
    endTurn(cs, run)
    log("end")
  }
  if (run.combat!.phase === "won" || run.combat!.phase === "lost") {
    log(`RESULT ${run.combat!.phase} turn ${run.combat!.turn} hp ${run.combat!.hero.hp}`)
    console.log(`=== ${run.combat!.phase.toUpperCase()} turn ${run.combat!.turn} hp ${run.combat!.hero.hp}`)
  }
  save(run)
  show(run)
  const lg = run.combat!.log?.slice?.(-12)
  if (lg) console.log(lg.map((x: { text?: { fr: string } }) => "  log: " + (x.text?.fr ?? JSON.stringify(x))).join("\n"))
}

cmd(process.argv.slice(2))
void dist
void R
