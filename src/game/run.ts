import { engraveCard, engraveOptions, ENGRAVE_STEPS, type EngraveState, type FxDef } from "../gen/cards"
import { addKey, addRes, CRAFTABLE, inventory, KEYS, RESOURCES, resText, takeKey, type KeyId, type ResourceId } from "./inventory"
import { Rng, seedFrom } from "../engine/rng"
import { composeTemplates, generateCard, RARITY_ORDER, lineageAspects, pickAspectForReward, rollLineage, rollRarity, type TplDesc, upgradeCard } from "../gen/cards"
import { generateBestiary } from "../gen/enemies"
import { generateEvent, pickEventTpl } from "../gen/events"
import { generateHero } from "../gen/heroes"
import { generateConsumable, generateMutation, generatePassiveFor } from "../gen/items"
import { BALANCE } from "./balance"
import { cardSupported, passiveSupported } from "./synergy"
import { fxUnlocked } from "./unlocks"
import { createCombat } from "./combat"
import { aspectName, cardArchetype, cardText } from "./text"
import { cardLabel, enemyNames, journal, killerName, logCard, logPassive, logRemove, logReplace, logUpgrade } from "./journal"
import { addCounts, closeAct } from "./feats"
import { chosenLineages, forcedFrom, slotAspects, type MetaState, unlockedAspects, unlockedFamilies } from "./meta"
import { addCorruption, applyMutation, computeMods, countBanes, nextUid, purgeAllBanes, purgeBane } from "./mods"
import { ALL_ASPECTS, type ArcadeKind, type Aspect, type Card, type Mutation, type Door, type Legacy, type DoorType, type HeroDef, type Loc, type QuickConfig, type Passive, type RewardState, type RunState, type ShopItem } from "./types"

export { actSteps, STEPS_PER_ACT } from "./balance"
export const ROMAN = ["I", "II", "III", "IV"]
import { actSteps, greedPrice, MAX_DECK } from "./balance"
export { MAX_DECK }
export const MIN_DECK = 5
export const MAX_CONSUMABLES = 6
export const ACTS = 3

export function newRun(seed: number, meta: MetaState, legacy?: Legacy): RunState {
  const rng = new Rng(seedFrom(seed, "run"))
  const aspects = unlockedAspects(meta.unlocked)
  const run: RunState = {
    version: 1,
    seed,
    act: 1,
    step: 0,
    screen: "heroSelect",
    heroName: { fr: "", en: "" },
    heroSprite: 0,
    aspects: [],
    maxHp: 1,
    hp: 1,
    deck: [],
    passives: [],
    consumables: [],
    mutations: [],
    gold: 0,
    corruption: 0,
    archetypes: rng.sample(aspects, 2),
    bestiary: [1, 2, 3, 4].map((a) => generateBestiary(new Rng(seedFrom(seed, "bestiary", a)), a, meta.unlocked)),
    act3Vets: ALL_ASPECTS.filter((a) => meta.unlocked.includes(`feat:act3:${a}`)),
    doors: [],
    stats: { kills: 0, voidKills: 0, bumpKills: 0, friendlyKills: 0, maxCardsInTurn: 0, flawless: 0, consumablesUsed: 0, bossesKilled: 0, elitesKilled: 0, damageTaken: 0, turns: 0 },
    uid: 0,
    unlocked: [...meta.unlocked],
    knownEvents: [...(meta.seenEvents ?? [])],
    newUnlocks: [],
    hue: rng.next(),
    startedAt: Date.now(),
  }
  if (legacy) run.legacy = legacy
  run.lineages = chosenLineages(meta)
  if (!legacy) run.forcedAspects = forcedFrom(slotAspects(meta))
  run.cardTpls = runTemplates(run)
  run.heroRoll = 0
  run.heroChoices = [rollHero(run)]
  return run
}

export function runTemplates(run: RunState): TplDesc[] {
  const aspects: (Aspect | "neutral")[] = ["neutral", ...unlockedAspects(run.unlocked)]
  return composeTemplates(new Rng(seedFrom(run.seed, "cardtpls")), aspects, (d) => fxUnlocked(run.unlocked, d.id, d.aspect))
}

export function cardTpls(run: RunState): TplDesc[] {
  run.cardTpls ??= runTemplates(run)
  return run.cardTpls
}

export function rollHero(run: RunState): HeroDef {
  const aspects = unlockedAspects(run.unlocked)
  const families = unlockedFamilies(run.unlocked)
  return generateHero(new Rng(seedFrom(run.seed, "hero", run.heroRoll ?? 0)), aspects, families, () => nextUid(run, "c"), run.lineages ?? 2, cardTpls(run), run.legacy, run.unlocked, run.forcedAspects)
}

export function rerollHero(run: RunState): HeroDef {
  run.heroRoll = (run.heroRoll ?? 0) + 1
  run.hue = (run.hue + 0.2 + Math.random() * 0.6) % 1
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
  run.passives = [hero.passive]
  run.consumables = hero.consumable ? [hero.consumable] : []
  delete run.heroChoices
  run.screen = "doors"
  run.doors = generateDoors(run)
  run.log = []
  journal(run, "door", "info", (l) => (l === "fr" ? `${hero.name.fr} quitte le chantier spatial. Lignées : ${hero.aspects.map((a) => aspectName(a, l)).join(", ")}. ${hero.maxHp} PV, ${hero.deck.length} cartes.` : `${hero.name.en} leaves the shipyard. Lineages: ${hero.aspects.map((a) => aspectName(a, l)).join(", ")}. ${hero.maxHp} HP, ${hero.deck.length} cards.`))
  if (run.legacy) {
    const lg = run.legacy
    journal(run, "power", "good", (l) => (l === "fr" ? `Héritage de ${lg.name.fr}.` : `Legacy of ${lg.name.en}.`))
  }
  if ((run.depth ?? 0) > 0) journal(run, "skull", "bad", (l) => (l === "fr" ? `Profondeur ${run.depth}.` : `Depth ${run.depth}.`))
  if ((run.depth ?? 0) >= 6) applyMutation(run, generateMutation(new Rng(seedFrom(run.seed, "depth-bane")), nextUid(run, "m"), true))
}

export function accentHue(run: RunState): number {
  return (run.hue + (run.act - 1) * 0.31) % 1
}

export function generateDoors(run: RunState): Door[] {
  const rng = new Rng(seedFrom(run.seed, "doors", run.act, run.step))
  const door = (type: DoorType, veiled = false): Door => ({ type, veiled, seed: Math.floor(rng.next() * 2 ** 31) })
  if (run.step >= actSteps(run.act)) return [door("boss")]
  const extra = computeMods(run).doorChoices > 0
  const weights: [DoorType, number][] = [
    ["combat", 42],
    ["elite", run.step >= 2 ? ((run.depth ?? 0) >= 1 ? 28 : 14) : 0],
    ["event", 20],
    ["shop", 9],
    ["rest", 8],
    ["treasure", 4],
    ["rift", run.unlocked.includes("door:rift") ? (inventory(run).keys.includes("compass") ? 10.5 : 7) : 0],
  ]
  const fill = (out: Door[], n: number, veil: number): Door[] => {
    const pool = weights.filter(([t, w]) => w > 0 && !out.some((d) => d.type === t))
    while (out.length < n && pool.length) {
      const t = rng.weighted(pool)
      pool.splice(pool.findIndex(([x]) => x === t), 1)
      out.push(door(t, rng.chance(veil)))
    }
    for (const d of out) if (d.type === "event" && !d.event) d.event = pickEventTpl(rng.fork("ev" + d.seed), run.unlocked, inventory(run).keys, countBanes(run), run.act >= 4)
    for (const d of out) if (d.type === "shop" || (d.type === "event" && d.event && run.knownEvents?.includes(d.event))) d.veiled = false
    return rng.shuffle(out)
  }
  if (run.step === 0) return fill([door("combat"), door("event", rng.chance(0.5))], extra ? 3 : 2, 0.3)
  if (run.step === actSteps(run.act) - 1) return fill([door("rest"), door("shop"), door(rng.chance(0.5) ? "elite" : "event", rng.chance(0.3))], extra ? 4 : 3, 0.3)
  const n = extra || rng.chance(0.55) ? 3 : 2
  return fill([door(rng.chance(0.75) || run.step < 2 ? "combat" : "elite", rng.chance(0.2))], n, 0.2)
}

