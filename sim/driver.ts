import { endTurn } from "../src/game/combat"
import { Rng, seedFrom } from "../src/engine/rng"
import { newMeta, UNLOCKS, unlockedFamilies } from "../src/game/meta"
import { nextUid } from "../src/game/mods"
import * as R from "../src/game/run"
import { cardNeeds, cardSupported, passiveSupported } from "../src/game/synergy"
import { REVEALS, TROPHIES } from "../src/game/unlocks"
import { generateHero } from "../src/gen/heroes"
import { ALL_ASPECTS, type Aspect, type Card, type Passive, type RunState } from "../src/game/types"
import { newTelemetry, playTurn, type Telemetry } from "./bot"
import { SYNERGIES } from "../src/game/synergies"

if (process.env.SIM_NOSYN) for (const sy of SYNERGIES) for (const cl of sy.clauses) cl.cap = 0

const ASSIST = process.env.SIM_ASSIST === "1"
const SMART = process.env.SIM_DUMB !== "1"
const MECH = process.env.SIM_MECH
export const OUT = `sim/out${process.env.SIM_ACT4 === "1" ? "/act4" : ""}${ASSIST ? "/assist" : ""}${SMART ? "" : "/dumb"}`

export function metaFor() {
  const m = { ...newMeta(), seed: 12345 }
  m.unlocked = [...ALL_ASPECTS.map((a) => `aspect:${a}`), ...REVEALS.map((r) => r.id), ...TROPHIES.map((r) => r.id), ...UNLOCKS.map((u) => u.id).filter((id) => process.env.SIM_ACT4 === "1" || !id.startsWith("feat:act3:"))]
  m.wins = 10
  return m
}

const own = (c: Card, as: readonly Aspect[]) => as.includes(c.aspect as Aspect) || !!c.aspects?.some((x) => as.includes(x))
const RAR: Record<string, number> = { common: 0, rare: 1, epic: 2, legendary: 3, cosmic: 4 }
const BASIC = new Set(["strike", "guard", "step"])

export function cardScore(c: Card, as: readonly Aspect[], deck: Card[] = []): number {
  let s = (own(c, as) ? 3 : c.aspect === "neutral" ? 1.5 : 0.5) + RAR[c.rarity] * 0.8 + (BASIC.has(c.tpl) ? -3 : 0)
  if (!SMART) return s
  if (c.upgraded) s += 0.8
  if (c.cost === 0) s += 0.4
  if (cardNeeds(c).length && !cardSupported(c, deck.filter((x) => x.uid !== c.uid))) s -= 3
  if (c.aspects && c.aspects.length > 1 && c.aspects.every((x) => as.includes(x))) s += 1
  return s
}

function passiveScore(p: Passive, as: readonly Aspect[], deck: Card[]): number {
  const r = p.rarity === "rare" ? 1.5 : p.rarity === "epic" ? 2.5 : 1
  if (!SMART) return r
  const fit = passiveSupported(p, deck) ? 2 : -2
  const lin = p.aspect && as.includes(p.aspect as Aspect) ? 1.5 : 0
  return r + fit + lin
}

const bestCard = (cards: Card[], as: readonly Aspect[], deck: Card[], filter: (c: Card) => boolean = () => true) =>
  [...cards].filter(filter).sort((x, y) => cardScore(y, as, deck) - cardScore(x, as, deck))[0]
const worstCard = (deck: Card[], as: readonly Aspect[]) => [...deck].sort((x, y) => cardScore(x, as, deck) - cardScore(y, as, deck))[0]

function wantCard(c: Card, run: RunState, as: readonly Aspect[]): boolean {
  const v = cardScore(c, as, run.deck)
  if (!SMART) return run.deck.length < 20 || v > 3
  if (run.deck.length < 16) return v > 1.5
  if (run.deck.length < 22) return v > 3.2
  return v > 4.5
}

function resolvePick(run: RunState, as: readonly Aspect[]) {
  const p = run.pick!
  if (p.purpose === "upgrade") return R.applyPick(run, bestCard(run.deck, as, run.deck, (c) => !c.upgraded)?.uid ?? null)
  if (p.purpose === "remove") return R.applyPick(run, worstCard(run.deck, as)?.uid ?? null)
  if (p.purpose === "duplicate") return R.applyPick(run, bestCard(run.deck, as, run.deck)?.uid ?? null)
  if (p.purpose === "replace" && p.payload && cardScore(p.payload, as, run.deck) > cardScore(worstCard(run.deck, as)!, as, run.deck)) return R.applyPick(run, worstCard(run.deck, as)!.uid)
  R.applyPick(run, null)
}

function takeRewards(run: RunState, as: readonly Aspect[]) {
  const r = run.reward
  if (!r) return
  R.takeAllFree(run)
  const c = r.cards.length ? bestCard(r.cards, as, run.deck) : undefined
  if (c && !r.cardTaken && wantCard(c, run, as)) R.takeRewardCard(run, c.uid)
  if (run.pick) return
  if (r.passives.length > 1 && !r.passivesAll && !r.passiveTaken) {
    const p = SMART ? [...r.passives].sort((x, y) => passiveScore(y, as, run.deck) - passiveScore(x, as, run.deck))[0] : r.passives[0]
    R.takeRewardPassive(run, p.uid)
  }
}

