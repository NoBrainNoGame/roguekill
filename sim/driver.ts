import { endTurn } from "../src/game/combat"
import { Rng } from "../src/engine/rng"
import { newMeta, UNLOCKS } from "../src/game/meta"
import * as R from "../src/game/run"
import { cardNeeds, cardSupported, relicSupported } from "../src/game/synergy"
import { REVEALS, TROPHIES } from "../src/game/unlocks"
import { generateCard } from "../src/gen/cards"
import { type Aspect, type Card, type RunState } from "../src/game/types"
import { newTelemetry, playTurn, type Telemetry } from "./bot"

const ASSIST = process.env.SIM_ASSIST === "1"
const PURE = process.env.SIM_PURE === "1"
const MECH = process.env.SIM_MECH
export const OUT = `sim/out${PURE ? "/pure" : ""}${ASSIST ? "/assist" : ""}`

export function metaFor(a: Aspect) {
  const m = { ...newMeta(), seed: 12345 }
  m.unlocked = [`aspect:${a}`, ...REVEALS.map((r) => r.id), ...TROPHIES.map((r) => r.id), ...UNLOCKS.map((u) => u.id)]
  return m
}

const ownCard = (c: Card, a: Aspect) => c.aspect === a || !!c.aspects?.includes(a)
const RAR = { common: 0, rare: 1, epic: 2, legendary: 3, cosmic: 4 } as Record<string, number>

function cardScore(c: Card, a: Aspect): number {
  return (ownCard(c, a) ? 3 : c.aspect === "neutral" ? 1.5 : 0.5) + RAR[c.rarity] * 0.8 + (c.tpl === "strike" || c.tpl === "guard" || c.tpl === "step" ? -3 : 0)
}

function bestCard(cards: Card[], a: Aspect, filter: (c: Card) => boolean = () => true): Card | undefined {
  return [...cards].filter(filter).sort((x, y) => cardScore(y, a) - cardScore(x, a))[0]
}

function worstCard(cards: Card[], a: Aspect): Card | undefined {
  return [...cards].sort((x, y) => cardScore(x, a) - cardScore(y, a))[0]
}

export function pureDeck(run: RunState, a: Aspect, seed: number): Card[] {
  const rng = new Rng(seed * 977 + 3)
  const tpls = R.cardTpls(run).filter((d) => d.aspect === a)
  const rarity = (i: number) => (i < 13 ? "common" : i < 18 ? "rare" : "epic") as Card["rarity"]
  const make = (i: number, k: number) => generateCard(rng.fork(`p${i}-${k}`), { aspect: a, rarity: rarity(i), uid: `pure${i}`, tpls })
  const deck = Array.from({ length: 20 }, (_, i) => make(i, 0))
  for (let k = 1; k < 400; k++) {
    const i = deck.findIndex((c) => !cardSupported(c, deck))
    if (i < 0) break
    deck[i] = make(i, k)
  }
  const strike = generateCard(rng.fork("strike"), { tpl: "strike", rarity: "common", cost: 1, uid: "" })
  const guard = generateCard(rng.fork("guard"), { tpl: "guard", rarity: "common", cost: 1, uid: "" })
  for (let i = 0; i < 5; i++) deck.push({ ...strike, uid: `pureS${i}` }, { ...guard, uid: `pureG${i}` })
  return deck
}

function freeze(run: RunState, canon: Card[]): Card[] {
  const next = canon.map((c) => (!c.upgraded && run.deck.find((x) => x.uid === c.uid && x.upgraded)) || c)
  run.deck = [...next]
  return next
}

function resolvePick(run: RunState, a: Aspect) {
  const p = run.pick!
  if (PURE && p.purpose !== "upgrade") return R.applyPick(run, null)
  if (p.purpose === "upgrade") return R.applyPick(run, bestCard(run.deck, a, (c) => !c.upgraded)?.uid ?? null)
  if (p.purpose === "remove") return R.applyPick(run, worstCard(run.deck, a)?.uid ?? null)
  if (p.purpose === "duplicate") return R.applyPick(run, bestCard(run.deck, a)?.uid ?? null)
  if (p.purpose === "replace" && p.payload && cardScore(p.payload, a) > cardScore(worstCard(run.deck, a)!, a)) return R.applyPick(run, worstCard(run.deck, a)!.uid)
  R.applyPick(run, null)
}

