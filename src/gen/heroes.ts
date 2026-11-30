import { Rng } from "../engine/rng"
import { BALANCE } from "../game/balance"
import type { Aspect, Card, HeroDef } from "../game/types"
import { generateCard } from "./cards"
import { generateConsumable, generateRelic } from "./items"
import { heroName } from "./lexicon"

export function generateHero(rng: Rng, aspects: Aspect[], families: string[], uid: () => string, allowTriple = false): HeroDef {
  const pair = rng.sample(aspects, allowTriple && aspects.length >= 3 && rng.chance(0.35) ? 3 : 2)
  const passive = generateRelic(rng.fork("passive"), { uid: uid(), aspects: pair, families, rarity: rng.chance(0.25) ? "rare" : "common" })
  let maxHp = rng.int(BALANCE.heroHp[0], BALANCE.heroHp[1])
  if (passive.rarity === "rare") maxHp -= 4
  const deck: Card[] = []
  const strikeRng = rng.fork("strike")
  const strike = generateCard(strikeRng, { tpl: "strike", rarity: "common", cost: 1, uid: "" })
  for (let i = 0; i < 3; i++) deck.push({ ...strike, uid: uid() })
  const guard = generateCard(rng.fork("guard"), { tpl: "guard", rarity: "common", cost: 1, uid: "" })
  for (let i = 0; i < 2; i++) deck.push({ ...guard, uid: uid() })
  deck.push(generateCard(rng.fork("step"), { tpl: "step", rarity: "common", uid: uid() }))
  for (const a of pair) {
    let card = generateCard(rng.fork("sig" + a), { aspect: a, rarity: "common", uid: uid(), deck })
    let guardLoop = 0
    while ((card.cost > 1 || card.exhaust) && guardLoop++ < 8) card = generateCard(rng.fork("sig" + a + guardLoop), { aspect: a, rarity: "common", uid: card.uid, deck })
    deck.push(card)
  }
  return {
    name: heroName(rng, pair[0]),
    sprite: Math.floor(rng.next() * 2 ** 31),
    aspects: pair,
    maxHp,
    passive,
    deck,
    consumable: rng.chance(0.5) ? generateConsumable(rng.fork("cons"), uid()) : null,
  }
}