export function enterDoor(run: RunState, index: number): void {
  const d = run.doors[index]
  if (!d) return
  delete run.back
  run.currentDoor = d
  const rng = new Rng(d.seed)
  switch (d.type) {
    case "combat":
    case "elite":
    case "boss":
      run.combat = createCombat(run, run.act >= 4 ? (d.type === "combat" ? "elite" : "boss") : d.type === "combat" ? "normal" : d.type, d.seed)
      run.screen = "combat"
      {
        const cs = run.combat
        const what = { combat: { fr: "Combat", en: "Combat" }, elite: { fr: "Élite", en: "Elite" }, boss: { fr: "Gardien d'acte", en: "Act guardian" } }[d.type]
        journal(run, d.type === "boss" ? "skull" : "strike", "info", (l) => `${what[l]}${l === "fr" ? " : " : ": "}${enemyNames(cs, l)}.`)
      }
      break
    case "rest":
      run.screen = "rest"
      run.stats.rests = (run.stats.rests ?? 0) + 1
      journal(run, "heart", "info", (l) => (l === "fr" ? "Fait escale dans une station." : "Stops over at a station."))
      break
    case "shop":
      run.shop = generateShop(run, rng)
      run.screen = "shop"
      run.stats.shops = (run.stats.shops ?? 0) + 1
      journal(run, "gold", "info", (l) => (l === "fr" ? `Entre au bazar avec ${run.gold} éclats.` : `Enters the bazaar with ${run.gold} shards.`))
      break
    case "event":
    case "rift":
      run.event = generateEvent(rng, run.unlocked, { hp: run.hp, gold: run.gold, deckSize: run.deck.length, keys: inventory(run).keys, lucky: run.aspects.includes("quantum"), greedy: isGreedy(run), banes: countBanes(run) }, d.type === "rift", d.event)
      run.screen = "event"
      run.stats.events = addCounts(run.stats.events, { [run.event.tpl]: 1 })
      if (d.type === "event" && d.event && !(run.knownEvents ??= []).includes(d.event)) run.knownEvents.push(d.event)
      {
        const ev = run.event
        journal(run, "veiled", "info", (l) => (l === "fr" ? `Rencontre : ${ev.title.fr}.` : `Encounter: ${ev.title.en}.`))
      }
      break
    case "treasure":
      {
        const passive = newPassive(run, rng, rng.chance(0.3) ? "rare" : "common")
        run.reward = { cards: [], passives: [passive], gold: rng.int(15, 30) + computeMods(run).goldBonus, chest: true, chestTier: passive.rarity === "common" ? 0 : 1 }
      }
      run.screen = "treasure"
      journal(run, "gold", "info", (l) => (l === "fr" ? "Découvre un trésor." : "Discovers a treasure."))
      break
  }
}

function newPassive(run: RunState, rng: Rng, rarity?: Passive["rarity"]): Passive {
  const unlockedAs = unlockedAspects(run.unlocked)
  const lineage = lineageAspects(rng, rollLineage(rng, run.aspects, unlockedAs), run.aspects, run.archetypes, unlockedAs)
  return generatePassiveFor(rng, lineage, { uid: nextUid(run, "r"), rarity, families: unlockedFamilies(run.unlocked), unlocked: run.unlocked, ok: (r) => !run.passives.some((x) => x.name.en === r.name.en) && passiveSupported(r, run.deck) })
}

export function ensureChestRarity(run: RunState, reward: RewardState, rng: Rng): void {
  const tier = reward.chestTier ?? 0
  if (tier < 1) return
  const need = RARITY_ORDER[tier]
  if ([...reward.cards, ...reward.passives].some((x) => RARITY_ORDER.indexOf(x.rarity) >= tier)) return
  const card = reward.cards.length ? rewardCards(run, rng.fork("chest-card"), 1, true, need)[0] : undefined
  if (card) {
    reward.cards[0] = card
    return
  }
  let passive = newPassive(run, rng.fork("chest-passive"), need)
  for (let i = 0; i < 8 && passive.rarity !== need; i++) passive = newPassive(run, rng.fork(`chest-passive${i}`), need)
  if (reward.passives.length) reward.passives[reward.passives.length - 1] = passive
  else reward.passives = [passive]
}

export function rewardCards(run: RunState, rng: Rng, count: number, elite = false, forced?: Card["rarity"]): Card[] {
  const aspects = unlockedAspects(run.unlocked)
  const out: Card[] = []
  let guard = 0
  while (out.length < count && guard++ < 30) {
    const pick = pickAspectForReward(rng, run.aspects, run.archetypes, aspects)
    const rarity = forced ?? rollRarity(rng, run.act, elite)
    const c = generateCard(rng, { aspect: pick.aspect, aspects: pick.aspects, rarity, uid: nextUid(run, "c"), deck: run.deck, tpls: cardTpls(run), fxOk: (d) => fxUnlocked(run.unlocked, d.id, d.aspect) })
    if (out.some((o) => o.tpl === c.tpl)) continue
    if (!cardSupported(c, run.deck)) continue
    out.push(c)
  }
  return out
}

export function winCombat(run: RunState): void {
  const cs = run.combat!
  run.lastCombatLog = cs.log ?? []
  const hpBefore = run.hp
  run.hp = Math.max(0, cs.hero.hp)
  if (cs.damageTaken === 0) run.stats.flawless += 1
  run.stats.combatsWon = (run.stats.combatsWon ?? 0) + 1
  if (cs.turn <= 1) run.stats.blitz = (run.stats.blitz ?? 0) + 1
  {
    const lost = Math.max(0, hpBefore - run.hp)
    const kind = cs.kind
    journal(run, kind === "boss" ? "skull" : "strike", "good", (l) =>
      l === "fr"
        ? `${kind === "boss" ? "Gardien vaincu" : kind === "elite" ? "Élite vaincue" : "Victoire"} en ${cs.turn} tour${cs.turn > 1 ? "s" : ""}${lost ? `, −${lost} PV` : ", sans une égratignure"} (${run.hp}/${run.maxHp} PV).`
        : `${kind === "boss" ? "Guardian defeated" : kind === "elite" ? "Elite defeated" : "Victory"} in ${cs.turn} turn${cs.turn > 1 ? "s" : ""}${lost ? `, −${lost} HP` : ", without a scratch"} (${run.hp}/${run.maxHp} HP).`,
    )
  }
  const rng = new Rng(seedFrom(run.seed, "reward", run.act, run.step))
  const mods = computeMods(run)
  const reward: RewardState = { cards: [], passives: [], gold: 0 }
  if (cs.kind === "normal") {
    reward.gold = rng.int(9, 14) + mods.goldBonus
    reward.cards = rewardCards(run, rng, 3)
  } else if (cs.kind === "elite") {
    run.stats.elitesKilled = (run.stats.elitesKilled ?? 0) + 1
    reward.gold = rng.int(24, 32) + mods.goldBonus
    reward.cards = rewardCards(run, rng, 3, true)
    reward.passives = [newPassive(run, rng, rng.chance(0.4) ? "rare" : "common")]
  } else {
    run.stats.bossesKilled += 1
    if (cs.damageTaken === 0) run.stats.bossFlawless = (run.stats.bossFlawless ?? 0) + 1
    run.stats.bossFastest = Math.min(run.stats.bossFastest ?? cs.turn, cs.turn)
    const mech = Object.values(cs.species).find((s) => s.tier === "boss" && s.mech)?.mech
    if (mech) (run.stats.bossMechs ??= []).push(mech)
    reward.gold = rng.int(50, 60) + mods.goldBonus
    reward.cards = rewardCards(run, rng, 3, true, "rare")
    reward.passives = [newPassive(run, rng.fork("b1"), "epic"), newPassive(run, rng.fork("b2"), "rare")]
  }
  if (run.act >= 4) {
    reward.gold = Math.round(reward.gold * 1.5)
    reward.cards = rewardCards(run, rng.fork("final"), 3, true, cs.kind === "boss" ? "epic" : "rare")
  }
  if (rng.chance(cs.kind === "normal" ? 0.25 : 0.5)) reward.consumable = generateConsumable(rng, nextUid(run, "k"))
  const loot = { res: { ...(cs.loot ?? {}) }, keys: [] as KeyId[] }
  if (cs.stolen) {
    if (cs.turn <= 6) {
      if (cs.stolen.passive) run.passives.push(cs.stolen.passive)
      if (cs.stolen.key) loot.keys.push(cs.stolen.key)
      journal(run, "trophy", "good", (l) => (l === "fr" ? "Le Collectionneur rend ce qu'il avait volé." : "The Collector returns what it stole."))
    } else journal(run, "skull", "bad", (l) => (l === "fr" ? "Le Collectionneur emporte son butin dans la mort." : "The Collector takes its loot to the grave."))
  }
  if (cs.kind === "boss") loot.keys.push("seal")
  else if (cs.kind === "elite" && rng.chance(0.35)) loot.keys.push(rng.pick(CRAFTABLE))
  for (const r of Object.keys(loot.res) as ResourceId[]) addRes(run, r, loot.res[r] ?? 0)
  for (const k of loot.keys) addKey(run, k)
  if (Object.keys(loot.res).length || loot.keys.length) {
    reward.loot = loot
    journal(run, "gold", "good", (l) => `${l === "fr" ? "Butin" : "Loot"} : ${[resText(loot.res, l), ...loot.keys.map((k) => KEYS[k].name[l])].filter(Boolean).join(", ")}`)
  }
  const slain = Object.entries(cs.slain ?? {}).filter(([id]) => cs.species[id]).map(([id, n]) => ({ sp: cs.species[id], n }))
  const tierRank = { boss: 0, elite: 1, normal: 2, minion: 3 } as Record<string, number>
  reward.slain = slain.sort((a, b) => (tierRank[a.sp.tier] ?? 4) - (tierRank[b.sp.tier] ?? 4) || b.n - a.n)
  reward.chest = true
  reward.chestTier = cs.kind === "boss" ? 3 : cs.kind === "elite" ? 2 : cs.damageTaken === 0 ? 1 : 0
  ensureChestRarity(run, reward, rng)
  run.reward = reward
  delete run.combat
  run.screen = "reward"
}

