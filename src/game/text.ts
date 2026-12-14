import { cardAspects } from "./types"
import { ASPECT_LABEL } from "../gen/lexicon"
import { ARCHETYPE, archetypeKey, tagLabel } from "./tags"
import { AUTO, autoName, autoStat } from "./automata"
import { BALANCE } from "./balance"
import type { Mods } from "./mods"
import type { Behavior, Card, Effect, Intent, Lang, Loc, Mutation, Relic, StatKey, StatMod, Targeting, Terrain, Trait } from "./types"

type Dict = Record<string, Loc>
const L = (fr: string, en: string): Loc => ({ fr, en })
const fill = (s: string, p: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(p[k] ?? ""))
export const tr = (l: Loc, lang: Lang, p: Record<string, string | number> = {}) => fill(l[lang], p)

const TARGET: Dict = {
  self: L("Soi", "Self"),
  adjacent: L("Adjacent · 1", "Adjacent · 1"),
  line: L("Ligne · {r}", "Line · {r}"),
  ranged: L("Distance · {r}", "Distance · {r}"),
  arc: L("Arc · 1", "Arc · 1"),
  beam: L("Rayon · {r}", "Beam · {r}"),
  nova: L("Nova · 1", "Nova · 1"),
  cell: L("Case · {r}", "Cell · {r}"),
  cellr: L("Zone · {r}", "Area · {r}"),
  blink: L("Case libre · {r}", "Free cell · {r}"),
  dash: L("Ligne libre · {r}", "Clear line · {r}"),
}


export function targetingText(t: Targeting, lang: Lang): string {
  const fr = lang === "fr"
  const max = t.range ?? 1
  const r = t.minRange && t.minRange > 1 && t.minRange < max ? `${t.minRange}-${max}` : String(max)
  const po = fr ? `Portée ${r}` : `Range ${r}`
  switch (t.kind) {
    case "self":
      return fr ? "Cible : moi. La carte s'applique à toi." : "Target: me. The card applies to you."
    case "adjacent":
      return fr ? "Cible : une case adjacente." : "Target: an adjacent cell."
    case "arc":
      return fr ? "Zone : les 3 cases devant toi." : "Area: the 3 cells in front of you."
    case "nova":
      return fr ? "Zone : les 6 cases autour de toi." : "Area: the 6 cells around you."
    case "ranged":
      return fr ? `${po} : un ennemi en ligne de vue.` : `${po}: an enemy in line of sight.`
    case "line":
      return fr ? `${po} · Tir : projectile en ligne droite (12 directions, diagonales comprises), touche la première chose sur son chemin.` : `${po} · Shot: straight projectile (12 directions, diagonals included), hits the first thing in its path.`
    case "beam":
      return fr ? `${po} · Rayon : traverse toutes les unités en ligne droite (diagonales comprises), arrêté par les planètes.` : `${po} · Beam: pierces every unit in a straight line (diagonals included), stopped by rocks.`
    case "cell":
      return (fr ? `${po} · Indirect : vise une case, sans ligne de vue, et ignore l'orientation des ennemis.` : `${po} · Indirect: targets a cell, no line of sight needed, and ignores enemy facing.`) + (t.radius ? (fr ? " Touche aussi les 6 cases autour. Peut viser ta propre case, mais ses dégâts te blessent si tu es dans la zone." : " Also hits the 6 surrounding cells. Can target your own cell, but its damage hurts you if you are in the area.") : "")
    case "blink":
      return fr ? `${po} : saut vers une case libre.` : `${po}: jump to a free cell.`
    case "dash":
      return fr ? `${po} · Ruée : tu fonces en ligne droite et frappes ce qui t'arrête.` : `${po} · Rush: dash in a straight line and hit whatever stops you.`
  }
  return ""
}

export function targetKeyword(card: Card, lang: Lang): string | null {
  if (card.target.kind === "dash") return lang === "fr" ? "Ruée" : "Rush"
  if (card.target.kind === "cell") return lang === "fr" ? "Indirect" : "Indirect"
  if (card.target.kind === "line") return lang === "fr" ? "Tir" : "Shot"
  return null
}

export function mainValue(card: Card, mods?: Mods): string | null {
  const e = card.effects[0]
  if (!e || card.target.kind === "blink") return null
  if (e.k === "dmg") {
    const n = e.n + (mods?.attackBonus ?? 0)
    return e.hits ? `${n}×${e.hits}` : String(n)
  }
  if (e.k === "block") return String(e.n + (mods?.blockBonus ?? 0))
  if (e.k === "heal") return String(e.n)
  return null
}

const hasBreach = (card: Card) => card.effects.some((e) => e.k === "breach")

export function cardArchetype(card: Card, lang: Lang): string {
  if (hasBreach(card) && card.effects[0]?.k === "dmg" && archetypeKey(card) === "attack") return tr(FX.breach, lang)
  return ARCHETYPE[archetypeKey(card)][lang]
}

export function targetFooter(t: Targeting): { lead: string | null; range: string | null; aoe: string | null } {
  const lead: Record<string, string | null> = { self: null, adjacent: null, arc: null, nova: null, ranged: null, line: null, beam: null, cell: null, blink: null, dash: null }
  const max = t.kind === "self" || t.kind === "nova" ? null : t.kind === "adjacent" || t.kind === "arc" ? 1 : (t.range ?? 1)
  const range = max === null ? null : t.minRange && t.minRange > 1 && t.minRange < max ? `${t.minRange}-${max}` : String(max)
  const aoe = t.kind === "arc" ? "aoeArc" : t.kind === "nova" ? "aoeNova" : t.kind === "beam" ? "aoeBeam" : t.kind === "cell" && t.radius ? "aoeBlast" : null
  return { lead: lead[t.kind] ?? null, range, aoe }
}

export function targetLabel(t: Targeting, lang: Lang): string {
  const k = t.kind === "cell" && t.radius ? "cellr" : t.kind
  return tr(TARGET[k], lang, { r: t.range ?? 1 })
}

const FX: Dict = {
  dmg: L("Inflige {n}", "Deal {n}"),
  dmghits: L("Inflige {n} ×{h}", "Deal {n} ×{h}"),
  push: L("Repousse {n}", "Push {n}"),
  pull: L("Attire {n}", "Pull {n}"),
  block: L("+{n} Armure", "+{n} Block"),
  burn: L("Brûlure {n}", "Burn {n}"),
  fracture: L("Fracture {n}", "Fracture {n}"),
  stun: L("Étourdit", "Stun"),
  draw: L("Pioche {n}", "Draw {n}"),
  energy: L("+{n} Énergie", "+{n} Energy"),
  crystal: L("Crée un Cristal", "Create a Crystal"),
  crystalArc: L("Crée 3 Cristaux{v} devant toi", "Create 3{v} Crystals in front"),
  crystalNova: L("Crée des Cristaux{v} autour", "Create{v} Crystals around you"),
  shatter: L("Brise tous les Cristaux, éclats +{n}", "Shatter every Crystal, shards +{n}"),
  combust: L("Combustion ×{n}", "Combust ×{n}"),
  move: L("+{n} Déplacement", "+{n} Move"),
  stoke: L("Attise {n}", "Stoke {n}"),
  portal: L("Ouvre un Trou de ver", "Open a Wormhole"),
  impact: L("Impact {n}", "Impact {n}"),
  echo: L("Réplique", "Replica"),
  replay: L("Rejoue la carte précédente", "Replay the previous card"),
  charm: L("Envoûtement {n}", "Thrall {n}"),
  feast: L("Festin", "Feast"),
  execute: L("Exécute à {n} PV ou moins", "Execute at {n} HP or less"),
  ghost: L("Spectrale", "Spectral"),
  voidify: L("Crée un Trou noir", "Create a Black hole"),
  ember: L("Embrase le sol", "Set the ground ablaze"),
  heal: L("Soigne {n}", "Heal {n}"),
  selfdmg: L("Perds {n} PV", "Lose {n} HP"),
  corrupt: L("+{n} Corruption", "+{n} Corruption"),
  lifesteal: L("Vol de vie", "Lifesteal"),
  blockdmg: L("Inflige ton Armure", "Deal your Block"),
  chain: L("Chaîne +{n}", "Chain +{n}"),
  reveal: L("Démasque", "Unmask"),
  swap: L("Échange de place", "Swap places"),
  fracturedmg: L("Inflige {n}× sa Fracture", "Deal {n}× its Fracture"),
  empower: L("+{n} Puissance", "+{n} Power"),
  activate: L("Tes automates agissent", "Your automatons act"),
  repair: L("Répare tes automates de {n}", "Repair your automatons by {n}"),
  weaken: L("Affaiblit {n}", "Weaken {n}"),
  spikes: L("Épines {n}", "Spikes {n}"),
  plunder: L("Pille {n}", "Plunder {n}"),
  decay: L("Fracture {n} à tous", "Fracture {n} to all"),
  overclock: L("Automates +{n} puissance", "Automatons +{n} power"),
  inferno: L("Double sa Brûlure", "Double its Burn"),
  flood: L("Inonde la zone", "Flood the area"),
  drown: L("Noie {n}", "Drown {n}"),
  undertow: L("Ressac {n}", "Undertow {n}"),
  sow: L("Sème une graine", "Sow a seed"),
  nurture: L("Arrose {n}", "Water {n}"),
  harvest: L("Récolte (+{n})", "Harvest (+{n})"),
  root: L("Enracine", "Root"),
  bleed: L("Saignement {n}", "Bleed {n}"),
  frenzy: L("Frénésie {n}", "Frenzy {n}"),
  transfuse: L("Transfusion", "Transfusion"),
  zap: L("Arc électrique {n}", "Arc {n}"),
  static: L("+1 Charge", "+1 Charge"),
  overload: L("Double tes Charges", "Double your Charges"),
  discharge: L("Décharge {n}", "Discharge {n}"),
  acid: L("Corrosion {n}", "Corrode {n}"),
  dissolve: L("Dissolution", "Dissolve"),
  vanish: L("Voile +{n} Armure", "Veil +{n} Block"),
  ambush: L("Embuscade {n}", "Ambush {n}"),
  resonance: L("Résonance {n}", "Resonance {n}"),
  chord: L("Accord {n}", "Chord {n}"),
  crescendo: L("Timing", "Timing"),
  warp: L("Téléporte un automate", "Teleport an automaton"),
  silence: L("Silence", "Silence"),
  silver: L("Argent {n}", "Silver {n}"),
  moontide: L("Marée lunaire {n}", "Moontide {n}"),
  chill: L("Givre {n}", "Frost {n}"),
  icelance: L("Lance de glace {n}", "Ice lance {n}"),
  eclipse: L("Éclipse", "Eclipse"),
  moonward: L("Garde lunaire {n}", "Moonward {n}"),
  coin: L("Quitte ou double", "Double or nothing"),
  wheel: L("Roue de fortune", "Wheel of fortune"),
  loaded: L("Truque la pièce", "Load the coin"),
  snipe: L("Tir précis {n}", "Snipe {n}"),
  recoil: L("Tir de recul {n}", "Recoil shot {n}"),
  runefire: L("Rune de feu {n}", "Fire rune {n}"),
  runewater: L("Rune d'eau {n}", "Water rune {n}"),
  runeearth: L("Rune de terre {n}", "Earth rune {n}"),
  runeair: L("Rune d'air {n}", "Air rune {n}"),
  bribe: L("Pot-de-vin", "Bribe"),
  wrath: L("Colère {n}", "Wrath {n}"),
  mend: L("Mot soignant {n}", "Mending word {n}"),
  mark: L("Proie {n}", "Prey {n}"),
  trap: L("Pose un piège", "Set a trap"),
  bomb: L("Pose une bombe", "Plant a bomb"),
  bulwark: L("Rempart", "Bulwark"),
  tremor: L("Secousse {n}", "Tremor {n}"),
  waltz: L("Valse {n}", "Waltz {n}"),
  magnet: L("Aimant {n}", "Magnet {n}"),
  ricochet: L("Ricochet {n}", "Ricochet {n}"),
  dice: L("Coup de dés {n}", "Dice roll {n}"),
  hunt: L("Traque {n}", "Hunt {n}"),
  rewind: L("Reflux", "Rewind"),
  breach: L("Brèche", "Breach"),
  breachdmg: L("Brèche {n}", "Breach {n}"),
  breachhits: L("Brèche {n} ×{h}", "Breach {n} ×{h}"),
  syncopate: L("Contretemps", "Syncopation"),
  loot: L("Butin +{n}", "Loot +{n}"),
  salvage: L("Récupération {n}", "Salvage {n}"),
  arsenal: L("Arsenal {n}", "Arsenal {n}"),
  hoard: L("Magot {n}", "Hoard {n}"),
  aftershock: L("Réplique {n}", "Aftershock {n}"),
  exhaust: L("Épuisable", "Exhaust"),
}

function crystalSuffix(v: "heal" | "block" | undefined, lang: Lang): string {
  if (!v) return ""
  return lang === "fr" ? (v === "heal" ? " de soin" : " d'armure") : v === "heal" ? " healing" : " armor"
}

export function summonFace(card: Card, lang: Lang, mods?: Mods): { title: string; lines: string[]; desc: string } | null {
  const e = card.effects.find((x) => x.k === "summon" || x.k === "crystal")
  if (!e) return null
  const hp = lang === "fr" ? "PV" : "HP"
  const extra = card.effects.filter((x) => x !== e).map((x) => effectText(x, lang, mods))
  if (e.k === "summon") {
    const p = e.n + (mods?.automatonPower ?? 0)
    const st = autoStat(e.auto, p, lang)
    const hpLine = `${AUTO[e.auto].hp(p)} ${hp}`
    const statLine = st.charAt(0).toUpperCase() + st.slice(1)
    return { title: autoName(e.auto, lang), lines: [hpLine, ...(statLine === hpLine ? [] : [statLine]), ...extra], desc: AUTO[e.auto].desc[lang].replace(/\{n\}/g, String(p)).replace(/^[^:]+:\s*/, "") }
  }
  if (e.k !== "crystal") return null
  const many = card.target.kind === "arc" ? "3 " : card.target.kind === "nova" ? " " : ""
  const name = (lang === "fr" ? (many ? `${many}Cristaux` : "Cristal") : many ? `${many}Crystals` : "Crystal").trim()
  const burst = e.v === "heal" ? (lang === "fr" ? "Éclat : soin" : "Burst: heal") : e.v === "block" ? (lang === "fr" ? "Éclat : Armure" : "Burst: Block") : lang === "fr" ? "Éclat : dégâts" : "Burst: damage"
  return { title: name, lines: [`${BALANCE.crystalHp} ${hp}`, burst, ...extra], desc: TERRAIN.crystal.desc[lang] }
}

