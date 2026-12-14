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
  void: [a("abyssal", "abyssale", "Abyssal"), a("gravitique", "gravitique", "Gravitic"), a("singulier", "singulière", "Singular"), a("sans fond", "sans fond", "Bottomless")],
  ember: [a("plasmique", "plasmique", "Plasmic"), a("solaire", "solaire", "Solar"), a("incandescent", "incandescente", "Glowing"), a("thermique", "thermique", "Thermal")],
  crystal: [a("prismatique", "prismatique", "Prismatic"), a("blindé", "blindée", "Plated"), a("cristallin", "cristalline", "Crystalline"), a("renforcé", "renforcée", "Reinforced")],
  entropy: [a("instable", "instable", "Unstable"), a("fissuré", "fissurée", "Fractured"), a("corrompu", "corrompue", "Corrupted"), a("décohérent", "décohérente", "Decoherent")],
  echo: [a("résonnant", "résonnante", "Resonant"), a("dupliqué", "dupliquée", "Duplicated"), a("temporel", "temporelle", "Temporal"), a("jumeau", "jumelle", "Twin")],
  eye: [a("télépathe", "télépathe", "Telepathic"), a("psionique", "psionique", "Psionic"), a("omniscient", "omnisciente", "Omniscient"), a("scrutateur", "scrutatrice", "Scanning")],
  hunger: [a("vorace", "vorace", "Voracious"), a("dévoreur", "dévoreuse", "Devouring"), a("xénophage", "xénophage", "Xenophage"), a("rongé", "rongée", "Gnawed")],
  forge: [a("mécanique", "mécanique", "Mechanical"), a("cybernétique", "cybernétique", "Cybernetic"), a("articulé", "articulée", "Jointed"), a("riveté", "rivetée", "Riveted")],
  tide: [a("cryogénique", "cryogénique", "Cryogenic"), a("submergé", "submergée", "Submerged"), a("pulsé", "pulsée", "Pulsed"), a("fluide", "fluide", "Fluid")],
  sap: [a("organique", "organique", "Organic"), a("symbiotique", "symbiotique", "Symbiotic"), a("bioluminescent", "bioluminescente", "Bioluminescent"), a("mutagène", "mutagène", "Mutagenic")],
  blood: [a("écarlate", "écarlate", "Scarlet"), a("hémorragique", "hémorragique", "Hemorrhagic"), a("transfusé", "transfusée", "Transfused"), a("vermeil", "vermeille", "Vermilion")],
  thunder: [a("ionique", "ionique", "Ionic"), a("chargé", "chargée", "Charged"), a("électromagnétique", "électromagnétique", "Electromagnetic"), a("fulgurant", "fulgurante", "Fulgent")],
  rust: [a("oxydé", "oxydée", "Oxidized"), a("corrodé", "corrodée", "Corroded"), a("acide", "acide", "Acidic"), a("irradié", "irradiée", "Irradiated")],
  shadow: [a("furtif", "furtive", "Stealthy"), a("occulté", "occultée", "Cloaked"), a("obscur", "obscure", "Dim"), a("silencieux", "silencieuse", "Silent")],
  choir: [a("harmonique", "harmonique", "Harmonic"), a("synchrone", "synchrone", "Synchronous"), a("vibrant", "vibrante", "Vibrant"), a("cadencé", "cadencée", "Cadenced")],
  moon: [a("nucléaire", "nucléaire", "Nuclear"), a("orbital", "orbitale", "Orbital"), a("surchauffé", "surchauffée", "Overheated"), a("cyclique", "cyclique", "Cyclic")],
  chance: [a("quantique", "quantique", "Quantum"), a("intriqué", "intriquée", "Entangled"), a("aléatoire", "aléatoire", "Random"), a("probabiliste", "probabiliste", "Stochastic")],
  aim: [a("précis", "précise", "Precise"), a("guidé", "guidée", "Guided"), a("calibré", "calibrée", "Calibrated"), a("verrouillé", "verrouillée", "Locked-on")],
  rune: [a("matriciel", "matricielle", "Matrix"), a("convergent", "convergente", "Convergent"), a("élémentaire", "élémentaire", "Elemental"), a("stellaire", "stellaire", "Stellar")],
  quake: [a("tellurique", "tellurique", "Telluric"), a("tectonique", "tectonique", "Tectonic"), a("fendu", "fendue", "Split"), a("sismique", "sismique", "Seismic")],
  frost: [a("cryogénisé", "cryogénisée", "Cryo"), a("givré", "givrée", "Rimed"), a("glacial", "glaciale", "Glacial"), a("zéro absolu", "zéro absolu", "Absolute-Zero")],
  neutral: [a("standard", "standard", "Standard"), a("réglementaire", "réglementaire", "Regulation"), a("fidèle", "fidèle", "Faithful"), a("usé", "usée", "Worn")],
}

