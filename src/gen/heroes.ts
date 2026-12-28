import { Rng } from "../engine/rng"
import { BALANCE } from "../game/balance"
import { cardSupported, passiveSupported } from "../game/synergy"
import type { Aspect, Card, HeroDef, Legacy, Rarity, Passive } from "../game/types"
import { fxUnlocked } from "../game/unlocks"
import { composeTemplates, generateCard, type FxDef, type FxSpec, type TplDesc } from "./cards"
import { generateConsumable, generatePassive } from "./items"
import { heroName } from "./lexicon"

type Role = "atk" | "def" | "free"
type Src = Aspect | "neutral"

const RARITY_RANK: Record<Rarity, number> = { common: 0, rare: 1, epic: 2, legendary: 3, cosmic: 4 }
const STARTER_RARITIES: Rarity[] = ["common", "rare", "rare", "rare", "epic"]
const STARTER_ROLES: Role[] = ["atk", "atk", "def", "def", "free"]
const ATK_KEYS = new Set(["dmg", "blockdmg", "photon", "dazzle"])
const CORE_KEYS: Partial<Record<Aspect, string[]>> = { photonics: ["photon", "dazzle"] }
const DEF_KEYS = new Set(["block", "spikes", "heal", "nanoheal", "persist", "cloak", "cover"])

const specKey = (x: FxSpec) => ("fixed" in x ? x.fixed.k : x.s)
const tplFits = (d: TplDesc, role: Role) => role === "free" || d.fx.some((x) => (role === "atk" ? ATK_KEYS : DEF_KEYS).has(specKey(x)))

export const isAttackCard = (c: Card) => c.target.kind !== "self" && c.effects.some((e) => ATK_KEYS.has(e.k) && (!("n" in e) || e.n > 0))
export const isDefenseCard = (c: Card) => c.effects.some((e) => DEF_KEYS.has(e.k) && (!("n" in e) || e.n > 0))

function cardFits(c: Card, role: Role): boolean {
  if (role === "atk") return isAttackCard(c)
  if (role === "def") return isDefenseCard(c)
  return true
}

export interface StarterOpts {
  unlocked?: string[]
  tpls?: TplDesc[]
  kept?: Card[][]
}

