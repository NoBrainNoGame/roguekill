import { Rng } from "../engine/rng"
import { BALANCE } from "./balance"
import { cardHasAspect, type Aspect, type Card, type HeroDef, type Loc, type PantheonEntry } from "./types"
import type { TplDesc } from "../gen/cards"
import { heroBasics, heroPassive, padSignatures, signatureCard } from "../gen/heroes"
import { generateConsumable } from "../gen/items"
import { heroName } from "../gen/lexicon"

export type Gene = "look" | "lineages" | "hp" | "passive" | "deck" | "consumable"
export type GeneSrc = "a" | "b" | "fuse" | "rand"

export const GENES: Gene[] = ["look", "lineages", "hp", "passive", "deck", "consumable"]

export const GENE_SOURCES: Record<Gene, GeneSrc[]> = {
  look: ["a", "b", "fuse", "rand"],
  lineages: ["a", "b", "fuse", "rand"],
  hp: ["a", "b", "fuse", "rand"],
  passive: ["a", "b", "rand"],
  deck: ["a", "b", "fuse", "rand"],
  consumable: ["a", "b", "rand"],
}

export const DEFAULT_GENES: Record<Gene, GeneSrc> = { look: "fuse", lineages: "fuse", hp: "fuse", passive: "a", deck: "fuse", consumable: "a" }

export interface Parent {
  name: Loc
  sprite: number
  aspects: Aspect[]
  maxHp: number
  passive: HeroDef["passive"] | null
  deck: Card[]
  consumable: HeroDef["consumable"]
}

export function pantheonParent(e: PantheonEntry): Parent {
  return { name: e.name, sprite: e.sprite, aspects: [...e.aspects], maxHp: e.maxHp, passive: e.relics[0] ?? null, deck: e.deck, consumable: null }
}

export interface BreedOpts {
  count: number
  pool: Aspect[]
  families: string[]
  unlocked?: string[]
  tpls?: TplDesc[]
  uid: () => string
}

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x))

function fuseName(a: Loc, b: Loc): Loc {
  const part = (s: string): [string, string] => {
    const i = s.indexOf(", ")
    return i < 0 ? [s, s] : [s.slice(0, i), s.slice(i + 2)]
  }
  return { fr: `${part(a.fr)[0]}, ${part(b.fr)[1]}`, en: `${part(a.en)[0]}, ${part(b.en)[1]}` }
}

function interleave<T>(x: T[], y: T[]): T[] {
  const out: T[] = []
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if (i < x.length) out.push(x[i])
    if (i < y.length) out.push(y[i])
  }
  return out
}

export function breedLineages(rng: Rng, a: Aspect[], b: Aspect[], src: GeneSrc, count: number, pool: Aspect[]): Aspect[] {
  const n = Math.max(0, Math.min(count, pool.length))
  const base = src === "a" ? a : src === "b" ? b : src === "fuse" ? [...a.filter((x) => b.includes(x)), ...interleave(a.filter((x) => !b.includes(x)), b.filter((x) => !a.includes(x)))] : []
  const out = [...new Set(base)].filter((x) => pool.includes(x)).slice(0, n)
  return [...out, ...rng.sample(pool.filter((x) => !out.includes(x)), n - out.length)]
}

function lineageCard(p: Parent, a: Aspect): Card | null {
  const own = p.deck.filter((c) => cardHasAspect(c, a))
  return own.find((c) => c.rarity === "common") ?? own[0] ?? null
}

export function breedHero(rng: Rng, a: Parent, b: Parent, genes: Record<Gene, GeneSrc>, o: BreedOpts): HeroDef {
  const aspects = breedLineages(rng.fork("lineages"), a.aspects, b.aspects, genes.lineages, o.count, o.pool)
  const pick = <T>(src: GeneSrc, x: T, y: T): T => (src === "b" ? y : x)
  const deck = heroBasics(rng.fork("basics"), o.uid)
  aspects.forEach((asp, i) => {
    const order = genes.deck === "a" ? [a] : genes.deck === "b" ? [b] : genes.deck === "fuse" ? (i % 2 ? [b, a] : [a, b]) : []
    const kept = order.map((p) => lineageCard(p, asp)).find((c) => c)
    deck.push(kept ? { ...clone(kept), uid: o.uid() } : signatureCard(rng.fork("sig" + i), asp, deck, o.uid, o.tpls))
  })
  padSignatures(rng.fork("pad"), deck, aspects.length, o.uid)
  const passiveUid = o.uid()
  const fromParent = genes.passive === "rand" ? null : pick(genes.passive, a.passive, b.passive)
  const passive = fromParent ? { ...clone(fromParent), uid: passiveUid } : heroPassive(rng.fork("passive"), aspects, o.families, deck, passiveUid, rng.chance(0.25), o.unlocked)
  const maxHp = genes.hp === "rand" ? rng.fork("hp").int(BALANCE.heroHp[0], BALANCE.heroHp[1]) : genes.hp === "fuse" ? Math.round((a.maxHp + b.maxHp) / 2) : pick(genes.hp, a.maxHp, b.maxHp)
  const look = rng.fork("look")
  const name = genes.look === "rand" ? heroName(look, aspects) : genes.look === "fuse" ? fuseName(a.name, b.name) : pick(genes.look, a.name, b.name)
  const sprite = genes.look === "rand" ? Math.floor(look.next() * 2 ** 31) : genes.look === "fuse" ? Math.imul(a.sprite ^ (b.sprite >>> 3), 2654435761) >>> 1 : pick(genes.look, a.sprite, b.sprite)
  const cons = genes.consumable === "rand" ? generateConsumable(rng.fork("cons"), o.uid()) : pick(genes.consumable, a.consumable, b.consumable)
  return { name: clone(name), sprite, aspects, maxHp, passive, deck, consumable: cons ? { ...clone(cons), uid: o.uid() } : null }
}
