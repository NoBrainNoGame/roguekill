import { cardAspects } from "./types"
import { ULTI } from "./ulti"
import { ASPECT_LABEL } from "../gen/lexicon"
import { ARCHETYPE, archetypeKey, tagLabel } from "./tags"
import { AUTO, autoName, autoStat } from "./automata"
import { BALANCE } from "./balance"
import type { Mods } from "./mods"
import type { Behavior, Card, Effect, Intent, Lang, Loc, Mutation, Passive, StatKey, StatMod, Targeting, Terrain, Trait } from "./types"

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
  photon: L("Rayon · infini", "Beam · infinite"),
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
      if (t.range === 0) return fr ? "Téléportation vers une case libre, portée égale aux crans chargés de ta jauge de timing." : "Teleport to a free cell, range equal to the charged notches of your timing gauge."
      return fr ? `${po} : téléportation vers une case libre.` : `${po}: teleport to a free cell.`
    case "photon":
      return fr ? "Portée infinie · Rayon photonique : choisis une direction (12 possibles)." : "Infinite range · Photonic beam: pick a direction (12 possible)."
    case "dash":
      return fr ? `${po} · Ruée : tu fonces en ligne droite et frappes ce qui t'arrête.` : `${po} · Rush: dash in a straight line and hit whatever stops you.`
  }
  return ""
}

export function targetingBrief(t: Targeting, lang: Lang, orPlanet = false): string {
  if (orPlanet) return lang === "fr" ? `Portée ${t.range ?? 1} : un ennemi ou une planète en ligne de vue.` : `Range ${t.range ?? 1}: an enemy or a planet in line of sight.`
  const fr = lang === "fr"
  const range = targetingText({ kind: "ranged", range: t.range, minRange: t.minRange }, lang).split(/ ?:/)[0]
  switch (t.kind) {
    case "self":
      return fr ? "Cible : moi." : "Target: me."
    case "line":
      return `${range} · ${fr ? "Tir" : "Shot"}`
    case "beam":
      return `${range} · ${fr ? "Rayon" : "Beam"}`
    case "cell":
      return `${range} · Indirect${t.radius ? (fr ? " · 7 cases" : " · 7 cells") : ""}`
    case "blink":
      if (t.range === 0) return fr ? "Portée : crans chargés de ta jauge de timing" : "Range: charged notches of your timing gauge"
      return range
    case "dash":
      return `${range} · ${fr ? "Ruée" : "Rush"}`
    case "photon":
      return fr ? "Portée infinie · 12 directions" : "Infinite range · 12 directions"
  }
  return targetingText(t, lang)
}

/** Explanation shown behind a badge, for targetings that have no entry in KEYWORDS chips. */
export function targetingTip(t: Targeting, lang: Lang): string | null {
  if (t.kind !== "line" && t.kind !== "beam" && t.kind !== "cell") return null
  return targetingText(t, lang).split(" · ").slice(1).join(" · ")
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
  if (e.k === "snipe") return String(e.n + (mods?.attackBonus ?? 0))
  return keywordValue(card, mods)
}

const normTitle = (s: string) => s.toLowerCase().replace(/[^a-zà-ÿ]+/g, "")
const sameStem = (line: string, title: string) => {
  const a = normTitle(line)
  const b = normTitle(title)
  return a === b || a.includes(b) || (b.length >= 5 && a.startsWith(b.slice(0, 5)))
}

export function keywordValue(card: Card, mods?: Mods): string | null {
  const e = card.effects[0]
  const kt = keywordLed(card) ? keywordTitle(e?.k, "fr") : null
  if (!e || !kt) return null
  const m = effectText(e, "fr", mods).replace(/\.$/, "").match(/^(.*?)\s*([+×]?\d+(?:×\d+)?)$/)
  return m && sameStem(m[1], kt) ? m[2] : null
}

export function skipLead(card: Card, mods?: Mods): boolean {
  if (mainValue(card, mods)) return true
  if (!keywordLed(card)) return false
  const kt = keywordTitle(card.effects[0].k, "fr") as string
  return sameStem(effectText(card.effects[0], "fr", mods), kt)
}

export function keywordLed(card: Card): boolean {
  if (card.tpl === "ulti" || !card.effects[0]) return false
  const arch = archetypeKey(card)
  return arch !== "dephase" && arch !== "jump" && arch !== "charge" && !!keywordTitle(card.effects[0].k, "fr")
}

const hasBreach = (card: Card) => card.effects.some((e) => e.k === "breach")

function attackTitle(card: Card, lang: Lang): string | null {
  const fr = lang === "fr"
  if (card.effects[0]?.k === "snipe") return fr ? "Précis" : "Precise"
  if (card.effects[0]?.k !== "dmg") return null
  const t = card.target
  if (t.kind === "dash") return fr ? "Ruée" : "Rush"
  if (t.kind === "beam") return "Laser"
  if (t.kind === "cell" && t.radius) return fr ? "Obus" : "Shell"
  if (t.kind === "line") return fr ? "Tir" : "Shot"
  if (t.kind === "arc") return "Arc"
  if (t.kind === "nova") return fr ? "Onde proche" : "Close wave"
  return null
}

export function absorbedKeyword(card: Card): boolean {
  return card.effects[0]?.k === "snipe" || (card.effects[0]?.k === "dmg" && (card.target.kind === "dash" || card.target.kind === "line" || (card.target.kind === "cell" && !!card.target.radius)))
}

export function cardArchetype(card: Card, lang: Lang): string {
  if (card.tpl === "ulti") return "Ulti"
  if (archetypeKey(card) === "attack" || card.effects[0]?.k === "snipe") {
    const at = attackTitle(card, lang)
    if (at) return at
  }
  if (hasBreach(card) && card.effects[0]?.k === "dmg" && archetypeKey(card) === "attack") return tr(FX.breach, lang)
  if (keywordLed(card)) return keywordTitle(card.effects[0].k, lang) as string
  return ARCHETYPE[archetypeKey(card)][lang]
}

const GENERIC_FX = new Set(["dmg", "block", "heal", "move", "draw", "energy", "tutor", "empower", "summon", "multihit", "lifesteal", "chain", "echo", "replay", "breach"])

const TITLE_OVERRIDE: Record<string, Loc> = {
  stun: L("Étourdit", "Stun"),
  snare: L("Engluement", "Snare"),
  execute: L("Exécution", "Execute"),
  weaken: L("Affaiblit", "Weaken"),
  plunder: L("Pillage", "Plunder"),
  decrypt: L("Décryptage", "Decrypt"),
  static: L("Statique", "Static"),
  shatter: L("Brisure", "Shatter"),
  photon: L("Rayon", "Beam"),
  prism: L("Prisme", "Prism"),
  focus: L("Focalise", "Focus"),
  dazzle: L("Éblouit", "Dazzle"),
  antimatter: L("Antimatière", "Antimatter"),
  irradiate: L("Irradie", "Irradiate"),
  plasma: L("Plasma", "Plasma"),
  transfuse: L("Transfuse", "Transfuse"),
  zap: L("Éclair", "Zap"),
  dissolve: L("Dissout", "Dissolve"),
  phaseshield: L("Phase", "Phase"),
  warp: L("Téléporte", "Teleport"),
  geostrike: L("Géofrappe", "Geostrike"),
  sanctify: L("Station", "Station"),
  bifurcate: L("Bifurque", "Fork"),
  superpose: L("Superpose", "Superpose"),
  fluctuate: L("Fluctue", "Fluctuate"),
  observe: L("Observe", "Observe"),
  recoil: L("Recul", "Recoil"),
  nanoheal: L("Nanosoin", "Nanoheal"),
  lockon: L("Verrou", "Lock-on"),
  centrifuge: L("Centrifuge", "Centrifuge"),
  salvage: L("Récup", "Salvage"),
  persist: L("Rémanence", "Persist"),
  spikes: L("Réactive", "Reactive"),
}

export function keywordTitle(k: string | undefined, lang: Lang): string | null {
  if (!k || GENERIC_FX.has(k)) return null
  if (TITLE_OVERRIDE[k]) return TITLE_OVERRIDE[k][lang]
  if (!KEYWORDS[k]) return null
  const m = KEYWORDS[k][lang].match(/^([^:.]{1,24}?)\s?:/)
  if (!m) return null
  return m[1].replace(/\s+[×+]?X$/, "").trim() || null
}

export function targetFooter(t: Targeting): { lead: string | null; range: string | null; aoe: string | null } {
  const lead: Record<string, string | null> = { self: null, adjacent: null, arc: null, nova: null, ranged: null, line: null, beam: null, cell: null, blink: null, dash: null, photon: null }
  const max = t.kind === "self" || t.kind === "nova" ? null : t.kind === "adjacent" || t.kind === "arc" ? 1 : (t.range ?? 1)
  const range = max === null ? null : t.minRange && t.minRange > 1 && t.minRange < max ? `${t.minRange}-${max}` : String(max)
  const aoe = t.kind === "arc" ? "aoeArc" : t.kind === "nova" ? "aoeNova" : t.kind === "beam" ? "aoeBeam" : t.kind === "cell" && t.radius ? "aoeBlast" : null
  return { lead: lead[t.kind] ?? null, range: t.kind === "photon" ? "Max" : range, aoe }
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
  overheat: L("Surchauffe {n}", "Overheat {n}"),
  portal: L("Ouvre un Trou de ver", "Open a Wormhole"),
  impact: L("Impact {n}", "Impact {n}"),
  echo: L("Réplique", "Replica"),
  replay: L("Rejoue la carte précédente", "Replay the previous card"),
  hijack: L("Piratage {n}", "Hijack {n}"),
  absorb: L("Absorption", "Absorb"),
  execute: L("Exécute à {n} PV ou moins", "Execute at {n} HP or less"),
  temporal: L("Temporelle", "Temporal"),
  voidify: L("Crée un Trou noir", "Create a Black hole"),
  plasma: L("Répand du plasma", "Spill plasma"),
  heal: L("Répare {n}", "Repair {n}"),
  selfdmg: L("Perds {n} PV", "Lose {n} HP"),
  corrupt: L("+{n} Corruption", "+{n} Corruption"),
  lifesteal: L("Vol de vie", "Lifesteal"),
  blockdmg: L("Inflige ton Armure", "Deal your Block"),
  chain: L("Chaîne +{n}", "Chain +{n}"),
  decrypt: L("Décrypte", "Decrypt"),
  swap: L("Échange de place", "Swap places"),
  fracturedmg: L("Inflige {n}× sa Fracture", "Deal {n}× its Fracture"),
  empower: L("+{n} Puissance", "+{n} Power"),
  activate: L("Tes automates agissent", "Your automatons act"),
  repair: L("Répare tes automates de {n}", "Repair your automatons by {n}"),
  weaken: L("Affaiblit {n}", "Weaken {n}"),
  spikes: L("Charge réactive {n}", "Reactive Charge {n}"),
  plunder: L("Pille {n}", "Plunder {n}"),
  irradiate: L("Fracture {n} à tous", "Fracture {n} to all"),
  overclock: L("Automates +{n} puissance", "Automatons +{n} power"),
  meltdown: L("Double sa Brûlure", "Double its Burn"),
  spill: L("Déverse du caloporteur", "Spill coolant"),
  spilln: L("Fuite {n}", "Leak {n}"),
  coolshell: L("Obus de caloporteur {n}", "Coolant shell {n}"),
  immerse: L("Immerge {n}", "Immerse {n}"),
  siphon: L("Siphon {n}", "Siphon {n}"),
  spore: L("Pose une spore", "Plant a spore"),
  catalyze: L("Catalyse {n}", "Catalyze {n}"),
  hatch: L("Éclosion (+{n})", "Hatch (+{n})"),
  snare: L("Englue", "Snare"),
  bleed: L("Saignement {n}", "Bleed {n}"),
  redline: L("Surrégime {n}", "Redline {n}"),
  transfuse: L("Transfusion", "Transfusion"),
  zap: L("Éclair {n}", "Zap {n}"),
  static: L("+1 Charge", "+1 Charge"),
  overload: L("Double tes Charges", "Double your Charges"),
  discharge: L("Décharge {n}", "Discharge {n}"),
  acid: L("Corrosion {n}", "Corrode {n}"),
  dissolve: L("Dissout {n}", "Dissolve {n}"),
  cloak: L("Camouflage +{n} Armure", "Cloak +{n} Block"),
  ambush: L("Embuscade {n}", "Ambush {n}"),
  resonance: L("Résonance {n}", "Resonance {n}"),
  phaseshield: L("Phase {n}", "Phase {n}"),
  crescendo: L("Timing", "Timing"),
  warp: L("Téléporte un automate", "Teleport an automaton"),
  silence: L("Silence", "Silence"),
  geostrike: L("Géofrappe {n}", "Geostrike {n}"),
  planet: L("Planète {n}", "Planet {n}"),
  chill: L("Givre {n}", "Frost {n}"),
  cryolance: L("Lance cryo {n}", "Cryo lance {n}"),
  blackhole: L("Trou noir", "Black hole"),
  pulsar: L("Pulsar", "Pulsar"),
  sanctify: L("Station spatiale", "Space station"),
  kindle: L("Étoile, Brûlure {n}", "Star, Burn {n}"),
  bifurcate: L("Bifurcation", "Bifurcation"),
  fluctuate: L("Fluctuation", "Fluctuation"),
  observe: L("Observe l'état", "Observe the state"),
  snipe: L("Tir précis {n}", "Snipe {n}"),
  recoil: L("Recul {n}", "Recoil {n}"),
  photon: L("Rayon {n}", "Beam {n}"),
  prism: L("Invoque un Prisme", "Summon a Prism"),
  focus: L("Focalisation {n}", "Focus {n}"),
  dazzle: L("Éblouit {n}", "Dazzle {n}"),
  antimatter: L("Antimatière {n}", "Antimatter {n}"),
  bribe: L("Pot-de-vin", "Bribe"),
  escalate: L("Escalade {n}", "Escalation {n}"),
  nanoheal: L("Nanosoin {n}", "Nanoheal {n}"),
  lockon: L("Verrou {n}", "Lock-on {n}"),
  trap: L("Pose un piège", "Set a trap"),
  bomb: L("Pose une bombe", "Plant a bomb"),
  persist: L("Rémanence", "Persistence"),
  protect: L("Protection {n}", "Protection {n}"),
  tremor: L("Secousse {n}", "Tremor {n}"),
  ripple: L("Onde {n}", "Wave {n}"),
  quakeshell: L("Obus sismique {n}", "Seismic shell {n}"),
  centrifuge: L("Centrifuge {n}", "Centrifuge {n}"),
  magnet: L("Aimant {n}", "Magnet {n}"),
  ricochet: L("Ricochet {n}", "Ricochet {n}"),
  impulse: L("Impulsion {n}", "Impulse {n}"),
  hunt: L("Traque {n}", "Hunt {n}"),
  conserve: L("Conservation", "Conservation"),
  recycle: L("Recyclage {n}", "Recycle {n}"),
  finale: L("Salve finale {n}", "Final salvo {n}"),
  cover: L("À couvert {n}", "Cover {n}"),
  retaliate: L("Représailles {n}", "Retaliation {n}"),
  recall: L("Rappel", "Recall"),
  breach: L("Brèche", "Breach"),
  breachdmg: L("Brèche {n}", "Breach {n}"),
  breachhits: L("Brèche {n} ×{h}", "Breach {n} ×{h}"),
  dephase: L("Déphasage", "Dephase"),
  loot: L("Butin +{n}", "Loot +{n}"),
  salvage: L("Récup {n}", "Salvage {n}"),
  arsenal: L("Arsenal {n}", "Arsenal {n}"),
  hoard: L("Magot {n}", "Hoard {n}"),
  aftershock: L("Contrecoup {n}", "Aftershock {n}"),
  exhaust: L("Épuisable", "Exhaust"),
}

