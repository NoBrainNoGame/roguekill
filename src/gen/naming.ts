import type { Rng } from "../engine/rng"
import type { Card, Loc, Passive, PassiveEffect, Trigger } from "../game/types"
import { ASPECT_GEN } from "./lexicon"

const L = (fr: string, en: string): Loc => ({ fr, en })

const EFFECT_NOUNS: Record<string, Loc[]> = {
  block: [L("Déflecteur", "Deflector"), L("Bouclier ionique", "Ion Shield"), L("Plaque ablative", "Ablative Plate"), L("Égide orbitale", "Orbital Aegis")],
  draw: [L("Puce tactique", "Tactical Chip"), L("Holo-tablette", "Holo-Slate"), L("Codex de bord", "Ship Codex")],
  energy: [L("Cellule à fusion", "Fusion Cell"), L("Condensateur", "Capacitor"), L("Bobine ionique", "Ion Coil")],
  dmgAdjacent: [L("Lame à plasma", "Plasma Blade"), L("Collier de choc", "Shock Collar")],
  dmgRandom: [L("Tourelle auto", "Auto-Turret"), L("Drone de tir", "Gun Drone"), L("Projecteur de flèches", "Flechette Pod")],
  burnRandom: [L("Lance-flammes", "Flamer"), L("Chalumeau à plasma", "Plasma Torch"), L("Allumeur", "Igniter")],
  burnAll: [L("Bombe solaire", "Solar Bomb"), L("Réacteur à fuite", "Leaking Reactor")],
  fractureRandom: [L("Foreuse", "Drill"), L("Perce-blindage", "Armor Piercer")],
  fractureAll: [L("Bélier de brèche", "Breaching Ram"), L("Onde de choc", "Shockwave Emitter")],
  heal: [L("Médikit", "Medkit"), L("Gel de nanites", "Nanite Gel"), L("Injecteur", "Injector")],
  thorns: [L("Défense rapprochée", "Point Defense"), L("Drone de riposte", "Counter Drone"), L("Grille électrifiée", "Shock Grid")],
  absorb: [L("Mâchoire xéno", "Xeno Jaw"), L("Croc de ruche", "Hive Fang")],
  empower: [L("Gantelet assisté", "Power Gauntlet"), L("Servo-poing", "Servo Fist"), L("Module de visée", "Targeting Module")],
  storeEnergy: [L("Batterie de secours", "Backup Battery"), L("Accumulateur", "Accumulator")],
  moves: [L("Botte à réaction", "Jet Boot"), L("Propulseur dorsal", "Jump Pack"), L("Stabilisateur", "Stabilizer")],
  nextDraw: [L("Balise de données", "Data Beacon"), L("Chrono-noyau", "Chrono-Core")],
  gold: [L("Puce de crédits", "Credit Chip"), L("Jeton de prime", "Bounty Token"), L("Coffre de solde", "Pay Strongbox")],
  afflict: [L("Aiguillon toxique", "Toxin Stinger"), L("Injecteur viral", "Viral Injector")],
}

const STAT_NOUNS: Record<string, Loc[]> = {
  maxEnergy: [L("Réacteur à fusion", "Fusion Reactor"), L("Étoile captive", "Captive Star")],
  handSize: [L("Bras cybernétique", "Cyber Arm"), L("Interface neurale", "Neural Link")],
  freeMoves: [L("Ailerons", "Fins"), L("Bottes magnétiques", "Mag Boots")],
  hasteMoves: [L("Postcombustion", "Afterburner"), L("Surcadenceur", "Overclocker")],
  attackBonus: [L("Canon rayé", "Rifled Barrel"), L("Lentille de visée", "Scope Lens")],
  blockBonus: [L("Blindage", "Armor Plating"), L("Rempart de coque", "Hull Bulwark")],
  goldBonus: [L("Contrat de mercenaire", "Merc Contract"), L("Coffre de solde", "Pay Strongbox")],
  burnBonus: [L("Injecteur de plasma", "Plasma Injector"), L("Brûleur", "Burner")],
  startBlock: [L("Exosquelette", "Exoskeleton"), L("Champ de force", "Force Field")],
  backstabBonus: [L("Couteau vibrant", "Vibro-Knife"), L("Lame furtive", "Stealth Blade")],
  doorChoices: [L("Scanner de secteur", "Sector Scanner"), L("Carte stellaire", "Star Chart")],
  lootBonus: [L("Rayon tracteur", "Tractor Beam"), L("Soute de pillard", "Looter's Hold")],
  healBonus: [L("Baie médicale", "Med Bay"), L("Culture de nanites", "Nanite Culture")],
}

