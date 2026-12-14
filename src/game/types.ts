import type { Hex } from "../engine/hex"

export type Lang = "fr" | "en"
export interface Loc {
  fr: string
  en: string
}

export const ALL_ASPECTS = ["void", "ember", "crystal", "entropy", "echo", "eye", "hunger", "forge", "tide", "sap", "blood", "thunder", "rust", "shadow", "choir", "moon", "chance", "aim", "rune", "quake", "frost"] as const

export const AUTO_KINDS = ["turret", "grapple", "repulsor", "aegis", "mender", "drone", "decoy", "clone", "salamander", "golem", "bramble", "spring", "coil", "shade", "singularity", "totem", "seismic"] as const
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

export interface Targeting {
  kind: TargetKind
  range?: number
  radius?: number
  minRange?: number
  needsEnemy?: boolean
  needsEmpty?: boolean
}

export type FlipFx = { k: "block" | "draw" | "energy" | "heal" | "move" | "empower"; n: number }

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
  | { k: "stoke"; n: number }
  | { k: "portal" }
  | { k: "impact"; n: number }
  | { k: "echo" }
  | { k: "replay" }
  | { k: "charm"; n: number }
  | { k: "feast" }
  | { k: "execute"; n: number }
  | { k: "move"; n: number }
  | { k: "voidify" }
  | { k: "ember" }
  | { k: "heal"; n: number }
  | { k: "selfdmg"; n: number }
  | { k: "corrupt"; n: number }
  | { k: "lifesteal" }
  | { k: "blockdmg" }
  | { k: "chain"; n: number }
  | { k: "reveal" }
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
  | { k: "decay"; n: number }
  | { k: "overclock"; n: number }
  | { k: "inferno"; x?: number }
  | { k: "flood" }
  | { k: "drown"; n: number }
  | { k: "undertow"; n: number }
  | { k: "sow" }
  | { k: "nurture"; n: number }
  | { k: "harvest"; n: number }
  | { k: "root" }
  | { k: "bleed"; n: number }
  | { k: "frenzy"; n: number }
  | { k: "transfuse" }
  | { k: "zap"; n: number }
  | { k: "static" }
  | { k: "overload"; x?: number }
  | { k: "discharge"; n: number }
  | { k: "acid"; n: number }
  | { k: "dissolve" }
  | { k: "vanish"; n: number }
  | { k: "ambush"; n: number }
  | { k: "resonance"; n: number }
  | { k: "chord"; n: number }
  | { k: "crescendo" }
  | { k: "warp" }
  | { k: "silence" }
  | { k: "silver"; n: number }
  | { k: "moontide"; n: number }
  | { k: "chill"; n: number }
  | { k: "icelance"; n: number }
  | { k: "eclipse" }
  | { k: "moonward"; n: number }
  | { k: "coin" }
  | { k: "flip"; heads: FlipFx; tails: FlipFx }
  | { k: "wheel" }
  | { k: "loaded" }
  | { k: "snipe"; n: number }
  | { k: "recoil"; n: number }
  | { k: "runefire"; n: number }
  | { k: "runewater"; n: number }
  | { k: "runeearth"; n: number }
  | { k: "runeair"; n: number }
  | { k: "bribe" }
  | { k: "wrath"; n: number }
  | { k: "mend"; n: number }
  | { k: "mark"; n: number }
  | { k: "trap" }
  | { k: "bomb" }
  | { k: "bulwark" }
  | { k: "tremor"; n: number }
  | { k: "aftershock"; n: number }
  | { k: "waltz"; n: number }
  | { k: "magnet"; n: number }
  | { k: "ricochet"; n: number }
  | { k: "dice"; n: number }
  | { k: "hunt"; n: number }
  | { k: "rewind" }
  | { k: "breach" }
  | { k: "syncopate" }
  | { k: "loot"; n: number }
  | { k: "salvage"; n: number }
  | { k: "arsenal"; n: number }
  | { k: "hoard"; n: number }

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
  ghost?: boolean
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
  | "ghostPlayed"
  | "charmed"
  | "pulse"

export type Scale = "energyLeft" | "movesLeft" | "handLeft" | "blockLeft" | "corruption10" | "missingHp10" | "gold25" | "enemies" | "allies"
export type RelicCond = "fullHp" | "lowHp"

export type RelicEffect =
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
  | { k: "feast"; n: number }
  | { k: "empower"; n: number }
  | { k: "storeEnergy"; n: number }
  | { k: "moves"; n: number }
  | { k: "nextDraw"; n: number }
  | { k: "gold"; n: number }
  | { k: "fractureRandom"; n: number }
  | { k: "afflict"; status: "burn" | "fracture" | "bleed" | "corrode" | "mark"; n: number }
  | { k: "stat"; stat: StatKey; n: number }

