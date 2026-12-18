import { Rng } from "../engine/rng"
import type { EventChoice, EventState, Loc } from "../game/types"
import { cosmicName } from "./lexicon"
import { greedPrice, MAX_DECK } from "../game/balance"
import { KEYS, type KeyId } from "../game/inventory"

export interface EventTpl {
  id: string
  unlock?: string
  final?: boolean
  build: (rng: Rng, ctx: { hp: number; gold: number; deckSize: number; greedy?: boolean; banes?: number }) => { title: Loc; text: Loc; choices: EventChoice[] }
}

const leave = (): EventChoice => ({ id: "leave", label: { fr: "Partir", en: "Leave" }, hint: { fr: "Rien ne se passe.", en: "Nothing happens." } })

export const EVENT_TPLS: EventTpl[] = [
  {
    id: "throne",
    final: true,
    build: () => ({
      title: { fr: "Le trône du Souverain", en: "The Sovereign's throne" },
      text: { fr: "Au bout du vide, un trône taillé dans une étoile morte. Personne n'y est assis. Pas encore.", en: "At the end of the void, a throne carved from a dead star. No one sits on it. Not yet." },
      choices: [
        { id: "sit", label: { fr: "T'asseoir", en: "Sit" }, hint: { fr: "Améliore 3 cartes au hasard. +6 corruption.", en: "Upgrade 3 random cards. +6 corruption." } },
        { id: "kneel", label: { fr: "T'agenouiller", en: "Kneel" }, hint: { fr: "Réparation complète et +6 PV max.", en: "Full repair and +6 max HP." } },
        leave(),
      ],
    }),
  },
  {
    id: "nursery",
    final: true,
    build: (_rng, ctx) => ({
      title: { fr: "Pouponnière d'étoiles", en: "Star nursery" },
      text: { fr: "Des proto-étoiles flottent dans un nuage tiède. Elles se tournent vers toi comme des fleurs.", en: "Proto-stars drift in a warm cloud. They turn toward you like flowers." },
      choices: [
        { id: "harvest", label: { fr: "En cueillir une", en: "Pick one" }, hint: { fr: "-10 PV. Gagne un passif épique.", en: "-10 HP. Gain an epic passive." }, disabled: ctx.hp <= 10 },
        { id: "bless", label: { fr: "Les écouter", en: "Listen to them" }, hint: { fr: "Choisis une carte parmi 3 cartes épiques.", en: "Choose one of 3 epic cards." } },
        leave(),
      ],
    }),
  },
  {
    id: "altar",
    build: (rng, ctx) => {
      const god = cosmicName(rng, 3)
      return {
        title: { fr: `Monolithe de ${god}`, en: `Monolith of ${god}` },
        text: {
          fr: `Un monolithe xéno suinte une lumière qui n'éclaire rien. ${god}, entité endormie entre les étoiles, exige un tribut organique.`,
          en: `A xeno monolith oozes a light that illuminates nothing. ${god}, an entity asleep between the stars, demands organic tribute.`,
        },
        choices: [
          { id: "card", label: { fr: "Saigner (7 PV)", en: "Bleed (7 HP)" }, hint: { fr: "Choisir une carte rare.", en: "Pick a rare card." }, disabled: ctx.hp <= 7 },
          { id: "passive", label: { fr: "Don total (14 PV)", en: "Full offering (14 HP)" }, hint: { fr: "Obtenir un passif.", en: "Gain a passive." }, disabled: ctx.hp <= 14 },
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
        title: { fr: `Cuve de ${place}`, en: `Vat of ${place}` },
        text: {
          fr: "Dans une cuve de stase fêlée, des nanites tournent lentement comme des étoiles liquides. Ton reflet cligne des yeux avant toi.",
          en: "In a cracked stasis vat, nanites swirl slowly like liquid stars. Your reflection blinks before you do.",
        },
        choices: [
          { id: "drink", label: { fr: "Boire", en: "Drink" }, hint: { fr: "Répare 10 PV, +4 corruption.", en: "Repair 10 HP, +4 corruption." } },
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
        title: { fr: `${who}, IA déchue`, en: `${who}, the Fallen AI` },
        text: {
          fr: `${who} n'a plus de corps, seulement des bras mécaniques greffés à l'épave. Ils veulent t'aider.`,
          en: `${who} has no body anymore, only mechanical arms grafted to the wreck. They want to help you.`,
        },
        choices: [
          { id: "remove", label: { fr: "Effacer", en: "Erase" }, hint: { fr: "Retirer une carte.", en: "Remove a card." }, disabled: ctx.deckSize <= 5 },
          { id: "upgrade", label: { fr: "Recalibrer", en: "Recalibrate" }, hint: { fr: "Améliorer une carte au hasard.", en: "Upgrade a random card." } },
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
        title: { fr: `Le contrebandier ${who}`, en: `${who} the Smuggler` },
        text: {
          fr: "Une soute éventrée déborde de bocaux cryogéniques. Chaque bocal contient un œil alien.",
          en: "A gutted cargo hold overflows with cryo jars. Each jar holds an alien eye.",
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
      title: { fr: "Hologramme corrompu", en: "Corrupted Hologram" },
      text: {
        fr: "Dans le faisceau qui grésille, une autre version de toi tient une carte que tu possèdes déjà.",
        en: "In the crackling beam, another you holds a card you already own.",
      },
      choices: [
        { id: "dup", label: { fr: "Prendre son double", en: "Take the copy" }, hint: { fr: "Dupliquer une carte.", en: "Duplicate a card." }, disabled: ctx.deckSize >= MAX_DECK },
        { id: "break", label: { fr: "Briser l'émetteur", en: "Smash the emitter" }, hint: { fr: "+30 éclats, +3 corruption.", en: "+30 shards, +3 corruption." } },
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
        title: { fr: `Cuve de clonage de ${who}`, en: `${who}'s Cloning Tank` },
        text: {
          fr: "Le clone dans la cuve a ton visage. Il tend la main, paume ouverte, pleine de chair synthétique.",
          en: "The clone in the tank has your face. It holds out an open palm full of synthetic flesh.",
        },
        choices: [
          { id: "graft", label: { fr: "Accepter la greffe", en: "Accept the graft" }, hint: { fr: "Une mutation (bonus et malus).", en: "A mutation (boon and bane)." } },
          { id: "pray", label: { fr: "Se reposer contre la vitre", en: "Rest against the glass" }, hint: { fr: "Répare 6 PV.", en: "Repair 6 HP." } },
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
        title: { fr: `${who} le Parieur`, en: `${who} the Gambler` },
        text: { fr: "Des dés taillés dans des crocs xénos roulent sur une caisse de munitions. « Une partie, soldat ? »", en: "Dice carved from xeno fangs roll on an ammo crate. \"A game, soldier?\"" },
        choices: [
          { id: "small", label: { fr: "Miser 25 éclats", en: "Bet 25 shards" }, hint: { fr: "55 % : +60 éclats. Sinon : perdus.", en: "55%: +60 shards. Otherwise: lost." }, disabled: ctx.gold < greedPrice(ctx.greedy, 25) },
          { id: "blood", label: { fr: "Miser ton sang (8 PV)", en: "Bet your blood (8 HP)" }, hint: { fr: "40 % : un passif. Sinon : rien.", en: "40%: a passive. Otherwise: nothing." }, disabled: ctx.hp <= 8 },
          leave(),
        ],
      }
    },
  },
  {
    id: "chest",
    build: () => ({
      title: { fr: "Conteneur suintant", en: "Oozing Container" },
      text: { fr: "Un conteneur militaire scellé respire. Quelque chose cliquette à l'intérieur, ou quelqu'un.", en: "A sealed military container breathes. Something rattles inside, or someone." },
      choices: [
        { id: "force", label: { fr: "Le forcer", en: "Force it" }, hint: { fr: "60 % : un passif rare. Sinon : -10 PV.", en: "60%: a rare passive. Otherwise: -10 HP." } },
        { id: "listen", label: { fr: "Écouter", en: "Listen" }, hint: { fr: "70 % : un consommable. Sinon : +3 corruption.", en: "70%: a consumable. Otherwise: +3 corruption." } },
        leave(),
      ],
    }),
  },
  {
    id: "forge",
    build: (_rng, ctx) => ({
      title: { fr: "Forge à plasma instable", en: "Unstable Plasma Forge" },
      text: { fr: "L'enclume magnétique chante une note trop aiguë. Les bobines rougeoient et clignent comme des yeux.", en: "The magnetic anvil sings a note too high. The coils glow and blink like eyes." },
      choices: [
        { id: "stoke", label: { fr: "Surcharger", en: "Overload" }, hint: { fr: "Améliore 2 cartes au hasard. 30 % : une autre carte se brise.", en: "Upgrade 2 random cards. 30%: another card breaks." }, disabled: ctx.deckSize <= 6 },
        { id: "cool", label: { fr: "Refroidir à l'azote", en: "Nitrogen quench" }, hint: { fr: "Améliore 1 carte au hasard.", en: "Upgrade 1 random card." } },
        leave(),
      ],
    }),
  },
  {
    id: "oracle",
    build: (rng, ctx) => {
      const who = cosmicName(rng, 3)
      return {
        title: { fr: `L'IA oracle ${who}`, en: `The oracle AI ${who}` },
        text: { fr: "Ses lentilles sont pleines d'étoiles. Elle a calculé la réponse, mais pas forcément la tienne.", en: "Her lenses are full of stars. She has computed the answer, though not necessarily yours." },
        choices: [
          { id: "ask", label: { fr: "Payer 20 éclats", en: "Pay 20 shards" }, hint: { fr: "50 % : +8 PV max. Sinon : +4 corruption.", en: "50%: +8 max HP. Otherwise: +4 corruption." }, disabled: ctx.gold < greedPrice(ctx.greedy, 20) },
          { id: "stare", label: { fr: "Soutenir son regard", en: "Hold her gaze" }, hint: { fr: "50 % : réparation complète. Sinon : -6 PV.", en: "50%: full repair. Otherwise: -6 HP." } },
          leave(),
        ],
      }
    },
  },
  {
    id: "nest",
    build: () => ({
      title: { fr: "Couvée xéno", en: "Xeno Brood" },
      text: { fr: "Les œufs translucides d'une ruche alien battent au même rythme que ton cœur.", en: "The translucent eggs of an alien hive beat in time with your heart." },
      choices: [
        { id: "crack", label: { fr: "Briser un œuf", en: "Crack an egg" }, hint: { fr: "65 % : un consommable et 20 éclats. Sinon : la reine attaque (-9 PV).", en: "65%: a consumable and 20 shards. Otherwise: the queen strikes (-9 HP)." } },
        { id: "eat", label: { fr: "En manger un", en: "Eat one" }, hint: { fr: "50 % : répare 15 PV. Sinon : une mutation.", en: "50%: repair 15 HP. Otherwise: a mutation." } },
        leave(),
      ],
    }),
  },
  {
    id: "pilgrim",
    build: (rng) => {
      const who = cosmicName(rng, 2)
      return {
        title: { fr: `${who}, soldat blessé`, en: `${who}, wounded trooper` },
        text: { fr: "Dernier survivant de son escouade, il tient son ventre ouvert d'une main et son paquetage de l'autre.", en: "Last survivor of his squad, he holds his open belly with one hand and his pack with the other." },
        choices: [
          { id: "help", label: { fr: "Le réparer (6 PV)", en: "Tend him (6 HP)" }, hint: { fr: "70 % : une carte rare au choix. Sinon : il succombe quand même.", en: "70%: choose a rare card. Otherwise: he dies anyway." } },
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
        fr: `${who} grave des cartes au laser dans la pénombre d'une station. Il te tend son outil : « Dis-moi ce que tu veux, je le graverai. »`,
        en: `${who} laser-etches cards in the gloom of a station. He hands you his tool: "Tell me what you want, I will engrave it."`,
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
        title: { fr: `Épave du mécha ${who}`, en: `Wreck of the mech ${who}` },
        text: {
          fr: `Un mécha de guerre géant gît sur le flanc. Ses servos tournent encore, lentement, comme s'il rêvait de batailles.`,
          en: `A giant war mech lies on its side. Its servos still turn, slowly, as if it were dreaming of battles.`,
        },
        choices: [
          C("strip", "Le désosser", "Strip it", "+4 Ferraille, +2 Scorie. 30 % : il se débat (-6 PV).", "+4 Scrap, +2 Slag. 30%: it thrashes (-6 HP)."),
          C("wake", "Le réamorcer (25 éclats)", "Reboot it (25 shards)", "Il améliore une carte de ton choix.", "It upgrades a card of your choice.", ctx.gold < greedPrice(ctx.greedy, 25)),
          leave(),
        ],
      }
    },
  },
  {
    id: "ossuary",
    build: (_rng, ctx) => ({
      title: { fr: "Charnier chantant", en: "Singing Boneyard" },
      text: {
        fr: "Des milliers de crânes aliens, restes d'une ruche exterminée, fredonnent la même fréquence. Certains connaissent les paroles de tes cartes.",
        en: "Thousands of alien skulls, remains of an exterminated hive, hum the same frequency. Some of them know the words of your cards.",
      },
      choices: [
        C("dig", "Fouiller", "Dig", "+5 Chitine, +2 corruption.", "+5 Chitin, +2 corruption."),
        C("sing", "Chanter avec eux", "Sing along", "Oublie une carte et répare 5 PV.", "Forget a card and repair 5 HP.", ctx.deckSize <= 5),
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
          fr: "Une comète abattue agonise au ras du sol. Sa queue s'effiloche en poussière tiède et radioactive.",
          en: "A downed comet lies dying just above the ground. Its tail frays into warm, radioactive dust.",
        },
        choices: [
          C("catch", "Recueillir la poussière", "Gather the dust", "+4 Poussière stellaire, répare 8 PV.", "+4 Stardust, repair 8 HP."),
          C("ride", "S'accrocher à elle", "Hold on to it", "50 % : choisis une carte épique. Sinon : -10 PV.", "50%: pick an epic card. Otherwise: -10 HP."),
          leave(),
        ],
      }
    },
  },
  {
    id: "library",
    build: () => ({
      title: { fr: "Archives à la dérive", en: "Drifting Archive" },
      text: {
        fr: "Des cristaux de données flottent entre les serveurs morts. Ils s'allument quand tu passes, avides d'être lus.",
        en: "Data crystals float between dead servers. They light up as you pass, hungry to be read.",
      },
      choices: [
        C("read", "Décrypter", "Decrypt", "Améliore une carte de ton choix. +2 corruption.", "Upgrade a card of your choice. +2 corruption."),
        C("burn", "Faire fondre les cristaux", "Melt the crystals", "Répare 12 PV, +3 Scorie.", "Repair 12 HP, +3 Slag."),
        leave(),
      ],
    }),
  },
  {
    id: "well",
    build: (_rng, ctx) => ({
      title: { fr: "Puits gravitationnel", en: "Gravity Well" },
      text: {
        fr: "Tu lâches un boulon dans le puits. Longtemps après, quelque chose le renvoie.",
        en: "You drop a bolt into the well. Long after, something throws it back.",
      },
      choices: [
        C("coin", "Jeter 15 éclats", "Throw 15 shards", "50 % : le puits te rend un objet fabricable.", "50%: the well returns a craftable item.", ctx.gold < greedPrice(ctx.greedy, 15)),
        C("descend", "Descendre en rappel", "Rappel down", "60 % : des ressources variées. Sinon : -9 PV.", "60%: assorted resources. Otherwise: -9 HP."),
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
          fr: `${who} découpe un xéno que tu ne sais pas nommer. Il jauge ta carcasse d'un œil cybernétique.`,
          en: `${who} carves a xeno you cannot name. He sizes up your carcass with a cybernetic eye.`,
        },
        choices: [
          C("sell", "Vendre un morceau (8 PV)", "Sell a cut (8 HP)", "+55 éclats.", "+55 shards.", ctx.hp <= 8),
          C("buy", "Acheter des abats (30 éclats)", "Buy offal (30 shards)", "+3 Ichor, +3 Chitine, répare 10 PV.", "+3 Ichor, +3 Chitin, repair 10 HP.", ctx.gold < greedPrice(ctx.greedy, 30)),
          C("excise", "Exciser une mutation (8 PV)", "Excise a mutation (8 HP)", "Il tranche une mutation néfaste.", "He carves out a harmful mutation.", !(ctx.banes ?? 0) || ctx.hp <= 8),
          leave(),
        ],
      }
    },
  },
  {
    id: "clock",
    build: () => ({
      title: { fr: "Horloge à tachyons", en: "Tachyon Clock" },
      text: {
        fr: "Une horloge à tachyons haute comme une tour. Son balancier est figé à mi-course, au-dessus de ta tête.",
        en: "A tachyon clock as tall as a tower. Its pendulum hangs frozen mid-swing, right above your head.",
      },
      choices: [
        C("wind", "Remonter le temps", "Wind back time", "Réparation complète, +5 corruption.", "Full repair, +5 corruption."),
        C("gear", "Arracher un rouage", "Tear out a gear", "45 % : un passif rare. Sinon : le balancier frappe (-8 PV).", "45%: a rare passive. Otherwise: the pendulum strikes (-8 HP)."),
        leave(),
      ],
    }),
  },
  {
    id: "garden",
    build: () => ({
      title: { fr: "Serre de cristal", en: "Crystal Greenhouse" },
      text: {
        fr: "Dans une serre orbitale éventrée, des fleurs de cristal poussent dans le vide. Elles tintent quand tu respires.",
        en: "In a breached orbital greenhouse, crystal flowers grow out of the void. They chime when you breathe.",
      },
      choices: [
        C("pick", "Cueillir une fleur", "Pick a flower", "Un consommable. 35 % : tu te coupes (-5 PV).", "A consumable. 35%: you cut yourself (-5 HP)."),
        C("rest", "S'allonger parmi elles", "Lie down among them", "Répare 15 PV. 30 % : une mutation.", "Repair 15 HP. 30%: a mutation."),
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
        title: { fr: `${who}, le Médidroïde`, en: `${who}, the Med-Droid` },
        text: {
          fr: `Dans une baie médicale d'acier pâle, des scalpels laser flottent en cercle autour d'une table vide. ${who} essuie ses pinces stériles.`,
          en: `In a med bay of pale steel, laser scalpels hover in a circle around an empty table. ${who} wipes its sterile pincers.`,
        },
        choices: [
          C("operate", "Opérer (25 éclats)", "Operate (25 shards)", "Retire une mutation néfaste (ou le malus d'une mutation).", "Remove a harmful mutation (or a mutation's bane).", !hasBane || ctx.gold < greedPrice(ctx.greedy, 25)),
          C("purge", "Purge totale (12 PV)", "Full purge (12 HP)", "Retire toutes tes mutations néfastes et -5 corruption.", "Remove all your harmful mutations and -5 corruption.", !hasBane || ctx.hp <= 12),
          C("rest", "S'allonger sur la table", "Lie on the table", hasBane ? "Répare 12 PV." : "Répare 12 PV et +4 PV max.", hasBane ? "Repair 12 HP." : "Repair 12 HP and +4 max HP."),
          leave(),
        ],
      }
    },
  },
  {
    id: "spring",
    build: (_rng, ctx) => ({
      title: { fr: "Bain de nanites", en: "Nanite Bath" },
      text: {
        fr: "Un fluide de nanites si clair qu'il efface le reflet de ce qu'il touche. Les cicatrices y disparaissent avant la peau.",
        en: "A nanite fluid so clear it erases the reflection of whatever it touches. Scars vanish in it before the skin does.",
      },
      choices: [
        C("wash", "Se laver", "Wash yourself", "Retire une mutation néfaste et -4 corruption.", "Remove a harmful mutation and -4 corruption.", !(ctx.banes ?? 0)),
        C("drink", "Boire à pleines mains", "Drink deeply", "Répare 14 PV et -3 corruption.", "Repair 14 HP and -3 corruption."),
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
      fr: "L'espace se plie comme du papier mouillé. Une flotte inconnue brille de l'autre côté.",
      en: "Space folds like wet paper. An unknown fleet glimmers on the other side.",
    },
    choices: [
      { id: "enter", label: { fr: "Plonger", en: "Dive in" }, hint: { fr: "50 % : passif épique. Sinon : -12 PV.", en: "50%: epic passive. Otherwise: -12 HP." } },
      { id: "reach", label: { fr: "Tendre le bras", en: "Reach in" }, hint: { fr: "Une carte épique, +6 corruption.", en: "An epic card, +6 corruption." } },
      leave(),
    ],
  }),
}

const ARCADE_INFO: Record<string, { title: (n: string) => Loc; text: (n: string) => Loc; act: Loc; hint: Loc }> = {
  invaders: {
    title: (n) => ({ fr: `La Brèche de ${n}`, en: `The Rift of ${n}` }),
    text: (n) => ({
      fr: `Le ciel se déchire au-dessus de toi. Par la plaie, des rangées de vaisseaux-insectes descendent en crachant le feu du vide. Si la brèche reste ouverte, ${n} déversera toute son armada sur ta route.`,
      en: `The sky tears open above you. Through the wound, rows of insect ships march down, spitting void fire. If the rift stays open, ${n} will pour its whole armada onto your path.`,
    }),
    act: { fr: "Repousser l'invasion", en: "Repel the invasion" },
    hint: { fr: "Plus tu en abats, plus le butin est riche. Chaque blessure : une mutation néfaste.", en: "The more you slay, the richer the spoils. Each wound: a harmful mutation." },
  },
  maze: {
    title: (n) => ({ fr: `Les Galeries de ${n}`, en: `The Galleries of ${n}` }),
    text: (n) => ({
      fr: `Un dédale de coursives noires s'enfonce dans la coque d'un croiseur mort. Des éclats de vide luisent à chaque détour, et les chasseurs aveugles de ${n} patrouillent les couloirs à l'odeur.`,
      en: `A maze of black corridors sinks into the hull of a dead cruiser. Void shards glow at every turn, and the blind hunters of ${n} patrol the passages by scent.`,
    }),
    act: { fr: "Récolter les éclats", en: "Gather the shards" },
    hint: { fr: "Plus tu en récoltes, plus le butin est riche. Chaque blessure : une mutation néfaste.", en: "The more you gather, the richer the spoils. Each wound: a harmful mutation." },
  },
  bomber: {
    title: (n) => ({ fr: `L'Arène de ${n}`, en: `The Arena of ${n}` }),
    text: (n) => ({
      fr: `Des piliers fendus, des carcasses de conteneurs, et des xénos qui tournent en rond. Tes soutes débordent de charges explosives : assez pour faire sauter l'arène de ${n} bloc par bloc.`,
      en: `Cracked pillars, husks of containers, and xenos pacing in circles. Your holds are full of demolition charges: enough to blow ${n}'s arena apart block by block.`,
    }),
    act: { fr: "Faire place nette", en: "Clear the arena" },
    hint: { fr: "Plus tu en abats, plus le butin est riche. Chaque blessure : une mutation néfaste.", en: "The more you slay, the richer the spoils. Each wound: a harmful mutation." },
  },
  rocks: {
    title: (n) => ({ fr: `La Dérive de ${n}`, en: `The Drift of ${n}` }),
    text: (n) => ({
      fr: `Des carcasses aliens gelées flottent dans le vide, arrachées à leur monde par ${n}. Chaque tir les fend en morceaux plus petits, qui foncent sur toi.`,
      en: `Frozen alien husks float in the void, torn from their world by ${n}. Every shot splits them into smaller pieces that rush at you.`,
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
        fr: `${who} déroule une bâche de soute entre deux astres morts. « Je rachète tout. Cartes, babioles, capsules. Sans poser de questions. »`,
        en: `${who} unrolls a cargo tarp between two dead stars. "I buy everything. Cards, trinkets, capsules. No questions asked."`,
      },
      choices: [C("open", "Vendre", "Sell", "Revends cartes, objets et consommables contre des éclats.", "Sell cards, items and consumables for shards."), leave()],
    }
  },
})

const K = (id: string, need: KeyId, fr: string, en: string, hfr: string, hen: string) => ({ id, need, label: { fr, en }, hint: { fr: hfr, en: hen } })

export const KEY_CHOICES: Record<string, { id: string; need: KeyId; label: Loc; hint: Loc }[]> = {
  altar: [K("seal", "seal", "Présenter l'insigne", "Present the insignia", "Un passif épique, sans payer de sang. L'insigne est consommé.", "An epic passive, no blood paid. The insignia is used up.")],
  pool: [K("fill", "vial", "Prélever les nanites", "Sample the nanites", "2 consommables et +10 PV. La capsule est consommée.", "2 consumables and +10 HP. The capsule is used up.")],
  hermit: [K("heart", "heart", "Offrir le cœur de ruche", "Offer the hive heart", "Améliore 3 cartes et +6 PV max. Le cœur est consommé.", "Upgrade 3 cards and +6 max HP. The heart is used up.")],
  merchant: [K("trade", "heart", "Troquer le cœur de ruche", "Trade the hive heart", "+90 éclats et un consommable. Le cœur est consommé.", "+90 shards and a consumable. The heart is used up.")],
  mirror: [K("light", "lantern", "Éclairer le reflet", "Light the reflection", "Choisis une carte épique. Le projecteur reste.", "Pick an epic card. The floodlight stays.")],
  statue: [K("mask", "mask", "Porter le masque de chitine", "Wear the chitin mask", "Un passif rare et +6 PV. Le masque reste.", "A rare passive and +6 HP. The mask stays.")],
  dice: [K("loaded", "die", "Lancer le dé quantique", "Roll the quantum die", "Gagne à coup sûr : +80 éclats et un passif.", "Sure win: +80 shards and a passive.")],
  chest: [K("unlock", "key", "Badger la carte d'accès", "Swipe the access card", "Un passif rare et un consommable. La carte est consommée.", "A rare passive and a consumable. The card is used up.")],
  forge: [K("seal", "seal", "Fondre l'insigne", "Melt the insignia", "Améliore 4 cartes. L'insigne est consommé.", "Upgrade 4 cards. The insignia is used up.")],
  oracle: [K("lantern", "lantern", "Éclairer son visage", "Light up her face", "+8 PV max et réparation complète. Le projecteur reste.", "+8 max HP and a full repair. The floodlight stays.")],
  nest: [K("yolk", "vial", "Prélever le vitellus", "Sample the yolk", "2 consommables. La capsule est consommée.", "2 consumables. The capsule is used up.")],
  pilgrim: [K("kin", "mask", "Lui montrer le masque", "Show him the mask", "Il te confie une carte épique au choix. Le masque reste.", "He entrusts you with an epic card of your choice. The mask stays.")],
  engraver: [K("master", "chisel", "Gravure de maître", "Master engraving", "Compose une carte épique, gratuitement. Le graveur reste.", "Compose an epic card, for free. The engraver stays.")],
  wreck: [K("core", "chisel", "Dégager son noyau", "Carve out its core", "+6 Ferraille et un passif rare. Le graveur reste.", "+6 Scrap and a rare passive. The engraver stays.")],
  ossuary: [K("choir", "mask", "Rejoindre le chœur", "Join the choir", "+6 PV max et +4 Chitine. Le masque reste.", "+6 max HP and +4 Chitin. The mask stays.")],
  library: [K("lamp", "lantern", "Scanner au projecteur", "Scan by floodlight", "Améliore une carte de ton choix et choisis une carte rare. Le projecteur reste.", "Upgrade a card of your choice and pick a rare card. The floodlight stays.")],
  butcher: [K("heart", "heart", "Lui vendre le cœur de ruche", "Sell him the hive heart", "+120 éclats. Le cœur est consommé.", "+120 shards. The heart is used up.")],
  clock: [K("die", "die", "Parier sur l'heure", "Bet on the hour", "Un passif rare, sans risque. Le dé reste.", "A rare passive, no risk. The die stays.")],
  surgeon: [K("distill", "vial", "Distiller la chair", "Distill the flesh", "Retire toutes tes mutations néfastes et gagne une mutation bénéfique. La capsule est consommée.", "Remove all harmful mutations and gain a beneficial mutation. The capsule is used up.")],
  spring: [K("probe", "lantern", "Sonder le fond", "Probe the depths", "Retire toutes tes mutations néfastes et répare 10 PV. Le projecteur reste.", "Remove all harmful mutations and repair 10 HP. The floodlight stays.")],
  rift: [K("compass", "compass", "Suivre le navigateur", "Follow the navigator", "Un passif épique, sans risque. Le navigateur reste.", "An epic passive, no risk. The navigator stays.")],
}

export function keyEventFor(tplId: string | undefined, keys: string[]): KeyId | null {
  if (!tplId) return null
  return (KEY_CHOICES[tplId] ?? []).find((k) => keys.includes(k.need))?.need ?? null
}

const CLEANSE_EVENTS = new Set(["surgeon", "spring", "pool", "butcher"])

export function pickEventTpl(rng: Rng, unlocked: string[], keys: string[], banes = 0, final = false): string {
  const pool = EVENT_TPLS.filter((e) => (!e.unlock || unlocked.includes(e.unlock)) && (final || !e.final))
  return rng.weighted(
    pool.map((e) => {
      let w = e.final ? 6 : keyEventFor(e.id, keys) ? 1.5 : e.id.startsWith("arcade_") ? 0.6 : 1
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
  const pool = EVENT_TPLS.filter((e) => (!e.unlock || unlocked.includes(e.unlock)) && !e.final)
  const tpl = forceRift ? RIFT_EVENT : (tplId && EVENT_TPLS.find((e) => e.id === tplId && (!e.unlock || unlocked.includes(e.unlock)))) || rng.pick(pool)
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