function multWord(x: number, lang: Lang): string {
  const fr = ["", "", "Double", "Triple", "Quadruple", "Quintuple", "Sextuple"]
  const en = ["", "", "Double", "Triple", "Quadruple", "Quintuple", "Sextuple"]
  return (lang === "fr" ? fr : en)[x] ?? (lang === "fr" ? `Multiplie par ${x}` : `Multiply by ${x}`)
}

export function effectText(e: Effect, lang: Lang, mods?: Mods): string {
  switch (e.k) {
    case "crystal":
      return lang === "fr" ? `Crée un Cristal${crystalSuffix(e.v, lang)}` : `Create a${crystalSuffix(e.v, lang)} Crystal`
    case "dmg": {
      const n = e.n + (mods?.attackBonus ?? 0)
      return e.hits ? tr(FX.dmghits, lang, { n, h: e.hits }) : tr(FX.dmg, lang, { n })
    }
    case "block":
      return tr(FX.block, lang, { n: e.n + (mods?.blockBonus ?? 0) })
    case "burn":
      return tr(FX.burn, lang, { n: e.n + (mods?.burnBonus ?? 0) })
    case "tutor":
      return tr(e.n > 1 ? L("Pioche {n} cartes «{t}»", "Draw {n} \"{t}\" cards") : L("Pioche {n} carte «{t}»", "Draw {n} \"{t}\" card"), lang, { n: e.n, t: tagLabel(e.tag, lang) })
    case "summon":
      return tr(L("Invoque {a} ({s})", "Summon {a} ({s})"), lang, { a: autoName(e.auto, lang), s: autoStat(e.auto, e.n + (mods?.automatonPower ?? 0), lang) })
    case "flip":
      return lang === "fr" ? `Pile : ${effectText(e.heads, lang, mods)} · Face : ${effectText(e.tails, lang, mods)}` : `Heads: ${effectText(e.heads, lang, mods)} · Tails: ${effectText(e.tails, lang, mods)}`
    case "inferno":
    case "overload":
      if ((e.x ?? 2) !== 2) return tr(e.k === "inferno" ? L("{m} sa Brûlure", "{m} its Burn") : L("{m} tes Charges", "{m} your Charges"), lang, { m: multWord(e.x ?? 2, lang) })
      return tr(FX[e.k], lang, {})
    default:
      return tr(FX[e.k], lang, "n" in e ? { n: e.n } : {})
  }
}

function flipLines(e: Extract<Effect, { k: "flip" }>, lang: Lang, mods?: Mods): string[] {
  const fr = lang === "fr"
  return [`${fr ? "Pile :" : "Heads:"} ${effectText(e.heads, lang, mods)}`, `${fr ? "Face :" : "Tails:"} ${effectText(e.tails, lang, mods)}`]
}

function breachLine(e: Extract<Effect, { k: "dmg" }>, lang: Lang, mods?: Mods): string {
  const n = e.n + (mods?.attackBonus ?? 0)
  return e.hits ? tr(FX.breachhits, lang, { n, h: e.hits }) : tr(FX.breachdmg, lang, { n })
}

export function cardLines(card: Card, lang: Lang, mods?: Mods): string[] {
  const breach = hasBreach(card) && card.effects.some((e) => e.k === "dmg")
  const effects = breach ? card.effects.filter((e) => e.k !== "breach") : card.effects
  const parts = effects.flatMap((e) => (breach && e.k === "dmg" ? breachLine(e, lang, mods) : e.k === "crystal" && (card.target.kind === "arc" || card.target.kind === "nova") ? tr(card.target.kind === "arc" ? FX.crystalArc : FX.crystalNova, lang, { v: crystalSuffix(e.v, lang) }) : e.k === "flip" ? flipLines(e, lang, mods) : effectText(e, lang, mods)))

  if (card.exhaust && card.tpl !== "consumable") parts.push(tr(FX.exhaust, lang))
  if (card.ghost) parts.push(tr(FX.ghost, lang))
  return parts
}

const ICON_WORDS: Record<Lang, [RegExp, string][]> = {
  fr: [
    [/^Brûlure$/, "burn"],
    [/^Fracture$/, "fracture"],
    [/^Armure$/, "block"],
    [/^Énergie$/, "energy"],
    [/^Puissance$/, "power"],
    [/^Pioche$/, "deck"],
    [/^PV$/, "heart"],
    [/^Soigne$/, "heart"],
    [/^Cristal$|^Cristaux$/, "crystal"],
    [/^Étourdit$/, "stun"],
    [/^Repousse$/, "pushg"],
    [/^Attire$/, "pullg"],
    [/^Inflige$/, "dmg"],
    [/^Envoûtement$/, "charm"],
    [/^Festin$/, "fang"],
    [/^Déplacement$/, "boot"],
    [/^Corruption$/, "corruption"],
    [/^Chaîne$/, "link"],
    [/^Impact$/, "boom"],
    [/^Combustion$/, "fire"],
    [/^Attise$/, "fire"],
    [/^Trou de ver$/, "blink"],
    [/^Invoque$/, "gear"],
    [/^Épuisable$/, "exhaust"],
    [/^Spectrale$/, "ghost"],
    [/^Réplique$/, "ghost"],
    [/^Exécute$/, "skull"],
    [/^tir$/, "shoot"],
    [/^frappe$/, "strike"],
    [/^soin$/, "heart"],
    [/^attire$/, "pullg"],
    [/^repousse$/, "pushg"],
    [/^devant$/, "charge"],
  ],
  en: [
    [/^Burn$/, "burn"],
    [/^Fracture$/, "fracture"],
    [/^Block$/, "block"],
    [/^Energy$/, "energy"],
    [/^Power$/, "power"],
    [/^Draw$/, "deck"],
    [/^HP$/, "heart"],
    [/^Heal$/, "heart"],
    [/^Crystals?$/, "crystal"],
    [/^Stun$/, "stun"],
    [/^Push$/, "pushg"],
    [/^Pull$/, "pullg"],
    [/^Deal$/, "dmg"],
    [/^Thrall$/, "charm"],
    [/^Feast$/, "fang"],
    [/^Move$/, "boot"],
    [/^Corruption$/, "corruption"],
    [/^Chain$/, "link"],
    [/^Impact$/, "boom"],
    [/^Combust$/, "fire"],
    [/^Stoke$/, "fire"],
    [/^Wormhole$/, "blink"],
    [/^Summon$/, "gear"],
    [/^Exhaust$/, "exhaust"],
    [/^Spectral$/, "ghost"],
    [/^Replica$/, "ghost"],
    [/^Execute$/, "skull"],
    [/^shot$/, "shoot"],
    [/^hit$/, "strike"],
    [/^heal$/, "heart"],
    [/^pull$/, "pullg"],
    [/^push$/, "pushg"],
  ],
}

const FILLER: Record<Lang, Set<string>> = {
  fr: new Set(["un", "une", "le", "la", "les", "de", "du", "des", "tous", "toutes", "sur", "à", "aux", "ton", "tes", "sa", "son", "ses", "toi", "crée", "carte", "cartes"]),
  en: new Set(["a", "an", "the", "of", "on", "to", "your", "its", "every", "all", "you", "create", "in", "card", "cards"]),
}

export type LineToken = { t: string } | { icon: string }

export function compactLine(line: string, lang: Lang, icons = true): LineToken[] {
  const out: LineToken[] = []
  for (const raw of line.replace(/\.$/, "").replace(/[()]/g, " ").replace(/,/g, " ").split(/\s+/)) {
    if (!raw) continue
    const m = raw.match(/^([^,.:()]+)([,.:()]*)$/)
    const word = m ? m[1] : raw
    const tail = m ? m[2] : ""
    const hit = icons && ICON_WORDS[lang].find(([re]) => re.test(word))
    if (hit) {
      out.push({ icon: hit[1] })
      if (tail.replace(/[,.]/g, "")) out.push({ t: tail.replace(/[,.]/g, "") })
      continue
    }
    if (FILLER[lang].has(word.toLowerCase())) continue
    out.push({ t: word + tail.replace(/[.]/g, "") })
  }
  return out
}

export function cardText(card: Card, lang: Lang, mods?: Mods): string {
  const parts = cardLines(card, lang, mods).filter((l) => l !== tr(FX.exhaust, lang) && l !== tr(FX.ghost, lang))
  if (!parts.length) parts.push(card.target.kind === "blink" ? (lang === "fr" ? `Téléportation (${targetLabel(card.target, lang)})` : `Teleport (${targetLabel(card.target, lang)})`) : targetLabel(card.target, lang))
  if (card.exhaust && card.tpl !== "consumable") parts.push(tr(FX.exhaust, lang))
  if (card.ghost) parts.push(tr(FX.ghost, lang))
  return parts.join(". ") + "."
}