export interface RunResult {
  seed: number
  aspects: string[]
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
  unsupportedPassives: number
  passives: number
  gold?: number
  ulti: { given: number; played: number; combats: number }
}

function pickHero(run: RunState, as: Aspect[], seed: number) {
  const hero = generateHero(new Rng(seedFrom(seed, "simhero")), as, unlockedFamilies(run.unlocked), () => nextUid(run, "c"), as.length, R.cardTpls(run), undefined, run.unlocked)
  R.chooseHero(run, hero)
}

export function playRun(as: Aspect[], seed: number, tel: Telemetry = newTelemetry(), stopAtBoss = 0, mech = MECH): RunResult & { run?: RunState } {
  const run = R.newRun(seed, metaFor())
  run.depth = Number(process.env.SIM_DEPTH ?? 0)
  pickHero(run, as, seed)
  if (mech) for (const b of run.bestiary) b.boss.mech = mech as never
  const res: RunResult = { seed, aspects: as, won: false, act: 1, step: 0, turns: 0, bosses: [], elites: [], deck: 0, ownInDeck: 0, unsupportedCards: 0, unsupportedPassives: 0, passives: 0, ulti: { given: 0, played: 0, combats: 0 } }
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
    res.ownInDeck = run.deck.filter((c) => own(c, as)).length
    res.unsupportedCards = run.deck.filter((c) => cardNeeds(c).length && !cardSupported(c, run.deck)).length
    res.unsupportedPassives = run.passives.filter((r) => !passiveSupported(r, run.deck)).length
    res.passives = run.passives.length
    res.gold = run.gold
    res.ulti = { given: tel.ultiGiven, played: tel.ultiPlayed, combats: tel.combats }
    return res
  }
  while (safety++ < 3000) {
    if (run.screen === "gameover") return finish(false)
    if (run.screen === "victory") return finish(true)
    if (run.pick) {
      resolvePick(run, as)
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
        if ((run.screen as string) === "combat") tel.combats++
        if (stopAtBoss === run.act && doorType === "boss") return { ...res, run }
        break
      }
      case "combat": {
        const cs = run.combat!
        if (cs.phase === "player") playTurn(run, tel, as, doorType === "boss")
        const c2 = run.combat!
        if (c2.phase === "player") endTurn(c2, run)
        const c3 = run.combat!
        if (c3.phase === "won" || c3.phase === "lost" || c3.turn > 40) {
          const won = c3.phase === "won"
          if (c3.ultiGiven) tel.ultiGiven++
          for (const [k, v] of Object.entries(c3.synFired ?? {})) tel.syn[k] = (tel.syn[k] ?? 0) + v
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
      case "treasure":
        takeRewards(run, as)
        if (!run.pick && (run.screen === "reward" || run.screen === "treasure")) R.advance(run)
        break
      case "rest":
        if (run.hp < run.maxHp * 0.7) R.restHeal(run)
        else {
          run.pick = { purpose: "upgrade", then: "rest" }
          resolvePick(run, as)
        }
        break
      case "shop": {
        const shop = run.shop ?? []
        const order = shop
          .map((it, i) => ({
            it,
            i,
            v:
              it.kind === "passive" && it.passive ? 4 + passiveScore(it.passive, as, run.deck) : it.kind === "card" && it.card ? cardScore(it.card, as, run.deck) + 1 : it.kind === "remove" ? (run.deck.some((c) => BASIC.has(c.tpl)) ? 5 : 3) : 1,
          }))
          .filter((x) => !x.it.sold && x.it.price <= run.gold && (x.it.kind !== "card" || (x.v >= 4 && wantCard(x.it.card!, run, as))))
          .sort((x, y) => y.v - x.v)
        const next = order.find((x) => !refused.has(`${run.act}-${run.step}-${x.i}`))
        if (next) {
          refused.add(`${run.act}-${run.step}-${next.i}`)
          if (R.buyShopItem(run, next.i)) break
        }
        R.advance(run)
        break
      }
      case "event": {
        const e = run.event!
        if (e.sell) {
          for (let k = 0; k < 3 && run.deck.length > 14; k++) {
            const c = worstCard(run.deck, as)
            const g = c && R.canSell(run, "card", c.uid) ? R.sellItem(run, "card", c.uid) : 0
            if (!g) break
          }
          for (const k of [...run.consumables].slice(2)) R.sellItem(run, "consumable", k.uid)
          e.sell = false
        }
        if (e.choices.length) {
          const c = e.choices.find((x) => !x.disabled && x.id !== "leave") ?? e.choices[e.choices.length - 1]
          R.resolveEvent(run, c.id)
        } else {
          takeRewards(run, as)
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
  throw new Error(`run did not terminate ${as.join("+")} ${seed} ${run.screen}`)
}

export function endTurnSafe(run: RunState) {
  endTurn(run.combat!, run)
}
