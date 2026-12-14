import { cardAspects } from "./types"
import { aspectName, cardDiff, cardText, passiveText } from "./text"
import type { Card, CombatState, Lang, Loc, Passive, RunState } from "./types"

export type LogTone = "good" | "bad" | "info"

export interface LogEntry {
  act: number
  step: number
  icon: string
  tone: LogTone
  text: Loc
}

const MAX_LOG = 400
const LANGS: Lang[] = ["fr", "en"]

const both = (f: (lang: Lang) => string): Loc => ({ fr: f("fr"), en: f("en") })

export function journal(run: RunState, icon: string, tone: LogTone, text: Loc | ((lang: Lang) => string)): void {
  run.log ??= []
  run.log.push({ act: run.act, step: run.step, icon, tone, text: typeof text === "function" ? both(text) : text })
  if (run.log.length > MAX_LOG) run.log.splice(0, run.log.length - MAX_LOG)
}

const fr = (lang: Lang, a: string, b: string) => (lang === "fr" ? a : b)

export const cardLabel = (card: Card, lang: Lang) => `« ${cardText(card, lang).replace(/\.$/, "")} » (${cardAspects(card).map((a) => aspectName(a, lang)).join(" + ")}${card.upgraded ? " +" : ""})`
const passiveLabel = (r: Passive, lang: Lang) => `${r.name[lang]} — ${passiveText(r, lang).replace(/\.$/, "")}`

export function logCard(run: RunState, card: Card, how: "reward" | "shop" | "event" | "dup", price = 0): void {
  journal(run, "deck", "good", (l) => {
    if (how === "shop") return fr(l, `Achète la carte ${cardLabel(card, l)} pour ${price} éclats.`, `Buys the card ${cardLabel(card, l)} for ${price} shards.`)
    if (how === "dup") return fr(l, `Duplique la carte ${cardLabel(card, l)}.`, `Duplicates the card ${cardLabel(card, l)}.`)
    return fr(l, `Ajoute la carte ${cardLabel(card, l)}.`, `Adds the card ${cardLabel(card, l)}.`)
  })
}

export function logPassive(run: RunState, r: Passive, price = 0): void {
  journal(run, "power", "good", (l) => (price ? fr(l, `Achète le passif ${passiveLabel(r, l)} pour ${price} éclats.`, `Buys the passive ${passiveLabel(r, l)} for ${price} shards.`) : fr(l, `Obtient le passif ${passiveLabel(r, l)}.`, `Gains the passive ${passiveLabel(r, l)}.`)))
}

export function logUpgrade(run: RunState, before: Card, after: Card): void {
  journal(run, "power", "good", (l) => fr(l, `Améliore ${cardLabel(before, l)} : ${cardDiff(before, after, l).join(" · ")}.`, `Upgrades ${cardLabel(before, l)}: ${cardDiff(before, after, l).join(" · ")}.`))
}

export function logRemove(run: RunState, card: Card): void {
  journal(run, "skull", "info", (l) => fr(l, `Retire la carte ${cardLabel(card, l)}.`, `Removes the card ${cardLabel(card, l)}.`))
}

export function logReplace(run: RunState, old: Card, card: Card): void {
  journal(run, "deck", "info", (l) => fr(l, `Remplace ${cardLabel(old, l)} par ${cardLabel(card, l)}.`, `Replaces ${cardLabel(old, l)} with ${cardLabel(card, l)}.`))
}

export function enemyNames(cs: CombatState, lang: Lang): string {
  const counts = new Map<string, number>()
  for (const e of cs.enemies) {
    const sp = e.species ? cs.species[e.species] : undefined
    if (!sp || sp.tier === "minion") continue
    const n = sp.name[lang]
    counts.set(n, (counts.get(n) ?? 0) + 1)
  }
  return [...counts].map(([n, c]) => (c > 1 ? `${n} ×${c}` : n)).join(", ")
}

export function killerName(cs: CombatState, lang: Lang): string {
  const k = cs.lastHit
  if (!k) return fr(lang, "l'inconnu", "the unknown")
  const sp = cs.species[k]
  if (sp) return sp.name[lang]
  const kinds: Record<string, Loc> = {
    burn: { fr: "les flammes", en: "the flames" },
    fall: { fr: "le vide", en: "the void" },
    bump: { fr: "une collision", en: "a collision" },
    self: { fr: "ton propre sacrifice", en: "your own sacrifice" },
    normal: { fr: "un coup", en: "a blow" },
  }
  return kinds[k]?.[lang] ?? k
}

export { LANGS }