export const KEYWORDS: Record<string, Loc> = {
  timeout: L("Timeout : la jauge de timing se remplit (une case à la fin de chaque tour ennemi, plus les cartes à horloge) puis se vide. À chaque Timeout, tes automates agissent, les ennemis réajustent leur visée, les mines stellaires explosent, les rayons des pulsars tournent, et certaines reliques et certains boss réagissent.", "Timeout: the timing gauge fills (one cell at the end of every enemy turn, plus cards with a clock) then empties. On every Timeout, your automatons act, enemies re-aim, stellar mines explode, pulsar beams turn, and some relics and bosses react."),
  push: L("Repousse : éloigne la cible de toi. Collision (obstacle, unité, bord) : 2 dégâts. Trou noir : chute mortelle.", "Push: moves the target away from you. Collision (obstacle, unit, edge): 2 damage. Black hole: deadly fall."),
  pull: L("Attire : rapproche la cible de toi, avec les mêmes collisions.", "Pull: draws the target toward you, with the same collisions."),
  block: L("Armure : absorbe les dégâts jusqu'à ton prochain tour.", "Block: absorbs damage until your next turn."),
  burn: L("Brûlure X : X dégâts en fin de tour, puis -1. Contagion : à la fin de chaque tour, un ennemi en feu transmet la moitié de sa Brûlure aux ennemis adjacents (sans dépasser cette moitié).", "Burn X: X damage at end of turn, then -1. Contagion: at the end of each turn, a burning enemy passes half its Burn to adjacent enemies (never above that half)."),
  fracture: L("Fracture X : chaque coup reçu inflige +X. -1 par tour. Désintégration : un ennemi qui meurt fracturé explose et inflige X aux ennemis adjacents.", "Fracture X: every hit taken deals +X. -1 per turn. Disintegration: an enemy that dies fractured explodes, dealing X to adjacent enemies."),
  combust: L("Combustion ×X : consume toute la Brûlure de la cible et inflige X fois cette valeur, tout de suite.", "Combust ×X: consumes all of the target's Burn and deals X times that amount, right now."),
  stoke: L("Attise X : tous les ennemis déjà en feu gagnent X Brûlure.", "Stoke X: every enemy already burning gains X Burn."),
  portal: L("Trou de ver : crée deux trous de ver liés, un sur ta case et un sur la case ciblée. Si le premier s'ouvre sous toi, tu le traverses aussitôt (ça ne compte pas comme un déplacement). Toute unité qui entre dans l'un (en marchant, poussée ou attirée) ressort par l'autre. Une seule paire à toi à la fois.", "Rift: creates two linked wormholes, one on your cell and one on the target cell. Any unit entering one (walking, pushed or pulled) comes out of the other. Only one pair of yours at a time."),
  impact: L("Impact X : à ton arrivée, inflige X à chaque ennemi adjacent.", "Impact X: when you land, deal X to each adjacent enemy."),
  move: L("Déplacement : te déplacer d'une case adjacente sans dépenser d'énergie (touche une case en pointillés). Tu en as 1 par tour ; les bonus s'ajoutent pour ce tour.", "Move: step to an adjacent cell without spending energy (tap a dotted cell). You get 1 per turn; bonuses add to it for this turn."),
  echo: L("Réplique : ajoute à ta main une copie Spectrale de cette carte.", "Replica: adds a Spectral copy of this card to your hand."),
  replay: L("Rejoue : ajoute à ta main une copie Spectrale de la dernière carte jouée ce tour.", "Replay: adds a Spectral copy of the last card played this turn to your hand."),
  ghost: L("Spectrale : coûte 0 et s'épuise après usage ou en fin de tour (compte comme une carte épuisée pour tes reliques).", "Spectral: costs 0 and exhausts after use or at end of turn (counts as an exhausted card for your relics)."),
  charm: L("Envoûtement X : l'ennemi s'en prend à l'ennemi le plus proche au lieu de toi, pour ses X prochaines attaques. Ses intentions changent tout de suite ; s'il ne peut atteindre personne, il se rapproche de ses alliés. Les boss sont immunisés.", "Thrall X: the enemy attacks the nearest enemy instead of you, for its next X attacks. Its intents change right away; if it can't reach anyone, it moves toward its allies. Bosses are immune."),
  feast: L("Festin : chaque ennemi tué par cette carte te donne +1 dégât sur toutes tes attaques jusqu'à la fin du combat.", "Feast: each enemy killed by this card gives you +1 damage on all your attacks until the end of combat."),
  execute: L("Exécute X : tue la cible si elle a X PV ou moins, Armure ignorée.", "Execute X: kills the target if it has X HP or less, ignoring Block."),
  stun: L("Étourdi : saute sa prochaine action.", "Stunned: skips its next action."),
  chain: L("Chaîne +X : ajoute X Puissance à cette carte par carte déjà jouée ce tour. Uniquement sur les cartes qui infligent des dégâts ou donnent de l'Armure.", "Chain +X: adds X Power to this card per card already played this turn. Only on cards that deal damage or grant Block."),
  exhaust: L("Épuisable : retirée du combat après usage.", "Exhaust: removed from the combat after use."),
  lifesteal: L("Vol de vie : soigne la moitié des dégâts infligés.", "Lifesteal: heals half the damage dealt."),
  corrupt: L("Corruption : tous les 10 points, une mutation néfaste.", "Corruption: every 10 points, a harmful mutation."),
  reveal: L("Démasque : un ennemi Voilé montre ses intentions jusqu'à la fin du combat. Sans effet sur un ennemi non Voilé.", "Unmask: a Veiled enemy shows its intents until the end of combat. No effect on non-Veiled enemies."),
  crystal: L("Bastion : obstacle de 6 PV qui bloque tirs et passages. Les attaques l'abîment, une collision le brise net. En éclatant, il libère une puissance égale à ses PV avant le choc : un cristal de dégâts blesse chaque ennemi adjacent, un cristal de soin te soigne de la moitié, un cristal d'armure te donne autant d'Armure.", "Bastion: a 6 HP obstacle that blocks shots and movement. Attacks damage it, a collision shatters it outright. When it bursts it releases power equal to its HP before the hit: a damage crystal hurts each adjacent enemy, a healing crystal heals you for half, an armor crystal gives you that much Block."),
  shatter: L("Brise tous les Cristaux du plateau : chacun projette ses éclats (4 + le bonus) sur les ennemis adjacents. Un ennemi entouré de plusieurs cristaux est touché plusieurs fois.", "Shatters every Crystal on the board: each sprays its shards (4 + the bonus) on adjacent enemies. An enemy next to several crystals is hit several times."),
  voidify: L("Trou noir : toute unité sans antigravité qui y tombe meurt.", "Black hole: any unit without antigravity that falls in dies."),
  ember: L("Brasier : toute unité qui le traverse, s'y arrête, y est poussée ou y finit son tour subit 2 dégâts et Brûlure 2 (sauf les unités en antigravité).", "Pyre: any unit that crosses it, stops on it, is pushed onto it or ends its turn there takes 2 damage and Burn 2 (antigravity units excepted)."),
  blockdmg: L("Inflige des dégâts égaux à ton Armure actuelle.", "Deals damage equal to your current Block."),
  swap: L("Échange : tu prends la place de la cible et inversement.", "Swap: you and the target exchange places."),
  fracturedmg: L("Dégâts multipliés par la Fracture de la cible.", "Damage multiplied by the target's Fracture."),
  activate: L("Surcharge : tes automates agissent immédiatement, en plus de leur action au timeout.", "Overclock: your automatons act right now, on top of their timeout action."),
  repair: L("Réparation : rend des PV à tous tes automates.", "Repair: restores HP to all your automatons."),
  weaken: L("Affaiblit X : réduit de X les dégâts de la prochaine attaque annoncée de la cible.", "Weaken X: reduces the target's next telegraphed attack by X damage."),
  spikes: L("Épines X : chaque ennemi qui te frappe au corps à corps subit X dégâts. Diminue de 1 au début de chaque tour.", "Spikes X: every enemy that hits you in melee takes X damage. Decreases by 1 at the start of each turn."),
  plunder: L("Pille X : gagne X éclats par ennemi touché.", "Plunder X: gain X shards per enemy hit."),
  decay: L("Décomposition : applique de la Fracture à tous les ennemis du plateau.", "Decay: applies Fracture to every enemy on the board."),
  overclock: L("Calibrage : tous tes automates gagnent définitivement de la puissance.", "Tune-up: all your automatons permanently gain power."),
  inferno: L("Fournaise : la Brûlure de la cible est doublée.", "Inferno: the target's Burn is doubled."),
  flood: L("Inondation : les cases de sol deviennent de l'eau. Une unité sur l'eau subit +1 dégât par coup et glisse d'une case de plus quand on la pousse.", "Flood: floor cells become water. A unit on water takes +1 damage per hit and slides one extra cell when pushed."),
  drown: L("Noyade X : X dégâts, doublés si la cible est sur l'eau.", "Drown X: X damage, doubled if the target stands on water."),
  undertow: L("Ressac X : attire tous les ennemis de X cases vers toi.", "Undertow X: pulls every enemy X cells toward you."),
  sow: L("Graine : pousse d'un cran à la fin de chacun de tes tours. Au 3e cran, elle éclot : 4 dégâts aux ennemis sur sa case et autour, et te soigne si tu es à côté.", "Seed: grows one step at the end of each of your turns. At step 3 it blooms: 4 damage to enemies on and around it, and heals you if you are next to it."),
  nurture: L("Arrosage X : toutes tes graines poussent de X crans.", "Water X: all your seeds grow X steps."),
  harvest: L("Récolte : toutes tes graines éclosent tout de suite, avec +X dégâts.", "Harvest: all your seeds bloom right now, with +X damage."),
  root: L("Enraciné : l'ennemi ne peut pas se déplacer à son prochain tour (sauf les gardiens).", "Rooted: the enemy cannot move on its next turn (guardians excepted)."),
  bleed: L("Saignement X : l'ennemi perd X PV à chaque fois qu'il se déplace ou est déplacé (poussée, attraction…). -1 par tour.", "Bleed X: the enemy loses X HP every time it moves or is moved (push, pull…). -1 per turn."),
  frenzy: L("Frénésie X : X dégâts, +1 par tranche de 5 PV qui te manquent.", "Frenzy X: X damage, +1 per 5 HP you are missing."),
  transfuse: L("Transfusion : ton Armure actuelle devient des PV.", "Transfusion: your current Block becomes HP."),
  zap: L("Arc électrique X : si cette attaque déclenche une Surcharge, la Chaîne d'éclairs se propage à X case(s) de plus (un ennemi à 1+X cases d'un ennemi touché est touché aussi).", "Arc X: if this attack triggers an Overcharge, the Chain lightning spreads X more cell(s) (an enemy within 1+X cells of a hit enemy is hit too)."),
  static: L("Charge : chaque carte Tonnerre jouée ajoute 1 Charge. À 3 Charges, n'importe quelle carte qui blesse déclenche une Surcharge (-3 Charges) : une Chaîne d'éclairs part de ses cibles et des ennemis collés à toi, puis se propage à chaque ennemi collé à un ennemi touché ; 4 dégâts à chacun, tous en même temps.", "Charge: every Thunder card played adds 1 Charge. At 3 Charges, any damaging card triggers an Overcharge (-3 Charges): a Chain lightning starts from its targets and enemies next to you, then spreads to every enemy next to an enemy already hit; 4 damage each, all at once."),
  overload: L("Survoltage : double tes Charges (+1 au minimum).", "Overload: doubles your Charges (at least +1)."),
  discharge: L("Décharge X : X dégâts par Charge, puis vide tes Charges.", "Discharge X: X damage per Charge, then empties your Charges."),
  acid: L("Corrosion X : retire l'Armure de l'ennemi ; pendant X tours il ne peut plus gagner d'Armure ni être soigné, et ses collisions lui font double dégâts.", "Corrode X: strips the enemy's Block; for X turns it cannot gain Block or be healed, and collisions deal it double damage."),
  dissolve: L("Dissolution : retire l'Armure de la cible et lui inflige le double en dégâts.", "Dissolve: strips the target's Block and deals twice that as damage."),
  vanish: L("Voile : jusqu'à ton prochain tour, les ennemis préparent leurs attaques sur ta dernière position connue. Bouge pour les esquiver.", "Veil: until your next turn, enemies plan their attacks on your last known position. Move to dodge them."),
  ambush: L("Embuscade X : X dégâts, +50 % si tu es Voilé.", "Ambush X: X damage, +50% if you are Veiled."),
  resonance: L("Jauge de timing : elle gagne une case à la fin de chaque tour ennemi et avec les cartes à horloge ; pleine (3 cases), les ennemis réajustent leurs attaques et elle se vide. Résonance X : X dégâts, +2 par case remplie.", "Timing gauge: it gains one cell at the end of every enemy turn and with cards with a clock; when full (3 cells), enemies re-aim their attacks and it empties. Resonance X: X damage, +2 per filled cell."),
  chord: L("Accord X : X Armure, +2 par case remplie de la jauge de timing.", "Chord X: X Block, +2 per filled cell of the timing gauge."),
  warp: L("Téléportation : l'automate le plus proche de la case ciblée s'y téléporte.", "Teleport: the automaton closest to the target cell teleports there."),
  crescendo: L("Timing : remplit une case de la jauge de timing sans bouger (peut déclencher le timeout et le réajustement ennemi).", "Timing: fills one cell of the timing gauge without moving (may trigger the timeout and the enemy re-aim)."),
  forgetick: L("Cadence mécanique : effet d'horloge sur tes cartes de Ménagerie, qui remplit une case de la jauge de timing (peut déclencher le timeout et faire agir tes automates).", "Mechanical cadence: clock effect on your Menagerie cards, filling one cell of the timing gauge (may trigger the timeout and make your automatons act)."),
  silence: L("Silence : étourdit tous les ennemis adjacents et vide ta jauge de timing.", "Silence: stuns every adjacent enemy and empties your timing gauge."),
  silver: L("Phases de la lune : nouvelle, croissante, pleine, décroissante, une par tour. Argent X : X dégâts, doublés à la pleine lune.", "Moon phases: new, waxing, full, waning, one per turn. Silver X: X damage, doubled at full moon."),
  chill: L("Givre X : ajoute X Givre. À 3 Givre, l'ennemi est gelé et passe son tour.", "Frost X: adds X Frost. At 3 Frost, the enemy freezes and skips its turn."),
  icelance: L("Lance de glace X : X dégâts, doublés sur un ennemi gelé.", "Ice lance X: X damage, doubled against a frozen enemy."),
  moontide: L("Marée lunaire X : repousse de X à la lune croissante ou pleine, attire de X à la nouvelle lune ou décroissante.", "Moontide X: pushes X at waxing or full moon, pulls X at new or waning moon."),
  eclipse: L("Éclipse : passe à la nouvelle lune et annule les tirs, bombardements et malédictions ennemis prévus.", "Eclipse: jumps to the new moon and cancels the enemies' planned shots, lobs and curses."),
  moonward: L("Garde lunaire X : X Armure, doublée à la nouvelle lune.", "Moonward X: X Block, doubled at new moon."),
  coin: L("Quitte ou double : après l'attaque, lance une pièce. Pile : l'attaque frappe une seconde fois. Face : la carte te rend son coût en Énergie.", "Double or nothing: after the attack, flip a coin. Heads: the attack strikes a second time. Tails: the card refunds its Energy cost."),
  flip: L("Pile ou face : lance une pièce. Pile déclenche le premier effet, face le second.", "Heads or tails: flip a coin. Heads triggers the first effect, tails the second."),
  wheel: L("Roue de fortune : au hasard, +2 Énergie, pioche 2, +10 Armure ou 8 dégâts à un ennemi.", "Wheel of fortune: at random, +2 Energy, draw 2, +10 Block or 8 damage to an enemy."),
  loaded: L("Pièce truquée : ton prochain lancer de pièce (Pile ou face, Quitte ou double…) tombe forcément sur pile.", "Loaded coin: your next coin flip (Heads or tails, Double or nothing…) is guaranteed heads."),
  snipe: L("Tir précis X : X dégâts, +1 par case de distance.", "Snipe X: X damage, +1 per cell of distance."),
  recoil: L("Tir de recul X : X dégâts et +1 déplacement.", "Recoil shot X: X damage and +1 move."),
  runefire: L("Runes : chaque carte Rune grave son élément (feu, eau, terre, air). Les 4 éléments dans un tour déclenchent une Quintessence : 5 dégâts à tous les ennemis et pioche 1. Rune de feu : dégâts, Brûlure 2 et embrase le sol sous la cible.", "Runes: every Rune card engraves its element (fire, water, earth, air). All 4 in one turn trigger a Quintessence: 5 damage to every enemy and draw 1. Fire rune: damage, Burn 2 and sets the ground under the target ablaze."),
  runewater: L("Rune d'eau : dégâts, te soigne de 2 et inonde la case de la cible.", "Water rune: damage, heals you for 2 and floods the target's cell."),
  runeearth: L("Rune de terre : Armure et enracine les ennemis au contact.", "Earth rune: Block and roots adjacent enemies."),
  runeair: L("Rune d'air : dégâts et repousse de 1.", "Air rune: damage and pushes 1."),
  bribe: L("Pot-de-vin : dépense 20 éclats, la cible passe son prochain tour.", "Bribe: spend 20 shards, the target skips its next turn."),
  wrath: L("Colère X : X dégâts, +3 à chaque fois que tu joues une Colère dans ce combat.", "Wrath X: X damage, +3 every time you play a Wrath this combat."),
  mend: L("Mot soignant X : te soigne de X ainsi que tous tes alliés.", "Mending word X: heals you and all your allies for X."),
  mark: L("Proie X : la cible subit +X à chaque coup, jusqu'à la fin du combat.", "Prey X: the target takes +X from every hit, until the end of the combat."),
  trap: L("Piège : invisible pour les ennemis. Un ennemi qui y passe ou y est poussé subit 6 dégâts et reste enraciné un tour.", "Trap: invisible to enemies. An enemy that walks or is pushed onto it takes 6 damage and is rooted for a turn."),
  bomb: L("Bombe : explose à la fin de ton 2e tour : 6 dégâts à toutes les unités autour, toi compris.", "Bomb: explodes at the end of your 2nd turn: 6 damage to every unit around, you included."),
  tremor: L("Secousse X : X dégâts et Fracture 1 à chaque ennemi touché.", "Tremor X: X damage and Fracture 1 to every enemy hit."),
  waltz: L("Valse X : les ennemis autour de toi tournent d'une case autour de toi (ils peuvent percuter un obstacle ou tomber), puis subissent X dégâts, +2 par case remplie de ta jauge de timing.", "Waltz X: enemies around you turn one cell around you (they may collide or fall), then take X damage, +2 per filled cell of your timing gauge."),
  magnet: L("Aimant X : attire d'une case vers le point visé les ennemis à 2 ou 3 cases, puis inflige X dégâts à tout ce qui est au point visé et juste autour.", "Magnet X: pulls enemies 2 or 3 cells away one cell toward the target point, then deals X damage to everything on and right around it."),
  ricochet: L("Ricochet X : X dégâts. Pile : rebondit sur l'ennemi le plus proche (2 cases) et recommence, jusqu'à 4 rebonds.", "Ricochet X: X damage. Heads: bounces to the nearest enemy (2 cells) and repeats, up to 4 bounces."),
  dice: L("Coup de dés X : repousse de X. Pile : repousse de 3×X à la place.", "Dice roll X: pushes X. Heads: pushes 3×X instead."),
  hunt: L("Traque X : X dégâts, doublés si la cible n'a aucun autre ennemi au contact.", "Hunt X: X damage, doubled if the target has no other enemy next to it."),
  rewind: L("Reflux : te ramène à la case où tu as commencé le tour.", "Rewind: brings you back to the cell where you started the turn."),
  breach: L("Brèche : les dégâts de cette attaque ignorent l'Armure et les boucliers.", "Breach: this attack's damage ignores Block and shields."),
  loot: L("Butin +X : chaque ennemi tué par cette carte lâche X ressource(s) de plus.", "Loot +X: every enemy killed by this card drops X more resource(s)."),
  salvage: L("Récupération X : gagne X ressource(s) au hasard (ajoutées au butin du combat).", "Salvage X: gain X random resource(s) (added to the combat's loot)."),
  arsenal: L("Arsenal X : X dégâts, +2 par objet clé dans ton inventaire.", "Arsenal X: X damage, +2 per key item in your inventory."),
  hoard: L("Magot X : X dégâts, +3 par palier de 50 éclats possédés (50, 100, 150…).", "Hoard X: X damage, +3 per tier of 50 shards owned (50, 100, 150…)."),
  syncopate: L("Contretemps : vide ta jauge de timing ; par case vidée, 3 Armure, et +1 déplacement si elle n'était pas vide.", "Syncopation: empties your timing gauge; 3 Block per cell emptied, and +1 move if it was not empty."),
  aftershock: L("Réplique X : X dégâts aux ennemis juste autour de la zone touchée.", "Aftershock X: X damage to enemies right around the area hit."),
  bulwark: L("Rempart : ton Armure n'est pas remise à zéro au début de ton prochain tour.", "Bulwark: your Block is not reset at the start of your next turn."),
  bossKit: L("Gardien : gagne {c} Armure à la fin de chaque tour ennemi. Après un étourdissement, il est Tenace (immunisé) pendant 3 tours. Ne tombe jamais dans le vide. Phase 2 (sous la moitié de ses PV) : +2 aux attaques et appelle 1 renfort. Seul sur le plateau, il enrage : +1 aux attaques à chaque tour (max +2).", "Guardian: gains {c} Block at the end of every enemy turn. After being stunned, it is Tenacious (immune) for 3 turns. Never falls into the void. Phase 2 (below half HP): +2 to attacks and calls 1 reinforcement. Alone on the board, it rages: +1 to attacks every turn (max +2)."),
  automaton: L("Automate : allié qui agit seul à chaque timeout du timing (quand la jauge se remplit). Maximum 6 : le plus ancien disparaît. Il bloque les ennemis (toi, tu échanges ta place avec lui en te déplaçant), peut être repoussé, tomber dans le vide ou être détruit. Il ne subit pas tes attaques, mais tes poussées le déplacent.", "Automaton: an ally that acts on its own on each timing timeout (when the gauge fills). Max 6: the oldest vanishes. It blocks enemies (you swap places with it when you move), can be pushed, fall into the void or be destroyed. Your attacks don't hurt it, but your pushes move it."),
  tutor: L("Pioche ciblée : cherche dans ta pioche, puis dans ta défausse, une carte de ce type (titre, effet ou lignée). S'il n'y en a aucune, pioche une carte normale.", "Targeted draw: searches your draw pile, then your discard, for a card of that type (title, effect or lineage). If there is none, draws a normal card."),
  empower: L("Puissance X : ta prochaine carte qui inflige des dégâts ou donne de l'Armure gagne +X (sur chaque coup). Se cumule, dure jusqu'à utilisation.", "Power X: your next card that deals damage or grants Block gets +X (on every hit). Stacks, lasts until used."),
  self: L("Soi : s'applique à toi.", "Self: applies to you."),
  adjacent: L("Adjacent : une case à côté de toi.", "Adjacent: a cell next to you."),
  line: L("Ligne : projectile en ligne droite, aussi en diagonale entre deux directions, touche la première chose.", "Line: straight projectile, also diagonally between two directions, hits the first thing."),
  ranged: L("Portée : cible à distance, ligne de vue requise.", "Range: distant target, line of sight required."),
  arc: L("Arc : les 3 cases devant toi.", "Arc: the 3 cells in front of you."),
  beam: L("Rayon : traverse toutes les unités en ligne droite, aussi en diagonale entre deux directions, arrêté par les planètes.", "Beam: pierces every unit in a straight line, also diagonally between two directions, stopped by rocks."),
  nova: L("Nova : les 6 cases autour de toi.", "Nova: the 6 cells around you."),
  cell: L("Zone : une case à distance, sans ligne de vue. « r1 » : touche aussi les 6 cases autour.", "Area: a distant cell, no line of sight needed. \"r1\": also hits the 6 surrounding cells."),
  blink: L("Saut : téléportation vers une case libre.", "Blink: teleport to a free cell."),
  dash: L("Ruée : tu fonces en ligne droite et frappes ce qui t'arrête.", "Rush: dash in a straight line and hit whatever stops you."),
}

