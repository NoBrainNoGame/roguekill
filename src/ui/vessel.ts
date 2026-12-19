import { cardHasAspect } from "../game/types"
import { inspectConsumable } from "../scenes/map"
import { Container, Graphics, Rectangle } from "pixi.js"
import { getLang, loc, t } from "../engine/i18n"
import { kinetic, press } from "../engine/pixi"
import { G, W } from "../engine/services"
import { computeMods } from "../game/mods"
import { actSteps, MAX_CONSUMABLES, MAX_DECK } from "../game/run"
import { ASPECT_PERK, aspectName, cardText, mutationText, passiveText, ultiText } from "../game/text"
import { pairSynergies, synergyText } from "../game/synergies"
import { ALL_ASPECTS, type Card, type CombatLogEntry, type RunState } from "../game/types"
import { INK, PAPER, SHADOW, palette } from "../gfx/palette"
import { glyphTexture, heroTexture, itemTexture, mutationTexture, potionTexture, passiveTexture } from "../gfx/sprites"
import { canCraft, CONSUMED_KEYS, craft, CRAFTABLE, inventory, KEYS, RESOURCE_IDS, RESOURCES, type KeyId, type ResourceId } from "../game/inventory"
import { audio } from "../engine/audio"
import { persist } from "../engine/services"
import type { Texture } from "pixi.js"
import { inspectPassive, overlayBase } from "./hud"
import { threatLabel } from "../scenes/map"
import { aspectChip, box, button, cardView, CARD_H, CARD_ROW_GAP, CARD_W, hpBar, inspectCard, sprite, txt } from "./kit"

export type VesselTab = "vessel" | "deck" | "passives" | "bag" | "journal"

const GREY = 0xa9a59b

let reopenVessel: (() => void) | null = null

export function showVessel(tab: VesselTab = "vessel"): void {
  const run = G.run
  if (!run) return
  const { layer, close } = overlayBase()
  reopenVessel = () => {
    close()
    showVessel("vessel")
  }
  const tabs: [VesselTab, string][] = [
    ["vessel", t("heroTab")],
    ["deck", `${t("deck")} ${run.deck.length}`],
    ["passives", `${t("passives")} ${run.passives.length + run.mutations.length}`],
    ["bag", getLang() === "fr" ? "Sac" : "Bag"],
    ["journal", t("journal")],
  ]
  const tw = (W - 16 - 16) / 5
  tabs.forEach(([id, label], i) => {
    const b = button(label, tw, 36, () => {
      if (id === tab) return
      close()
      showVessel(id)
    }, { accent: id === tab, size: 14 })
    b.position.set(8 + i * (tw + 4), 8)
    layer.addChild(b)
  })
  const top = 52
  const bottom = G.H - 58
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
  let h = 0
  if (tab === "vessel") h = vesselTab(run, content)
  else if (tab === "deck") h = deckTab(run, content)
  else if (tab === "journal") h = journalTab(run, content)
  else if (tab === "bag") h = bagTab(run, content, () => {
    close()
    showVessel("bag")
  })
  else h = passivesTab(run, content)
  content.hitArea = new Rectangle(0, 0, W, Math.max(viewH, h))
  let scrollY = 0
  const scrollBy = (dy: number) => {
    scrollY = Math.max(Math.min(0, viewH - h - 10), Math.min(0, scrollY + dy))
    content.y = scrollY
  }
  press(content, kin)
  if (tab === "journal") scrollBy(-1e6)
  const closeB = button(t("close"), 180, 42, close)
  closeB.position.set(W / 2 - 90, G.H - 50)
  layer.addChild(closeB)
}

function section(c: Container, y: number, title: string): number {
  const tt = txt(title, { size: 18, color: palette.accent })
  tt.position.set(12, y)
  const line = new Graphics()
  line.rect(12, y + 22, W - 24, 1).fill({ color: SHADOW })
  c.addChild(tt, line)
  return y + 30
}

