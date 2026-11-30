import { Rng, seedFrom } from "../engine/rng"
import { generateCard, pickAspectForReward, rollRarity, upgradeCard } from "../gen/cards"
import { generateBestiary } from "../gen/enemies"
import { generateEvent } from "../gen/events"
import { generateHero } from "../gen/heroes"
import { generateConsumable, generateMutation, generateRelic } from "../gen/items"
import { BALANCE } from "./balance"
import { createCombat } from "./combat"
import { cardDiff } from "./text"
import { type MetaState, unlockedAspects, unlockedFamilies } from "./meta"
import { addCorruption, applyMutation, computeMods, nextUid } from "./mods"
import type { Card, Door, DoorType, HeroDef, Loc, Relic, RewardState, RunState, ShopItem } from "./types"

export const STEPS_PER_ACT = 6
export const MAX_DECK = 15
export const MIN_DECK = 5
export const MAX_CONSUMABLES = 3
export const ACTS = 3

export function newRun(seed: number, meta: MetaState, daily = false): RunState {
  const rng = new Rng(seedFrom(seed, "run"))
  const aspects = unlockedAspects(meta.unlocked)
  const run: RunState = {
    version: 1,
    seed,
    daily,
    act: 1,
    step: 0,
    screen: "heroSelect",
    heroName: { fr: "", en: "" },
    heroSprite: 0,
    aspects: [],
    maxHp: 1,
    hp: 1,
    deck: [],
    relics: [],
    consumables: [],
    mutations: [],
    gold: 0,
    corruption: 0,
    archetypes: rng.sample(aspects, 2),
    bestiary: [1, 2, 3].map((a) => generateBestiary(new Rng(seedFrom(seed, "bestiary", a)), a)),
    doors: [],
    stats: { kills: 0, voidKills: 0, bumpKills: 0, friendlyKills: 0, maxCardsInTurn: 0, flawless: 0, consumablesUsed: 0, bossesKilled: 0, damageTaken: 0, turns: 0 },
    uid: 0,
    unlocked: [...meta.unlocked],
    newUnlocks: [],
    hue: rng.next(),
    startedAt: Date.now(),
  }
  run.heroRoll = 0
  run.heroChoices = [rollHero(run)]
  return run
}

export function rollHero(run: RunState): HeroDef {
  const aspects = unlockedAspects(run.unlocked)
  const families = unlockedFamilies(run.unlocked)
  return generateHero(new Rng(seedFrom(run.seed, "hero", run.heroRoll ?? 0)), aspects, families, () => nextUid(run, "c"), run.unlocked.includes("hero:triple"))
}

export function rerollHero(run: RunState): HeroDef {
  run.heroRoll = (run.heroRoll ?? 0) + 1
  const h = rollHero(run)
  run.heroChoices = [h]
  return h
}

export function chooseHero(run: RunState, hero: HeroDef): void {
  run.heroName = hero.name
  run.heroSprite = hero.sprite
  run.aspects = hero.aspects
  run.maxHp = hero.maxHp
  run.hp = hero.maxHp
  run.deck = hero.deck
  run.relics = [hero.passive]
  run.consumables = hero.consumable ? [hero.consumable] : []
  delete run.heroChoices
  run.screen = "doors"
  run.doors = generateDoors(run)
}

export function accentHue(run: RunState): number {
  return (run.hue + (run.act - 1) * 0.31) % 1
}

export function generateDoors(run: RunState): Door[] {
  const rng = new Rng(seedFrom(run.seed, "doors", run.act, run.step))
  const door = (type: DoorType, veiled = false): Door => ({ type, veiled, seed: Math.floor(rng.next() * 2 ** 31) })
  if (run.step >= STEPS_PER_ACT) return [door("boss")]
  if (run.step === 0) return [door("combat"), door("combat", rng.chance(0.5))]
  if (run.step === STEPS_PER_ACT - 1) return [door("rest"), door("shop"), door(rng.chance(0.5) ? "elite" : "event", rng.chance(0.3))]
  const weights: [DoorType, number][] = [
    ["combat", 42],
    ["elite", run.step >= 2 ? 14 : 0],
    ["event", 20],
    ["shop", 9],
    ["rest", 8],
    ["treasure", 4],
    ["rift", run.unlocked.includes("door:rift") ? 7 : 0],
  ]
  const n = rng.chance(0.55) ? 3 : 2
  const out: Door[] = []
  let guard = 0
  while (out.length < n && guard++ < 50) {
    const t = rng.weighted(weights)
    if (out.some((d) => d.type === t) && t !== "combat") continue
    if (out.filter((d) => d.type === "combat").length >= 2 && t === "combat") continue
    out.push(door(t, rng.chance(0.2)))
  }
  if (!out.some((d) => d.type === "combat" || d.type === "elite")) out[0] = door("combat")
  return out
}

