import { Rng } from "../engine/rng"
import { unlockedAspects, unlockedFamilies } from "../game/meta"
import type { Card, Consumable, DoorType, Relic, RunState } from "../game/types"
import { generateCard } from "../gen/cards"
import { generateConsumable, generateRelic } from "../gen/items"

const rnd = () => Math.floor(Math.random() * 2 ** 31)
const pick = <T>(a: T[]): T => a[Math.floor(Math.random() * a.length)]

export class Fakes {
  private cards: Card[] = []
  private relics: Relic[] = []
  private cons: Consumable[] = []

  constructor(private run: RunState) {}

  card(): Card {
    if (this.cards.length < 8) {
      const aspects = [...unlockedAspects(this.run.unlocked), "neutral" as const]
      const c = generateCard(new Rng(rnd()), { uid: "fake", aspect: pick(aspects), rarity: pick(["common", "common", "rare", "epic"] as const), tpls: this.run.cardTpls })
      this.cards.push(c)
      return c
    }
    return pick(this.cards)
  }

  relic(): Relic {
    if (this.relics.length < 6) {
      const r = generateRelic(new Rng(rnd()), { uid: "fake", aspects: this.run.aspects.length ? this.run.aspects : ["void"], families: unlockedFamilies(this.run.unlocked) })
      this.relics.push(r)
      return r
    }
    return pick(this.relics)
  }

  consumable(): Consumable {
    if (this.cons.length < 5) {
      const k = generateConsumable(new Rng(rnd()), "fake")
      this.cons.push(k)
      return k
    }
    return pick(this.cons)
  }

  door(): DoorType {
    return pick(["combat", "combat", "elite", "rest", "shop", "event", "treasure"] as DoorType[])
  }

  number(min: number, max: number): number {
    return min + Math.floor(Math.random() * (max - min + 1))
  }
}
