import type { Hex } from "../engine/hex"

export type Lang = "fr" | "en"
export interface Loc {
  fr: string
  en: string
}

export const ALL_ASPECTS = ["gravitics", "plasma", "refraction", "fission", "chrono", "psionics", "predation", "robotics", "hydraulics", "biotech", "hemotech", "ionics", "stealth", "frequency", "terraforming", "quantum", "ballistics", "photonics", "tectonics", "cryogenics"] as const

export const AUTO_KINDS = ["turret", "grapple", "repulsor", "aegis", "mender", "drone", "decoy", "clone", "salamander", "golem", "bramble", "leak", "coil", "shade", "singularity", "totem", "seismic", "relay", "condenser", "prism"] as const
export type AutoKind = (typeof AUTO_KINDS)[number]
export type Aspect = (typeof ALL_ASPECTS)[number]

export const cardAspects = (c: { aspect: Aspect | "neutral"; aspects?: Aspect[] }): (Aspect | "neutral")[] => (c.aspects?.length ? c.aspects : [c.aspect])
export const cardHasAspect = (c: { aspect: Aspect | "neutral"; aspects?: Aspect[] }, a: string): boolean => cardAspects(c).includes(a as Aspect)

export type TargetKind =
  | "self"
  | "adjacent"
  | "line"
  | "ranged"
  | "arc"
  | "beam"
  | "nova"
  | "cell"
  | "blink"
  | "dash"
  | "photon"

export interface Targeting {
  kind: TargetKind
  range?: number
  radius?: number
  minRange?: number
  needsEnemy?: boolean
  needsEmpty?: boolean
}

export type SuperposeFx = { k: "block" | "draw" | "energy" | "heal" | "move" | "empower"; n: number }

export type Effect =
  | { k: "dmg"; n: number; hits?: number }
  | { k: "push"; n: number }
  | { k: "pull"; n: number }
  | { k: "block"; n: number }
  | { k: "burn"; n: number }
  | { k: "fracture"; n: number }
  | { k: "stun" }
  | { k: "draw"; n: number }
  | { k: "energy"; n: number }
  | { k: "crystal"; v?: "heal" | "block" }
  | { k: "shatter"; n: number }
  | { k: "combust"; n: number }
  | { k: "overheat"; n: number }
  | { k: "portal" }
  | { k: "impact"; n: number }
  | { k: "echo" }
  | { k: "replay" }
  | { k: "hijack"; n: number }
  | { k: "absorb" }
  | { k: "execute"; n: number }
  | { k: "move"; n: number }
  | { k: "voidify" }
  | { k: "plasma" }
  | { k: "heal"; n: number }
  | { k: "selfdmg"; n: number }
  | { k: "corrupt"; n: number }
  | { k: "lifesteal" }
  | { k: "blockdmg" }
  | { k: "chain"; n: number }
  | { k: "decrypt" }
  | { k: "swap" }
  | { k: "fracturedmg"; n: number }
  | { k: "empower"; n: number }
  | { k: "tutor"; n: number; tag: string }
  | { k: "summon"; auto: AutoKind; n: number }
  | { k: "activate" }
  | { k: "repair"; n: number }
  | { k: "weaken"; n: number }
  | { k: "spikes"; n: number }
  | { k: "plunder"; n: number }
  | { k: "irradiate"; n: number }
  | { k: "overclock"; n: number }
  | { k: "meltdown"; x?: number }
  | { k: "spill"; n: number }
  | { k: "coolshell"; n: number }
  | { k: "immerse"; n: number }
  | { k: "siphon"; n: number }
  | { k: "spore" }
  | { k: "catalyze"; n: number }
  | { k: "hatch"; n: number }
  | { k: "snare" }
  | { k: "bleed"; n: number }
  | { k: "redline"; n: number }
  | { k: "transfuse" }
  | { k: "zap"; n: number }
  | { k: "static" }
  | { k: "overload"; x?: number }
  | { k: "discharge"; n: number }
  | { k: "acid"; n: number }
  | { k: "dissolve"; n: number }
  | { k: "cloak"; n: number }
  | { k: "ambush"; n: number }
  | { k: "resonance"; n: number }
  | { k: "phaseshield"; n: number }
  | { k: "crescendo" }
  | { k: "warp" }
  | { k: "silence" }
  | { k: "geostrike"; n: number }
  | { k: "planet"; n: number }
  | { k: "chill"; n: number }
  | { k: "cryolance"; n: number }
  | { k: "blackhole" }
  | { k: "pulsar" }
  | { k: "sanctify" }
  | { k: "kindle"; n: number }
  | { k: "bifurcate" }
  | { k: "superpose"; up: SuperposeFx; down: SuperposeFx }
  | { k: "fluctuate" }
  | { k: "observe" }
  | { k: "snipe"; n: number }
  | { k: "recoil"; n: number }
  | { k: "photon"; n: number }
  | { k: "prism" }
  | { k: "focus"; n: number }
  | { k: "dazzle"; n: number }
  | { k: "antimatter"; n: number }
  | { k: "bribe" }
  | { k: "escalate"; n: number }
  | { k: "nanoheal"; n: number }
  | { k: "lockon"; n: number }
  | { k: "trap" }
  | { k: "bomb" }
  | { k: "persist" }
  | { k: "protect"; n: number }
  | { k: "tremor"; n: number }
  | { k: "ripple"; n: number }
  | { k: "quakeshell"; n: number }
  | { k: "aftershock"; n: number }
  | { k: "centrifuge"; n: number }
  | { k: "magnet"; n: number }
  | { k: "ricochet"; n: number }
  | { k: "impulse"; n: number }
  | { k: "hunt"; n: number }
  | { k: "conserve" }
  | { k: "recycle"; n: number }
  | { k: "finale"; n: number }
  | { k: "cover"; n: number }
  | { k: "retaliate"; n: number }
  | { k: "recall" }
  | { k: "breach" }
  | { k: "dephase" }
  | { k: "loot"; n: number }
  | { k: "salvage"; n: number }
  | { k: "arsenal"; n: number }
  | { k: "hoard"; n: number }
  | { k: "ulti"; a: Aspect; n: number }

