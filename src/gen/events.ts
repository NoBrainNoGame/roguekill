import { Rng } from "../engine/rng"
import type { EventChoice, EventState, Loc } from "../game/types"
import { cosmicName } from "./lexicon"
import { greedPrice, MAX_DECK } from "../game/balance"
import { KEYS, type KeyId } from "../game/inventory"

export interface EventTpl {
  id: string
  unlock?: string
  build: (rng: Rng, ctx: { hp: number; gold: number; deckSize: number; greedy?: boolean; banes?: number }) => { title: Loc; text: Loc; choices: EventChoice[] }
}

const leave = (): EventChoice => ({ id: "leave", label: { fr: "Partir", en: "Leave" }, hint: { fr: "Rien ne se passe.", en: "Nothing happens." } })

export const EVENT_TPLS: EventTpl[] = [
  {
    id: "altar",
    build: (rng, ctx) => {
      const god = cosmicName(rng, 3)
      return {
        title: { fr: `Autel de ${god}`, en: `Altar of ${god}` },
        text: {
          fr: `Une pierre noire suinte une lumière qui n'éclaire rien. ${god} demande un tribut.`,
          en: `A black stone oozes a light that illuminates nothing. ${god} demands tribute.`,
        },
        choices: [
          { id: "card", label: { fr: "Saigner (7 PV)", en: "Bleed (7 HP)" }, hint: { fr: "Choisir une carte rare.", en: "Pick a rare card." }, disabled: ctx.hp <= 7 },
          { id: "relic", label: { fr: "Se vider (14 PV)", en: "Empty yourself (14 HP)" }, hint: { fr: "Obtenir une relique.", en: "Gain a relic." }, disabled: ctx.hp <= 14 },
          leave(),
        ],
      }
    },
  },
  {
    id: "pool",
    build: (rng, ctx) => {
      const place = cosmicName(rng, 2)
      return {
        title: { fr: `Bassin de ${place}`, en: `Pool of ${place}` },
        text: {
          fr: "Des étoiles liquides tournent lentement. Ton reflet cligne des yeux avant toi.",
          en: "Liquid stars swirl slowly. Your reflection blinks before you do.",
        },
        choices: [
          { id: "drink", label: { fr: "Boire", en: "Drink" }, hint: { fr: "Soigne 10 PV, +4 corruption.", en: "Heal 10 HP, +4 corruption." } },
          { id: "bathe", label: { fr: "S'immerger", en: "Immerse" }, hint: { fr: "Une mutation aléatoire.", en: "A random mutation." } },
          { id: "purify", label: { fr: "Se purifier (20 éclats)", en: "Purify yourself (20 shards)" }, hint: { fr: "Retire une mutation néfaste et -3 corruption.", en: "Remove a harmful mutation and -3 corruption." }, disabled: !(ctx.banes ?? 0) || ctx.gold < greedPrice(ctx.greedy, 20) },
          leave(),
        ],
      }
    },
  },
  {
    id: "hermit",
    build: (rng, ctx) => {
      const who = cosmicName(rng, 2)
      return {
        title: { fr: `${who} l'Ermite`, en: `${who} the Hermit` },
        text: {
          fr: `${who} n'a plus de visage, seulement des mains. Elles veulent t'aider.`,
          en: `${who} has no face anymore, only hands. They want to help you.`,
        },
        choices: [
          { id: "remove", label: { fr: "Oublier", en: "Forget" }, hint: { fr: "Retirer une carte.", en: "Remove a card." }, disabled: ctx.deckSize <= 5 },
          { id: "upgrade", label: { fr: "Affûter", en: "Sharpen" }, hint: { fr: "Améliorer une carte au hasard.", en: "Upgrade a random card." } },
          leave(),
        ],
      }
    },
  },
  {
    id: "merchant",
    build: (rng, ctx) => {
      const who = cosmicName(rng, 2)
      return {
        title: { fr: `Le colporteur ${who}`, en: `${who} the Peddler` },
        text: {
          fr: "Une silhouette porte une montagne de bocaux. Chaque bocal contient un œil.",
          en: "A silhouette carries a mountain of jars. Each jar holds an eye.",
        },
        choices: [
          { id: "buy", label: { fr: "Acheter (40 éclats)", en: "Buy (40 shards)" }, hint: { fr: "Un consommable et une carte.", en: "A consumable and a card." }, disabled: ctx.gold < greedPrice(ctx.greedy, 40) },
          { id: "sell", label: { fr: "Vendre un souvenir", en: "Sell a memory" }, hint: { fr: "+45 éclats, +3 corruption.", en: "+45 shards, +3 corruption." } },
          leave(),
        ],
      }
    },
  },
  {
    id: "mirror",
    unlock: "event:more",
    build: (_rng, ctx) => ({
      title: { fr: "Miroir fêlé", en: "Cracked Mirror" },
      text: {
        fr: "Dans le verre, une autre version de toi tient une carte que tu possèdes déjà.",
        en: "In the glass, another you holds a card you already own.",
      },
      choices: [
        { id: "dup", label: { fr: "Prendre son double", en: "Take the copy" }, hint: { fr: "Dupliquer une carte.", en: "Duplicate a card." }, disabled: ctx.deckSize >= MAX_DECK },
        { id: "break", label: { fr: "Briser", en: "Shatter" }, hint: { fr: "+30 éclats, +3 corruption.", en: "+30 shards, +3 corruption." } },
        leave(),
      ],
    }),
  },
  {
    id: "statue",
    unlock: "event:more",
    build: (rng) => {
      const who = cosmicName(rng, 3)
      return {
        title: { fr: `Statue de ${who}`, en: `Statue of ${who}` },
        text: {
          fr: "La statue a ton visage. Elle tend la main, paume ouverte, pleine de chair vivante.",
          en: "The statue has your face. It holds out an open palm full of living flesh.",
        },
        choices: [
          { id: "graft", label: { fr: "Accepter la greffe", en: "Accept the graft" }, hint: { fr: "Une mutation (bonus et malus).", en: "A mutation (boon and bane)." } },
          { id: "pray", label: { fr: "Prier", en: "Pray" }, hint: { fr: "Soigne 6 PV.", en: "Heal 6 HP." } },
          leave(),
        ],
      }
    },
  },
  {
    id: "dice",
    build: (rng, ctx) => {
      const who = cosmicName(rng, 2)
      return {
        title: { fr: `${who} le Joueur`, en: `${who} the Gambler` },
        text: { fr: "Des dés taillés dans des dents roulent sur une pierre plate. « Une partie ? »", en: "Dice carved from teeth roll on a flat stone. \"A game?\"" },
        choices: [
          { id: "small", label: { fr: "Miser 25 éclats", en: "Bet 25 shards" }, hint: { fr: "55 % : +60 éclats. Sinon : perdus.", en: "55%: +60 shards. Otherwise: lost." }, disabled: ctx.gold < greedPrice(ctx.greedy, 25) },
          { id: "blood", label: { fr: "Miser ton sang (8 PV)", en: "Bet your blood (8 HP)" }, hint: { fr: "40 % : une relique. Sinon : rien.", en: "40%: a relic. Otherwise: nothing." }, disabled: ctx.hp <= 8 },
          leave(),
        ],
      }
    },
  },
  {
    id: "chest",
    build: () => ({
      title: { fr: "Coffre suintant", en: "Oozing Chest" },
      text: { fr: "Le coffre respire. Quelque chose cliquette à l'intérieur, ou quelqu'un.", en: "The chest breathes. Something rattles inside, or someone." },
      choices: [
        { id: "force", label: { fr: "Le forcer", en: "Force it" }, hint: { fr: "60 % : une relique rare. Sinon : -10 PV.", en: "60%: a rare relic. Otherwise: -10 HP." } },
        { id: "listen", label: { fr: "Écouter", en: "Listen" }, hint: { fr: "70 % : un consommable. Sinon : +3 corruption.", en: "70%: a consumable. Otherwise: +3 corruption." } },
        leave(),
      ],
    }),
  },
  {
    id: "forge",
    build: (_rng, ctx) => ({
      title: { fr: "Forge instable", en: "Unstable Forge" },
      text: { fr: "L'enclume chante une note trop aiguë. Les braises clignent comme des yeux.", en: "The anvil sings a note too high. The embers blink like eyes." },
      choices: [
        { id: "stoke", label: { fr: "Attiser", en: "Stoke" }, hint: { fr: "Améliore 2 cartes au hasard. 30 % : une autre carte se brise.", en: "Upgrade 2 random cards. 30%: another card breaks." }, disabled: ctx.deckSize <= 6 },
        { id: "cool", label: { fr: "Tremper la lame", en: "Quench the blade" }, hint: { fr: "Améliore 1 carte au hasard.", en: "Upgrade 1 random card." } },
        leave(),
      ],
    }),
  },
  {
    id: "oracle",
    build: (rng, ctx) => {
      const who = cosmicName(rng, 3)
      return {
        title: { fr: `L'oracle ${who}`, en: `The oracle ${who}` },
        text: { fr: "Ses orbites sont pleines d'étoiles. Elle connaît la réponse, mais pas forcément la tienne.", en: "Her sockets are full of stars. She knows the answer, though not necessarily yours." },
        choices: [
          { id: "ask", label: { fr: "Payer 20 éclats", en: "Pay 20 shards" }, hint: { fr: "50 % : +8 PV max. Sinon : +4 corruption.", en: "50%: +8 max HP. Otherwise: +4 corruption." }, disabled: ctx.gold < greedPrice(ctx.greedy, 20) },
          { id: "stare", label: { fr: "Soutenir son regard", en: "Hold her gaze" }, hint: { fr: "50 % : soin complet. Sinon : -6 PV.", en: "50%: full heal. Otherwise: -6 HP." } },
          leave(),
        ],
      }
    },
  },
  {
    id: "nest",
    build: () => ({
      title: { fr: "Nid palpitant", en: "Throbbing Nest" },
      text: { fr: "Des œufs translucides battent au même rythme que ton cœur.", en: "Translucent eggs beat in time with your heart." },
      choices: [
        { id: "crack", label: { fr: "Briser un œuf", en: "Crack an egg" }, hint: { fr: "65 % : un consommable et 20 éclats. Sinon : la mère attaque (-9 PV).", en: "65%: a consumable and 20 shards. Otherwise: the mother strikes (-9 HP)." } },
        { id: "eat", label: { fr: "En manger un", en: "Eat one" }, hint: { fr: "50 % : soigne 15 PV. Sinon : une mutation.", en: "50%: heal 15 HP. Otherwise: a mutation." } },
        leave(),
      ],
    }),
  },
  {
    id: "pilgrim",
    build: (rng) => {
      const who = cosmicName(rng, 2)
      return {
        title: { fr: `${who}, pèlerin blessé`, en: `${who}, wounded pilgrim` },
        text: { fr: "Il tient son ventre ouvert d'une main et sa besace de l'autre.", en: "He holds his open belly with one hand and his satchel with the other." },
        choices: [
          { id: "help", label: { fr: "Le soigner (6 PV)", en: "Tend him (6 HP)" }, hint: { fr: "70 % : une carte rare au choix. Sinon : il meurt quand même.", en: "70%: choose a rare card. Otherwise: he dies anyway." } },
          { id: "rob", label: { fr: "Le dépouiller", en: "Rob him" }, hint: { fr: "+40 éclats, +3 corruption. 40 % : il se défend (-7 PV).", en: "+40 shards, +3 corruption. 40%: he fights back (-7 HP)." } },
          leave(),
        ],
      }
    },
  },
]

