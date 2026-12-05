import type { Rng } from "../engine/rng"
import type { Card, Loc, Relic, RelicEffect, Trigger } from "../game/types"
import { ASPECT_GEN } from "./lexicon"

const L = (fr: string, en: string): Loc => ({ fr, en })

const EFFECT_NOUNS: Record<string, Loc[]> = {
  block: [L("Écaille", "Scale"), L("Carapace", "Carapace"), L("Bouclier", "Shield"), L("Égide", "Aegis")],
  draw: [L("Grimoire", "Grimoire"), L("Parchemin", "Scroll"), L("Marque-page", "Bookmark")],
  energy: [L("Pile", "Cell"), L("Dynamo", "Dynamo"), L("Étincelle", "Spark")],
  dmgAdjacent: [L("Lame tournoyante", "Whirling Blade"), L("Collier d'épines", "Thorn Collar")],
  dmgRandom: [L("Fléchette", "Dart"), L("Dague", "Dagger"), L("Aiguille", "Needle")],
  burnRandom: [L("Torche", "Torch"), L("Lanterne", "Lantern"), L("Mèche", "Wick")],
  burnAll: [L("Encensoir", "Censer"), L("Brasero", "Brazier")],
  fractureRandom: [L("Ciseau", "Chisel"), L("Fêlure", "Crack")],
  fractureAll: [L("Marteau", "Hammer"), L("Sablier brisé", "Broken Hourglass")],
  heal: [L("Calice", "Chalice"), L("Baume", "Balm"), L("Bandage", "Bandage")],
  thorns: [L("Ronce", "Bramble"), L("Épine", "Thorn"), L("Hérisson", "Urchin")],
  feast: [L("Mâchoire", "Jaw"), L("Croc", "Fang")],
  empower: [L("Gantelet", "Gauntlet"), L("Poing", "Fist"), L("Pierre à aiguiser", "Whetstone")],
  storeEnergy: [L("Ampoule", "Phial"), L("Batterie", "Battery")],
  moves: [L("Botte", "Boot"), L("Sandale", "Sandal"), L("Plume", "Feather")],
  nextDraw: [L("Signet", "Signet"), L("Sablier", "Hourglass")],
  gold: [L("Bourse", "Purse"), L("Pièce", "Coin"), L("Balance", "Scales")],
  summonAuto: [L("Rouage", "Cog"), L("Boulon", "Bolt"), L("Plan d'atelier", "Blueprint")],
  afflict: [L("Aiguillon", "Goad"), L("Croc", "Barb")],
}

const STAT_NOUNS: Record<string, Loc[]> = {
  maxEnergy: [L("Réacteur", "Reactor"), L("Étoile captive", "Captive Star")],
  handSize: [L("Gant à six doigts", "Six-Fingered Glove"), L("Main de trop", "Extra Hand")],
  freeMoves: [L("Ailes", "Wings"), L("Bottes", "Boots")],
  hasteMoves: [L("Éperons", "Spurs"), L("Sablier pressé", "Hasty hourglass")],
  attackBonus: [L("Pierre à aiguiser", "Whetstone"), L("Lame", "Blade")],
  blockBonus: [L("Plastron", "Breastplate"), L("Rempart", "Bulwark")],
  goldBonus: [L("Bourse", "Purse"), L("Coffret", "Coffer")],
  burnBonus: [L("Soufflet", "Bellows"), L("Silex", "Flint")],
  startBlock: [L("Cuirasse", "Cuirass"), L("Carapace", "Carapace")],
  backstabBonus: [L("Stylet", "Stiletto"), L("Couteau", "Knife")],
  doorChoices: [L("Troisième battant", "Third leaf"), L("Clé des seuils", "Threshold key")],
  lootBonus: [L("Besace", "Satchel"), L("Sac de pillard", "Looter's bag")],
  healBonus: [L("Baume", "Balm"), L("Herbier", "Herbarium")],
}