export type Rarity = "common" | "rare" | "epic" | "legendary" | "cosmic"
export type CardKind = "attack" | "skill" | "move"

export interface Card {
  uid: string
  tpl: string
  name?: Loc
  aspect: Aspect | "neutral"
  aspects?: Aspect[]
  cost: number
  rarity: Rarity
  kind: CardKind
  target: Targeting
  effects: Effect[]
  exhaust?: boolean
  upgraded?: boolean
  temporal?: boolean
  icon: number
}

export type StatKey =
  | "maxEnergy"
  | "handSize"
  | "freeMoves"
  | "hasteMoves"
  | "attackBonus"
  | "blockBonus"
  | "bumpBonus"
  | "burnBonus"
  | "startBlock"
  | "combatStartSelfDmg"
  | "firstCardTax"
  | "enemyHpBonus"
  | "enemyStartBlock"
  | "goldBonus"
  | "healBonus"
  | "corruptionPerCombat"
  | "backstabBonus"
  | "lootBonus"
  | "doorChoices"
  | "lowHpAttack"
  | "corruptionAttack"
  | "automatonPower"

export type Trigger =
  | "displaced"
  | "reaction"
  | "combatStart"
  | "turnStart"
  | "aspectPlayed"
  | "kill"
  | "push"
  | "damaged"
  | "move"
  | "bump"
  | "cardsPlayed"
  | "turnEnd"
  | "reshuffle"
  | "exhaust"
  | "zeroCost"
  | "healed"
  | "consumable"
  | "stunned"
  | "burnTick"
  | "crystalBreak"
  | "terrainMade"
  | "voidFall"
  | "illusion"
  | "summoned"
  | "contagion"
  | "disintegrate"
  | "riftUsed"
  | "temporalPlayed"
  | "hijacked"
  | "pulse"

export type Scale = "energyLeft" | "movesLeft" | "handLeft" | "blockLeft" | "corruption10" | "missingHp10" | "gold25" | "enemies" | "allies"
export type PassiveCond = "fullHp" | "lowHp"

export type PassiveEffect =
  | { k: "block"; n: number }
  | { k: "draw"; n: number }
  | { k: "energy"; n: number }
  | { k: "dmgAdjacent"; n: number }
  | { k: "dmgRandom"; n: number }
  | { k: "burnRandom"; n: number }
  | { k: "burnAll"; n: number }
  | { k: "fractureAll"; n: number }
  | { k: "heal"; n: number }
  | { k: "thorns"; n: number }
  | { k: "absorb"; n: number }
  | { k: "empower"; n: number }
  | { k: "storeEnergy"; n: number }
  | { k: "moves"; n: number }
  | { k: "nextDraw"; n: number }
  | { k: "gold"; n: number }
  | { k: "fractureRandom"; n: number }
  | { k: "afflict"; status: "burn" | "fracture" | "bleed" | "corrode" | "lockon"; n: number }
  | { k: "stat"; stat: StatKey; n: number }

