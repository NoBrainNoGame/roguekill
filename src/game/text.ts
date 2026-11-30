import { ASPECT_LABEL } from "../gen/lexicon"
import { tagLabel } from "./tags"
import { autoName, autoStat } from "./automata"
import type { Mods } from "./mods"
import type { Behavior, Card, Effect, Intent, Lang, Loc, Mutation, Relic, StatKey, StatMod, Targeting, Terrain, Trait } from "./types"

type Dict = Record<string, Loc>
const L = (fr: string, en: string): Loc => ({ fr, en })
const fill = (s: string, p: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(p[k] ?? ""))
export const tr = (l: Loc, lang: Lang, p: Record<string, string | number> = {}) => fill(l[lang], p)

const TARGET: Dict = {
  self: L("Soi", "Self"),
  adjacent: L("Adjacent", "Adjacent"),
  line: L("Ligne {r}", "Line {r}"),
  ranged: L("Portée {r}", "Range {r}"),
  arc: L("Arc", "Arc"),
  beam: L("Rayon {r}", "Beam {r}"),
  nova: L("Nova", "Nova"),
  cell: L("Zone {r}", "Area {r}"),
  cellr: L("Zone {r} r1", "Area {r} r1"),
  blink: L("Saut {r}", "Blink {r}"),
  dash: L("Charge {r}", "Charge {r}"),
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
  crystalArc: L("Crée des Cristaux sur les 3 cases devant toi", "Create Crystals on the 3 cells in front of you"),
  crystalNova: L("Crée des Cristaux sur toutes les cases libres autour de toi", "Create Crystals on every free cell around you"),
  shatter: L("Brise tous les Cristaux, éclats +{n}", "Shatter every Crystal, shards +{n}"),
  voidify: L("Crée un Gouffre", "Create a Chasm"),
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
  exhaust: L("Épuisable", "Exhaust"),
}

export function effectText(e: Effect, lang: Lang, mods?: Mods): string {
  switch (e.k) {
    case "dmg": {
      const n = e.n + (mods?.attackBonus ?? 0)
      return e.hits ? tr(FX.dmghits, lang, { n, h: e.hits }) : tr(FX.dmg, lang, { n })
    }
    case "block":
      return tr(FX.block, lang, { n: e.n + (mods?.blockBonus ?? 0) })
    case "burn":
      return tr(FX.burn, lang, { n: e.n + (mods?.burnBonus ?? 0) })
    case "tutor":
      return tr(L("Pioche {n} {t}", "Draw {n} {t}"), lang, { n: e.n, t: tagLabel(e.tag, lang) })
    case "summon":
      return tr(L("Invoque {a} ({s})", "Summon {a} ({s})"), lang, { a: autoName(e.auto, lang), s: autoStat(e.auto, e.n + (mods?.automatonPower ?? 0), lang) })
    default:
      return tr(FX[e.k], lang, "n" in e ? { n: e.n } : {})
  }
}

export function cardText(card: Card, lang: Lang, mods?: Mods): string {
  const parts = card.effects.map((e) => (e.k === "crystal" && (card.target.kind === "arc" || card.target.kind === "nova") ? tr(card.target.kind === "arc" ? FX.crystalArc : FX.crystalNova, lang, {}) : effectText(e, lang, mods)))
  if (!parts.length) parts.push(card.target.kind === "blink" ? (lang === "fr" ? `Téléportation (${targetLabel(card.target, lang)})` : `Teleport (${targetLabel(card.target, lang)})`) : targetLabel(card.target, lang))
  if (card.exhaust && card.tpl !== "consumable") parts.push(tr(FX.exhaust, lang))
  return parts.join(". ") + "."
}

