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
  rift: [a("déphasé", "déphasée", "Phased"), a("fendu", "fendue", "Riven"), a("errant", "errante", "Wandering"), a("replié", "repliée", "Folded")],
  entropy: [a("rouillé", "rouillée", "Rusted"), a("fêlé", "fêlée", "Cracked"), a("corrompu", "corrompue", "Decayed"), a("fané", "fanée", "Withered")],
  echo: [a("résonnant", "résonnante", "Resonant"), a("répété", "répétée", "Repeating"), a("lointain", "lointaine", "Distant"), a("double", "double", "Twin")],
  eye: [a("voyant", "voyante", "Seeing"), a("lucide", "lucide", "Lucid"), a("insomniaque", "insomniaque", "Sleepless"), a("fixe", "fixe", "Staring")],
  hunger: [a("affamé", "affamée", "Starving"), a("vorace", "vorace", "Voracious"), a("sanglant", "sanglante", "Bloody"), a("rongé", "rongée", "Gnawed")],
  neutral: [a("simple", "simple", "Plain"), a("vieux", "vieille", "Old"), a("fidèle", "fidèle", "Faithful"), a("nu", "nue", "Bare")],
}

export const ASPECT_GEN: Record<Aspect | "neutral", Loc[]> = {
  void: [{ fr: "du Néant", en: "of the Void" }, { fr: "de l'Abîme", en: "of the Abyss" }, { fr: "des Gouffres", en: "of Chasms" }],
  ember: [{ fr: "des Cendres", en: "of Ashes" }, { fr: "du Brasier", en: "of the Pyre" }, { fr: "de la Braise", en: "of Embers" }],
  crystal: [{ fr: "du Prisme", en: "of the Prism" }, { fr: "de Quartz", en: "of Quartz" }, { fr: "des Facettes", en: "of Facets" }],
  rift: [{ fr: "de la Faille", en: "of the Rift" }, { fr: "d'Ailleurs", en: "of Elsewhere" }, { fr: "des Plis", en: "of Folds" }],
  entropy: [{ fr: "de la Rouille", en: "of Rust" }, { fr: "du Déclin", en: "of Decline" }, { fr: "de l'Usure", en: "of Wear" }],
  echo: [{ fr: "de l'Écho", en: "of Echoes" }, { fr: "du Ressac", en: "of the Undertow" }, { fr: "des Reflets", en: "of Reflections" }],
  eye: [{ fr: "de l'Œil", en: "of the Eye" }, { fr: "des Veilleurs", en: "of the Watchers" }, { fr: "du Regard", en: "of the Gaze" }],
  hunger: [{ fr: "de la Faim", en: "of Hunger" }, { fr: "du Festin", en: "of the Feast" }, { fr: "des Dents", en: "of Teeth" }],
  neutral: [{ fr: "du Voyageur", en: "of the Traveler" }, { fr: "d'Antan", en: "of Old" }],
}

export const ASPECT_LABEL: Record<Aspect | "neutral", Loc> = {
  void: { fr: "Vide", en: "Void" },
  ember: { fr: "Braise", en: "Ember" },
  crystal: { fr: "Cristal", en: "Crystal" },
  rift: { fr: "Faille", en: "Rift" },
  entropy: { fr: "Entropie", en: "Entropy" },
  echo: { fr: "Écho", en: "Echo" },
  eye: { fr: "Œil", en: "Eye" },
  hunger: { fr: "Faim", en: "Hunger" },
  neutral: { fr: "Neutre", en: "Neutral" },
}