export const ASPECT_GEN: Record<Aspect | "neutral", Loc[]> = {
  void: [{ fr: "du Néant", en: "of the Void" }, { fr: "de la Singularité", en: "of the Singularity" }, { fr: "des Trous noirs", en: "of Black holes" }],
  ember: [{ fr: "du Plasma", en: "of Plasma" }, { fr: "de la Supernova", en: "of the Supernova" }, { fr: "des Soleils", en: "of Suns" }],
  crystal: [{ fr: "de la Réfraction", en: "of Refraction" }, { fr: "des Cristaux", en: "of Crystals" }, { fr: "des Boucliers", en: "of Shields" }],
  entropy: [{ fr: "de l'Entropie", en: "of Entropy" }, { fr: "du Déclin", en: "of Decline" }, { fr: "de la Décohérence", en: "of Decoherence" }],
  echo: [{ fr: "de l'Écho", en: "of Echoes" }, { fr: "des Fréquences", en: "of Frequencies" }, { fr: "des Reflets", en: "of Reflections" }],
  eye: [{ fr: "de l'Œil", en: "of the Eye" }, { fr: "des Psions", en: "of the Psions" }, { fr: "du Radar", en: "of the Radar" }],
  hunger: [{ fr: "de la Ruche", en: "of the Hive" }, { fr: "de l'Essaim", en: "of the Swarm" }, { fr: "des Mandibules", en: "of Mandibles" }],
  forge: [{ fr: "des Rouages", en: "of Cogs" }, { fr: "de la Fonderie", en: "of the Foundry" }, { fr: "des Drones", en: "of Drones" }],
  tide: [{ fr: "des Condenseurs", en: "of Condensers" }, { fr: "du Flux", en: "of the Flux" }, { fr: "des Abysses", en: "of the Deep" }],
  sap: [{ fr: "de la Biomasse", en: "of Biomass" }, { fr: "des Spores", en: "of Spores" }, { fr: "des Symbiotes", en: "of Symbiotes" }],
  blood: [{ fr: "du Sang", en: "of Blood" }, { fr: "des Transfusions", en: "of Transfusions" }, { fr: "des Veines", en: "of Veins" }],
  thunder: [{ fr: "des Ions", en: "of Ions" }, { fr: "de la Tempête", en: "of the Storm" }, { fr: "des Arcs", en: "of Arcs" }],
  rust: [{ fr: "de l'Oxyde", en: "of Oxide" }, { fr: "de l'Acide", en: "of Acid" }, { fr: "des Épaves", en: "of Wrecks" }],
  shadow: [{ fr: "de l'Ombre", en: "of Shadow" }, { fr: "du Camouflage", en: "of Cloaking" }, { fr: "du Silence radio", en: "of Radio Silence" }],
  choir: [{ fr: "du Signal", en: "of the Signal" }, { fr: "des Ondes", en: "of Waves" }, { fr: "du Tempo", en: "of Tempo" }],
  moon: [{ fr: "du Réacteur", en: "of the Reactor" }, { fr: "des Orbites", en: "of Orbits" }, { fr: "du Cœur à fusion", en: "of the Fusion Core" }],
  chance: [{ fr: "de l'Intrication", en: "of Entanglement" }, { fr: "des Probabilités", en: "of Odds" }, { fr: "du Quantum", en: "of the Quantum" }],
  aim: [{ fr: "du Tireur", en: "of the Marksman" }, { fr: "de la Visée", en: "of Aim" }, { fr: "du Verrouillage", en: "of Lock-on" }],
  rune: [{ fr: "de la Matrice", en: "of the Matrix" }, { fr: "des Éléments", en: "of Elements" }, { fr: "des Noyaux", en: "of Cores" }],
  quake: [{ fr: "du Séisme", en: "of the Quake" }, { fr: "des Plaques", en: "of the Plates" }, { fr: "de l'Épicentre", en: "of the Epicenter" }],
  frost: [{ fr: "du Givre", en: "of Frost" }, { fr: "du Zéro absolu", en: "of Absolute Zero" }, { fr: "de la Cryostase", en: "of Cryostasis" }],
  neutral: [{ fr: "de la Flotte", en: "of the Fleet" }, { fr: "du Corps expéditionnaire", en: "of the Expeditionary Corps" }],
}

