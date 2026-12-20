import { Rng, seedFrom } from "../engine/rng"
import { generateMutation } from "../gen/items"
import { journal } from "./journal"
import { mutationText } from "./text"
import type { Loc, Mutation, RunState, StatKey } from "./types"

export type Mods = Record<StatKey, number>

const ZERO: Mods = {
  maxEnergy: 0,
  handSize: 0,
  freeMoves: 0,
  hasteMoves: 0,
  attackBonus: 0,
  blockBonus: 0,
  bumpBonus: 0,
  burnBonus: 0,
  startBlock: 0,
  combatStartSelfDmg: 0,
  firstCardTax: 0,
  enemyHpBonus: 0,
  enemyStartBlock: 0,
  goldBonus: 0,
  healBonus: 0,
  corruptionPerCombat: 0,
  backstabBonus: 0,
  lowHpAttack: 0,
  corruptionAttack: 0,
  automatonPower: 0,
  lootBonus: 0,
  doorChoices: 0,
}

export function computeMods(run: RunState): Mods {
  const m: Mods = { ...ZERO }
  if (run.aspects.includes("robotics")) m.automatonPower += 1
  for (const r of run.passives) if (r.trigger === "always" && r.effect.k === "stat") m[r.effect.stat] += r.effect.n
  for (const mu of run.mutations) {
    for (const s of [mu.boon, mu.bane]) {
      if (s && s.stat !== "maxHp" && s.stat !== "corruption") m[s.stat] += s.n
    }
  }
  return m
}

export function nextUid(run: RunState, prefix = "u"): string {
  run.uid += 1
  return `${prefix}${run.uid}`
}

export function applyMutation(run: RunState, mu: Mutation): void {
  run.mutations.push(mu)
  run.stats.mutations = (run.stats.mutations ?? 0) + 1
  if (mu.bane) run.stats.banes = (run.stats.banes ?? 0) + 1
  journal(run, "corruption", mu.boon ? "info" : "bad", (l) => `Mutation : ${mu.name[l]} — ${mutationText(mu, l).join(" · ")}`)
  for (const s of [mu.boon, mu.bane]) {
    if (!s) continue
    if (s.stat === "maxHp") {
      run.maxHp = Math.max(5, run.maxHp + s.n)
      if (s.n > 0) run.hp += s.n
      run.hp = Math.min(run.hp, run.maxHp)
      if (run.combat) {
        run.combat.hero.maxHp = run.maxHp
        if (s.n > 0) run.combat.hero.hp += s.n
        run.combat.hero.hp = Math.min(run.combat.hero.hp, run.maxHp)
      }
    }
    if (s.stat === "corruption") addCorruption(run, s.n)
  }
}

export function addCorruption(run: RunState, n: number): Mutation[] {
  const before = Math.floor(run.corruption / 10)
  run.corruption = Math.max(0, run.corruption + n)
  const after = Math.floor(run.corruption / 10)
  const added: Mutation[] = []
  for (let i = before; i < after; i++) {
    const mu = generateMutation(new Rng(seedFrom(run.seed, "stigma", i)), nextUid(run, "m"), true)
    if (mu.bane?.stat === "corruption") mu.bane = { stat: "maxHp", n: -6 }
    applyMutation(run, mu)
    added.push(mu)
  }
  return added
}

export function countBanes(run: RunState): number {
  return run.mutations.filter((m) => !!m.bane).length
}

export function purgeBane(run: RunState, rng: Rng): { name: Loc; removed: boolean } | null {
  const pure = run.mutations.filter((m) => !m.boon && !!m.bane)
  const pool = pure.length ? pure : run.mutations.filter((m) => !!m.bane)
  if (!pool.length) return null
  const mu = rng.pick(pool)
  const bane = mu.bane!
  if (bane.stat === "maxHp" && bane.n < 0) {
    run.maxHp = Math.max(5, run.maxHp - bane.n)
    run.hp = Math.min(run.maxHp, run.hp - bane.n)
    if (run.combat) {
      run.combat.hero.maxHp = run.maxHp
      run.combat.hero.hp = Math.min(run.maxHp, run.combat.hero.hp - bane.n)
    }
  }
  const removed = !mu.boon
  if (removed) {
    const idx = run.mutations.indexOf(mu)
    if (idx >= 0) run.mutations.splice(idx, 1)
    journal(run, "heart", "good", (l) => (l === "fr" ? `Mutation purgée : ${mu.name.fr}.` : `Mutation purged: ${mu.name.en}.`))
  } else {
    mu.bane = null
    journal(run, "heart", "good", (l) => (l === "fr" ? `Malus purgé : ${mu.name.fr}.` : `Bane cleansed: ${mu.name.en}.`))
  }
  return { name: mu.name, removed }
}

export function purgeAllBanes(run: RunState, rng: Rng): number {
  let n = 0
  while (purgeBane(run, rng)) n++
  return n
}
