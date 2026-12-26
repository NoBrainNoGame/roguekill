import { playGames } from "../engine/playgames"
import { Container, Graphics, Rectangle } from "pixi.js"
import { getLang, t } from "../engine/i18n"
import { kinetic, press, pressScroll } from "../engine/pixi"
import { G, W } from "../engine/services"
import { AUTO } from "../game/automata"
import { FEAT_GROUPS, UNLOCKS } from "../game/meta"
import { ultiText, aspectName, ASPECT_DESC, BOSS_MECH, ASPECT_PERK, BEHAVIOR, FX_NAME, KEYWORDS, REACTION, SYNERGY_RULES, TERRAIN, TRAIT, TRIG, triggerHelp } from "../game/text"
import { ALL_ASPECTS, BOSS_MECHS, REACTION_IDS, type AutoKind, type Behavior, type Lang, type Legacy, type Loc, type Terrain, type Trait, type Trigger } from "../game/types"
import {
  ADV_BEHAVIORS,
  ADV_TERRAINS,
  ADV_TRAITS,
  ADV_TRIGGERS,
  BOSS_FIRST_INSIGHT,
  BOSS_REPEAT_INSIGHT,
  aspectUnlockedIn,
  BASE_BEHAVIORS,
  BASE_TERRAINS,
  BASE_TRAITS,
  behaviorUnlocked,
  fxUnlocked,
  nextAspectByKills,
  itemsDone,
  itemsTotal,
  nextReveal,
  nextTrophy,
  REVEALS,
  revealAvailable,
  revealCost,
  terrainUnlocked,
  TROPHIES,
  traitUnlocked,
  triggerUnlocked,
} from "../game/unlocks"
import { FX_BY_ID, FX_DEFS } from "../gen/cards"
import { PAPER, SHADOW, palette } from "../gfx/palette"
import { glyphTexture, heroTexture } from "../gfx/sprites"
import { overlayBase, showDeck } from "./hud"
import { aspectChip, box, button, inspect, inspectAspect, sprite, txt } from "./kit"

export type CodexTab = "progress" | "content" | "glossary" | "feats" | "pantheon"

const GREY = 0xa9a59b
const DIM = 0x55534d

const splitDesc = (l: string): [string, string] => {
  const i = l.indexOf(" : ") >= 0 ? l.indexOf(" : ") : l.indexOf(": ")
  return i > 0 ? [l.slice(0, i), l.slice(i + (l[i] === " " ? 3 : 2))] : [l, ""]
}

export function itemLabel(id0: string, lang: Lang): string {
  const fr = lang === "fr"
  const [kind, v] = id0.split(":")
  switch (kind) {
    case "aspect":
      return `${fr ? "Lignée" : "Lineage"} ${aspectName(v, lang)}`
    case "fx": {
      const id = id0.slice(3)
      if (id.startsWith("summon:")) {
        const auto = AUTO[id.slice(7) as AutoKind]
        return `${fr ? "Automate :" : "Automaton:"} ${auto?.name[lang] ?? id.slice(7)}`
      }
      return `${fr ? "Effet de carte :" : "Card effect:"} ${FX_NAME[id]?.[lang] ?? id}`
    }
    case "passive":
      if (v === "scale") return fr ? "Passifs de conversion" : "Conversion passives"
      return fr ? `Passifs : « ${TRIG[v]?.[lang] ?? v} »` : `Passives: "${TRIG[v]?.[lang] ?? v}"`
    case "enemy":
      return `${fr ? "Ennemi :" : "Enemy:"} ${splitDesc(BEHAVIOR[v as Behavior][lang])[0]}`
    case "trait":
      return `${fr ? "Trait ennemi :" : "Enemy trait:"} ${TRAIT[v as Trait].name[lang]}`
    case "terrain":
      return `${fr ? "Terrain :" : "Terrain:"} ${TERRAIN[v as Terrain].name[lang]}`
  }
  return id0
}

const OBVIOUS_PASSIVE_TRIGGERS = new Set(["bump", "voidFall", "zeroCost", "consumable", "stunned"])

