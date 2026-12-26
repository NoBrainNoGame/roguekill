import type { Loc } from "./types"

export const MAX_DEPTH = 8

export const DEPTH_MODS: Loc[] = [
  { fr: "Les élites apparaissent deux fois plus souvent.", en: "Elites appear twice as often." },
  { fr: "L'escale ne répare plus que 15 % des PV.", en: "Stopovers only repair 15% HP." },
  { fr: "Ennemis +10 % PV. À chaque Timeout, un renfort peut arriver par les bords, et des Transmetteurs en appellent en masse.", en: "Enemies +10% HP. On every Timeout a reinforcement may come in from the edges, and Transmitters call them in en masse." },
  { fr: "Élites et gardiens gagnent un trait de plus.", en: "Elites and guardians gain one more trait." },
  { fr: "À l'acte 3, le Cœur du Vide remplace le gardien.", en: "In act 3, the Heart of the Void replaces the guardian." },
  { fr: "Tu commences avec une mutation néfaste.", en: "You start with a harmful mutation." },
  { fr: "La Rage du vide commence au tour 4.", en: "Void rage starts on turn 4." },
  { fr: "Toutes les attaques ennemies +1.", en: "All enemy attacks +1." },
]

export const depthAtLeast = (depth: number | undefined, d: number) => (depth ?? 0) >= d

export function depthLines(depth: number, lang: "fr" | "en"): string[] {
  return DEPTH_MODS.slice(0, depth).map((m, i) => `${i + 1}. ${m[lang]}`)
}