export function enterDoor(run: RunState, index: number): void {
  const d = run.doors[index]
  if (!d) return
  run.currentDoor = d
  const rng = new Rng(d.seed)
  switch (d.type) {
    case "combat":
    case "elite":
    case "boss":
      run.combat = createCombat(run, d.type === "combat" ? "normal" : d.type, d.seed)
      run.screen = "combat"
      break
    case "rest":
      run.screen = "rest"
      break
    case "shop":
      run.shop = generateShop(run, rng)
      run.screen = "shop"
      break
    case "event":
    case "rift":
      run.event = generateEvent(rng, run.unlocked, { hp: run.hp, gold: run.gold, deckSize: run.deck.length }, d.type === "rift")
      run.screen = "event"
      break
    case "treasure":
      run.reward = { cards: [], relics: [newRelic(run, rng, rng.chance(0.3) ? "rare" : "common")], gold: rng.int(15, 30) + computeMods(run).goldBonus }
      run.screen = "treasure"
      break
  }
}

function newRelic(run: RunState, rng: Rng, rarity?: Relic["rarity"]): Relic {
  let r = generateRelic(rng, { uid: nextUid(run, "r"), rarity, aspects: run.aspects, families: unlockedFamilies(run.unlocked) })
  let guard = 0
  while (run.relics.some((x) => x.name.en === r.name.en) && guard++ < 5) {
    r = generateRelic(rng, { uid: r.uid, rarity, aspects: run.aspects, families: unlockedFamilies(run.unlocked) })
  }
  return r
}

export function rewardCards(run: RunState, rng: Rng, count: number, elite = false, forced?: Card["rarity"]): Card[] {
  const aspects = unlockedAspects(run.unlocked)
  const out: Card[] = []
  let guard = 0
  while (out.length < count && guard++ < 30) {
    const aspect = pickAspectForReward(rng, run.aspects, run.archetypes, aspects)
    const rarity = forced ?? rollRarity(rng, run.act, elite)
    const c = generateCard(rng, { aspect, rarity, uid: nextUid(run, "c"), deck: run.deck })
    if (out.some((o) => o.tpl === c.tpl)) continue
    out.push(c)
  }
  return out
}

export function winCombat(run: RunState): void {
  const cs = run.combat!
  run.hp = Math.max(0, cs.hero.hp)
  if (cs.damageTaken === 0) run.stats.flawless += 1
  const rng = new Rng(seedFrom(run.seed, "reward", run.act, run.step))
  const mods = computeMods(run)
  const reward: RewardState = { cards: [], relics: [], gold: 0 }
  if (cs.kind === "normal") {
    reward.gold = rng.int(9, 14) + mods.goldBonus
    reward.cards = rewardCards(run, rng, 3)
  } else if (cs.kind === "elite") {
    reward.gold = rng.int(24, 32) + mods.goldBonus
    reward.cards = rewardCards(run, rng, 3, true)
    reward.relics = [newRelic(run, rng, rng.chance(0.4) ? "rare" : "common")]
  } else {
    run.stats.bossesKilled += 1
    reward.gold = rng.int(50, 60) + mods.goldBonus
    reward.cards = rewardCards(run, rng, 3, true, "rare")
    reward.relics = [newRelic(run, rng.fork("b1"), "epic"), newRelic(run, rng.fork("b2"), "rare")]
    const healAmt = Math.round(run.maxHp * BALANCE.bossHeal)
    run.hp = Math.min(run.maxHp, run.hp + healAmt)
  }
  if (rng.chance(cs.kind === "normal" ? 0.25 : 0.5)) reward.consumable = generateConsumable(rng, nextUid(run, "k"))
  run.reward = reward
  delete run.combat
  run.screen = "reward"
}

export function loseCombat(run: RunState): void {
  run.hp = 0
  run.screen = "gameover"
}

export function takeGold(run: RunState): boolean {
  const r = run.reward
  if (!r || r.goldTaken || r.gold <= 0) return false
  run.gold += r.gold
  r.goldTaken = true
  return true
}

export function takeRewardCard(run: RunState, uid: string): void {
  const r = run.reward
  if (!r || r.cardTaken) return
  const card = r.cards.find((c) => c.uid === uid)
  if (!card) return
  r.cardTaken = true
  addCardOrReplace(run, card, run.screen)
}

