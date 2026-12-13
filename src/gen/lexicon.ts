import type { Rng } from "../engine/rng"
import type { Aspect, Loc } from "../game/types"

export type Gender = "m" | "f"
export interface Noun {
  fr: string
  g: Gender
  en: string
}
export interface Adj {
  m: string
  f: string
  en: string
}

const n = (fr: string, g: Gender, en: string): Noun => ({ fr, g, en })
const a = (m: string, f: string, en: string): Adj => ({ m, f, en })

export const ASPECT_ADJ: Record<Aspect | "neutral", Adj[]> = {
  void: [a("abyssal", "abyssale", "Abyssal"), a("creux", "creuse", "Hollow"), a("vide", "vide", "Empty"), a("sans fond", "sans fond", "Bottomless")],
  ember: [a("ardent", "ardente", "Searing"), a("cendreux", "cendreuse", "Ashen"), a("incandescent", "incandescente", "Glowing"), a("brûlant", "brûlante", "Burning")],
  crystal: [a("prismatique", "prismatique", "Prismatic"), a("vitreux", "vitreuse", "Glassy"), a("cristallin", "cristalline", "Crystalline"), a("taillé", "taillée", "Faceted")],
  entropy: [a("rouillé", "rouillée", "Rusted"), a("fêlé", "fêlée", "Cracked"), a("corrompu", "corrompue", "Decayed"), a("fané", "fanée", "Withered")],
  echo: [a("résonnant", "résonnante", "Resonant"), a("répété", "répétée", "Repeating"), a("lointain", "lointaine", "Distant"), a("double", "double", "Twin")],
  eye: [a("voyant", "voyante", "Seeing"), a("lucide", "lucide", "Lucid"), a("insomniaque", "insomniaque", "Sleepless"), a("fixe", "fixe", "Staring")],
  hunger: [a("affamé", "affamée", "Starving"), a("vorace", "vorace", "Voracious"), a("sanglant", "sanglante", "Bloody"), a("rongé", "rongée", "Gnawed")],
  forge: [a("mécanique", "mécanique", "Mechanical"), a("huilé", "huilée", "Oiled"), a("articulé", "articulée", "Jointed"), a("riveté", "rivetée", "Riveted")],
  tide: [a("salé", "salée", "Briny"), a("noyé", "noyée", "Drowned"), a("houleux", "houleuse", "Surging"), a("trempé", "trempée", "Soaked")],
  sap: [a("verdoyant", "verdoyante", "Verdant"), a("noueux", "noueuse", "Gnarled"), a("fleuri", "fleurie", "Blooming"), a("enraciné", "enracinée", "Rooted")],
  blood: [a("écarlate", "écarlate", "Scarlet"), a("saignant", "saignante", "Bleeding"), a("pactisé", "pactisée", "Sworn"), a("vermeil", "vermeille", "Vermilion")],
  thunder: [a("orageux", "orageuse", "Stormy"), a("chargé", "chargée", "Charged"), a("grondant", "grondante", "Rumbling"), a("fulgurant", "fulgurante", "Fulgent")],
  rust: [a("oxydé", "oxydée", "Oxidized"), a("rongé", "rongée", "Corroded"), a("acide", "acide", "Acidic"), a("écaillé", "écaillée", "Flaking")],
  shadow: [a("voilé", "voilée", "Veiled"), a("furtif", "furtive", "Stealthy"), a("obscur", "obscure", "Dim"), a("muet", "muette", "Silent")],
  choir: [a("choral", "chorale", "Choral"), a("harmonique", "harmonique", "Harmonic"), a("vibrant", "vibrante", "Vibrant"), a("rythmé", "rythmée", "Rhythmic")],
  moon: [a("lunaire", "lunaire", "Lunar"), a("argenté", "argentée", "Silvered"), a("croissant", "croissante", "Waxing"), a("pâle", "pâle", "Pale")],
  chance: [a("chanceux", "chanceuse", "Lucky"), a("pipé", "pipée", "Loaded"), a("joueur", "joueuse", "Gambling"), a("fortuné", "fortunée", "Fortunate")],
  aim: [a("précis", "précise", "Precise"), a("lointain", "lointaine", "Far"), a("affûté", "affûtée", "Keen"), a("ajusté", "ajustée", "Steady")],
  rune: [a("runique", "runique", "Runic"), a("gravé", "gravée", "Engraved"), a("élémentaire", "élémentaire", "Elemental"), a("arcanique", "arcanique", "Arcane")],
  quake: [a("tellurique", "tellurique", "Telluric"), a("grondant", "grondante", "Rumbling"), a("fendu", "fendue", "Split"), a("sismique", "sismique", "Seismic")],
  frost: [a("gelé", "gelée", "Frozen"), a("givré", "givrée", "Rimed"), a("glacial", "glaciale", "Glacial"), a("boréal", "boréale", "Boreal")],
  neutral: [a("simple", "simple", "Plain"), a("vieux", "vieille", "Old"), a("fidèle", "fidèle", "Faithful"), a("nu", "nue", "Bare")],
}