EVENT_TPLS.push({
  id: "engraver",
  build: (rng, ctx) => {
    const who = cosmicName(rng, 2)
    return {
      title: { fr: `L'atelier de ${who}`, en: `${who}'s workshop` },
      text: {
        fr: `${who} grave des cartes dans la nuit. Il te tend un burin : « Dis-moi ce que tu veux, je le graverai. »`,
        en: `${who} engraves cards into the night. He hands you a chisel: "Tell me what you want, I will engrave it."`,
      },
      choices: [
        { id: "carve", label: { fr: "Graver une carte (30 éclats)", en: "Engrave a card (30 shards)" }, hint: { fr: "Compose ta propre carte rare, étape par étape.", en: "Compose your own rare card, step by step." }, disabled: ctx.gold < greedPrice(ctx.greedy, 30) || ctx.deckSize >= MAX_DECK },
        leave(),
      ],
    }
  },
})

const C = (id: string, fr: string, en: string, hfr: string, hen: string, disabled?: boolean): EventChoice => ({ id, label: { fr, en }, hint: { fr: hfr, en: hen }, ...(disabled ? { disabled } : {}) })

EVENT_TPLS.push(
  {
    id: "wreck",
    build: (rng, ctx) => {
      const who = cosmicName(rng, 2)
      return {
        title: { fr: `Carcasse de ${who}`, en: `Husk of ${who}` },
        text: {
          fr: `Un automate géant gît sur le flanc. Ses rouages tournent encore, lentement, comme s'il rêvait.`,
          en: `A giant automaton lies on its side. Its gears still turn, slowly, as if it were dreaming.`,
        },
        choices: [
          C("strip", "Le dépecer", "Strip it", "+4 Ferraille, +2 Cendre. 30 % : il se débat (-6 PV).", "+4 Scrap, +2 Ash. 30%: it thrashes (-6 HP)."),
          C("wake", "Le ranimer (25 éclats)", "Revive it (25 shards)", "Il améliore une carte de ton choix.", "It upgrades a card of your choice.", ctx.gold < greedPrice(ctx.greedy, 25)),
          leave(),
        ],
      }
    },
  },
  {
    id: "ossuary",
    build: (_rng, ctx) => ({
      title: { fr: "Ossuaire chantant", en: "Singing Ossuary" },
      text: {
        fr: "Des milliers de crânes fredonnent la même note. Certains connaissent les paroles de tes cartes.",
        en: "Thousands of skulls hum the same note. Some of them know the words of your cards.",
      },
      choices: [
        C("dig", "Fouiller", "Dig", "+5 Os, +2 corruption.", "+5 Bone, +2 corruption."),
        C("sing", "Chanter avec eux", "Sing along", "Oublie une carte et soigne 5 PV.", "Forget a card and heal 5 HP.", ctx.deckSize <= 5),
        leave(),
      ],
    }),
  },
  {
    id: "comet",
    build: (rng) => {
      const who = cosmicName(rng, 2)
      return {
        title: { fr: `La comète ${who}`, en: `The comet ${who}` },
        text: {
          fr: "Une comète agonise au ras du sol. Sa queue s'effiloche en poussière tiède.",
          en: "A comet lies dying just above the ground. Its tail frays into warm dust.",
        },
        choices: [
          C("catch", "Recueillir la poussière", "Gather the dust", "+4 Poussière stellaire, soigne 8 PV.", "+4 Stardust, heal 8 HP."),
          C("ride", "S'accrocher à elle", "Hold on to it", "50 % : choisis une carte épique. Sinon : -10 PV.", "50%: pick an epic card. Otherwise: -10 HP."),
          leave(),
        ],
      }
    },
  },
  {
    id: "library",
    build: () => ({
      title: { fr: "Bibliothèque engloutie", en: "Sunken Library" },
      text: {
        fr: "Les livres flottent entre les étagères. Leurs pages s'ouvrent quand tu passes, avides d'être lues.",
        en: "Books float between the shelves. Their pages open as you pass, hungry to be read.",
      },
      choices: [
        C("read", "Lire", "Read", "Améliore une carte de ton choix. +2 corruption.", "Upgrade a card of your choice. +2 corruption."),
        C("burn", "Faire un feu", "Make a fire", "Soigne 12 PV, +3 Cendre.", "Heal 12 HP, +3 Ash."),
        leave(),
      ],
    }),
  },
  {
    id: "well",
    build: (_rng, ctx) => ({
      title: { fr: "Puits sans fond", en: "Bottomless Well" },
      text: {
        fr: "Tu lâches un caillou. Longtemps après, quelque chose le renvoie.",
        en: "You drop a pebble. Long after, something throws it back.",
      },
      choices: [
        C("coin", "Jeter 15 éclats", "Throw 15 shards", "50 % : le puits te rend un objet fabricable.", "50%: the well returns a craftable item.", ctx.gold < greedPrice(ctx.greedy, 15)),
        C("descend", "Descendre", "Climb down", "60 % : des ressources variées. Sinon : -9 PV.", "60%: assorted resources. Otherwise: -9 HP."),
        leave(),
      ],
    }),
  },
  {
    id: "butcher",
    build: (rng, ctx) => {
      const who = cosmicName(rng, 2)
      return {
        title: { fr: `${who}, boucher d'étoiles`, en: `${who}, star butcher` },
        text: {
          fr: `${who} découpe une créature que tu ne sais pas nommer. Il jauge ta carcasse d'un œil expert.`,
          en: `${who} carves a creature you cannot name. He sizes up your carcass with an expert eye.`,
        },
        choices: [
          C("sell", "Vendre un morceau (8 PV)", "Sell a cut (8 HP)", "+55 éclats.", "+55 shards.", ctx.hp <= 8),
          C("buy", "Acheter des abats (30 éclats)", "Buy offal (30 shards)", "+3 Ichor, +3 Os, soigne 10 PV.", "+3 Ichor, +3 Bone, heal 10 HP.", ctx.gold < greedPrice(ctx.greedy, 30)),
          C("excise", "Exciser une mutation (8 PV)", "Excise a mutation (8 HP)", "Il tranche une mutation néfaste.", "He carves out a harmful mutation.", !(ctx.banes ?? 0) || ctx.hp <= 8),
          leave(),
        ],
      }
    },
  },
  {
    id: "clock",
    build: () => ({
      title: { fr: "Horloge arrêtée", en: "Stopped Clock" },
      text: {
        fr: "Une horloge haute comme une tour. Son balancier est figé à mi-course, au-dessus de ta tête.",
        en: "A clock as tall as a tower. Its pendulum hangs frozen mid-swing, right above your head.",
      },
      choices: [
        C("wind", "Remonter le temps", "Wind back time", "Soin complet, +5 corruption.", "Full heal, +5 corruption."),
        C("gear", "Arracher un rouage", "Tear out a gear", "45 % : une relique rare. Sinon : le balancier frappe (-8 PV).", "45%: a rare relic. Otherwise: the pendulum strikes (-8 HP)."),
        leave(),
      ],
    }),
  },
  {
    id: "garden",
    build: () => ({
      title: { fr: "Jardin de verre", en: "Glass Garden" },
      text: {
        fr: "Des fleurs de verre poussent dans le vide. Elles tintent quand tu respires.",
        en: "Glass flowers grow out of the void. They chime when you breathe.",
      },
      choices: [
        C("pick", "Cueillir une fleur", "Pick a flower", "Un consommable. 35 % : tu te coupes (-5 PV).", "A consumable. 35%: you cut yourself (-5 HP)."),
        C("rest", "S'allonger parmi elles", "Lie down among them", "Soigne 15 PV. 30 % : une mutation.", "Heal 15 HP. 30%: a mutation."),
        leave(),
      ],
    }),
  },
  {
    id: "surgeon",
    build: (rng, ctx) => {
      const who = cosmicName(rng, 2)
      const hasBane = (ctx.banes ?? 0) > 0
      return {
        title: { fr: `${who}, l'Écorcheur blanc`, en: `${who}, the Pale Surgeon` },
        text: {
          fr: `Dans une salle de marbre pâle, des scalpels flottent en cercle autour d'une table vide. ${who} essuie ses gants sans mains.`,
          en: `In a room of pale marble, scalpels hover in a circle around an empty table. ${who} wipes gloves with no hands.`,
        },
        choices: [
          C("operate", "Opérer (25 éclats)", "Operate (25 shards)", "Retire une mutation néfaste (ou le malus d'une mutation).", "Remove a harmful mutation (or a mutation's bane).", !hasBane || ctx.gold < greedPrice(ctx.greedy, 25)),
          C("purge", "Purge totale (12 PV)", "Full purge (12 HP)", "Retire toutes tes mutations néfastes et -5 corruption.", "Remove all your harmful mutations and -5 corruption.", !hasBane || ctx.hp <= 12),
          C("rest", "S'allonger sur la table", "Lie on the table", hasBane ? "Soigne 12 PV." : "Soigne 12 PV et +4 PV max.", hasBane ? "Heal 12 HP." : "Heal 12 HP and +4 max HP."),
          leave(),
        ],
      }
    },
  },
  {
    id: "spring",
    build: (_rng, ctx) => ({
      title: { fr: "Source d'oubli", en: "Spring of Oblivion" },
      text: {
        fr: "Une eau si claire qu'elle efface le reflet de ce qu'elle touche. Les cicatrices y disparaissent avant la peau.",
        en: "Water so clear it erases the reflection of whatever it touches. Scars vanish in it before the skin does.",
      },
      choices: [
        C("wash", "Se laver", "Wash yourself", "Retire une mutation néfaste et -4 corruption.", "Remove a harmful mutation and -4 corruption.", !(ctx.banes ?? 0)),
        C("drink", "Boire à pleines mains", "Drink deeply", "Soigne 14 PV et -3 corruption.", "Heal 14 HP and -3 corruption."),
        leave(),
      ],
    }),
  },
)

