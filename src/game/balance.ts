export const BALANCE = {
  enemyHpActGrowth: 0.55,
  enemyDmgPerAct: 2,
  bossHp: [0, 100, 165, 240],
  bossDmgBonus: 3,
  eliteHpMult: 2.1,
  eliteHpPerAct: 6,
  eliteDmgBonus: 3,
  encounterBudget: [0, 3.0, 3.9, 5.0],
  encounterBudgetPerStep: 0.25,
  eliteCompanions: [0, 1.5, 2.4, 3.4],
  maxEncounter: 6,
  bossMinions: [0, 1, 2, 2],
  rageStartTurn: 6,
  heroHp: [38, 48] as [number, number],
  restHeal: 0.25,
  bossHeal: 0.2,
}

export function rageBonus(turn: number): number {
  return Math.max(0, turn - (BALANCE.rageStartTurn - 2))
}