export function loseCombat(run: RunState): void {
  const cs = run.combat
  if (cs) journal(run, "skull", "bad", (l) => (l === "fr" ? `Meurt au tour ${cs.turn}, emporté par ${killerName(cs, l)}.` : `Dies on turn ${cs.turn}, taken by ${killerName(cs, l)}.`))
  if (cs) run.deathCause = { fr: killerName(cs, "fr"), en: killerName(cs, "en") }
  run.hp = 0
  run.screen = "gameover"
}

export function takeGold(run: RunState): boolean {
  const r = run.reward
  if (!r || r.goldTaken || r.gold <= 0) return false
  run.gold += r.gold
  r.goldTaken = true
  journal(run, "gold", "good", (l) => (l === "fr" ? `Ramasse ${r.gold} éclats.` : `Picks up ${r.gold} shards.`))
  return true
}

export function takeRewardCard(run: RunState, uid: string): void {
  const r = run.reward
  if (!r || r.cardTaken) return
  const card = r.cards.find((c) => c.uid === uid)
  if (!card) return
  if (run.deck.length < MAX_DECK) {
    r.cardTaken = true
    r.cardTakenUid = uid
    logCard(run, card, "reward")
  }
  addCardOrReplace(run, card, run.screen)
}

export function addCardOrReplace(run: RunState, card: Card, then: RunState["screen"], shopIndex?: number): void {
  if (run.deck.length < MAX_DECK) {
    run.deck.push(card)
    return
  }
  run.pick = { purpose: "replace", then, payload: card, shopIndex }
}

export function takeRewardPassive(run: RunState, uid: string): void {
  const r = run.reward
  if (!r) return
  const passive = r.passives.find((x) => x.uid === uid)
  if (!passive) return
  if (r.passivesAll) {
    if (run.passives.some((x) => x.uid === uid)) return
    gainPassive(run, passive)
    logPassive(run, passive)
    if (r.passives.every((x) => run.passives.some((y) => y.uid === x.uid))) r.passiveTaken = true
    return
  }
  if (r.passiveTaken) return
  r.passiveTaken = true
  gainPassive(run, passive)
  logPassive(run, passive)
}

export function rewardPassiveTaken(run: RunState, uid: string): boolean {
  const r = run.reward
  if (!r) return false
  return r.passivesAll ? run.passives.some((x) => x.uid === uid) : !!r.passiveTaken
}

export function takeRewardMutation(run: RunState, uid: string): boolean {
  const mu = run.reward?.mutations?.find((m) => m.uid === uid)
  if (!mu || run.mutations.some((m) => m.uid === uid)) return false
  applyMutation(run, mu)
  return true
}

export function gainPassive(run: RunState, passive: Passive): void {
  run.passives.push(passive)
}

export function takeRewardConsumable(run: RunState): boolean {
  const r = run.reward
  if (!r?.consumable || r.consumableTaken) return false
  if (run.consumables.length >= MAX_CONSUMABLES) return false
  run.consumables.push(r.consumable)
  r.consumableTaken = true
  const k = r.consumable
  journal(run, "heart", "good", (l) => (l === "fr" ? `Prend le consommable ${k.name.fr}.` : `Takes the consumable ${k.name.en}.`))
  return true
}

export function discardConsumable(run: RunState, uid: string): boolean {
  const i = run.consumables.findIndex((k) => k.uid === uid)
  if (i < 0) return false
  const [k] = run.consumables.splice(i, 1)
  journal(run, "heart", "info", (l) => (l === "fr" ? `Jette ${k.name.fr}.` : `Throws away ${k.name.en}.`))
  return true
}

export function freeRewardsLeft(run: RunState): number {
  const r = run.reward
  if (!r) return 0
  let n = 0
  if (r.gold > 0 && !r.goldTaken) n++
  if (r.passives.length === 1 && !r.passiveTaken) n++
  if (r.passivesAll) n += r.passives.filter((x) => !rewardPassiveTaken(run, x.uid)).length
  n += (r.mutations ?? []).filter((m) => !run.mutations.some((x) => x.uid === m.uid)).length
  if (r.consumable && !r.consumableTaken && run.consumables.length < MAX_CONSUMABLES) n++
  return n
}

export function takeAllFree(run: RunState): number {
  const r = run.reward
  if (!r) return 0
  let n = 0
  if (takeGold(run)) n++
  if (r.passives.length === 1 && !r.passiveTaken) {
    takeRewardPassive(run, r.passives[0].uid)
    n++
  }
  if (r.passivesAll) for (const x of r.passives) if (!rewardPassiveTaken(run, x.uid)) {
    takeRewardPassive(run, x.uid)
    n++
  }
  for (const m of r.mutations ?? []) if (takeRewardMutation(run, m.uid)) n++
  if (takeRewardConsumable(run)) n++
  return n
}

export function advance(run: RunState): void {
  const backable = run.screen === "reward" || run.screen === "treasure" || run.screen === "shop" || (run.screen === "event" && !!run.event?.result)
  const back: RunState["back"] = backable ? JSON.parse(JSON.stringify({ screen: run.screen, reward: run.reward, shop: run.shop, event: run.event, currentDoor: run.currentDoor, act: run.act, step: run.step })) : undefined
  advanceInner(run)
  if (back && run.screen === "doors") run.back = back
  else delete run.back
}

export function goBack(run: RunState): boolean {
  const b = run.back
  if (!b || run.screen !== "doors") return false
  delete run.back
  delete run.reward
  delete run.shop
  delete run.event
  delete run.currentDoor
  Object.assign(run, b)
  return true
}

function advanceInner(run: RunState): void {
  delete run.reward
  delete run.shop
  delete run.event
  delete run.pick
  const wasBoss = run.currentDoor?.type === "boss"
  delete run.currentDoor
  if (wasBoss) {
    closeAct(run)
    if (run.act === ACTS) run.act3Done = true
    if (run.act >= ACTS + 1 || (run.act === ACTS && !finalActOpen(run))) {
      journal(run, "power", "good", (l) => (l === "fr" ? "Le dernier gardien tombe. Le vide se tait." : "The last guardian falls. The void falls silent."))
      run.screen = "victory"
      return
    }
    run.act += 1
    run.step = 0
    if (!run.bestiary[run.act - 1]) run.bestiary[run.act - 1] = generateBestiary(new Rng(seedFrom(run.seed, "bestiary", run.act)), run.act, run.unlocked)
    if (run.act === ACTS + 1) journal(run, "power", "good", (l) => (l === "fr" ? "Ta lignée a déjà franchi ce seuil : le voile s'ouvre sur l'acte final." : "Your lineage has crossed this threshold before: the veil opens onto the final act."))
    run.actRepair = run.maxHp - run.hp
    run.hp = run.maxHp
    journal(run, "door", "info", (l) => (l === "fr" ? `Entre dans l'acte ${run.act}.` : `Enters act ${run.act}.`))
  } else {
    run.step += 1
  }
  run.doors = generateDoors(run)
  run.screen = "doors"
}

export function finalActOpen(run: RunState): boolean {
  return !run.quick && run.aspects.some((a) => run.act3Vets?.includes(a))
}

export const restHealRate = (run: RunState): number => ((run.depth ?? 0) >= 2 ? 0.15 : BALANCE.restHeal)

export function restHealAmount(run: RunState): number {
  return Math.round(run.maxHp * restHealRate(run)) + computeMods(run).healBonus
}

export function restHeal(run: RunState): number {
  const n = restHealAmount(run)
  const before = run.hp
  run.hp = Math.min(run.maxHp, run.hp + n)
  journal(run, "heart", "good", (l) => (l === "fr" ? `Se repose : +${run.hp - before} PV (${run.hp}/${run.maxHp}).` : `Rests: +${run.hp - before} HP (${run.hp}/${run.maxHp}).`))
  advance(run)
  return run.hp - before
}

