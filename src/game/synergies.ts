import type { Aspect, Lang, Loc } from "./types"

const L = (fr: string, en: string): Loc => ({ fr, en })

export type Affliction = "burn" | "fracture" | "bleed" | "corrode" | "lockon" | "chill"

export type SynAct =
  | "pull" | "repel" | "collapse"
  | "burn" | "pool" | "wildfire"
  | "crystal" | "prism"
  | "fracture" | "split"
  | "rewind" | "haste"
  | "stun" | "hijack" | "lockon"
  | "absorb" | "devour"
  | "turret" | "overclock" | "repair"
  | "coolant" | "wave"
  | "spore" | "bloom"
  | "bleed" | "rupture"
  | "charge" | "zap"
  | "corrode" | "plating"
  | "cloak" | "shadow"
  | "gauge" | "timeout"
  | "bomb" | "planet" | "sanctum" | "star"
  | "measure" | "observe"
  | "snipe" | "volley"
  | "vector"
  | "quake"
  | "frost" | "chillAura"

interface ActDef {
  lineage: Aspect
  act: SynAct
  n?: number
  cap?: number
  targeted?: boolean
  text: (t: Loc, n: number) => Loc
}

const A = (lineage: Aspect, act: SynAct, text: ActDef["text"], o: { n?: number; cap?: number; targeted?: boolean } = {}): ActDef => ({ lineage, act, text, ...o })