export const RIFT_EVENT: EventTpl = {
  id: "rift",
  build: () => ({
    title: { fr: "Trou de ver instable", en: "Unstable Wormhole" },
    text: {
      fr: "L'espace se plie comme du papier mouillé. Quelque chose brille de l'autre côté.",
      en: "Space folds like wet paper. Something glimmers on the other side.",
    },
    choices: [
      { id: "enter", label: { fr: "Plonger", en: "Dive in" }, hint: { fr: "50 % : relique épique. Sinon : -12 PV.", en: "50%: epic relic. Otherwise: -12 HP." } },
      { id: "reach", label: { fr: "Tendre le bras", en: "Reach in" }, hint: { fr: "Une carte épique, +6 corruption.", en: "An epic card, +6 corruption." } },
      leave(),
    ],
  }),
}

const ARCADE_INFO: Record<string, { title: (n: string) => Loc; text: (n: string) => Loc; act: Loc; hint: Loc }> = {
  invaders: {
    title: (n) => ({ fr: `La Brèche de ${n}`, en: `The Rift of ${n}` }),
    text: (n) => ({
      fr: `Le ciel se déchire au-dessus de toi. Par la plaie, des rangées de créatures descendent en crachant le feu du vide. Si la brèche reste ouverte, ${n} déversera toute sa horde sur ta route.`,
      en: `The sky tears open above you. Through the wound, rows of creatures march down, spitting void fire. If the rift stays open, ${n} will pour its whole horde onto your path.`,
    }),
    act: { fr: "Repousser la horde", en: "Repel the horde" },
    hint: { fr: "Plus tu en abats, plus le butin est riche. Chaque blessure : une mutation néfaste.", en: "The more you slay, the richer the spoils. Each wound: a harmful mutation." },
  },
  maze: {
    title: (n) => ({ fr: `Les Galeries de ${n}`, en: `The Galleries of ${n}` }),
    text: (n) => ({
      fr: `Un dédale de pierre noire s'enfonce sous tes pieds. Des éclats de vide luisent à chaque détour, et les chasseurs aveugles de ${n} patrouillent les couloirs à l'odeur.`,
      en: `A maze of black stone sinks beneath your feet. Void shards glow at every turn, and the blind hunters of ${n} patrol the corridors by scent.`,
    }),
    act: { fr: "Récolter les éclats", en: "Gather the shards" },
    hint: { fr: "Plus tu en récoltes, plus le butin est riche. Chaque blessure : une mutation néfaste.", en: "The more you gather, the richer the spoils. Each wound: a harmful mutation." },
  },
  bomber: {
    title: (n) => ({ fr: `L'Arène de ${n}`, en: `The Arena of ${n}` }),
    text: (n) => ({
      fr: `Des piliers fendus, des carcasses de coffres, et des créatures qui tournent en rond. Une force gronde dans tes paumes : assez de force pour faire sauter l'arène de ${n} pierre par pierre.`,
      en: `Cracked pillars, husks of chests, and creatures pacing in circles. Power rumbles in your palms: enough force to blow ${n}'s arena apart stone by stone.`,
    }),
    act: { fr: "Faire place nette", en: "Clear the arena" },
    hint: { fr: "Plus tu en abats, plus le butin est riche. Chaque blessure : une mutation néfaste.", en: "The more you slay, the richer the spoils. Each wound: a harmful mutation." },
  },
  rocks: {
    title: (n) => ({ fr: `La Dérive de ${n}`, en: `The Drift of ${n}` }),
    text: (n) => ({
      fr: `Des créatures pétrifiées flottent dans le vide, arrachées au monde par ${n}. Chaque coup les fend en morceaux plus petits, qui foncent sur toi.`,
      en: `Petrified creatures float in the void, torn from the world by ${n}. Every blow splits them into smaller pieces that rush at you.`,
    }),
    act: { fr: "Fendre la dérive", en: "Split the drift" },
    hint: { fr: "Plus tu en brises, plus le butin est riche. Chaque blessure : une mutation néfaste.", en: "The more you shatter, the richer the spoils. Each wound: a harmful mutation." },
  },
}

