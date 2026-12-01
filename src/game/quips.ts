import type { Lang } from "./types"

export type QuipKind = "bigHit" | "multiKill" | "combo" | "synergy" | "ouch" | "closeCall" | "win" | "bossWin" | "lose" | "phase2" | "overkill"

const Q: Record<QuipKind, [string, string][]> = {
  bigHit: [
    ["QUELLE MANDALE !", "WHAT A WALLOP!"],
    ["Ça, c'est de la physique.", "That's just physics."],
    ["Il a senti passer celle-là.", "He felt that one."],
    ["Coup critique émotionnel.", "Emotional critical hit."],
    ["Recalculé.", "Recalculated."],
    ["Démoli.", "Demolished."],
  ],
  overkill: [
    ["C'était un peu trop.", "That was a bit much."],
    ["Il était déjà mort, tu sais.", "He was already dead, you know."],
    ["Excès de zèle.", "Overzealous."],
  ],
  multiKill: [
    ["DOUBLÉ !", "DOUBLE KILL!"],
    ["Deux pour le prix d'un.", "Two for the price of one."],
    ["Strike !", "Strike!"],
    ["Promo sur les cadavres.", "Corpses on sale."],
    ["Nettoyage de printemps.", "Spring cleaning."],
  ],
  combo: [
    ["COMBO !", "COMBO!"],
    ["Tu joues du piano ?", "Playing the piano?"],
    ["Le chaos, mais organisé.", "Chaos, but organized."],
    ["Encore une ? Allez.", "One more? Sure."],
    ["Ta main est en feu.", "Your hand is on fire."],
  ],
  synergy: [
    ["Synergie maximale.", "Maximum synergy."],
    ["Tout s'emboîte.", "Everything clicks."],
    ["Mécanique d'horlogerie.", "Clockwork."],
    ["Ça tourne tout seul.", "It runs itself."],
  ],
  ouch: [
    ["Aïe.", "Ouch."],
    ["Ça pique.", "That stings."],
    ["Respire. Respire.", "Breathe. Breathe."],
    ["Note mentale : esquiver.", "Mental note: dodge."],
  ],
  closeCall: [
    ["Un cheveu.", "By a hair."],
    ["Pas aujourd'hui.", "Not today."],
    ["Toujours debout !", "Still standing!"],
    ["Le vide attendra.", "The void can wait."],
  ],
  win: [
    ["Rideau.", "Curtain."],
    ["Suivant !", "Next!"],
    ["Le vide applaudit.", "The void applauds."],
    ["Nettoyé.", "Cleaned up."],
    ["Trop facile.", "Too easy."],
  ],
  bossWin: [
    ["LÉGENDAIRE.", "LEGENDARY."],
    ["Le gardien est tombé.", "The guardian has fallen."],
    ["Raconte-le à tes cendres.", "Tell it to your ashes."],
    ["Quelqu'un a vu ça ?!", "Did anyone see that?!"],
  ],
  lose: [
    ["Le vide te reprend.", "The void takes you back."],
    ["C'était… courageux.", "That was… brave."],
    ["La prochaine sera la bonne.", "Next one's the one."],
    ["Game over, mon vieux.", "Game over, man."],
  ],
  phase2: [
    ["Tu crois m'avoir eu ?", "You think you got me?"],
    ["Maintenant, je suis fâché.", "Now I'm angry."],
    ["Deuxième round.", "Round two."],
    ["Ça ne fait que commencer.", "This is only the beginning."],
  ],
}

export function quip(kind: QuipKind, lang: Lang, roll = Math.random()): string {
  const pool = Q[kind]
  const [fr, en] = pool[Math.floor(roll * pool.length) % pool.length]
  return lang === "fr" ? fr : en
}