const ACTS: Record<string, ActDef> = {
  G1: A("gravitics", "pull", (t) => L(`attire ${t.fr} d'1 case vers toi`, `pull ${t.en} 1 cell toward you`), { targeted: true }),
  G2: A("gravitics", "repel", (t) => L(`repousse ${t.fr} de 2 cases`, `push ${t.en} 2 cells away`), { targeted: true }),
  G3: A("gravitics", "collapse", () => L("attire tous les ennemis d'1 case vers toi", "pull every enemy 1 cell toward you")),
  P1: A("plasma", "burn", (t, n) => L(`Brûlure ${n} sur ${t.fr}`, `Burn ${n} on ${t.en}`), { n: 1, targeted: true }),
  P2: A("plasma", "pool", (t) => L(`une nappe de plasma jaillit sous ${t.fr}`, `a plasma pool bursts under ${t.en}`), { targeted: true }),
  P3: A("plasma", "wildfire", (_t, n) => L(`Brûlure ${n} sur tous les ennemis`, `Burn ${n} on every enemy`), { n: 1, cap: 1 }),
  R1: A("refraction", "crystal", (t) => L(`un cristal pousse à côté de ${t.fr}`, `a crystal grows next to ${t.en}`), { targeted: true }),
  R2: A("refraction", "prism", (_t, n) => L(`${n} dégâts à chaque ennemi au contact d'un cristal`, `${n} damage to every enemy touching a crystal`), { n: 3 }),
  F1: A("fission", "fracture", (t, n) => L(`Fracture ${n} sur ${t.fr}`, `Fracture ${n} on ${t.en}`), { n: 1, targeted: true }),
  F2: A("fission", "split", (t, n) => L(`${n} dégâts à ${t.fr} et aux ennemis qui le touchent`, `${n} damage to ${t.en} and the enemies touching it`), { n: 3, targeted: true }),
  C1: A("chrono", "rewind", (_t, n) => L(`reprends ${n} carte${n > 1 ? "s" : ""} de ta défausse en main`, `return ${n} card${n > 1 ? "s" : ""} from your discard to your hand`), { n: 1, cap: 1 }),
  C2: A("chrono", "haste", (_t, n) => L(`+${n} déplacement gratuit`, `+${n} free move`), { n: 1 }),
  Y1: A("psionics", "stun", (t) => L(`étourdit ${t.fr}`, `stun ${t.en}`), { cap: 1, targeted: true }),
  Y3: A("psionics", "lockon", (t, n) => L(`Verrouillage ${n} sur ${t.fr}`, `Lock-on ${n} on ${t.en}`), { n: 1, targeted: true }),
  Y2: A("psionics", "hijack", (t) => L(`pirate ${t.fr} pendant 1 tour`, `hijack ${t.en} for 1 turn`), { cap: 1, targeted: true }),
  D1: A("predation", "absorb", (_t, n) => L(`+${n} Absorption`, `+${n} Absorb`), { n: 1 }),
  D2: A("predation", "devour", (_t, n) => L(`tu te répares de ${n}`, `repair ${n}`), { n: 2 }),
  B1: A("robotics", "turret", () => L("un automate tourelle se déploie à côté de toi", "a turret automaton deploys next to you"), { cap: 1 }),
  B2: A("robotics", "overclock", () => L("tes automates agissent tout de suite", "your automatons act at once"), { cap: 1 }),
  B3: A("robotics", "repair", (_t, n) => L(`tes automates récupèrent ${n} PV`, `your automatons recover ${n} HP`), { n: 3 }),
  H1: A("hydraulics", "coolant", (t) => L(`du caloporteur se répand sous ${t.fr}`, `coolant spreads under ${t.en}`), { targeted: true }),
  H2: A("hydraulics", "wave", () => L("repousse d'1 case chaque ennemi à ton contact", "push every enemy touching you 1 cell away")),
  T1: A("biotech", "spore", (t) => L(`une spore germe à côté de ${t.fr}`, `a spore sprouts next to ${t.en}`), { targeted: true }),
  T2: A("biotech", "bloom", (_t, n) => L(`tes spores mûrissent de ${n}`, `your spores grow by ${n}`), { n: 1 }),
  M1: A("hemotech", "bleed", (t, n) => L(`Saignement ${n} sur ${t.fr}`, `Bleed ${n} on ${t.en}`), { n: 2, targeted: true }),
  M2: A("hemotech", "rupture", (t, n) => L(`${t.fr} subit tout son Saignement en dégâts (sinon Saignement ${n})`, `${t.en} takes its whole Bleed as damage (otherwise Bleed ${n})`), { n: 2, targeted: true }),
  I1: A("ionics", "charge", (_t, n) => L(`+${n} Charge${n > 1 ? "s" : ""}`, `+${n} Charge${n > 1 ? "s" : ""}`), { n: 1 }),
  I2: A("ionics", "zap", (t, n) => L(`un éclair de ${n} dégâts frappe ${t.fr} et saute aux ennemis groupés`, `a ${n}-damage bolt strikes ${t.en} and jumps across grouped enemies`), { n: 3, targeted: true }),
  N1: A("nanites", "corrode", (t, n) => L(`Corrosion ${n} sur ${t.fr}`, `Corrode ${n} on ${t.en}`), { n: 2, targeted: true }),
  N2: A("nanites", "plating", (_t, n) => L(`tes nanites forment ${n} Armure`, `your nanites form ${n} Block`), { n: 3 }),
  S1: A("stealth", "cloak", () => L("tu deviens Camouflé", "you become Cloaked"), { cap: 1 }),
  S2: A("stealth", "shadow", (t, n) => L(`${n} dégâts à ${t.fr}, doublés si tu es Camouflé`, `${n} damage to ${t.en}, doubled while Cloaked`), { n: 3, targeted: true }),
  Q1: A("frequency", "gauge", () => L("+1 à ta jauge de timing", "+1 to your timing gauge")),
  Q2: A("frequency", "timeout", () => L("déclenche immédiatement un Timeout", "trigger a Timeout at once"), { cap: 1 }),
  E1: A("terraforming", "bomb", (t) => L(`une bombe apparaît à côté de ${t.fr}`, `a bomb appears next to ${t.en}`), { cap: 1, targeted: true }),
  E2: A("terraforming", "planet", (t) => L(`une planète apparaît à côté de ${t.fr}`, `a planet appears next to ${t.en}`), { cap: 1, targeted: true }),
  E3: A("terraforming", "sanctum", () => L("une station spatiale apparaît à côté de toi", "a space station appears next to you"), { cap: 1 }),
  E4: A("terraforming", "star", () => L("une étoile apparaît à côté de toi", "a star appears next to you"), { cap: 1 }),
  U1: A("quantum", "measure", (t, n) => L(`mesure quantique : Haut, ${n} dégâts à ${t.fr} ; Bas, +${n} Armure`, `quantum measurement: Up, ${n} damage to ${t.en}; Down, +${n} Block`), { n: 4, targeted: true }),
  U2: A("quantum", "observe", () => L("ta prochaine mesure quantique sera Haut", "your next quantum measurement will be Up"), { cap: 1 }),
  L1: A("ballistics", "snipe", (_t, n) => L(`${n} dégâts à l'ennemi le plus éloigné`, `${n} damage to the farthest enemy`), { n: 4 }),
  L2: A("ballistics", "volley", (_t, n) => L(`${n} dégâts à chaque ennemi à plus de 3 cases`, `${n} damage to every enemy beyond 3 cells`), { n: 3 }),
  K1: A("tectonics", "quake", (_t, n) => L(`onde sismique : ${n} dégâts aux ennemis à ton contact`, `seismic wave: ${n} damage to the enemies touching you`), { n: 3 }),
  Z1: A("cryogenics", "frost", (t, n) => L(`Givre ${n} sur ${t.fr}`, `Frost ${n} on ${t.en}`), { n: 1, targeted: true }),
  Z2: A("cryogenics", "chillAura", () => L("Givre 1 sur chaque ennemi à ton contact", "Frost 1 on every enemy touching you")),
}