export function cardKeywords(card: Card): string[] {
  const out = new Set<string>([card.target.kind])
  for (const e of card.effects) if (KEYWORDS[e.k]) out.add(e.k)
  for (const e of card.effects) if (e.k === "summon") out.add("automaton")
  if (card.effects.some((e) => e.k === "push" || e.k === "pull" || e.k === "dmg")) out.add("push")
  if (!card.effects.some((e) => e.k === "push")) out.delete("push")
  if (card.exhaust && card.tpl !== "consumable") out.add("exhaust")
  if (card.ghost || card.effects.some((e) => e.k === "echo" || e.k === "replay")) out.add("ghost")
  return [...out]
}

export const FX_NAME: Record<string, Loc> = {
  dmg: L("Dégâts", "Damage"),
  block: L("Armure", "Block"),
  draw: L("Pioche", "Draw"),
  move: L("Déplacement", "Move"),
  tutor: L("Pioche ciblée", "Targeted draw"),
  empower: L("Puissance", "Power"),
  push: L("Repousse", "Push"),
  pull: L("Attire", "Pull"),
  voidify: L("Crée un Trou noir", "Create a Black hole"),
  burn: L("Brûlure", "Burn"),
  ember: L("Embrase le sol (Brasier)", "Set ground ablaze (Pyre)"),
  combust: L("Combustion", "Combust"),
  stoke: L("Attise", "Stoke"),
  crystal: L("Crée des Cristaux", "Create Crystals"),
  blockdmg: L("Inflige ton Armure", "Deal your Block"),
  shatter: L("Brise les Cristaux", "Shatter Crystals"),
  blink: L("Téléportation", "Teleport"),
  swap: L("Échange de place", "Swap places"),
  dash: L("Ruée", "Rush"),
  portal: L("Ouvre un Trou de ver", "Open a Wormhole"),
  impact: L("Impact à l'arrivée", "Landing Impact"),
  fracture: L("Fracture", "Fracture"),
  multihit: L("Frappes multiples", "Multiple hits"),
  fracturedmg: L("Dégâts × Fracture", "Damage × Fracture"),
  chain: L("Chaîne", "Chain"),
  echo: L("Réplique", "Replica"),
  replay: L("Rejoue la carte précédente", "Replay the previous card"),
  "summon:turret": L("Invoque une Tourelle", "Summon a Turret"),
  "summon:drone": L("Invoque un Drone", "Summon a Drone"),
  "summon:decoy": L("Invoque un Leurre", "Summon a Decoy"),
  "summon:grapple": L("Invoque un Grappin", "Summon a Grapple"),
  "summon:repulsor": L("Invoque un Répulseur", "Summon a Repulsor"),
  "summon:aegis": L("Invoque une Égide", "Summon an Aegis"),
  "summon:mender": L("Invoque un Soigneur", "Summon a Mender"),
  "summon:seismic": L("Invoque un Sismique", "Summon a Seismic"),
  activate: L("Surcharge des automates", "Overclock automatons"),
  repair: L("Réparation des automates", "Repair automatons"),
  weaken: L("Affaiblissement", "Weaken"),
  spikes: L("Épines", "Spikes"),
  plunder: L("Pillage", "Plunder"),
  decay: L("Décomposition", "Decay"),
  overclock: L("Calibrage des automates", "Automaton tune-up"),
  inferno: L("Fournaise", "Inferno"),
  flood: L("Inondation", "Flood"),
  drown: L("Noyade", "Drown"),
  undertow: L("Ressac", "Undertow"),
  sow: L("Semis", "Sow"),
  nurture: L("Arrosage", "Water"),
  harvest: L("Récolte", "Harvest"),
  root: L("Racines", "Roots"),
  bleed: L("Saignement", "Bleed"),
  frenzy: L("Frénésie", "Frenzy"),
  transfuse: L("Transfusion", "Transfusion"),
  zap: L("Arc électrique", "Arc"),
  static: L("Charge statique", "Static charge"),
  overload: L("Survoltage", "Overload"),
  discharge: L("Décharge", "Discharge"),
  acid: L("Corrosion", "Corrode"),
  dissolve: L("Dissolution", "Dissolve"),
  vanish: L("Voile", "Veil"),
  ambush: L("Embuscade", "Ambush"),
  resonance: L("Résonance", "Resonance"),
  chord: L("Accord", "Chord"),
  crescendo: L("Timing", "Timing"),
  warp: L("Téléportation d'automate", "Automaton teleport"),
  forgetick: L("Cadence mécanique", "Mechanical cadence"),
  silence: L("Silence", "Silence"),
  silver: L("Argent", "Silver"),
  moontide: L("Marée lunaire", "Moontide"),
  chill: L("Givre", "Frost"),
  icelance: L("Lance de glace", "Ice lance"),
  eclipse: L("Éclipse", "Eclipse"),
  moonward: L("Garde lunaire", "Moonward"),
  bloodlet: L("Saignée", "Bloodletting"),
  coin: L("Quitte ou double", "Double or nothing"),
  flip: L("Pile ou face", "Heads or tails"),
  wheel: L("Roue de fortune", "Wheel of fortune"),
  loaded: L("Pièce truquée", "Loaded coin"),
  snipe: L("Tir précis", "Snipe"),
  pierce: L("Flèche perçante", "Piercing arrow"),
  recoil: L("Tir de recul", "Recoil shot"),
  runefire: L("Rune de feu", "Fire rune"),
  runewater: L("Rune d'eau", "Water rune"),
  runeearth: L("Rune de terre", "Earth rune"),
  runeair: L("Rune d'air", "Air rune"),
  bribe: L("Pot-de-vin", "Bribe"),
  wrath: L("Colère", "Wrath"),
  mend: L("Mot soignant", "Mending word"),
  mark: L("Proie", "Prey"),
  trap: L("Piège", "Trap"),
  bomb: L("Bombe", "Bomb"),
  bulwark: L("Rempart", "Bulwark"),
  tremor: L("Secousse", "Tremor"),
  waltz: L("Valse", "Waltz"),
  magnet: L("Aimant", "Magnet"),
  ricochet: L("Ricochet", "Ricochet"),
  dice: L("Coup de dés", "Dice roll"),
  hunt: L("Traque", "Hunt"),
  rewind: L("Reflux", "Rewind"),
  breach: L("Brèche", "Breach"),
  syncopate: L("Contretemps", "Syncopation"),
  loot: L("Butin", "Loot"),
  salvage: L("Récupération", "Salvage"),
  arsenal: L("Arsenal", "Arsenal"),
  hoard: L("Magot", "Hoard"),
  aftershock: L("Réplique sismique", "Aftershock"),
  quake: L("Onde de choc", "Shockwave"),
  frost: L("Trait de givre", "Frost bolt"),
  blizzard: L("Blizzard", "Blizzard"),
  shockwave: L("Rayon sismique", "Seismic beam"),
  wave: L("Vague", "Wave"),
  shadowstep: L("Pas de l'ombre", "Shadowstep"),
  stun: L("Étourdit", "Stun"),
  reveal: L("Démasque", "Unmask"),
  energy: L("Énergie", "Energy"),
  charm: L("Envoûtement", "Thrall"),
  lifesteal: L("Vol de vie", "Lifesteal"),
  selfdmg: L("Sacrifice de PV", "HP sacrifice"),
  corrupt: L("Corruption", "Corruption"),
  feast: L("Festin", "Feast"),
  execute: L("Exécution", "Execute"),
}