export function addCardOrReplace(run: RunState, card: Card, then: RunState["screen"]): void {
  if (run.deck.length < MAX_DECK) {
    run.deck.push(card)
    return
  }
  run.pick = { purpose: "replace", then, payload: card }
}

export function takeRewardRelic(run: RunState, uid: string): void {
  const r = run.reward
  if (!r || r.relicTaken) return
  const relic = r.relics.find((x) => x.uid === uid)
  if (!relic) return
  r.relicTaken = true
  gainRelic(run, relic)
}

export function gainRelic(run: RunState, relic: Relic): void {
  run.relics.push(relic)
}

export function takeRewardConsumable(run: RunState): boolean {
  const r = run.reward
  if (!r?.consumable || r.consumableTaken) return false
  if (run.consumables.length >= MAX_CONSUMABLES) return false
  run.consumables.push(r.consumable)
  r.consumableTaken = true
  return true
}

export function freeRewardsLeft(run: RunState): number {
  const r = run.reward
  if (!r) return 0
  let n = 0
  if (r.gold > 0 && !r.goldTaken) n++
  if (r.relics.length === 1 && !r.relicTaken) n++
  if (r.consumable && !r.consumableTaken && run.consumables.length < MAX_CONSUMABLES) n++
  return n
}

export function takeAllFree(run: RunState): number {
  const r = run.reward
  if (!r) return 0
  let n = 0
  if (takeGold(run)) n++
  if (r.relics.length === 1 && !r.relicTaken) {
    takeRewardRelic(run, r.relics[0].uid)
    n++
  }
  if (takeRewardConsumable(run)) n++
  return n
}

export function advance(run: RunState): void {
  delete run.reward
  delete run.shop
  delete run.event
  delete run.pick
  const wasBoss = run.currentDoor?.type === "boss"
  delete run.currentDoor
  if (wasBoss) {
    if (run.act >= ACTS) {
      run.screen = "victory"
      return
    }
    run.act += 1
    run.step = 0
  } else {
    run.step += 1
  }
  run.doors = generateDoors(run)
  run.screen = "doors"
}

export function restHeal(run: RunState): void {
  const n = Math.round(run.maxHp * BALANCE.restHeal) + computeMods(run).healBonus
  run.hp = Math.min(run.maxHp, run.hp + n)
  advance(run)
}

export function applyPick(run: RunState, uid: string | null): void {
  const p = run.pick
  if (!p) return
  const then = p.then
  delete run.pick
  if (uid === null) {
    run.screen = then
    if (then === "rest") return
    return
  }
  const idx = run.deck.findIndex((c) => c.uid === uid)
  if (idx < 0) return
  switch (p.purpose) {
    case "upgrade":
      run.deck[idx] = upgradeCard(run.deck[idx])
      break
    case "remove":
      run.deck.splice(idx, 1)
      break
    case "duplicate":
      if (run.deck.length < MAX_DECK) run.deck.push({ ...JSON.parse(JSON.stringify(run.deck[idx])), uid: nextUid(run, "c") })
      break
    case "replace":
      if (p.payload) run.deck[idx] = p.payload
      break
  }
  run.screen = then
  if (then === "rest") advance(run)
}

export function generateShop(run: RunState, rng: Rng): ShopItem[] {
  const items: ShopItem[] = []
  const priceCard = (c: Card) => (c.rarity === "common" ? 36 : c.rarity === "rare" ? 64 : 96) + rng.int(-4, 6)
  for (const c of rewardCards(run, rng, 4)) items.push({ kind: "card", price: priceCard(c), card: c })
  const relicRarity = rng.chance(0.3) ? "rare" : "common"
  const relic = newRelic(run, rng, relicRarity)
  items.push({ kind: "relic", price: (relicRarity === "rare" ? 165 : 125) + rng.int(-10, 10), relic })
  for (let i = 0; i < 2; i++) items.push({ kind: "consumable", price: 28 + rng.int(0, 10), consumable: generateConsumable(rng, nextUid(run, "k")) })
  items.push({ kind: "remove", price: 65 + run.act * 5 })
  return items
}

export function buyShopItem(run: RunState, index: number): boolean {
  const it = run.shop?.[index]
  if (!it || it.sold || run.gold < it.price) return false
  if (it.kind === "consumable" && run.consumables.length >= MAX_CONSUMABLES) return false
  if (it.kind === "remove" && run.deck.length <= MIN_DECK) return false
  run.gold -= it.price
  it.sold = true
  if (it.kind === "card" && it.card) addCardOrReplace(run, it.card, "shop")
  if (it.kind === "relic" && it.relic) gainRelic(run, it.relic)
  if (it.kind === "consumable" && it.consumable) run.consumables.push(it.consumable)
  if (it.kind === "remove") run.pick = { purpose: "remove", then: "shop" }
  return true
}