const VECTOR_NAME: Record<string, Loc> = { fire: L("Feu", "Fire"), coolant: L("Caloporteur", "Coolant"), earth: L("Terre", "Earth"), air: L("Air", "Air") }

interface TrigDef {
  cap?: number
  fr: string
  en: string
  unit: boolean
  mult: number
  every?: number
}

export const SYN_TRIGGER: Record<Aspect, TrigDef> = {
  gravitics: { fr: "Quand tu déplaces un ennemi de force", en: "When you forcibly move an enemy", unit: true, mult: 1 },
  plasma: { fr: "Quand un ennemi subit sa Brûlure", en: "When an enemy takes its Burn", unit: true, mult: 1, cap: 1 },
  refraction: { fr: "Quand un cristal se brise", en: "When a crystal shatters", unit: false, mult: 2 },
  fission: { fr: "Quand un ennemi se désintègre", en: "When an enemy disintegrates", unit: false, mult: 2 },
  chrono: { fr: "Quand tu joues une carte Temporelle", en: "When you play a Temporal card", unit: false, mult: 1.5 },
  psionics: { fr: "Quand tu étourdis un ennemi", en: "When you stun an enemy", unit: true, mult: 1.5 },
  predation: { fr: "Quand tu détruis un ennemi", en: "When you destroy an enemy", unit: false, mult: 1.5 },
  robotics: { fr: "Quand tu invoques un automate", en: "When you summon an automaton", unit: false, mult: 2 },
  hydraulics: { fr: "Quand tu provoques une collision", en: "When you cause a collision", unit: true, mult: 1 },
  biotech: { fr: "Quand tu es réparé", en: "When you are repaired", unit: false, mult: 1 },
  hemotech: { fr: "Quand un ennemi te touche", en: "When an enemy hits you", unit: true, mult: 1 },
  ionics: { fr: "Toutes les 2 Charges gagnées", en: "Every 2 Charges you gain", unit: false, mult: 1, every: 2, cap: 1 },
  nanites: { fr: "Quand tu joues une carte Nanites", en: "When you play a Nanites card", unit: false, mult: 1.5 },
  stealth: { fr: "Quand tu joues une carte Furtivité", en: "When you play a Stealth card", unit: false, mult: 1 },
  frequency: { fr: "À chaque Timeout", en: "On every Timeout", unit: false, mult: 3 },
  terraforming: { fr: "Quand tu poses un terrain", en: "When you place a terrain", unit: false, mult: 1, cap: 1 },
  quantum: { fr: "À chaque mesure quantique", en: "On every quantum measurement", unit: false, mult: 1 },
  ballistics: { fr: "Quand tu touches un ennemi à plus de 3 cases", en: "When you hit an enemy beyond 3 cells", unit: true, mult: 1 },
  matrix: { fr: "Quand tu gagnes un vecteur", en: "When you gain a vector", unit: false, mult: 1 },
  tectonics: { fr: "À chaque Épicentre", en: "On every Epicenter", unit: false, mult: 2 },
  cryogenics: { fr: "Quand tu gèles un ennemi", en: "When you freeze an enemy", unit: true, mult: 2 },
}

export const SYN_CAP = 2

export interface SynClause {
  on: Aspect
  act: SynAct
  n: number
  cap: number
  vector?: string
  targeted: boolean
}

export interface Synergy {
  id: string
  a: Aspect
  b: Aspect
  name: Loc
  clauses: [SynClause, SynClause]
}

type Row = [Aspect, Aspect, Loc, string, string]

