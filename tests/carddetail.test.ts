import { describe, expect, it } from "vitest"
import { Rng } from "../src/engine/rng"
import { AUTO } from "../src/game/automata"
import { cardKeywords, cardLines, KEYWORDS, targetingBrief, targetingTip } from "../src/game/text"
import { ALL_ASPECTS, type Lang } from "../src/game/types"
import { generateCard } from "../src/gen/cards"

const PLAIN = new Set(["self", "adjacent", "line", "ranged", "arc", "beam", "nova", "cell"])

const clauses = (s: string) => s.toLowerCase().split(/[.:;,()·\n]/).map((x) => x.trim()).filter((x) => x.length >= 24)

describe("card detail", () => {
  it("never repeats in the text what a badge explains", () => {
    const rng = new Rng(4242)
    const bad = new Set<string>()
    for (const aspect of ALL_ASPECTS)
      for (let i = 0; i < 80; i++) {
        const card = generateCard(rng, { aspect, uid: `d${i}` })
        for (const lang of ["fr", "en"] as Lang[]) {
          const text = [targetingBrief(card.target, lang), ...cardLines(card, lang)].join(". ")
          const badges = [
            targetingTip(card.target, lang) ?? "",
            ...cardKeywords(card).filter((k) => !PLAIN.has(k)).map((k) => KEYWORDS[k]?.[lang] ?? ""),
            ...card.effects.map((e) => (e.k === "summon" ? AUTO[e.auto].desc[lang] : "")),
          ].flatMap(clauses)
          for (const c of clauses(text)) if (badges.includes(c)) bad.add(`${card.tpl}: ${c}`)
        }
      }
    expect([...bad].slice(0, 12)).toEqual([])
  })

  it("keeps the Indirect rules in a badge", () => {
    const t = { kind: "cell", range: 3 } as const
    expect(targetingBrief(t, "fr")).toBe("Portée 3 · Indirect")
    expect(targetingTip(t, "fr")).toMatch(/^Indirect : vise une case/)
    expect(targetingTip({ ...t, radius: 1 }, "fr")).toContain("te blessent")
  })
})