function para(c: Container, y: number, text: string, o: { color?: number; size?: number; x?: number } = {}): number {
  const x = o.x ?? 12
  const tt = txt(text, { size: o.size ?? 16, color: o.color ?? PAPER, wrap: W - x - 12, lineHeight: Math.round((o.size ?? 16) * 0.9) })
  tt.position.set(x, y)
  c.addChild(tt)
  return y + tt.height + 4
}

function vesselTab(run: RunState, c: Container): number {
  const lang = getLang()
  const hp = run.combat?.hero.hp ?? run.hp
  const s = sprite(heroTexture(run.heroSprite, run.aspects), 4, 0, 0)
  s.position.set(12, 4)
  c.addChild(s)
  const nx = 12 + s.width + 12
  const name = txt(loc(run.heroName), { size: 21, color: palette.accent, wrap: W - nx - 12, lineHeight: 19 })
  name.position.set(nx, 6)
  c.addChild(name)
  let ry = 6 + name.height + 4
  const bar = hpBar(hp, run.maxHp, 90, 8)
  bar.position.set(nx, ry + 5)
  c.addChild(bar)
  const hpT = txt(`${t("hp")} ${Math.max(0, hp)}/${run.maxHp}`, { size: 17 })
  hpT.position.set(nx + 98, ry)
  c.addChild(hpT)
  ry += 22
  const stat = (glyphName: string, label: string, color: number = PAPER) => {
    const g = sprite(glyphTexture(glyphName, color === PAPER ? "paper" : "accent"), 2, 0, 0.5)
    g.position.set(nx, ry + 9)
    const tt = txt(label, { size: 17, color })
    tt.position.set(nx + 18, ry)
    c.addChild(g, tt)
    ry += 22
  }
  stat("gold", t("gold", { n: run.gold }))
  if (run.depth) stat("skull", t("depth", { n: run.depth }), palette.accent)
  if (run.corruption) stat("corruption", `${t("corruption")} ${run.corruption}`, palette.accent)
  stat("door", `${t("act", { n: run.act })} · ${run.step >= actSteps(run.act) ? "boss" : t("step", { n: run.step + 1, m: actSteps(run.act) })}`)

  let y = Math.max(s.height + 12, ry + 6)

  y = section(c, y, t("aspects"))
  let ax = 12
  for (const a of run.aspects) {
    const chip = aspectChip(a, aspectName(a, lang), 17)
    chip.position.set(ax, y)
    c.addChild(chip)
    ax += chip.width + 8
  }
  y += 26
  for (const a of run.aspects) {
    y = para(c, y, ASPECT_PERK[a][lang], { color: palette.accent, size: 15 })
    y = para(c, y, ultiText(a, lang), { color: GREY, size: 14 })
  }
  y = para(c, y, t("aspectHint2"), { color: GREY, size: 14 })

  const syns = pairSynergies(run.aspects)
  if (syns.length) {
    y = section(c, y, lang === "fr" ? "Synergies" : "Synergies")
    for (const sy of syns) {
      const [head, ...clauses] = synergyText(sy, (a) => aspectName(a, lang), lang).split("\n")
      y = para(c, y, head, { color: palette.accent, size: 16 })
      for (const l of clauses) y = para(c, y, "• " + l, { size: 15, x: 20 })
      y += 4
    }
  }

  const passive = run.passives[0]
  if (passive) {
    y = section(c, y, t("passive"))
    const row = passiveRow(passive.icon, passive.name[lang], passiveText(passive, lang), false)
    row.position.set(12, y)
    press(row, { tap: () => inspectPassive(passive), long: () => inspectPassive(passive) })
    c.addChild(row)
    y += row.height + 8
  }

  y = section(c, y, `${t("consumables")} ${run.consumables.length}/${MAX_CONSUMABLES}`)
  if (!run.consumables.length) y = para(c, y, t("noConsumable"), { color: GREY })
  for (const k of run.consumables) {
    const row = passiveRow(k.icon, k.name[lang], cardText(k.card, lang), true)
    row.position.set(12, y)
    press(row, { tap: () => inspectConsumable(k, false, () => reopenVessel?.()) })
    c.addChild(row)
    y += row.height + 6
  }

  y = section(c, y, t("runStats"))
  const st = run.stats
  const lines = [
    t("kills", { n: st.kills }),
    `${t("statVoid")} : ${st.voidKills} · ${t("statBump")} : ${st.bumpKills} · ${t("statFriendly")} : ${st.friendlyKills}`,
    `${t("statTurns")} : ${st.turns} · ${t("statDamage")} : ${st.damageTaken}`,
    `${t("statBestTurn")} : ${st.maxCardsInTurn} · ${t("statFlawless")} : ${st.flawless}`,
    t("seed", { n: run.seed }),
  ]
  const thr = threatLabel(run)
  if (thr) y = para(c, y, thr, { color: palette.accent, size: 16 })
  for (const l of lines) y = para(c, y, l, { color: GREY, size: 16 })
  return y + 10
}