function whereFound(id0: string, lang: Lang): string {
  const fr = lang === "fr"
  const [kind] = id0.split(":")
  if (kind === "fx") {
    const d = FX_BY_ID[id0.slice(3)]
    if (!d || d.aspect === "neutral") return fr ? "Peut maintenant apparaître sur les cartes de toutes les lignées." : "Can now appear on cards of every lineage."
    return fr ? `Peut maintenant apparaître sur les cartes de la lignée ${aspectName(d.aspect, lang)}.` : `Can now appear on ${aspectName(d.aspect, lang)} lineage cards.`
  }
  if (kind === "passive") return fr ? "Des passifs liés à ce moment peuvent maintenant apparaître en récompense." : "Passives tied to this moment can now appear as rewards."
  if (kind === "enemy" || kind === "trait") return fr ? "Peut maintenant apparaître dans tes combats." : "Can now appear in your fights."
  if (kind === "terrain") return fr ? "Peut maintenant apparaître sur le champ de bataille." : "Can now appear on the battlefield."
  return ""
}

function rawDesc(id0: string, lang: Lang): string {
  const [kind, v] = id0.split(":")
  switch (kind) {
    case "aspect":
      return ASPECT_PERK[v]?.[lang] ?? ""
    case "fx": {
      const id = id0.slice(3)
      if (id.startsWith("summon:")) {
        const auto = AUTO[id.slice(7) as AutoKind]
        return auto ? auto.desc[lang].replace(/\{n\}/g, "X") : KEYWORDS.automaton[lang]
      }
      return KEYWORDS[id]?.[lang] ?? ""
    }
    case "passive":
      if (v === "scale") return lang === "fr" ? "Des passifs qui rapportent selon ce qui te reste en fin de tour : Énergie, cartes en main ou Armure." : "Passives that pay out based on what you have left at the end of your turn: Energy, cards in hand or Block."
      if (OBVIOUS_PASSIVE_TRIGGERS.has(v)) return ""
      return triggerHelp(v, lang)
    case "enemy":
      return splitDesc(BEHAVIOR[v as Behavior][lang])[1].replace(/^./, (m) => m.toUpperCase())
    case "trait":
      return TRAIT[v as Trait].desc[lang]
    case "terrain":
      return TERRAIN[v as Terrain].desc[lang]
  }
  return ""
}

/** Explains what a technology/trophy does and where the player will meet it. */
export function itemDesc(id0: string, lang: Lang): string {
  return [rawDesc(id0, lang), whereFound(id0, lang)].filter(Boolean).join("\n")
}

export interface ScrollCtl {
  y: () => number
  set: (y: number) => void
  view: number
}

export function scrollPanel(layer: Container, top: number, bottom: number, render: (c: Container) => number, startAtEnd = false): ScrollCtl {
  const viewH = bottom - top
  const content = new Container()
  const kin = kinetic(content, (dy) => scrollBy(dy))
  const mask = new Graphics()
  mask.rect(0, top, W, viewH).fill({ color: 0xffffff })
  layer.addChild(mask)
  const view = new Container()
  view.position.set(0, top)
  view.mask = mask
  view.addChild(content)
  layer.addChild(view)
  const h = render(content)
  content.hitArea = new Rectangle(0, 0, W, Math.max(viewH, h))
  let scrollY = 0
  const scrollBy = (dy: number) => {
    scrollY = Math.max(Math.min(0, viewH - h - 10), Math.min(0, scrollY + dy))
    content.y = scrollY
  }
  pressScroll(content, kin, scrollBy)
  if (startAtEnd) scrollBy(-1e6)
  return { y: () => scrollY, set: (y) => scrollBy(y - scrollY), view: viewH }
}

function section(c: Container, y: number, title: string, count?: [number, number]): number {
  const tt = txt(title, { size: 18, color: palette.accent })
  tt.position.set(12, y)
  c.addChild(tt)
  if (count) {
    const ct = txt(`${count[0]}/${count[1]}`, { size: 16, ax: 1, color: count[0] === count[1] ? palette.accent : GREY })
    ct.position.set(W - 12, y + 2)
    c.addChild(ct)
  }
  const line = new Graphics()
  line.rect(12, y + 22, W - 24, 1).fill({ color: SHADOW })
  c.addChild(line)
  return y + 30
}

