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
  gravitics: [a("abyssal", "abyssale", "Abyssal"), a("gravitique", "gravitique", "Gravitic"), a("singulier", "singulière", "Singular"), a("sans fond", "sans fond", "Bottomless")],
  plasma: [a("plasmique", "plasmique", "Plasmic"), a("solaire", "solaire", "Solar"), a("incandescent", "incandescente", "Glowing"), a("thermique", "thermique", "Thermal")],
  refraction: [a("prismatique", "prismatique", "Prismatic"), a("blindé", "blindée", "Plated"), a("cristallin", "cristalline", "Crystalline"), a("renforcé", "renforcée", "Reinforced")],
  fission: [a("instable", "instable", "Unstable"), a("fissuré", "fissurée", "Fractured"), a("corrompu", "corrompue", "Corrupted"), a("décohérent", "décohérente", "Decoherent")],
  chrono: [a("résonnant", "résonnante", "Resonant"), a("dupliqué", "dupliquée", "Duplicated"), a("temporel", "temporelle", "Temporal"), a("jumeau", "jumelle", "Twin")],
  psionics: [a("télépathe", "télépathe", "Telepathic"), a("psionique", "psionique", "Psionic"), a("omniscient", "omnisciente", "Omniscient"), a("scrutateur", "scrutatrice", "Scanning")],
  predation: [a("vorace", "vorace", "Voracious"), a("dévoreur", "dévoreuse", "Devouring"), a("xénophage", "xénophage", "Xenophage"), a("rongé", "rongée", "Gnawed")],
  robotics: [a("mécanique", "mécanique", "Mechanical"), a("cybernétique", "cybernétique", "Cybernetic"), a("articulé", "articulée", "Jointed"), a("riveté", "rivetée", "Riveted")],
  hydraulics: [a("cryogénique", "cryogénique", "Cryogenic"), a("pressurisé", "pressurisée", "Pressurized"), a("pulsé", "pulsée", "Pulsed"), a("fluide", "fluide", "Fluid")],
  biotech: [a("organique", "organique", "Organic"), a("symbiotique", "symbiotique", "Symbiotic"), a("bioluminescent", "bioluminescente", "Bioluminescent"), a("mutagène", "mutagène", "Mutagenic")],
  hemotech: [a("écarlate", "écarlate", "Scarlet"), a("hémorragique", "hémorragique", "Hemorrhagic"), a("transfusé", "transfusée", "Transfused"), a("vermeil", "vermeille", "Vermilion")],
  ionics: [a("ionique", "ionique", "Ionic"), a("chargé", "chargée", "Charged"), a("électromagnétique", "électromagnétique", "Electromagnetic"), a("fulgurant", "fulgurante", "Fulgent")],
  nanites: [a("oxydé", "oxydée", "Oxidized"), a("corrodé", "corrodée", "Corroded"), a("acide", "acide", "Acidic"), a("irradié", "irradiée", "Irradiated")],
  stealth: [a("furtif", "furtive", "Stealthy"), a("occulté", "occultée", "Cloaked"), a("obscur", "obscure", "Dim"), a("silencieux", "silencieuse", "Silent")],
  frequency: [a("harmonique", "harmonique", "Harmonic"), a("synchrone", "synchrone", "Synchronous"), a("vibrant", "vibrante", "Vibrant"), a("cadencé", "cadencée", "Cadenced")],
  terraforming: [a("tellurique", "tellurique", "Telluric"), a("orbital", "orbitale", "Orbital"), a("planétaire", "planétaire", "Planetary"), a("géomorphe", "géomorphe", "Geomorphic")],
  quantum: [a("quantique", "quantique", "Quantum"), a("intriqué", "intriquée", "Entangled"), a("aléatoire", "aléatoire", "Random"), a("probabiliste", "probabiliste", "Stochastic")],
  ballistics: [a("précis", "précise", "Precise"), a("guidé", "guidée", "Guided"), a("calibré", "calibrée", "Calibrated"), a("verrouillé", "verrouillée", "Locked-on")],
  photonics: [a("photonique", "photonique", "Photonic"), a("lumineux", "lumineuse", "Luminous"), a("cohérent", "cohérente", "Coherent"), a("éblouissant", "éblouissante", "Dazzling")],
  tectonics: [a("tellurique", "tellurique", "Telluric"), a("tectonique", "tectonique", "Tectonic"), a("fendu", "fendue", "Split"), a("sismique", "sismique", "Seismic")],
  cryogenics: [a("cryogénisé", "cryogénisée", "Cryo"), a("givré", "givrée", "Rimed"), a("glacial", "glaciale", "Glacial"), a("zéro absolu", "zéro absolu", "Absolute-Zero")],
  neutral: [a("standard", "standard", "Standard"), a("réglementaire", "réglementaire", "Regulation"), a("fidèle", "fidèle", "Faithful"), a("usé", "usée", "Worn")],
}

