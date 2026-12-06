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
  up: Loc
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
    up: L("+1 portée de tir", "+1 shot range"),
  },
  grapple: {
    name: L("Grappin", "Grapple"),
    stat: L("attire {n}", "pull {n}"),
    desc: L("Grappin : à la fin de ton tour, attire de {n} cases vers lui l'ennemi le plus proche aligné avec lui (portée 5).", "Grapple: at the end of your turn, pulls the nearest enemy aligned with it {n} cells toward it (range 5)."),
    hp: () => 6,
    base: 3,
    per: 2,
    glyph: "pullg",
    up: L("+1 portée", "+1 range"),
  },
  repulsor: {
    name: L("Répulseur", "Repulsor"),
    stat: L("repousse, {n}", "push, {n}"),
    desc: L("Répulseur : à la fin de ton tour, inflige {n} aux ennemis adjacents et les repousse de 1.", "Repulsor: at the end of your turn, deals {n} to adjacent enemies and pushes them 1."),
    hp: () => 7,
    base: 3,
    per: 2.2,
    glyph: "pushg",
    up: L("repousse de 1 case de plus", "pushes 1 more cell"),
  },
  aegis: {
    name: L("Égide", "Aegis"),
    stat: L("+{n} Armure", "+{n} Block"),
    desc: L("Égide : à la fin de ton tour, te donne {n} Armure si tu es à 2 cases ou moins. Les mécanismes ne peuvent pas gagner d'Armure.", "Aegis: at the end of your turn, gives you {n} Block if you are within 2 cells. Mechanisms cannot gain Block."),
    hp: () => 8,
    base: 3,
    per: 1.6,
    glyph: "guard",
    up: L("+1 rayon d'action", "+1 radius"),
  },
  mender: {
    name: L("Soigneur", "Mender"),
    stat: L("soin {n}", "heal {n}"),
    desc: L("Soigneur : à la fin de ton tour, te soigne de {n} si tu es à 2 cases ou moins.", "Mender: at the end of your turn, heals you for {n} if you are within 2 cells."),
    hp: () => 6,
    base: 3.5,
    per: 3,
    glyph: "heart",
    up: L("+1 rayon d'action", "+1 radius"),
  },
  drone: {
    name: L("Drone", "Drone"),
    stat: L("frappe {n}", "hit {n}"),
    desc: L("Drone : à la fin de ton tour, avance de 2 vers l'ennemi le plus proche et le frappe pour {n} s'il est au contact.", "Drone: at the end of your turn, moves 2 toward the nearest enemy and hits it for {n} if adjacent."),
    hp: () => 4,
    base: 2,
    per: 2,
    glyph: "strike",
    up: L("+1 déplacement", "+1 move"),
  },
  decoy: {
    name: L("Leurre", "Decoy"),
    stat: L("{n} PV", "{n} HP"),
    desc: L("Leurre : {n} PV. Tant qu'il tient debout, les ennemis le ciblent en priorité à ta place.", "Decoy: {n} HP. While it stands, enemies target it instead of you."),
    hp: (n) => n,
    base: 1,
    per: 0.5,
    glyph: "lure",
    up: L("+3 PV max de plus", "+3 more max HP"),
  },
  clone: {
    name: L("Clone", "Clone"),
    stat: L("frappe {n}", "hit {n}"),
    desc: L("Clone : ton double. À la fin de ton tour, frappe un ennemi au contact pour {n}. Les ennemis plus proches de lui que de toi le prennent pour cible.", "Clone: your double. At the end of your turn, hits an adjacent enemy for {n}. Enemies closer to it than to you target it instead."),
    hp: (n) => 3 + n,
    base: 2.5,
    per: 2,
    glyph: "ghost",
    up: L("frappe aussi un 2e ennemi au contact", "also hits a 2nd adjacent enemy"),
  },
  salamander: {
    name: L("Salamandre", "Salamander"),
    stat: L("Brûlure {n}", "Burn {n}"),
    desc: L("Salamandre : à la fin de ton tour, avance de 2 vers l'ennemi le plus proche en laissant des Brasiers derrière elle, puis applique Brûlure {n} aux ennemis au contact.", "Salamander: at the end of your turn, moves 2 toward the nearest enemy leaving Pyres behind, then applies Burn {n} to adjacent enemies."),
    hp: () => 5,
    base: 3,
    per: 2,
    glyph: "fire",
    up: L("+1 déplacement", "+1 move"),
  },
  golem: {
    name: L("Golem de cristal", "Crystal golem"),
    stat: L("frappe {n}", "slam {n}"),
    desc: L("Golem de cristal : robuste. À la fin de ton tour, avance de 1 vers l'ennemi le plus proche, puis frappe un ennemi au contact pour {n} et le repousse de 1.", "Crystal golem: sturdy. At the end of your turn, moves 1 toward the nearest enemy, then slams an adjacent enemy for {n} and pushes it 1."),
    hp: (n) => 10 + n,
    base: 4,
    per: 2.2,
    glyph: "crystal",
    up: L("repousse de 1 case de plus", "pushes 1 more cell"),
  },
  bramble: {
    name: L("Ronce", "Bramble"),
    stat: L("épines {n}", "thorns {n}"),
    desc: L("Ronce : à la fin de ton tour, inflige {n} aux ennemis au contact et les enracine.", "Bramble: at the end of your turn, deals {n} to adjacent enemies and roots them."),
    hp: () => 7,
    base: 3.5,
    per: 2.2,
    glyph: "leaf",
    up: L("touche aussi à 2 cases", "also reaches 2 cells"),
  },
  spring: {
    name: L("Source", "Spring"),
    stat: L("vague {n}", "wave {n}"),
    desc: L("Source : à la fin de ton tour, inonde le sol autour d'elle et inflige {n} aux ennemis au contact.", "Spring: at the end of your turn, floods the floor around it and deals {n} to adjacent enemies."),
    hp: () => 6,
    base: 3,
    per: 2.2,
    glyph: "drop",
    up: L("inonde à 2 cases", "floods 2 cells around"),
  },
  coil: {
    name: L("Bobine", "Coil"),
    stat: L("éclair {n}", "bolt {n}"),
    desc: L("Bobine : à la fin de ton tour, lance une Chaîne d'éclairs : elle commence sur l'ennemi le plus proche à 3 cases ou moins et se propage à chaque ennemi collé à un ennemi touché ; {n} à chacun, tous en même temps.", "Coil: at the end of your turn, casts a Chain lightning: it starts on the nearest enemy within 3 cells and spreads to every enemy next to a hit enemy; {n} each, all at once."),
    hp: () => 5,
    base: 3.5,
    per: 2.6,
    glyph: "spark",
    up: L("+1 Arc électrique à sa Chaîne d'éclairs", "+1 Arc to its Chain lightning"),
  },
  shade: {
    name: L("Ombre portée", "Shade"),
    stat: L("lame {n}", "blade {n}"),
    desc: L("Ombre portée : à la fin de ton tour, se glisse à côté de l'ennemi le plus faible et le frappe pour {n}.", "Shade: at the end of your turn, slips next to the weakest enemy and strikes it for {n}."),
    hp: () => 4,
    base: 3,
    per: 2.2,
    glyph: "blink",
    up: L("frappe 2 fois", "strikes twice"),
  },
  singularity: {
    name: L("Singularité", "Singularity"),
    stat: L("attire, {n}", "pull, {n}"),
    desc: L("Singularité : à la fin de ton tour, attire d'une case vers elle les ennemis à 3 cases ou moins, puis inflige {n} à ceux au contact.", "Singularity: at the end of your turn, pulls enemies within 3 cells one cell toward it, then deals {n} to those adjacent."),
    hp: () => 6,
    base: 4,
    per: 2,
    glyph: "pullg",
    up: L("+1 portée d'attraction", "+1 pull range"),
  },
  totem: {
    name: L("Totem sismique", "Quake totem"),
    stat: L("onde {n}", "wave {n}"),
    desc: L("Totem sismique : à la fin de ton tour, inflige {n} à tous les ennemis à 2 cases ou moins.", "Quake totem: at the end of your turn, deals {n} to every enemy within 2 cells."),
    hp: () => 7,
    base: 4,
    per: 3,
    glyph: "boom",
    up: L("+1 rayon", "+1 radius"),
  },
}

export function autoName(k: AutoKind, lang: Lang): string {
  return AUTO[k].name[lang]
}

export function autoStat(k: AutoKind, n: number, lang: Lang): string {
  return AUTO[k].stat[lang].replace("{n}", String(n))
}

export const MAX_AUTO_LEVEL = 3

export function autoDesc(k: AutoKind, n: number | string, lang: Lang, lvl = 1): string {
  const base = AUTO[k].desc[lang].replace(/\{n\}/g, String(n))
  const up = AUTO[k].up[lang]
  const tune = lang === "fr"
    ? ` Accordage : niveau ${lvl}/${MAX_AUTO_LEVEL}. Finis ton tour collé à lui pour monter d'un niveau (+1 puissance, +25 % de PV max, ${up}).`
    : ` Tuning: level ${lvl}/${MAX_AUTO_LEVEL}. End your turn next to it to raise its level (+1 power, +25% max HP, ${up}).`
  return base + tune
}