export const TPL_NOUNS: Record<string, Noun[]> = {
  strike: [n("Frappe", "f", "Strike"), n("Coup", "m", "Blow"), n("Taillade", "f", "Slash")],
  guard: [n("Garde", "f", "Guard"), n("Parade", "f", "Parry"), n("Rempart", "m", "Bulwark")],
  step: [n("Pas", "m", "Step"), n("Glissement", "m", "Slip"), n("Saut", "m", "Leap")],
  repulse: [n("Répulsion", "f", "Repulse"), n("Poussée", "f", "Shove"), n("Rejet", "m", "Rejection")],
  shockwave: [n("Onde", "f", "Wave"), n("Souffle", "m", "Gust"), n("Pulsation", "f", "Pulse")],
  gravity: [n("Attraction", "f", "Pull"), n("Gravité", "f", "Gravity"), n("Étreinte", "f", "Embrace")],
  abyss: [n("Abîme", "m", "Abyss"), n("Gouffre", "m", "Chasm"), n("Trou", "m", "Hole")],
  lance: [n("Lance", "f", "Lance"), n("Javeline", "f", "Javelin"), n("Pique", "f", "Pike")],
  ignite: [n("Embrasement", "m", "Ignition"), n("Étincelle", "f", "Spark"), n("Mèche", "f", "Fuse")],
  flare: [n("Flamboiement", "m", "Flare"), n("Fournaise", "f", "Furnace"), n("Gerbe", "f", "Spray")],
  pyre: [n("Bûcher", "m", "Pyre"), n("Pluie", "f", "Rain"), n("Averse", "f", "Shower")],
  firewall: [n("Muraille", "f", "Wall"), n("Haie", "f", "Hedge"), n("Barrière", "f", "Barrier")],
  immolate: [n("Immolation", "f", "Immolation"), n("Couronne", "f", "Crown"), n("Halo", "m", "Halo")],
  carapace: [n("Carapace", "f", "Carapace"), n("Coque", "f", "Shell"), n("Égide", "f", "Aegis")],
  shard: [n("Éclat", "m", "Shard"), n("Monolithe", "m", "Monolith"), n("Stèle", "f", "Stele")],
  refract: [n("Réfraction", "f", "Refraction"), n("Riposte", "f", "Riposte"), n("Reflet", "m", "Glint")],
  prism: [n("Rayon", "m", "Ray"), n("Faisceau", "m", "Beam"), n("Trait", "m", "Bolt")],
  bastion: [n("Bastion", "m", "Bastion"), n("Citadelle", "f", "Citadel"), n("Tour", "f", "Tower")],
  blink: [n("Clignement", "m", "Blink"), n("Bond", "m", "Bound"), n("Éclipse", "f", "Eclipse")],
  swap: [n("Permutation", "f", "Swap"), n("Échange", "m", "Exchange"), n("Inversion", "f", "Inversion")],
  dash: [n("Charge", "f", "Charge"), n("Ruée", "f", "Rush"), n("Percée", "f", "Breach")],
  phase: [n("Phase", "f", "Phase"), n("Détour", "m", "Detour"), n("Pli", "m", "Fold")],
  crack: [n("Fêlure", "f", "Crack"), n("Morsure", "f", "Bite"), n("Entaille", "f", "Gash")],
  decay: [n("Décrépitude", "f", "Decay"), n("Rouille", "f", "Rust"), n("Lèpre", "f", "Blight")],
  shatter: [n("Fracas", "m", "Shatter"), n("Brisure", "f", "Break"), n("Ruine", "f", "Ruin")],
  flurry: [n("Rafale", "f", "Flurry"), n("Grêle", "f", "Hail"), n("Volée", "f", "Volley")],
  wither: [n("Flétrissure", "f", "Wither"), n("Érosion", "f", "Erosion"), n("Miasme", "m", "Miasma")],
  chain: [n("Enchaînement", "m", "Chain"), n("Cadence", "f", "Cadence"), n("Refrain", "m", "Refrain")],
  reverb: [n("Réverbération", "f", "Reverb"), n("Répons", "m", "Response"), n("Écho", "m", "Echo")],
  quick: [n("Battement", "m", "Beat"), n("Ricochet", "m", "Ricochet"), n("Tic", "m", "Tick")],
  echoline: [n("Ondée", "f", "Ripple"), n("Corde", "f", "String"), n("Vibration", "f", "Vibration")],
  glimpse: [n("Aperçu", "m", "Glimpse"), n("Vision", "f", "Vision"), n("Présage", "m", "Omen")],
  stare: [n("Regard", "m", "Stare"), n("Fixation", "f", "Fixation"), n("Pupille", "f", "Pupil")],
  insight: [n("Clairvoyance", "f", "Insight"), n("Lucidité", "f", "Lucidity"), n("Éveil", "m", "Awakening")],
  gaze: [n("Œillade", "f", "Glare"), n("Prunelle", "f", "Iris"), n("Lueur", "f", "Gleam")],
  bloodlet: [n("Saignée", "f", "Bloodletting"), n("Offrande", "f", "Offering"), n("Tribut", "m", "Tribute")],
  devour: [n("Dévoration", "f", "Devour"), n("Morsure", "f", "Bite"), n("Succion", "f", "Leech")],
  maw: [n("Gueule", "f", "Maw"), n("Mâchoire", "f", "Jaw"), n("Gosier", "m", "Gullet")],
  feast: [n("Festin", "m", "Feast"), n("Ripaille", "f", "Banquet"), n("Curée", "f", "Quarry")],
}

export function nounPhrase(rng: Rng, noun: Noun, aspect: Aspect | "neutral"): Loc {
  if (rng.chance(0.55)) {
    const adj = rng.pick(ASPECT_ADJ[aspect])
    return { fr: `${noun.fr} ${noun.g === "m" ? adj.m : adj.f}`, en: `${adj.en} ${noun.en}` }
  }
  const gen = rng.pick(ASPECT_GEN[aspect])
  return { fr: `${noun.fr} ${gen.fr}`, en: `${noun.en} ${gen.en}` }
}

