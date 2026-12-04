import { Rng } from "../engine/rng"
import { BALANCE } from "../game/balance"
import { cardSupported, relicSupported } from "../game/synergy"
import type { Aspect, Card, HeroDef, Legacy, Relic } from "../game/types"
import { generateCard, type TplDesc } from "./cards"
import { generateConsumable, generateRelic } from "./items"
import { heroName } from "./lexicon"

export function heroBasics(rng: Rng, uid: () => string): Card[] {
  const deck: Card[] = []
  const strike = generateCard(rng.fork("strike"), { tpl: "strike", rarity: "common", cost: 1, uid: "" })
  for (let i = 0; i < 3; i++) deck.push({ ...strike, uid: uid() })
  const guard = generateCard(rng.fork("guard"), { tpl: "guard", rarity: "common", cost: 1, uid: "" })
  for (let i = 0; i < 2; i++) deck.push({ ...guard, uid: uid() })
  deck.push(generateCard(rng.fork("step"), { tpl: "step", rarity: "common", uid: uid() }))
  return deck
}

export function signatureCard(rng: Rng, a: Aspect, deck: Card[], uid: () => string, tpls?: TplDesc[]): Card {
  let card = generateCard(rng.fork("sig" + a), { aspect: a, rarity: "common", uid: uid(), deck, tpls })
  let guardLoop = 0
  while ((card.cost > 1 || card.exhaust || !cardSupported(card, deck)) && guardLoop++ < 20) card = generateCard(rng.fork("sig" + a + guardLoop), { aspect: a, rarity: "common", uid: card.uid, deck, tpls })
  return card
}

export function padSignatures(rng: Rng, deck: Card[], have: number, uid: () => string): void {
  for (let i = have; i < 2; i++) deck.push(generateCard(rng.fork("neutral" + i), { tpl: i === 0 ? "strike" : "guard", rarity: "rare", cost: 1, uid: uid() }))
}

export function heroPassive(rng: Rng, aspects: Aspect[], families: string[], deck: Card[], uid: string, rare: boolean, unlocked?: string[]): Relic {
  let passive = generateRelic(rng.fork("passive"), { uid, aspects, families, rarity: rare ? "rare" : "common", unlocked })
  for (let i = 0; i < 12 && !relicSupported(passive, deck); i++) passive = generateRelic(rng.fork("passive" + i), { uid, aspects, families, rarity: rare ? "rare" : "common", unlocked })
  return passive
}

export function generateHero(rng: Rng, aspects: Aspect[], families: string[], uid: () => string, count = 2, tpls?: TplDesc[], legacy?: Legacy, unlocked?: string[]): HeroDef {
  const sampled = rng.sample(aspects, Math.max(0, Math.min(aspects.length, count)))
  const pair = legacy ? [...legacy.aspects] : sampled
  const passiveUid = uid()
  const passiveRare = rng.chance(0.25)
  let maxHp = rng.int(BALANCE.heroHp[0], BALANCE.heroHp[1])
  const deck = heroBasics(rng, uid)
  for (const a of pair) deck.push(signatureCard(rng, a, deck, uid, tpls))
  padSignatures(rng, deck, pair.length, uid)
  let passive = heroPassive(rng, pair, families, deck, passiveUid, passiveRare, unlocked)
  if (legacy) passive = { ...JSON.parse(JSON.stringify(legacy.passive)), uid: passiveUid }
  if (passive.rarity === "rare") maxHp -= 4
  return {
    name: heroName(rng, pair),
    sprite: Math.floor(rng.next() * 2 ** 31),
    aspects: pair,
    maxHp,
    passive,
    deck,
    consumable: rng.chance(0.5) ? generateConsumable(rng.fork("cons"), uid()) : null,
  }
}