function crystalSuffix(v: "heal" | "block" | undefined, lang: Lang): string {
  if (!v) return ""
  return lang === "fr" ? (v === "heal" ? " de réparation" : " d'armure") : v === "heal" ? " repair" : " armor"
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
  const burst = e.v === "heal" ? (lang === "fr" ? "Éclat : réparation" : "Burst: repair") : e.v === "block" ? (lang === "fr" ? "Éclat : Armure" : "Burst: Block") : lang === "fr" ? "Éclat : dégâts" : "Burst: damage"
  return { title: name, lines: [`${BALANCE.crystalHp} ${hp}`, burst, ...extra], desc: TERRAIN.crystal.desc[lang] }
}

function multWord(x: number, lang: Lang): string {
  const fr = ["", "", "Double", "Triple", "Quadruple", "Quintuple", "Sextuple"]
  const en = ["", "", "Double", "Triple", "Quadruple", "Quintuple", "Sextuple"]
  return (lang === "fr" ? fr : en)[x] ?? (lang === "fr" ? `Multiplie par ${x}` : `Multiply by ${x}`)
}

export const ATTACK_FX = new Set(["photon", "dazzle", "antimatter", "immerse", "redline", "ambush", "resonance", "geostrike", "discharge", "dissolve", "snipe", "recoil", "escalate", "cryolance", "ricochet", "hunt", "finale", "retaliate", "arsenal", "hoard", "centrifuge", "magnet", "tremor", "ripple", "quakeshell", "spill", "coolshell", "planet", "impact"])
export const DEFENSE_FX = new Set(["cloak", "phaseshield", "cover"])

export function effectText(e: Effect, lang: Lang, mods?: Mods): string {
  if ("n" in e && typeof e.n === "number" && mods) {
    const plus = ATTACK_FX.has(e.k) ? mods.attackBonus : DEFENSE_FX.has(e.k) ? mods.blockBonus : 0
    if (plus) return effectText({ ...e, n: e.n + plus } as Effect, lang)
  }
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
    case "superpose":
      return lang === "fr" ? `Haut : ${effectText(e.up, lang, mods)} · Bas : ${effectText(e.down, lang, mods)}` : `Up: ${effectText(e.up, lang, mods)} · Down: ${effectText(e.down, lang, mods)}`
    case "meltdown":
    case "overload":
      if ((e.x ?? 2) !== 2) return tr(e.k === "meltdown" ? L("{m} sa Brûlure", "{m} its Burn") : L("{m} tes Charges", "{m} your Charges"), lang, { m: multWord(e.x ?? 2, lang) })
      return tr(FX[e.k], lang, {})
    case "spill":
      return e.n ? tr(FX.spilln, lang, { n: e.n }) : tr(FX.spill, lang, {})
    case "ulti":
      return tr(ULTI[e.a].fx, lang, { n: e.n })
    default:
      return tr(FX[e.k], lang, "n" in e ? { n: e.n } : {})
  }
}

export interface UltiParts {
  title: string
  condLabel: string
  cond: string
  note: string
  fxLabel: string
  fx: string
}

const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1)

export function ultiParts(a: string, lang: Lang): UltiParts | null {
  const d = ULTI[a as keyof typeof ULTI]
  if (!d) return null
  const fr = lang === "fr"
  const fx = d.effects.map((e) => effectText(e, lang).replace(/\.$/, "")).join(". ")
  return {
    title: fr ? `Ulti « ${d.name.fr} »` : `Ulti "${d.name.en}"`,
    condLabel: "Condition",
    cond: `${cap(d.need[lang].replace("{g}", String(d.goal)))}.`,
    note: fr ? "L'Ulti rejoint ta main (une fois par combat)." : "The Ulti joins your hand (once per combat).",
    fxLabel: fr ? "Effet" : "Effect",
    fx: `${cap(fx)}.`,
  }
}

export function ultiText(a: string, lang: Lang): string {
  const u = ultiParts(a, lang)
  if (!u) return ""
  return [u.title, `${u.condLabel}${lang === "fr" ? " : " : ": "}${u.cond}`, u.note, `${u.fxLabel}${lang === "fr" ? " : " : ": "}${u.fx}`].join("\n")
}

function superposeLines(e: Extract<Effect, { k: "superpose" }>, lang: Lang, mods?: Mods): string[] {
  return [tr(FX_NAME.superpose, lang), `• ${effectText(e.up, lang, mods)}`, `• ${effectText(e.down, lang, mods)}`]
}

function breachLine(e: Extract<Effect, { k: "dmg" }>, lang: Lang, mods?: Mods): string {
  const n = e.n + (mods?.attackBonus ?? 0)
  return e.hits ? tr(FX.breachhits, lang, { n, h: e.hits }) : tr(FX.breachdmg, lang, { n })
}

export function cardLines(card: Card, lang: Lang, mods?: Mods): string[] {
  const breach = hasBreach(card) && card.effects.some((e) => e.k === "dmg")
  const effects = (breach ? card.effects.filter((e) => e.k !== "breach") : card.effects).filter((e) => e.k !== "dephase")
  const parts = effects.flatMap((e) => (breach && e.k === "dmg" ? breachLine(e, lang, mods) : e.k === "crystal" && (card.target.kind === "arc" || card.target.kind === "nova") ? tr(card.target.kind === "arc" ? FX.crystalArc : FX.crystalNova, lang, { v: crystalSuffix(e.v, lang) }) : e.k === "superpose" ? superposeLines(e, lang, mods) : effectText(e, lang, mods)))

  if (card.exhaust && card.tpl !== "consumable") parts.push(tr(FX.exhaust, lang))
  if (card.temporal) parts.push(tr(FX.temporal, lang))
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
    [/^Répare$/, "heart"],
    [/^Cristal$|^Cristaux$/, "crystal"],
    [/^Étourdit$/, "stun"],
    [/^Repousse$/, "pushg"],
    [/^Attire$/, "pullg"],
    [/^Inflige$/, "dmg"],
    [/^Piratage$/, "charm"],
    [/^Absorption$/, "fang"],
    [/^Déplacement$/, "boot"],
    [/^Corruption$/, "corruption"],
    [/^Chaîne$/, "link"],
    [/^Impact$/, "boom"],
    [/^Combustion$/, "fire"],
    [/^Surchauffe$/, "fire"],
    [/^Trou de ver$/, "blink"],
    [/^Invoque$/, "gear"],
    [/^Épuisable$/, "exhaust"],
    [/^Temporelle$/, "ghost"],
    [/^Réplique$/, "ghost"],
    [/^Exécute$/, "skull"],
    [/^tir$/, "shoot"],
    [/^frappe$/, "strike"],
    [/^réparation$/, "heart"],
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
    [/^Hijack$/, "charm"],
    [/^Absorb$/, "fang"],
    [/^Move$/, "boot"],
    [/^Corruption$/, "corruption"],
    [/^Chain$/, "link"],
    [/^Impact$/, "boom"],
    [/^Combust$/, "fire"],
    [/^Overheat$/, "fire"],
    [/^Wormhole$/, "blink"],
    [/^Summon$/, "gear"],
    [/^Exhaust$/, "exhaust"],
    [/^Temporal$/, "ghost"],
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
  const parts = cardLines(card, lang, mods).filter((l) => l !== tr(FX.exhaust, lang) && l !== tr(FX.temporal, lang))
  if (!parts.length) parts.push(card.target.kind === "blink" ? (lang === "fr" ? `Téléportation (${targetLabel(card.target, lang)})` : `Teleport (${targetLabel(card.target, lang)})`) : targetLabel(card.target, lang))
  if (card.exhaust && card.tpl !== "consumable") parts.push(tr(FX.exhaust, lang))
  if (card.temporal) parts.push(tr(FX.temporal, lang))
  return parts.join(". ") + "."
}