function para(c: Container, y: number, text: string, o: { color?: number; size?: number; x?: number } = {}): number {
  const x = o.x ?? 12
  const tt = txt(text, { size: o.size ?? 16, color: o.color ?? PAPER, wrap: W - x - 12, lineHeight: Math.round((o.size ?? 16) * 0.9) })
  tt.position.set(x, y)
  c.addChild(tt)
  return y + tt.height + 4
}

function bar(c: Container, y: number, v: number, max: number): number {
  const w = W - 24
  const g = new Graphics()
  g.rect(12, y, w, 12).fill({ color: SHADOW })
  g.rect(12, y, Math.round((w * Math.min(v, max)) / Math.max(1, max)), 12).fill({ color: palette.accent })
  c.addChild(g)
  const tt = txt(`${Math.min(v, max)}/${max}`, { size: 14, ax: 1, color: PAPER })
  tt.position.set(W - 14, y + 13)
  c.addChild(tt)
  return y + 30
}

function entry(c: Container, y: number, ok: boolean, title: string, desc: string, icon?: string): number {
  const x = icon ? 36 : 14
  if (icon) {
    const s = sprite(glyphTexture(icon, ok ? "accent" : "paper"), 2, 0.5, 0)
    s.position.set(22, y + 3)
    if (!ok) s.alpha = 0.3
    c.addChild(s)
  }
  const tt = txt(ok ? title : t("cxLocked"), { size: 16, color: ok ? PAPER : DIM, wrap: W - x - 12, lineHeight: 15 })
  tt.position.set(x, y)
  c.addChild(tt)
  let yy = y + tt.height + 1
  if (ok && desc) {
    const d = txt(desc.charAt(0).toUpperCase() + desc.slice(1), { size: 14, color: GREY, wrap: W - x - 12, lineHeight: 13 })
    d.position.set(x, yy)
    c.addChild(d)
    yy += d.height
  }
  return yy + 6
}

function framed(c: Container, y: number, border: number, build: (inner: Container, w: number) => number): number {
  const row = new Container()
  const h = build(row, W - 44) + 8
  row.addChildAt(box(W - 24, h, { border }), 0)
  row.position.set(12, y)
  c.addChild(row)
  return y + h + 8
}

function rowText(inner: Container, y: number, text: string, o: { size?: number; color?: number; x?: number } = {}): number {
  const size = o.size ?? 15
  const tt = txt(text, { size, color: o.color ?? PAPER, wrap: W - 44 - (o.x ?? 10), lineHeight: Math.round(size * 0.9) })
  tt.position.set(o.x ?? 10, y)
  inner.addChild(tt)
  return y + tt.height + 2
}

