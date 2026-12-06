export const MAX_DECK = 20

export function greedPrice(greedy: boolean | undefined, n: number): number {
  return greedy ? Math.round(n * 0.7) : n
}

export const BALANCE = {
  enemyHpActGrowth: 0.55,
  enemyDmgPerAct: 2,
  bossHp: [0, 105, 158, 225],
  bossDmgBonus: 3,
  bossStunGuard: 3,
  seedBloom: 4,
  seedGrowth: 3,
  surge: 4,
  bribe: 20,
  pyreDmg: 2,
  pyreBurn: 2,
  retargetEvery: 3,
  quintessence: 5,
  trap: 6,
  bombDmg: 6,
  mineDmg: 5,
  pulsarDmg: 4,
  devourFall: 10,
  bossPhase2Minions: 1,
  bossCarapace: [0, 0, 2, 4],
  eliteHpMult: 2.1,
  eliteHpPerAct: 6,
  eliteDmgBonus: 3,
  encounterBudget: [0, 3.8, 4.5, 5.6],
  encounterBudgetPerStep: 0.25,
  eliteCompanions: [0, 1.5, 2.4, 3.4],
  maxEncounter: 6,
  bossMinions: [0, 1, 2, 2],
  rageStartTurn: 6,
  bossRageDelay: 3,
  heroHp: [38, 48] as [number, number],
  restHeal: 0.25,
  bossHeal: 0.2,
  hpPerRelic: 0.06,
  relicsPerTrait: 3,
  maxRelicTraits: 2,
  crystalShard: 4,
  crystalHp: 6,
}

export function rageBonus(turn: number, depth = 0, boss = false): number {
  return Math.max(0, turn - ((depth >= 7 ? 4 : BALANCE.rageStartTurn) + (boss ? BALANCE.bossRageDelay : 0) - 2))
}

export function relicCount(relics: unknown[]): number {
  return Math.max(0, relics.length - 1)
}

export function threatHpMult(relics: unknown[]): number {
  return 1 + BALANCE.hpPerRelic * relicCount(relics)
}

export function threatTraits(relics: unknown[]): number {
  return Math.min(BALANCE.maxRelicTraits, Math.floor(relicCount(relics) / BALANCE.relicsPerTrait))
}

export function retargetEvery(cs: { perks?: string[] }): number {
  return BALANCE.retargetEvery + (cs.perks?.includes("choir") ? 1 : 0)
}