export const KEYWORDS: Record<string, Loc> = {
  push: L("Repousse : éloigne la cible de toi. Collision (obstacle, unité, bord) : 2 dégâts. Gouffre : chute mortelle.", "Push: moves the target away from you. Collision (obstacle, unit, edge): 2 damage. Chasm: deadly fall."),
  pull: L("Attire : rapproche la cible de toi, avec les mêmes collisions.", "Pull: draws the target toward you, with the same collisions."),
  block: L("Armure : absorbe les dégâts jusqu'à ton prochain tour.", "Block: absorbs damage until your next turn."),
  burn: L("Brûlure X : X dégâts en fin de tour, puis -1.", "Burn X: X damage at end of turn, then -1."),
  fracture: L("Fracture X : chaque coup reçu inflige +X. -1 par tour.", "Fracture X: every hit taken deals +X. -1 per turn."),
  stun: L("Étourdi : saute sa prochaine action.", "Stunned: skips its next action."),
  chain: L("Chaîne +X : +X dégâts et armure par carte déjà jouée ce tour.", "Chain +X: +X damage and block per card already played this turn."),
  exhaust: L("Épuisable : retirée du combat après usage.", "Exhaust: removed from the combat after use."),
  lifesteal: L("Vol de vie : soigne la moitié des dégâts infligés.", "Lifesteal: heals half the damage dealt."),
  corrupt: L("Corruption : tous les 10 points, une mutation néfaste.", "Corruption: every 10 points, a harmful mutation."),
  reveal: L("Démasque : un ennemi Voilé montre ses intentions jusqu'à la fin du combat. Sans effet sur un ennemi non Voilé.", "Unmask: a Veiled enemy shows its intents until the end of combat. No effect on non-Veiled enemies."),
  crystal: L("Cristal : obstacle qui bloque tirs et passages. Se brise au premier choc (coup, tir, collision) et projette des éclats : 4 dégâts à chaque ennemi adjacent.", "Crystal: obstacle that blocks shots and movement. Shatters on first impact (hit, shot, collision) and sprays shards: 4 damage to each adjacent enemy."),
  shatter: L("Brise tous les Cristaux du plateau : chacun projette ses éclats (4 + le bonus) sur les ennemis adjacents. Un ennemi entouré de plusieurs cristaux est touché plusieurs fois.", "Shatters every Crystal on the board: each sprays its shards (4 + the bonus) on adjacent enemies. An enemy next to several crystals is hit several times."),
  voidify: L("Gouffre : toute unité non volante qui y tombe meurt.", "Chasm: any non-flying unit that falls in dies."),
  ember: L("Brasier : finir son tour dessus inflige Brûlure 2.", "Pyre: ending a turn on it inflicts Burn 2."),
  blockdmg: L("Inflige des dégâts égaux à ton Armure actuelle.", "Deals damage equal to your current Block."),
  swap: L("Échange : tu prends la place de la cible et inversement.", "Swap: you and the target exchange places."),
  fracturedmg: L("Dégâts multipliés par la Fracture de la cible.", "Damage multiplied by the target's Fracture."),
  activate: L("Surcharge : tes automates agissent immédiatement, en plus de leur action de fin de tour.", "Overclock: your automatons act right now, on top of their end-of-turn action."),
  repair: L("Réparation : rend des PV à tous tes automates.", "Repair: restores HP to all your automatons."),
  automaton: L("Automate : allié qui agit seul à la fin de ton tour. Maximum 4 : le plus ancien disparaît. Il bloque les cases, peut être repoussé, tomber dans le vide ou être détruit. Il ne subit pas tes attaques, mais tes poussées le déplacent.", "Automaton: an ally that acts on its own at the end of your turn. Max 4: the oldest vanishes. It blocks cells, can be pushed, fall into the void or be destroyed. Your attacks don't hurt it, but your pushes move it."),
  tutor: L("Pioche ciblée : cherche dans ta pioche, puis dans ta défausse, une carte qui a ce mot-clé. S'il n'y en a aucune, pioche une carte normale.", "Targeted draw: searches your draw pile, then your discard, for a card with that keyword. If there is none, draws a normal card."),
  empower: L("Puissance X : ta prochaine carte qui inflige des dégâts ou donne de l'Armure gagne +X (sur chaque coup). Se cumule, dure jusqu'à utilisation.", "Power X: your next card that deals damage or grants Block gets +X (on every hit). Stacks, lasts until used."),
  self: L("Soi : s'applique à toi.", "Self: applies to you."),
  adjacent: L("Adjacent : une case à côté de toi.", "Adjacent: a cell next to you."),
  line: L("Ligne : projectile en ligne droite, touche la première chose.", "Line: straight projectile, hits the first thing."),
  ranged: L("Portée : cible à distance, ligne de vue requise.", "Range: distant target, line of sight required."),
  arc: L("Arc : les 3 cases devant toi.", "Arc: the 3 cells in front of you."),
  beam: L("Rayon : traverse toutes les unités en ligne droite, arrêté par les rochers.", "Beam: pierces every unit in a straight line, stopped by rocks."),
  nova: L("Nova : les 6 cases autour de toi.", "Nova: the 6 cells around you."),
  cell: L("Zone : une case à distance, sans ligne de vue. « r1 » : touche aussi les 6 cases autour.", "Area: a distant cell, no line of sight needed. \"r1\": also hits the 6 surrounding cells."),
  blink: L("Saut : téléportation vers une case libre.", "Blink: teleport to a free cell."),
  dash: L("Charge : fonce en ligne droite et frappe ce qui te bloque.", "Charge: rush in a straight line and hit whatever stops you."),
}