export const ASPECT_GEN: Record<Aspect | "neutral", Loc[]> = {
  gravitics: [{ fr: "du Néant", en: "of the Void" }, { fr: "de la Singularité", en: "of the Singularity" }, { fr: "des Trous noirs", en: "of Black holes" }],
  plasma: [{ fr: "du Plasma", en: "of Plasma" }, { fr: "de la Supernova", en: "of the Supernova" }, { fr: "des Soleils", en: "of Suns" }],
  refraction: [{ fr: "de la Réfraction", en: "of Refraction" }, { fr: "des Cristaux", en: "of Crystals" }, { fr: "des Boucliers", en: "of Shields" }],
  fission: [{ fr: "de l'Entropie", en: "of Entropy" }, { fr: "du Déclin", en: "of Decline" }, { fr: "de la Décohérence", en: "of Decoherence" }],
  chrono: [{ fr: "de l'Écho", en: "of Echoes" }, { fr: "des Fréquences", en: "of Frequencies" }, { fr: "des Reflets", en: "of Reflections" }],
  psionics: [{ fr: "de l'Œil", en: "of the Eye" }, { fr: "des Psions", en: "of the Psions" }, { fr: "du Radar", en: "of the Radar" }],
  predation: [{ fr: "de la Ruche", en: "of the Hive" }, { fr: "de l'Essaim", en: "of the Swarm" }, { fr: "des Mandibules", en: "of Mandibles" }],
  robotics: [{ fr: "des Rouages", en: "of Cogs" }, { fr: "de la Fonderie", en: "of the Foundry" }, { fr: "des Drones", en: "of Drones" }],
  hydraulics: [{ fr: "des Condenseurs", en: "of Condensers" }, { fr: "du Flux", en: "of the Flux" }, { fr: "des Abysses", en: "of the Deep" }],
  biotech: [{ fr: "de la Biomasse", en: "of Biomass" }, { fr: "des Spores", en: "of Spores" }, { fr: "des Symbiotes", en: "of Symbiotes" }],
  hemotech: [{ fr: "du Sang", en: "of Blood" }, { fr: "des Transfusions", en: "of Transfusions" }, { fr: "des Veines", en: "of Veins" }],
  ionics: [{ fr: "des Ions", en: "of Ions" }, { fr: "de la Tempête", en: "of the Storm" }, { fr: "des Arcs", en: "of Arcs" }],
  nanites: [{ fr: "de l'Oxyde", en: "of Oxide" }, { fr: "de l'Acide", en: "of Acid" }, { fr: "des Épaves", en: "of Wrecks" }],
  stealth: [{ fr: "de l'Ombre", en: "of Shadow" }, { fr: "du Camouflage", en: "of Cloaking" }, { fr: "du Silence radio", en: "of Radio Silence" }],
  frequency: [{ fr: "du Signal", en: "of the Signal" }, { fr: "des Ondes", en: "of Waves" }, { fr: "du Tempo", en: "of Tempo" }],
  terraforming: [{ fr: "des Mondes", en: "of Worlds" }, { fr: "des Orbites", en: "of Orbits" }, { fr: "de la Genèse", en: "of Genesis" }],
  quantum: [{ fr: "de l'Intrication", en: "of Entanglement" }, { fr: "des Probabilités", en: "of Odds" }, { fr: "du Quantum", en: "of the Quantum" }],
  ballistics: [{ fr: "du Tireur", en: "of the Marksman" }, { fr: "de la Visée", en: "of Aim" }, { fr: "du Verrouillage", en: "of Lock-on" }],
  photonics: [{ fr: "de la Lumière", en: "of Light" }, { fr: "du Prisme", en: "of the Prism" }, { fr: "du Rayon", en: "of the Beam" }],
  tectonics: [{ fr: "du Séisme", en: "of the Quake" }, { fr: "des Plaques", en: "of the Plates" }, { fr: "de l'Épicentre", en: "of the Epicenter" }],
  cryogenics: [{ fr: "du Givre", en: "of Frost" }, { fr: "du Zéro absolu", en: "of Absolute Zero" }, { fr: "de la Cryostase", en: "of Cryostasis" }],
  neutral: [{ fr: "de la Flotte", en: "of the Fleet" }, { fr: "du Corps expéditionnaire", en: "of the Expeditionary Corps" }],
}