export function applyPick(run: RunState, uid: string | null): void {
  const p = run.pick
  if (!p) return
  const then = p.then
  delete run.pick
  if (uid === null) {
    if (p.purpose === "replace" && p.shopIndex !== undefined) {
      const it = run.shop?.[p.shopIndex]
      if (it && it.sold) {
        it.sold = false
        run.gold += it.price
      }
    }
    run.screen = then
    return
  }
  const idx = run.deck.findIndex((c) => c.uid === uid)
  if (idx < 0) return
  switch (p.purpose) {
    case "upgrade": {
      const before = run.deck[idx]
      run.deck[idx] = upgradeCard(before)
      logUpgrade(run, before, run.deck[idx])
      break
    }
    case "remove":
      logRemove(run, run.deck[idx])
      run.deck.splice(idx, 1)
      break
    case "duplicate":
      if (run.deck.length < MAX_DECK) {
        run.deck.push({ ...JSON.parse(JSON.stringify(run.deck[idx])), uid: nextUid(run, "c") })
        logCard(run, run.deck[idx], "dup")
      }
      break
    case "replace":
      if (p.payload) {
        logReplace(run, run.deck[idx], p.payload)
        run.deck[idx] = p.payload
        if (run.reward?.cards.some((c) => c.uid === p.payload!.uid)) {
          run.reward.cardTaken = true
          run.reward.cardTakenUid = p.payload!.uid
        }
      }
      break
  }
  run.screen = then
  if (then === "rest") advance(run)
}

export const isGreedy = (run: { aspects: string[] }) => run.aspects.includes("predation")

export function generateShop(run: RunState, rng: Rng): ShopItem[] {
  const items: ShopItem[] = []
  const g = (n: number) => greedPrice(isGreedy(run), n)
  const priceCard = (c: Card) => g(({ common: 36, rare: 64, epic: 96, legendary: 140, cosmic: 200 }[c.rarity]) + rng.int(-4, 6))
  for (const c of rewardCards(run, rng, 4)) items.push({ kind: "card", price: priceCard(c), card: c })
  const passiveRarity = rng.chance(0.3) ? "rare" : "common"
  const passive = newPassive(run, rng, passiveRarity)
  items.push({ kind: "passive", price: g((passiveRarity === "rare" ? 165 : 125) + rng.int(-10, 10)), passive: passive })
  for (let i = 0; i < 2; i++) items.push({ kind: "consumable", price: g(28 + rng.int(0, 10)), consumable: generateConsumable(rng, nextUid(run, "k")) })
  items.push({ kind: "remove", price: g(65 + run.act * 5) })
  return items
}

export function buyShopItem(run: RunState, index: number): boolean {
  const it = run.shop?.[index]
  if (!it || it.sold || run.gold < it.price) return false
  if (it.kind === "consumable" && run.consumables.length >= MAX_CONSUMABLES) return false
  if (it.kind === "remove" && run.deck.length <= MIN_DECK) return false
  run.gold -= it.price
  it.sold = true
  if (it.kind === "card" && it.card) {
    if (run.deck.length < MAX_DECK) logCard(run, it.card, "shop", it.price)
    addCardOrReplace(run, it.card, "shop", index)
  }
  if (it.kind === "passive" && it.passive) {
    gainPassive(run, it.passive)
    logPassive(run, it.passive, it.price)
  }
  if (it.kind === "consumable" && it.consumable) {
    run.consumables.push(it.consumable)
    const k = it.consumable
    journal(run, "heart", "good", (l) => (l === "fr" ? `Achète ${k.name.fr} pour ${it.price} éclats.` : `Buys ${k.name.en} for ${it.price} shards.`))
  }
  if (it.kind === "remove") run.pick = { purpose: "remove", then: "shop" }
  return true
}

export function finishEngraving(run: RunState, card: Card, choiceId: string): void {
  const e = run.event
  if (!e) return
  if (choiceId === "carve") run.gold -= greedPrice(isGreedy(run), 30)
  card.uid = nextUid(run, "c")
  run.deck.push(card)
  const res: Loc = { fr: "Le graveur souffle sur la carte encore chaude. Elle est à toi.", en: "The engraver blows on the still-warm card. It is yours." }
  journal(run, "deck", "good", (l) => `${l === "fr" ? "Carte gravée" : "Card engraved"} : ${cardText(card, l)}`)
  e.result = res
  e.choices = []
}

export type SellKind = "card" | "consumable" | "key" | "res"

const CARD_SELL: Record<Card["rarity"], number> = { common: 14, rare: 26, epic: 40, legendary: 58, cosmic: 80 }

export function sellPrice(run: RunState, kind: SellKind, id: string): number {
  if (kind === "card") {
    const c = run.deck.find((x) => x.uid === id)
    return c ? CARD_SELL[c.rarity] + (c.upgraded ? 8 : 0) : 0
  }
  if (kind === "consumable") return run.consumables.some((k) => k.uid === id) ? 12 : 0
  const inv = inventory(run)
  if (kind === "key") {
    if (!inv.keys.includes(id as KeyId)) return 0
    const rec = KEYS[id as KeyId].recipe
    return rec ? Object.values(rec).reduce((a, n) => a + (n ?? 0), 0) * 2 : 40
  }
  return (inv.res[id as ResourceId] ?? 0) * 3
}

export const MAX_SALES = 3

export const salesLeft = (run: RunState) => Math.max(0, MAX_SALES - (run.event?.sold ?? 0))

export function canSell(run: RunState, kind: SellKind, id: string): boolean {
  if (!salesLeft(run)) return false
  if (kind === "card" && run.deck.length <= MIN_DECK) return false
  return sellPrice(run, kind, id) > 0
}

export function sellItem(run: RunState, kind: SellKind, id: string): number {
  if (!run.event?.sell || !canSell(run, kind, id)) return 0
  const price = sellPrice(run, kind, id)
  let name: Loc
  if (kind === "card") {
    const i = run.deck.findIndex((x) => x.uid === id)
    const [c] = run.deck.splice(i, 1)
    name = { fr: `la carte ${cardLabel(c, "fr")}`, en: `the card ${cardLabel(c, "en")}` }
  } else if (kind === "consumable") {
    const i = run.consumables.findIndex((k) => k.uid === id)
    const [k] = run.consumables.splice(i, 1)
    name = k.name
  } else if (kind === "key") {
    takeKey(run, id as KeyId)
    name = KEYS[id as KeyId].name
  } else {
    const inv = inventory(run)
    const n = inv.res[id as ResourceId] ?? 0
    delete inv.res[id as ResourceId]
    name = { fr: `${n} ${RESOURCES[id as ResourceId].name.fr}`, en: `${n} ${RESOURCES[id as ResourceId].name.en}` }
  }
  run.gold += price
  run.event.sold = (run.event.sold ?? 0) + 1
  journal(run, "gold", "good", (l) => (l === "fr" ? `Revend ${name.fr} pour ${price} éclats.` : `Sells ${name.en} for ${price} shards.`))
  return price
}

export function luckOdds(run: { aspects: string[] }, p: number, favorable: boolean): number {
  if (!run.aspects.includes("quantum")) return p
  return favorable ? Math.min(0.95, p + 0.2) : Math.max(0, p - 0.2)
}