function progressTab(c: Container): number {
  const lang = getLang()
  const meta = G.meta
  const u = meta.unlocked
  let y = 6

  const aspOk = ALL_ASPECTS.filter((a) => aspectUnlockedIn(u, a)).length
  y = section(c, y, t("cxSecLineages"), [aspOk, ALL_ASPECTS.length])
  const cols = 3
  const gw = Math.floor((W - 24 - (cols - 1) * 6) / cols)
  ALL_ASPECTS.forEach((a, i) => {
    const ok = aspectUnlockedIn(u, a)
    const cell = new Container()
    cell.addChild(box(gw, 40, { border: ok ? palette.accent : SHADOW }))
    const name = txt(aspectName(a, lang), { size: 15, ax: 0.5, color: ok ? PAPER : DIM })
    name.position.set(gw / 2, 4)
    const sub = txt(ok ? t("cxOk") : t("cxLocked"), { size: 12, ax: 0.5, color: ok ? palette.accent : GREY })
    sub.position.set(gw / 2, 22)
    cell.addChild(name, sub)
    cell.position.set(12 + (i % cols) * (gw + 6), y + Math.floor(i / cols) * 46)
    press(cell, { tap: () => inspectAspect(a, true), long: () => inspectAspect(a, true) })
    c.addChild(cell)
  })
  y += Math.ceil(ALL_ASPECTS.length / cols) * 46 + 4
  const na = nextAspectByKills(meta)
  if (na) {
    y = para(c, y, t("cxNextAspect", { n: na.at }), { color: palette.accent, size: 16 })
    y = bar(c, y, meta.kills, na.at)
  } else y = para(c, y, t("cxAllAspects"), { color: palette.accent })
  y = para(c, y, t("cxHowKills"), { color: GREY, size: 14 })
  y += 14

  const wins = meta.bossWins ?? {}
  y = section(c, y, t("cxBosses"), [BOSS_MECHS.filter((m) => (wins[m] ?? 0) > 0).length, BOSS_MECHS.length])
  y = para(c, y, t("cxBossHint", { a: BOSS_FIRST_INSIGHT, b: BOSS_REPEAT_INSIGHT }), { color: GREY, size: 14 })
  const bw = Math.floor((W - 24 - 6) / 2)
  BOSS_MECHS.forEach((m, i) => {
    const n = wins[m] ?? 0
    const cell = new Container()
    cell.addChild(box(bw, 40, { border: n ? palette.accent : SHADOW }))
    const name = txt(BOSS_MECH[m].name[lang], { size: 15, color: n ? PAPER : DIM })
    name.position.set(8, 4)
    const sub = txt(n ? `× ${n}` : t("cxBossNever"), { size: 12, color: n ? palette.accent : GREY })
    sub.position.set(8, 22)
    const ic = sprite(glyphTexture("skull", n ? "accent" : "paper"), 2, 1, 0.5)
    ic.position.set(bw - 6, 20)
    if (!n) ic.alpha = 0.3
    cell.addChild(name, sub, ic)
    cell.position.set(12 + (i % 2) * (bw + 6), y + Math.floor(i / 2) * 46)
    press(cell, { tap: () => inspect(BOSS_MECH[m].name[lang], [BOSS_MECH[m].desc[lang], n ? `× ${n}` : t("cxBossNever")]) })
    c.addChild(cell)
  })
  y += Math.ceil(BOSS_MECHS.length / 2) * 46 + 14

  y = section(c, y, t("cxTrophies"), [itemsDone(u, TROPHIES), itemsTotal(TROPHIES)])
  y = para(c, y, t("cxTrophiesHint"), { color: GREY, size: 14 })
  const nt = nextTrophy(meta)
  if (nt) {
    y = para(c, y, t("cxNextTrophy", { x: itemLabel(nt.id, lang) }), { color: palette.accent, size: 16 })
    const ntd = itemDesc(nt.id, lang)
    if (ntd) y = para(c, y, ntd, { color: GREY, size: 14 })
  }
  TROPHIES.forEach((r) => {
    const ok = u.includes(r.id)
    const avail = revealAvailable(u, r)
    y = framed(c, y, ok ? palette.accent : SHADOW, (inner) => {
      const ic = sprite(glyphTexture("trophy", ok ? "accent" : "paper"), 2, 0, 0)
      ic.position.set(10, 8)
      if (!ok) ic.alpha = 0.35
      inner.addChild(ic)
      let yy = rowText(inner, 6, ok ? itemLabel(r.id, lang) : t("cxLocked"), { size: 16, color: ok ? palette.accent : PAPER, x: 34 })
      if (ok) {
        const rd = itemDesc(r.id, lang)
        if (rd) yy = rowText(inner, yy, rd, { size: 13, color: PAPER, x: 34 })
      }
      const req = r.aspect ? aspectName(r.aspect, lang) : ""
      yy = rowText(inner, yy, `${t("cxRequires")} : ${req || "—"}${!ok && !avail ? " (" + t("cxLineageMissing") + ")" : ""}`, { size: 13, color: GREY, x: 34 })
      return Math.max(yy, 36)
    })
  })
  y += 8

  y = section(c, y, t("codex"), [itemsDone(u), itemsTotal()])
  const next = nextReveal(meta)
  if (next) {
    y = para(c, y, t("cxNextItem", { x: itemLabel(next.id, lang) }), { color: palette.accent, size: 16 })
    const nd = itemDesc(next.id, lang)
    if (nd) y = para(c, y, nd, { color: GREY, size: 14 })
    y = bar(c, y, meta.insight ?? 0, revealCost(u))
  } else y = para(c, y, t("cxAllDone"), { color: palette.accent })
  y = para(c, y, t("cxHow"), { color: GREY, size: 14 })
  y += 6
  const all = REVEALS.map((r) => r.id)
  const got = all.filter((id) => u.includes(id))
  y = framed(c, y, SHADOW, (inner) => {
    let yy = 6
    if (next) yy = rowText(inner, yy, "• " + t("cxNextShort"), { size: 14, color: palette.accent, x: 14 })
    for (const id of [...got].reverse()) yy = rowText(inner, yy, "• " + itemLabel(id, lang), { size: 14, color: GREY, x: 14 })
    if (all.length > got.length) yy = rowText(inner, yy, `??? × ${all.length - got.length}`, { size: 14, color: DIM, x: 14 })
    return yy
  })
  return y + 10
}