const arcadeTpl = (kind: string): EventTpl => ({
  id: `arcade_${kind}`,
  build: (rng) => {
    const a = ARCADE_INFO[kind]
    const who = cosmicName(rng, 2)
    return {
      title: a.title(who),
      text: a.text(who),
      choices: [{ id: "play", label: a.act, hint: a.hint }, leave()],
    }
  },
})

EVENT_TPLS.push(...["invaders", "maze", "bomber", "rocks"].map(arcadeTpl))

EVENT_TPLS.push({
  id: "fence",
  build: (rng) => {
    const who = cosmicName(rng, 2)
    return {
      title: { fr: `L'étal de ${who}`, en: `${who}'s stall` },
      text: {
        fr: `${who} déroule une couverture mitée entre deux astres morts. « Je rachète tout. Cartes, babioles, fioles. Sans poser de questions. »`,
        en: `${who} unrolls a moth-eaten blanket between two dead stars. "I buy everything. Cards, trinkets, vials. No questions asked."`,
      },
      choices: [C("open", "Vendre", "Sell", "Revends cartes, objets et consommables contre des éclats.", "Sell cards, items and consumables for shards."), leave()],
    }
  },
})

const K = (id: string, need: KeyId, fr: string, en: string, hfr: string, hen: string) => ({ id, need, label: { fr, en }, hint: { fr: hfr, en: hen } })