export function resolveEvent(run: RunState, choiceId: string): Loc | null {
  const e = run.event
  if (!e) return null
  const rng = new Rng(seedFrom(e.seed, choiceId))
  const res = (fr: string, en: string): Loc => ({ fr, en })
  const good = (p: number) => {
    const q = luckOdds(run, p, true)
    const ok = rng.chance(q)
    e.roll = { p: q, ok }
    return ok
  }
  const bad = (p: number) => {
    const q = luckOdds(run, p, false)
    const hit = rng.chance(q)
    e.roll = { p: 1 - q, ok: !hit }
    return hit
  }
  let out: Loc | null = null
  const mutsBefore = new Set(run.mutations.map((m) => m.uid))
  const before = { hp: run.hp, maxHp: run.maxHp, gold: run.gold, corruption: run.corruption }
  switch (`${e.tpl}:${choiceId}`) {
    case "throne:sit": {
      for (let k = 0; k < 3; k++) {
        const cands = run.deck.filter((c) => !c.upgraded)
        if (!cands.length) break
        const c = rng.pick(cands)
        const i = run.deck.indexOf(c)
        run.deck[i] = upgradeCard(c)
        logUpgrade(run, c, run.deck[i])
      }
      addCorruption(run, 6)
      out = res("Le trône t'accepte. Trois de tes cartes s'élèvent. (+6 corruption)", "The throne accepts you. Three of your cards ascend. (+6 corruption)")
      break
    }
    case "throne:kneel":
      run.maxHp += 6
      run.hp = run.maxHp
      out = res("Le Souverain absent te bénit. Réparation complète, +6 PV max.", "The absent Sovereign blesses you. Full repair, +6 max HP.")
      break
    case "nursery:harvest":
      run.hp -= 10
      run.reward = { cards: [], passives: [newPassive(run, rng, "epic")], gold: 0 }
      out = res("Une étoile naissante se loge dans ta coque. (-10 PV)", "A newborn star lodges in your hull. (-10 HP)")
      break
    case "nursery:bless":
      run.reward = { cards: rewardCards(run, rng, 3, true, "epic"), passives: [], gold: 0 }
      out = res("Les étoiles chantent des cartes que personne n'a encore jouées.", "The stars sing cards no one has played yet.")
      break
    case "altar:card": {
      run.hp -= 7
      const c = rewardCards(run, rng, 3, true, "rare")
      run.reward = { cards: c, passives: [], gold: 0 }
      out = res("Le monolithe boit ton sang.", "The monolith drinks your blood.")
      break
    }
    case "altar:passive":
      run.hp -= 14
      run.reward = { cards: [], passives: [newPassive(run, rng, "rare")], gold: 0 }
      out = res("Tu te sens plus léger. Bien trop léger.", "You feel lighter. Far too light.")
      break
    case "pool:drink":
      run.hp = Math.min(run.maxHp, run.hp + 10)
      addCorruption(run, 4)
      out = res("Les nanites picotent ta langue comme des étoiles.", "The nanites tingle on your tongue like stars.")
      break
    case "pool:bathe": {
      const mu = generateMutation(rng, nextUid(run, "m"))
      applyMutation(run, mu)
      e.resultMutation = mu.uid
      out = res("Tu ressors différent.", "You emerge different.")
      break
    }
    case "pool:purify": {
      run.gold -= greedPrice(isGreedy(run), 20)
      addCorruption(run, -3)
      const p = purgeBane(run, rng)
      out = p
        ? res(`Les nanites dissolvent ${p.name.fr}. (-3 corruption)`, `The nanites dissolve ${p.name.en}. (-3 corruption)`)
        : res("Les nanites te lavent sans rien trouver à arracher. (-3 corruption)", "The nanites wash over you, finding nothing to tear away. (-3 corruption)")
      break
    }
    case "hermit:remove":
      run.pick = { purpose: "remove", then: "event" }
      out = res("Les bras mécaniques attendent.", "The mechanical arms wait.")
      break
    case "hermit:upgrade": {
      const candidates = run.deck.filter((c) => !c.upgraded)
      if (candidates.length) {
        const c = rng.pick(candidates)
        const i = run.deck.indexOf(c)
        const up = upgradeCard(c)
        run.deck[i] = up
        e.resultCards = [c, up]
        out = res("Une carte est recalibrée :", "A card is recalibrated:")
      } else out = res("Il n'y a rien à recalibrer.", "There is nothing to recalibrate.")
      break
    }
    case "merchant:buy": {
      run.gold -= greedPrice(isGreedy(run), 40)
      const k = generateConsumable(rng, nextUid(run, "k"))
      const c = rewardCards(run, rng, 1)
      run.reward = { cards: c, passives: [], gold: 0, consumable: k }
      out = res("Le contrebandier sourit avec trop de dents.", "The smuggler smiles with too many teeth.")
      break
    }
    case "fence:open":
      e.sell = true
      out = res("Fais ton choix. Je paie comptant.", "Take your pick. I pay in cash.")
      break
    case "merchant:sell":
      run.gold += 45
      addCorruption(run, 3)
      out = res("Il extrait ton enfance avec une sonde neurale. Tu ne t'en souviens plus.", "He extracts your childhood with a neural probe. You no longer remember it.")
      break
    case "mirror:dup":
      run.pick = { purpose: "duplicate", then: "event" }
      out = res("Ton reflet te tend la carte.", "Your reflection hands you the card.")
      break
    case "mirror:break":
      run.gold += 30
      addCorruption(run, 3)
      out = res("Sept éclats de lentille. Sept malheurs.", "Seven lens shards. Seven sorrows.")
      break
    case "statue:graft": {
      const mu = generateMutation(rng, nextUid(run, "m"))
      applyMutation(run, mu)
      out = res("La chair synthétique prend racine.", "The synthetic flesh takes root.")
      break
    }
    case "statue:pray":
      run.hp = Math.min(run.maxHp, run.hp + 6)
      out = res("Le clone ne bouge pas. Tu te sens mieux.", "The clone does not move. You feel better.")
      break
    case "dice:small":
      run.gold -= greedPrice(isGreedy(run), 25)
      if (good(0.55)) {
        run.gold += 60
        out = res("Six et six. Les dents claquent de dépit. (+60 éclats)", "Double six. The teeth chatter in spite. (+60 shards)")
      } else out = res("Les dés te regardent. Tu as perdu. (-25 éclats)", "The dice stare at you. You lost. (-25 shards)")
      break
    case "dice:blood":
      run.hp -= 8
      if (good(0.4)) {
        run.reward = { cards: [], passives: [newPassive(run, rng)], gold: 0 }
        out = res("Gagné. Il te paie avec quelque chose de vivant.", "You win. He pays with something alive.")
      } else out = res("Perdu. Il lèche le dé. (-8 PV)", "Lost. He licks the die. (-8 HP)")
      break
    case "chest:force":
      if (good(0.6)) {
        run.reward = { cards: [], passives: [newPassive(run, rng, "rare")], gold: 0 }
        out = res("Le couvercle cède.", "The lid gives way.")
      } else {
        run.hp -= 10
        out = res("Le conteneur mord. (-10 PV)", "The container bites. (-10 HP)")
      }
      break
    case "chest:listen":
      if (good(0.7)) {
        run.reward = { cards: [], passives: [], gold: 0, consumable: generateConsumable(rng, nextUid(run, "k")) }
        out = res("Une voix te dit où chercher.", "A voice tells you where to look.")
      } else {
        addCorruption(run, 3)
        out = res("La voix connaît ton nom. (+3 corruption)", "The voice knows your name. (+3 corruption)")
      }
      break
    case "forge:stoke":
    case "forge:cool": {
      const n = choiceId === "stoke" ? 2 : 1
      for (let k = 0; k < n; k++) {
        const cands = run.deck.filter((c) => !c.upgraded)
        if (!cands.length) break
        const c = rng.pick(cands)
        const i = run.deck.indexOf(c)
        run.deck[i] = upgradeCard(c)
        logUpgrade(run, c, run.deck[i])
        if (k === 0) e.resultCards = [c, run.deck[i]]
      }
      if (choiceId === "stoke" && bad(0.3) && run.deck.length > MIN_DECK) {
        const victims = run.deck.filter((c) => !c.upgraded)
        const v = victims.length ? rng.pick(victims) : rng.pick(run.deck)
        logRemove(run, v)
        run.deck.splice(run.deck.indexOf(v), 1)
        out = { fr: `L'enclume éclate. Une carte ${cardArchetype(v, "fr")} se brise.`, en: `The anvil bursts. A ${cardArchetype(v, "en")} card shatters.` }
      } else out = res(n === 2 ? "Deux cartes sortent du plasma, renforcées :" : "Une carte sort du plasma, renforcée :", n === 2 ? "Two cards come out of the plasma, reinforced:" : "A card comes out of the plasma, reinforced:")
      break
    }
    case "oracle:ask":
      run.gold -= greedPrice(isGreedy(run), 20)
      if (good(0.5)) {
        run.maxHp += 8
        run.hp += 8
        out = res("Elle sourit. Ton corps s'élargit. (+8 PV max)", "She smiles. Your body widens. (+8 max HP)")
      } else {
        addCorruption(run, 4)
        out = res("Elle répond à une autre question. (+4 corruption)", "She answers another question. (+4 corruption)")
      }
      break
    case "oracle:stare":
      if (good(0.5)) {
        run.hp = run.maxHp
        out = res("Ses lasers te recousent. (réparation complète)", "Her lasers stitch you up. (full repair)")
      } else {
        run.hp -= 6
        out = res("Tu clignes des yeux le premier. (-6 PV)", "You blink first. (-6 HP)")
      }
      break
    case "nest:crack":
      if (good(0.65)) {
        run.reward = { cards: [], passives: [], gold: 20, consumable: generateConsumable(rng, nextUid(run, "k")) }
        out = res("L'œuf contenait des trésors.", "The egg held treasures.")
      } else {
        run.hp -= 9
        out = res("La reine était là. (-9 PV)", "The queen was there. (-9 HP)")
      }
      break
    case "nest:eat":
      if (good(0.5)) {
        run.hp = Math.min(run.maxHp, run.hp + 15)
        out = res("Étrangement nourrissant. (+15 PV)", "Strangely nourishing. (+15 HP)")
      } else {
        applyMutation(run, generateMutation(rng, nextUid(run, "m")))
        out = res("Quelque chose éclot en toi.", "Something hatches inside you.")
      }
      break
    case "pilgrim:help":
      run.hp -= 6
      if (good(0.7)) {
        run.reward = { cards: rewardCards(run, rng, 3, true, "rare"), passives: [], gold: 0 }
        out = res("Il te salue et ouvre son paquetage.", "He salutes you and opens his pack.")
      } else out = res("Il succombe quand même. (-6 PV)", "He dies anyway. (-6 HP)")
      break
    case "pilgrim:rob":
      run.gold += 40
      addCorruption(run, 3)
      if (bad(0.4)) {
        run.hp -= 7
        out = res("Il avait encore un pistolet. (+40 éclats, -7 PV)", "He still had a sidearm. (+40 shards, -7 HP)")
      } else out = res("Il ne résiste pas. (+40 éclats)", "He does not resist. (+40 shards)")
      break
    case "rift:enter":
      if (good(0.5)) {
        run.reward = { cards: [], passives: [newPassive(run, rng, "epic")], gold: 0 }
        out = res("Tu reviens avec quelque chose.", "You come back with something.")
      } else {
        run.hp -= 12
        out = res("Le trou de ver se referme sur toi.", "The wormhole closes on you.")
      }
      break
    case "rift:reach": {
      addCorruption(run, 6)
      run.reward = { cards: rewardCards(run, rng, 2, true, "epic"), passives: [], gold: 0 }
      out = res("Ton bras revient. Pas tout à fait le même.", "Your arm comes back. Not quite the same.")
      break
    }
    case "engraver:carve":
    case "engraver:master": {
      const st: EngraveState = {}
      const o = { heroAspects: run.aspects, unlocked: unlockedAspects(run.unlocked), fxOk: (d: FxDef) => fxUnlocked(run.unlocked, d.id, d.aspect) }
      for (const step of ENGRAVE_STEPS) {
        const opts = engraveOptions(rng.fork(step), step, st, o)
        const v = opts[0]
        if (v === undefined) continue
        if (step === "cost") st.cost = Number(v)
        else (st as Record<string, unknown>)[step] = v
      }
      const card = engraveCard(st, { uid: "tmp", rarity: choiceId === "master" ? "epic" : "rare", seed: e.seed })
      if (card) {
        finishEngraving(run, card, choiceId)
        return e.result ?? null
      }
      out = res("Le laser dérape. Rien n'est gravé.", "The laser slips. Nothing is engraved.")
      break
    }
    case "altar:seal":
      takeKey(run, "seal")
      run.reward = { cards: [], passives: [newPassive(run, rng, "epic")], gold: 0 }
      out = res("L'entité reconnaît l'insigne et s'incline.", "The entity recognizes the insignia and bows.")
      break
    case "pool:fill":
      takeKey(run, "vial")
      run.hp = Math.min(run.maxHp, run.hp + 10)
      run.reward = { cards: [], passives: [], gold: 0, consumable: generateConsumable(rng.fork("a"), nextUid(run, "k")) }
      if (run.consumables.length < MAX_CONSUMABLES) run.consumables.push(generateConsumable(rng.fork("b"), nextUid(run, "k")))
      out = res("La capsule se remplit d'étoiles. (+10 PV)", "The capsule fills with stars. (+10 HP)")
      break
    case "hermit:heart": {
      takeKey(run, "heart")
      run.maxHp += 6
      run.hp += 6
      for (let k = 0; k < 3; k++) {
        const cands = run.deck.filter((c) => !c.upgraded)
        if (!cands.length) break
        const c = rng.pick(cands)
        const i = run.deck.indexOf(c)
        run.deck[i] = upgradeCard(c)
        logUpgrade(run, c, run.deck[i])
        if (k === 0) e.resultCards = [c, run.deck[i]]
      }
      out = res("Ses bras prennent le cœur et reprogramment tes cartes. (+6 PV max)", "Its arms take the heart and reprogram your cards. (+6 max HP)")
      break
    }
    case "merchant:trade":
      takeKey(run, "heart")
      run.gold += 90
      run.reward = { cards: [], passives: [], gold: 0, consumable: generateConsumable(rng, nextUid(run, "k")) }
      out = res("Ses yeux brillent. Marché conclu. (+90 éclats)", "Its eyes gleam. Deal. (+90 shards)")
      break
    case "mirror:light":
    case "pilgrim:kin":
      run.reward = { cards: rewardCards(run, rng, 3, true, "epic"), passives: [], gold: 0 }
      out = choiceId === "light" ? res("La lumière révèle ce que le reflet cachait.", "The light reveals what the reflection hid.") : res("Il te prend pour l'un des siens et ouvre son paquetage.", "He takes you for one of his own and opens his pack.")
      break
    case "statue:mask":
      run.hp = Math.min(run.maxHp, run.hp + 6)
      run.reward = { cards: [], passives: [newPassive(run, rng, "rare")], gold: 0 }
      out = res("Le clone te reconnaît et te tend une offrande. (+6 PV)", "The clone recognizes you and holds out an offering. (+6 HP)")
      break
    case "dice:loaded":
      run.gold += 80
      run.reward = { cards: [], passives: [newPassive(run, rng)], gold: 0 }
      out = res("Six. Évidemment. (+80 éclats)", "Six. Obviously. (+80 shards)")
      break
    case "chest:unlock":
      takeKey(run, "key")
      run.reward = { cards: [], passives: [newPassive(run, rng, "rare")], gold: 0, consumable: generateConsumable(rng, nextUid(run, "k")) }
      out = res("La carte bipe. Le conteneur se déverrouille.", "The card beeps. The container unlocks.")
      break
    case "forge:seal": {
      takeKey(run, "seal")
      for (let k = 0; k < 4; k++) {
        const cands = run.deck.filter((c) => !c.upgraded)
        if (!cands.length) break
        const c = rng.pick(cands)
        const i = run.deck.indexOf(c)
        run.deck[i] = upgradeCard(c)
        logUpgrade(run, c, run.deck[i])
        if (k === 0) e.resultCards = [c, run.deck[i]]
      }
      out = res("L'insigne fond dans la forge. Quatre cartes en ressortent plus fortes.", "The insignia melts into the forge. Four cards come out stronger.")
      break
    }
    case "oracle:lantern":
      run.maxHp += 8
      run.hp = run.maxHp
      out = res("Sous la lumière, elle n'a plus rien à cacher. (+8 PV max, réparation complète)", "Under the light, she has nothing left to hide. (+8 max HP, full repair)")
      break
    case "nest:yolk":
      takeKey(run, "vial")
      run.reward = { cards: [], passives: [], gold: 0, consumable: generateConsumable(rng.fork("a"), nextUid(run, "k")) }
      if (run.consumables.length < MAX_CONSUMABLES) run.consumables.push(generateConsumable(rng.fork("b"), nextUid(run, "k")))
      out = res("Le vitellus luit dans la capsule.", "The yolk glows in the capsule.")
      break
    case "rift:compass":
      run.reward = { cards: [], passives: [newPassive(run, rng, "epic")], gold: 0 }
      out = res("Les coordonnées ne tremblent pas. Tu ressors indemne, les mains pleines.", "The coordinates never waver. You come out unharmed, hands full.")
      break
    case "wreck:strip":
      addRes(run, "scrap", 4)
      addRes(run, "ash", 2)
      if (bad(0.3)) {
        run.hp -= 6
        out = res("Il se débat dans son sommeil. (+4 Ferraille, +2 Scorie, -6 PV)", "It thrashes in its sleep. (+4 Scrap, +2 Slag, -6 HP)")
      } else out = res("Il se laisse faire. (+4 Ferraille, +2 Scorie)", "It lets you. (+4 Scrap, +2 Slag)")
      break
    case "wreck:wake":
      run.gold -= greedPrice(isGreedy(run), 25)
      run.pick = { purpose: "upgrade", then: "event" }
      out = res("Ses yeux s'allument. Il tend une main vers tes cartes.", "Its eyes light up. It reaches for your cards.")
      break
    case "wreck:core":
      addRes(run, "scrap", 6)
      run.reward = { cards: [], passives: [newPassive(run, rng, "rare")], gold: 0 }
      out = res("Le laser trouve la jointure. Le noyau bat encore. (+6 Ferraille)", "The laser finds the seam. The core still beats. (+6 Scrap)")
      break
    case "ossuary:dig":
      addRes(run, "bone", 5)
      addCorruption(run, 2)
      out = res("Les crânes se taisent pendant que tu creuses. (+5 Chitine, +2 corruption)", "The skulls fall silent while you dig. (+5 Chitin, +2 corruption)")
      break
    case "ossuary:sing":
      run.hp = Math.min(run.maxHp, run.hp + 5)
      run.pick = { purpose: "remove", then: "event" }
      out = res("Ta voix se mêle aux leurs. Une carte s'efface de ta mémoire. (+5 PV)", "Your voice joins theirs. A card fades from your memory. (+5 HP)")
      break
    case "ossuary:choir":
      run.maxHp += 6
      run.hp += 6
      addRes(run, "bone", 4)
      out = res("Ils te prennent pour l'un des leurs et t'offrent leur chitine. (+6 PV max, +4 Chitine)", "They take you for one of their own and offer their chitin. (+6 max HP, +4 Chitin)")
      break
    case "comet:catch":
      addRes(run, "dust", 4)
      run.hp = Math.min(run.maxHp, run.hp + 8)
      out = res("La poussière est tiède comme une main. (+4 Poussière stellaire, +8 PV)", "The dust is warm as a hand. (+4 Stardust, +8 HP)")
      break
    case "comet:ride":
      if (good(0.5)) {
        run.reward = { cards: rewardCards(run, rng, 3, true, "epic"), passives: [], gold: 0 }
        out = res("Tu vois l'autre bout de l'univers, puis tu retombes.", "You see the far end of the universe, then you fall back.")
      } else {
        run.hp -= 10
        out = res("Elle te jette au sol. (-10 PV)", "It throws you to the ground. (-10 HP)")
      }
      break
    case "library:read":
      addCorruption(run, 2)
      run.pick = { purpose: "upgrade", then: "event" }
      out = res("Les données te lisent autant que tu les lis. (+2 corruption)", "The data reads you as much as you read it. (+2 corruption)")
      break
    case "library:burn":
      run.hp = Math.min(run.maxHp, run.hp + 12)
      addRes(run, "ash", 3)
      out = res("Les cristaux hurlent un peu, puis te réchauffent. (+12 PV, +3 Scorie)", "The crystals scream a little, then warm you. (+12 HP, +3 Slag)")
      break
    case "library:lamp":
      run.reward = { cards: rewardCards(run, rng, 3, true, "rare"), passives: [], gold: 0 }
      run.pick = { purpose: "upgrade", then: "event" }
      out = res("Sous la lumière, les données cessent de mentir.", "Under the light, the data stops lying.")
      break
    case "well:coin":
      run.gold -= greedPrice(isGreedy(run), 15)
      if (good(0.5)) {
        const k = rng.pick(CRAFTABLE)
        addKey(run, k)
        out = { fr: `Le puits te renvoie un objet : ${KEYS[k].name.fr}.`, en: `The well throws back an item: ${KEYS[k].name.en}.` }
      } else out = res("Le puits garde tes éclats. (-15 éclats)", "The well keeps your shards. (-15 shards)")
      break
    case "well:descend":
      if (good(0.6)) {
        const [a, b] = rng.shuffle(["scrap", "bone", "ichor", "ash", "dust"] as ResourceId[])
        addRes(run, a, 3)
        addRes(run, b, 2)
        out = { fr: `Tu remontes les poches pleines. (+3 ${RESOURCES[a].name.fr}, +2 ${RESOURCES[b].name.fr})`, en: `You climb back with full pockets. (+3 ${RESOURCES[a].name.en}, +2 ${RESOURCES[b].name.en})` }
      } else {
        run.hp -= 9
        out = res("Le câble n'était pas assez long. (-9 PV)", "The cable was not long enough. (-9 HP)")
      }
      break
    case "butcher:sell":
      run.hp -= 8
      run.gold += 55
      out = res("Une coupe nette. Il paie bien. (+55 éclats, -8 PV)", "A clean cut. He pays well. (+55 shards, -8 HP)")
      break
    case "butcher:buy":
      run.gold -= greedPrice(isGreedy(run), 30)
      addRes(run, "ichor", 3)
      addRes(run, "bone", 3)
      run.hp = Math.min(run.maxHp, run.hp + 10)
      out = res("Tu manges un peu, tu gardes le reste. (+3 Ichor, +3 Chitine, +10 PV)", "You eat a little and keep the rest. (+3 Ichor, +3 Chitin, +10 HP)")
      break
    case "butcher:heart":
      takeKey(run, "heart")
      run.gold += 120
      out = res("Il pèse le cœur, l'écoute battre, et paie sans discuter. (+120 éclats)", "He weighs the heart, listens to it beat, and pays without haggling. (+120 shards)")
      break
    case "butcher:excise": {
      run.hp -= 8
      const p = purgeBane(run, rng)
      out = p
        ? res(`Un coup de laser net : ${p.name.fr} tombe dans le seau. (-8 PV)`, `One clean laser slice: ${p.name.en} drops into the bucket. (-8 HP)`)
        : res("Il tâte ta chair et hausse les épaules. (-8 PV)", "He probes your flesh and shrugs. (-8 HP)")
      break
    }
    case "clock:wind":
      run.hp = run.maxHp
      addCorruption(run, 5)
      out = res("Tes blessures n'ont jamais eu lieu. Presque. (réparation complète, +5 corruption)", "Your wounds never happened. Almost. (full repair, +5 corruption)")
      break
    case "clock:gear":
      if (good(0.45)) {
        run.reward = { cards: [], passives: [newPassive(run, rng, "rare")], gold: 0 }
        out = res("Le rouage à tachyons vient. Le balancier ne bouge pas.", "The tachyon gear comes loose. The pendulum does not move.")
      } else {
        run.hp -= 8
        out = res("Le balancier se souvient de sa course. (-8 PV)", "The pendulum remembers its swing. (-8 HP)")
      }
      break
    case "clock:die":
      run.reward = { cards: [], passives: [newPassive(run, rng, "rare")], gold: 0 }
      out = res("Le dé annonce l'heure exacte. L'horloge, beau joueur, te paie.", "The die calls the exact hour. The clock, a good sport, pays you.")
      break
    case "garden:pick":
      run.reward = { cards: [], passives: [], gold: 0, consumable: generateConsumable(rng, nextUid(run, "k")) }
      if (bad(0.35)) {
        run.hp -= 5
        out = res("La tige est un éclat de cristal. (-5 PV)", "The stem is a shard of crystal. (-5 HP)")
      } else out = res("La fleur se détache en chantant.", "The flower comes loose, singing.")
      break
    case "garden:rest":
      run.hp = Math.min(run.maxHp, run.hp + 15)
      if (bad(0.3)) {
        applyMutation(run, generateMutation(rng, nextUid(run, "m")))
        out = res("Une fleur a poussé en toi pendant ton sommeil. (+15 PV)", "A flower grew inside you while you slept. (+15 HP)")
      } else out = res("Tu dors sans rêve. (+15 PV)", "You sleep without dreams. (+15 HP)")
      break
    case "surgeon:operate": {
      run.gold -= greedPrice(isGreedy(run), 25)
      const p = purgeBane(run, rng)
      out = p
        ? res(`Les scalpels travaillent en silence : ${p.name.fr} n'est plus.`, `The scalpels work in silence: ${p.name.en} is gone.`)
        : res("Les scalpels hésitent puis se reposent. Rien à retirer.", "The scalpels hover, then settle. Nothing to remove.")
      break
    }
    case "surgeon:purge": {
      run.hp -= 12
      addCorruption(run, -5)
      const n = purgeAllBanes(run, rng)
      out = n
        ? res(`L'acier rougit. ${n} malus retiré${n > 1 ? "s" : ""}. (-12 PV, -5 corruption)`, `The steel turns red. ${n} bane${n > 1 ? "s" : ""} removed. (-12 HP, -5 corruption)`)
        : res("L'acier reste propre. (-12 PV, -5 corruption)", "The steel stays clean. (-12 HP, -5 corruption)")
      break
    }
    case "surgeon:rest": {
      const clean = countBanes(run) === 0
      if (clean) {
        run.maxHp += 4
        run.hp = Math.min(run.maxHp, run.hp + 16)
        out = res("Les pinces referment tes plaies et renforcent tes os au titane. (+12 PV, +4 PV max)", "The pincers stitch your wounds and lace your bones with titanium. (+12 HP, +4 max HP)")
      } else {
        run.hp = Math.min(run.maxHp, run.hp + 12)
        out = res("Un calme glacial t'enveloppe. (+12 PV)", "An icy calm wraps around you. (+12 HP)")
      }
      break
    }
    case "surgeon:distill": {
      takeKey(run, "vial")
      const n = purgeAllBanes(run, rng)
      const mu = generateMutation(rng, nextUid(run, "m"), false, true)
      applyMutation(run, mu)
      e.resultMutation = mu.uid
      out = n
        ? res(`${n} malus distillé${n > 1 ? "s" : ""} en un élixir pur : ${mu.name.fr}.`, `${n} bane${n > 1 ? "s" : ""} distilled into a pure elixir: ${mu.name.en}.`)
        : res(`La capsule se remplit d'un don pur : ${mu.name.fr}.`, `The capsule fills with a pure gift: ${mu.name.en}.`)
      break
    }
    case "spring:wash": {
      addCorruption(run, -4)
      const p = purgeBane(run, rng)
      out = p
        ? res(`Les nanites emportent ${p.name.fr} sans laisser de trace. (-4 corruption)`, `The nanites carry ${p.name.en} away without a trace. (-4 corruption)`)
        : res("Ton reflet s'éclaircit. (-4 corruption)", "Your reflection clears. (-4 corruption)")
      break
    }
    case "spring:drink":
      run.hp = Math.min(run.maxHp, run.hp + 14)
      addCorruption(run, -3)
      out = res("Une fraîcheur sans âge coule dans tes veines. (+14 PV, -3 corruption)", "An ageless coolness flows through your veins. (+14 HP, -3 corruption)")
      break
    case "spring:probe": {
      const n = purgeAllBanes(run, rng)
      run.hp = Math.min(run.maxHp, run.hp + 10)
      out = n
        ? res(`Le projecteur éclaire le fond : ${n} malus s'évapore${n > 1 ? "nt" : ""}. (+10 PV)`, `The floodlight lights the depths: ${n} bane${n > 1 ? "s" : ""} dissolve. (+10 HP)`)
        : res("La lumière apaise tes blessures. (+10 PV)", "The light soothes your wounds. (+10 HP)")
      break
    }
    case "arcade_invaders:play":
    case "arcade_maze:play":
    case "arcade_bomber:play":
    case "arcade_rocks:play":
      run.arcade = { kind: e.tpl.slice(7) as ArcadeKind, seed: e.seed }
      run.screen = "arcade"
      out = res("Alerte de combat. Tous à vos postes.", "Combat alert. All hands to stations.")
      break
    default:
      out = res("Tu passes ton chemin.", "You move on.")
  }
  {
    const label = e.choices.find((c) => c.id === choiceId)?.label
    const res = out
    journal(run, "veiled", "info", (l) => `${label ? label[l] : "…"} — ${res ? res[l] : ""}`)
  }
  if (!e.resultMutation) {
    const fresh = run.mutations.filter((m) => !mutsBefore.has(m.uid))
    if (fresh.length) e.resultMutation = fresh[fresh.length - 1].uid
  }
  e.delta = { hp: Math.max(0, run.hp) - before.hp, maxHp: run.maxHp - before.maxHp, gold: run.gold - before.gold, corruption: run.corruption - before.corruption }
  if (out && e.delta.hp > 0) {
    const fix = (s: string, unit: string) => {
      const re = new RegExp(`\\+(\\d+) ${unit}`, "g")
      const m = s.match(re)
      return m && m.length === 1 ? s.replace(re, `+${e.delta!.hp} ${unit}`) : s
    }
    out = { fr: fix(out.fr, "PV"), en: fix(out.en, "HP") }
  }
  e.result = out
  e.choices = []
  if (run.hp <= 0) {
    run.hp = 0
    run.screen = "gameover"
    journal(run, "skull", "bad", (l) => (l === "fr" ? `Succombe : ${e.title.fr}.` : `Succumbs: ${e.title.en}.`))
  }
  return out
}