export interface Passive {
  uid: string
  name: Loc
  trigger: Trigger | "always"
  aspect?: Aspect
  aspects?: Aspect[]
  every?: number
  scale?: Scale
  cond?: PassiveCond
  effect: PassiveEffect
  rarity: Rarity
  icon: number
  family: string
}

export interface Consumable {
  uid: string
  name: Loc
  card: Card
  icon: number
}

export interface StatMod {
  stat: StatKey | "maxHp" | "corruption"
  n: number
}

export interface Mutation {
  uid: string
  name: Loc
  boon: StatMod | null
  bane: StatMod | null
  icon: number
}

export type Behavior =
  | "brute"
  | "archer"
  | "mortar"
  | "charger"
  | "hexer"
  | "summoner"
  | "guardian"
  | "kamikaze"
  | "harpooner"
  | "shover"
  | "leech"
  | "blinker"
  | "pyro"
  | "healer"
  | "siege"
  | "caller"
export type Trait =
  | "shielded"
  | "jammed"
  | "flying"
  | "mirage"
  | "thorns"
  | "heavy"
  | "swift"
  | "explosive"
  | "regen"
  | "splitting"
  | "berserk"
  | "pyrophore"
  | "minelayer"
  | "shrouded"
  | "piercing"

export type Tier = "minion" | "normal" | "elite" | "boss"
export const REACTION_IDS = ["electrocute", "steam", "sporeflare", "prism", "cauterize", "collapse", "mine", "moltenglass", "quagmire", "stalker"] as const
export type ReactionId = (typeof REACTION_IDS)[number]
export type BossMech = "cores" | "mirror" | "back" | "cataclysm" | "devourer" | "clockmaker" | "swarm" | "runekeeper" | "tyrant" | "collector" | "lighthouse" | "twins" | "abyss"
export const BOSS_MECHS: BossMech[] = ["cores", "mirror", "back", "cataclysm", "devourer", "clockmaker", "swarm", "runekeeper", "tyrant", "collector", "lighthouse", "twins", "abyss"]
export const BOSS_MECHS_ACT1: BossMech[] = ["cores", "mirror", "back", "devourer", "lighthouse", "twins", "collector"]

export interface Species {
  id: string
  name: Loc
  behaviors: Behavior[]
  traits: Trait[]
  hp: number
  dmg: number
  range: number
  move: number
  tier: Tier
  sprite: number
  body: number
  mech?: BossMech
}

export type Intent =
  | { k: "strike"; dir: number; dmg: number; wide?: boolean }
  | { k: "shoot"; dir: number; dmg: number; range: number }
  | { k: "lob"; cell: Hex; dmg: number; radius: number }
  | { k: "charge"; dir: number; dmg: number; range: number }
  | { k: "curse"; dmg: number; status?: "burn" | "fracture"; n?: number; target?: string }
  | { k: "summon" }
  | { k: "guard"; n: number }
  | { k: "explode"; dmg: number }
  | { k: "hook"; dir: number; dmg: number; range: number }
  | { k: "shove"; dir: number; dmg: number; n: number }
  | { k: "drain"; dir: number; dmg: number }
  | { k: "blink"; cell: Hex }
  | { k: "firebomb"; cell: Hex; dmg: number; burn: number }
  | { k: "heal"; target: string; n: number }
  | { k: "zone"; cells: Hex[]; dmg: number; pattern: "rays" | "ring" | "cone" | "rain" | "maw" | "beam" | "area" }
  | { k: "cataclysm"; n: number; dmg: number }
  | { k: "devour"; cells: Hex[] }
  | { k: "rewind"; n: number }
  | { k: "wind"; n: number; dmg: number }
  | { k: "call"; n: number }
  | { k: "idle" }