export function cardKeywords(card: Card): string[] {
  const out = new Set<string>([card.target.kind])
  for (const e of card.effects) if (KEYWORDS[e.k]) out.add(e.k)
  for (const e of card.effects) if (e.k === "summon") out.add("automaton")
  if (card.effects.some((e) => e.k === "push" || e.k === "pull" || e.k === "dmg")) out.add("push")
  if (!card.effects.some((e) => e.k === "push")) out.delete("push")
  if (card.exhaust && card.tpl !== "consumable") out.add("exhaust")
  return [...out]
}

export const ASPECT_DESC: Record<string, Loc> = {
  void: L("Vide : déplacer les ennemis. Repousser et attirer pour les jeter dans les gouffres, les écraser contre les obstacles ou les placer dans les tirs de leurs alliés. Peut créer des gouffres.", "Void: move enemies around. Push and pull them into chasms, slam them into obstacles or into their allies' shots. Can create chasms."),
  ember: L("Braise : dégâts sur la durée. Applique la Brûlure, frappe des zones et embrase le sol. Fort contre les groupes et les ennemis qui restent en place.", "Ember: damage over time. Applies Burn, hits areas and sets the ground ablaze. Strong against groups and enemies that stay put."),
  crystal: L("Cristal : défense qui devient attaque. Beaucoup d'Armure, des dégâts égaux à ton Armure, et des cristaux qui explosent en éclats : pose-les au contact des ennemis, pousse-les dedans ou fais-les tous détoner.", "Crystal: defense that turns into offense. Lots of Block, damage equal to your Block, and crystals that burst into shards: plant them next to enemies, push enemies into them or detonate them all."),
  rift: L("Faille : mobilité. Téléportation, échange de place avec un ennemi et charges. Sert à esquiver les attaques et à frapper de dos.", "Rift: mobility. Teleports, swapping places with an enemy and charges. Used to dodge attacks and strike from behind."),
  entropy: L("Entropie : affaiblir puis briser. Applique la Fracture (+X dégâts subis par coup), frappe plusieurs fois et inflige des dégâts multipliés par la Fracture.", "Entropy: weaken, then shatter. Applies Fracture (+X damage taken per hit), hits several times and deals damage multiplied by Fracture."),
  echo: L("Écho : enchaîner les cartes. Cartes bon marché, et Chaîne : +X dégâts et Armure par carte déjà jouée ce tour. Récompense les longs tours.", "Echo: chain your cards. Cheap cards, and Chain: +X damage and Block per card already played this turn. Rewards long turns."),
  eye: L("Œil : contrôle et information. Pioche, Énergie, Étourdissement et Démasque des ennemis Voilés.", "Eye: control and information. Draw, Energy, Stun and Unmask Veiled enemies."),
  hunger: L("Faim : payer pour frapper fort. Cartes puissantes qui coûtent des PV ou de la Corruption, vol de vie et soins en tuant. Certaines reliques transforment la Corruption en force.", "Hunger: pay to hit hard. Powerful cards that cost HP or Corruption, lifesteal and healing on kills. Some relics turn Corruption into strength."),
  forge: L("Forge : invoquer des automates qui agissent seuls à la fin de ton tour. Tourelles, grappins, répulseurs, boucliers, soigneurs, drones et leurres qui détournent les coups. Ils occupent le terrain et peuvent être repoussés ou détruits.", "Forge: summon automatons that act on their own at the end of your turn. Turrets, grapples, repulsors, shields, menders, drones and decoys that draw fire. They hold ground and can be pushed or destroyed."),
  neutral: L("Neutre : cartes de base, sans aspect. Elles ne déclenchent pas les reliques liées à un aspect.", "Neutral: basic cards with no aspect. They do not trigger aspect relics."),
}

