import { Rng } from "../engine/rng"
import { BALANCE } from "../game/balance"
import { cardSupported, relicSupported } from "../game/synergy"
import type { Aspect, Card, HeroDef, Legacy } from "../game/types"
import { generateCard, type TplDesc } from "./cards"
import { generateConsumable, generateRelic } from "./items"
import { heroName } from "./lexicon"

export function generateHero(rng: Rng, aspects: Aspect[], families: string[], uid: () => string, allowTriple = false, tpls?: TplDesc[], legacy?: Legacy, unlocked?: string[]): HeroDef {
  const sampled = rng.sample(aspects, Math.min(aspects.length, allowTriple && aspects.length >= 3 && rng.chance(0.35) ? 3 : 2))
  const pair = legacy ? [...legacy.aspects] : sampled
  const passiveUid = uid()
  const passiveRare = rng.chance(0.25)
  let maxHp = rng.int(BALANCE.heroHp[0], BALANCE.heroHp[1])
  const deck: Card[] = []
  const strikeRng = rng.fork("strike")
  const strike = generateCard(strikeRng, { tpl: "strike", rarity: "common", cost: 1, uid: "" })
  for (let i = 0; i < 3; i++) deck.push({ ...strike, uid: uid() })
  const guard = generateCard(rng.fork("guard"), { tpl: "guard", rarity: "common", cost: 1, uid: "" })
  for (let i = 0; i < 2; i++) deck.push({ ...guard, uid: uid() })
  deck.push(generateCard(rng.fork("step"), { tpl: "step", rarity: "common", uid: uid() }))
  for (const a of pair) {
    let card = generateCard(rng.fork("sig" + a), { aspect: a, rarity: "common", uid: uid(), deck, tpls })
    let guardLoop = 0
    while ((card.cost > 1 || card.exhaust || !cardSupported(card, deck)) && guardLoop++ < 20) card = generateCard(rng.fork("sig" + a + guardLoop), { aspect: a, rarity: "common", uid: card.uid, deck, tpls })
    deck.push(card)
  }
  for (let i = pair.length; i < 2; i++) deck.push(generateCard(rng.fork("neutral" + i), { tpl: i === 0 ? "strike" : "guard", rarity: "rare", cost: 1, uid: uid() }))
  let passive = generateRelic(rng.fork("passive"), { uid: passiveUid, aspects: pair, families, rarity: passiveRare ? "rare" : "common", unlocked })
  for (let i = 0; i < 12 && !relicSupported(passive, deck); i++) passive = generateRelic(rng.fork("passive" + i), { uid: passiveUid, aspects: pair, families, rarity: passiveRare ? "rare" : "common", unlocked })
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