export interface RunResult {
  seed: number
  won: boolean
  act: number
  step: number
  turns: number
  bosses: { act: number; won: boolean; turns: number; hpIn: number; hpOut: number; mech?: string }[]
  elites: { won: boolean }[]
  deathAt?: string
  deck: number
  ownInDeck: number
  unsupportedCards: number
  unsupportedRelics: number
  relics: number
  gold?: number
  sold?: number
  fences?: number
  topRarity?: Record<string, number>
}

export function playRun(a: Aspect, seed: number, tel: Telemetry, stopAtBoss = 0, mech = MECH, prep?: (m: ReturnType<typeof metaFor>) => void): RunResult & { run?: RunState } {
  const meta = metaFor(a)
  prep?.(meta)
  const run = R.newRun(seed, meta)
  R.chooseHero(run, run.heroChoices![0])
  if (mech) for (const b of run.bestiary) b.boss.mech = mech as never
  let canon: Card[] = []
  if (PURE) {
    run.deck = pureDeck(run, a, seed)
    canon = [...run.deck]
  }
  const res: RunResult = { seed, won: false, act: 1, step: 0, turns: 0, bosses: [], elites: [], deck: 0, ownInDeck: 0, unsupportedCards: 0, unsupportedRelics: 0, relics: 0 }
  let doorType = ""
  let hpIn = 0
  let safety = 0
  const refused = new Set<string>()
  const finish = (won: boolean) => {
    res.won = won
    res.act = run.act
    res.step = run.step
    res.turns = run.stats.turns
    res.deck = run.deck.length
    res.ownInDeck = run.deck.filter((c) => ownCard(c, a)).length
    res.unsupportedCards = run.deck.filter((c) => cardNeeds(c).length && !cardSupported(c, run.deck)).length
    res.unsupportedRelics = run.relics.filter((r) => !relicSupported(r, run.deck)).length
    res.relics = run.relics.length
    res.gold = run.gold
    res.topRarity = Object.fromEntries(["legendary", "cosmic"].map((k) => [k, run.deck.filter((c) => c.rarity === k).length]))
    return res
  }
  while (safety++ < 2000) {
    if (PURE) canon = freeze(run, canon)
    if (run.screen === "gameover") return finish(false)
    if (run.screen === "victory") return finish(true)
    if (run.pick) {
      resolvePick(run, a)
      continue
    }
    switch (run.screen) {
      case "doors": {
        const r = run.hp / run.maxHp
        const w = (t: string) =>
          ({ boss: 10, treasure: 5, rest: r < 0.5 ? 6 : 1, combat: 4, elite: r > 0.7 ? 4.5 : 0.5, shop: run.gold >= 100 ? 4.8 : 2, event: 3.5, rift: 2 } as Record<string, number>)[t] ?? 1
        let i = 0
        run.doors.forEach((d, j) => {
          if (w(d.type) > w(run.doors[i].type)) i = j
        })
        doorType = run.doors[i].type
        hpIn = run.hp
        R.enterDoor(run, i)
        if (stopAtBoss === run.act && doorType === "boss") return { ...res, run }
        break
      }
      case "combat": {
        const cs = run.combat!
        if (cs.phase === "player") playTurn(run, tel, a, doorType === "boss")
        const c2 = run.combat!
        if (c2.phase === "player") {
          endTurnSafe(run)
        }
        const c3 = run.combat!
        if (c3.phase === "won" || c3.phase === "lost" || c3.turn > 40) {
          const won = c3.phase === "won"
          if (doorType === "boss") res.bosses.push({ act: run.act, won, turns: c3.turn, hpIn, hpOut: Math.max(0, c3.hero.hp), mech: Object.values(c3.species).find((s) => s.tier === "boss" && s.mech)?.mech })
          if (doorType === "elite") res.elites.push({ won })
          if (!won) res.deathAt = `${run.act}-${run.step}:${doorType}${c3.turn > 40 ? ":stall" : ""}`
          if (won) R.winCombat(run)
          else if (ASSIST) {
            c3.hero.hp = Math.max(1, Math.round(c3.hero.maxHp * 0.3))
            c3.phase = "won"
            R.winCombat(run)
          } else R.loseCombat(run)
        }
        break
      }
      case "reward":
      case "treasure": {
        const r = run.reward!
        R.takeGold(run)
        const c = bestCard(r.cards, a)
        if (!PURE && c && (run.deck.length < 20 || cardScore(c, a) > 3)) R.takeRewardCard(run, c.uid)
        if (r.relics[0]) R.takeRewardRelic(run, r.relics[0].uid)
        if (!run.pick && (run.screen === "reward" || run.screen === "treasure")) R.advance(run)
        break
      }
      case "rest":
        if (run.hp < run.maxHp * 0.7) R.restHeal(run)
        else {
          run.pick = { purpose: "upgrade", then: "rest" }
          resolvePick(run, a)
        }
        break
      case "shop": {
        const shop = run.shop ?? []
        const order = shop
          .map((it, i) => ({ it, i, v: it.kind === "relic" ? 6 : it.kind === "card" && it.card ? cardScore(it.card, a) + 1 : it.kind === "remove" ? 4 : 1 }))
          .filter((x) => !x.it.sold && x.it.price <= run.gold && (x.it.kind !== "card" || x.v >= 4) && (!PURE || (x.it.kind !== "card" && x.it.kind !== "remove")))
          .sort((x, y) => y.v - x.v)
        const next = order.find((x) => !refused.has(`${run.act}-${run.step}-${x.i}`))
        if (next && R.buyShopItem(run, next.i)) {
          refused.add(`${run.act}-${run.step}-${next.i}`)
          break
        }
        R.advance(run)
        break
      }
      case "event": {
        const e = run.event!
        if (e.sell) {
          for (let k = 0; k < 3 && run.deck.length > 14; k++) {
            const c = worstCard(run.deck, a)
            const g = c && R.canSell(run, "card", c.uid) ? R.sellItem(run, "card", c.uid) : 0
            if (!g) break
            res.sold = (res.sold ?? 0) + g
          }
          for (const k of [...run.consumables].slice(2)) res.sold = (res.sold ?? 0) + R.sellItem(run, "consumable", k.uid)
          e.sell = false
        }
        if (e.choices.length) {
          if (e.tpl === "fence") res.fences = (res.fences ?? 0) + 1
          const c = e.choices.find((x) => !x.disabled && x.id !== "leave") ?? e.choices[e.choices.length - 1]
          R.resolveEvent(run, c.id)
        } else {
          const c = run.reward?.cards.length ? bestCard(run.reward.cards, a) : undefined
          if (c && !PURE) R.takeRewardCard(run, c.uid)
          if (run.reward?.relics[0]) R.takeRewardRelic(run, run.reward.relics[0].uid)
          if (!run.pick && run.screen === "event") R.advance(run)
        }
        break
      }
      case "arcade": {
        const roll = (run.seed * 7919 + run.act * 31 + run.step * 7) % 100
        const score = roll < 15 ? 2 : roll < 45 ? 4 : roll < 75 ? 6 : roll < 93 ? 8 : 10
        R.finishArcade(run, score, 10, roll < 20 ? 1 : 0)
        break
      }
      default:
        throw new Error("unknown screen " + run.screen)
    }
  }
  throw new Error(`run did not terminate ${a} ${seed} ${run.screen}`)
}

export function endTurnSafe(run: RunState) {
  endTurn(run.combat!, run)
}