export const ASPECT_LABEL: Record<Aspect | "neutral", Loc> = {
  gravitics: { fr: "Gravitique", en: "Gravitics" },
  plasma: { fr: "Plasma", en: "Plasma" },
  refraction: { fr: "Réfraction", en: "Refraction" },
  fission: { fr: "Fission", en: "Fission" },
  chrono: { fr: "Chrono", en: "Chrono" },
  psionics: { fr: "Psionique", en: "Psionics" },
  predation: { fr: "Prédation", en: "Predation" },
  robotics: { fr: "Robotique", en: "Robotics" },
  hydraulics: { fr: "Hydraulique", en: "Hydraulics" },
  biotech: { fr: "Biotech", en: "Biotech" },
  hemotech: { fr: "Hémotech", en: "Hemotech" },
  ionics: { fr: "Ionique", en: "Ionics" },
  nanites: { fr: "Nanites", en: "Nanites" },
  stealth: { fr: "Furtivité", en: "Stealth" },
  frequency: { fr: "Fréquence", en: "Frequency" },
  terraforming: { fr: "Terraformation", en: "Terraforming" },
  quantum: { fr: "Quantique", en: "Quantum" },
  ballistics: { fr: "Balistique", en: "Ballistics" },
  photonics: { fr: "Photonique", en: "Photonics" },
  tectonics: { fr: "Tectonique", en: "Tectonics" },
  cryogenics: { fr: "Cryogénie", en: "Cryogenics" },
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
  gravitics: [["Ouvre", "Opener"], ["Avale", "Swallower"]],
  plasma: [["Brûle", "Burner"], ["Embrase", "Igniter"]],
  refraction: [["Garde", "Warden"], ["Blinde", "Plater"]],
  fission: [["Brise", "Breaker"], ["Défait", "Unmaker"]],
  chrono: [["Capte", "Receiver"], ["Brouille", "Jammer"]],
  psionics: [["Scanne", "Scanner"], ["Perce", "Piercer"]],
  predation: [["Purge", "Purger"], ["Dévore", "Devourer"]],
  robotics: [["Forge", "Smith"], ["Monte", "Builder"]],
  hydraulics: [["Immerge", "Immerser"], ["Fend", "Cleaver"]],
  biotech: [["Brûle", "Burner"], ["Fauche", "Reaper"]],
  hemotech: [["Saigne", "Bleeder"], ["Transfuse", "Transfuser"]],
  ionics: [["Foudroie", "Striker"], ["Grille", "Fryer"]],
  nanites: [["Ronge", "Corroder"], ["Dissout", "Dissolver"]],
  stealth: [["Occulte", "Cloaker"], ["Traque", "Stalker"]],
  frequency: [["Émet", "Broadcaster"], ["Rythme", "Drummer"]],
  terraforming: [["Façonne", "Shaper"], ["Forge-monde", "Worldsmith"]],
  quantum: [["Intrique", "Entangler"], ["Mesure", "Measurer"]],
  ballistics: [["Vise", "Marksman"], ["Abat", "Downer"]],
  photonics: [["Irradie", "Irradiator"], ["Focalise", "Focuser"]],
  tectonics: [["Secoue", "Shaker"], ["Fend", "Splitter"]],
  cryogenics: [["Gèle", "Freezer"], ["Fige", "Stiller"]],
}

const HERO_OBJECTS: Record<Aspect, [string, string][]> = {
  gravitics: [["Trous noirs", "Black hole"], ["Étoiles", "Star"]],
  plasma: [["Soleils", "Sun"], ["Novas", "Nova"]],
  refraction: [["Boucliers", "Shield"], ["Coques", "Hull"]],
  fission: [["Mondes", "World"], ["Atomes", "Atom"]],
  chrono: [["Signaux", "Signal"], ["Fréquences", "Frequency"]],
  psionics: [["Psions", "Psion"], ["Ombres", "Shadow"]],
  predation: [["Ruches", "Hive"], ["Essaims", "Swarm"]],
  robotics: [["Rouages", "Cog"], ["Drones", "Drone"]],
  hydraulics: [["Jets", "Jet"], ["Abysses", "Deep"]],
  biotech: [["Spores", "Spore"], ["Nids", "Nest"]],
  hemotech: [["Veines", "Vein"], ["Pouls", "Pulse"]],
  ionics: [["Orages", "Storm"], ["Ions", "Ion"]],
  nanites: [["Blindages", "Armor"], ["Épaves", "Wreck"]],
  stealth: [["Silences", "Silence"], ["Ombres", "Shade"]],
  frequency: [["Ondes", "Wave"], ["Balises", "Beacon"]],
  terraforming: [["Planètes", "Planet"], ["Orbites", "Orbit"]],
  quantum: [["Quanta", "Quantum"], ["États", "State"]],
  ballistics: [["Cibles", "Target"], ["Xénos", "Xeno"]],
  photonics: [["Prismes", "Prism"], ["Rayons", "Beam"]],
  tectonics: [["Planètes", "Planet"], ["Continents", "Continent"]],
  cryogenics: [["Comètes", "Comet"], ["Glaces", "Ice"]],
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

export const PASSIVE_NOUNS: Noun[] = [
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
  healer: n("Guérisseur", "m", "Repairer"),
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