function passiveRow(icon: number, name: string, text: string, potion: boolean): Container {
  const row = new Container()
  const w = W - 24
  const desc = txt(text, { size: 15, color: GREY, wrap: w - 52, lineHeight: 14 })
  const nt = txt(name, { size: 18, wrap: w - 52 })
  nt.position.set(46, 4)
  desc.position.set(46, 4 + nt.height + 2)
  const hgt = Math.max(46, desc.y + desc.height + 6)
  row.addChild(box(w, hgt, { border: SHADOW }))
  const ic = sprite(potion ? potionTexture(icon) : passiveTexture(icon), 2.5, 0.5, 0.5)
  ic.position.set(24, hgt / 2)
  row.addChild(ic)
  row.addChild(nt, desc)
  return row
}

function groupCards(cards: Card[]): { card: Card; count: number }[] {
  const out: { card: Card; count: number }[] = []
  for (const c of cards) {
    const k = JSON.stringify([c.effects, c.target, c.cost, c.upgraded])
    const g = out.find((x) => JSON.stringify([x.card.effects, x.card.target, x.card.cost, x.card.upgraded]) === k)
    if (g) g.count++
    else out.push({ card: c, count: 1 })
  }
  return out.sort((a, b) => a.card.cost - b.card.cost)
}

function deckTab(run: RunState, c: Container): number {
  const lang = getLang()
  const mods = computeMods(run)
  const order = [...run.aspects, ...ALL_ASPECTS.filter((a) => !run.aspects.includes(a)), "neutral" as const]
  let y = 4
  const cols = 4
  const gap = (W - cols * CARD_W) / (cols + 1)
  y = para(c, y, `${run.deck.length}/${MAX_DECK} · ${t("deckHint")}`, { color: GREY, size: 15 })
  for (const a of order) {
    const cards = run.deck.filter((x) => (a === "neutral" ? x.aspect === a : cardHasAspect(x, a)))
    if (!cards.length) continue
    const unit = lang === "fr" ? (cards.length > 1 ? "cartes" : "carte") : cards.length > 1 ? "cards" : "card"
    y = section(c, y + 4, `${aspectName(a, lang)} · ${cards.length} ${unit}`)
    groupCards(cards).forEach((g, i) => {
      const cv = cardView(g.card, { mods })
      cv.position.set(gap + (i % cols) * (CARD_W + gap), y + Math.floor(i / cols) * (CARD_H + CARD_ROW_GAP))
      if (g.count > 1) {
        const b = new Graphics()
        b.rect(CARD_W - 26, CARD_H - 12, 28, 16).fill({ color: palette.accent })
        const bt = txt(`×${g.count}`, { size: 15, ax: 0.5, ay: 0.5, color: INK })
        bt.position.set(CARD_W - 12, CARD_H - 4)
        cv.addChild(b, bt)
      }
      press(cv, { tap: () => inspectCard(g.card, mods), long: () => inspectCard(g.card, mods) })
      c.addChild(cv)
    })
    const n = groupCards(cards).length
    y += Math.ceil(n / cols) * (CARD_H + CARD_ROW_GAP)
  }
  return y + 10
}

