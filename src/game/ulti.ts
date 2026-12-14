import type { Aspect, Effect, Loc, Targeting, Trigger } from "./types"

export type UltiCounter = Trigger | "epicenter" | "terrainKinds" | "charge" | "measure" | "longshot" | "convergence" | "freeze"

export interface UltiDef {
  name: Loc
  goal: number
  counter: UltiCounter
  need: Loc
  target: Targeting
  effects: Effect[]
  fx: Loc
}

export const ULTI_COST = 3

const L = (fr: string, en: string): Loc => ({ fr, en })
const SELF: Targeting = { kind: "self" }
const U = (a: Aspect, n: number): Effect => ({ k: "ulti", a, n })

export const ULTI: Record<Aspect, UltiDef> = {
  gravitics: {
    name: L("Singularité", "Singularity"),
    goal: 10,
    counter: "displaced",
    need: L("Déplace des ennemis de force {g} fois", "Forcibly move enemies {g} times"),
    target: SELF,
    effects: [{ k: "siphon", n: 3 }, U("gravitics", 20)],
    fx: L("Puis {n} dégâts à chaque ennemi au contact", "Then {n} damage to every adjacent enemy"),
  },
  plasma: {
    name: L("Nova solaire", "Solar nova"),
    goal: 8,
    counter: "burnTick",
    need: L("Fais brûler des ennemis {g} fois", "Make enemies burn {g} times"),
    target: SELF,
    effects: [U("plasma", 20)],
    fx: L("{n} dégâts et Brûlure 6 à tous les ennemis", "{n} damage and Burn 6 to every enemy"),
  },
  refraction: {
    name: L("Prisme total", "Total prism"),
    goal: 4,
    counter: "crystalBreak",
    need: L("Brise {g} Cristaux", "Shatter {g} Crystals"),
    target: SELF,
    effects: [U("refraction", 20), { k: "block", n: 20 }],
    fx: L("Un Cristal pousse autour de chaque ennemi puis tout explose ({n} par éclat)", "A Crystal grows by every enemy, then they all burst ({n} per shard)"),
  },
  fission: {
    name: L("Réaction en chaîne", "Chain reaction"),
    goal: 3,
    counter: "disintegrate",
    need: L("Désintègre {g} ennemis", "Disintegrate {g} enemies"),
    target: SELF,
    effects: [{ k: "irradiate", n: 5 }, U("fission", 4)],
    fx: L("Chaque ennemi subit {n} × sa Fracture", "Every enemy takes {n} × its Fracture"),
  },
  chrono: {
    name: L("Arrêt du temps", "Time stop"),
    goal: 5,
    counter: "temporalPlayed",
    need: L("Joue {g} cartes Temporelles", "Play {g} Temporal cards"),
    target: SELF,
    effects: [U("chrono", 1), { k: "draw", n: 3 }, { k: "energy", n: 3 }],
    fx: L("Étourdit tous les ennemis", "Stun every enemy"),
  },
  psionics: {
    name: L("Domination", "Domination"),
    goal: 4,
    counter: "stunned",
    need: L("Étourdis {g} fois un ennemi", "Stun an enemy {g} times"),
    target: SELF,
    effects: [U("psionics", 3)],
    fx: L("Piratage {n} sur tous les ennemis (même les boss)", "Hijack {n} on every enemy (even bosses)"),
  },
  predation: {
    name: L("Curée", "Feeding frenzy"),
    goal: 5,
    counter: "kill",
    need: L("Détruis {g} ennemis", "Destroy {g} enemies"),
    target: SELF,
    effects: [U("predation", 20)],
    fx: L("Exécute chaque ennemi à {n} PV ou moins, inflige {n} aux autres", "Execute every enemy at {n} HP or less, deal {n} to the others"),
  },
  robotics: {
    name: L("Protocole essaim", "Swarm protocol"),
    goal: 3,
    counter: "summoned",
    need: L("Invoque {g} automates", "Summon {g} automatons"),
    target: SELF,
    effects: [U("robotics", 3), { k: "repair", n: 20 }],
    fx: L("Complète ta troupe jusqu'à 2 automates (tourelles), puis ils agissent {n} fois de suite", "Tops your squad up to 2 automatons (turrets), then they act {n} times in a row"),
  },
  hydraulics: {
    name: L("Raz-de-marée", "Tidal wave"),
    goal: 5,
    counter: "bump",
    need: L("Provoque {g} collisions", "Cause {g} collisions"),
    target: SELF,
    effects: [U("hydraulics", 20)],
    fx: L("{n} dégâts à tous les ennemis, puis les repousse de 3 (collisions)", "{n} damage to every enemy, then pushes them 3 away (collisions)"),
  },
  biotech: {
    name: L("Floraison", "Bloom"),
    goal: 5,
    counter: "healed",
    need: L("Sois soigné {g} fois", "Get healed {g} times"),
    target: SELF,
    effects: [U("biotech", 20), { k: "heal", n: 10 }],
    fx: L("Une spore éclot sous chaque ennemi : {n} dégâts", "A spore hatches under every enemy: {n} damage"),
  },
  hemotech: {
    name: L("Hémorragie", "Hemorrhage"),
    goal: 6,
    counter: "damaged",
    need: L("Sois touché {g} fois", "Get hit {g} times"),
    target: SELF,
    effects: [{ k: "selfdmg", n: 8 }, U("hemotech", 20)],
    fx: L("{n} dégâts et Saignement 6 à tous les ennemis", "{n} damage and Bleed 6 to every enemy"),
  },
  ionics: {
    name: L("Tempête ionique", "Ion storm"),
    goal: 10,
    counter: "charge",
    need: L("Gagne {g} Charges", "Gain {g} Charges"),
    target: SELF,
    effects: [U("ionics", 20)],
    fx: L("{n} dégâts +2 par Charge à tous les ennemis (tu gardes tes Charges)", "{n} damage +2 per Charge to every enemy (you keep your Charges)"),
  },
  nanites: {
    name: L("Gelée grise", "Grey goo"),
    goal: 7,
    counter: "aspectPlayed",
    need: L("Joue {g} cartes Nanites", "Play {g} Nanites cards"),
    target: SELF,
    effects: [U("nanites", 20)],
    fx: L("Corrosion 5 puis {n} dégâts à tous les ennemis", "Corrode 5 then {n} damage to every enemy"),
  },
  stealth: {
    name: L("Assassinat", "Assassination"),
    goal: 7,
    counter: "aspectPlayed",
    need: L("Joue {g} cartes Furtivité", "Play {g} Stealth cards"),
    target: { kind: "ranged", range: 6, needsEnemy: true },
    effects: [{ k: "cloak", n: 2 }, { k: "dmg", n: 20, hits: 2 }],
    fx: L("", ""),
  },
  frequency: {
    name: L("Larsen", "Feedback"),
    goal: 4,
    counter: "pulse",
    need: L("Déclenche {g} Timeouts", "Trigger {g} Timeouts"),
    target: SELF,
    effects: [U("frequency", 2), { k: "energy", n: 2 }],
    fx: L("{n} ondes : chacune inflige 10 dégâts à tous les ennemis et déclenche un Timeout", "{n} waves: each deals 10 damage to every enemy and triggers a Timeout"),
  },
  terraforming: {
    name: L("Cataclysme planétaire", "Planetary cataclysm"),
    goal: 5,
    counter: "terrainKinds",
    need: L("Pose {g} terrains différents", "Place {g} different terrains"),
    target: SELF,
    effects: [U("terraforming", 20)],
    fx: L("Chaque terrain au contact d'un ennemi explose : {n} aux ennemis autour", "Every terrain touching an enemy explodes: {n} to the enemies around it"),
  },
  quantum: {
    name: L("Effondrement", "Collapse"),
    goal: 5,
    counter: "measure",
    need: L("Fais {g} mesures quantiques", "Make {g} quantum measurements"),
    target: SELF,
    effects: [U("quantum", 20)],
    fx: L("Une mesure par ennemi : Haut {n} × 2 dégâts, Bas {n}", "One measurement per enemy: Up {n} × 2 damage, Down {n}"),
  },
  ballistics: {
    name: L("Barrage orbital", "Orbital barrage"),
    goal: 5,
    counter: "longshot",
    need: L("Touche {g} fois un ennemi à plus de 3 cases", "Hit an enemy beyond 3 cells {g} times"),
    target: SELF,
    effects: [U("ballistics", 20)],
    fx: L("{n} dégâts +2 par case de distance à tous les ennemis", "{n} damage +2 per cell of distance to every enemy"),
  },
  matrix: {
    name: L("Singularité vectorielle", "Vector singularity"),
    goal: 2,
    counter: "convergence",
    need: L("Déclenche {g} Convergences", "Trigger {g} Convergences"),
    target: SELF,
    effects: [U("matrix", 20)],
    fx: L("Tous les vecteurs à la fois : {n} dégâts, Brûlure 3, Givre 2 et repousse de 1 tous les ennemis", "Every vector at once: {n} damage, Burn 3, Frost 2 and push every enemy 1"),
  },
  tectonics: {
    name: L("Faille continentale", "Continental rift"),
    goal: 5,
    counter: "epicenter",
    need: L("Déclenche ton Épicentre {g} fois", "Trigger your Epicenter {g} times"),
    target: { kind: "cell", range: 4, radius: 2 },
    effects: [{ k: "dmg", n: 20 }],
    fx: L("", ""),
  },
  cryogenics: {
    name: L("Ère glaciaire", "Ice age"),
    goal: 4,
    counter: "freeze",
    need: L("Gèle {g} ennemis", "Freeze {g} enemies"),
    target: SELF,
    effects: [U("cryogenics", 20)],
    fx: L("Gèle tous les ennemis puis {n} dégâts à chacun", "Freeze every enemy, then {n} damage to each"),
  },
}