export const ASPECT_GEN: Record<Aspect | "neutral", Loc[]> = {
  void: [{ fr: "du Néant", en: "of the Void" }, { fr: "de l'Abîme", en: "of the Abyss" }, { fr: "des Trous noirs", en: "of Black holes" }],
  ember: [{ fr: "des Cendres", en: "of Ashes" }, { fr: "du Brasier", en: "of the Pyre" }, { fr: "de la Braise", en: "of Embers" }],
  crystal: [{ fr: "du Prisme", en: "of the Prism" }, { fr: "de Quartz", en: "of Quartz" }, { fr: "des Facettes", en: "of Facets" }],
  entropy: [{ fr: "de la Rouille", en: "of Rust" }, { fr: "du Déclin", en: "of Decline" }, { fr: "de l'Usure", en: "of Wear" }],
  echo: [{ fr: "de l'Écho", en: "of Echoes" }, { fr: "du Ressac", en: "of the Undertow" }, { fr: "des Reflets", en: "of Reflections" }],
  eye: [{ fr: "de l'Œil", en: "of the Eye" }, { fr: "des Veilleurs", en: "of the Watchers" }, { fr: "du Regard", en: "of the Gaze" }],
  hunger: [{ fr: "de la Faim", en: "of Hunger" }, { fr: "du Festin", en: "of the Feast" }, { fr: "des Dents", en: "of Teeth" }],
  forge: [{ fr: "des Rouages", en: "of Cogs" }, { fr: "de la Forge", en: "of the Forge" }, { fr: "des Automates", en: "of Automata" }],
  tide: [{ fr: "des Marées", en: "of Tides" }, { fr: "du Ressac", en: "of the Surf" }, { fr: "des Profondeurs", en: "of the Deep" }],
  sap: [{ fr: "de la Sève", en: "of Sap" }, { fr: "des Racines", en: "of Roots" }, { fr: "des Ronces", en: "of Brambles" }],
  blood: [{ fr: "du Sang", en: "of Blood" }, { fr: "du Pacte", en: "of the Pact" }, { fr: "des Veines", en: "of Veins" }],
  thunder: [{ fr: "du Tonnerre", en: "of Thunder" }, { fr: "de l'Orage", en: "of the Storm" }, { fr: "des Éclairs", en: "of Lightning" }],
  rust: [{ fr: "de l'Oxyde", en: "of Oxide" }, { fr: "de l'Acide", en: "of Acid" }, { fr: "des Épaves", en: "of Wrecks" }],
  shadow: [{ fr: "de l'Ombre", en: "of Shadow" }, { fr: "du Voile", en: "of the Veil" }, { fr: "des Silences", en: "of Silences" }],
  choir: [{ fr: "du Chœur", en: "of the Choir" }, { fr: "des Hymnes", en: "of Hymns" }, { fr: "du Tempo", en: "of Tempo" }],
  moon: [{ fr: "de la Lune", en: "of the Moon" }, { fr: "des Phases", en: "of Phases" }, { fr: "de l'Éclipse", en: "of the Eclipse" }],
  chance: [{ fr: "du Hasard", en: "of Chance" }, { fr: "des Dés", en: "of Dice" }, { fr: "de la Fortune", en: "of Fortune" }],
  aim: [{ fr: "du Tireur", en: "of the Marksman" }, { fr: "de la Visée", en: "of Aim" }, { fr: "des Lointains", en: "of Distances" }],
  rune: [{ fr: "des Runes", en: "of Runes" }, { fr: "des Éléments", en: "of Elements" }, { fr: "de la Quintessence", en: "of Quintessence" }],
  quake: [{ fr: "du Séisme", en: "of the Quake" }, { fr: "des Failles profondes", en: "of Deep Faults" }, { fr: "de l'Épicentre", en: "of the Epicenter" }],
  frost: [{ fr: "du Givre", en: "of Frost" }, { fr: "de l'Hiver", en: "of Winter" }, { fr: "des Glaces", en: "of the Ice" }],
  neutral: [{ fr: "du Voyageur", en: "of the Traveler" }, { fr: "d'Antan", en: "of Old" }],
}