export const ASPECT_PERK: Record<string, Loc> = {
  void: L("Atout Gravité : tes poussées et attractions déplacent d'une case de plus, et le vide ne te fait jamais tomber.", "Gravity perk: your pushes and pulls move one cell further, and the void never makes you fall."),
  ember: L("Atout Fournaise : la Brûlure des ennemis leur inflige +1 à chaque tour, et tu es immunisé à la Brûlure et aux Brasiers.", "Furnace perk: enemy Burn deals +1 each turn, and you are immune to Burn and Pyres."),
  crystal: L("Atout Croissance : tes cristaux gagnent 1 PV à la fin de chacun de tes tours, et tu ne perds que la moitié de ton Armure entre deux tours.", "Growth perk: your crystals gain 1 HP at the end of each of your turns, and you only lose half your Block between turns."),
  entropy: L("Atout Usure : la Fracture des ennemis ne diminue plus à la fin de leur tour.", "Wear perk: enemy Fracture no longer decreases at the end of their turn."),
  forge: L("Atout Ingénieur : tes automates agissent dès leur invocation, ont +1 de puissance et +3 PV.", "Engineer perk: your automatons act as soon as they are summoned, have +1 power and +3 HP."),
  echo: L("Atout Résonance : la 3e carte que tu joues chaque tour se répète (copie Spectrale).", "Resonance perk: the 3rd card you play each turn repeats (Spectral copy)."),
  eye: L("Atout Clairvoyance : tes étourdissements durent 2 tours, et les ennemis Voilés te sont toujours révélés.", "Clairvoyance perk: your stuns last 2 turns, and Veiled enemies are always revealed to you."),
  tide: L("Atout Houle : l'eau ne te gêne pas, et un ennemi sur l'eau qui percute un obstacle subit +2 dégâts de collision.", "Swell perk: water never hinders you, and an enemy on water that collides takes +2 collision damage."),
  sap: L("Atout Floraison : tes graines naissent déjà à moitié poussées, et leur éclosion te soigne de 5 au lieu de 2.", "Blossom perk: your seeds start half-grown, and their bloom heals you for 5 instead of 2."),
  blood: L("Atout Pacte : chaque PV que tu perds pendant ton tour te donne 1 Armure (10 max par tour).", "Pact perk: every HP you lose during your turn grants 1 Block (10 max per turn)."),
  thunder: L("Atout Orage : tu commences chaque combat avec 2 Charges et gagnes 1 Charge à chaque tour.", "Storm perk: you start every combat with 2 Charges and gain 1 Charge each turn."),
  rust: L("Atout Oxyde : chaque point d'Armure que tu retires à un ennemi (coups, Corrosion, Dissolution) te revient en Armure, et tes coups infligent +2 aux ennemis Corrodés.", "Oxide perk: every point of Block you strip from an enemy (hits, Corrode, Dissolve) comes back to you as Block, and your hits deal +2 to Corroded enemies."),
  shadow: L("Atout Furtivité : tant que tu es Voilé, tes attaques infligent +2.", "Stealth perk: while you are Veiled, your attacks deal +2."),
  choir: L("Atout Cadence : ta jauge de timing a une case de plus, et chaque fois qu'elle se remplit tu gagnes +1 Énergie et pioches 1 carte.", "Cadence perk: your timing gauge has one more cell, and every time it fills you gain +1 Energy and draw 1 card."),
  moon: L("Atout Lunaison : chaque combat commence à la pleine lune.", "Lunation perk: every combat starts at full moon."),
  chance: L("Atout Veine : une fois par tour, un pile ou face perdu est relancé. Événements : +20 % de chances d'issue favorable.", "Luck perk: once per turn, a lost coin flip is flipped again. Events: +20% chance of a favorable outcome."),
  aim: L("Atout Œil de lynx : tes coups au-delà de 3 cases infligent +1 par case supplémentaire.", "Hawkeye perk: your hits beyond 3 cells deal +1 per extra cell."),
  rune: L("Atout Arcane : la Quintessence ne demande que 3 éléments différents.", "Arcane perk: Quintessence needs only 3 different elements."),
  quake: L("Atout Épicentre : tes cartes de zone (arc, nova, rayon, explosion) infligent +1 dégât par ennemi dans la zone, +1. Une carte de zone qui n'inflige pas de dégâts te donne autant de Puissance.", "Epicenter perk: your area cards (arc, nova, beam, blast) deal +1 damage per enemy in the area, +1. An area card that deals no damage grants that much Power instead."),
  frost: L("Atout Hiver : 2 Givre suffisent pour geler, et un ennemi gelé subit 4 dégâts perçants.", "Winter perk: 2 Frost are enough to freeze, and a frozen enemy takes 4 piercing damage."),
  hunger: L("Atout Vorace : chaque ennemi tué te donne +1 Festin (+1 dégât à toutes tes attaques ce combat) et te soigne de 2. Tout ce qui se paie en éclats coûte 30 % de moins.", "Voracious perk: each enemy killed grants +1 Feast (+1 damage to all your attacks this combat) and heals you for 2. Everything paid in shards costs 30% less."),
}

export const ASPECT_DESC: Record<string, Loc> = {
  void: L("Gravité : maîtriser l'espace. Pousse, attire, téléporte-toi et ouvre des trous de ver pour jeter les ennemis dans le vide, contre les obstacles ou dans les tirs de leurs alliés.", "Gravity: master space. Push, pull, teleport and open wormholes to throw enemies into the void, against obstacles or into their allies' shots."),
  ember: L("Braise : le feu qui se propage. Applique la Brûlure, embrase le sol (un ennemi poussé sur un Brasier prend feu) et la Contagion fait passer la moitié de la Brûlure à ses voisins à chaque fin de tour. Attise les flammes, puis consume-les d'un coup avec la Combustion.", "Ember: fire that spreads. Applies Burn, sets the ground ablaze (an enemy pushed onto a Pyre catches fire) and Contagion passes half the Burn to neighbours at the end of every turn. Stoke the flames, then consume them at once with Combust."),
  crystal: L("Bastion : défense qui devient attaque. Beaucoup d'Armure, des dégâts égaux à ton Armure, et des cristaux qui explosent en éclats : pose-les au contact des ennemis, pousse-les dedans ou fais-les tous détoner.", "Bastion: defense that turns into offense. Lots of Block, damage equal to your Block, and crystals that burst into shards: plant them next to enemies, push enemies into them or detonate them all."),
  entropy: L("Fêlure : réactions en chaîne. Applique la Fracture (+X dégâts subis par coup) sur des groupes, puis tue un ennemi fracturé : il se Désintègre et blesse ses voisins, qui peuvent exploser à leur tour.", "Fissure: chain reactions. Apply Fracture (+X damage taken per hit) to groups, then kill a fractured enemy: it Disintegrates and hurts its neighbours, who may explode in turn."),
  echo: L("Écho : jouer deux fois. Les Répliques ajoutent des copies Spectrales gratuites à ta main, d'autres cartes rejouent la précédente, et la Chaîne ajoute X Puissance par carte déjà jouée ce tour. Plus tu joues de cartes, plus tout s'emballe. Le Reflux te ramène où tu as commencé le tour : fonce, frappe, reviens.", "Echo: play it twice. Replicas add free Spectral copies to your hand, other cards replay the previous one, and Chain adds X Power per card already played this turn. The more you play, the faster it snowballs. Rewind brings you back where you started the turn: dive in, strike, get out."),
  eye: L("Emprise : manipuler l'ennemi. L'Envoûtement retourne un ennemi contre ses alliés et ses intentions changent sous tes yeux. Pioche, Énergie, Étourdissement et Démasque complètent le contrôle.", "Dominion: manipulate the enemy. Thrall turns an enemy against its allies and you see its intents change. Draw, Energy, Stun and Unmask round out the control."),
  hunger: L("Avidité : grandir en dévorant. Les cartes Festin rendent toutes tes attaques plus fortes à chaque ennemi tué, l'Exécution achève les blessés quelle que soit leur Armure, la Traque double ses dégâts sur une proie isolée, et les cartes les plus puissantes coûtent des PV ou de la Corruption. Avidité vit aussi de ses richesses : Butin, Récupération, Arsenal (objets clés) et Magot (paliers d'éclats).", "Greed: grow by devouring. Feast cards make all your attacks stronger with each enemy killed, Execute finishes the wounded regardless of Block, Hunt doubles its damage on isolated prey, and the strongest cards cost HP or Corruption. Greed also feeds on its riches: Loot, Salvage, Arsenal (key items) and Hoard (shard tiers)."),
  forge: L("Ménagerie : invoquer des automates qui agissent seuls à chaque timeout du timing, et cartes qui font avancer la jauge. Tourelles, grappins, répulseurs, sismiques, boucliers, soigneurs, drones et leurres qui détournent les coups. Ils occupent le terrain et peuvent être repoussés ou détruits.", "Menagerie: summon automatons that act on their own on each timing timeout, and cards that advance the gauge. Turrets, grapples, repulsors, seismics, shields, menders, drones and decoys that draw fire. They hold ground and can be pushed or destroyed."),
  tide: L("Marée : inonder le plateau. L'eau rend les ennemis plus fragiles et les fait glisser plus loin quand on les pousse ; Noyade, Ressac et Vague en profitent.", "Tide: flood the board. Water makes enemies frailer and slide further when pushed; Drown, Undertow and Wave exploit it."),
  sap: L("Sève : semer et attendre. Les graines poussent à chaque tour et éclosent en blessant tout autour ; Arrosage et Récolte accélèrent, les Racines clouent l'ennemi au sol.", "Sap: sow and wait. Seeds grow each turn and bloom, hurting everything around; Water and Harvest speed it up, Roots pin enemies down."),
  blood: L("Sang : payer de sa vie. Des attaques qui coûtent des PV, le Saignement qui punit chaque pas (même forcé), la Frénésie qui grandit avec tes blessures et la Transfusion pour récupérer.", "Blood: pay with your life. Attacks that cost HP, Bleed that punishes every step (even forced ones), Frenzy that grows with your wounds and Transfusion to recover."),
  thunder: L("Tonnerre : accumuler des Charges. Chaque carte Tonnerre en ajoute ; à 3, ta prochaine attaque, quelle qu'elle soit, déclenche une Chaîne d'éclairs à travers les ennemis groupés. l'Arc électrique étend la portée de la Surcharge, Survoltage et Décharge jouent avec les Charges, l'Aimant regroupe les ennemis, et l'eau électrifiée étourdit (Électrocution).", "Thunder: build up Charges. Every Thunder card adds one; at 3, your next attack, whatever it is, sets off a Chain lightning through grouped enemies. Arc extends the Overcharge's reach, Overload and Discharge play with Charges, Magnet gathers enemies, and electrified water stuns (Electrocution)."),
  rust: L("Rouille : briser les défenses. La Corrosion arrache l'Armure ennemie et empêche toute protection ou soin ; la Dissolution retourne l'Armure contre son porteur. Un ennemi corrodé qui percute un obstacle subit double dégâts.", "Rust: break defenses. Corrode strips enemy Block and prevents any protection or healing; Dissolve turns Block against its wearer. A corroded enemy that collides takes double damage."),
  shadow: L("Ombre : disparaître. Sous le Voile, les ennemis visent ta dernière position connue ; bouge, puis frappe en Embuscade pour +50 % de dégâts.", "Shadow: disappear. Under the Veil, enemies aim at your last known position; move, then strike from Ambush for +50% damage."),
  choir: L("Tempo : jouer avec la jauge de timing. Les cartes à horloge la remplissent ; pleine, elle déclenche le Timeout et se vide. Tes cartes gagnent en force avec la jauge, et d'autres la remplissent ou la vident pour choisir le bon moment.", "Tempo: play with the timing gauge. Cards with a clock fill it; when full, it triggers Timeout and empties. Your cards grow stronger with the gauge, and others fill or empty it so you pick the right moment."),
  moon: L("Lune : suivre les phases. Chaque tour change la lune ; l'Argent frappe double à la pleine lune, la Garde double à la nouvelle, et l'Éclipse annule les tirs ennemis.", "Moon: follow the phases. Each turn changes the moon; Silver hits double at full moon, Moonward doubles at new moon, and Eclipse cancels enemy shots."),
  chance: L("Hasard : tenter sa chance. Des attaques à quitte ou double, des pièces à pile ou face, une roue de fortune, des Ricochets qui sautent d'ennemi en ennemi, des Coups de dés qui envoient valser, et de quoi truquer la pièce.", "Chance: try your luck. Double-or-nothing attacks, heads-or-tails coins, a wheel of fortune, Ricochets that hop from enemy to enemy, Dice rolls that send foes flying, and ways to load the coin."),
  aim: L("Visée : frapper de loin. Tir précis plus fort avec la distance, flèches qui traversent les rangs et tirs de recul pour garder ses distances.", "Aim: strike from afar. Snipes that grow with distance, arrows that pierce through ranks and recoil shots to keep your distance."),
  rune: L("Rune : combiner les éléments. Feu, eau, terre et air ont chacun leur effet ; et marquent le terrain (brasier, eau, racines, poussée) ; réunis dans un même tour, ils déclenchent une Quintessence.", "Rune: combine the elements. Fire, water, earth and air each have their effect; and mark the battlefield (pyre, water, roots, push); gathered in one turn, they trigger a Quintessence."),
  quake: L("Séisme : frapper large. Arcs, novas, rayons et explosions, plus forts quand la zone est pleine ; Secousse fracture tout ce qu'elle touche et Réplique blesse les ennemis tout autour.", "Quake: hit wide. Arcs, novas, beams and blasts, stronger when the area is packed; Tremor fractures everything it hits and Aftershock hurts enemies all around."),
  frost: L("Givre : geler l'ennemi. Accumule le Givre pour le figer un tour, puis brise-le à la Lance de glace.", "Frost: freeze the enemy. Stack Frost to lock it for a turn, then shatter it with an Ice lance."),
  neutral: L("Neutre : cartes de base, sans lignée. Elles ne déclenchent pas les reliques liées à une lignée.", "Neutral: basic cards with no lineage. They do not trigger lineage relics."),
}