const ARCADE_PLACE: Record<ArcadeKind, { fr: string; en: string }> = {
  invaders: { fr: "La Brèche", en: "The Rift" },
  maze: { fr: "Les Galeries", en: "The Galleries" },
  bomber: { fr: "L'Arène", en: "The Arena" },
  rocks: { fr: "La Dérive", en: "The Drift" },
}

export function arcadeTier(score: number, max: number): 0 | 1 | 2 | 3 | 4 {
  if (max > 0 && score >= max) return 4
  const r = max > 0 ? score / max : 0
  return r >= 0.75 ? 3 : r >= 0.5 ? 2 : r >= 0.25 ? 1 : 0
}

export function finishArcade(run: RunState, score: number, max: number, livesLost: number): { tier: 0 | 1 | 2 | 3 | 4; banes: Mutation[] } {
  const a = run.arcade
  const rng = new Rng(seedFrom(a?.seed ?? run.seed, "arcade", score))
  const tier = arcadeTier(score, max)
  const banes: Mutation[] = []
  for (let i = 0; i < livesLost; i++) {
    const mu = generateMutation(rng, nextUid(run, "m"), true)
    applyMutation(run, mu)
    banes.push(mu)
  }
  const gb = computeMods(run).goldBonus
  const reward: RewardState = { cards: [], passives: [], gold: 0, chest: true, chestTier: tier }
  if (tier === 0) reward.gold = rng.int(10, 20) + gb
  else if (tier === 1) {
    reward.gold = rng.int(15, 25) + gb
    reward.passives = [newPassive(run, rng, "common")]
  } else if (tier === 2) {
    reward.gold = rng.int(20, 30) + gb
    reward.passives = [newPassive(run, rng, "rare")]
    reward.consumable = generateConsumable(rng, nextUid(run, "k"))
  } else if (tier === 3) {
    reward.gold = rng.int(25, 35) + gb
    reward.passives = [newPassive(run, rng, "epic")]
    reward.cards = rewardCards(run, rng, 3, true)
  } else {
    reward.gold = rng.int(35, 50) + gb
    const r1 = newPassive(run, rng, "rare")
    run.passives.push(r1)
    const r2 = newPassive(run, rng, "epic")
    run.passives.pop()
    reward.passives = [r1, r2]
    reward.passivesAll = true
    reward.cards = rewardCards(run, rng.fork("cosmic"), 3, true, "legendary")
    reward.mutations = [generateMutation(rng, nextUid(run, "m"), false, true), generateMutation(rng, nextUid(run, "m"), false, true)]
  }
  ensureChestRarity(run, reward, rng)
  run.reward = reward
  run.screen = "treasure"
  delete run.arcade
  journal(run, "dice", tier >= 3 ? "good" : "info", (l) => {
    const place = ARCADE_PLACE[a?.kind ?? "invaders"][l]
    return l === "fr"
      ? `${place} : ${score}/${max} abattus${livesLost ? `, ${livesLost} blessure${livesLost > 1 ? "s" : ""}` : ""}.`
      : `${place}: ${score}/${max} slain${livesLost ? `, ${livesLost} wound${livesLost > 1 ? "s" : ""}` : ""}.`
  })
  return { tier, banes }
}