const ROWS: Row[] = [
  ["gravitics", "plasma", L("Comète", "Comet"), "P2", "G1"],
  ["gravitics", "refraction", L("Lentille gravitationnelle", "Gravitational lens"), "R2", "G2"],
  ["gravitics", "fission", L("Fragmentation par marée", "Tidal fragmentation"), "F1", "G1"],
  ["gravitics", "chrono", L("Dilatation temporelle", "Time dilation"), "C2", "G2"],
  ["gravitics", "psionics", L("Vertige", "Vertigo"), "Y1", "G1"],
  ["gravitics", "predation", L("Puits de chasse", "Hunting well"), "D2", "G1"],
  ["gravitics", "robotics", L("Rayon tracteur", "Tractor beam"), "B2", "G1"],
  ["gravitics", "hydraulics", L("Maelström", "Maelstrom"), "H1", "G2"],
  ["gravitics", "biotech", L("Dispersion de spores", "Spore scatter"), "T1", "G1"],
  ["gravitics", "hemotech", L("Pression sanguine", "Blood pressure"), "M1", "G2"],
  ["gravitics", "ionics", L("Induction", "Induction"), "I1", "G1"],
  ["gravitics", "nanites", L("Essaim orbital", "Orbital swarm"), "N1", "G1"],
  ["gravitics", "stealth", L("Horizon des événements", "Event horizon"), "S2", "G2"],
  ["gravitics", "frequency", L("Onde gravitationnelle", "Gravitational wave"), "Q1", "G1"],
  ["gravitics", "terraforming", L("Accrétion planétaire", "Planetary accretion"), "E2", "G1"],
  ["gravitics", "quantum", L("Effet tunnel", "Tunneling"), "U1", "G2"],
  ["gravitics", "ballistics", L("Fronde", "Slingshot"), "L1", "G2"],
  ["gravitics", "matrix", L("Vecteur de masse", "Mass vector"), "X:air", "G3"],
  ["gravitics", "tectonics", L("Glissement de terrain", "Landslide"), "K1", "G2"],
  ["gravitics", "cryogenics", L("Glace dérivante", "Drift ice"), "Z1", "G1"],
  ["plasma", "refraction", L("Verre en fusion", "Molten glass"), "R2", "P1"],
  ["plasma", "fission", L("Réaction en chaîne", "Chain reaction"), "F1", "P2"],
  ["plasma", "chrono", L("Combustion lente", "Slow burn"), "C1", "P1"],
  ["plasma", "psionics", L("Fièvre", "Fever"), "Y1", "P1"],
  ["plasma", "predation", L("Rôtisserie", "Roast"), "D2", "P2"],
  ["plasma", "robotics", L("Lance-flammes", "Flamethrower"), "B1", "P1"],
  ["plasma", "hydraulics", L("Vapeur sous pression", "Pressurized steam"), "H1", "P1"],
  ["plasma", "biotech", L("Fleur de feu", "Fireblossom"), "T2", "P1"],
  ["plasma", "hemotech", L("Sang bouillant", "Boiling blood"), "M1", "P1"],
  ["plasma", "ionics", L("Arc plasma", "Plasma arc"), "I1", "P1"],
  ["plasma", "nanites", L("Thermite", "Thermite"), "N1", "P1"],
  ["plasma", "stealth", L("Brasier fantôme", "Ghost fire"), "S1", "P2"],
  ["plasma", "frequency", L("Pulsation thermique", "Thermal pulse"), "Q1", "P1"],
  ["plasma", "terraforming", L("Volcan", "Volcano"), "E1", "P1"],
  ["plasma", "quantum", L("Feu incertain", "Uncertain fire"), "U1", "P1"],
  ["plasma", "ballistics", L("Balles incendiaires", "Incendiary rounds"), "L1", "P1"],
  ["plasma", "matrix", L("Vecteur igné", "Igneous vector"), "X:fire", "P3"],
  ["plasma", "tectonics", L("Magma", "Magma"), "K1", "P2"],
  ["plasma", "cryogenics", L("Choc thermique", "Thermal shock"), "Z1", "P1"],
  ["refraction", "fission", L("Prisme fissile", "Fissile prism"), "F2", "R1"],
  ["refraction", "chrono", L("Cristal temporel", "Time crystal"), "C1", "R1"],
  ["refraction", "psionics", L("Hypnose prismatique", "Prismatic hypnosis"), "Y1", "R1"],
  ["refraction", "predation", L("Piège de verre", "Glass trap"), "D1", "R1"],
  ["refraction", "robotics", L("Réseau de relais", "Relay array"), "B2", "R1"],
  ["refraction", "hydraulics", L("Diffraction", "Diffraction"), "H1", "R2"],
  ["refraction", "biotech", L("Géode vivante", "Living geode"), "T1", "R1"],
  ["refraction", "hemotech", L("Rubis", "Ruby"), "M1", "R1"],
  ["refraction", "ionics", L("Condensateur cristallin", "Crystal capacitor"), "I2", "R1"],
  ["refraction", "nanites", L("Nanoquartz", "Nanoquartz"), "N1", "R1"],
  ["refraction", "stealth", L("Miroir sans tain", "One-way mirror"), "S1", "R2"],
  ["refraction", "frequency", L("Cristal résonant", "Resonant crystal"), "Q1", "R1"],
  ["refraction", "terraforming", L("Géologie cristalline", "Crystal geology"), "E1", "R2"],
  ["refraction", "quantum", L("Superposition prismatique", "Prismatic superposition"), "U2", "R1"],
  ["refraction", "ballistics", L("Lunette de visée", "Scope"), "L1", "R2"],
  ["refraction", "matrix", L("Vecteur prismatique", "Prism vector"), "X:earth", "R2"],
  ["refraction", "tectonics", L("Faille cristalline", "Crystal fault"), "K1", "R1"],
  ["refraction", "cryogenics", L("Givre prismatique", "Prismatic frost"), "Z1", "R1"],
  ["fission", "chrono", L("Demi-vie", "Half-life"), "C1", "F1"],
  ["fission", "psionics", L("Implosion mentale", "Mind implosion"), "Y1", "F1"],
  ["fission", "predation", L("Charognard", "Scavenger"), "D1", "F2"],
  ["fission", "robotics", L("Réacteur portatif", "Portable reactor"), "B1", "F1"],
  ["fission", "hydraulics", L("Refroidissement critique", "Critical cooling"), "H1", "F1"],
  ["fission", "biotech", L("Mutation", "Mutation"), "T1", "F1"],
  ["fission", "hemotech", L("Hémorragie atomique", "Atomic hemorrhage"), "M2", "F1"],
  ["fission", "ionics", L("Ionisation", "Ionization"), "I2", "F1"],
  ["fission", "nanites", L("Désassemblage", "Disassembly"), "N1", "F1"],
  ["fission", "stealth", L("Bombe sale", "Dirty bomb"), "S1", "F2"],
  ["fission", "frequency", L("Désintégration harmonique", "Harmonic decay"), "Q2", "F1"],
  ["fission", "terraforming", L("Retombées", "Fallout"), "E1", "F1"],
  ["fission", "quantum", L("Chat de Schrödinger", "Schrödinger's cat"), "U2", "F2"],
  ["fission", "ballistics", L("Ogive", "Warhead"), "L2", "F1"],
  ["fission", "matrix", L("Vecteur nucléaire", "Nuclear vector"), "X:fire", "F2"],
  ["fission", "tectonics", L("Séisme nucléaire", "Nuclear quake"), "K1", "F1"],
  ["fission", "cryogenics", L("Fracture de glace", "Ice fracture"), "Z2", "F2"],
  ["chrono", "psionics", L("Boucle mentale", "Mind loop"), "Y1", "C2"],
  ["chrono", "predation", L("Prédateur intemporel", "Timeless predator"), "D2", "C1"],
  ["chrono", "robotics", L("Maintenance anticipée", "Foresight maintenance"), "B2", "C1"],
  ["chrono", "hydraulics", L("Marée temporelle", "Time tide"), "H2", "C2"],
  ["chrono", "biotech", L("Croissance accélérée", "Accelerated growth"), "T2", "C2"],
  ["chrono", "hemotech", L("Sablier de sang", "Blood hourglass"), "M1", "C1"],
  ["chrono", "ionics", L("Courant alternatif", "Alternating current"), "I1", "C2"],
  ["chrono", "nanites", L("Rouille instantanée", "Instant rust"), "N1", "C2"],
  ["chrono", "stealth", L("Pas de côté temporel", "Time sidestep"), "S1", "C1"],
  ["chrono", "frequency", L("Métronome", "Metronome"), "Q1", "C1"],
  ["chrono", "terraforming", L("Érosion accélérée", "Fast erosion"), "E1", "C2"],
  ["chrono", "quantum", L("Paradoxe", "Paradox"), "U2", "C2"],
  ["chrono", "ballistics", L("Balle au ralenti", "Bullet time"), "L1", "C2"],
  ["chrono", "matrix", L("Vecteur temporel", "Time vector"), "X:air", "C1"],
  ["chrono", "tectonics", L("Réplique différée", "Delayed aftershock"), "K1", "C2"],
  ["chrono", "cryogenics", L("Stase", "Stasis"), "Z1", "C1"],
  ["psionics", "predation", L("Proie docile", "Docile prey"), "D2", "Y1"],
  ["psionics", "robotics", L("Contrôle à distance", "Remote control"), "B2", "Y1"],
  ["psionics", "hydraulics", L("Noyade mentale", "Mind drown"), "H1", "Y1"],
  ["psionics", "biotech", L("Spores hallucinogènes", "Hallucinogenic spores"), "T1", "Y1"],
  ["psionics", "hemotech", L("Migraine", "Migraine"), "M1", "Y1"],
  ["psionics", "ionics", L("Électrochoc", "Electroshock"), "I1", "Y1"],
  ["psionics", "nanites", L("Virus", "Virus"), "N1", "Y2"],
  ["psionics", "stealth", L("Ombre mentale", "Mind shadow"), "S2", "Y1"],
  ["psionics", "frequency", L("Ondes alpha", "Alpha waves"), "Q1", "Y1"],
  ["psionics", "terraforming", L("Mirage", "Mirage"), "E1", "Y1"],
  ["psionics", "quantum", L("Observateur", "Observer"), "U1", "Y1"],
  ["psionics", "ballistics", L("Tir de suppression", "Suppressing fire"), "L1", "Y1"],
  ["psionics", "matrix", L("Vecteur psychique", "Psychic vector"), "X:earth", "Y2"],
  ["psionics", "tectonics", L("Commotion", "Concussion"), "K1", "Y1"],
  ["psionics", "cryogenics", L("Cryostase mentale", "Mental cryostasis"), "Z2", "Y3"],
  ["predation", "robotics", L("Recyclage", "Recycling"), "B1", "D1"],
  ["predation", "hydraulics", L("Requin", "Shark"), "H2", "D2"],
  ["predation", "biotech", L("Compost", "Compost"), "T1", "D1"],
  ["predation", "hemotech", L("Vampire", "Vampire"), "M2", "D2"],
  ["predation", "ionics", L("Dynamo de chasse", "Hunting dynamo"), "I1", "D2"],
  ["predation", "nanites", L("Ferraille", "Scrap"), "N2", "D1"],
  ["predation", "stealth", L("Embuscade", "Ambush"), "S1", "D1"],
  ["predation", "frequency", L("Rythme de chasse", "Hunt rhythm"), "Q1", "D2"],
  ["predation", "terraforming", L("Territoire", "Territory"), "E1", "D2"],
  ["predation", "quantum", L("Prédiction", "Prediction"), "U2", "D1"],
  ["predation", "ballistics", L("Chasse à l'affût", "Stalk"), "L1", "D2"],
  ["predation", "matrix", L("Vecteur prédateur", "Predator vector"), "X:earth", "D1"],
  ["predation", "tectonics", L("Fosse", "Pit"), "K1", "D2"],
  ["predation", "cryogenics", L("Garde-manger", "Larder"), "Z2", "D1"],
  ["robotics", "hydraulics", L("Pompes", "Pumps"), "H1", "B2"],
  ["robotics", "biotech", L("Biomécanique", "Biomech"), "T1", "B2"],
  ["robotics", "hemotech", L("Sang synthétique", "Synthetic blood"), "M1", "B2"],
  ["robotics", "ionics", L("Batteries", "Batteries"), "I1", "B2"],
  ["robotics", "nanites", L("Auto-réparation", "Self-repair"), "N2", "B3"],
  ["robotics", "stealth", L("Leurre", "Decoy"), "S1", "B1"],
  ["robotics", "frequency", L("Synchronisation", "Sync"), "Q1", "B2"],
  ["robotics", "terraforming", L("Terraformeurs", "Terraformers"), "E2", "B3"],
  ["robotics", "quantum", L("Automate probabiliste", "Probabilistic drone"), "U2", "B1"],
  ["robotics", "ballistics", L("Tourelle de précision", "Sentry gun"), "L1", "B2"],
  ["robotics", "matrix", L("Vecteur mécanique", "Mech vector"), "X:earth", "B1"],
  ["robotics", "tectonics", L("Excavatrice", "Excavator"), "K1", "B2"],
  ["robotics", "cryogenics", L("Réfrigérateur", "Refrigerator"), "Z2", "B2"],
  ["hydraulics", "biotech", L("Irrigation", "Irrigation"), "T2", "H1"],
  ["hydraulics", "hemotech", L("Hydro-saignée", "Hydro-bleed"), "M1", "H2"],
  ["hydraulics", "ionics", L("Court-circuit", "Short circuit"), "I1", "H1"],
  ["hydraulics", "nanites", L("Bain acide", "Acid bath"), "N1", "H1"],
  ["hydraulics", "stealth", L("Brouillard", "Fog"), "S1", "H2"],
  ["hydraulics", "frequency", L("Coup de bélier", "Water hammer"), "Q1", "H2"],
  ["hydraulics", "terraforming", L("Inondation", "Flood"), "E2", "H1"],
  ["hydraulics", "quantum", L("Turbulence", "Turbulence"), "U1", "H2"],
  ["hydraulics", "ballistics", L("Canon à eau", "Water cannon"), "L1", "H1"],
  ["hydraulics", "matrix", L("Vecteur hydraulique", "Hydraulic vector"), "X:coolant", "H2"],
  ["hydraulics", "tectonics", L("Raz-de-marée", "Tsunami"), "K1", "H2"],
  ["hydraulics", "cryogenics", L("Banquise", "Ice floe"), "Z1", "H2"],
  ["biotech", "hemotech", L("Plasma sanguin", "Blood plasma"), "M1", "T1"],
  ["biotech", "ionics", L("Photosynthèse", "Photosynthesis"), "I1", "T2"],
  ["biotech", "nanites", L("Biofilm", "Biofilm"), "N1", "T1"],
  ["biotech", "stealth", L("Camouflage végétal", "Leaf camouflage"), "S1", "T1"],
  ["biotech", "frequency", L("Pollinisation", "Pollination"), "Q1", "T2"],
  ["biotech", "terraforming", L("Jardin", "Garden"), "E3", "T2"],
  ["biotech", "quantum", L("Mutation quantique", "Quantum mutation"), "U1", "T1"],
  ["biotech", "ballistics", L("Fléchettes à spores", "Spore darts"), "L1", "T1"],
  ["biotech", "matrix", L("Vecteur organique", "Organic vector"), "X:earth", "T2"],
  ["biotech", "tectonics", L("Humus", "Humus"), "K1", "T1"],
  ["biotech", "cryogenics", L("Hibernation", "Hibernation"), "Z1", "T1"],
  ["hemotech", "ionics", L("Électrolyte", "Electrolyte"), "I1", "M1"],
  ["hemotech", "nanites", L("Septicémie", "Sepsis"), "N1", "M2"],
  ["hemotech", "stealth", L("Dernier souffle", "Last breath"), "S1", "M1"],
  ["hemotech", "frequency", L("Pouls", "Heartbeat"), "Q1", "M1"],
  ["hemotech", "terraforming", L("Terre rouge", "Red earth"), "E1", "M1"],
  ["hemotech", "quantum", L("Saignée aléatoire", "Random bloodletting"), "U1", "M1"],
  ["hemotech", "ballistics", L("Balle hémorragique", "Hollow point"), "L1", "M1"],
  ["hemotech", "matrix", L("Vecteur sanguin", "Blood vector"), "X:fire", "M1"],
  ["hemotech", "tectonics", L("Écrasement", "Crush"), "K1", "M1"],
  ["hemotech", "cryogenics", L("Sang glacé", "Ice blood"), "Z1", "M2"],
  ["ionics", "nanites", L("Électrolyse", "Electrolysis"), "N2", "I1"],
  ["ionics", "stealth", L("Brouillage", "Jamming"), "S1", "I1"],
  ["ionics", "frequency", L("Résonance électrique", "Electric resonance"), "Q1", "I1"],
  ["ionics", "terraforming", L("Paratonnerre", "Lightning rod"), "E4", "I1"],
  ["ionics", "quantum", L("Spin", "Spin"), "U1", "I1"],
  ["ionics", "ballistics", L("Railgun", "Railgun"), "L1", "I2"],
  ["ionics", "matrix", L("Vecteur ionique", "Ion vector"), "X:air", "I1"],
  ["ionics", "tectonics", L("Piézoélectrique", "Piezoelectric"), "K1", "I1"],
  ["ionics", "cryogenics", L("Supraconducteur", "Superconductor"), "Z1", "I2"],
  ["nanites", "stealth", L("Nuage de nanites", "Nanite cloud"), "S1", "N1"],
  ["nanites", "frequency", L("Déchiquetage résonant", "Resonant shredding"), "Q1", "N1"],
  ["nanites", "terraforming", L("Nanoforge", "Nanoforge"), "E1", "N2"],
  ["nanites", "quantum", L("Nanites intriquées", "Entangled nanites"), "U2", "N1"],
  ["nanites", "ballistics", L("Munitions corrosives", "Corrosive rounds"), "L1", "N1"],
  ["nanites", "matrix", L("Vecteur nanométrique", "Nano vector"), "X:earth", "N2"],
  ["nanites", "tectonics", L("Érosion", "Erosion"), "K1", "N1"],
  ["nanites", "cryogenics", L("Fragilisation", "Embrittlement"), "Z1", "N1"],
  ["stealth", "frequency", L("Silence", "Silence"), "Q1", "S1"],
  ["stealth", "terraforming", L("Terrier", "Burrow"), "E1", "S1"],
  ["stealth", "quantum", L("Indétermination", "Indeterminacy"), "U1", "S1"],
  ["stealth", "ballistics", L("Nid de tireur", "Sniper's nest"), "L1", "S1"],
  ["stealth", "matrix", L("Vecteur fantôme", "Ghost vector"), "X:air", "S2"],
  ["stealth", "tectonics", L("Embuscade souterraine", "Underground ambush"), "K1", "S1"],
  ["stealth", "cryogenics", L("Brume glacée", "Ice mist"), "Z1", "S2"],
  ["frequency", "terraforming", L("Pulsar", "Pulsar"), "E1", "Q1"],
  ["frequency", "quantum", L("Onde de probabilité", "Probability wave"), "U1", "Q1"],
  ["frequency", "ballistics", L("Cadence de tir", "Rate of fire"), "L2", "Q1"],
  ["frequency", "matrix", L("Vecteur harmonique", "Harmonic vector"), "X:coolant", "Q2"],
  ["frequency", "tectonics", L("Onde sismique", "Seismic wave"), "K1", "Q1"],
  ["frequency", "cryogenics", L("Vibration cryogénique", "Cryo vibration"), "Z2", "Q1"],
  ["terraforming", "quantum", L("Terrain quantique", "Quantum terrain"), "U1", "E1"],
  ["terraforming", "ballistics", L("Mines à distance", "Remote mines"), "L1", "E1"],
  ["terraforming", "matrix", L("Vecteur tellurique", "Telluric vector"), "X:earth", "E2"],
  ["terraforming", "tectonics", L("Tectonique des plaques", "Plate tectonics"), "K1", "E2"],
  ["terraforming", "cryogenics", L("Permafrost", "Permafrost"), "Z1", "E1"],
  ["quantum", "ballistics", L("Balle quantique", "Quantum bullet"), "L1", "U2"],
  ["quantum", "matrix", L("Vecteur superposé", "Superposed vector"), "X:coolant", "U1"],
  ["quantum", "tectonics", L("Fluctuation", "Fluctuation"), "K1", "U1"],
  ["quantum", "cryogenics", L("Zéro absolu quantique", "Quantum zero"), "Z1", "U2"],
  ["ballistics", "matrix", L("Vecteur balistique", "Ballistic vector"), "X:air", "L2"],
  ["ballistics", "tectonics", L("Artillerie", "Artillery"), "K1", "L1"],
  ["ballistics", "cryogenics", L("Balle de glace", "Ice bullet"), "Z1", "L1"],
  ["matrix", "tectonics", L("Vecteur sismique", "Seismic vector"), "K1", "X:earth"],
  ["matrix", "cryogenics", L("Vecteur cryogénique", "Cryo vector"), "Z2", "X:coolant"],
  ["tectonics", "cryogenics", L("Glacier", "Glacier"), "Z1", "K1"],
]