const TRIGGER_GEN: Partial<Record<Trigger, Loc[]>> = {
  combatStart: [L("du Premier Assaut", "of First Strike"), L("de l'Alerte rouge", "of Red Alert")],
  turnStart: [L("de l'Allumage", "of Ignition"), L("du Réveil cryo", "of Cryo-Wake")],
  turnEnd: [L("du Dernier Quart", "of the Last Watch"), L("du Repli", "of Fallback")],
  kill: [L("de l'Éradicateur", "of the Eradicator"), L("des Exterminateurs", "of the Exterminators")],
  damaged: [L("des Représailles", "of Reprisal"), L("des Coques brisées", "of Broken Hulls")],
  move: [L("de l'Éclaireur", "of the Scout"), L("des Orbites", "of Orbits")],
  push: [L("de l'Impact", "of Impact"), L("de l'Abordage", "of Boarding")],
  bump: [L("des Collisions", "of Collisions")],
  cardsPlayed: [L("de la Salve", "of the Salvo"), L("du Tir nourri", "of Sustained Fire")],
  reshuffle: [L("du Rechargement", "of Reloading")],
  exhaust: [L("des Douilles", "of Spent Casings")],
  zeroCost: [L("du Surplus militaire", "of Army Surplus")],
  healed: [L("de l'Infirmerie", "of the Sickbay")],
  consumable: [L("du Quartier-maître", "of the Quartermaster")],
  stunned: [L("de l'Onde IEM", "of the EMP")],
  burnTick: [L("de la Supernova", "of the Supernova")],
  crystalBreak: [L("des Éclats", "of Shards")],
  terrainMade: [L("du Terraformeur", "of the Terraformer")],
  voidFall: [L("de l'Horizon", "of the Event Horizon")],
  displaced: [L("de l'Inertie", "of Inertia")],
  reaction: [L("de la Fusion", "of Fusion")],
  illusion: [L("des Hologrammes", "of Holograms")],
  summoned: [L("de la Baie de drones", "of the Drone Bay")],
  contagion: [L("de la Peste xéno", "of the Xeno Plague")],
  disintegrate: [L("du Désintégrateur", "of the Disintegrator")],
  riftUsed: [L("des Portails", "of Portals")],
  pulse: [L("du Pulsar", "of the Pulsar"), L("du Sonar", "of Sonar")],
  temporalPlayed: [L("des Signaux fantômes", "of Ghost Signals")],
  hijacked: [L("du Piratage", "of Hacking")],
}

const PASSIVE_GEN: Loc[] = [L("de la Flotte", "of the Fleet"), L("du Vétéran", "of the Veteran"), L("de la Dernière Guerre", "of the Last War")]

function effectNouns(e: PassiveEffect): Loc[] {
  if (e.k === "stat") return STAT_NOUNS[e.stat] ?? [L("Insigne", "Insignia"), L("Plaque d'identité", "Dog Tag")]
  return EFFECT_NOUNS[e.k] ?? [L("Module", "Module"), L("Prototype", "Prototype")]
}

export function passiveName(rng: Rng, r: Pick<Passive, "trigger" | "effect" | "aspect">): Loc {
  const noun = rng.pick(effectNouns(r.effect))
  let gen: Loc
  if (r.trigger === "aspectPlayed" && r.aspect) gen = rng.pick(ASPECT_GEN[r.aspect])
  else if (r.trigger === "always") gen = r.aspect ? rng.pick(ASPECT_GEN[r.aspect]) : rng.pick(PASSIVE_GEN)
  else gen = rng.pick(TRIGGER_GEN[r.trigger as Trigger] ?? PASSIVE_GEN)
  return { fr: `${noun.fr} ${gen.fr}`, en: `${noun.en} ${gen.en}` }
}

const CONS_NAMES: { test: (c: Pick<Card, "effects" | "target">) => boolean; names: Loc[] }[] = [
  { test: (c) => c.effects.some((e) => e.k === "heal"), names: [L("Stimulant médical", "Med Stim"), L("Gel de nanites", "Nanite Gel"), L("Patch régénérant", "Regen Patch")] },
  { test: (c) => c.effects.some((e) => e.k === "energy"), names: [L("Cellule de rechange", "Spare Cell"), L("Booster de fusion", "Fusion Booster"), L("Noyau de plasma", "Plasma Core")] },
  { test: (c) => c.effects.some((e) => e.k === "block"), names: [L("Générateur de bouclier", "Shield Generator"), L("Mousse blindante", "Armor Foam")] },
  { test: (c) => c.effects.some((e) => e.k === "burn"), names: [L("Grenade à plasma", "Plasma Grenade"), L("Charge thermique", "Thermal Charge")] },
  { test: (c) => c.effects.some((e) => e.k === "dmg"), names: [L("Missile portatif", "Shoulder Missile"), L("Mine de proximité", "Proximity Mine"), L("Obus perforant", "AP Shell")] },
  { test: (c) => c.target.kind === "blink", names: [L("Balise de phase", "Phase Beacon"), L("Téléporteur jetable", "Disposable Teleporter")] },
  { test: (c) => c.effects.some((e) => e.k === "draw"), names: [L("Scan tactique", "Tactical Scan"), L("Neuro-dopant", "Neuro Stim")] },
  { test: (c) => c.effects.some((e) => e.k === "stun"), names: [L("Charge IEM", "EMP Charge"), L("Grenade flash", "Flashbang")] },
  { test: (c) => c.effects.some((e) => e.k === "push"), names: [L("Grenade à gravité", "Gravity Grenade"), L("Charge de choc", "Concussion Charge")] },
]

export function consumableName(rng: Rng, card: Pick<Card, "effects" | "target">): Loc {
  const hit = CONS_NAMES.find((n) => n.test(card))
  return rng.pick(hit ? hit.names : [L("Capsule inconnue", "Unknown Capsule")])
}
