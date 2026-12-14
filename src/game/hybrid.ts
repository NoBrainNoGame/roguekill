import type { Aspect, Lang, Loc } from "./types"

export type Affliction = "burn" | "fracture" | "bleed" | "corrode" | "lockon" | "chill"

const MOVERS = new Set<Aspect>(["gravitics", "hydraulics", "tectonics", "frequency", "quantum", "terraforming", "matrix", "ionics"])
export const LINEAGE_STATUS: Partial<Record<Aspect, Affliction>> = { plasma: "burn", fission: "fracture", hemotech: "bleed", nanites: "corrode", psionics: "lockon" }

export type Hybrid =
  | { kind: "elan"; a: Aspect; b: Aspect; status: Affliction }
  | { kind: "alloy"; a: Aspect; b: Aspect; from: Affliction; to: Affliction }
  | { kind: "synergy"; a: Aspect; b: Aspect }

export function hybridPerks(aspects: Aspect[]): Hybrid[] {
  const out: Hybrid[] = []
  for (let i = 0; i < aspects.length; i++)
    for (let j = i + 1; j < aspects.length; j++) {
      const a = aspects[i]
      const b = aspects[j]
      const sa = LINEAGE_STATUS[a]
      const sb = LINEAGE_STATUS[b]
      if (MOVERS.has(a) && sb) out.push({ kind: "elan", a, b, status: sb })
      else if (MOVERS.has(b) && sa) out.push({ kind: "elan", a, b, status: sa })
      else if (sa && sb) out.push({ kind: "alloy", a, b, from: sa, to: sb })
      else out.push({ kind: "synergy", a, b })
    }
  return out
}

const STATUS_NAME: Record<Affliction, Loc> = {
  burn: { fr: "Brûlure", en: "Burn" },
  fracture: { fr: "Fracture", en: "Fracture" },
  bleed: { fr: "Saignement", en: "Bleed" },
  corrode: { fr: "Corrosion", en: "Corrode" },
  lockon: { fr: "Verrouillage", en: "Lock-on" },
  chill: { fr: "Givre", en: "Frost" },
}

export function hybridText(h: Hybrid, name: (a: Aspect) => string, lang: Lang): string {
  const pair = `${name(h.a)} + ${name(h.b)}`
  const fr = lang === "fr"
  switch (h.kind) {
    case "elan":
      return fr ? `Atout d'ingénieur ${pair} — Élan : chaque ennemi que tu déplaces de force gagne ${STATUS_NAME[h.status].fr} 1.` : `Engineer perk ${pair} — Momentum: every enemy you forcibly move gains ${STATUS_NAME[h.status].en} 1.`
    case "alloy":
      return fr ? `Atout d'ingénieur ${pair} — Alliage : appliquer ${STATUS_NAME[h.from].fr} applique aussi ${STATUS_NAME[h.to].fr} 1.` : `Engineer perk ${pair} — Alloy: applying ${STATUS_NAME[h.from].en} also applies ${STATUS_NAME[h.to].en} 1.`
    case "synergy":
      return fr ? `Atout d'ingénieur ${pair} — Synergie : jouer une carte de chacune des deux technologies dans le même tour donne 4 Armure et +1 Puissance (une fois par tour).` : `Engineer perk ${pair} — Synergy: playing a card of each technology in the same turn grants 4 Block and +1 Power (once per turn).`
  }
}