function clause(on: Aspect, code: string, owner: Aspect): SynClause {
  const [k, v] = code.split(":")
  const d = k === "X" ? undefined : ACTS[k]
  if (k === "X") {
    if (owner !== "matrix" || !v || !VECTOR_NAME[v]) throw new Error(`bad vector ${code}`)
    return { on, act: "vector", n: 1, cap: SYN_TRIGGER[on].cap ?? SYN_CAP, vector: v, targeted: false }
  }
  if (!d || d.lineage !== owner) throw new Error(`bad synergy action ${code} for ${owner}`)
  const n = d.n ? Math.ceil(d.n * SYN_TRIGGER[on].mult) : 1
  return { on, act: d.act, n, cap: Math.min(d.cap ?? SYN_CAP, SYN_TRIGGER[on].cap ?? SYN_CAP), targeted: !!d.targeted }
}

export const SYNERGIES: Synergy[] = ROWS.map(([a, b, name, x, y]) => ({ id: `${a}+${b}`, a, b, name, clauses: [clause(a, x, b), clause(b, y, a)] }))

const BY_PAIR = new Map(SYNERGIES.flatMap((s) => [[`${s.a}+${s.b}`, s], [`${s.b}+${s.a}`, s]] as [string, Synergy][]))
const CODE_OF = new Map(Object.entries(ACTS).map(([k, d]) => [d.act, k]))