export const KEY_CHOICES: Record<string, { id: string; need: KeyId; label: Loc; hint: Loc }[]> = {
  altar: [K("seal", "seal", "Poser le sceau", "Lay the seal", "Une relique épique, sans payer de sang. Le sceau est consommé.", "An epic relic, no blood paid. The seal is used up.")],
  pool: [K("fill", "vial", "Remplir la fiole", "Fill the vial", "2 consommables et +10 PV. La fiole est consommée.", "2 consumables and +10 HP. The vial is used up.")],
  hermit: [K("heart", "heart", "Offrir le cœur d'ichor", "Offer the ichor heart", "Améliore 3 cartes et +6 PV max. Le cœur est consommé.", "Upgrade 3 cards and +6 max HP. The heart is used up.")],
  merchant: [K("trade", "heart", "Troquer le cœur d'ichor", "Trade the ichor heart", "+90 éclats et un consommable. Le cœur est consommé.", "+90 shards and a consumable. The heart is used up.")],
  mirror: [K("light", "lantern", "Éclairer le reflet", "Light the reflection", "Choisis une carte épique. La lanterne reste.", "Pick an epic card. The lantern stays.")],
  statue: [K("mask", "mask", "Porter le masque d'os", "Wear the bone mask", "Une relique rare et +6 PV. Le masque reste.", "A rare relic and +6 HP. The mask stays.")],
  dice: [K("loaded", "die", "Jouer le dé pipé", "Play the loaded die", "Gagne à coup sûr : +80 éclats et une relique.", "Sure win: +80 shards and a relic.")],
  chest: [K("unlock", "key", "Ouvrir avec la clé", "Open with the key", "Une relique rare et un consommable. La clé est consommée.", "A rare relic and a consumable. The key is used up.")],
  forge: [K("seal", "seal", "Graver le sceau", "Engrave the seal", "Améliore 4 cartes. Le sceau est consommé.", "Upgrade 4 cards. The seal is used up.")],
  oracle: [K("lantern", "lantern", "Éclairer son visage", "Light her face", "+8 PV max et soin complet. La lanterne reste.", "+8 max HP and a full heal. The lantern stays.")],
  nest: [K("yolk", "vial", "Recueillir le jaune", "Collect the yolk", "2 consommables. La fiole est consommée.", "2 consumables. The vial is used up.")],
  pilgrim: [K("kin", "mask", "Lui montrer le masque", "Show him the mask", "Il te confie une carte épique au choix. Le masque reste.", "He entrusts you with an epic card of your choice. The mask stays.")],
  engraver: [K("master", "chisel", "Gravure de maître", "Master engraving", "Compose une carte épique, gratuitement. Le burin reste.", "Compose an epic card, for free. The chisel stays.")],
  wreck: [K("core", "chisel", "Dégager son noyau", "Carve out its core", "+6 Ferraille et une relique rare. Le burin reste.", "+6 Scrap and a rare relic. The chisel stays.")],
  ossuary: [K("choir", "mask", "Rejoindre le chœur", "Join the choir", "+6 PV max et +4 Os. Le masque reste.", "+6 max HP and +4 Bone. The mask stays.")],
  library: [K("lamp", "lantern", "Lire à la lanterne", "Read by lantern light", "Améliore une carte de ton choix et choisis une carte rare. La lanterne reste.", "Upgrade a card of your choice and pick a rare card. The lantern stays.")],
  butcher: [K("heart", "heart", "Lui vendre le cœur d'ichor", "Sell him the ichor heart", "+120 éclats. Le cœur est consommé.", "+120 shards. The heart is used up.")],
  clock: [K("die", "die", "Parier sur l'heure", "Bet on the hour", "Une relique rare, sans risque. Le dé reste.", "A rare relic, no risk. The die stays.")],
  surgeon: [K("distill", "vial", "Distiller la chair", "Distill the flesh", "Retire toutes tes mutations néfastes et gagne une mutation bénéfique. La fiole est consommée.", "Remove all harmful mutations and gain a beneficial mutation. The vial is used up.")],
  spring: [K("probe", "lantern", "Sonder le fond", "Probe the depths", "Retire toutes tes mutations néfastes et soigne 10 PV. La lanterne reste.", "Remove all harmful mutations and heal 10 HP. The lantern stays.")],
  rift: [K("compass", "compass", "Suivre la boussole", "Follow the compass", "Une relique épique, sans risque. La boussole reste.", "An epic relic, no risk. The compass stays.")],
}