const TRIGGER_GEN: Partial<Record<Trigger, Loc[]>> = {
  combatStart: [L("de l'Aube", "of Dawn"), L("du Premier Sang", "of First Blood")],
  turnStart: [L("du Réveil", "of Waking"), L("du Matin", "of Morning")],
  turnEnd: [L("du Crépuscule", "of Dusk"), L("du Soir", "of Evening")],
  kill: [L("du Charognard", "of the Scavenger"), L("des Morts", "of the Dead")],
  damaged: [L("de la Rancune", "of Spite"), L("des Cicatrices", "of Scars")],
  move: [L("du Voyageur", "of the Wanderer"), L("des Chemins", "of Paths")],
  push: [L("du Choc", "of Impact"), L("du Rempart", "of the Rampart")],
  bump: [L("des Collisions", "of Collisions")],
  cardsPlayed: [L("du Rythme", "of Rhythm"), L("de la Cadence", "of Cadence")],
  reshuffle: [L("du Recommencement", "of Renewal")],
  exhaust: [L("des Cendres froides", "of Cold Ashes")],
  zeroCost: [L("de la Gratuité", "of Free Things")],
  healed: [L("de la Convalescence", "of Recovery")],
  consumable: [L("de l'Alchimiste", "of the Alchemist")],
  stunned: [L("du Vertige", "of Vertigo")],
  burnTick: [L("du Bûcher", "of the Stake")],
  crystalBreak: [L("des Éclats", "of Shards")],
  terrainMade: [L("du Géomètre", "of the Surveyor")],
  voidFall: [L("de la Chute", "of the Fall")],
  displaced: [L("de l'Élan", "of Momentum")],
  reaction: [L("de l'Alchimie", "of Alchemy")],
  illusion: [L("des Mirages", "of Mirages")],
  summoned: [L("de l'Atelier", "of the Workshop")],
  contagion: [L("de la Contagion", "of Contagion")],
  disintegrate: [L("de la Poussière", "of Dust")],
  riftUsed: [L("des Passages", "of Passages")],
  pulse: [L("du Pulsar", "of the Pulsar"), L("du Battement", "of the Beat")],
  ghostPlayed: [L("des Spectres", "of Specters")],
  charmed: [L("des Marionnettes", "of Puppets")],
}

const PASSIVE_GEN: Loc[] = [L("des Anciens", "of the Ancients"), L("du Vagabond", "of the Vagabond"), L("de l'Oubli", "of Oblivion")]

function effectNouns(e: RelicEffect): Loc[] {
  if (e.k === "stat") return STAT_NOUNS[e.stat] ?? [L("Talisman", "Talisman"), L("Amulette", "Amulet")]
  return EFFECT_NOUNS[e.k] ?? [L("Talisman", "Talisman"), L("Fétiche", "Fetish")]
}

export function relicName(rng: Rng, r: Pick<Relic, "trigger" | "effect" | "aspect">): Loc {
  const noun = rng.pick(effectNouns(r.effect))
  let gen: Loc
  if (r.trigger === "aspectPlayed" && r.aspect) gen = rng.pick(ASPECT_GEN[r.aspect])
  else if (r.trigger === "passive") gen = r.aspect ? rng.pick(ASPECT_GEN[r.aspect]) : rng.pick(PASSIVE_GEN)
  else gen = rng.pick(TRIGGER_GEN[r.trigger as Trigger] ?? PASSIVE_GEN)
  return { fr: `${noun.fr} ${gen.fr}`, en: `${noun.en} ${gen.en}` }
}

const CONS_NAMES: { test: (c: Pick<Card, "effects" | "target">) => boolean; names: Loc[] }[] = [
  { test: (c) => c.effects.some((e) => e.k === "heal"), names: [L("Élixir de soin", "Healing Elixir"), L("Baume de chair", "Flesh Balm"), L("Sève rouge", "Red Sap")] },
  { test: (c) => c.effects.some((e) => e.k === "energy"), names: [L("Fiole d'éclair", "Lightning Phial"), L("Café d'étoile", "Star Coffee"), L("Noyau de pile", "Battery Core")] },
  { test: (c) => c.effects.some((e) => e.k === "block"), names: [L("Onguent de pierre", "Stoneskin Salve"), L("Écaille à avaler", "Swallowed Scale")] },
  { test: (c) => c.effects.some((e) => e.k === "burn"), names: [L("Bombe incendiaire", "Firebomb"), L("Huile de feu", "Fire Oil")] },
  { test: (c) => c.effects.some((e) => e.k === "dmg"), names: [L("Dague de lancer", "Throwing Dagger"), L("Fléchette venimeuse", "Venom Dart"), L("Javelot", "Javelin")] },
  { test: (c) => c.target.kind === "blink", names: [L("Poudre de phase", "Phase Powder"), L("Clé d'Ailleurs", "Elsewhere Key")] },
  { test: (c) => c.effects.some((e) => e.k === "draw"), names: [L("Encens de clarté", "Clarity Incense"), L("Thé amer", "Bitter Tea")] },
  { test: (c) => c.effects.some((e) => e.k === "stun"), names: [L("Poudre aveuglante", "Blinding Powder"), L("Fiole de vertige", "Vertigo Phial")] },
  { test: (c) => c.effects.some((e) => e.k === "push"), names: [L("Grenade sismique", "Quake Grenade"), L("Cloche de choc", "Shock Bell")] },
]

export function consumableName(rng: Rng, card: Pick<Card, "effects" | "target">): Loc {
  const hit = CONS_NAMES.find((n) => n.test(card))
  return rng.pick(hit ? hit.names : [L("Fiole trouble", "Murky Phial")])
}