export const aspectName = (a: string, lang: Lang) => ASPECT_LABEL[a as keyof typeof ASPECT_LABEL][lang]

const STAT: Record<StatKey | "maxHp" | "corruption", Loc> = {
  maxEnergy: L("{s}{n} Énergie par tour", "{s}{n} Energy per turn"),
  handSize: L("{s}{n} carte(s) piochée(s) par tour", "{s}{n} card(s) drawn per turn"),
  freeMoves: L("{s}{n} déplacement par tour", "{s}{n} move per turn"),
  hasteMoves: L("{s}{n} déplacement par tour, mais chaque déplacement fait avancer la jauge de timing", "{s}{n} move per turn, but every move advances the timing gauge"),
  attackBonus: L("{s}{n} dégâts sur chaque coup de tes cartes", "{s}{n} damage on each hit of your cards"),
  blockBonus: L("{s}{n} Armure sur chaque carte qui donne de l'Armure", "{s}{n} Block on every card that grants Block"),
  bumpBonus: L("{s}{n} dégâts de collision", "{s}{n} collision damage"),
  burnBonus: L("{s}{n} Brûlure appliquée par tes cartes", "{s}{n} Burn applied by your cards"),
  startBlock: L("Commence chaque combat avec {n} Armure", "Start each combat with {n} Block"),
  combatStartSelfDmg: L("Perds {n} PV au début de chaque combat", "Lose {n} HP at the start of each combat"),
  firstCardTax: L("La 1re carte de chaque tour coûte +{n}", "The 1st card each turn costs +{n}"),
  enemyHpBonus: L("Les ennemis ont +{n} PV", "Enemies have +{n} HP"),
  enemyStartBlock: L("Les ennemis commencent avec {n} Armure", "Enemies start with {n} Block"),
  goldBonus: L("{s}{n} éclats par combat", "{s}{n} shards per combat"),
  healBonus: L("{s}{n} soin au repos", "{s}{n} healing when resting"),
  corruptionPerCombat: L("+{n} Corruption à chaque combat", "+{n} Corruption each combat"),
  maxHp: L("{s}{n} PV max", "{s}{n} max HP"),
  backstabBonus: L("{s}{n} dégâts quand tu frappes un ennemi de dos", "{s}{n} damage when you hit an enemy from behind"),
  doorChoices: L("Une porte de plus à chaque choix (au moins 3)", "One more door at every choice (at least 3)"),
  lootBonus: L("{s}{n} ressource sur chaque butin d'ennemi", "{s}{n} resource on every enemy drop"),
  lowHpAttack: L("{s}{n} dégâts sur chaque coup tant que tes PV sont sous la moitié", "{s}{n} damage per hit while below half HP"),
  automatonPower: L("{s}{n} à l'effet de tes automates", "{s}{n} to your automatons' effect"),
  corruptionAttack: L("{s}{n} dégât sur chaque coup par tranche de 10 Corruption", "{s}{n} damage per hit for every 10 Corruption"),
  corruption: L("+{n} Corruption", "+{n} Corruption"),
}

export function statText(s: StatMod, lang: Lang): string {
  return tr(STAT[s.stat], lang, { n: Math.abs(s.n), s: s.n >= 0 ? "+" : "-" })
}

export const TRIG: Record<string, Loc> = {
  combatStart: L("Début de combat", "Combat start"),
  turnStart: L("Début de tour", "Turn start"),
  turnStartEvery: L("Tous les {e} tours", "Every {e} turns"),
  aspectPlayed: L("Carte {a} jouée", "{a} card played"),
  aspectPlayedEvery: L("Toutes les {e} cartes {a}", "Every {e} {a} cards"),
  kill: L("Un ennemi meurt", "An enemy dies"),
  killEvery: L("Tous les {e} ennemis morts", "Every {e} enemy deaths"),
  push: L("Tu pousses ou attires", "You push or pull"),
  pushEvery: L("Toutes les {e} poussées", "Every {e} pushes"),
  damaged: L("Tu es touché", "You are hit"),
  move: L("Tu te déplaces", "You move"),
  moveEvery: L("Tous les {e} déplacements", "Every {e} moves"),
  bump: L("Tu provoques une collision", "You cause a collision"),
  bumpEvery: L("Toutes les {e} collisions", "Every {e} collisions"),
  cardsPlayed: L("Chaque {e}e carte d'un tour", "Every {e}th card in a turn"),
  turnEnd: L("Fin de tour", "End of turn"),
  reshuffle: L("Ta pioche est remélangée", "Your draw pile is reshuffled"),
  exhaust: L("Tu épuises une carte", "You exhaust a card"),
  zeroCost: L("Tu joues une carte à 0", "You play a 0-cost card"),
  zeroCostEvery: L("Toutes les {e} cartes à 0", "Every {e} 0-cost cards"),
  healed: L("Tu es soigné", "You are healed"),
  consumable: L("Tu utilises un consommable", "You use a consumable"),
  stunned: L("Tu étourdis un ennemi", "You stun an enemy"),
  burnTick: L("Un ennemi subit sa Brûlure", "An enemy takes Burn damage"),
  crystalBreak: L("Un Cristal se brise", "A Crystal shatters"),
  terrainMade: L("Tu modifies le terrain", "You reshape the terrain"),
  terrainMadeEvery: L("Toutes les {e} modifications du terrain", "Every {e} terrain changes"),
  voidFall: L("Un ennemi tombe dans le vide", "An enemy falls into the void"),
  displaced: L("Tu déplaces un ennemi de force", "You forcibly move an enemy"),
  reaction: L("Une réaction se déclenche", "A reaction triggers"),
  illusion: L("Tu dissipes une illusion", "You dispel an illusion"),
  summoned: L("Tu invoques un automate", "You summon an automaton"),
  summonedEvery: L("Tous les {e} automates invoqués", "Every {e} automatons summoned"),
  contagion: L("La Contagion propage une Brûlure", "Contagion spreads Burn"),
  disintegrate: L("Un ennemi se Désintègre", "An enemy Disintegrates"),
  riftUsed: L("Une unité traverse un Trou de ver", "A unit goes through a Wormhole"),
  ghostPlayed: L("Tu joues une carte Spectrale", "You play a Spectral card"),
  ghostPlayedEvery: L("Toutes les {e} cartes Spectrales", "Every {e} Spectral cards"),
  charmed: L("Tu envoûtes un ennemi", "You enthrall an enemy"),
  pulse: L("Timeout (la jauge de timing se remplit)", "Timeout (the timing gauge fills)"),
  pulseEvery: L("Tous les {e} Timeouts", "Every {e} Timeouts"),
}

const RFX: Record<string, Loc> = {
  block: L("+{n} Armure", "+{n} Block"),
  draw: L("pioche {n}", "draw {n}"),
  energy: L("+{n} Énergie", "+{n} Energy"),
  dmgAdjacent: L("{n} dégâts aux ennemis adjacents", "{n} damage to adjacent enemies"),
  dmgRandom: L("{n} dégâts à un ennemi au hasard", "{n} damage to a random enemy"),
  burnRandom: L("Brûlure {n} à un ennemi au hasard", "Burn {n} to a random enemy"),
  burnAll: L("Brûlure {n} à tous les ennemis", "Burn {n} to all enemies"),
  fractureAll: L("Fracture {n} à tous les ennemis", "Fracture {n} to all enemies"),
  heal: L("soigne {n}", "heal {n}"),
  thorns: L("l'attaquant au corps à corps subit {n}", "a melee attacker takes {n}"),
  empower: L("+{n} Puissance", "+{n} Power"),
  storeEnergy: L("+{n} Énergie au prochain tour", "+{n} Energy next turn"),
  nextDraw: L("pioche {n} de plus au prochain tour", "draw {n} more next turn"),
  gold: L("+{n} éclats", "+{n} shards"),
  fractureRandom: L("Fracture {n} à un ennemi au hasard", "Fracture {n} to a random enemy"),
  afflict: L("statut {n} à cet ennemi", "status {n} to that enemy"),
  feast: L("+{n} Festin (dégâts de tes attaques ce combat)", "+{n} Feast (your attack damage this combat)"),
  moves: L("+{n} Déplacement ce tour", "+{n} Move this turn"),
}

const SCALE_UNIT: Record<string, Loc> = {
  energyLeft: L("Énergie inutilisée", "unused Energy"),
  movesLeft: L("déplacement inutilisé", "unused move"),
  handLeft: L("carte restée en main", "card left in hand"),
  blockLeft: L("Armure restante", "remaining Block"),
  corruption10: L("10 de Corruption", "10 Corruption"),
  missingHp10: L("10 PV manquants", "10 missing HP"),
  gold25: L("25 éclats possédés", "25 shards owned"),
  enemies: L("ennemi en vie", "living enemy"),
  allies: L("automate en jeu", "automaton in play"),
}

const COND: Record<string, Loc> = {
  fullHp: L("si tes PV sont au max", "if your HP is full"),
  lowHp: L("si tes PV sont sous la moitié", "if you are below half HP"),
}