export const ASPECT_LABEL: Record<Aspect | "neutral", Loc> = {
  void: { fr: "Gravité", en: "Gravity" },
  ember: { fr: "Braise", en: "Ember" },
  crystal: { fr: "Bastion", en: "Bastion" },
  entropy: { fr: "Fêlure", en: "Fissure" },
  echo: { fr: "Écho", en: "Echo" },
  eye: { fr: "Emprise", en: "Dominion" },
  hunger: { fr: "Avidité", en: "Greed" },
  forge: { fr: "Ménagerie", en: "Menagerie" },
  tide: { fr: "Marée", en: "Tide" },
  sap: { fr: "Sève", en: "Sap" },
  blood: { fr: "Sang", en: "Blood" },
  thunder: { fr: "Tonnerre", en: "Thunder" },
  rust: { fr: "Rouille", en: "Rust" },
  shadow: { fr: "Ombre", en: "Shadow" },
  choir: { fr: "Tempo", en: "Tempo" },
  moon: { fr: "Lune", en: "Moon" },
  chance: { fr: "Hasard", en: "Chance" },
  aim: { fr: "Visée", en: "Aim" },
  rune: { fr: "Rune", en: "Rune" },
  quake: { fr: "Séisme", en: "Quake" },
  frost: { fr: "Givre", en: "Frost" },
  neutral: { fr: "Neutre", en: "Neutral" },
}

export function nounPhrase(rng: Rng, noun: Noun, aspect: Aspect | "neutral"): Loc {
  if (rng.chance(0.55)) {
    const adj = rng.pick(ASPECT_ADJ[aspect])
    return { fr: `${noun.fr} ${noun.g === "m" ? adj.m : adj.f}`, en: `${adj.en} ${noun.en}` }
  }
  const gen = rng.pick(ASPECT_GEN[aspect])
  return { fr: `${noun.fr} ${gen.fr}`, en: `${noun.en} ${gen.en}` }
}

const N_START = ["Ka", "Ve", "Sy", "Or", "Ny", "Za", "Ae", "Il", "Mo", "Ru", "Te", "Xa", "Lu", "Ya", "Ce", "Da", "Kae", "Vo", "Thal", "Ish", "Eo", "Ner", "Sel", "Aru"]
const N_MID = ["ra", "li", "no", "ve", "sa", "mi", "ta", "ze"]
const N_END = ["ra", "rel", "lith", "nos", "vek", "sha", "mir", "dra", "ris", "non", "thar", "vyn", "lune", "zek", "phos", "dis", "rok", "ael"]

const VOWELS = "aeiouy"
function join(a: string, b: string): string {
  if (VOWELS.includes(a[a.length - 1].toLowerCase()) && VOWELS.includes(b[0])) return a + b.slice(1)
  return a + b
}

export function cosmicName(rng: Rng, syllables = 2): string {
  let s = rng.pick(N_START)
  if (syllables >= 3) s = join(s, rng.pick(N_MID))
  return join(s, rng.pick(N_END))
}

const HERO_VERBS: Record<Aspect, [string, string][]> = {
  void: [["Ouvre", "Opener"], ["Pousse", "Pusher"]],
  ember: [["Brûle", "Burner"], ["Attise", "Stoker"]],
  crystal: [["Garde", "Warden"], ["Taille", "Carver"]],
  entropy: [["Brise", "Breaker"], ["Ronge", "Gnawer"]],
  echo: [["Chante", "Singer"], ["Sonne", "Ringer"]],
  eye: [["Guette", "Watcher"], ["Perce", "Piercer"]],
  hunger: [["Mange", "Eater"], ["Boit", "Drinker"]],
  forge: [["Forge", "Smith"], ["Monte", "Builder"]],
  tide: [["Noie", "Drowner"], ["Brise", "Breaker"]],
  sap: [["Sème", "Sower"], ["Cueille", "Reaper"]],
  blood: [["Saigne", "Bleeder"], ["Jure", "Oathkeeper"]],
  thunder: [["Foudroie", "Striker"], ["Gronde", "Roarer"]],
  rust: [["Ronge", "Corroder"], ["Dissout", "Dissolver"]],
  shadow: [["Voile", "Veiler"], ["Traque", "Stalker"]],
  choir: [["Chante", "Cantor"], ["Rythme", "Drummer"]],
  moon: [["Veille", "Keeper"], ["Éclipse", "Eclipser"]],
  chance: [["Parie", "Gambler"], ["Lance", "Roller"]],
  aim: [["Vise", "Marksman"], ["Perce", "Piercer"]],
  rune: [["Grave", "Carver"], ["Lie", "Binder"]],
  quake: [["Secoue", "Shaker"], ["Fend", "Splitter"]],
  frost: [["Gèle", "Freezer"], ["Fige", "Stiller"]],
}