export function showCombatLog(log: CombatLogEntry[], title = t("combatLog")): void {
  const { layer, close } = overlayBase()
  const head = txt(title, { size: 22, color: palette.accent, ax: 0.5 })
  head.position.set(W / 2, 12)
  layer.addChild(head)
  const top = 44
  const viewH = G.H - 58 - top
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
  const lang = getLang()
  let y = 4
  if (!log.length) y = para(content, y, t("journalEmpty"), { color: GREY })
  for (const e of log) {
    const line = e.text[lang]
    if (line.startsWith("—")) {
      const tt = txt(line.replace(/—/g, "").trim(), { size: 16, color: e.enemy ? PAPER : palette.accent })
      tt.position.set(12, y + 4)
      const bar = new Graphics()
      bar.rect(12 + tt.width + 8, y + 14, W - 36 - tt.width, 1).fill({ color: SHADOW })
      content.addChild(tt, bar)
      y += 26
      continue
    }
    const tt = txt(line, { size: 15, color: e.tone === "info" ? GREY : e.tone === "good" ? palette.accent : PAPER, wrap: W - 34, lineHeight: 14 })
    tt.position.set(22, y)
    if (e.tone === "bad") {
      const bar = new Graphics()
      bar.rect(12, y, 3, tt.height).fill({ color: palette.accent })
      content.addChild(bar)
    }
    content.addChild(tt)
    y += tt.height + 3
  }
  const h = y + 10
  content.hitArea = new Rectangle(0, 0, W, Math.max(viewH, h))
  let scrollY = 0
  const scrollBy = (dy: number) => {
    scrollY = Math.max(Math.min(0, viewH - h), Math.min(0, scrollY + dy))
    content.y = scrollY
  }
  press(content, kin)
  scrollBy(-1e6)
  const closeB = button(t("close"), 180, 42, close)
  closeB.position.set(W / 2 - 90, G.H - 50)
  layer.addChild(closeB)
}

function journalTab(run: RunState, c: Container): number {
  const lang = getLang()
  const log = run.log ?? []
  let y = 6
  const clog = run.combat?.log ?? run.lastCombatLog
  if (clog?.length) {
    const b = button(run.combat ? t("combatLog") : t("lastCombatLog"), W - 24, 36, () => showCombatLog(clog, run.combat ? t("combatLog") : t("lastCombatLog")), { size: 17, accent: !!run.combat })
    b.position.set(12, y)
    c.addChild(b)
    y += 46
  }
  if (!log.length) return para(c, y, t("journalEmpty"), { color: GREY })
  let lastAct = -1
  let lastStep = -1
  for (const e of log) {
    if (e.act !== lastAct) {
      y = section(c, y + 4, t("act", { n: e.act }))
      lastAct = e.act
      lastStep = -1
    }
    if (e.step !== lastStep) {
      const st = txt(e.step >= actSteps(e.act) ? t("doorBoss") : t("step", { n: e.step + 1, m: actSteps(e.act) }), { size: 14, color: GREY })
      st.position.set(12, y)
      c.addChild(st)
      y += 18
      lastStep = e.step
    }
    const g = sprite(glyphTexture(e.icon, e.tone === "good" ? "accent" : "paper"), 2, 0.5, 0)
    g.position.set(22, y + 4)
    if (e.tone === "info") g.alpha = 0.6
    const tt = txt(e.text[lang], { size: 16, color: e.tone === "info" ? GREY : PAPER, wrap: W - 50, lineHeight: 15 })
    tt.position.set(38, y)
    if (e.tone === "bad") {
      const bar = new Graphics()
      bar.rect(8, y - 1, 3, tt.height + 2).fill({ color: palette.accent })
      c.addChild(bar)
    }
    c.addChild(g, tt)
    y += tt.height + 6
  }
  return y + 10
}

