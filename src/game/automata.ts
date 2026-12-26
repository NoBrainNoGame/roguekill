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

export const MAX_ALLIES = 6

/** Decoys are fragile: half the summon power in HP (min 2). */
function decoyHp(n: number): number {
  return Math.max(2, Math.round(n / 2))
}

export const AUTO: Record<AutoKind, AutoDef> = {
  turret: {
    name: L("Tourelle", "Turret"),
    stat: L("tir {n}", "shot {n}"),
    desc: L("Tourelle : à chaque timeout du timing, tire sur l'ennemi le plus proche en ligne de vue (portée 4) et lui inflige {n}.", "Turret: on each timing timeout, shoots the nearest enemy in line of sight (range 4) for {n}."),
    hp: () => 6,
    base: 3,
    per: 2.4,
    glyph: "shoot",
    up: L("+1 portée de tir", "+1 shot range"),
  },
  grapple: {
    name: L("Grappin", "Grapple"),
    stat: L("attire {n}", "pull {n}"),
    desc: L("Grappin : à chaque timeout du timing, attire de {n} cases vers lui l'ennemi le plus proche aligné avec lui (portée 5).", "Grapple: on each timing timeout, pulls the nearest enemy aligned with it {n} cells toward it (range 5)."),
    hp: () => 6,
    base: 3,
    per: 2,
    glyph: "pullg",
    up: L("+1 portée", "+1 range"),
  },
  repulsor: {
    name: L("Répulseur", "Repulsor"),
    stat: L("repousse, {n}", "push, {n}"),
    desc: L("Répulseur : à chaque timeout du timing, inflige {n} aux ennemis adjacents et les repousse de 1.", "Repulsor: on each timing timeout, deals {n} to adjacent enemies and pushes them 1."),
    hp: () => 7,
    base: 3,
    per: 2.2,
    glyph: "pushg",
    up: L("repousse de 1 case de plus", "pushes 1 more cell"),
  },
  aegis: {
    name: L("Égide", "Aegis"),
    stat: L("+{n} Armure", "+{n} Block"),
    desc: L("Égide : à chaque timeout du timing, te donne {n} Armure si tu es à 2 cases ou moins. Les mécanismes ne peuvent pas gagner d'Armure.", "Aegis: on each timing timeout, gives you {n} Block if you are within 2 cells. Mechanisms cannot gain Block."),
    hp: () => 8,
    base: 3,
    per: 1.6,
    glyph: "guard",
    up: L("+1 rayon d'action", "+1 radius"),
  },
  mender: {
    name: L("Réparateur", "Mender"),
    stat: L("réparation {n}", "repair {n}"),
    desc: L("Réparateur : à chaque timeout du timing, te répare de {n} si tu es à 2 cases ou moins.", "Mender: on each timing timeout, repairs you for {n} if you are within 2 cells."),
    hp: () => 6,
    base: 3.5,
    per: 3,
    glyph: "heart",
    up: L("+1 rayon d'action", "+1 radius"),
  },
  drone: {
    name: L("Drone", "Drone"),
    stat: L("frappe {n}", "hit {n}"),
    desc: L("Drone : à chaque timeout du timing, avance de 2 vers l'ennemi le plus proche et le frappe pour {n} s'il est au contact.", "Drone: on each timing timeout, moves 2 toward the nearest enemy and hits it for {n} if adjacent."),
    hp: () => 4,
    base: 2,
    per: 2,
    glyph: "strike",
    up: L("+1 déplacement", "+1 move"),
  },
  decoy: {
    name: L("Leurre", "Decoy"),
    stat: L("{n} PV", "{n} HP"),
    desc: L("Leurre : tant qu'il tient debout, les ennemis qui l'ont à portée le frappent à ta place. Les autres s'en approchent.", "Decoy: while it stands, enemies that can reach it strike it instead of you. The others close in on it."),
    hp: decoyHp,
    base: 1,
    per: 0.5,
    glyph: "lure",
    up: L("+3 PV max de plus", "+3 more max HP"),
  },
  clone: {
    name: L("Clone", "Clone"),
    stat: L("frappe {n}", "hit {n}"),
    desc: L("Clone : ton double. À chaque timeout du timing, frappe un ennemi au contact pour {n}. Les ennemis plus proches de lui que de toi le prennent pour cible.", "Clone: your double. On each timing timeout, hits an adjacent enemy for {n}. Enemies closer to it than to you target it instead."),
    hp: (n) => 3 + n,
    base: 2.5,
    per: 2,
    glyph: "ghost",
    up: L("frappe aussi un 2e ennemi au contact", "also hits a 2nd adjacent enemy"),
  },
  salamander: {
    name: L("Salamandre", "Salamander"),
    stat: L("Brûlure {n}", "Burn {n}"),
    desc: L("Salamandre : à chaque timeout du timing, avance de 2 vers l'ennemi le plus proche en laissant des nappes de plasma derrière elle, puis applique Brûlure {n} aux ennemis au contact.", "Salamander: on each timing timeout, moves 2 toward the nearest enemy leaving plasma pools behind, then applies Burn {n} to adjacent enemies."),
    hp: () => 5,
    base: 3,
    per: 2,
    glyph: "fire",
    up: L("+1 déplacement", "+1 move"),
  },
  golem: {
    name: L("Golem de cristal", "Crystal golem"),
    stat: L("frappe {n}", "slam {n}"),
    desc: L("Golem de cristal : robuste. À chaque timeout du timing, avance de 1 vers l'ennemi le plus proche, puis frappe un ennemi au contact pour {n} et le repousse de 1.", "Crystal golem: sturdy. On each timing timeout, moves 1 toward the nearest enemy, then slams an adjacent enemy for {n} and pushes it 1."),
    hp: (n) => 10 + n,
    base: 4,
    per: 2.2,
    glyph: "crystal",
    up: L("repousse de 1 case de plus", "pushes 1 more cell"),
  },
  bramble: {
    name: L("Ronce", "Bramble"),
    stat: L("dégâts {n}", "damage {n}"),
    desc: L("Ronce : à chaque timeout du timing, inflige {n} aux ennemis au contact et les englue.", "Bramble: on each timing timeout, deals {n} to adjacent enemies and snares them."),
    hp: () => 7,
    base: 3.5,
    per: 2.2,
    glyph: "leaf",
    up: L("touche aussi à 2 cases", "also reaches 2 cells"),
  },
  leak: {
    name: L("Fuite", "Leak"),
    stat: L("jet {n}", "jet {n}"),
    desc: L("Fuite : à chaque timeout du timing, répand du caloporteur autour d'elle et inflige {n} aux ennemis au contact.", "Leak: on each timing timeout, spills coolant around it and deals {n} to adjacent enemies."),
    hp: () => 6,
    base: 3,
    per: 2.2,
    glyph: "drop",
    up: L("répand à 2 cases", "spills 2 cells around"),
  },
  coil: {
    name: L("Bobine", "Coil"),
    stat: L("éclair {n}", "bolt {n}"),
    desc: L("Bobine : à chaque timeout du timing, lance une Chaîne d'éclairs : elle commence sur l'ennemi le plus proche à 3 cases ou moins et se propage à chaque ennemi collé à un ennemi touché ; {n} à chacun, tous en même temps.", "Coil: on each timing timeout, casts a Chain lightning: it starts on the nearest enemy within 3 cells and spreads to every enemy next to a hit enemy; {n} each, all at once."),
    hp: () => 5,
    base: 3.5,
    per: 2.6,
    glyph: "spark",
    up: L("+1 Arc électrique à sa Chaîne d'éclairs", "+1 Arc to its Chain lightning"),
  },
  shade: {
    name: L("Ombre portée", "Shade"),
    stat: L("lame {n}", "blade {n}"),
    desc: L("Ombre portée : à chaque timeout du timing, se glisse à côté de l'ennemi le plus faible et le frappe pour {n}.", "Shade: on each timing timeout, slips next to the weakest enemy and strikes it for {n}."),
    hp: () => 4,
    base: 3,
    per: 2.2,
    glyph: "blink",
    up: L("frappe 2 fois", "strikes twice"),
  },
  singularity: {
    name: L("Singularité", "Singularity"),
    stat: L("attire, {n}", "pull, {n}"),
    desc: L("Singularité : à chaque timeout du timing, attire d'une case vers elle les ennemis à 3 cases ou moins, puis inflige {n} à ceux au contact.", "Singularity: on each timing timeout, pulls enemies within 3 cells one cell toward it, then deals {n} to those adjacent."),
    hp: () => 6,
    base: 4,
    per: 2,
    glyph: "pullg",
    up: L("+1 portée d'attraction", "+1 pull range"),
  },
  totem: {
    name: L("Totem sismique", "Quake totem"),
    stat: L("onde {n}", "wave {n}"),
    desc: L("Totem sismique : à chaque timeout du timing, inflige {n} à tous les ennemis à 2 cases ou moins.", "Quake totem: on each timing timeout, deals {n} to every enemy within 2 cells."),
    hp: () => 7,
    base: 4,
    per: 3,
    glyph: "boom",
    up: L("+1 rayon", "+1 radius"),
  },
  relay: {
    name: L("Relais radio", "Radio relay"),
    stat: L("onde {n}", "wave {n}"),
    desc: L("Relais radio : à chaque cran de ta jauge de timing, avance d'une case vers l'ennemi le plus proche puis émet une onde : {n} dégâts aux ennemis adjacents.", "Radio relay: on each notch of your timing gauge, moves one cell toward the nearest enemy, then emits a wave: {n} damage to adjacent enemies."),
    hp: () => 5,
    base: 1,
    per: 1.2,
    glyph: "boom",
    up: L("+1 case de déplacement", "+1 move cell"),
  },
  condenser: {
    name: L("Condensateur", "Condenser"),
    stat: L("absorbe les Rayons", "absorbs Beams"),
    desc: L("Condensateur : absorbe les Rayons qui le touchent, puis relâche toute leur puissance en un faisceau large dans la direction où pointait ton vaisseau à son invocation, puis explose et inflige 6 dégâts aux cases voisines. Le faisceau traverse tout et désintègre les planètes.", "Condenser: absorbs the Beams that touch it, then releases all their power in a wide beam in the direction your ship pointed when it was summoned, then explodes and deals 6 damage to neighbouring cells. The beam passes through everything and disintegrates planets."),
    hp: (n) => 5 + n,
    base: 0,
    per: 1,
    glyph: "spark",
    up: L("", ""),
  },
  prism: {
    name: L("Prisme", "Prism"),
    stat: L("décompose les Rayons", "splits Beams"),
    desc: L("Prisme : bloque les passages, décompose un Rayon photonique en 3 faisceaux colorés (rouge : Brûlure 2, violet : Fracture 1, bleu : Givre 1), puis explose et inflige 6 dégâts aux cases voisines.", "Prism: blocks movement, splits a Photonic beam into 3 colored beams (red: Burn 2, violet: Fracture 1, blue: Frost 1), then explodes and deals 6 damage to neighbouring cells."),
    hp: () => 4,
    base: 0,
    per: 1,
    glyph: "spark",
    up: L("", ""),
  },
  seismic: {
    name: L("Sismique", "Seismic"),
    stat: L("séisme {n}", "quake {n}"),
    desc: L("Sismique : à chaque timeout du timing, fait trembler le sol tout autour de lui et inflige {n} à chaque ennemi au contact.", "Seismic: on each timing timeout, shakes the ground all around it and deals {n} to every adjacent enemy."),
    hp: () => 7,
    base: 3,
    per: 2.2,
    glyph: "boom",
    up: L("+1 rayon", "+1 radius"),
  },
}

export function autoName(k: AutoKind, lang: Lang): string {
  return AUTO[k].name[lang]
}

export function autoStat(k: AutoKind, n: number, lang: Lang): string {
  return AUTO[k].stat[lang].replace("{n}", String(k === "decoy" ? decoyHp(n) : n))
}

export const MAX_AUTO_LEVEL = 3

export const tunable = (k: AutoKind): boolean => k !== "condenser" && k !== "prism"

export function autoDesc(k: AutoKind, n: number | string, lang: Lang, lvl = 1): string {
  const base = AUTO[k].desc[lang].replace(/\{n\}/g, String(n))
  if (!tunable(k)) return base
  const up = AUTO[k].up[lang]
  const tune = lang === "fr"
    ? ` Accordage : niveau ${lvl}/${MAX_AUTO_LEVEL}. Finis ton tour collé à lui pour monter d'un niveau (+1 puissance, +25 % de PV max, ${up}).`
    : ` Tuning: level ${lvl}/${MAX_AUTO_LEVEL}. End your turn next to it to raise its level (+1 power, +25% max HP, ${up}).`
  return base + tune
}
