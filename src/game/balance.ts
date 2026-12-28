export const MAX_DECK = 20
export const STEPS_PER_ACT = 6

export function actSteps(act: number): number {
  return [6, 8, 10, 8][act - 1] ?? STEPS_PER_ACT
}

export function greedPrice(greedy: boolean | undefined, n: number): number {
  return greedy ? Math.round(n * 0.7) : n
}

export const BALANCE = {
  enemyHpActGrowth: 0.55,
  enemyDmgPerAct: 2,
  stationHeal: 0.1,
  bossHp: [0, 118, 158, 190, 270],
  bossDmgBonus: 3,
  bossStunGuard: 3,
  sporeBloom: 4,
  sporeGrowth: 3,
  surge: 4,
  bribe: 20,
  plasmaDmg: 2,
  plasmaBurn: 2,
  retargetEvery: 3,
  trap: 6,
  bombDmg: 6,
  mineDmg: 5,
  pointDefense: [4, 4, 6, 8, 8],
  pulsarDmg: 4,
  devourFall: 10,
  conserveMax: 3,
  bossCarapace: [0, 0, 2, 4, 5],
  eliteHpMult: 2.1,
  eliteHpPerAct: 6,
  eliteDmgBonus: 3,
  encounterBudget: [0, 3.8, 4.5, 5.6, 6.2],
  encounterBudgetPerStep: 0.25,
  eliteCompanions: [0, 1.5, 2.4, 3.4, 3.4],
  maxEncounter: 6,
  rageStartTurn: 6,
  reinforceDepth: 3,
  reinforceBase: 0.12,
  reinforcePerDepth: 0.03,
  reinforcePerQuiet: 0.06,
  reinforceCap: 0.6,
  reinforceCrowd: 4,
  reinforceMax: 3,
  callerChance: 0.25,
  callerChancePerDepth: 0.05,
  callTurns: 5,
  callWave: 4,
  bossRageDelay: 3,
  heroHp: [38, 48] as [number, number],
  restHeal: 0.25,
  hpPerPassive: 0.06,
  passivesPerTrait: 3,
  maxPassiveTraits: 2,
  crystalShard: 4,
  crystalHp: 6,
}

export function rageBonus(turn: number, depth = 0, boss = false): number {
  return Math.max(0, turn - ((depth >= 7 ? 4 : BALANCE.rageStartTurn) + (boss ? BALANCE.bossRageDelay : 0) - 2))
}

export function passiveCount(passives: unknown[]): number {
  return Math.max(0, passives.length - 1)
}

export function threatHpMult(passives: unknown[]): number {
  return 1 + BALANCE.hpPerPassive * passiveCount(passives)
}

export function threatTraits(passives: unknown[]): number {
  return Math.min(BALANCE.maxPassiveTraits, Math.floor(passiveCount(passives) / BALANCE.passivesPerTrait))
}

export function retargetEvery(cs: { perks?: string[] }): number {
  return BALANCE.retargetEvery + (cs.perks?.includes("frequency") ? 1 : 0)
}