export interface Unit {
  id: string
  side: "hero" | "enemy" | "ally"
  auto?: AutoKind
  power?: number
  lvl?: number
  species?: string
  core?: boolean
  cata?: number
  falls?: number
  collapsed?: boolean
  hist?: number[]
  swarm?: boolean
  twin?: string
  struck?: number
  leader?: boolean
  pos: Hex
  hp: number
  maxHp: number
  block: number
  burn: number
  fracture: number
  stun: number
  facing: number
  intents: Intent[]
  illusion?: boolean
  decrypted?: boolean
  summonCd?: number
  phase2?: boolean
  stunGuard?: number
  fury?: number
  beam?: number
  mine?: boolean
  bleed?: number
  corrode?: number
  snare?: number
  lockon?: number
  guns?: number
  chill?: number
  hijack?: number
  planTurn?: number
  charge?: number
  calls?: number
  ghost?: Hex
  store?: number
}

export type Terrain = "floor" | "void" | "rock" | "crystal" | "rift" | "plasma" | "sanctum" | "prism" | "coolant" | "spore" | "trap" | "bomb" | "star" | "pulsar"

export interface Cell {
  q: number
  r: number
  t: Terrain
  pair?: string
  hp?: number
  ck?: "dmg" | "heal" | "block"
  g?: number
  store?: number
  zone?: number
  deco: number
}

export interface Legacy {
  name: Loc
  aspects: Aspect[]
  passive: Passive
}

export interface PantheonEntry {
  name: Loc
  sprite: number
  aspects: Aspect[]
  depth: number
  date: number
  seed: number
  maxHp: number
  deck: Card[]
  passives: Passive[]
}

export interface CombatLogEntry {
  turn: number
  enemy: boolean
  tone: "good" | "bad" | "info"
  text: Loc
}

export interface CombatState {
  /** Ships that came in from the edges on a Timeout this combat, and Timeouts since the last one. */
  reinforced?: number
  quietTimeouts?: number
  kind: "normal" | "elite" | "boss"
  cells: Record<string, Cell>
  hero: Unit
  enemies: Unit[]
  allies?: Unit[]
  species: Record<string, Species>
  draw: Card[]
  hand: Card[]
  discard: Card[]
  exhausted: Card[]
  energy: number
  freeMoves: number
  wormhole?: boolean
  wormExit?: string
  turn: number
  cardsThisTurn: number
  killsThisTurn?: number
  dealtThisTurn?: number
  rng: number
  resetAvailable: boolean
  bossIntro?: boolean
  snapshot: string | null
  phase: "player" | "won" | "lost"
  passiveCounters: Record<string, number>
  uid: number
  damageTaken: number
  damageDealt?: number
  empower?: number
  spikes?: number
  protect?: number
  notches?: number
  charge?: number
  tempo?: number
  lastCost?: number
  cloak?: number
  ambushReady?: boolean
  lastSeen?: Hex
  bloodGuard?: number
  observed?: boolean
  rerolled?: boolean
  focus?: { dmg: number }
  escalation?: number
  keepBlock?: boolean
  /** Unspent Energy carries over to the next turn. */
  keepEnergy?: boolean
  /** HP the hero has lost since the end of its last turn. */
  lostHp?: number
  moveCount?: number
  storedEnergy?: number
  bonusDraw?: number
  absorb?: number
  depth?: number
  act?: number
  perks?: Aspect[]
  ulti?: Partial<Record<Aspect, number>>
  ultiTerrains?: string[]
  ultiGiven?: Aspect
  storedMoves?: number
  turnPos?: Hex
  bossBurst?: number
  stolen?: { passive?: Passive; key?: import("./inventory").KeyId }
  tyrant?: string
  aspectCounts?: Record<string, number>
  swarmKill?: number
  slain?: Record<string, number>
  loot?: Partial<Record<import("./inventory").ResourceId, number>>
  chainSet?: string[]
  chainTier?: number
  turnAspects?: Record<string, number>
  harmony?: boolean
  devotion?: boolean
  synTurn?: Record<string, number>
  synAcc?: Record<string, number>
  synFired?: Record<string, number>
  log?: CombatLogEntry[]
  lastHit?: string
  portals?: string[]
  lastPlayed?: Card
}

export type DoorType = "combat" | "elite" | "rest" | "shop" | "event" | "treasure" | "rift" | "boss"

export interface Door {
  type: DoorType
  veiled: boolean
  seed: number
  event?: string
}

export interface HeroDef {
  name: Loc
  sprite: number
  aspects: Aspect[]
  maxHp: number
  passive: Passive
  deck: Card[]
  consumable: Consumable | null
}

export interface ShopItem {
  kind: "card" | "passive" | "consumable" | "remove"
  price: number
  card?: Card
  passive?: Passive
  consumable?: Consumable
  sold?: boolean
}