export function synergyOf(a: Aspect, b: Aspect): Synergy | undefined {
  return BY_PAIR.get(`${a}+${b}`)
}

export function pairSynergies(aspects: readonly string[]): Synergy[] {
  const out: Synergy[] = []
  for (let i = 0; i < aspects.length; i++)
    for (let j = i + 1; j < aspects.length; j++) {
      const s = synergyOf(aspects[i] as Aspect, aspects[j] as Aspect)
      if (s) out.push(s)
    }
  return out
}

export function clauseText(cl: SynClause, lang: Lang): string {
  const tr = SYN_TRIGGER[cl.on]
  const t = tr.unit ? L("cet ennemi", "that enemy") : L("l'ennemi le plus proche de toi", "the enemy nearest to you")
  const body = cl.act === "vector" ? L(`tu gagnes le vecteur ${VECTOR_NAME[cl.vector!].fr}`, `gain the ${VECTOR_NAME[cl.vector!].en} vector`) : ACTS[CODE_OF.get(cl.act)!].text(t, cl.n)
  const cap = cl.cap === 1 ? L(" (1 fois par tour)", " (once per turn)") : L(` (${cl.cap} fois par tour)`, ` (${cl.cap} times per turn)`)
  return `${tr[lang]}${lang === "fr" ? " :" : ":"} ${body[lang]}${cap[lang]}.`
}

export function synergyText(s: Synergy, name: (a: Aspect) => string, lang: Lang): string {
  const head = lang === "fr" ? `Synergie ${name(s.a)} + ${name(s.b)} — ${s.name.fr}` : `Synergy ${name(s.a)} + ${name(s.b)} — ${s.name.en}`
  return `${head}\n${clauseText(s.clauses[0], lang)}\n${clauseText(s.clauses[1], lang)}`
}