export const aspectName = (a: string, lang: Lang) => ASPECT_LABEL[a as keyof typeof ASPECT_LABEL][lang]

const STAT: Record<StatKey | "maxHp" | "corruption", Loc> = {
  maxEnergy: L("{s}{n} Énergie par tour", "{s}{n} Energy per turn"),
  handSize: L("{s}{n} carte(s) piochée(s) par tour", "{s}{n} card(s) drawn per turn"),
  freeMoves: L("{s}{n} déplacement gratuit par tour", "{s}{n} free move per turn"),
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
  lowHpAttack: L("{s}{n} dégâts sur chaque coup tant que tes PV sont sous la moitié", "{s}{n} damage per hit while below half HP"),
  automatonPower: L("{s}{n} à l'effet de tes automates", "{s}{n} to your automatons' effect"),
  corruptionAttack: L("{s}{n} dégât sur chaque coup par tranche de 10 Corruption", "{s}{n} damage per hit for every 10 Corruption"),
  corruption: L("+{n} Corruption", "+{n} Corruption"),
}

export function statText(s: StatMod, lang: Lang): string {
  return tr(STAT[s.stat], lang, { n: Math.abs(s.n), s: s.n >= 0 ? "+" : "-" })
}

const TRIG: Record<string, Loc> = {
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
  illusion: L("Tu dissipes une illusion", "You dispel an illusion"),
  summoned: L("Tu invoques un automate", "You summon an automaton"),
  summonedEvery: L("Tous les {e} automates invoqués", "Every {e} automatons summoned"),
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
  thorns: L("l'attaquant subit {n}", "the attacker takes {n}"),
  empower: L("+{n} Puissance", "+{n} Power"),
  storeEnergy: L("+{n} Énergie au prochain tour", "+{n} Energy next turn"),
  nextDraw: L("pioche {n} de plus au prochain tour", "draw {n} more next turn"),
  gold: L("+{n} éclats", "+{n} shards"),
  fractureRandom: L("Fracture {n} à un ennemi au hasard", "Fracture {n} to a random enemy"),
}