function contentTab(c: Container): number {
  const lang = getLang()
  const u = G.meta.unlocked
  let y = 6
  const aspOk = ALL_ASPECTS.filter((a) => aspectUnlockedIn(u, a))
  y = section(c, y, t("cxAspects"), [aspOk.length, ALL_ASPECTS.length])
  let ax = 12
  for (const a of ALL_ASPECTS) {
    const ok = aspectUnlockedIn(u, a)
    const chip = ok ? aspectChip(a, aspectName(a, lang), 16) : txt("???", { size: 16, color: DIM })
    if (ax + chip.width > W - 12) {
      ax = 12
      y += 26
    }
    chip.position.set(ax, y)
    c.addChild(chip)
    ax += chip.width + 8
  }
  y += 32
  const fxOk = FX_DEFS.filter((d) => fxUnlocked(u, d.id, d.aspect))
  y = section(c, y, t("cxCards"), [fxOk.length, FX_DEFS.length])
  y = para(c, y, t("cxCardsHint"), { color: GREY, size: 14 })
  for (const d of FX_DEFS) {
    const ok = fxUnlocked(u, d.id, d.aspect)
    const kw = d.id.startsWith("summon:") ? AUTO[d.id.slice(7) as AutoKind]?.desc[lang]?.replace(/\{n\}/g, "X") : KEYWORDS[d.id]?.[lang]
    y = entry(c, y, ok, `${FX_NAME[d.id]?.[lang] ?? d.id} — ${aspectName(d.aspect, lang)}`, kw ? kw.replace(/^[^:]+:\s*/, "") : "")
  }
  const triggers = Object.keys(TRIG).filter((k) => !k.endsWith("Every")) as Trigger[]
  const trigOk = triggers.filter((tr) => triggerUnlocked(u, tr))
  y = section(c, y + 4, t("cxPassives"), [trigOk.length, triggers.length])
  for (const tr of triggers) y = entry(c, y, triggerUnlocked(u, tr), TRIG[tr][lang].replace("{a}", "…").replace("{e}", "N"), "")
  const behaviors = [...BASE_BEHAVIORS, ...ADV_BEHAVIORS]
  y = section(c, y + 4, t("cxEnemies"), [behaviors.filter((b) => behaviorUnlocked(u, b)).length, behaviors.length])
  for (const b of behaviors) {
    const [name, ...rest] = BEHAVIOR[b][lang].split(":")
    y = entry(c, y, behaviorUnlocked(u, b), name, rest.join(":").trim())
  }
  const traits = [...BASE_TRAITS, ...ADV_TRAITS]
  y = section(c, y + 4, t("cxTraits"), [traits.filter((tr) => traitUnlocked(u, tr)).length, traits.length])
  for (const tr of traits) y = entry(c, y, traitUnlocked(u, tr), TRAIT[tr].name[lang], TRAIT[tr].desc[lang])
  const terrains = [...BASE_TERRAINS, ...ADV_TERRAINS]
  y = section(c, y + 4, t("cxTerrains"), [terrains.filter((tr) => terrainUnlocked(u, tr)).length, terrains.length])
  for (const tr of terrains) y = entry(c, y, terrainUnlocked(u, tr), TERRAIN[tr].name[lang], TERRAIN[tr].desc[lang])
  void ADV_TRIGGERS
  return y + 10
}