export const KEYWORDS: Record<string, Loc> = {
  timeout: L("Timeout : la jauge de timing se remplit (une case à la fin de chaque tour ennemi, plus les cartes à horloge) puis se vide. À chaque Timeout, tes automates agissent, les ennemis réajustent leur visée, les mines stellaires explosent, les rayons des pulsars tournent, et certains passifs et certains boss réagissent.", "Timeout: the timing gauge fills (one cell at the end of every enemy turn, plus cards with a clock) then empties. On every Timeout, your automatons act, enemies re-aim, stellar mines explode, pulsar beams turn, and some passives and bosses react."),
  push: L("Repousse : éloigne la cible de toi. Collision (obstacle, unité, bord) : 2 dégâts. Trou noir : chute mortelle.", "Push: moves the target away from you. Collision (obstacle, unit, edge): 2 damage. Black hole: deadly fall."),
  pull: L("Attire : rapproche la cible de toi, avec les mêmes collisions.", "Pull: draws the target toward you, with the same collisions."),
  block: L("Armure : absorbe les dégâts jusqu'à ton prochain tour.", "Block: absorbs damage until your next turn."),
  burn: L("Brûlure X : X dégâts en fin de tour, puis -1. Contagion : à la fin de chaque tour, un ennemi en feu transmet la moitié de sa Brûlure aux ennemis adjacents (sans dépasser cette moitié).", "Burn X: X damage at end of turn, then -1. Contagion: at the end of each turn, a burning enemy passes half its Burn to adjacent enemies (never above that half)."),
  fracture: L("Fracture X : chaque coup reçu inflige +X. -1 par tour.\nDésintégration : un ennemi qui meurt fracturé explose et inflige X dégâts, sans aucun bonus, aux ennemis voisins.", "Fracture X: every hit taken deals +X. -1 per turn.\nDisintegration: an enemy that dies fractured explodes, dealing X damage, with no bonus, to adjacent enemies."),
  combust: L("Combustion ×X : consume toute la Brûlure de la cible et inflige X fois cette valeur, tout de suite.", "Combust ×X: consumes all of the target's Burn and deals X times that amount, right now."),
  overheat: L("Surchauffe X : tous les ennemis déjà en feu gagnent X Brûlure.", "Overheat X: every enemy already burning gains X Burn."),
  portal: L("Trou de ver : crée deux trous de ver liés, un sur ta case et un sur la case ciblée. Si le premier s'ouvre sous toi, tu le traverses aussitôt (ça ne compte pas comme un déplacement). Toute unité qui entre dans l'un (en marchant, poussée ou attirée) ressort par l'autre. Tant qu'un vaisseau occupe un bout, l'autre bout est un trou noir. Une seule paire à toi à la fois.", "Rift: creates two linked wormholes, one on your cell and one on the target cell. Any unit entering one (walking, pushed or pulled) comes out of the other. While a ship sits on one end, the other end is a black hole. Only one pair of yours at a time."),
  impact: L("Impact X : à ton arrivée, inflige X à chaque ennemi adjacent.", "Impact X: when you land, deal X to each adjacent enemy."),
  move: L("Déplacement : te déplacer d'une case adjacente sans dépenser d'énergie (touche une case en pointillés). Tu en as 1 par tour ; les bonus s'ajoutent pour ce tour.", "Move: step to an adjacent cell without spending energy (tap a dotted cell). You get 1 per turn; bonuses add to it for this turn."),
  echo: L("Réplique : ajoute à ta main une copie Temporelle de cette carte.", "Replica: adds a Temporal copy of this card to your hand."),
  replay: L("Rejoue : ajoute à ta main une copie Temporelle de la dernière carte jouée ce tour.", "Replay: adds a Temporal copy of the last card played this turn to your hand."),
  temporal: L("Temporelle : coûte 0 et s'épuise après usage ou en fin de tour (compte comme une carte épuisée pour tes passifs).", "Temporal: costs 0 and exhausts after use or at end of turn (counts as an exhausted card for your passives)."),
  hijack: L("Piratage X : tu prends le contrôle de la visée ennemie. L'ennemi s'en prend à l'ennemi le plus proche au lieu de toi, pour ses X prochaines attaques. Ses intentions changent tout de suite ; s'il ne peut atteindre personne, il se rapproche de ses alliés. Les boss sont immunisés.", "Hijack X: you take over the enemy's targeting. It attacks the nearest enemy instead of you, for its next X attacks. Its intents change right away; if it can't reach anyone, it moves toward its allies. Bosses are immune."),
  absorb: L("Absorption : chaque ennemi détruit par cette carte te donne +1 dégât sur toutes tes attaques jusqu'à la fin du combat.", "Absorb: each enemy destroyed by this card gives you +1 damage on all your attacks until the end of combat."),
  execute: L("Exécute X : tue la cible si elle a X PV ou moins, Armure ignorée.", "Execute X: kills the target if it has X HP or less, ignoring Block."),
  stun: L("Étourdi : saute sa prochaine action.", "Stunned: skips its next action."),
  chain: L("Chaîne +X : ajoute X Puissance à cette carte par carte déjà jouée ce tour. Uniquement sur les cartes qui infligent des dégâts ou donnent de l'Armure.", "Chain +X: adds X Power to this card per card already played this turn. Only on cards that deal damage or grant Block."),
  exhaust: L("Épuisable : retirée du combat après usage.", "Exhaust: removed from the combat after use."),
  lifesteal: L("Vol de vie : répare la moitié des dégâts infligés.", "Lifesteal: repairs half the damage dealt."),
  corrupt: L("Corruption X : ajoute X points de Corruption à ta run. Tous les 10 points, ton vaisseau subit une mutation néfaste.", "Corruption X: adds X Corruption points to your run. Every 10 points, your ship suffers a harmful mutation."),
  decrypt: L("Décrypte : un ennemi Brouillé montre ses intentions jusqu'à la fin du combat. Sans effet sur un ennemi non Brouillé.", "Decrypt: a Jammed enemy shows its intents until the end of combat. No effect on non-Jammed enemies."),
  crystal: L("Cristal : obstacle de 6 PV qui bloque tirs et passages. Les attaques l'abîment, une collision le brise net. En éclatant, il libère une puissance égale à ses PV avant le choc : un cristal de dégâts blesse chaque ennemi adjacent, un cristal de réparation te répare de la moitié, un cristal d'armure te donne autant d'Armure.", "Crystal: a 6 HP obstacle that blocks shots and movement. Attacks damage it, a collision shatters it outright. When it bursts it releases power equal to its HP before the hit: a damage crystal hurts each adjacent enemy, a repair crystal repairs you for half, an armor crystal gives you that much Block."),
  shatter: L("Brise tous les Cristaux du plateau : chacun projette ses éclats (4 + le bonus) sur les ennemis adjacents. Un ennemi entouré de plusieurs cristaux est touché plusieurs fois.", "Shatters every Crystal on the board: each sprays its shards (4 + the bonus) on adjacent enemies. An enemy next to several crystals is hit several times."),
  voidify: L("Trou noir : crée un trou noir sur une case vide. Un ennemi poussé dedans meurt (un boss se rattrape au bord, l'antigravité protège) ; toi, tu perds 10 PV et restes au bord.", "Black hole: creates a black hole on an empty cell. An enemy pushed in dies (a boss clings to the edge, antigravity protects); you lose 10 HP and stay on the edge."),
  plasma: L("Nappe de plasma : toute unité qui la traverse, s'y arrête, y est poussée ou y finit son tour subit 2 dégâts et Brûlure 2.", "Plasma pool: any unit that crosses it, stops on it, is pushed onto it or ends its turn there takes 2 damage and Burn 2."),
  blockdmg: L("Inflige des dégâts égaux à ton Armure actuelle.", "Deals damage equal to your current Block."),
  swap: L("Échange : tu prends la place de la cible et inversement.", "Swap: you and the target exchange places."),
  fracturedmg: L("Dégâts × Fracture : inflige des dégâts multipliés par la Fracture de la cible.", "Damage × Fracture: deals damage multiplied by the target's Fracture."),
  activate: L("Surcharge : tes automates agissent immédiatement, en plus de leur action au timeout.", "Overclock: your automatons act right now, on top of their timeout action."),
  repair: L("Réparation : rend des PV à tous tes automates.", "Repair: restores HP to all your automatons."),
  weaken: L("Affaiblit X : réduit de X les dégâts de la prochaine attaque annoncée de la cible.", "Weaken X: reduces the target's next telegraphed attack by X damage."),
  spikes: L("Charge réactive X : le prochain ennemi qui te frappe au corps à corps subit X dégâts, puis la charge est consommée.", "Reactive Charge X: the next enemy that hits you in melee takes X damage, then the charge is used up."),
  plunder: L("Pille X : gagne X éclats par ennemi touché.", "Plunder X: gain X shards per enemy hit."),
  irradiate: L("Irradiation : applique de la Fracture à tous les ennemis du plateau.", "Irradiate: applies Fracture to every enemy on the board."),
  overclock: L("Calibrage : tous tes automates gagnent définitivement de la puissance.", "Tune-up: all your automatons permanently gain power."),
  meltdown: L("Fusion : la Brûlure de la cible est doublée.", "Meltdown: the target's Burn is doubled."),
  spill: L("Fuite X : les cases de sol autour du vaisseau se couvrent de fluide caloporteur, puis la fuite inflige X dégâts. Une unité dans le caloporteur subit +1 dégât par coup et dérive d'une case de plus quand on la pousse.", "Leak X: floor cells around the ship get covered in coolant, then the leak deals X damage. A unit in coolant takes +1 damage per hit and drifts one extra cell when pushed."),
  coolshell: L("Obus de caloporteur X : les cases de sol de la zone visée se couvrent de fluide caloporteur, puis l'obus inflige X dégâts. Une unité dans le caloporteur subit +1 dégât par coup et dérive d'une case de plus quand on la pousse.", "Coolant shell X: floor cells in the targeted area get covered in coolant, then the shell deals X damage. A unit in coolant takes +1 damage per hit and drifts one extra cell when pushed."),
  immerse: L("Immersion X : X dégâts, doublés si la cible est dans le caloporteur.", "Immerse X: X damage, doubled if the target stands in coolant."),
  siphon: L("Siphon X : attire tous les ennemis de X cases vers toi.", "Siphon X: pulls every enemy X cells toward you."),
  spore: L("Spore : se pose sur un sol libre, même sous une unité. Mûrit d'un cran à chacun de tes tours ; au 3e cran, elle éclot en zone sur elle et autour : 4 dégâts (+1 par autre spore posée) et te répare si tu es dans la zone. Germe aussitôt dans le caloporteur ou près d'une étoile.", "Spore: planted on open ground, even under a unit. Matures one step each of your turns; at step 3 it hatches in a zone on and around it: 4 damage (+1 per other planted spore) and repairs you if you are in the zone. Sprouts at once in coolant or next to a star."),
  catalyze: L("Catalyse X : toutes tes spores mûrissent de X crans.", "Catalyze X: all your spores mature X steps."),
  hatch: L("Éclosion : toutes tes spores éclosent tout de suite, avec +X dégâts.", "Hatch: all your spores hatch right now, with +X damage."),
  snare: L("Englué : l'ennemi ne peut pas se déplacer à son prochain tour (sauf les gardiens).", "Snared: the enemy cannot move on its next turn (guardians excepted)."),
  bleed: L("Saignement X : l'ennemi perd X PV à chaque fois qu'il se déplace ou est déplacé (poussée, attraction…). -1 par tour.", "Bleed X: the enemy loses X HP every time it moves or is moved (push, pull…). -1 per turn."),
  redline: L("Surrégime X : X dégâts, +1 par tranche de 5 PV qui te manquent.", "Redline X: X damage, +1 per 5 HP you are missing."),
  transfuse: L("Transfusion : consomme toute ton Armure et te rend la moitié en PV.", "Transfusion: consumes all your Block and restores half of it as HP."),
  zap: L("Arc électrique X : si cette attaque déclenche une Surcharge, la Chaîne d'éclairs se propage à X case(s) de plus (un ennemi à 1+X cases d'un ennemi touché est touché aussi).", "Arc X: if this attack triggers an Overcharge, the Chain lightning spreads X more cell(s) (an enemy within 1+X cells of a hit enemy is hit too)."),
  static: L("Charge : chaque carte Ionique jouée ajoute 1 Charge. À 3 Charges, n'importe quelle carte qui blesse déclenche une Surcharge (-3 Charges) : une Chaîne d'éclairs part de ses cibles et des ennemis collés à toi, puis se propage à chaque ennemi collé à un ennemi touché ; 4 dégâts à chacun, tous en même temps.", "Charge: every Ionics card played adds 1 Charge. At 3 Charges, any damaging card triggers an Overcharge (-3 Charges): a Chain lightning starts from its targets and enemies next to you, then spreads to every enemy next to an enemy already hit; 4 damage each, all at once."),
  overload: L("Survoltage : double tes Charges (+1 au minimum).", "Overload: doubles your Charges (at least +1)."),
  discharge: L("Décharge X : X dégâts par Charge, puis vide tes Charges.", "Discharge X: X damage per Charge, then empties your Charges."),
  acid: L("Corrosion X : retire l'Armure de l'ennemi ; pendant X tours il ne peut plus gagner d'Armure ni être réparé, et ses collisions lui font double dégâts.", "Corrode X: strips the enemy's Block; for X turns it cannot gain Block or be repaired, and collisions deal it double damage."),
  dissolve: L("Dissolution X : retire l'Armure de la cible puis inflige X dégâts, doublés si elle est Corrodée.", "Dissolve X: strips the target's Block, then deals X damage, doubled if it is Corroded."),
  cloak: L("Camouflage : jusqu'à ton prochain tour, les ennemis préparent leurs attaques sur ta dernière position connue. Bouge pour les esquiver.", "Cloak: until your next turn, enemies plan their attacks on your last known position. Move to dodge them."),
  ambush: L("Embuscade X : X dégâts, +50 % si tu es Camouflé ou l'étais au tour ennemi.", "Ambush X: X damage, +50% if you are Cloaked or were during the enemy turn."),
  resonance: L("Résonance X : X dégâts, +2 par case remplie de la jauge de timing.", "Resonance X: X damage, +2 per filled cell of the timing gauge."),
  timing: L("Jauge de timing : elle gagne une case à la fin de chaque tour ennemi et avec les cartes à horloge ; pleine (3 cases), les ennemis réajustent leurs attaques et elle se vide.", "Timing gauge: it gains one cell at the end of every enemy turn and with cards with a clock; when full (3 cells), enemies re-aim their attacks and it empties."),
  phaseshield: L("Bouclier phasé X : X Armure, +2 par case remplie de la jauge de timing.", "Phase shield X: X Block, +2 per filled cell of the timing gauge."),
  warp: L("Téléportation : l'automate le plus proche de la case ciblée s'y téléporte.", "Teleport: the automaton closest to the target cell teleports there."),
  crescendo: L("Timing : remplit une case de la jauge de timing sans bouger (peut déclencher le timeout et le réajustement ennemi).", "Timing: fills one cell of the timing gauge without moving (may trigger the timeout and the enemy re-aim)."),
  forgetick: L("Cadence mécanique : effet d'horloge sur tes cartes Robotique, qui remplit une case de la jauge de timing (peut déclencher le timeout et faire agir tes automates).", "Mechanical cadence: clock effect on your Robotics cards, filling one cell of the timing gauge (may trigger the timeout and make your automatons act)."),
  silence: L("Silence : étourdit tous les ennemis adjacents et vide ta jauge de timing.", "Silence: stuns every adjacent enemy and empties your timing gauge."),
  geostrike: L("Frappe tellurique X : X dégâts, +2 par case de terrain spécial (trou noir, planète, étoile, pulsar, cristal, station spatiale, plasma, caloporteur…) autour de la cible.", "Telluric strike X: X damage, +2 per special terrain cell (black hole, planet, star, pulsar, crystal, space station, plasma, coolant…) around the target."),
  chill: L("Givre X : ajoute X Givre. À 3 Givre, l'ennemi est gelé et passe son tour.", "Frost X: adds X Frost. At 3 Frost, the enemy freezes and skips its turn."),
  cryolance: L("Lance cryo X : X dégâts, doublés sur un ennemi gelé.", "Cryo lance X: X damage, doubled against a frozen enemy."),
  planet: L("Planète X : fait apparaître une planète sur une case vide. Onde sismique à la pose : X dégâts aux ennemis adjacents, repoussés d'une case.", "Planet X: raises a planet on an empty cell. Seismic wave on landing: X damage to adjacent enemies, pushed back one cell."),
  blackhole: L("Trou noir : creuse un trou noir sur une case vide. Un ennemi qui y est poussé meurt.", "Black hole: opens a black hole on an empty cell. An enemy pushed into it dies."),
  pulsar: L("Pulsar : allume un pulsar sur une case vide, orienté vers le plus d'ennemis. Il tire son double rayon à la fin de ton tour, toi compris.", "Pulsar: ignites a pulsar on an empty cell, aimed at the most enemies. It fires its double beam at the end of your turn, you included."),
  sanctify: L("Station spatiale : déploie une station sur une case vide. Commencer ton tour dessus : pioche 1 carte de plus. Y finir ton tour : répare 10 % de tes PV max.", "Space station: deploys a station on an empty cell. Starting your turn on it: draw 1 extra card. Ending your turn on it: repairs 10% of your max HP."),
  kindle: L("Étoile X : allume une étoile sur une case vide ; les ennemis adjacents subissent Brûlure X.", "Star X: ignites a star on an empty cell; adjacent enemies get Burn X."),
  bifurcate: L("Bifurcation : après l'attaque, l'état quantique est mesuré. Haut : l'attaque frappe une seconde fois. Bas : la carte te rend son coût en Énergie.", "Bifurcation: after the attack, the quantum state is measured. Up: the attack strikes a second time. Down: the card refunds its Energy cost."),
  superpose: L("Superposition : l'état quantique est mesuré. Haut déclenche le premier effet, Bas le second.", "Superposition: the quantum state is measured. Up triggers the first effect, Down the second."),
  fluctuate: L("Fluctuation : au hasard, +2 Énergie, pioche 2, +10 Armure ou 8 dégâts à un ennemi.", "Fluctuation: at random, +2 Energy, draw 2, +10 Block or 8 damage to an enemy."),
  observe: L("Observation : ta prochaine mesure quantique (Superposition, Bifurcation…) donne forcément Haut.", "Observe: your next quantum measurement (Superposition, Bifurcation…) is guaranteed Up."),
  snipe: L("Tir précis X : X dégâts, +1 par case de distance. Sans ligne de vue : vise par-dessus les obstacles.", "Snipe X: X damage, +1 per cell of distance. No line of sight needed: aims over obstacles."),
  recoil: L("Tir de recul X : X dégâts et +1 déplacement.", "Recoil shot X: X damage and +1 move."),
  photon: L("Rayon photonique X : X dégâts en ligne droite, portée infinie. Le rayon rebondit sur les planètes, les étoiles et les automates, et file jusqu'à sortir du plateau (sans rebond restant, il traverse les obstacles) ; touché de face, un obstacle divise le rayon en deux, de chaque côté ; rebondir sur une étoile ou un pulsar double sa puissance. Il se divise en deux sur les cristaux et se décompose sur les prismes (Prisme). Chaque ennemi touché subit toute la puissance du rayon ; ensuite, le rayon perd la moitié de sa puissance, le traverse et rebondit aussi sur lui. 5 rebonds de base.", "Photonic beam X: X damage in a straight line, infinite range. The beam bounces off planets, stars and automatons, and flies on until it leaves the board (with no bounce left, it passes through obstacles); hit head-on, an obstacle splits the beam in two, one on each side; bouncing off a star or pulsar doubles its power. It splits in two on crystals and breaks up on prisms (Prism). Each enemy hit takes the beam's full power; the beam then loses half its power, passes through and also bounces off it. 5 bounces by default."),
  prism: L("Prisme : invoque un prisme sur une case vide. Il bloque les passages, décompose un Rayon photonique en 3 faisceaux colorés (rouge : Brûlure 2, violet : Fracture 1, bleu : Givre 1), puis explose et inflige 6 dégâts aux cases voisines. La couleur suit le faisceau à travers ses rebonds.", "Prism: summons a prism on an empty cell. It blocks movement, splits a Photonic beam into 3 colored beams (red: Burn 2, violet: Fracture 1, blue: Frost 1), then explodes and deals 6 damage to neighbouring cells. The color follows the beam through its bounces."),
  focus: L("Focalisation X : ton prochain Rayon photonique gagne +X de puissance, et son premier rebond double sa puissance, comme sur une étoile.", "Focus X: your next Photonic beam gains +X power, and its first bounce doubles its power, as off a star."),
  dazzle: L("Éblouissement X : Rayon photonique de X dégâts ; chaque ennemi touché est en plus Affaibli de 1.", "Dazzle X: Photonic beam of X damage; every enemy hit is also Weakened by 1."),
  antimatter: L("Antimatière X : vise un ennemi ou une planète.\nSur un ennemi : il subit X dégâts.\nSur une planète : elle est détruite et chaque ennemi autour d'elle subit X dégâts.", "Antimatter X: targets an enemy or a planet.\nOn an enemy: it takes X damage.\nOn a planet: it is destroyed and every enemy around it takes X damage."),
  bribe: L("Pot-de-vin : dépense 20 éclats, la cible passe son prochain tour.", "Bribe: spend 20 shards, the target skips its next turn."),
  escalate: L("Escalade X : X dégâts, +3 à chaque fois que tu joues une Escalade dans ce combat.", "Escalation X: X damage, +3 every time you play an Escalation this combat."),
  nanoheal: L("Nanoréparation X : te répare de X ainsi que tous tes alliés.", "Nanorepair X: repairs you and all your allies for X."),
  lockon: L("Verrouillage X : la cible subit +X à chaque coup, jusqu'à la fin du combat.", "Lock-on X: the target takes +X from every hit, until the end of the combat."),
  trap: L("Piège : invisible pour les ennemis. Un ennemi qui y passe ou y est poussé subit 6 dégâts et reste englué un tour. Frappe le piège : il stocke le double des dégâts et les restitue quand il se déclenche, sur la plus grande zone reçue.", "Trap: invisible to enemies. An enemy that walks or is pushed onto it takes 6 damage and is snared for a turn. Hit the trap: it stores double the damage and releases it when sprung, over the largest area it received."),
  bomb: L("Bombe : explose à la fin de ton 2e tour : 6 dégâts à toutes les unités autour, toi compris.", "Bomb: explodes at the end of your 2nd turn: 6 damage to every unit around, you included."),
  tremor: L("Secousse X : X dégâts et Fracture 1 à chaque ennemi touché.", "Tremor X: X damage and Fracture 1 to every enemy hit."),
  ripple: L("Onde X : X dégâts sur toutes les cases autour de toi, puis l'onde continue d'avancer en perdant la moitié de sa puissance à chaque case (arrondi au supérieur). Elle s'arrête sous 1.", "Wave X: X damage to every cell around you, then the wave keeps spreading, losing half its power each cell (rounded up). It stops below 1."),
  quakeshell: L("Obus sismique X : une Onde X qui part de la case visée (X dégâts sur la case et autour, puis moitié à chaque case plus loin).", "Seismic shell X: a Wave X starting from the targeted cell (X damage on it and around it, then half for each further cell)."),
  centrifuge: L("Centrifugeuse X : les ennemis autour de toi tournent d'une case autour de toi (ils peuvent percuter un obstacle ou tomber), puis subissent X dégâts, +2 par case remplie de ta jauge de timing.", "Centrifuge X: enemies around you spin one cell around you (they may collide or fall), then take X damage, +2 per filled cell of your timing gauge."),
  magnet: L("Aimant X : attire d'une case vers le point visé les ennemis à 2 ou 3 cases, puis inflige X dégâts à tout ce qui est au point visé et juste autour.", "Magnet X: pulls enemies 2 or 3 cells away one cell toward the target point, then deals X damage to everything on and right around it."),
  ricochet: L("Ricochet X : X dégâts. Haut : rebondit sur l'ennemi le plus proche (2 cases) et recommence, jusqu'à 4 rebonds.", "Ricochet X: X damage. Up: bounces to the nearest enemy (2 cells) and repeats, up to 4 bounces."),
  impulse: L("Impulsion X : repousse de X. Haut : repousse de 3×X à la place.", "Impulse X: pushes X. Up: pushes 3×X instead."),
  hunt: L("Traque X : X dégâts, doublés si la cible n'a aucun autre ennemi au contact.", "Hunt X: X damage, doubled if the target has no other enemy next to it."),
  conserve: L("Conservation : ton Énergie non dépensée passe au tour suivant (3 maximum).", "Conservation: your unspent Energy carries over to the next turn (3 at most)."),
  recycle: L("Recyclage X : choisis jusqu'à X cartes de ta main, défausse-les et pioche-en autant.", "Recycle X: choose up to X cards from your hand, discard them and draw as many."),
  finale: L("Salve finale X : X dégâts, doublés si c'est la dernière carte de ta main.", "Final salvo X: X damage, doubled if it is the last card in your hand."),
  cover: L("À couvert X : X Armure, +2 par case voisine qui contient un terrain ou une de tes invocations.", "Cover X: X Block, +2 per neighbouring cell holding a terrain or one of your summons."),
  retaliate: L("Représailles X : X dégâts, plus la moitié des PV perdus depuis la fin de ton dernier tour.", "Retaliation X: X damage, plus half the HP lost since the end of your last turn."),
  recall: L("Rappel : te ramène à la case où tu as commencé le tour.", "Recall: brings you back to the cell where you started the turn."),
  breach: L("Brèche : les dégâts de cette attaque ignorent l'Armure et les boucliers.", "Breach: this attack's damage ignores Block and shields."),
  loot: L("Butin +X : chaque ennemi tué par cette carte lâche X ressource(s) de plus.", "Loot +X: every enemy killed by this card drops X more resource(s)."),
  salvage: L("Récupération X : gagne X ressource(s) au hasard (ajoutées au butin du combat).", "Salvage X: gain X random resource(s) (added to the combat's loot)."),
  arsenal: L("Arsenal X : X dégâts, +2 par objet clé dans ton inventaire.", "Arsenal X: X damage, +2 per key item in your inventory."),
  hoard: L("Magot X : X dégâts, +3 par palier de 50 éclats possédés (50, 100, 150…).", "Hoard X: X damage, +3 per tier of 50 shards owned (50, 100, 150…)."),
  dephase: L("Déphasage : téléportation d'autant de cases que de crans chargés dans ta jauge de timing. Elle ne vide pas la jauge et ne la remplit pas.", "Dephase: teleport as many cells as charged notches in your timing gauge. It neither empties nor fills the gauge."),
  aftershock: L("Contrecoup X : X dégâts aux ennemis juste autour de la zone touchée.", "Aftershock X: X damage to enemies right around the area hit."),
  persist: L("Rémanence : ton Armure n'est pas remise à zéro au début de ton prochain tour.", "Persistence: your Block is not reset at the start of your next turn."),
  protect: L("Protection X : annule entièrement les X prochaines instances de dégâts que tu subis pendant ce combat.", "Protection X: fully cancels the next X instances of damage you take this combat."),
  bossEdge: L("Se rattrape au bord des trous noirs au lieu d'y tomber, mais subit une collision doublée.", "Clings to the edge of black holes instead of falling in, but takes double collision damage."),
  bossKit: L("Gardien : gagne {c} Armure à la fin de chaque tour ennemi. Après un étourdissement, il est Tenace (immunisé) pendant 3 tours. Phase 2 (sous la moitié de ses PV) : +2 aux attaques et appelle 1 renfort. Seul sur le plateau, il enrage : +1 aux attaques à chaque tour (max +2).", "Guardian: gains {c} Block at the end of every enemy turn. After being stunned, it is Tenacious (immune) for 3 turns. Phase 2 (below half HP): +2 to attacks and calls 1 reinforcement. Alone on the board, it rages: +1 to attacks every turn (max +2)."),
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
  blink: L("Téléportation : tu te déplaces instantanément vers une case libre. Contient Timing : la carte gagne automatiquement Timing et remplit un cran de ta jauge.", "Teleport: move instantly to a free cell. Contains Timing: the card automatically gains Timing and fills one notch of your gauge."),
  dash: L("Ruée : tu fonces en ligne droite et frappes ce qui t'arrête. Contient Timing : la carte gagne automatiquement Timing et remplit un cran de ta jauge.", "Rush: dash in a straight line and hit whatever stops you. Contains Timing: the card automatically gains Timing and fills one notch of your gauge."),
}