const SCALE_UNIT: Record<string, Loc> = {
  energyLeft: L("Énergie inutilisée", "unused Energy"),
  movesLeft: L("déplacement gratuit inutilisé", "unused free move"),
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

export function relicText(r: Relic, lang: Lang): string {
  if (r.effect.k === "stat") return statText({ stat: r.effect.stat, n: r.effect.n }, lang) + "."
  const every = r.every && r.every > 1
  const key = r.trigger + (every && r.trigger !== "cardsPlayed" ? "Every" : "")
  let trig = tr(TRIG[key] ?? TRIG[r.trigger], lang, { e: r.every ?? 1, a: r.aspect ? aspectName(r.aspect, lang) : "" })
  if (every && !TRIG[key] && r.trigger !== "cardsPlayed") trig += lang === "fr" ? ` (toutes les ${r.every} fois)` : ` (every ${r.every} times)`
  if (r.cond) trig += `, ${tr(COND[r.cond], lang)}`
  const n = "n" in r.effect ? r.effect.n : 0
  let eff: string
  if (r.effect.k === "summonAuto") {
    const e = r.effect
    return `${trig}${lang === "fr" ? " : " : ": "}${lang === "fr" ? "invoque" : "summon"} ${autoName(e.auto, lang)} (${autoStat(e.auto, e.n, lang)}).`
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
  out.push(statText(m.bane, lang))
  return out
}

export const TRAIT: Record<Trait, { name: Loc; desc: Loc }> = {
  shielded: { name: L("Blindé", "Armored"), desc: L("Les dégâts reçus de face (3 directions avant) sont divisés par 2. Frappe-le de dos.", "Damage taken from the front (3 forward directions) is halved. Hit it from behind.") },
  veiled: { name: L("Voilé", "Veiled"), desc: L("Ses intentions sont cachées tant que tu n'es pas adjacent, sauf s'il a été démasqué (pour tout le combat).", "Its intents are hidden unless you are adjacent, or it has been unmasked (for the whole combat).") },
  flying: { name: L("Volant", "Flying"), desc: L("Ignore les gouffres : il ne tombe pas.", "Ignores chasms: it does not fall.") },
  mirage: { name: L("Mirage", "Mirage"), desc: L("L'un des deux exemplaires est une illusion : 1 coup la dissipe, ses attaques ne blessent pas.", "One of the two copies is an illusion: one hit dispels it, its attacks deal no damage.") },
  thorns: { name: L("Épines", "Thorns"), desc: L("Le frapper au corps à corps t'inflige 2 dégâts.", "Hitting it in melee deals 2 damage to you.") },
  heavy: { name: L("Lourd", "Heavy"), desc: L("Ne peut être ni poussé ni attiré.", "Cannot be pushed or pulled.") },
  swift: { name: L("Rapide", "Swift"), desc: L("Se déplace d'une case de plus.", "Moves one extra cell.") },
  explosive: { name: L("Explosif", "Explosive"), desc: L("À sa mort, inflige des dégâts à toutes les unités adjacentes.", "On death, damages every adjacent unit.") },
  regen: { name: L("Régénération", "Regeneration"), desc: L("Récupère des PV à chaque tour.", "Recovers HP every turn.") },
  splitting: { name: L("Scissipare", "Splitting"), desc: L("À sa mort, se divise en deux larves.", "On death, splits into two larvae.") },
  berserk: { name: L("Enragé", "Berserk"), desc: L("Sous la moitié de ses PV, ses attaques infligent +3.", "Below half HP, its attacks deal +3.") },
  pyrophore: { name: L("Brûlant", "Smoldering"), desc: L("Laisse un brasier sur la case qu'il quitte.", "Leaves a pyre on the cell it leaves.") },
}

export const BEHAVIOR: Record<Behavior, Loc> = {
  brute: L("Brute : frappe une case adjacente.", "Brute: strikes an adjacent cell."),
  archer: L("Tireur : tir en ligne droite, touche la première unité (même un allié).", "Shooter: straight shot, hits the first unit (even an ally)."),
  mortar: L("Mortier : bombarde une zone au prochain tour.", "Mortar: shells an area next turn."),
  charger: L("Chargeur : fonce en ligne droite et repousse ce qu'il percute.", "Charger: rushes in a straight line and pushes what it hits."),
  hexer: L("Envoûteur : malédiction qui te suit partout, inesquivable.", "Hexer: a curse that follows you anywhere, unavoidable."),
  summoner: L("Invocateur : fait apparaître des larves.", "Summoner: spawns larvae."),
  guardian: L("Gardien : donne de l'Armure à ses alliés proches.", "Guardian: gives Block to nearby allies."),
  kamikaze: L("Kamikaze : fonce sur toi et explose sur les 6 cases autour de lui, en mourant.", "Kamikaze: rushes you and explodes on the 6 cells around it, dying."),
  harpooner: L("Harponneur : lance un harpon en ligne droite et attire vers lui la première unité touchée.", "Harpooner: throws a harpoon in a straight line and pulls the first unit hit toward it."),
  shover: L("Bousculeur : frappe une case adjacente et repousse sa cible de 2.", "Shover: strikes an adjacent cell and pushes the target 2 cells."),
  leech: L("Sangsue : frappe une case adjacente et se soigne des dégâts infligés.", "Leech: strikes an adjacent cell and heals for the damage dealt."),
  blinker: L("Clignoteur : se téléporte à côté de toi, puis frappe au tour suivant.", "Blinker: teleports next to you, then strikes the next turn."),
  pyro: L("Incendiaire : embrase une zone, inflige Brûlure et transforme le sol en brasier.", "Firestarter: sets an area ablaze, inflicting Burn and turning the ground into pyres."),
  healer: L("Guérisseur : soigne l'allié le plus blessé à portée.", "Healer: heals the most wounded ally in range."),
}

export function intentText(it: Intent, lang: Lang): string {
  switch (it.k) {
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
    case "idle":
      return tr(L("Se repositionne.", "Repositions."), lang)
  }
}

export const TERRAIN: Record<Terrain, { name: Loc; desc: Loc }> = {
  floor: { name: L("Sol", "Floor"), desc: L("Rien de spécial. Pour l'instant.", "Nothing special. For now.") },
  void: { name: L("Gouffre", "Chasm"), desc: L("Une unité non volante qui y est poussée meurt. Toi, tu perds 10 PV et restes au bord.", "A non-flying unit pushed in dies. You lose 10 HP and stay on the edge.") },
  rock: { name: L("Rocher", "Rock"), desc: L("Bloque les passages et les tirs. Collision : 2 dégâts.", "Blocks movement and shots. Collision: 2 damage.") },
  crystal: { name: L("Cristal", "Crystal"), desc: L("Bloque les passages et les tirs. Se brise au premier choc et inflige 4 aux ennemis adjacents.", "Blocks movement and shots. Shatters on first impact, dealing 4 to adjacent enemies.") },
  rift: { name: L("Faille", "Rift"), desc: L("Y entrer téléporte vers la faille jumelle.", "Entering it teleports to the twin rift.") },
  ember: { name: L("Brasier", "Pyre"), desc: L("Finir son tour dessus : Brûlure 2.", "Ending a turn on it: Burn 2.") },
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
  const ta = targetLabel(a.target, lang)
  const tb = targetLabel(b.target, lang)
  if (ta !== tb) out.push(`${ta} → ${tb}`)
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
      out.push(effectText({ ...ea, n: `${ea.n} → ${eb.n}` } as unknown as Effect, lang))
    } else if (effectText(ea, lang) !== effectText(eb, lang)) {
      out.push(`${effectText(ea, lang)} → ${effectText(eb, lang)}`)
    }
  }
  if (!!a.exhaust !== !!b.exhaust) out.push((b.exhaust ? "+ " : "− ") + tr(FX.exhaust, lang))
  return out
}

export function cardTitle(card: Card, lang: Lang): string {
  return `${targetLabel(card.target, lang)} · ${aspectName(card.aspect, lang)}${card.upgraded ? " +" : ""}`
}