export function keyEventFor(tplId: string | undefined, keys: string[]): KeyId | null {
  if (!tplId) return null
  return (KEY_CHOICES[tplId] ?? []).find((k) => keys.includes(k.need))?.need ?? null
}

const CLEANSE_EVENTS = new Set(["surgeon", "spring", "pool", "butcher"])

export function pickEventTpl(rng: Rng, unlocked: string[], keys: string[], banes = 0): string {
  const pool = EVENT_TPLS.filter((e) => !e.unlock || unlocked.includes(e.unlock))
  return rng.weighted(
    pool.map((e) => {
      let w = keyEventFor(e.id, keys) ? 1.5 : e.id.startsWith("arcade_") ? 0.6 : 1
      if (banes > 0 && CLEANSE_EVENTS.has(e.id)) w *= 1.7
      return [e.id, w] as [string, number]
    }),
  )
}

const UNFAVORABLE = new Set(["forge:stoke", "pilgrim:rob", "wreck:strip", "garden:pick", "garden:rest"])

function luckyHint(h: Loc, favorable: boolean): Loc {
  const adj = (n: string) => String(Math.round(100 * (favorable ? Math.min(0.95, +n / 100 + 0.2) : Math.max(0, +n / 100 - 0.2))))
  return { fr: h.fr.replace(/(\d+) %/g, (_, n) => `${adj(n)} %`), en: h.en.replace(/(\d+)%/g, (_, n) => `${adj(n)}%`) }
}