export function cardKeywords(card: Card): string[] {
  const out = new Set<string>([card.target.kind])
  for (const e of card.effects) if (KEYWORDS[e.k]) out.add(e.k)
  for (const e of card.effects) if (e.k === "summon") out.add("automaton")
  if (card.effects.some((e) => e.k === "push" || e.k === "pull" || e.k === "dmg")) out.add("push")
  if (!card.effects.some((e) => e.k === "push")) out.delete("push")
  if (card.target.kind === "blink" || card.target.kind === "dash" || card.effects.some((e) => ["resonance", "phaseshield", "crescendo", "forgetick", "silence"].includes(e.k))) out.add("timing")
  if (card.effects.some((e) => ["fracturedmg", "irradiate", "tremor"].includes(e.k))) out.add("fracture")
  if (card.exhaust && card.tpl !== "consumable") out.add("exhaust")
  if (card.temporal || card.effects.some((e) => e.k === "echo" || e.k === "replay")) out.add("temporal")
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
  plasma: L("Nappe de plasma", "Plasma pool"),
  combust: L("Combustion", "Combust"),
  overheat: L("Surchauffe", "Overheat"),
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
  "summon:mender": L("Invoque un Réparateur", "Summon a Mender"),
  "summon:seismic": L("Invoque un Sismique", "Summon a Seismic"),
  "summon:condenser": L("Invoque un Condensateur", "Summon a Condenser"),
  activate: L("Surcharge des automates", "Overclock automatons"),
  repair: L("Réparation des automates", "Repair automatons"),
  weaken: L("Affaiblissement", "Weaken"),
  spikes: L("Charge réactive", "Reactive Charge"),
  plunder: L("Pillage", "Plunder"),
  irradiate: L("Irradiation", "Irradiate"),
  overclock: L("Calibrage des automates", "Automaton tune-up"),
  meltdown: L("Fusion", "Meltdown"),
  spill: L("Fuite", "Leak"),
  coolshell: L("Obus de caloporteur", "Coolant shell"),
  immerse: L("Immersion", "Immerse"),
  siphon: L("Siphon", "Siphon"),
  spore: L("Spore", "Spore"),
  catalyze: L("Catalyse", "Catalyze"),
  hatch: L("Éclosion", "Hatch"),
  snare: L("Engluement", "Snare"),
  bleed: L("Saignement", "Bleed"),
  redline: L("Surrégime", "Redline"),
  transfuse: L("Transfusion", "Transfusion"),
  zap: L("Arc électrique", "Arc"),
  static: L("Charge statique", "Static charge"),
  overload: L("Survoltage", "Overload"),
  discharge: L("Décharge", "Discharge"),
  acid: L("Corrosion", "Corrode"),
  dissolve: L("Dissolution", "Dissolve"),
  cloak: L("Camouflage", "Cloak"),
  ambush: L("Embuscade", "Ambush"),
  resonance: L("Résonance", "Resonance"),
  phaseshield: L("Bouclier phasé", "Phase shield"),
  crescendo: L("Timing", "Timing"),
  warp: L("Téléportation d'automate", "Automaton teleport"),
  forgetick: L("Cadence mécanique", "Mechanical cadence"),
  silence: L("Silence", "Silence"),
  geostrike: L("Frappe tellurique", "Telluric strike"),
  planet: L("Planète", "Planet"),
  chill: L("Givre", "Frost"),
  cryolance: L("Lance cryo", "Cryo lance"),
  blackhole: L("Trou noir", "Black hole"),
  pulsar: L("Pulsar", "Pulsar"),
  sanctify: L("Station spatiale", "Space station"),
  kindle: L("Étoile", "Star"),
  bloodlet: L("Saignée", "Bloodletting"),
  bifurcate: L("Bifurcation", "Bifurcation"),
  superpose: L("Superposition", "Superposition"),
  fluctuate: L("Fluctuation", "Fluctuation"),
  observe: L("Observation", "Observe"),
  snipe: L("Tir précis", "Snipe"),
  pierce: L("Obus perforant", "Piercing shell"),
  recoil: L("Tir de recul", "Recoil shot"),
  photon: L("Rayon photonique", "Photonic beam"),
  prism: L("Prisme", "Prism"),
  focus: L("Focalisation", "Focus"),
  dazzle: L("Éblouissement", "Dazzle"),
  antimatter: L("Antimatière", "Antimatter"),
  bribe: L("Pot-de-vin", "Bribe"),
  escalate: L("Escalade", "Escalation"),
  nanoheal: L("Nanoréparation", "Nanorepair"),
  lockon: L("Verrouillage", "Lock-on"),
  trap: L("Piège", "Trap"),
  bomb: L("Bombe", "Bomb"),
  persist: L("Rémanence", "Persistence"),
  protect: L("Protection", "Protection"),
  tremor: L("Secousse", "Tremor"),
  ripple: L("Onde", "Wave"),
  quakeshell: L("Obus sismique", "Seismic shell"),
  centrifuge: L("Centrifugeuse", "Centrifuge"),
  magnet: L("Aimant", "Magnet"),
  ricochet: L("Ricochet", "Ricochet"),
  impulse: L("Impulsion", "Impulse"),
  hunt: L("Traque", "Hunt"),
  conserve: L("Conservation", "Conservation"),
  recycle: L("Recyclage", "Recycle"),
  finale: L("Salve finale", "Final salvo"),
  cover: L("À couvert", "Cover"),
  retaliate: L("Représailles", "Retaliation"),
  recall: L("Rappel", "Recall"),
  breach: L("Brèche", "Breach"),
  dephase: L("Déphasage", "Dephase"),
  loot: L("Butin", "Loot"),
  salvage: L("Récupération", "Salvage"),
  arsenal: L("Arsenal", "Arsenal"),
  hoard: L("Magot", "Hoard"),
  aftershock: L("Contrecoup", "Aftershock"),
  seism: L("Onde de choc", "Shockwave"),
  bulwark: L("Rempart sismique", "Seismic bulwark"),
  cryoray: L("Rayon cryo", "Cryo ray"),
  blizzard: L("Blizzard", "Blizzard"),
  shockwave: L("Rayon sismique", "Seismic beam"),
  wave: L("Jet de pression", "Pressure jet"),
  phasestep: L("Phase furtive", "Phase step"),
  stun: L("Étourdit", "Stun"),
  decrypt: L("Décryptage", "Decrypt"),
  energy: L("Énergie", "Energy"),
  hijack: L("Piratage", "Hijack"),
  lifesteal: L("Vol de vie", "Lifesteal"),
  selfdmg: L("Sacrifice de PV", "HP sacrifice"),
  corrupt: L("Corruption", "Corruption"),
  absorb: L("Absorption", "Absorb"),
  execute: L("Exécution", "Execute"),
}