const HERO_OBJECTS: Record<Aspect, [string, string][]> = {
  void: [["Trous noirs", "Black hole"], ["Étoiles", "Star"]],
  ember: [["Cendres", "Ash"], ["Braises", "Ember"]],
  crystal: [["Prismes", "Prism"], ["Rocs", "Stone"]],
  entropy: [["Os", "Bone"], ["Ruines", "Ruin"]],
  echo: [["Échos", "Echo"], ["Cloches", "Bell"]],
  eye: [["Voiles", "Veil"], ["Ombres", "Shadow"]],
  hunger: [["Âmes", "Soul"], ["Chairs", "Flesh"]],
  forge: [["Rouages", "Cog"], ["Automates", "Golem"]],
  tide: [["Vagues", "Wave"], ["Abysses", "Deep"]],
  sap: [["Ronces", "Thorn"], ["Graines", "Seed"]],
  blood: [["Veines", "Vein"], ["Pactes", "Pact"]],
  thunder: [["Orages", "Storm"], ["Nues", "Cloud"]],
  rust: [["Armures", "Armor"], ["Épaves", "Wreck"]],
  shadow: [["Silences", "Silence"], ["Ombres", "Shade"]],
  choir: [["Hymnes", "Hymn"], ["Cloches", "Bell"]],
  moon: [["Lunes", "Moon"], ["Nuits", "Night"]],
  chance: [["Dés", "Dice"], ["Fortunes", "Fortune"]],
  aim: [["Cibles", "Target"], ["Horizons", "Horizon"]],
  rune: [["Runes", "Rune"], ["Éléments", "Element"]],
  quake: [["Montagnes", "Mountain"], ["Plaines", "Plain"]],
  frost: [["Glaces", "Ice"], ["Hivers", "Winter"]],
}

const PLAIN_TITLES: [string, string][] = [
  ["le Rafiot", "the Tub"],
  ["le Tas-de-Boulons", "the Bolt Bucket"],
  ["l'Épave", "the Wreck"],
  ["le Prototype", "the Prototype"],
  ["le Grille-Pain", "the Toaster"],
  ["le Cargo", "the Freighter"],
  ["la Navette", "the Shuttle"],
  ["le Bleu", "the Rookie"],
  ["l'Inconnu", "the Unknown"],
  ["le Têtu", "the Stubborn"],
  ["l'Increvable", "the Unbreakable"],
  ["le Malchanceux", "the Unlucky"],
  ["la Bricole", "the Gadget"],
  ["le Champion", "the Champ"],
]

const SHIP_PREFIX = ["SV", "NX", "ISV", "KX", "VSS", "RSV", "CX", "HV"]

export function heroName(rng: Rng, aspects: Aspect[]): Loc {
  const prefix = SHIP_PREFIX[Math.floor(rng.fork("prefix").next() * SHIP_PREFIX.length)]
  const first = `${prefix} ${cosmicName(rng, rng.chance(0.12) ? 3 : 2)}`
  if (!aspects.length) {
    const [fr, en] = rng.pick(PLAIN_TITLES)
    return { fr: `${first}, ${fr}`, en: `${first}, ${en}` }
  }
  const keys = Object.keys(HERO_VERBS) as Aspect[]
  const a0 = aspects[0] ?? rng.pick(keys)
  const verb = rng.pick(HERO_VERBS[a0])
  const obj = rng.pick(HERO_OBJECTS[aspects[1] ?? a0])
  return { fr: `${first}, ${verb[0]}-${obj[0]}`, en: `${first}, ${obj[1]}-${verb[1]}` }
}