export function createQuickRun(meta: MetaState, cfg: QuickConfig): RunState {
  const seed = Math.floor(Math.random() * 2 ** 31)
  const rng = new Rng(seedFrom(seed, "quick"))
  const run = newRun(seed, meta)
  run.quick = { act: cfg.act, mode: cfg.mode }
  run.act = cfg.act
  run.corruption = [0, 5, 10][cfg.act - 1]
  chooseHero(run, rollHero(run))

  const act = cfg.act
  const isBoss = cfg.mode === "boss"
  const isElite = cfg.mode === "elite"

  // Scale hero vitality with chosen act
  const hpBonus = [0, 10, 20][act - 1] + (isBoss ? 4 : 0)
  run.maxHp += hpBonus
  run.hp = run.maxHp

  // Trim weak starter commons in later acts so deck quality scales authentically
  const trimCount = [0, 1, 2][act - 1]
  for (let i = 0; i < trimCount; i++) {
    const idx = run.deck.findIndex((c) => c.rarity === "common" && !c.upgraded)
    if (idx >= 0 && run.deck.length > MIN_DECK) run.deck.splice(idx, 1)
  }

  // Add act-scaled cards matching the hero's lineages & synergies
  const addCount = [2, 4, 6][act - 1]
  const aspects = unlockedAspects(run.unlocked)
  let guard = 0
  let added = 0
  while (added < addCount && run.deck.length < MAX_DECK && guard++ < 60) {
    const pick = pickAspectForReward(rng, run.aspects, run.archetypes, aspects)
    const forced: Card["rarity"] | undefined =
      act === 3 && added === 0 ? "epic" : act >= 2 && added <= 1 ? "rare" : undefined
    const rarity = forced ?? rollRarity(rng, act, act >= 2 || isElite || isBoss)
    const card = generateCard(rng, {
      aspect: pick.aspect,
      aspects: pick.aspects,
      rarity,
      uid: nextUid(run, "c"),
      deck: run.deck,
      tpls: cardTpls(run),
      fxOk: (d) => fxUnlocked(run.unlocked, d.id, d.aspect),
    })
    if (!cardSupported(card, run.deck)) continue
    run.deck.push(card)
    added++
  }

  // Upgrade random cards according to act & fight difficulty
  const upgradeCount = [1, 3, 5][act - 1] + (isBoss ? 1 : 0)
  const indices = rng.shuffle(run.deck.map((_, i) => i))
  let upgraded = 0
  for (const idx of indices) {
    if (upgraded >= upgradeCount) break
    if (!run.deck[idx].upgraded) {
      run.deck[idx] = upgradeCard(run.deck[idx])
      upgraded++
    }
  }

  // Add act-appropriate passives (filtered for deck synergy)
  const passiveRarities: Passive["rarity"][] =
    act === 1
      ? isBoss || rng.chance(0.5)
        ? ["common"]
        : []
      : act === 2
        ? ["common", "rare"]
        : isBoss
          ? ["common", "rare", "rare", "epic"]
          : ["common", "rare", "epic"]
  for (const rar of passiveRarities) {
    const r = newPassive(run, rng.fork(`qr${run.passives.length}`), rar)
    run.passives.push(r)
  }

  // Add act-appropriate consumables
  const targetCons = [1, 2, 3][act - 1] + (isBoss ? 1 : 0)
  while (run.consumables.length < Math.min(MAX_CONSUMABLES, targetCons)) {
    run.consumables.push(generateConsumable(rng.fork(`qc${run.consumables.length}`), nextUid(run, "k")))
  }

  // Add boon mutations in Act 2 & Act 3
  const boons = [0, 1, 2][act - 1]
  for (let i = 0; i < boons; i++) {
    applyMutation(run, generateMutation(rng.fork(`qm${i}`), nextUid(run, "m"), false, true))
  }
  run.hp = run.maxHp

  if (cfg.mode === "normal" || cfg.mode === "elite" || cfg.mode === "boss") {
    run.step = cfg.mode === "boss" ? actSteps(act) : cfg.mode === "elite" ? [3, 4, 5][act - 1] : [1, 3, 4][act - 1]
    run.combat = createCombat(run, cfg.mode, seedFrom(seed, "quick-combat"))
    run.screen = "combat"
  } else {
    run.arcade = { kind: cfg.mode, seed: seedFrom(seed, "quick-arcade") }
    run.screen = "arcade"
  }

  return run
}