export const ASPECT_LABEL: Record<Aspect | "neutral", Loc> = {
  void: { fr: "Gravitique", en: "Gravitics" },
  ember: { fr: "Plasma", en: "Plasma" },
  crystal: { fr: "Réfraction", en: "Refraction" },
  entropy: { fr: "Fission", en: "Fission" },
  echo: { fr: "Chrono", en: "Chrono" },
  eye: { fr: "Psionique", en: "Psionics" },
  hunger: { fr: "Prédation", en: "Predation" },
  forge: { fr: "Robotique", en: "Robotics" },
  tide: { fr: "Hydraulique", en: "Hydraulics" },
  sap: { fr: "Biotech", en: "Biotech" },
  blood: { fr: "Hémotech", en: "Hemotech" },
  thunder: { fr: "Ionique", en: "Ionics" },
  rust: { fr: "Nanites", en: "Nanites" },
  shadow: { fr: "Furtivité", en: "Stealth" },
  choir: { fr: "Fréquence", en: "Frequency" },
  moon: { fr: "Réacteur", en: "Reactor" },
  chance: { fr: "Quantique", en: "Quantum" },
  aim: { fr: "Balistique", en: "Ballistics" },
  rune: { fr: "Matrice", en: "Matrix" },
  quake: { fr: "Tectonique", en: "Tectonics" },
  frost: { fr: "Cryogénie", en: "Cryogenics" },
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
const N_END = ["ra", "rel", "lith", "nos", "vek", "sha", "mir", "dra", "ris", "non", "thar", "vyn", "lyx", "zek", "phos", "dis", "rok", "ael"]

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
  void: [["Ouvre", "Opener"], ["Avale", "Swallower"]],
  ember: [["Brûle", "Burner"], ["Embrase", "Igniter"]],
  crystal: [["Garde", "Warden"], ["Blinde", "Plater"]],
  entropy: [["Brise", "Breaker"], ["Défait", "Unmaker"]],
  echo: [["Capte", "Receiver"], ["Brouille", "Jammer"]],
  eye: [["Scanne", "Scanner"], ["Perce", "Piercer"]],
  hunger: [["Purge", "Purger"], ["Dévore", "Devourer"]],
  forge: [["Forge", "Smith"], ["Monte", "Builder"]],
  tide: [["Noie", "Drowner"], ["Fend", "Cleaver"]],
  sap: [["Brûle", "Burner"], ["Fauche", "Reaper"]],
  blood: [["Saigne", "Bleeder"], ["Transfuse", "Transfuser"]],
  thunder: [["Foudroie", "Striker"], ["Grille", "Fryer"]],
  rust: [["Ronge", "Corroder"], ["Dissout", "Dissolver"]],
  shadow: [["Occulte", "Cloaker"], ["Traque", "Stalker"]],
  choir: [["Émet", "Broadcaster"], ["Rythme", "Drummer"]],
  moon: [["Alimente", "Fueler"], ["Fusionne", "Fuser"]],
  chance: [["Intrique", "Entangler"], ["Mesure", "Measurer"]],
  aim: [["Vise", "Marksman"], ["Abat", "Downer"]],
  rune: [["Compile", "Compiler"], ["Converge", "Converger"]],
  quake: [["Secoue", "Shaker"], ["Fend", "Splitter"]],
  frost: [["Gèle", "Freezer"], ["Fige", "Stiller"]],
}

