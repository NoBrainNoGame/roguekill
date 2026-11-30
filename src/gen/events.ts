import { Rng } from "../engine/rng"
import type { EventChoice, EventState, Loc } from "../game/types"
import { cosmicName } from "./lexicon"
import { MAX_DECK } from "../game/balance"

export interface EventTpl {
  id: string
  unlock?: string
  build: (rng: Rng, ctx: { hp: number; gold: number; deckSize: number }) => { title: Loc; text: Loc; choices: EventChoice[] }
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
    build: (rng) => {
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
          { id: "buy", label: { fr: "Acheter (40 éclats)", en: "Buy (40 shards)" }, hint: { fr: "Un consommable et une carte.", en: "A consumable and a card." }, disabled: ctx.gold < 40 },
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
]

export const RIFT_EVENT: EventTpl = {
  id: "rift",
  build: () => ({
    title: { fr: "Faille instable", en: "Unstable Rift" },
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

export function generateEvent(rng: Rng, unlocked: string[], ctx: { hp: number; gold: number; deckSize: number }, forceRift = false): EventState {
  const pool = EVENT_TPLS.filter((e) => !e.unlock || unlocked.includes(e.unlock))
  const tpl = forceRift ? RIFT_EVENT : rng.pick(pool)
  const seed = Math.floor(rng.next() * 2 ** 31)
  const built = tpl.build(rng, ctx)
  return { tpl: tpl.id, seed, ...built }
}