const STATUSES: { key: string; icon: string; need?: string }[] = [
  { key: "block", icon: "block" },
  { key: "burn", icon: "burn" },
  { key: "fracture", icon: "fracture" },
  { key: "stun", icon: "stun" },
  { key: "push", icon: "pushg" },
  { key: "pull", icon: "pullg" },
  { key: "empower", icon: "power" },
  { key: "move", icon: "boot" },
  { key: "exhaust", icon: "exhaust" },
  { key: "crystal", icon: "crystal" },
  { key: "voidify", icon: "skull" },
  { key: "plasma", icon: "fire", need: "terrain:plasma" },
  { key: "portal", icon: "blink", need: "card:gate" },
  { key: "impact", icon: "boom", need: "card:rupture" },
  { key: "combust", icon: "fire", need: "card:combust" },
  { key: "overheat", icon: "fire", need: "card:overheat" },
  { key: "automaton", icon: "gear" },
  { key: "tutor", icon: "deck" },
  { key: "chain", icon: "link", need: "aspect:chrono" },
  { key: "echo", icon: "ghost", need: "card:resound" },
  { key: "temporal", icon: "ghost", need: "card:resound" },
  { key: "replay", icon: "ghost", need: "card:mirror" },
  { key: "decrypt", icon: "eye", need: "aspect:psionics" },
  { key: "hijack", icon: "charm", need: "card:thrall" },
  { key: "lifesteal", icon: "heart", need: "aspect:predation" },
  { key: "absorb", icon: "fang", need: "card:maw" },
  { key: "execute", icon: "skull", need: "card:gorge" },
  { key: "corrupt", icon: "corruption" },
]

const ICONS: { icon: string; label: Loc }[] = [
  { icon: "heart", label: { fr: "PV, réparations", en: "HP, repair" } },
  { icon: "energy", label: { fr: "Énergie (coût des cartes)", en: "Energy (card cost)" } },
  { icon: "cell", label: { fr: "Charges de Surcharge (Ionique, 3 max)", en: "Overcharge charges (Ionics, 3 max)" } },
  { icon: "gold", label: { fr: "Éclats (monnaie)", en: "Shards (currency)" } },
  { icon: "deck", label: { fr: "Pioche", en: "Draw" } },
  { icon: "dmg", label: { fr: "Dégâts", en: "Damage" } },
  { icon: "aoeArc", label: { fr: "Zone : les 3 cases devant toi", en: "Area: the 3 cells in front of you" } },
  { icon: "aoeNova", label: { fr: "Zone : les 6 cases autour de toi", en: "Area: the 6 cells around you" } },
  { icon: "aoeBeam", label: { fr: "Zone : rayon qui traverse toute la ligne", en: "Area: beam piercing the whole line" } },
  { icon: "aoeBlast", label: { fr: "Zone : la case visée et les 6 autour", en: "Area: the target cell and the 6 around it" } },
  { icon: "spark", label: { fr: "Sur une carte : elle déclenche un de tes passifs", en: "On a card: it triggers one of your passives" } },
  { icon: "eye", label: { fr: "Afficher ou masquer les stats sur le plateau", en: "Show or hide stats on the board" } },
  { icon: "reset", label: { fr: "Recommencer le tour (une fois par combat)", en: "Restart the turn (once per combat)" } },
  { icon: "skull", label: { fr: "Menace, mort, Exécution", en: "Threat, death, Execute" } },
]

const INTENTS: { icon: string; label: Loc }[] = [
  { icon: "strike", label: { fr: "Frappe au corps à corps", en: "Melee strike" } },
  { icon: "shoot", label: { fr: "Tir en ligne droite", en: "Straight shot" } },
  { icon: "lob", label: { fr: "Bombardement de zone", en: "Area shelling" } },
  { icon: "charge", label: { fr: "Charge", en: "Charge" } },
  { icon: "curse", label: { fr: "Malédiction (ligne de vue)", en: "Curse (line of sight)" } },
  { icon: "summon", label: { fr: "Invocation", en: "Summon" } },
  { icon: "guard", label: { fr: "Protège ses alliés", en: "Shields allies" } },
  { icon: "veiled", label: { fr: "Intention cachée", en: "Hidden intent" } },
]