const SYL_A = ["va", "yth", "ze", "kor", "um", "ae", "xo", "lith", "or", "nah", "sha", "qua", "vex", "il", "mor", "rhu", "tza", "eon", "gul", "ny"]
const SYL_B = ["l", "th", "r", "n", "x", "ss", "gh", "'", "m", "z", "k", "v"]
const SYL_C = ["ar", "oth", "ia", "ul", "eth", "on", "a", "ix", "orr", "ae", "um", "yl", "is", "ek"]

export function cosmicName(rng: Rng, syllables = 2): string {
  let s = rng.pick(SYL_A)
  for (let i = 1; i < syllables; i++) s += rng.pick(SYL_B) + rng.pick(SYL_C)
  if (rng.chance(0.3)) s += rng.pick(["a", "h", "ith", "os", ""])
  return s.charAt(0).toUpperCase() + s.slice(1)
}

const HERO_TITLES: Noun[] = [
  n("Main", "f", "Hand"),
  n("Voix", "f", "Voice"),
  n("Ombre", "f", "Shade"),
  n("Sentinelle", "f", "Sentinel"),
  n("Héraut", "m", "Herald"),
  n("Échine", "f", "Spine"),
  n("Lame", "f", "Blade"),
  n("Veille", "f", "Vigil"),
  n("Pèlerin", "m", "Pilgrim"),
  n("Spectre", "m", "Specter"),
]

export function heroName(rng: Rng, aspect: Aspect): Loc {
  const first = cosmicName(rng, rng.int(1, 2))
  const title = rng.pick(HERO_TITLES)
  const gen = rng.pick(ASPECT_GEN[aspect])
  return { fr: `${first}, ${title.fr} ${gen.fr}`, en: `${first}, ${title.en} ${gen.en}` }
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

const ENEMY_NOUNS: Record<string, Noun[]> = {
  brute: [n("Broyeur", "m", "Crusher"), n("Colosse", "m", "Colossus"), n("Horreur", "f", "Horror"), n("Masse", "f", "Hulk")],
  archer: [n("Épineux", "m", "Spiner"), n("Tireur", "m", "Shooter"), n("Dard", "m", "Stinger"), n("Arbalète", "f", "Ballista")],
  mortar: [n("Semeur", "m", "Sower"), n("Pondeuse", "f", "Spawner"), n("Obusier", "m", "Howitzer"), n("Vésicule", "f", "Vesicle")],
  charger: [n("Bélier", "m", "Ram"), n("Comète", "f", "Comet"), n("Fonceur", "m", "Rusher"), n("Bolide", "m", "Bolide")],
  hexer: [n("Murmure", "m", "Whisper"), n("Envoûteur", "m", "Hexer"), n("Chuchoteuse", "f", "Mutterer"), n("Augure", "m", "Augur")],
  summoner: [n("Matrice", "f", "Matrix"), n("Ruche", "f", "Hive"), n("Couveuse", "f", "Brooder"), n("Nid", "m", "Nest")],
  guardian: [n("Gardien", "m", "Warden"), n("Bouclier", "m", "Shield"), n("Sentinelle", "f", "Sentry"), n("Rempart", "m", "Rampart")],
  minion: [n("Larve", "f", "Larva"), n("Spore", "f", "Spore"), n("Mite", "f", "Mite"), n("Grouillant", "m", "Crawler")],
}

const ENEMY_ADJ: Adj[] = [
  a("pâle", "pâle", "Pale"),
  a("sans visage", "sans visage", "Faceless"),
  a("gluant", "gluante", "Slimy"),
  a("tordu", "tordue", "Twisted"),
  a("stellaire", "stellaire", "Stellar"),
  a("aveugle", "aveugle", "Blind"),
  a("hurlant", "hurlante", "Howling"),
  a("fractal", "fractale", "Fractal"),
  a("ancien", "ancienne", "Elder"),
  a("noyé", "noyée", "Drowned"),
]

export function enemyName(rng: Rng, behavior: string, boss = false): Loc {
  const noun = rng.pick(ENEMY_NOUNS[behavior] ?? ENEMY_NOUNS.brute)
  if (boss) {
    const who = cosmicName(rng, 3)
    return { fr: `${who}, ${noun.fr}`, en: `${who}, the ${noun.en}` }
  }
  const adj = rng.pick(ENEMY_ADJ)
  return { fr: `${noun.fr} ${noun.g === "m" ? adj.m : adj.f}`, en: `${adj.en} ${noun.en}` }
}