export const RELIC_NOUNS: Noun[] = [
  n("Amulette", "f", "Amulet"),
  n("Fragment", "m", "Fragment"),
  n("Couronne", "f", "Crown"),
  n("Sceau", "m", "Seal"),
  n("Lentille", "f", "Lens"),
  n("Clou", "m", "Nail"),
  n("Orbe", "m", "Orb"),
  n("Idole", "f", "Idol"),
  n("Dent", "f", "Tooth"),
  n("Boussole", "f", "Compass"),
  n("Cloche", "f", "Bell"),
  n("Masque", "m", "Mask"),
  n("Rouage", "m", "Cog"),
  n("Plume", "f", "Quill"),
  n("Anneau", "m", "Ring"),
]

export const CONSUMABLE_NOUNS: Noun[] = [
  n("Fiole", "f", "Vial"),
  n("Ampoule", "f", "Ampoule"),
  n("Graine", "f", "Seed"),
  n("Poussière", "f", "Dust"),
  n("Larme", "f", "Tear"),
]

export const MUTATION_NOUNS: Noun[] = [
  n("Excroissance", "f", "Growth"),
  n("Stigmate", "m", "Stigma"),
  n("Greffe", "f", "Graft"),
  n("Écaille", "f", "Scale"),
  n("Œil surnuméraire", "m", "Extra Eye"),
  n("Veine", "f", "Vein"),
  n("Bouche", "f", "Mouth"),
]

const ARCHETYPE: Record<string, Noun> = {
  brute: n("Cogneur", "m", "Brute"),
  archer: n("Tireur", "m", "Shooter"),
  mortar: n("Bombardier", "m", "Bomber"),
  charger: n("Chargeur", "m", "Charger"),
  hexer: n("Envoûteur", "m", "Hexer"),
  summoner: n("Pondeuse", "f", "Spawner"),
  guardian: n("Gardien", "m", "Warden"),
  minion: n("Larve", "f", "Larva"),
  kamikaze: n("Kamikaze", "m", "Kamikaze"),
  harpooner: n("Harponneur", "m", "Harpooner"),
  shover: n("Bousculeur", "m", "Shover"),
  leech: n("Sangsue", "f", "Leech"),
  blinker: n("Clignoteur", "m", "Blinker"),
  pyro: n("Incendiaire", "m", "Firestarter"),
  healer: n("Guérisseur", "m", "Healer"),
  siege: n("Canonnier", "m", "Gunner"),
}

const TRAIT_ADJ: Record<string, Adj> = {
  shielded: a("blindé", "blindée", "Armored"),
  veiled: a("voilé", "voilée", "Veiled"),
  flying: a("antigrave", "antigrave", "Antigrav"),
  mirage: a("double", "double", "Twin"),
  thorns: a("épineux", "épineuse", "Thorny"),
  heavy: a("lourd", "lourde", "Heavy"),
  swift: a("rapide", "rapide", "Swift"),
  explosive: a("explosif", "explosive", "Explosive"),
  regen: a("vivace", "vivace", "Regrowing"),
  splitting: a("scissipare", "scissipare", "Splitting"),
  berserk: a("enragé", "enragée", "Berserk"),
  pyrophore: a("brûlant", "brûlante", "Smoldering"),
  minelayer: a("mineur", "mineuse", "Minelayer"),
  shrouded: a("furtif", "furtive", "Stealthy"),
  piercing: a("perforant", "perforante", "Piercing"),
}

export function enemyName(behaviors: string[], traits: string[], tier: string, rng?: Rng): Loc {
  if (tier === "boss" && rng) {
    const who = cosmicName(rng, 3)
    const [b1, b2] = behaviors.map((b) => ARCHETYPE[b] ?? ARCHETYPE.brute)
    if (!b2) return { fr: `${who}, ${b1.fr}`, en: `${who}, the ${b1.en}` }
    return { fr: `${who}, ${b1.fr} et ${b2.fr}`, en: `${who}, ${b1.en} and ${b2.en}` }
  }
  const noun = ARCHETYPE[tier === "minion" ? "minion" : behaviors[0]] ?? ARCHETYPE.brute
  const adjs = traits.map((t) => TRAIT_ADJ[t]).filter(Boolean).slice(0, 2)
  const fr = [noun.fr, ...adjs.map((x) => (noun.g === "m" ? x.m : x.f))].join(" ")
  const en = [...adjs.map((x) => x.en), noun.en].join(" ")
  return { fr, en }
}