function glossaryTab(c: Container): number {
  const lang = getLang()
  const u = G.meta.unlocked
  let y = 6
  y = section(c, y, t("cxAspects"))
  for (const a of ALL_ASPECTS) {
    const ok = aspectUnlockedIn(u, a)
    const [name, ...rest] = ASPECT_DESC[a][lang].split(":")
    y = entry(c, y, ok, name, rest.join(":").trim() + "\n" + ASPECT_PERK[a][lang] + "\n" + ultiText(a, lang))
  }
  const all = [...u, ...(G.run?.unlocked ?? [])]
  const found = REACTION_IDS.filter((id) => all.includes(`react:${id}`))
  y = section(c, y + 4, lang === "fr" ? "Réactions" : "Reactions", [found.length, REACTION_IDS.length])
  for (const id of REACTION_IDS) {
    const ok = found.includes(id)
    y = entry(c, y, ok, ok ? REACTION[id].name[lang] : "???", ok ? REACTION[id].desc[lang] : lang === "fr" ? "Mélange les mécaniques de plusieurs lignées pour la découvrir." : "Mix the mechanics of several lineages to discover it.")
  }
  y = section(c, y + 4, lang === "fr" ? "Synergies et combos" : "Synergies and combos")
  y = entry(c, y, true, lang === "fr" ? "Synergies" : "Synergies", lang === "fr" ? "Chaque paire de lignées de ton vaisseau donne une synergie : le geste signature de chaque lignée déclenche un effet de l'autre. 2 lignées : 1 synergie, 3 lignées : 3 synergies. Consulte-les dans la fiche du vaisseau." : "Each pair of lineages on your ship grants a synergy: each lineage's signature move triggers an effect of the other. 2 lineages: 1 synergy, 3 lineages: 3 synergies. Read them in the ship sheet.")
  for (const r of SYNERGY_RULES) {
    const [name, ...rest] = r[lang].split(":")
    y = entry(c, y, true, name, rest.join(":").trim())
  }
  y = section(c, y + 4, t("cxStatuses"))
  for (const s of STATUSES) {
    const ok = !s.need || u.includes(s.need)
    const kw = KEYWORDS[s.key]?.[lang] ?? ""
    const [name, ...rest] = kw.split(":")
    y = entry(c, y, ok, name, rest.join(":").trim(), s.icon)
  }
  y = section(c, y + 4, t("cxIcons"))
  y = para(c, y, t("cxRangeNote"), { color: PAPER, size: 15 })
  for (const i of ICONS) y = entry(c, y, true, i.label[lang], "", i.icon)
  y = section(c, y + 4, t("cxIntents"))
  for (const i of INTENTS) y = entry(c, y, true, i.label[lang], "", i.icon)
  y = section(c, y + 4, t("cxTerrains"))
  for (const tr of [...BASE_TERRAINS, ...ADV_TERRAINS]) y = entry(c, y, terrainUnlocked(u, tr), TERRAIN[tr].name[lang], TERRAIN[tr].desc[lang])
  return y + 10
}

function featsTab(c: Container): number {
  const lang = getLang()
  let y = 6
  const u = G.meta.unlocked
  y = section(c, y, t("cxFeats"), [UNLOCKS.filter((x) => u.includes(x.id)).length, UNLOCKS.length])
  for (const g of FEAT_GROUPS) {
    const list = UNLOCKS.filter((f) => (f.group ?? "feat") === g)
    y = section(c, y + 6, t(`cxFeats_${g}`), [list.filter((x) => u.includes(x.id)).length, list.length])
    for (const f of list) {
      const ok = u.includes(f.id)
      const tt = txt(`${ok ? "◆" : "◇"} ${f.name[lang]}`, { size: 17, color: ok ? palette.accent : PAPER })
      tt.position.set(12, y)
      c.addChild(tt)
      y += tt.height + 1
      const p = ok ? undefined : f.prog?.(G.meta)
      y = para(c, y, `${f.cond[lang]}${p ? ` (${Math.min(p[0], p[1])}/${p[1]})` : ""}`, { color: GREY, size: 14, x: 28 })
      y += 4
    }
  }
  y = para(c, y + 6, t("stats", { r: G.meta.runs, w: G.meta.wins, b: G.meta.bestAct }), { color: GREY, size: 15 })
  return y + 10
}