export interface Relic {
  uid: string
  name: Loc
  trigger: Trigger | "passive"
  aspect?: Aspect
  aspects?: Aspect[]
  every?: number
  scale?: Scale
  cond?: RelicCond
  effect: RelicEffect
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
export type Trait =
  | "shielded"
  | "veiled"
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
export const REACTION_IDS = ["electrocute", "steam", "wildfire", "prism", "cauterize", "collapse", "mine", "moltenglass", "mangrove", "stalker"] as const
export type ReactionId = (typeof REACTION_IDS)[number]
export type BossMech = "cores" | "mirror" | "back" | "cataclysm" | "devourer" | "clockmaker" | "swarm" | "runekeeper" | "tyrant" | "collector" | "lighthouse" | "twins"
export const BOSS_MECHS: BossMech[] = ["cores", "mirror", "back", "cataclysm", "devourer", "clockmaker", "swarm", "runekeeper", "tyrant", "collector", "lighthouse", "twins"]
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
  revealed?: boolean
  summonCd?: number
  phase2?: boolean
  stunGuard?: number
  fury?: number
  beam?: number
  mine?: boolean
  bleed?: number
  corrode?: number
  root?: number
  mark?: number
  chill?: number
  charm?: number
  planTurn?: number
  charge?: number
  ghost?: Hex
}

export type Terrain = "floor" | "void" | "rock" | "crystal" | "rift" | "ember" | "sanctum" | "water" | "seed" | "trap" | "bomb" | "star" | "pulsar"

export interface Cell {
  q: number
  r: number
  t: Terrain
  pair?: string
  hp?: number
  ck?: "dmg" | "heal" | "block"
  g?: number
  deco: number
}

export interface Legacy {
  name: Loc
  aspects: Aspect[]
  passive: Relic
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
  relics: Relic[]
}

export interface CombatLogEntry {
  turn: number
  enemy: boolean
  tone: "good" | "bad" | "info"
  text: Loc
}

export interface CombatState {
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
  turn: number
  cardsThisTurn: number
  rng: number
  resetAvailable: boolean
  bossIntro?: boolean
  snapshot: string | null
  phase: "player" | "won" | "lost"
  relicCounters: Record<string, number>
  uid: number
  damageTaken: number
  empower?: number
  spikes?: number
  charge?: number
  tempo?: number
  lastCost?: number
  moonOff?: number
  veil?: number
  lastSeen?: Hex
  bloodGuard?: number
  loaded?: boolean
  rerolled?: boolean
  runes?: string[]
  wrath?: number
  keepBlock?: boolean
  moveCount?: number
  storedEnergy?: number
  bonusDraw?: number
  feast?: number
  depth?: number
  perks?: Aspect[]
  storedMoves?: number
  turnPos?: Hex
  bossBurst?: number
  stolen?: { relic?: Relic; key?: import("./inventory").KeyId }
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
  accords?: string[]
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
  passive: Relic
  deck: Card[]
  consumable: Consumable | null
}

export interface ShopItem {
  kind: "card" | "relic" | "consumable" | "remove"
  price: number
  card?: Card
  relic?: Relic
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
  sell?: boolean
  sold?: number
}

export type PickPurpose = "upgrade" | "remove" | "duplicate" | "replace"

export interface RewardState {
  loot?: { res: Partial<Record<import("./inventory").ResourceId, number>>; keys: import("./inventory").KeyId[] }
  cards: Card[]
  relics: Relic[]
  gold: number
  goldTaken?: boolean
  relicTaken?: boolean
  cardTaken?: boolean
  consumable?: Consumable | null
  consumableTaken?: boolean
  slain?: { sp: Species; n: number }[]
  chest?: boolean
  chestTier?: 0 | 1 | 2 | 3 | 4
  relicsAll?: boolean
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
  turns: number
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
  step: number
  screen: Screen
  heroChoices?: HeroDef[]
  heroRoll?: number
  lineages?: number
  genesisRoll?: number
  heroName: Loc
  heroSprite: number
  aspects: Aspect[]
  maxHp: number
  hp: number
  deck: Card[]
  relics: Relic[]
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
  log?: import("./journal").LogEntry[]
  lastCombatLog?: CombatLogEntry[]
  depth?: number
  legacy?: Legacy
  cardTpls?: import("../gen/cards").TplDesc[]
  inventory?: import("./inventory").Inventory
  insight?: import("./unlocks").InsightBreakdown
}