export function resolveEvent(run: RunState, choiceId: string): Loc | null {
  const e = run.event
  if (!e) return null
  const rng = new Rng(seedFrom(e.seed, choiceId))
  const res = (fr: string, en: string): Loc => ({ fr, en })
  let out: Loc | null = null
  switch (`${e.tpl}:${choiceId}`) {
    case "altar:card": {
      run.hp -= 7
      const c = rewardCards(run, rng, 3, true, "rare")
      run.reward = { cards: c, relics: [], gold: 0 }
      out = res("Le sang est accepté.", "The blood is accepted.")
      break
    }
    case "altar:relic":
      run.hp -= 14
      run.reward = { cards: [], relics: [newRelic(run, rng, "rare")], gold: 0 }
      out = res("Tu te sens plus léger. Bien trop léger.", "You feel lighter. Far too light.")
      break
    case "pool:drink":
      run.hp = Math.min(run.maxHp, run.hp + 10)
      addCorruption(run, 4)
      out = res("Le goût des étoiles reste sur ta langue.", "The taste of stars lingers on your tongue.")
      break
    case "pool:bathe": {
      const mu = generateMutation(rng, nextUid(run, "m"))
      applyMutation(run, mu)
      out = res("Tu ressors différent.", "You emerge different.")
      break
    }
    case "hermit:remove":
      run.pick = { purpose: "remove", then: "event" }
      out = res("Les mains attendent.", "The hands wait.")
      break
    case "hermit:upgrade": {
      const candidates = run.deck.filter((c) => !c.upgraded)
      if (candidates.length) {
        const c = rng.pick(candidates)
        const i = run.deck.indexOf(c)
        const up = upgradeCard(c)
        run.deck[i] = up
        const dfr = cardDiff(c, up, "fr").join(" · ")
        const den = cardDiff(c, up, "en").join(" · ")
        out = { fr: `Une carte est affûtée : ${dfr}`, en: `A card is sharpened: ${den}` }
      } else out = res("Il n'y a rien à affûter.", "There is nothing to sharpen.")
      break
    }
    case "merchant:buy": {
      run.gold -= 40
      const k = generateConsumable(rng, nextUid(run, "k"))
      const c = rewardCards(run, rng, 1)
      run.reward = { cards: c, relics: [], gold: 0, consumable: k }
      out = res("Le colporteur sourit avec trop de dents.", "The peddler smiles with too many teeth.")
      break
    }
    case "merchant:sell":
      run.gold += 45
      addCorruption(run, 3)
      out = res("Tu ne te souviens plus de ton enfance.", "You no longer remember your childhood.")
      break
    case "mirror:dup":
      run.pick = { purpose: "duplicate", then: "event" }
      out = res("Ton reflet te tend la carte.", "Your reflection hands you the card.")
      break
    case "mirror:break":
      run.gold += 30
      addCorruption(run, 3)
      out = res("Sept éclats. Sept malheurs.", "Seven shards. Seven sorrows.")
      break
    case "statue:graft": {
      const mu = generateMutation(rng, nextUid(run, "m"))
      applyMutation(run, mu)
      out = res("La chair prend racine.", "The flesh takes root.")
      break
    }
    case "statue:pray":
      run.hp = Math.min(run.maxHp, run.hp + 6)
      out = res("La statue ne répond pas. Tu te sens mieux.", "The statue does not answer. You feel better.")
      break
    case "rift:enter":
      if (rng.chance(0.5)) {
        run.reward = { cards: [], relics: [newRelic(run, rng, "epic")], gold: 0 }
        out = res("Tu reviens avec quelque chose.", "You come back with something.")
      } else {
        run.hp -= 12
        out = res("La faille se referme sur toi.", "The rift closes on you.")
      }
      break
    case "rift:reach": {
      addCorruption(run, 6)
      run.reward = { cards: rewardCards(run, rng, 2, true, "epic"), relics: [], gold: 0 }
      out = res("Ton bras revient. Pas tout à fait le même.", "Your arm comes back. Not quite the same.")
      break
    }
    default:
      out = res("Tu passes ton chemin.", "You move on.")
  }
  e.result = out
  e.choices = []
  if (run.hp <= 0) {
    run.hp = 0
    run.screen = "gameover"
  }
  return out
}
