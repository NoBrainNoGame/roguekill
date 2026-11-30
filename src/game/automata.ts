import type { AutoKind, Lang, Loc } from "./types"

const L = (fr: string, en: string): Loc => ({ fr, en })

export interface AutoDef {
  name: Loc
  stat: Loc
  desc: Loc
  hp: (n: number) => number
  base: number
  per: number
  glyph: string
}

export const MAX_ALLIES = 4

export const AUTO: Record<AutoKind, AutoDef> = {
  turret: {
    name: L("Tourelle", "Turret"),
    stat: L("tir {n}", "shot {n}"),
    desc: L("Tourelle : à la fin de ton tour, tire sur l'ennemi le plus proche en ligne de vue (portée 4) et lui inflige {n}.", "Turret: at the end of your turn, shoots the nearest enemy in line of sight (range 4) for {n}."),
    hp: () => 6,
    base: 3,
    per: 2.4,
    glyph: "shoot",
  },
  grapple: {
    name: L("Grappin", "Grapple"),
    stat: L("attire {n}", "pull {n}"),
    desc: L("Grappin : à la fin de ton tour, attire de {n} cases vers lui l'ennemi le plus proche aligné avec lui (portée 5).", "Grapple: at the end of your turn, pulls the nearest enemy aligned with it {n} cells toward it (range 5)."),
    hp: () => 6,
    base: 3,
    per: 2,
    glyph: "pullg",
  },
  repulsor: {
    name: L("Répulseur", "Repulsor"),
    stat: L("repousse, {n}", "push, {n}"),
    desc: L("Répulseur : à la fin de ton tour, inflige {n} aux ennemis adjacents et les repousse de 1.", "Repulsor: at the end of your turn, deals {n} to adjacent enemies and pushes them 1."),
    hp: () => 7,
    base: 3,
    per: 2.2,
    glyph: "pushg",
  },
  aegis: {
    name: L("Égide", "Aegis"),
    stat: L("+{n} Armure", "+{n} Block"),
    desc: L("Égide : à la fin de ton tour, donne {n} Armure à toi et aux automates à 2 cases ou moins.", "Aegis: at the end of your turn, gives {n} Block to you and to automatons within 2 cells."),
    hp: () => 8,
    base: 3,
    per: 1.6,
    glyph: "guard",
  },
  mender: {
    name: L("Soigneur", "Mender"),
    stat: L("soin {n}", "heal {n}"),
    desc: L("Soigneur : à la fin de ton tour, te soigne de {n} si tu es à 2 cases ou moins.", "Mender: at the end of your turn, heals you for {n} if you are within 2 cells."),
    hp: () => 6,
    base: 3.5,
    per: 3,
    glyph: "heart",
  },
  drone: {
    name: L("Drone", "Drone"),
    stat: L("frappe {n}", "hit {n}"),
    desc: L("Drone : à la fin de ton tour, avance de 2 vers l'ennemi le plus proche et le frappe pour {n} s'il est au contact.", "Drone: at the end of your turn, moves 2 toward the nearest enemy and hits it for {n} if adjacent."),
    hp: () => 4,
    base: 2,
    per: 2,
    glyph: "strike",
  },
  decoy: {
    name: L("Leurre", "Decoy"),
    stat: L("{n} PV", "{n} HP"),
    desc: L("Leurre : {n} PV. Tant qu'il tient debout, les ennemis le ciblent en priorité à ta place.", "Decoy: {n} HP. While it stands, enemies target it instead of you."),
    hp: (n) => n,
    base: 1,
    per: 0.5,
    glyph: "lure",
  },
}

export function autoName(k: AutoKind, lang: Lang): string {
  return AUTO[k].name[lang]
}

export function autoStat(k: AutoKind, n: number, lang: Lang): string {
  return AUTO[k].stat[lang].replace("{n}", String(n))
}

export function autoDesc(k: AutoKind, n: number | string, lang: Lang): string {
  return AUTO[k].desc[lang].replace(/\{n\}/g, String(n))
}