function pantheonTab(c: Container, onLegacy?: (l: Legacy) => void): number {
  const lang = getLang()
  const list = G.meta.pantheon ?? []
  let y = 6
  y = section(c, y, t("cxPantheon"), [list.length, list.length])
  if (!list.length) return para(c, y, t("pantheonEmpty"), { color: GREY })
  for (const e of list) {
    const row = new Container()
    const sp = sprite(heroTexture(e.sprite, e.aspects), 3, 0, 0)
    sp.position.set(8, 8)
    row.addChild(sp)
    const nm = txt(e.name[lang], { size: 18, color: palette.accent, wrap: W - 110 })
    nm.position.set(70, 6)
    row.addChild(nm)
    const info = txt(`${e.aspects.map((a) => aspectName(a, lang)).join(" / ")} · ${e.depth ? t("depth", { n: e.depth }) : t("depthNone")}\n${new Date(e.date).toLocaleDateString(lang)} · ${t("seed", { n: e.seed })}`, { size: 14, color: GREY, wrap: W - 110, lineHeight: 13 })
    info.position.set(70, 6 + nm.height + 2)
    row.addChild(info)
    let hh = Math.max(sp.height + 16, info.y + info.height + 8)
    const deckB = button(`${t("pantheonDeck")} ${e.deck.length}`, 100, 34, () => showDeck(e.deck, `${e.name[lang]} — ${t("deck")}`), { size: 15 })
    deckB.position.set(10, hh)
    row.addChild(deckB)
    if (onLegacy) {
      const lb = button(t("pantheonLegacy"), 120, 34, () => onLegacy({ name: e.name, aspects: e.aspects, passive: e.passives[0] }), { size: 15, accent: true })
      lb.position.set(118, hh)
      row.addChild(lb)
      const hint = txt(t("pantheonLegacyHint"), { size: 12, color: GREY, wrap: W - 270 })
      hint.position.set(244, hh + 2)
      row.addChild(hint)
    }
    hh += 44
    row.addChildAt(box(W - 24, hh, { border: palette.accent }), 0)
    row.position.set(12, y)
    c.addChild(row)
    y += hh + 8
  }
  return y + 10
}

export function showCodex(tab: CodexTab = "progress", onLegacy?: (l: Legacy) => void): void {
  const { layer, close } = overlayBase()
  const tabs: [CodexTab, string][] = [
    ["progress", t("cxProgress")],
    ["content", t("cxContent")],
    ["glossary", t("cxGlossary")],
    ["feats", t("cxFeats")],
    ["pantheon", t("cxPantheon")],
  ]
  const tw = (W - 16 - 16) / 5
  tabs.forEach(([id, label], i) => {
    const b = button(label, tw, 36, () => {
      if (id === tab) return
      close()
      showCodex(id, onLegacy)
    }, { accent: id === tab, size: 14 })
    b.position.set(8 + i * (tw + 4), 8)
    layer.addChild(b)
  })
  const render = tab === "progress" ? progressTab : tab === "content" ? contentTab : tab === "glossary" ? glossaryTab : tab === "pantheon" ? (c: Container) => pantheonTab(c, onLegacy && ((l: Legacy) => (close(), onLegacy(l)))) : featsTab
  scrollPanel(layer, 52, G.H - 58, render)
  const gp = tab === "feats" && playGames.available
  const closeB = button(t("close"), gp ? 150 : 180, 42, close)
  closeB.position.set(gp ? W / 2 - 156 : W / 2 - 90, G.H - 50)
  layer.addChild(closeB)
  if (gp) {
    const gpB = button("Google Play", 150, 42, () => (playGames.signedIn ? playGames.showAchievements() : playGames.signIn()), { icon: "trophy" })
    gpB.position.set(W / 2 + 6, G.H - 50)
    layer.addChild(gpB)
  }
  void inspect
}