function bagTab(run: RunState, c: Container, reopen: () => void): number {
  const lang = getLang()
  const fr = lang === "fr"
  const inv = inventory(run)
  let y = 4
  const itemRow = (tex: Texture, name: string, desc: string, x0 = 12) => {
    const s = sprite(tex, 3, 0, 0)
    s.position.set(x0, y)
    c.addChild(s)
    const n = txt(name, { size: 17, color: PAPER })
    n.position.set(x0 + 40, y)
    c.addChild(n)
    const d = txt(desc, { size: 14, color: GREY, wrap: W - x0 - 64, lineHeight: 13 })
    d.position.set(x0 + 40, y + 18)
    c.addChild(d)
    y += Math.max(34, 20 + d.height) + 8
  }
  y = section(c, y, fr ? `Objets clés (${inv.keys.length})` : `Key items (${inv.keys.length})`)
  if (!inv.keys.length) y = para(c, y, fr ? "Aucun. Fabrique-les à la table de craft, ou arrache-les aux élites et aux gardiens. Avec le bon objet, certains événements révèlent un choix plus profond." : "None. Craft them at the table below, or tear them from elites and guardians. With the right item, some events reveal a deeper choice.", { color: GREY, size: 15 }) + 6
  const counts = new Map<KeyId, number>()
  for (const k of inv.keys) counts.set(k, (counts.get(k) ?? 0) + 1)
  for (const [k, n] of counts) itemRow(itemTexture(k), `${KEYS[k].name[lang]}${n > 1 ? ` ×${n}` : ""}`, KEYS[k].desc[lang])
  y = section(c, y + 4, fr ? "Ressources" : "Resources")
  y = para(c, y, fr ? "Les ennemis en lâchent en mourant, selon leur nature." : "Enemies drop them when they die, depending on their nature.", { color: GREY, size: 14 }) + 4
  for (const r of RESOURCE_IDS) itemRow(itemTexture(r), `${RESOURCES[r].name[lang]} : ${inv.res[r] ?? 0}`, RESOURCES[r].desc[lang])
  y = section(c, y + 4, fr ? "Table de craft" : "Crafting table")
  const inCombat = !!run.combat
  if (inCombat) y = para(c, y, fr ? "Impossible de fabriquer pendant un combat." : "You cannot craft during a combat.", { color: 0xff6a6a, size: 14 }) + 4
  for (const k of CRAFTABLE) {
    const rec = KEYS[k].recipe!
    const cost = (Object.keys(rec) as ResourceId[]).map((r) => `${rec[r]} ${RESOURCES[r].name[lang]}`).join(" + ")
    const ok = canCraft(run, k) && !inCombat
    const y0 = y
    const owned = !CONSUMED_KEYS.includes(k) && inv.keys.includes(k)
    itemRow(itemTexture(k), KEYS[k].name[lang], `${cost}\n${KEYS[k].desc[lang]}`)
    const b = button(owned ? (fr ? "Possédé" : "Owned") : fr ? "Fabriquer" : "Craft", 96, 30, () => {
      if (!craft(run, k)) return
      audio.play("create")
      persist()
      reopen()
    }, { size: 14, disabled: !ok })
    b.position.set(W - 108, y0)
    c.addChild(b)
  }
  return y + 10
}

function passivesTab(run: RunState, c: Container): number {
  const lang = getLang()
  let y = 4
  y = section(c, y, `${t("passives")} (${run.passives.length})`)
  run.passives.forEach((r, i) => {
    const row = passiveRow(r.icon, `${r.name[lang]}${i === 0 ? ` · ${t("passive")}` : ""}`, passiveText(r, lang), false)
    row.position.set(12, y)
    press(row, { tap: () => inspectPassive(r), long: () => inspectPassive(r) })
    c.addChild(row)
    y += row.height + 6
  })
  y = section(c, y + 6, `${t("mutations")} (${run.mutations.length})`)
  if (!run.mutations.length) y = para(c, y, t("noMutation"), { color: GREY })
  for (const m of run.mutations) {
    const row = new Container()
    const w = W - 24
    const desc = txt(mutationText(m, lang).join(" · "), { size: 15, color: GREY, wrap: w - 52, lineHeight: 14 })
    const hgt = Math.max(46, 28 + desc.height)
    row.addChild(box(w, hgt, { border: SHADOW }))
    const ic = sprite(mutationTexture(m.icon), 2.5, 0.5, 0.5)
    ic.position.set(24, hgt / 2)
    const nt = txt(m.name[lang], { size: 18, color: palette.accent })
    nt.position.set(46, 4)
    desc.position.set(46, 24)
    row.addChild(ic, nt, desc)
    row.position.set(12, y)
    c.addChild(row)
    y += hgt + 6
  }
  return y + 10
}