export function starterDeck(rng: Rng, aspects: Aspect[], uid: () => string, o: StarterOpts = {}): Card[] {
  const fxOk = (d: FxDef) => !o.unlocked || fxUnlocked(o.unlocked, d.id, d.aspect)
  const pools = new Map<Src, TplDesc[]>()
  const poolOf = (src: Src) => {
    if (!pools.has(src)) pools.set(src, [...(o.tpls ?? []), ...composeTemplates(rng.fork("tpl-" + src), [src], fxOk)].filter((d) => d.aspect === src && !d.aspects))
    return pools.get(src)!
  }
  const candidates = (src: Src, role: Role, rarity: Rarity) => poolOf(src).filter((d) => tplFits(d, role) && RARITY_RANK[d.minRarity ?? "common"] <= RARITY_RANK[rarity])
  const rarities = rng.fork("rarity").shuffle([...STARTER_RARITIES])
  const slots = STARTER_ROLES.map((role, i) => ({ role, rarity: rarities[i], card: null as Card | null, src: "neutral" as Src }))
  const covered = new Set<Src>()
  for (const options of o.kept ?? []) {
    let slot: (typeof slots)[number] | undefined
    const k = options.find((c) => {
      const fit = slots.filter((s) => !s.card && s.rarity === c.rarity && cardFits(c, s.role))
      slot = fit.find((s) => s.role !== "free") ?? fit[0]
      return !!slot
    })
    if (!k || !slot) continue
    slot.card = { ...k, uid: "" }
    for (const a of k.aspects ?? [k.aspect]) covered.add(a as Src)
  }
  const order = rng.fork("order").shuffle(slots.filter((s) => !s.card))
  const srcRng = rng.fork("src")
  for (const s of order) {
    const able = aspects.filter((a) => candidates(a, s.role, s.rarity).length)
    const fresh = able.filter((a) => !covered.has(a))
    s.src = fresh.length ? fresh[0] : able.length && srcRng.chance(0.7) ? srcRng.pick(able) : "neutral"
    covered.add(s.src)
  }
  const core = new Map<(typeof slots)[number], string[]>()
  for (const a of aspects) {
    const keys = CORE_KEYS[a]
    if (!keys || slots.some((s) => s.card?.effects.some((e) => keys.includes(e.k)))) continue
    const hasCore = (x: (typeof slots)[number]) => !x.card && !core.has(x) && candidates(a, "free", x.rarity).some((d) => d.fx.some((f) => keys.includes(specKey(f))))
    const s = (["atk", "free", "def"] as Role[]).map((role) => slots.find((x) => x.role === role && hasCore(x))).find((x) => x)
    if (!s) continue
    s.src = a
    core.set(s, keys)
  }
  const deck: Card[] = [generateCard(rng.fork("strike"), { tpl: "strike", rarity: "common", cost: 1, uid: "" }), generateCard(rng.fork("guard"), { tpl: "guard", rarity: "common", cost: 1, uid: "" }), ...slots.filter((s) => s.card).map((s) => s.card!)]
  const gen = [...slots.keys()].sort((a, b) => Number(core.has(slots[b])) - Number(core.has(slots[a])))
  gen.forEach((i) => {
    const s = slots[i]
    if (s.card) return
    const r = rng.fork("slot" + i)
    const keys = core.get(s)
    const tpls = candidates(s.src, keys ? "free" : s.role, s.rarity).filter((d) => !keys || d.fx.some((f) => keys.includes(specKey(f))))
    let card: Card | null = null
    for (let t = 0; t < 16 && !card && tpls.length; t++) {
      const c = generateCard(r.fork(t), { tpls, rarity: s.rarity, uid: "", deck })
      const ok = c.rarity === s.rarity && c.cost <= 2 && (!!keys || (cardFits(c, s.role) && cardSupported(c, [...deck, c]))) && (s.role === "free" || (!c.exhaust && !c.effects.some((e) => e.k === "summon"))) && (!keys || c.effects.some((e) => keys.includes(e.k)))
      if (ok) card = c
    }
    card ??= generateCard(r.fork("fallback"), { tpl: s.role === "def" ? "guard" : "strike", rarity: s.rarity, cost: 1, uid: "" })
    s.card = card
    deck.push(card)
  })
  const byRole = (role: Role) => slots.filter((s) => s.role === role).map((s) => ({ ...s.card!, uid: uid() }))
  const basic = (tpl: string) => generateCard(rng.fork(tpl), { tpl, rarity: "common", cost: 1, uid: uid() })
  return [basic("strike"), ...byRole("atk"), basic("guard"), ...byRole("def"), ...byRole("free"), basic("step")]
}

export function heroPassive(rng: Rng, aspects: Aspect[], families: string[], deck: Card[], uid: string, rare: boolean, unlocked?: string[]): Passive {
  let passive = generatePassive(rng.fork("passive"), { uid, aspects, families, rarity: rare ? "rare" : "common", unlocked })
  for (let i = 0; i < 12 && !passiveSupported(passive, deck); i++) passive = generatePassive(rng.fork("passive" + i), { uid, aspects, families, rarity: rare ? "rare" : "common", unlocked })
  return passive
}

export function generateHero(rng: Rng, aspects: Aspect[], families: string[], uid: () => string, count = 2, tpls?: TplDesc[], legacy?: Legacy, unlocked?: string[], forced: Aspect[] = []): HeroDef {
  const want = Math.max(0, Math.min(aspects.length, count))
  const fixed = [...new Set(forced)].filter((a) => aspects.includes(a)).slice(0, want)
  const sampled = [...fixed, ...rng.sample(aspects.filter((a) => !fixed.includes(a)), want - fixed.length)]
  const pair = legacy ? [...legacy.aspects] : sampled
  const passiveUid = uid()
  const passiveRare = rng.chance(0.25)
  let maxHp = rng.int(BALANCE.heroHp[0], BALANCE.heroHp[1])
  const deck = starterDeck(rng.fork("starter"), pair, uid, { unlocked, tpls })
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