export const ASPECT_PERK: Record<string, Loc> = {
  gravitics: L("Atout Antigravité : tes poussées et attractions déplacent d'une case de plus, et le vide ne te fait jamais tomber.", "Antigravity perk: your pushes and pulls move one cell further, and the void never makes you fall."),
  plasma: L("Atout Thermique : la Brûlure des ennemis leur inflige +1 à chaque tour, et tu es immunisé à la Brûlure et aux nappes de plasma.", "Thermal perk: enemy Burn deals +1 each turn, and you are immune to Burn and plasma pools."),
  refraction: L("Atout Accrétion : tes cristaux gagnent 1 PV à la fin de chacun de tes tours, et tu ne perds que la moitié de ton Armure entre deux tours.", "Accretion perk: your crystals gain 1 HP at the end of each of your turns, and you only lose half your Block between turns."),
  fission: L("Atout Criticité : la Fracture des ennemis ne diminue plus à la fin de leur tour, tes Désintégrations donnent 1 Fracture aux ennemis voisins, et tes coups infligent +2 aux ennemis Corrodés.", "Criticality perk: enemy Fracture no longer decreases at the end of their turn, your Disintegrations give 1 Fracture to neighbouring enemies, and your hits deal +2 to Corroded enemies."),
  robotics: L("Atout Assemblage rapide : tes automates agissent dès leur invocation, ont +1 de puissance et +3 PV.", "Rapid assembly perk: your automatons act as soon as they are summoned, have +1 power and +3 HP."),
  chrono: L("Atout Boucle : la 3e carte que tu joues chaque tour se répète (copie Temporelle).", "Loop perk: the 3rd card you play each turn repeats (Temporal copy)."),
  psionics: L("Atout Scanner : tes étourdissements durent 2 tours, et les ennemis Brouillés te sont toujours révélés.", "Scanner perk: your stuns last 2 turns, and Jammed enemies are always revealed to you."),
  hydraulics: L("Atout Dériveur : le caloporteur ne te gêne pas, et un ennemi dans le caloporteur qui percute un obstacle subit +2 dégâts de collision.", "Drifter perk: coolant never hinders you, and an enemy in coolant that collides takes +2 collision damage."),
  biotech: L("Atout Incubateur : tes spores naissent déjà à moitié mûres, leur éclosion inflige +2 dégâts et te répare de 5 au lieu de 2.", "Incubator perk: your spores start half-grown, and their hatching deals +2 damage and repairs you for 5 instead of 2."),
  hemotech: L("Atout Coagulation : chaque PV que tu perds pendant ton tour te donne 1 Armure (15 max par tour).", "Clotting perk: every HP you lose during your turn grants 1 Block (15 max per turn)."),
  ionics: L("Atout Condensateur : tu commences chaque combat avec 1 Charge et gagnes 1 Charge à chaque tour.", "Capacitor perk: you start every combat with 1 Charge and gain 1 Charge each turn."),
  stealth: L("Atout Frappe furtive : tant que tu es Camouflé, tes attaques infligent +2.", "Silent strike perk: while you are Cloaked, your attacks deal +2."),
  frequency: L("Atout Amplificateur : ta jauge de timing a une case de plus. Chaque cran qu'elle gagne déclenche tour à tour +2 Armure, +1 Puissance, puis 2 dégâts aux ennemis adjacents. Pleine : +1 Énergie, et la carte à horloge qui la remplit a ses effets doublés (Surcharge).", "Amplifier perk: your timing gauge has one more cell. Each notch it gains triggers in turn +2 Block, +1 Power, then 2 damage to adjacent enemies. When full: +1 Energy, and the clock card that fills it has its effects doubled (Overdrive)."),
  terraforming: L("Atout Terraformeur : les terrains ne te blessent plus et jouent pour toi. Plasma : tu l'éteins en y entrant et il jaillit autour de toi. Pulsar : son rayon te traverse et repart dans les 6 directions. Étoile : 2 Charges par Timeout au lieu de 1, et le plasma qui la touche brûle deux fois plus les ennemis. Station spatiale : pioche 2 de plus. Trou noir : tu y entres, deviens trou de ver et peux sauter vers n'importe quel autre trou noir. Planète : collisions doublées. Caloporteur : ne te gêne pas, +2 aux ennemis dedans. Bombes : sans effet sur toi.", "Terraformer perk: terrain no longer hurts you and works for you. Plasma: you snuff it out on entry and it bursts around you. Pulsar: its beam passes through you and fires back in all 6 directions. Star: 2 Charges per Timeout instead of 1, and plasma touching it burns enemies twice as hard. Space station: draw 2 extra. Black hole: you enter it, become a wormhole and can jump to any other black hole. Planet: collisions doubled. Coolant: never hinders you, +2 to enemies in it. Bombs: no effect on you."),
  quantum: L("Atout Intrication : une fois par tour, une mesure quantique perdue est remesurée. Événements : +20 % de chances d'issue favorable.", "Entanglement perk: once per turn, a lost quantum measurement is measured again. Events: +20% chance of a favorable outcome."),
  ballistics: L("Atout Œil de lynx : tes coups infligent +1 dégât par case de distance.", "Hawkeye perk: your hits deal +1 damage per cell of distance."),
  photonics: L("Atout Cohérence : après avoir touché un ennemi, le Rayon ne perd qu'un quart de sa puissance au lieu de la moitié.", "Coherence perk: after hitting an enemy, the Beam loses only a quarter of its power instead of half."),
  tectonics: L("Atout Épicentre : tes cartes de zone (arc, nova, rayon, explosion) infligent +1 dégât par ennemi dans la zone, +3. Une carte de zone qui n'inflige pas de dégâts te donne autant de Puissance.", "Epicenter perk: your area cards (arc, nova, beam, blast) deal +1 damage per enemy in the area, +3. An area card that deals no damage grants that much Power instead."),
  cryogenics: L("Atout Zéro absolu : 2 Givre suffisent pour geler, et un ennemi gelé subit 4 dégâts perçants.", "Absolute zero perk: 2 Frost are enough to freeze, and a frozen enemy takes 4 piercing damage."),
  predation: L("Atout Recycleur : tu commences chaque combat avec 2 Absorption, et chaque ennemi détruit te donne +1 Absorption (+1 dégât à toutes tes attaques ce combat) et te répare de 3. Tout ce qui se paie en éclats coûte 30 % de moins.", "Recycler perk: you start every combat with 2 Absorb, and each enemy destroyed grants +1 Absorb (+1 damage to all your attacks this combat) and repairs you for 3. Everything paid in shards costs 30% less."),
}

