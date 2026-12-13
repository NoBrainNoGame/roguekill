import { describe, expect, it } from "vitest"
import { heroName } from "../src/gen/lexicon"
import { heroPix } from "../src/gfx/sprites"
import { Rng } from "../src/engine/rng"

describe("hero without lineage", () => {
  it("gets a plain nickname and a varied neutral sprite", () => {
    const titles = ["Rafiot", "Tas-de-Boulons", "Épave", "Prototype", "Grille-Pain", "Cargo", "Navette", "Bleu", "Inconnu", "Têtu", "Increvable", "Malchanceux", "Bricole", "Champion"]
    for (let i = 0; i < 30; i++) expect(titles.some((t) => heroName(new Rng(i), []).fr.endsWith(t))).toBe(true)
    const shapes = new Set<string>()
    for (let s = 1; s < 12; s++) {
      const p = heroPix(s * 7919, [])
      let k = ""
      for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) k += p.get(x, y)
      shapes.add(k)
    }
    expect(shapes.size).toBeGreaterThan(8)
  })
})