const HERO_OBJECTS: Record<Aspect, [string, string][]> = {
  void: [["Trous noirs", "Black hole"], ["Étoiles", "Star"]],
  ember: [["Soleils", "Sun"], ["Novas", "Nova"]],
  crystal: [["Boucliers", "Shield"], ["Coques", "Hull"]],
  entropy: [["Mondes", "World"], ["Atomes", "Atom"]],
  echo: [["Signaux", "Signal"], ["Fréquences", "Frequency"]],
  eye: [["Psions", "Psion"], ["Ombres", "Shadow"]],
  hunger: [["Ruches", "Hive"], ["Essaims", "Swarm"]],
  forge: [["Rouages", "Cog"], ["Drones", "Drone"]],
  tide: [["Vagues", "Wave"], ["Abysses", "Deep"]],
  sap: [["Spores", "Spore"], ["Nids", "Nest"]],
  blood: [["Veines", "Vein"], ["Pouls", "Pulse"]],
  thunder: [["Orages", "Storm"], ["Ions", "Ion"]],
  rust: [["Blindages", "Armor"], ["Épaves", "Wreck"]],
  shadow: [["Silences", "Silence"], ["Ombres", "Shade"]],
  choir: [["Ondes", "Wave"], ["Balises", "Beacon"]],
  moon: [["Réacteurs", "Reactor"], ["Orbites", "Orbit"]],
  chance: [["Quanta", "Quantum"], ["États", "State"]],
  aim: [["Cibles", "Target"], ["Xénos", "Xeno"]],
  rune: [["Matrices", "Matrix"], ["Noyaux", "Core"]],
  quake: [["Planètes", "Planet"], ["Continents", "Continent"]],
  frost: [["Comètes", "Comet"], ["Glaces", "Ice"]],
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
  n("Implant", "m", "Implant"),
  n("Fragment", "m", "Fragment"),
  n("Module", "m", "Module"),
  n("Insigne", "m", "Insignia"),
  n("Lentille", "f", "Lens"),
  n("Puce", "f", "Chip"),
  n("Noyau", "m", "Core"),
  n("Relais", "m", "Relay"),
  n("Croc", "m", "Fang"),
  n("Balise", "f", "Beacon"),
  n("Antenne", "f", "Antenna"),
  n("Visière", "f", "Visor"),
  n("Rouage", "m", "Cog"),
  n("Cellule", "f", "Cell"),
  n("Anneau", "m", "Ring"),
]

export const CONSUMABLE_NOUNS: Noun[] = [
  n("Capsule", "f", "Capsule"),
  n("Injection", "f", "Injection"),
  n("Grenade", "f", "Grenade"),
  n("Cartouche", "f", "Cartridge"),
  n("Dose", "f", "Dose"),
]

export const MUTATION_NOUNS: Noun[] = [
  n("Excroissance", "f", "Growth"),
  n("Implant xéno", "m", "Xeno Implant"),
  n("Greffe", "f", "Graft"),
  n("Carapace", "f", "Carapace"),
  n("Œil surnuméraire", "m", "Extra Eye"),
  n("Veine", "f", "Vein"),
  n("Mandibule", "f", "Mandible"),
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
  veiled: a("brouillé", "brouillée", "Jammed"),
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