export const ASPECT_DESC: Record<string, Loc> = {
  gravitics: L("Gravitique : technologie ancestrale de contrôle de la gravité. Pousse, attire, téléporte-toi et ouvre des trous de ver pour jeter les ennemis dans le vide, contre les obstacles ou dans les tirs de leurs alliés.", "Gravitics: ancestral gravity-control tech. Push, pull, teleport and open wormholes to throw enemies into the void, against obstacles or into their allies' shots."),
  plasma: L("Plasma : armement ancestral à plasma surchauffé. Applique la Brûlure, répand des nappes de plasma (un ennemi poussé dessus prend feu) et la Contagion fait passer la moitié de la Brûlure à ses voisins à chaque fin de tour. Fais surchauffer les coques, puis consume tout d'un coup avec la Combustion.", "Plasma: ancestral superheated-plasma weaponry. Applies Burn, spills plasma pools (an enemy pushed onto one catches fire) and Contagion passes half the Burn to neighbours at the end of every turn. Overheat their hulls, then consume it all at once with Combust."),
  refraction: L("Réfraction : blindages cristallins d'une civilisation disparue. Beaucoup d'Armure, des dégâts égaux à ton Armure, et des cristaux qui explosent en éclats : pose-les au contact des ennemis, pousse-les dedans ou fais-les tous détoner.", "Refraction: crystalline plating from a vanished civilization. Lots of Block, damage equal to your Block, and crystals that burst into shards: plant them next to enemies, push enemies into them or detonate them all."),
  fission: L("Fission : désintégration atomique et nanomachines dévoreuses de métal. La Fracture fait subir +X dégâts par coup, la Corrosion arrache l'Armure et empêche toute protection. Détruis un ennemi fracturé : il se Désintègre et endommage ses voisins, qui peuvent exploser à leur tour.", "Fission: atomic disintegration and metal-eating nanomachines. Fracture makes enemies take +X damage per hit, Corrode strips Block and prevents any protection. Destroy a fractured enemy: it Disintegrates and damages its neighbours, which can explode in turn."),
  chrono: L("Chrono : distorsion temporelle ancestrale. Les Répliques ajoutent des copies Temporelles gratuites à ta main, d'autres cartes rejouent la précédente, et la Chaîne ajoute X Puissance par carte déjà jouée ce tour. Plus tu joues de cartes, plus tout s'emballe. Le Rappel te ramène où tu as commencé le tour : fonce, frappe, reviens.", "Chrono: ancestral time distortion. Replicas add free Temporal copies to your hand, other cards replay the previous one, and Chain adds X Power per card already played this turn. The more you play, the faster it snowballs. Recall brings you back where you started the turn: dive in, strike, get out."),
  psionics: L("Psionique : piratage neural ancestral des vaisseaux ennemis. Le Piratage retourne un ennemi contre ses alliés et ses intentions changent sous tes yeux. Pioche, Énergie, Étourdissement et Décryptage complètent le contrôle.", "Psionics: ancestral neural hacking of enemy ships. Hijack turns an enemy against its allies and you see its intents change. Draw, Energy, Stun and Decrypt round out the control."),
  predation: L("Prédation : vaisseau-ruche ancestral qui absorbe les épaves. Les cartes Absorption rendent toutes tes attaques plus fortes à chaque ennemi détruit, l'Exécution achève les blessés quelle que soit leur Armure, la Traque double ses dégâts sur une cible isolée, et les cartes les plus puissantes coûtent des PV ou de la Corruption. La Prédation vit aussi du pillage : Butin, Récupération, Arsenal (objets clés) et Magot (paliers d'éclats).", "Predation: an ancestral hive-ship that devours wrecks. Absorb cards make all your attacks stronger with each enemy destroyed, Execute finishes the wounded regardless of Block, Hunt doubles its damage on an isolated target, and the strongest cards cost HP or Corruption. Predation also feeds on plunder: Loot, Salvage, Arsenal (key items) and Hoard (shard tiers)."),
  robotics: L("Robotique : fonderies ancestrales d'automates de combat. Invoque des automates qui agissent seuls à chaque timeout du timing, et des cartes qui font avancer la jauge. Tourelles, grappins, répulseurs, sismiques, boucliers, réparateurs, drones et leurres qui détournent les tirs. Ils occupent le terrain et peuvent être repoussés ou détruits.", "Robotics: ancestral combat-automaton foundries. Summon automatons that act on their own on each timing timeout, and cards that advance the gauge. Turrets, grapples, repulsors, seismics, shields, menders, drones and decoys that draw fire. They hold ground and can be pushed or destroyed."),
  hydraulics: L("Hydraulique : circuits de refroidissement ancestraux d'une station-forge. Le fluide caloporteur rend les ennemis plus fragiles et les fait dériver plus loin quand on les pousse ; Immersion, Siphon et Jet de pression en profitent.", "Hydraulics: ancestral cooling circuits from a forge station. Coolant makes enemies frailer and drift further when pushed; Immerse, Siphon and Pressure jet exploit it."),
  biotech: L("Biotech : bio-ingénierie ancestrale de spores de combat. Les spores mûrissent à chaque tour et éclosent en zone, sur elles et autour ; Catalyse et Éclosion accélèrent, l'Engluement cloue l'ennemi sur place.", "Biotech: ancestral combat-spore bioengineering. Spores mature each turn and hatch in a zone, on and around them; Catalyze and Hatch speed it up, Snare pins enemies in place."),
  hemotech: L("Hémotech : systèmes ancestraux alimentés par le sang du pilote. Des attaques qui coûtent des PV, le Saignement qui punit chaque pas (même forcé), le Surrégime qui grandit avec tes blessures et la Transfusion pour récupérer.", "Hemotech: ancestral systems fed by the pilot's blood. Attacks that cost HP, Bleed that punishes every step (even forced ones), Redline that grows with your wounds and Transfusion to recover."),
  ionics: L("Ionique : canons à ions ancestraux. Accumule des Charges : chaque carte Ionique en ajoute une ; à 3, ta prochaine attaque, quelle qu'elle soit, déclenche une Chaîne d'éclairs à travers les ennemis groupés. L'Arc électrique étend la portée de la Surcharge, Survoltage et Décharge jouent avec les Charges, l'Aimant regroupe les ennemis, et l'eau électrifiée étourdit (Électrocution).", "Ionics: ancestral ion cannons. Build up Charges: every Ionics card adds one; at 3, your next attack, whatever it is, sets off a Chain lightning through grouped enemies. Arc extends the Overcharge's reach, Overload and Discharge play with Charges, Magnet gathers enemies, and electrified coolant stuns (Electrocution)."),
  stealth: L("Furtivité : camouflage optique d'une flotte fantôme ancestrale. Sous le Camouflage, les ennemis visent ta dernière position connue ; bouge, puis frappe en Embuscade pour +50 % de dégâts.", "Stealth: optical cloaking from an ancestral ghost fleet. Under Cloak, enemies aim at your last known position; move, then strike from Ambush for +50% damage."),
  frequency: L("Fréquence : émetteurs ancestraux d'ondes harmoniques, calés sur la jauge de timing. Les cartes à horloge la remplissent ; pleine, elle déclenche le Timeout et se vide. Tes cartes gagnent en force avec la jauge, et d'autres la remplissent ou la vident pour choisir le bon moment.", "Frequency: ancestral harmonic-wave emitters, tuned to the timing gauge. Cards with a clock fill it; when full, it triggers Timeout and empties. Your cards grow stronger with the gauge, and others fill or empty it so you pick the right moment."),
  terraforming: L("Terraformation : ingénieurs planétaires ancestraux qui façonnent le champ de bataille. Peu d'attaques et peu d'Armure : tu crées des trous noirs, des planètes, des étoiles, des pulsars et des stations spatiales, et chaque terrain travaille pour toi. La Frappe tellurique cogne fort au milieu des terrains.", "Terraforming: ancestral planetary engineers who reshape the battlefield. Few attacks and little Block: you create black holes, planets, stars, pulsars and space stations, and every terrain works for you. Telluric strike hits hard amid terrain."),
  quantum: L("Quantique : armes ancestrales à superposition d'états. Des attaques en Bifurcation, des Superpositions à deux issues, des Fluctuations imprévisibles, des Ricochets qui sautent d'ennemi en ennemi, des Impulsions qui envoient valser, et l'Observation pour fixer l'état.", "Quantum: ancestral state-superposition weapons. Bifurcation attacks, two-outcome Superpositions, unpredictable Fluctuations, Ricochets that hop from enemy to enemy, Impulses that send foes flying, and Observe to fix the state."),
  ballistics: L("Balistique : artillerie ancestrale à longue portée. Tirs précis plus forts avec la distance, obus qui traversent les rangs et tirs de recul pour garder ses distances.", "Ballistics: ancestral long-range artillery. Snipes that grow with distance, shells that pierce through ranks and recoil shots to keep your distance."),
  photonics: L("Photonique : optique de combat d'une civilisation de lumière. Tes Rayons ont une portée infinie et rebondissent sur les planètes, les étoiles et les automates ; les étoiles et les pulsars les amplifient. Les Condensateurs, eux, les absorbent puis relâchent toute leur puissance en un faisceau large, dans la direction où pointait ton vaisseau à leur invocation, qui désintègre les planètes, puis explosent en infligeant 6 dégâts aux cases voisines. Chaque ennemi touché subit toute la puissance du rayon ; ensuite, le rayon perd la moitié de sa puissance, le traverse et rebondit aussi sur lui. Les Prismes décomposent le faisceau en 3 couleurs (rouge Brûlure, violet Fracture, bleu Givre), puis explosent.", "Photonics: combat optics of a civilization of light. Your Beams have infinite range and bounce off planets, stars and automatons; stars and pulsars amplify them. Condensers, however, absorb them and then release all their power in a wide beam, in the direction your ship pointed when they were summoned, that disintegrates planets, then explode, dealing 6 damage to neighbouring cells. Each enemy hit takes the beam's full power; the beam then loses half its power, passes through and also bounces off it. Prisms split the beam into 3 colors (red Burn, violet Fracture, blue Frost), then explode."),
  tectonics: L("Tectonique : marteaux sismiques ancestraux. Arcs, novas, rayons et explosions, plus forts quand la zone est pleine ; Secousse fracture tout ce qu'elle touche et Contrecoup blesse les ennemis tout autour.", "Tectonics: ancestral seismic hammers. Arcs, novas, beams and blasts, stronger when the area is packed; Tremor fractures everything it hits and Aftershock hurts enemies all around."),
  cryogenics: L("Cryogénie : rayons cryogéniques ancestraux. Accumule le Givre pour figer l'ennemi un tour, puis brise-le à la Lance cryo.", "Cryogenics: ancestral cryo rays. Stack Frost to lock the enemy for a turn, then shatter it with a Cryo lance."),
  neutral: L("Neutre : équipement standard de la flotte, sans technologie ancestrale. Ces cartes ne déclenchent pas les passifs liés à une lignée.", "Neutral: standard fleet equipment, no ancestral tech. These cards do not trigger lineage passives."),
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
  healBonus: L("{s}{n} réparation à l'escale", "{s}{n} repair at stopovers"),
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
  healed: L("Tu es réparé", "You are repaired"),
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
  temporalPlayed: L("Tu joues une carte Temporelle", "You play a Temporal card"),
  temporalPlayedEvery: L("Toutes les {e} cartes Temporelles", "Every {e} Temporal cards"),
  hijacked: L("Tu pirates un ennemi", "You hijack an enemy"),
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
  heal: L("répare {n}", "repair {n}"),
  thorns: L("l'attaquant au corps à corps subit {n}", "a melee attacker takes {n}"),
  empower: L("+{n} Puissance", "+{n} Power"),
  storeEnergy: L("+{n} Énergie au prochain tour", "+{n} Energy next turn"),
  nextDraw: L("pioche {n} de plus au prochain tour", "draw {n} more next turn"),
  gold: L("+{n} éclats", "+{n} shards"),
  fractureRandom: L("Fracture {n} à un ennemi au hasard", "Fracture {n} to a random enemy"),
  afflict: L("statut {n} à cet ennemi", "status {n} to that enemy"),
  absorb: L("+{n} Absorption (dégâts de tes attaques ce combat)", "+{n} Absorb (your attack damage this combat)"),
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

export function passiveEffectShort(r: Passive, n: number, lang: Lang): string {
  const f = RFX[r.effect.k]
  if (!f) return ""
  const s = tr(f, lang, { n }).replace(/\s*\(.*\)$/, "")
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function passiveText(r: Passive, lang: Lang): string {
  if (r.effect.k === "stat") return statText({ stat: r.effect.stat, n: r.effect.n }, lang) + "."
  const every = r.every && r.every > 1
  const key = r.trigger + (every && r.trigger !== "cardsPlayed" ? "Every" : "")
  let trig = tr(TRIG[key] ?? TRIG[r.trigger], lang, { e: r.every ?? 1, a: r.trigger === "aspectPlayed" && r.aspects?.length ? r.aspects.map((x) => aspectName(x, lang)).join(lang === "fr" ? " ou " : " or ") : r.aspect ? aspectName(r.aspect, lang) : "" })
  if (every && !TRIG[key] && r.trigger !== "cardsPlayed") trig += lang === "fr" ? ` (toutes les ${r.every} fois)` : ` (every ${r.every} times)`
  if (r.cond) trig += `, ${tr(COND[r.cond], lang)}`
  const n = "n" in r.effect ? r.effect.n : 0
  let eff: string
  if (r.effect.k === "afflict") {
    const st = { burn: L("Brûlure", "Burn"), fracture: L("Fracture", "Fracture"), bleed: L("Saignement", "Bleed"), corrode: L("Corrosion", "Corrode"), lockon: L("Verrouillage", "Lock-on") }[r.effect.status]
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
  jammed: { name: L("Brouillé", "Jammed"), desc: L("Ses intentions sont brouillées tant que tu n'es pas adjacent, sauf s'il a été décrypté (pour tout le combat).", "Its intents are jammed unless you are adjacent, or it has been decrypted (for the whole combat).") },
  flying: { name: L("Antigravité", "Antigravity"), desc: L("Insensible à la gravité : traverse les trous noirs sans y tomber.", "Immune to gravity: crosses black holes without falling in.") },
  mirage: { name: L("Mirage", "Mirage"), desc: L("L'un des deux exemplaires est une illusion : 1 coup la dissipe, ses attaques ne blessent pas.", "One of the two copies is an illusion: one hit dispels it, its attacks deal no damage.") },
  thorns: { name: L("Défense rapprochée", "Point Defense"), desc: L("Riposte à chaque coup porté depuis une case voisine : 1 dégât par tourelle, plus ta Fracture. Chaque riposte lui coûte la moitié de ses tourelles.", "Returns fire on each hit from a neighbouring cell: 1 damage per turret, plus your Fracture. Each return shot costs it half of its turrets.") },
  heavy: { name: L("Lourd", "Heavy"), desc: L("Ne peut être ni poussé ni attiré.", "Cannot be pushed or pulled.") },
  swift: { name: L("Rapide", "Swift"), desc: L("Se déplace d'une case de plus.", "Moves one extra cell.") },
  explosive: { name: L("Explosif", "Explosive"), desc: L("À sa mort, inflige des dégâts à toutes les unités adjacentes.", "On death, damages every adjacent unit.") },
  regen: { name: L("Régénération", "Regeneration"), desc: L("Récupère des PV à chaque tour.", "Recovers HP every turn.") },
  splitting: { name: L("Scissipare", "Splitting"), desc: L("À sa mort, se divise en deux larves.", "On death, splits into two larvae.") },
  berserk: { name: L("Enragé", "Berserk"), desc: L("Sous la moitié de ses PV, ses attaques infligent +3.", "Below half HP, its attacks deal +3.") },
  minelayer: { name: L("Mineur", "Minelayer"), desc: L("Invoque une mine stellaire sur la case qu'il quitte : un mécanisme qui explose au prochain Timeout.", "Summons a stellar mine on the cell it leaves: a mechanism that explodes on the next Timeout.") },
  pyrophore: { name: L("Brûlant", "Smoldering"), desc: L("Laisse une nappe de plasma sur la case qu'il quitte.", "Leaves a plasma pool on the cell it leaves.") },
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
  kamikaze: L("Autodestruction : fonce sur toi et explose sur les 6 cases autour de lui, en mourant.", "Self-destruct: rushes you and explodes on the 6 cells around it, dying."),
  harpooner: L("Harponneur : lance un harpon en ligne droite et attire vers lui la première unité touchée.", "Harpooner: throws a harpoon in a straight line and pulls the first unit hit toward it."),
  shover: L("Bousculeur : frappe une case adjacente et repousse sa cible de 2.", "Shover: strikes an adjacent cell and pushes the target 2 cells."),
  leech: L("Sangsue : frappe une case adjacente et se répare des dégâts infligés.", "Leech: strikes an adjacent cell and repairs for the damage dealt."),
  blinker: L("Clignoteur : se téléporte à côté de toi, puis frappe au tour suivant.", "Blinker: teleports next to you, then strikes the next turn."),
  pyro: L("Incendiaire : embrase une zone, inflige Brûlure et répand du plasma au sol.", "Firestarter: sets an area ablaze, inflicting Burn and spilling plasma on the ground."),
  healer: L("Guérisseur : répare l'allié le plus blessé à portée.", "Repairer: repairs the most wounded ally in range."),
  caller: L("Transmetteur : appelle des renforts. S'il survit 5 tours, une flotte entière arrive par les bords. L'étourdir retarde l'appel. Apparaît à partir de l'Entropie 3.", "Transmitter: calls for reinforcements. If it survives 5 turns, a whole fleet comes in from the edges. Stunning it delays the call. Appears from Entropy 3."),
  siege: L("Canonnier : se charge pendant 2 tours (compte à rebours affiché), puis tire un obus dévastateur sur une zone. L'étourdir retarde le tir.", "Gunner: charges for 2 turns (countdown shown), then fires a devastating shell on an area. Stunning it delays the shot."),
}

const ZONE_TEXT: Record<string, Loc> = {
  rays: L("Rayons : {n} dégâts sur les 3 lignes marquées (les Noyaux en subissent le double).", "Rays: {n} damage on the 3 marked lines (Cores take double)."),
  ring: L("Onde : {n} dégâts sur l'anneau marqué autour de lui.", "Shockwave: {n} damage on the marked ring around it."),
  cone: L("Souffle : {n} dégâts sur tout le cône devant lui.", "Breath: {n} damage on the whole cone in front of it."),
  rain: L("Déluge : {n} dégâts sur les zones marquées.", "Barrage: {n} damage on the marked areas."),
  maw: L("Mâchoires : {n} dégâts sur les 6 cases autour de lui.", "Maw: {n} damage on the 6 cells around it."),
  beam: L("Faisceau : {n} dégâts sur les deux rayons marqués (ils rebondissent sur les cristaux et le caloporteur).", "Beam: {n} damage on the two marked rays (they bounce off crystals and coolant)."),
  area: L("Sentence : {n} dégâts sur toute la zone marquée, sauf sur un glyphe.", "Sentence: {n} damage on the whole marked area, except on a glyph."),
}

export const REACTION: Record<string, { name: Loc; desc: Loc }> = {
  electrocute: { name: L("Électrocution", "Electrocution"), desc: L("Électricité + caloporteur : tous les ennemis dans la nappe de caloporteur reliée sont étourdis.", "Electricity + coolant: every enemy in the connected coolant pool is stunned.") },
  steam: { name: L("Vapeur", "Steam"), desc: L("Feu + caloporteur : le feu s'éteint en un nuage brûlant (3 dégâts autour) qui te Camoufle si tu es à 2 cases ou moins.", "Fire + coolant: the fire dies in a scalding cloud (3 damage around) that Cloaks you if you are within 2 cells.") },
  sporeflare: { name: L("Spores ardentes", "Spore flare"), desc: L("Feu + spore : une spore qui éclot près d'une nappe de plasma ou d'un ennemi en feu inflige +3 et Brûlure 2.", "Fire + spore: a spore hatching next to a plasma pool or a burning enemy deals +3 and Burn 2.") },
  prism: { name: L("Prisme", "Prism"), desc: L("Électricité + cristal : chaque cristal voisin de la cible renvoie l'éclair, 3 dégâts aux ennemis autour de lui.", "Electricity + crystal: every crystal next to the target bounces the bolt, 3 damage to enemies around it.") },
  cauterize: { name: L("Cautérisation", "Cauterize"), desc: L("Brûlure + Saignement sur un même ennemi : les deux explosent en dégâts immédiats.", "Burn + Bleed on the same enemy: both burst into immediate damage.") },
  collapse: { name: L("Effondrement", "Collapse"), desc: L("Fracture + Corrosion : l'ennemi ne peut plus jamais gagner d'Armure ni être réparé, et sa Fracture augmente de 2.", "Fracture + Corrode: the enemy can never gain Block or repair again, and its Fracture rises by 2.") },
  mine: { name: L("Mine", "Mine"), desc: L("Piège + bombe : un piège déclenché fait exploser aussitôt les bombes voisines.", "Trap + bomb: a sprung trap instantly detonates nearby bombs.") },
  moltenglass: { name: L("Verre en fusion", "Molten glass"), desc: L("Cristal + feu : un cristal qui éclate près d'une nappe de plasma projette des éclats brûlants (Brûlure 2).", "Crystal + fire: a crystal bursting next to a plasma pool sprays burning shards (Burn 2).") },
  quagmire: { name: L("Colmatage", "Clog"), desc: L("Engluement + caloporteur : un ennemi englué dans le caloporteur le reste 2 tours.", "Snare + coolant: an enemy snared in coolant stays snared for 2 turns.") },
  stalker: { name: L("Traqueur", "Stalker"), desc: L("Camouflage + Verrouillage : tant que tu es Camouflé, tes coups sur une cible verrouillée infligent +3.", "Cloak + Lock-on: while you are Cloaked, your hits on a locked-on target deal +3.") },
}

export const SYNERGY_RULES: Loc[] = [
  L("Chaîne : chaque mécanique différente déclenchée dans ton tour (poussée, collision, chute, plasma, piège, saignement, mort, éclosion, réaction…) fait monter la Chaîne. 3 : +1 Puissance. 5 : pioche 1. 7 : +1 Énergie au prochain tour.", "Chain: every different mechanic triggered during your turn (push, collision, fall, plasma, trap, bleed, kill, hatch, reaction…) raises the Chain. 3: +1 Power. 5: draw 1. 7: +1 Energy next turn."),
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
  runekeeper: { name: L("Gardien des runes", "Runekeeper"), desc: L("Gardien des runes : sa Sentence frappe la zone autour de toi un tour sur deux, puis une zone plus large et à chaque tour sous la moitié de ses PV. Les glyphes (stations spatiales) te protègent d'une de ses attaques puis se brisent ; quand ils sont tous brisés, il en trace de nouveaux.", "Runekeeper: its Sentence hits the area around you every other turn, then a wider area every turn below half HP. Glyphs (space stations) protect you from one of its attacks, then break; once they are all broken, it draws new ones.") },
  tyrant: { name: L("Tyran des lignées", "Tyrant"), desc: L("Tyran des lignées : au début de chaque tour et à chaque Timeout, il opprime ta lignée la plus jouée dans ce combat, dont les cartes coûtent +1. Chaque carte opprimée jouée le rend plus furieux (attaques +1, jusqu'à +3). Varie tes lignées pour lui échapper.", "Tyrant: at the start of each turn and on every Timeout, it oppresses your most-played lineage this combat, whose cards cost +1. Each oppressed card you play makes it angrier (attacks +1, up to +3). Vary your lineages to escape it.") },
  collector: { name: L("Collectionneur", "Collector"), desc: L("Collectionneur : il te vole un passif (ou un objet clé) au début du combat. Tue-le avant la fin du tour 6 pour le récupérer, sinon il est perdu.", "Collector: it steals a passive (or a key item) at the start of combat. Kill it before the end of turn 6 to get it back, otherwise it is lost.") },
  lighthouse: { name: L("Phare", "Lighthouse"), desc: L("Phare : chaque tour, trois faisceaux en étoile partent de lui et tournent d'un cran (et d'un cran de plus à chaque Timeout). Ils rebondissent sur les cristaux et le caloporteur, et il brûle aussi les cases autour de lui. Leur lumière brûle fort : reste hors du faisceau.", "Lighthouse: each turn, three beams shoot from it in a star and turn one notch (one more on every Timeout). They bounce off crystals and coolant, and it also burns the tiles around it. Their light burns hard: stay out of the beam.") },
  twins: { name: L("Jumeaux", "Twins"), desc: L("Jumeaux : deux gardiens, chacun avec ses propres PV. Si tu n'en frappes qu'un pendant ton tour, il est sonné et n'attaque pas au tour suivant ; frappe les deux et aucun n'est sonné. Quand l'un meurt, l'autre n'est plus jamais sonné et gagne +3 dégâts.", "Twins: two guardians, each with its own HP. If you hit only one during your turn, it is dazed and does not attack next turn; hit both and neither is dazed. When one dies, the other can no longer be dazed and gains +3 damage.") },
  abyss: { name: L("Abîme", "Abyss"), desc: L("Abîme : il ne subit que la moitié des dégâts. Fais-le tomber dans un trou noir (poussée, attraction, échange) : il perd un tiers de ses PV et ressurgit loin de toi. À la 3e chute, il est englouti pour de bon. Le plateau compte au moins 6 trous noirs.", "Abyss: it takes only half damage. Make it fall into a black hole (push, pull, swap): it loses a third of its HP and resurfaces far from you. On the 3rd fall, it is swallowed for good. The board holds at least 6 black holes.") },
  cataclysm: { name: L("Cataclysme", "Cataclysm"), desc: L("Cataclysme : compte à rebours de 3 tours (qui avance d'un cran à chaque Timeout), puis dégâts énormes partout sauf sur les stations spatiales (qui changent de place ensuite). Lui infliger 15 % de ses PV en un seul de tes tours brise sa concentration : compte remis à 3 et étourdi.", "Cataclysm: a 3-turn countdown, then huge damage everywhere except on space stations (which move afterwards). Dealing 15% of its HP in a single turn of yours breaks its focus: countdown back to 3 and stunned.") },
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
        ? tr(L("CATACLYSME : {n} dégâts partout sauf sur les stations spatiales, à son prochain tour !", "CATACLYSM: {n} damage everywhere except on space stations, on its next turn!"), lang, { n: it.dmg })
        : tr(L("Cataclysme dans {t} tours : {n} dégâts partout sauf sur les stations spatiales.", "Cataclysm in {t} turns: {n} damage everywhere except on space stations."), lang, { n: it.dmg, t: it.n })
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
      return tr(L("Ponction : {n} dégâts sur la case marquée, il se répare d'autant.", "Drain: {n} damage on the marked cell, repairs for as much."), lang, { n: it.dmg })
    case "blink":
      return tr(L("Téléportation sur la case marquée de la même icône.", "Teleports to the cell marked with the same icon."), lang)
    case "firebomb":
      return tr(L("Bombe incendiaire : {n} dégâts et Brûlure {b} sur la zone, le sol s'embrase.", "Firebomb: {n} damage and Burn {b} on the area, the ground ignites."), lang, { n: it.dmg, b: it.burn })
    case "heal":
      return tr(L("Réparation : rend {n} PV à un allié.", "Repair: restores {n} HP to an ally."), lang, { n: it.n })
    case "call":
      return tr(L("Appel de renforts : une flotte arrive par les bords dans {n} tour(s). Détruis-le avant, ou étourdis-le pour gagner du temps.", "Calling reinforcements: a fleet comes in from the edges in {n} turn(s). Destroy it first, or stun it to buy time."), lang, { n: it.n })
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
  crystal: { name: L("Cristal", "Crystal"), desc: L("Bloque les passages et les tirs. Tes attaques peuvent le viser, une collision le brise net. En éclatant, libère ses PV : dégâts aux ennemis adjacents, réparation ou Armure selon le cristal.", "Blocks movement and shots. Your attacks can target it, a collision shatters it outright. When it bursts, releases its HP: damage to adjacent enemies, repair or Block depending on the crystal.") },
  rift: { name: L("Trou de ver", "Wormhole"), desc: L("Toute unité qui y entre (en marchant, poussée ou attirée) ressort par son jumeau, relié par des pointillés. Tant qu'un vaisseau occupe un bout, l'autre bout est un trou noir.", "Any unit that enters it (walking, pushed or pulled) comes out of its twin, linked by a dotted line. While a ship sits on one end, the other end is a black hole.") },
  plasma: { name: L("Nappe de plasma", "Plasma pool"), desc: L("La traverser, s'y arrêter, y être poussé ou y finir son tour : 2 dégâts et Brûlure 2.", "Crossing it, stopping on it, being pushed onto it or ending a turn there: 2 damage and Burn 2.") },
  coolant: { name: L("Caloporteur", "Coolant"), desc: L("Fluide de refroidissement répandu sur le pont. Une unité dedans subit +1 dégât par coup et dérive d'une case de plus quand on la pousse.", "Cooling fluid spilled on the deck. A unit in it takes +1 damage per hit and drifts one extra cell when pushed.") },
  spore: { name: L("Spore", "Spore"), desc: L("Mûrit à la fin de chacun de tes tours ; au 3e cran, éclot en zone sur elle et autour : 4 dégâts (+1 par autre spore) et te répare si tu es dans la zone.", "Matures at the end of each of your turns; at step 3 it hatches in a zone on and around it: 4 damage (+1 per other spore) and repairs you if you are in the zone.") },
  trap: { name: L("Piège", "Trap"), desc: L("Invisible pour les ennemis : 6 dégâts et engluement à qui y passe. Frappé, il stocke le double des dégâts reçus et les restitue en se déclenchant.", "Invisible to enemies: 6 damage and snared for whoever steps on it. When hit, it stores double the damage and releases it when sprung.") },
  bomb: { name: L("Bombe", "Bomb"), desc: L("Explose à la fin de ton 2e tour : 6 dégâts autour, toi compris.", "Explodes at the end of your 2nd turn: 6 damage around, you included.") },
  star: { name: L("Étoile", "Star"), desc: L("Bloque les passages et les tirs. Tant que tu es à côté, tes Charges se rechargent deux fois plus vite, et les nappes de plasma qui la touchent brûlent deux fois plus fort. À chaque Timeout, elle te donne 1 Charge si tu es à côté.", "Blocks movement and shots. While you stand next to it, your Charges refill twice as fast, and plasma pools touching it burn twice as hard. On each Timeout it gives you 1 Charge if you are next to it.") },
  pulsar: { name: L("Pulsar", "Pulsar"), desc: L("Bloque les passages et les tirs. Il tire un double rayon (deux directions opposées, portée infinie, arrêté par les obstacles) à la fin de ton tour : 4 dégâts à tout ce qui s'y trouve, toi compris. À chaque Timeout, il tourne d'un cran sur 12 : sa zone, toujours visible, se décale.", "Blocks movement and shots. It fires a double beam (two opposite directions, infinite range, stopped by obstacles) at the end of your turn: 4 damage to everything in it, you included. On each Timeout it turns by one of 12 notches: its always-visible zone shifts.") },
  prism: { name: L("Prisme", "Prism"), desc: L("Prisme : décompose un Rayon en 3 faisceaux, puis explose (6 dégâts aux cases voisines). Rouge : Brûlure 2. Violet : Fracture 1. Bleu : Givre 1. La couleur suit le faisceau à travers ses rebonds.", "Prism: splits a Beam into 3 rays, then explodes (6 damage to neighbouring cells). Red: Burn 2. Violet: Fracture 1. Blue: Frost 1. The color follows the beam through its bounces.") },
  sanctum: { name: L("Station spatiale", "Space station"), desc: L("Commencer ton tour dessus : pioche 1 carte de plus. Y finir ton tour : répare 10 % de tes PV max.", "Starting your turn on it: draw 1 extra card. Ending your turn on it: repairs 10% of your max HP.") },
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
    return L(`Réaction : deux éléments se rencontrent (feu, caloporteur, électricité, cristal, spore…). Par exemple : ${names.map((n) => n.fr).join(", ")}. Touche « Réactions » dans le Codex pour le détail.`, `Reaction: two elements meet (fire, coolant, electricity, crystal, spore…). For example: ${names.map((n) => n.en).join(", ")}. See "Reactions" in the Codex for details.`)
  },
  pulse: () => KEYWORDS.timeout,
  contagion: () => L("Contagion : à la fin de chaque tour, un ennemi en feu transmet la moitié de sa Brûlure aux ennemis adjacents.", "Contagion: at the end of every turn, a burning enemy passes half its Burn to adjacent enemies."),
  disintegrate: () => L("Désintégration : un ennemi qui meurt fracturé explose et inflige sa Fracture aux ennemis adjacents.", "Disintegration: an enemy that dies fractured explodes, dealing its Fracture to adjacent enemies."),
  crystalBreak: () => KEYWORDS.crystal,
  riftUsed: () => L("Chaque fois que toi ou un ennemi entrez dans un trou de ver et ressortez par son jumeau.", "Each time you or an enemy enter a wormhole and come out of its twin."),
  temporalPlayed: () => KEYWORDS.temporal,
  hijacked: () => L("Chaque fois que tu prends le contrôle de la visée d'un ennemi (Piratage).", "Each time you take over an enemy's aim (Hijack)."),
  illusion: () => L("Chaque fois qu'un de tes coups dissipe la copie illusoire d'un ennemi Mirage.", "Each time one of your hits dispels the illusory copy of a Mirage enemy."),
  exhaust: () => KEYWORDS.exhaust,
  displaced: () => L("Déplacement forcé : un ennemi est poussé, tiré ou échangé de place par tes cartes.", "Forced move: an enemy is pushed, pulled or swapped by your cards."),
  terrainMade: () => L("Terrain : chaque case que tes cartes transforment (plasma, caloporteur, cristal, trou noir, spore…).", "Terrain: every cell your cards transform (plasma, coolant, crystal, black hole, spore…)."),
  reshuffle: () => L("Remélange : ta pioche est vide et ta défausse est remélangée pour la reformer.", "Reshuffle: your draw pile is empty and your discard pile is shuffled back into it."),
  zeroCost: () => L("Carte à 0 : tu joues une carte qui coûte 0 Énergie.", "Zero-cost card: you play a card that costs 0 Energy."),
  burnTick: () => KEYWORDS.burn,
}

export function triggerHelp(trigger: string, lang: Lang): string {
  const fn = TRIG_HELP[trigger]
  return fn ? fn()[lang] : ""
}

const PASSIVE_FX_HELP: Record<string, string> = { burnRandom: "burn", burnAll: "burn", fractureAll: "fracture", fractureRandom: "fracture", absorb: "absorb", empower: "empower" }

export function passiveHelp(r: Passive): Loc[] {
  const out: Loc[] = []
  const tg = TRIG_HELP[r.trigger]
  if (tg) out.push(tg())
  const fx = PASSIVE_FX_HELP[r.effect.k]
  if (fx && KEYWORDS[fx] && !out.includes(KEYWORDS[fx])) out.push(KEYWORDS[fx])
  return out
}