export function generateEvent(rng: Rng, unlocked: string[], ctx: { hp: number; gold: number; deckSize: number; keys?: string[]; lucky?: boolean; greedy?: boolean; banes?: number }, forceRift = false, tplId?: string): EventState {
  const pool = EVENT_TPLS.filter((e) => !e.unlock || unlocked.includes(e.unlock))
  const tpl = forceRift ? RIFT_EVENT : (tplId && pool.find((e) => e.id === tplId)) || rng.pick(pool)
  const seed = Math.floor(rng.next() * 2 ** 31)
  const built = tpl.build(rng, ctx)
  const extra = (KEY_CHOICES[tpl.id] ?? []).map((k) => {
    const has = (ctx.keys ?? []).includes(k.need)
    return { ...k, hint: has ? k.hint : { fr: `Requiert : ${KEYS[k.need].name.fr}. ${k.hint.fr}`, en: `Requires: ${KEYS[k.need].name.en}. ${k.hint.en}` }, disabled: !has }
  })
  const li = built.choices.findIndex((c) => c.id === "leave")
  if (extra.length) built.choices.splice(li < 0 ? built.choices.length : li, 0, ...extra)
  if (ctx.greedy) built.choices = built.choices.map((c) => ({ ...c, label: { fr: c.label.fr.replace(/(\d+) éclats/g, (_, n) => `${greedPrice(true, +n)} éclats`), en: c.label.en.replace(/(\d+) shards/g, (_, n) => `${greedPrice(true, +n)} shards`) } }))
  if (ctx.lucky) built.choices = built.choices.map((c) => (c.hint ? { ...c, hint: luckyHint(c.hint, !UNFAVORABLE.has(`${tpl.id}:${c.id}`)) } : c))
  return { tpl: tpl.id, seed, ...built }
}