export interface EventChoice {
  id: string
  label: Loc
  hint: Loc
  disabled?: boolean
  need?: import("./inventory").KeyId
}

export interface EventState {
  tpl: string
  title: Loc
  text: Loc
  choices: EventChoice[]
  seed: number
  result?: Loc
  resultCards?: [Card, Card]
  resultMutation?: string
  roll?: { p: number; ok: boolean }
  delta?: { hp: number; maxHp: number; gold: number; corruption: number }
  sell?: boolean
  sold?: number
}

export type PickPurpose = "upgrade" | "remove" | "duplicate" | "replace"

export interface RewardState {
  loot?: { res: Partial<Record<import("./inventory").ResourceId, number>>; keys: import("./inventory").KeyId[] }
  cards: Card[]
  passives: Passive[]
  gold: number
  goldTaken?: boolean
  passiveTaken?: boolean
  cardTaken?: boolean
  cardTakenUid?: string
  consumable?: Consumable | null
  consumableTaken?: boolean
  slain?: { sp: Species; n: number }[]
  chest?: boolean
  chestTier?: 0 | 1 | 2 | 3 | 4
  passivesAll?: boolean
  mutations?: Mutation[]
}

export type ArcadeKind = "invaders" | "maze" | "bomber" | "rocks"

export type QuickMode = "normal" | "elite" | "boss" | ArcadeKind

export interface QuickConfig {
  act: 1 | 2 | 3
  mode: QuickMode
}

export interface ArcadeState {
  kind: ArcadeKind
  seed: number
  started?: boolean
}

export type Screen =
  | "heroSelect"
  | "doors"
  | "combat"
  | "reward"
  | "shop"
  | "rest"
  | "event"
  | "treasure"
  | "arcade"
  | "gameover"
  | "victory"

export interface RunStats {
  kills: number
  voidKills: number
  bumpKills: number
  friendlyKills: number
  maxCardsInTurn: number
  flawless: number
  consumablesUsed: number
  bossesKilled: number
  elitesKilled?: number
  bossMechs?: string[]
  damageTaken: number
  damageDealt?: number
  combatsWon?: number
  turns: number
  jokers?: number
  mutations?: number
  banes?: number
  ultis?: Record<string, number>
  fx?: Record<string, number>
  events?: Record<string, number>
  shops?: number
  rests?: number
  blitz?: number
  bossFlawless?: number
  bossFastest?: number
  maxKillsInTurn?: number
  maxDamageInTurn?: number
  acts?: { act: number; hurt: number; jokers: number }[]
  actBase?: { hurt: number; jokers: number }
}

export interface Bestiary {
  species: Species[]
  minion: Species
  boss: Species
}

export interface RunState {
  version: number
  seed: number
  quick?: QuickConfig
  act: number
  act3Done?: boolean
  act3Vets?: Aspect[]
  step: number
  screen: Screen
  heroChoices?: HeroDef[]
  heroRoll?: number
  prepped?: boolean
  lineages?: number
  forcedAspects?: Aspect[]
  genesisRoll?: number
  heroName: Loc
  heroSprite: number
  aspects: Aspect[]
  maxHp: number
  hp: number
  deck: Card[]
  passives: Passive[]
  consumables: Consumable[]
  mutations: Mutation[]
  gold: number
  corruption: number
  archetypes: Aspect[]
  bestiary: Bestiary[]
  doors: Door[]
  currentDoor?: Door
  combat?: CombatState
  reward?: RewardState
  shop?: ShopItem[]
  event?: EventState
  actRepair?: number
  back?: Pick<RunState, "screen" | "reward" | "shop" | "event" | "currentDoor" | "act" | "step">
  arcade?: ArcadeState
  pick?: { purpose: PickPurpose; then: Screen; payload?: Card; shopIndex?: number }
  stats: RunStats
  uid: number
  unlocked: string[]
  knownEvents?: string[]
  newUnlocks: string[]
  craftAck?: string[]
  hue: number
  startedAt: number
  ended?: boolean
  deathCause?: Loc
  log?: import("./journal").LogEntry[]
  lastCombatLog?: CombatLogEntry[]
  depth?: number
  legacy?: Legacy
  cardTpls?: import("../gen/cards").TplDesc[]
  inventory?: import("./inventory").Inventory
  insight?: import("./unlocks").InsightBreakdown
}