export function relicEffectShort(r: Relic, n: number, lang: Lang): string {
  const f = RFX[r.effect.k]
  if (!f) return ""
  const s = tr(f, lang, { n }).replace(/\s*\(.*\)$/, "")
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function relicText(r: Relic, lang: Lang): string {
  if (r.effect.k === "stat") return statText({ stat: r.effect.stat, n: r.effect.n }, lang) + "."
  const every = r.every && r.every > 1
  const key = r.trigger + (every && r.trigger !== "cardsPlayed" ? "Every" : "")
  let trig = tr(TRIG[key] ?? TRIG[r.trigger], lang, { e: r.every ?? 1, a: r.trigger === "aspectPlayed" && r.aspects?.length ? r.aspects.map((x) => aspectName(x, lang)).join(lang === "fr" ? " ou " : " or ") : r.aspect ? aspectName(r.aspect, lang) : "" })
  if (every && !TRIG[key] && r.trigger !== "cardsPlayed") trig += lang === "fr" ? ` (toutes les ${r.every} fois)` : ` (every ${r.every} times)`
  if (r.cond) trig += `, ${tr(COND[r.cond], lang)}`
  const n = "n" in r.effect ? r.effect.n : 0
  let eff: string
  if (r.effect.k === "afflict") {
    const st = { burn: L("Brûlure", "Burn"), fracture: L("Fracture", "Fracture"), bleed: L("Saignement", "Bleed"), corrode: L("Corrosion", "Corrode"), mark: L("Proie", "Prey") }[r.effect.status]
    return `${trig}${lang === "fr" ? " : " : ": "}${st[lang]} ${r.effect.n} ${lang === "fr" ? "à cet ennemi" : "to that enemy"}.`
  }
  if (r.scale) {
    const unit = tr(SCALE_UNIT[r.scale], lang)
    if (n < 1) eff = tr(RFX[r.effect.k], lang, { n: 1 }) + (lang === "fr" ? ` par tranche de ${Math.round(1 / n)} ${unit}` : ` per ${Math.round(1 / n)} ${unit}`)
    else eff = tr(RFX[r.effect.k], lang, { n }) + (lang === "fr" ? ` par ${unit}` : ` per ${unit}`)
  } else eff = tr(RFX[r.effect.k], lang, { n })
  return `${trig}${lang === "fr" ? " : " : ": "}${eff}.`
}

export function mutationText(m: Mutation, lang: Lang): string[] {
  const out: string[] = []
  if (m.boon) out.push(statText(m.boon, lang))
  if (m.bane) out.push(statText(m.bane, lang))
  return out
}

export const TRAIT: Record<Trait, { name: Loc; desc: Loc }> = {
  shielded: { name: L("Blindé", "Armored"), desc: L("Les dégâts reçus de face (3 directions avant) sont divisés par 2. Frappe-le de dos ou avec une attaque Indirecte.", "Damage taken from the front (3 forward directions) is halved. Hit it from behind or with an Indirect attack.") },
  veiled: { name: L("Voilé", "Veiled"), desc: L("Ses intentions sont cachées tant que tu n'es pas adjacent, sauf s'il a été démasqué (pour tout le combat).", "Its intents are hidden unless you are adjacent, or it has been unmasked (for the whole combat).") },
  flying: { name: L("Antigravité", "Antigravity"), desc: L("Lévite au-dessus des trous noirs, des brasiers et de l'eau : rien ne l'attire vers le bas.", "Hovers over black holes, pyres and water: nothing pulls it down.") },
  mirage: { name: L("Mirage", "Mirage"), desc: L("L'un des deux exemplaires est une illusion : 1 coup la dissipe, ses attaques ne blessent pas.", "One of the two copies is an illusion: one hit dispels it, its attacks deal no damage.") },
  thorns: { name: L("Épines", "Thorns"), desc: L("Le frapper au corps à corps t'inflige 2 dégâts.", "Hitting it in melee deals 2 damage to you.") },
  heavy: { name: L("Lourd", "Heavy"), desc: L("Ne peut être ni poussé ni attiré.", "Cannot be pushed or pulled.") },
  swift: { name: L("Rapide", "Swift"), desc: L("Se déplace d'une case de plus.", "Moves one extra cell.") },
  explosive: { name: L("Explosif", "Explosive"), desc: L("À sa mort, inflige des dégâts à toutes les unités adjacentes.", "On death, damages every adjacent unit.") },
  regen: { name: L("Régénération", "Regeneration"), desc: L("Récupère des PV à chaque tour.", "Recovers HP every turn.") },
  splitting: { name: L("Scissipare", "Splitting"), desc: L("À sa mort, se divise en deux larves.", "On death, splits into two larvae.") },
  berserk: { name: L("Enragé", "Berserk"), desc: L("Sous la moitié de ses PV, ses attaques infligent +3.", "Below half HP, its attacks deal +3.") },
  minelayer: { name: L("Mineur", "Minelayer"), desc: L("Invoque une mine stellaire sur la case qu'il quitte : un mécanisme qui explose au prochain Timeout.", "Summons a stellar mine on the cell it leaves: a mechanism that explodes on the next Timeout.") },
  pyrophore: { name: L("Brûlant", "Smoldering"), desc: L("Laisse un brasier sur la case qu'il quitte.", "Leaves a pyre on the cell it leaves.") },
  shrouded: { name: L("Furtif", "Stealthy"), desc: L("Quand il se déplace hors de ta portée, tu ne vois que l'endroit où il était : frapper cette case ne touche rien. Il est débusqué quand il attaque, est blessé ou se retrouve à côté de toi.", "When it moves away from you, you only see where it was: hitting that cell hits nothing. It is spotted when it attacks, gets hurt or ends up next to you.") },
  piercing: { name: L("Perforant", "Piercing"), desc: L("Ses attaques ignorent ton Armure.", "Its attacks ignore your Block.") },
}

export const BEHAVIOR: Record<Behavior, Loc> = {
  brute: L("Brute : frappe une case adjacente.", "Brute: strikes an adjacent cell."),
  archer: L("Tireur : tir en ligne droite, touche la première unité (même un allié).", "Shooter: straight shot, hits the first unit (even an ally)."),
  mortar: L("Mortier : bombarde une zone au prochain tour.", "Mortar: shells an area next turn."),
  charger: L("Chargeur : fonce en ligne droite et repousse ce qu'il percute.", "Charger: rushes in a straight line and pushes what it hits."),
  hexer: L("Envoûteur : malédiction qui te suit tant qu'il te voit. Cache-toi derrière un obstacle ou une unité.", "Hexer: a curse that follows you while it can see you. Hide behind an obstacle or a unit."),
  summoner: L("Invocateur : fait apparaître des larves.", "Summoner: spawns larvae."),
  guardian: L("Gardien : donne de l'Armure à ses alliés proches.", "Guardian: gives Block to nearby allies."),
  kamikaze: L("Kamikaze : fonce sur toi et explose sur les 6 cases autour de lui, en mourant.", "Kamikaze: rushes you and explodes on the 6 cells around it, dying."),
  harpooner: L("Harponneur : lance un harpon en ligne droite et attire vers lui la première unité touchée.", "Harpooner: throws a harpoon in a straight line and pulls the first unit hit toward it."),
  shover: L("Bousculeur : frappe une case adjacente et repousse sa cible de 2.", "Shover: strikes an adjacent cell and pushes the target 2 cells."),
  leech: L("Sangsue : frappe une case adjacente et se soigne des dégâts infligés.", "Leech: strikes an adjacent cell and heals for the damage dealt."),
  blinker: L("Clignoteur : se téléporte à côté de toi, puis frappe au tour suivant.", "Blinker: teleports next to you, then strikes the next turn."),
  pyro: L("Incendiaire : embrase une zone, inflige Brûlure et transforme le sol en brasier.", "Firestarter: sets an area ablaze, inflicting Burn and turning the ground into pyres."),
  healer: L("Guérisseur : soigne l'allié le plus blessé à portée.", "Healer: heals the most wounded ally in range."),
  siege: L("Canonnier : se charge pendant 2 tours (compte à rebours affiché), puis tire un obus dévastateur sur une zone. L'étourdir retarde le tir.", "Gunner: charges for 2 turns (countdown shown), then fires a devastating shell on an area. Stunning it delays the shot."),
}

const ZONE_TEXT: Record<string, Loc> = {
  rays: L("Rayons : {n} dégâts sur les 3 lignes marquées (les Noyaux en subissent le double).", "Rays: {n} damage on the 3 marked lines (Cores take double)."),
  ring: L("Onde : {n} dégâts sur l'anneau marqué autour de lui.", "Shockwave: {n} damage on the marked ring around it."),
  cone: L("Souffle : {n} dégâts sur tout le cône devant lui.", "Breath: {n} damage on the whole cone in front of it."),
  rain: L("Déluge : {n} dégâts sur les zones marquées.", "Barrage: {n} damage on the marked areas."),
  maw: L("Mâchoires : {n} dégâts sur les 6 cases autour de lui.", "Maw: {n} damage on the 6 cells around it."),
  beam: L("Faisceau : {n} dégâts sur les deux rayons marqués (ils rebondissent sur les cristaux et l'eau).", "Beam: {n} damage on the two marked rays (they bounce off crystals and water)."),
  area: L("Sentence : {n} dégâts sur toute la zone marquée, sauf sur un glyphe.", "Sentence: {n} damage on the whole marked area, except on a glyph."),
}

export const REACTION: Record<string, { name: Loc; desc: Loc }> = {
  electrocute: { name: L("Électrocution", "Electrocution"), desc: L("Électricité + eau : tous les ennemis dans l'eau reliée sont étourdis.", "Electricity + water: every enemy in the connected water is stunned.") },
  steam: { name: L("Vapeur", "Steam"), desc: L("Feu + eau : le feu s'éteint en un nuage brûlant (3 dégâts autour) qui te Voile si tu es à 2 cases ou moins.", "Fire + water: the fire dies in a scalding cloud (3 damage around) that Veils you if you are within 2 cells.") },
  wildfire: { name: L("Feu de broussaille", "Wildfire"), desc: L("Feu + graine : une graine qui éclot près d'un Brasier ou d'un ennemi en feu inflige +3 et Brûlure 2.", "Fire + seed: a seed blooming next to a Pyre or a burning enemy deals +3 and Burn 2.") },
  prism: { name: L("Prisme", "Prism"), desc: L("Électricité + cristal : chaque cristal voisin de la cible renvoie l'éclair, 3 dégâts aux ennemis autour de lui.", "Electricity + crystal: every crystal next to the target bounces the bolt, 3 damage to enemies around it.") },
  cauterize: { name: L("Cautérisation", "Cauterize"), desc: L("Brûlure + Saignement sur un même ennemi : les deux explosent en dégâts immédiats.", "Burn + Bleed on the same enemy: both burst into immediate damage.") },
  collapse: { name: L("Effondrement", "Collapse"), desc: L("Fracture + Corrosion : l'ennemi ne peut plus jamais gagner d'Armure ni être soigné, et sa Fracture augmente de 2.", "Fracture + Corrode: the enemy can never gain Block or heal again, and its Fracture rises by 2.") },
  mine: { name: L("Mine", "Mine"), desc: L("Piège + bombe : un piège déclenché fait exploser aussitôt les bombes voisines.", "Trap + bomb: a sprung trap instantly detonates nearby bombs.") },
  moltenglass: { name: L("Verre en fusion", "Molten glass"), desc: L("Cristal + feu : un cristal qui éclate près d'un Brasier projette des éclats brûlants (Brûlure 2).", "Crystal + fire: a crystal bursting next to a Pyre sprays burning shards (Burn 2).") },
  mangrove: { name: L("Mangrove", "Mangrove"), desc: L("Racines + eau : un ennemi enraciné dans l'eau le reste 2 tours.", "Roots + water: an enemy rooted in water stays rooted for 2 turns.") },
  stalker: { name: L("Traqueur", "Stalker"), desc: L("Voile + Proie : tant que tu es Voilé, tes coups sur une Proie infligent +3.", "Veil + Prey: while you are Veiled, your hits on Prey deal +3.") },
}

export const SYNERGY_RULES: Loc[] = [
  L("Chaîne : chaque mécanique différente déclenchée dans ton tour (poussée, collision, chute, brasier, piège, saignement, mort, éclosion, réaction…) fait monter la Chaîne. 3 : +1 Puissance. 5 : pioche 1. 7 : +1 Énergie au prochain tour.", "Chain: every different mechanic triggered during your turn (push, collision, fall, pyre, trap, bleed, kill, bloom, reaction…) raises the Chain. 3: +1 Power. 5: draw 1. 7: +1 Energy next turn."),
  L("Harmonie : jouer des cartes de 3 lignées différentes dans un tour pioche 1 carte et donne 3 Armure.", "Harmony: playing cards of 3 different lineages in a turn draws 1 card and grants 3 Block."),
  L("Dévotion : jouer 3 cartes d'une même lignée dans un tour donne +2 Puissance.", "Devotion: playing 3 cards of the same lineage in a turn grants +2 Power."),
]

export const BOSS_MECH: Record<string, { name: Loc; desc: Loc }> = {
  cores: { name: L("Noyaux", "Cores"), desc: L("Noyaux : chaque Noyau debout réduit de 40 % les dégâts qu'il subit. Chaque Noyau détruit l'étourdit (même Tenace) et lui arrache 15 % de ses PV. Ses Rayons blessent aussi les Noyaux, au double.", "Cores: each standing Core reduces the damage it takes by 40%. Each Core destroyed stuns it (even when Tenacious) and tears off 15% of its HP. Its Rays also hit the Cores, for double.") },
  mirror: { name: L("Miroir", "Mirror"), desc: L("Miroir : un tour sur deux il est en Reflet, et tes coups directs te sont renvoyés. Les dégâts indirects passent (zones ciblées, statuts, collisions, terrain, automates). Hors Reflet, il subit +25 %.", "Mirror: every other turn it Reflects, and your direct hits come back at you. Indirect damage gets through (targeted areas, statuses, collisions, terrain, automatons). Outside Reflect, it takes +25%.") },
  back: { name: L("Carapace frontale", "Front carapace"), desc: L("Carapace frontale : moitié des dégâts pile de face, double dégâts pile dans le dos. Il se tourne vers sa cible : un leurre ou un clone le détourne. Son Souffle couvre tout le cône devant lui.", "Front carapace: half damage straight from the front, double damage straight in the back. It turns toward its target: a decoy or a clone turns it away. Its Breath covers the whole cone in front of it.") },
  devourer: { name: L("Dévoreur", "Devourer"), desc: L("Dévoreur : ses Mâchoires frappent les 6 cases autour de lui. Chaque tour, il avale jusqu'à 3 cases du bord du plateau (marquées un tour avant), les plus éloignées de lui et les plus proches de toi, jusqu'à ce qu'il n'en reste qu'une. Ce qui s'y trouve tombe dans le vide, ses alliés compris.", "Devourer: its Maw hits the 6 cells around it. Each turn it swallows up to 3 edge cells (marked a turn ahead), the farthest from it and the closest to you, until only one is left. Whatever stands there falls, its allies included.") },
  clockmaker: { name: L("Horloger", "Clockmaker"), desc: L("Horloger : tous les 4 tours, il rembobine et récupère le tiers des PV perdus pendant les 2 tours précédents. Les dégâts infligés pendant le tour du rembobinage restent entiers : garde tes gros coups pour ce tour-là.", "Clockmaker: every 4 turns, it rewinds and recovers a third of the HP lost during the 2 previous turns. Damage dealt during the rewind turn sticks in full: save your big hits for that turn.") },
  swarm: { name: L("Nuée", "Swarm"), desc: L("Nuée : le gardien est divisé en 4 fragments. Si un fragment meurt sans que tous meurent dans le même tour, les survivants grossissent de 50 %. Regroupe-les et frappe-les tous ensemble.", "Swarm: the guardian is split into 4 fragments. If a fragment dies without all of them dying in the same turn, the survivors grow by 50%. Gather them and hit them all at once.") },
  runekeeper: { name: L("Gardien des runes", "Runekeeper"), desc: L("Gardien des runes : sa Sentence frappe la zone autour de toi un tour sur deux, puis une zone plus large et à chaque tour sous la moitié de ses PV. Les glyphes (Sanctuaires) te protègent d'une de ses attaques puis se brisent ; quand ils sont tous brisés, il en trace de nouveaux.", "Runekeeper: its Sentence hits the area around you every other turn, then a wider area every turn below half HP. Glyphs (Sanctums) protect you from one of its attacks, then break; once they are all broken, it draws new ones.") },
  tyrant: { name: L("Tyran des lignées", "Tyrant"), desc: L("Tyran des lignées : au début de chaque tour et à chaque Timeout, il opprime ta lignée la plus jouée dans ce combat, dont les cartes coûtent +1. Chaque carte opprimée jouée le rend plus furieux (attaques +1, jusqu'à +3). Varie tes lignées pour lui échapper.", "Tyrant: at the start of each turn and on every Timeout, it oppresses your most-played lineage this combat, whose cards cost +1. Each oppressed card you play makes it angrier (attacks +1, up to +3). Vary your lineages to escape it.") },
  collector: { name: L("Collectionneur", "Collector"), desc: L("Collectionneur : il te vole une relique (ou un objet clé) au début du combat. Tue-le avant la fin du tour 6 pour la récupérer, sinon elle est perdue.", "Collector: it steals a relic (or a key item) at the start of combat. Kill it before the end of turn 6 to get it back, otherwise it is lost.") },
  lighthouse: { name: L("Phare", "Lighthouse"), desc: L("Phare : chaque tour, trois faisceaux en étoile partent de lui et tournent d'un cran (et d'un cran de plus à chaque Timeout). Ils rebondissent sur les cristaux et l'eau, et il brûle aussi les cases autour de lui. Leur lumière brûle fort : reste hors du faisceau.", "Lighthouse: each turn, three beams shoot from it in a star and turn one notch (one more on every Timeout). They bounce off crystals and water, and it also burns the tiles around it. Their light burns hard: stay out of the beam.") },
  twins: { name: L("Jumeaux", "Twins"), desc: L("Jumeaux : deux gardiens, chacun avec ses propres PV. Si tu n'en frappes qu'un pendant ton tour, il est sonné et n'attaque pas au tour suivant ; frappe les deux et aucun n'est sonné. Quand l'un meurt, l'autre n'est plus jamais sonné et gagne +3 dégâts.", "Twins: two guardians, each with its own HP. If you hit only one during your turn, it is dazed and does not attack next turn; hit both and neither is dazed. When one dies, the other can no longer be dazed and gains +3 damage.") },
  cataclysm: { name: L("Cataclysme", "Cataclysm"), desc: L("Cataclysme : compte à rebours de 3 tours (qui avance d'un cran à chaque Timeout), puis dégâts énormes partout sauf sur les Sanctuaires (qui changent de place ensuite). Lui infliger 15 % de ses PV en un seul de tes tours brise sa concentration : compte remis à 3 et étourdi.", "Cataclysm: a 3-turn countdown, then huge damage everywhere except on Sanctums (which move afterwards). Dealing 15% of its HP in a single turn of yours breaks its focus: countdown back to 3 and stunned.") },
}

export function intentText(it: Intent, lang: Lang): string {
  switch (it.k) {
    case "zone":
      return tr(ZONE_TEXT[it.pattern], lang, { n: it.dmg })
    case "devour":
      return tr(L("Dévore : les {n} cases marquées tombent dans le vide à son prochain tour (10 dégâts si tu es dessus).", "Devour: the {n} marked cells fall into the void on its next turn (10 damage if you stand there)."), lang, { n: it.cells.length })
    case "rewind":
      return it.n <= 1 ? tr(L("Rembobinage à la fin de ce tour : il récupère les PV perdus avant ce tour.", "Rewind at the end of this turn: it recovers the HP lost before this turn."), lang) : tr(L("Rembobinage dans {n} tours.", "Rewind in {n} turns."), lang, { n: it.n })
    case "cataclysm":
      return it.n <= 1
        ? tr(L("CATACLYSME : {n} dégâts partout sauf sur les Sanctuaires, à son prochain tour !", "CATACLYSM: {n} damage everywhere except on Sanctums, on its next turn!"), lang, { n: it.dmg })
        : tr(L("Cataclysme dans {t} tours : {n} dégâts partout sauf sur les Sanctuaires.", "Cataclysm in {t} turns: {n} damage everywhere except on Sanctums."), lang, { n: it.dmg, t: it.n })
    case "strike":
      return it.wide
        ? tr(L("Frappe large : {n} dégâts sur les 3 cases marquées.", "Sweep: {n} damage on the 3 marked cells."), lang, { n: it.dmg })
        : tr(L("Frappe : {n} dégâts sur la case marquée.", "Strike: {n} damage on the marked cell."), lang, { n: it.dmg })
    case "shoot":
      return tr(L("Tir : {n} dégâts à la première unité sur la ligne.", "Shot: {n} damage to the first unit on the line."), lang, { n: it.dmg })
    case "lob":
      return tr(L("Bombe : {n} dégâts sur la zone marquée.", "Bomb: {n} damage on the marked area."), lang, { n: it.dmg })
    case "charge":
      return tr(L("Charge : fonce, {n} dégâts et pousse 1.", "Charge: rushes, {n} damage and push 1."), lang, { n: it.dmg })
    case "curse":
      return tr(L("Malédiction : {n} dégâts{s}, où que tu sois.", "Curse: {n} damage{s}, wherever you are."), lang, {
        n: it.dmg,
        s: it.status ? (lang === "fr" ? ` + ${it.status === "burn" ? "Brûlure" : "Fracture"} ${it.n}` : ` + ${it.status === "burn" ? "Burn" : "Fracture"} ${it.n}`) : "",
      })
    case "summon":
      return tr(L("Invocation d'une larve.", "Summons a larva."), lang)
    case "guard":
      return tr(L("Protection : +{n} Armure aux alliés proches.", "Protect: +{n} Block to nearby allies."), lang, { n: it.n })
    case "explode":
      return tr(L("Explosion : {n} dégâts sur les 6 cases autour de lui, puis il meurt.", "Explosion: {n} damage on the 6 cells around it, then it dies."), lang, { n: it.dmg })
    case "hook":
      return tr(L("Harpon : {n} dégâts à la première unité sur la ligne, attirée jusqu'à lui.", "Harpoon: {n} damage to the first unit on the line, pulled up to it."), lang, { n: it.dmg })
    case "shove":
      return tr(L("Bousculade : {n} dégâts sur la case marquée et repousse de {p}.", "Shove: {n} damage on the marked cell and pushes {p}."), lang, { n: it.dmg, p: it.n })
    case "drain":
      return tr(L("Ponction : {n} dégâts sur la case marquée, il se soigne d'autant.", "Drain: {n} damage on the marked cell, heals for as much."), lang, { n: it.dmg })
    case "blink":
      return tr(L("Téléportation sur la case marquée d'un point.", "Teleports to the cell marked with a dot."), lang)
    case "firebomb":
      return tr(L("Bombe incendiaire : {n} dégâts et Brûlure {b} sur la zone, le sol s'embrase.", "Firebomb: {n} damage and Burn {b} on the area, the ground ignites."), lang, { n: it.dmg, b: it.burn })
    case "heal":
      return tr(L("Soin : rend {n} PV à un allié.", "Heal: restores {n} HP to an ally."), lang, { n: it.n })
    case "wind":
      return it.n > 0
        ? tr(L("Se charge : obus de {d} dégâts (zone) dans {n} tour(s). Étourdis-le pour retarder le tir.", "Charging: a {d} damage shell (area) in {n} turn(s). Stun it to delay the shot."), lang, { d: it.dmg, n: it.n })
        : tr(L("Chargé : tire un obus de {d} dégâts (zone) dès que tu es à portée.", "Charged: fires a {d} damage shell (area) as soon as you are in range."), lang, { d: it.dmg })
    case "idle":
      return tr(L("Se repositionne.", "Repositions."), lang)
  }
}

export const TERRAIN: Record<Terrain, { name: Loc; desc: Loc }> = {
  floor: { name: L("Sol", "Floor"), desc: L("Rien de spécial. Pour l'instant.", "Nothing special. For now.") },
  void: { name: L("Trou noir", "Black hole"), desc: L("Une unité sans antigravité qui y est poussée meurt. Toi, tu perds 10 PV et restes au bord.", "A unit without antigravity pushed in dies. You lose 10 HP and stay on the edge.") },
  rock: { name: L("Planète", "Planet"), desc: L("Bloque les passages et les tirs. Collision : 2 dégâts.", "Blocks movement and shots. Collision: 2 damage.") },
  crystal: { name: L("Cristal", "Crystal"), desc: L("Bloque les passages et les tirs. Tes attaques peuvent le viser, une collision le brise net. En éclatant, libère ses PV : dégâts aux ennemis adjacents, soin ou Armure selon le cristal.", "Blocks movement and shots. Your attacks can target it, a collision shatters it outright. When it bursts, releases its HP: damage to adjacent enemies, healing or Block depending on the crystal.") },
  rift: { name: L("Trou de ver", "Wormhole"), desc: L("Y entrer téléporte vers le trou de ver jumeau : même animation au centre, reliés par des pointillés.", "Entering it teleports to the twin wormhole: same animation in the center, linked by a dotted line.") },
  ember: { name: L("Brasier", "Pyre"), desc: L("Le traverser, s'y arrêter, y être poussé ou y finir son tour : 2 dégâts et Brûlure 2.", "Crossing it, stopping on it, being pushed onto it or ending a turn there: 2 damage and Burn 2.") },
  water: { name: L("Eau", "Water"), desc: L("Une unité sur l'eau subit +1 dégât par coup et glisse d'une case de plus quand on la pousse.", "A unit on water takes +1 damage per hit and slides one extra cell when pushed.") },
  seed: { name: L("Graine", "Seed"), desc: L("Pousse à la fin de chacun de tes tours ; au 3e cran, éclot : 4 dégâts autour et te soigne si tu es à côté.", "Grows at the end of each of your turns; at step 3 it blooms: 4 damage around and heals you if adjacent.") },
  trap: { name: L("Piège", "Trap"), desc: L("Invisible pour les ennemis : 6 dégâts et enracinement à qui y passe.", "Invisible to enemies: 6 damage and rooted for whoever steps on it.") },
  bomb: { name: L("Bombe", "Bomb"), desc: L("Explose à la fin de ton 2e tour : 6 dégâts autour, toi compris.", "Explodes at the end of your 2nd turn: 6 damage around, you included.") },
  star: { name: L("Étoile", "Star"), desc: L("Bloque les passages et les tirs. Tant que tu es à côté, tes Charges se rechargent deux fois plus vite, et les Brasiers qui la touchent brûlent deux fois plus fort. À chaque Timeout, elle te donne 1 Charge si tu es à côté.", "Blocks movement and shots. While you stand next to it, your Charges refill twice as fast, and Pyres touching it burn twice as hard. On each Timeout it gives you 1 Charge if you are next to it.") },
  pulsar: { name: L("Pulsar", "Pulsar"), desc: L("Bloque les passages et les tirs. Il tire un double rayon (deux diagonales opposées, 3 cases de portée chacune) à la fin de ton tour : 4 dégâts à tout ce qui s'y trouve, toi compris. À chaque Timeout, son rayon passe à la diagonale suivante : sa zone, toujours visible, se décale.", "Blocks movement and shots. It fires a double beam (two opposite diagonals, 3 cells range each) at the end of your turn: 4 damage to everything in it, you included. On each Timeout its beam turns to the next diagonal: its always-visible zone shifts.") },
  sanctum: { name: L("Sanctuaire", "Sanctum"), desc: L("Commencer ton tour dessus : pioche 1 carte de plus.", "Starting your turn on it: draw 1 extra card.") },
}

export const STATUS: Record<string, Loc> = {
  burn: KEYWORDS.burn,
  fracture: KEYWORDS.fracture,
  stun: KEYWORDS.stun,
  block: KEYWORDS.block,
}

export function cardDiff(a: Card, b: Card, lang: Lang): string[] {
  const out: string[] = []
  if (a.cost !== b.cost) out.push(lang === "fr" ? `Coût ${a.cost} → ${b.cost}` : `Cost ${a.cost} → ${b.cost}`)
  if ((a.target.range ?? 1) !== (b.target.range ?? 1)) out.push(lang === "fr" ? `Portée ${a.target.range ?? 1} → ${b.target.range ?? 1}` : `Range ${a.target.range ?? 1} → ${b.target.range ?? 1}`)
  const n = Math.max(a.effects.length, b.effects.length)
  for (let i = 0; i < n; i++) {
    const ea = a.effects[i]
    const eb = b.effects[i]
    if (!ea || !eb) {
      if (eb) out.push("+ " + effectText(eb, lang))
      if (ea) out.push("− " + effectText(ea, lang))
      continue
    }
    if (ea.k === eb.k && "n" in ea && "n" in eb && ea.n !== eb.n) {
      const mark = 987654
      out.push(effectText({ ...ea, n: mark } as Effect, lang).replace(String(mark), `${ea.n} → ${eb.n}`))
    } else if (effectText(ea, lang) !== effectText(eb, lang)) {
      out.push(`${effectText(ea, lang)} → ${effectText(eb, lang)}`)
    }
  }
  if (!!a.exhaust !== !!b.exhaust) out.push((b.exhaust ? "+ " : "− ") + tr(FX.exhaust, lang))
  return out
}

export function cardTitle(card: Card, lang: Lang): string {
  return `${cardArchetype(card, lang)} · ${cardAspects(card).map((a) => aspectName(a, lang)).join(" + ")}${card.upgraded ? " +" : ""}`
}

const TRIG_HELP: Record<string, () => Loc> = {
  reaction: () => {
    const names = Object.values(REACTION).map((r) => r.name)
    return L(`Réaction : deux éléments se rencontrent (feu, eau, électricité, cristal, graine…). Par exemple : ${names.map((n) => n.fr).join(", ")}. Touche « Réactions » dans le Codex pour le détail.`, `Reaction: two elements meet (fire, water, electricity, crystal, seed…). For example: ${names.map((n) => n.en).join(", ")}. See "Reactions" in the Codex for details.`)
  },
  pulse: () => KEYWORDS.timeout,
  contagion: () => L("Contagion : à la fin de chaque tour, un ennemi en feu transmet la moitié de sa Brûlure aux ennemis adjacents.", "Contagion: at the end of every turn, a burning enemy passes half its Burn to adjacent enemies."),
  disintegrate: () => L("Désintégration : un ennemi qui meurt fracturé explose et inflige sa Fracture aux ennemis adjacents.", "Disintegration: an enemy that dies fractured explodes, dealing its Fracture to adjacent enemies."),
  crystalBreak: () => KEYWORDS.crystal,
  riftUsed: () => TERRAIN.rift.desc,
  ghostPlayed: () => KEYWORDS.ghost,
  charmed: () => KEYWORDS.charm,
  illusion: () => TRAIT.mirage.desc,
  exhaust: () => KEYWORDS.exhaust,
  displaced: () => L("Déplacement forcé : un ennemi est poussé, tiré ou échangé de place par tes cartes.", "Forced move: an enemy is pushed, pulled or swapped by your cards."),
  terrainMade: () => L("Terrain : chaque case que tes cartes transforment (brasier, eau, cristal, trou noir, graine…).", "Terrain: every cell your cards transform (pyre, water, crystal, black hole, seed…)."),
  reshuffle: () => L("Remélange : ta pioche est vide et ta défausse est remélangée pour la reformer.", "Reshuffle: your draw pile is empty and your discard pile is shuffled back into it."),
  zeroCost: () => L("Carte à 0 : tu joues une carte qui coûte 0 Énergie.", "Zero-cost card: you play a card that costs 0 Energy."),
  burnTick: () => KEYWORDS.burn,
}

export function triggerHelp(trigger: string, lang: Lang): string {
  const fn = TRIG_HELP[trigger]
  return fn ? fn()[lang] : ""
}

const RELIC_FX_HELP: Record<string, string> = { burnRandom: "burn", burnAll: "burn", fractureAll: "fracture", fractureRandom: "fracture", feast: "feast", empower: "empower" }

export function relicHelp(r: Relic): Loc[] {
  const out: Loc[] = []
  const tg = TRIG_HELP[r.trigger]
  if (tg) out.push(tg())
  const fx = RELIC_FX_HELP[r.effect.k]
  if (fx && KEYWORDS[fx] && !out.includes(KEYWORDS[fx])) out.push(KEYWORDS[fx])
  return out
}
