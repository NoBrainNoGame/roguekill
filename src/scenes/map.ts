import { passiveCount, threatHpMult, threatTraits } from "../game/balance"
import type { Roulette } from "../engine/roulette"
import { Fakes } from "./fakes"
import { showVessel } from "../ui/vessel"
import { ColorMatrixFilter, Container, Graphics, Rectangle, Sprite, Texture } from "pixi.js"
import { audio } from "../engine/audio"
import { buzz } from "../engine/haptics"
import { getLang, loc, t, type UiKey } from "../engine/i18n"
import { Scene, press, triggerGlitch } from "../engine/pixi"
import { G, W, exitQuickBattle, persist } from "../engine/services"
import { computeMods, countBanes } from "../game/mods"
import { advance, goBack, rewardPassiveTaken, takeRewardMutation,
  applyPick,
  buyShopItem,
  enterDoor,
  MIN_DECK,
  resolveEvent,
  restHeal,
  restHealRate,
  restHealAmount,
  freeRewardsLeft,
  takeAllFree,
  takeGold,
  takeRewardCard,
  takeRewardConsumable,
  takeRewardPassive, discardConsumable } from "../game/run"
import { aspectName, cardArchetype, cardDiff, cardKeywords, cardText, FX_NAME, KEYWORDS, mainValue, mutationText, passiveText, targetingText } from "../game/text"
import type { Aspect, AutoKind, Card, Consumable, Loc, Mutation, PickPurpose, Passive, RunState } from "../game/types"
import { cardAspects } from "../game/types"
import { upgradeCard } from "../gen/cards"
import { INK, PAPER, SHADOW, palette } from "../gfx/palette"
import { cardIcon, doorTexture, glyphTexture, mutationTexture, potionTex, passiveTex, passiveTexture, speciesTexture } from "../gfx/sprites"
import { abandonRun, inspectPassive, overlayBase, passiveStrip, showDeck, showMenu } from "../ui/hud"
import { deckReactions } from "../game/reactions"
import { generateEvent, keyEventFor } from "../gen/events"
import { engraveCard, engraveOptions, ENGRAVE_STEPS, TK_LABEL, type EngraveState, type EngraveStep, type FxDef } from "../gen/cards"
import { autoName } from "../game/automata"
import { fxUnlocked } from "../game/unlocks"
import { unlockedAspects } from "../game/meta"
import { Rng, seedFrom } from "../engine/rng"
import { actSteps, canSell, finalActOpen, finishEngraving, MAX_SALES, salesLeft, sellItem, sellPrice, type SellKind } from "../game/run"
import { canCraft, CONSUMED_KEYS, craft, CRAFTABLE, inventory, KEYS, RESOURCES, resText, type KeyId, type ResourceId } from "../game/inventory"
import { itemTexture } from "../gfx/sprites"
import { REACTION } from "../game/text"
import { BIG_H, box, button, cardView, CARD_H, CARD_ROW_GAP, CARD_W, closeInspector, gainFx, glyph, shardFly, inspect, inspectCard, type InspectLine, rarityColor, rarityFx, rarityThick, sprite, toast, txt } from "../ui/kit"
import { applyRunAccent } from "./menus"
import { grossWords, healFx, rainbowPulse, screenFlash, type WaveCtx, wavePulse } from "../ui/screenfx"

abstract class MapScene extends Scene {
  protected craftReady = false

  onInventoryChanged(): void {
    this.rebuild()
  }

  protected _onTick(): void {
    super._onTick()
    if (!this.craftReady || this.roulette || G.lock || G.overlay.children.length || this.state !== "active") return
    this.craftReady = false
    const run = G.run
    if (!run || run.combat) return
    const k = pendingCraft(run)
    if (k) craftPrompt(this, run, k)
  }

  protected header(): number {
    const run = G.run!
    applyRunAccent()
    audio.setDrone(run.act, run.corruption)
    audio.setCombat(false)
    const bar = this.topBarFor()
    this.root.addChild(bar)
    const cols = Math.min(3, run.consumables.length)
    const strip = passiveStrip(run, W - 60 - cols * 24)
    strip.position.set(10, 36)
    this.root.addChild(strip)
    const x = W - 10 - cols * 24
    run.consumables.forEach((k, i) => {
      const s = sprite(potionTex(k), 2, 0, 0)
      s.position.set(x + (i % 3) * 24, 36 + Math.floor(i / 3) * 25)
      press(s, { tap: () => inspectConsumable(k), long: () => inspectConsumable(k) })
      this.root.addChild(s)
    })
    const bag = sprite(itemTexture("bag"), 2, 0, 0)
    bag.position.set(x - 30, 36)
    press(bag, { tap: () => showVessel("bag"), long: () => showVessel("bag") })
    this.root.addChild(bag)
    const nk = inventory(run).keys.length
    if (nk) {
      const badge = txt(String(nk), { size: 12, color: palette.accent, ax: 0.5 })
      badge.position.set(x - 30 + 12, 58)
      this.root.addChild(badge)
    }
    this.craftReady = true
    return 36 + Math.max(run.consumables.length > 3 ? 50 : 26, strip.height) + 8
  }

  protected topBarFor(): Container {
    return topBarWithMenu(this)
  }
}

export function topBarWithMenu(scene: Scene, hp?: number, maxHp?: number, block = 0): Container {
  const run = G.run!
  return topBar2(run, hp, maxHp, block, () =>
    showMenu(
      () => {
        if (G.run?.quick) {
          exitQuickBattle()
          audio.setCombat(false)
          audio.setDoom(false)
        }
        scene.go("title")
      },
      () => {
        if (G.run?.quick) {
          exitQuickBattle()
          audio.setCombat(false)
          audio.setDoom(false)
          scene.go("title")
          return
        }
        abandonRun()
        scene.go()
      },
      () => scene.rebuild(),
    ),
  )
}

import { topBar } from "../ui/hud"
function topBar2(run: NonNullable<typeof G.run>, hp: number | undefined, maxHp: number | undefined, block: number, onMenu: () => void): Container {
  return topBar(run, onMenu, hp ?? run.hp, maxHp ?? run.maxHp, block)
}

export function inspectConsumable(k: Consumable, confirm = false, after?: () => void): void {
  const run = G.run
  const owned = !!run?.consumables.some((x) => x.uid === k.uid)
  const lines: InspectLine[] = [{ text: cardText(k.card, getLang()) }, { text: t("consumable"), color: 0xa9a59b, size: 15 }]
  if (owned && run) {
    lines.push(
      confirm
        ? { text: t("discardSure"), color: palette.accent, size: 16, chips: [{ label: t("discardYes"), act: () => {
            closeInspector()
            if (!discardConsumable(run, k.uid)) return
            audio.play("ui")
            persist()
            ;(G.scene as { onInventoryChanged?: () => void } | null)?.onInventoryChanged?.()
            after?.()
            toast(t("discarded", { n: k.name[getLang()] }), 70)
          } }, { label: t("cancel"), act: () => inspectConsumable(k, false, after) }] }
        : { text: "", chips: [{ label: t("throwAway"), act: () => inspectConsumable(k, true, after) }] },
    )
  }
  inspect(k.name[getLang()], lines, { icon: potionTex(k) })
}

function cardOffer(card: Card, onTake: () => void, takeLabel = t("take"), disabled = false): void {
  closeInspector()
  const layer = new Container()
  const bg = new Graphics()
  bg.rect(-200, -200, W + 400, G.H + 400).fill({ color: INK, alpha: 0.92 })
  bg.eventMode = "static"
  layer.addChild(bg)
  const mods = G.run ? computeMods(G.run) : undefined
  const big = cardView(card, { big: true, mods })
  big.position.set(W / 2 - 75, 40)
  layer.addChild(big)
  press(big, { tap: () => inspectCard(card, mods), long: () => inspectCard(card, mods) })
  const lang = getLang()
  const kw = txt(t(card.rarity) + (card.upgraded ? " · " + t("upgraded") : ""), { size: 18, ax: 0.5, color: 0xa9a59b })
  kw.position.set(W / 2, 50 + BIG_H)
  layer.addChild(kw)
  {
    const fr = lang === "fr"
    let yy = kw.y + kw.height + 6
    const limit = G.H - 140
    const add = (s: string, color: number, size = 15) => {
      const l = txt(s, { size, wrap: W - 40, color, lineHeight: size - 1 })
      if (yy + l.height > limit) {
        l.destroy()
        return false
      }
      l.position.set(20, yy)
      layer.addChild(l)
      yy += l.height + 4
      return true
    }
    add(`${fr ? `Coût : ${card.cost} énergie` : `Cost: ${card.cost} energy`} · ${targetingText(card.target, lang)}`, PAPER, 16)
    const targetKeys = new Set(["self", "adjacent", "line", "ranged", "arc", "beam", "nova", "cell", "blink", "dash"])
    for (const k of cardKeywords(card)) {
      if (targetKeys.has(k)) continue
      const d = KEYWORDS[k]
      if (d && !add(`◆ ${d[lang]}`, 0xa9a59b)) break
    }
  }
  const close = () => {
    if (!layer.destroyed) layer.destroy({ children: true })
  }
  press(bg, { tap: close, allowWhenLocked: true })
  const take = button(takeLabel, 200, 46, () => {
    close()
    onTake()
  }, { accent: !disabled, disabled })
  take.position.set(W / 2 - 100, G.H - 130)
  layer.addChild(take)
  const back = button(t("cancel"), 200, 42, close)
  back.position.set(W / 2 - 100, G.H - 74)
  layer.addChild(back)
  G.overlay.addChild(layer)
}

function passiveTile(rel: Passive, w: number, h: number, state: "open" | "chosen" | "lost"): Container {
  const c = new Container()
  const chosen = state === "chosen"
  const lost = state === "lost" || chosen
  c.addChild(box(w, h, { border: lost ? SHADOW : rarityColor(rel.rarity), thick: lost ? 2 : rarityThick(rel.rarity) }))
  if (!lost) rarityFx(c, w, h, rel.rarity, 44, h - 4)
  const lang = getLang()
  const ic = sprite(passiveTex(rel), 3, 0.5, 0.5)
  ic.position.set(w / 2, 26)
  if (lost) ic.alpha = 0.3
  c.addChild(ic)
  const name = txt(rel.name[lang], { size: 17, ax: 0.5, align: "center", wrap: w - 10, color: lost ? SHADOW : PAPER, lineHeight: 15 })
  name.position.set(w / 2, 48)
  c.addChild(name)
  const top = 50 + name.height + 2
  const room = h - top - 18
  let size = 15
  let desc = txt(passiveText(rel, lang), { size, ax: 0.5, align: "center", wrap: w - 10, color: lost ? SHADOW : 0xa9a59b, lineHeight: Math.round(size * 0.85) })
  while (desc.height > room && size > 10) {
    desc.destroy()
    size -= 1
    desc = txt(passiveText(rel, lang), { size, ax: 0.5, align: "center", wrap: w - 10, color: lost ? SHADOW : 0xa9a59b, lineHeight: Math.round(size * 0.85) })
  }
  desc.position.set(w / 2, top)
  c.addChild(desc)
  const foot = txt(chosen ? t("taken") : t(rel.rarity), { size: 14, ax: 0.5, ay: 1, color: lost && !chosen ? SHADOW : palette.accent })
  foot.position.set(w / 2, h - 3)
  c.addChild(foot)
  if (state === "lost") c.alpha = 0.5
  return c
}

function passiveOffer(rel: Passive, onTake: () => void): void {
  closeInspector()
  const layer = new Container()
  const bg = new Graphics()
  bg.rect(-200, -200, W + 400, G.H + 400).fill({ color: INK, alpha: 0.92 })
  bg.eventMode = "static"
  layer.addChild(bg)
  const tile = passiveTile(rel, 220, 230, "open")
  tile.position.set(W / 2 - 110, 40)
  layer.addChild(tile)
  press(tile, { tap: () => inspectPassive(rel), long: () => inspectPassive(rel) })
  const close = () => layer.destroy({ children: true })
  const take = button(t("take"), 200, 46, () => {
    close()
    onTake()
  }, { accent: true })
  take.position.set(W / 2 - 100, G.H - 130)
  layer.addChild(take)
  const back = button(t("cancel"), 200, 42, close)
  back.position.set(W / 2 - 100, G.H - 74)
  layer.addChild(back)
  G.overlay.addChild(layer)
}

const DOOR_LABEL: Record<string, UiKey> = {
  combat: "doorCombat",
  elite: "doorElite",
  rest: "doorRest",
  shop: "doorShop",
  event: "doorEvent",
  treasure: "doorTreasure",
  rift: "doorRift",
  boss: "doorBoss",
  guardian: "doorGuardian",
}

const shownDoor = (d: { type: string }): string => ((G.run?.act ?? 1) >= 4 ? (d.type === "combat" ? "elite" : d.type === "elite" ? "guardian" : d.type) : d.type)

export class DoorsScene extends MapScene {
  private track(y: number): void {
    const run = G.run!
    const n = actSteps(run.act) + 1
    const gap = Math.min(40, 300 / (n - 1))
    const x0 = W / 2 - ((n - 1) * gap) / 2
    const g = new Graphics()
    g.rect(x0, y - 1, (n - 1) * gap, 2).fill({ color: SHADOW })
    this.root.addChild(g)
    for (let i = 0; i < n; i++) {
      const x = x0 + i * gap
      const boss = i === n - 1
      const past = i < run.step
      const cur = i === run.step
      if (boss) {
        const s = sprite(glyphTexture("skull", cur ? "accent" : "paper"), 3)
        s.position.set(x, y)
        this.root.addChild(s)
      } else {
        const d = new Graphics()
        const r = cur ? 7 : 5
        d.rect(x - r, y - r, r * 2, r * 2).fill({ color: cur ? palette.accent : past ? PAPER : INK })
        d.rect(x - r, y - r, r * 2, r * 2).stroke({ color: cur ? palette.accent : past ? PAPER : SHADOW, width: 2 })
        this.root.addChild(d)
      }
    }
    const lbl = txt(`${t("act", { n: run.act })}/${run.act >= 4 || finalActOpen(run) ? 4 : 3}`, { size: 15, ax: 0.5, color: 0x8a877f })
    lbl.position.set(W / 2, y + 12)
    this.root.addChild(lbl)
  }

  build(): void {
    const run = G.run!
    let y = this.header()
    const head = txt(`${t("act", { n: run.act })} — ${t("chooseDoor")}`, { size: 22, ax: 0.5, color: palette.accent })
    head.position.set(W / 2, y)
    this.root.addChild(head)
    y += 30
    const tl = threatLabel(run)
    if (tl) {
      const th = txt(tl, { size: 16, ax: 0.5, color: 0xa9a59b, align: "center", wrap: W - 20 })
      th.position.set(W / 2, y)
      press(th, { tap: () => inspect(t("passives"), [t("threatHint")]), long: () => inspect(t("passives"), [t("threatHint")]) })
      this.root.addChild(th)
      y += th.height + 4
    }
    y += 4
    if (run.actRepair !== undefined) {
      const fr = getLang() === "fr"
      const n = run.actRepair
      delete run.actRepair
      persist()
      if (n > 0) healFx(n)
      gainFx(n > 0 ? `+${n} ${fr ? "PV" : "HP"}` : fr ? "Coque intacte" : "Hull intact", 0x3cff78, G.H * 0.32, fr ? `Réparation de fin d'acte · ${run.hp}/${run.maxHp}` : `End-of-act repair · ${run.hp}/${run.maxHp}`)
    }
    const doors = run.doors
    const n = doors.length
    const dw = n <= 2 ? 140 : n === 3 ? 104 : 80
    const gap = (W - n * dw) / (n + 1)
    const doorH = Math.min(G.H - y - 150, 300)
    const free = G.H - 130 - y - doorH
    if (free > 0) y += Math.floor(free * 0.35)
    this.track(G.H - 104)
    const roll = this.startRoulette(`d:${run.seed}:${run.act}:${run.step}`)
    const fakes = new Fakes(run)
    const keys = inventory(run).keys
    const eventOf = (d: (typeof doors)[number]) => generateEvent(new Rng(d.seed), run.unlocked, { hp: run.hp, gold: run.gold, deckSize: run.deck.length, keys, lucky: run.aspects.includes("quantum"), greedy: run.aspects.includes("predation"), banes: countBanes(run) }, d.type === "rift", d.event)
    const knownTitle = (d: (typeof doors)[number]) => (d.type === "event" && !d.veiled && d.event && run.knownEvents?.includes(d.event) ? eventOf(d).title[getLang()] : undefined)
    const reveal = (d: (typeof doors)[number]) => {
      const k = keyEventFor(d.type === "rift" ? "rift" : d.event, keys)
      if (!k) return null
      const ev = eventOf(d)
      const ch = ev.choices.find((x) => (x as { need?: string }).need === k)
      return { key: k, title: ev.title, choice: ch }
    }
    const doorView = (d: { type: string; veiled: boolean; seed: number }, rv?: ReturnType<typeof reveal>, title?: string) => {
      const c = new Container()
      const tex = doorTexture(d.type, d.veiled, d.seed)
      const scale = Math.min(dw / 26, (doorH - 70) / 36)
      const s = sprite(tex, scale, 0.5, 0)
      s.position.set(dw / 2, 0)
      c.addChild(s)
      if (!d.veiled) {
        const iconName = d.type === "combat" ? "strike" : d.type === "elite" ? "skull" : d.type === "boss" ? "skull" : d.type === "rest" ? "heart" : d.type === "shop" ? "gold" : d.type === "treasure" ? "lob" : d.type === "rift" ? "curse" : "veiled"
        const ic = sprite(glyphTexture(iconName, d.type === "boss" || d.type === "elite" ? "accent" : "paper"), 4)
        ic.position.set(dw / 2, s.height * 0.62)
        c.addChild(ic)
      } else {
        const ic = sprite(glyphTexture("veiled", "accent"), 4)
        ic.position.set(dw / 2, s.height * 0.62)
        c.addChild(ic)
      }
      if (rv) {
        const label = txt(rv.title[getLang()], { size: 17, ax: 0.5, color: palette.accent, align: "center", wrap: dw + gap - 4, lineHeight: 17 })
        label.position.set(dw / 2, s.height + 6)
        c.addChild(label)
        if (rv.choice) {
          const cl = txt(rv.choice.label[getLang()], { size: 15, ax: 0.5, color: PAPER, align: "center", wrap: dw + gap - 6, lineHeight: 15 })
          cl.position.set(dw / 2, s.height + 8 + label.height)
          c.addChild(cl)
          const hint = txt(rv.choice.hint[getLang()], { size: 13, ax: 0.5, color: 0xa9a59b, align: "center", wrap: dw + gap - 6, lineHeight: 13 })
          if (hint.height <= 56) {
            hint.position.set(dw / 2, cl.y + cl.height + 2)
            c.addChild(hint)
          } else {
            const more = txt(getLang() === "fr" ? "Maintiens pour le détail" : "Hold for details", { size: 13, ax: 0.5, color: 0xa9a59b, align: "center", wrap: dw + gap - 6, lineHeight: 13 })
            more.position.set(dw / 2, cl.y + cl.height + 2)
            c.addChild(more)
          }
        }
        return c
      }
      const label = txt(d.veiled ? t("doorVeiled") : (title ?? t(DOOR_LABEL[shownDoor(d)])), { size: title ? 17 : 20, lineHeight: title ? 17 : undefined, ax: 0.5, color: d.type === "boss" || d.type === "elite" || shownDoor(d) === "elite" ? palette.accent : PAPER, align: "center", wrap: dw + gap - 4 })
      label.position.set(dw / 2, s.height + 6)
      c.addChild(label)
      const hintKey = (d.veiled ? "doorVeiledHint" : DOOR_LABEL[shownDoor(d)] + "Hint") as UiKey
      const hint = txt(t(hintKey), { size: 15, ax: 0.5, color: 0xa9a59b, align: "center", wrap: dw + gap - 6, lineHeight: 14 })
      hint.position.set(dw / 2, s.height + 10 + label.height)
      c.addChild(hint)
      return c
    }
    doors.forEach((d, i) => {
      const hintKey = (d.veiled ? "doorVeiledHint" : DOOR_LABEL[shownDoor(d)] + "Hint") as UiKey
      const rv = reveal(d)
      const title = knownTitle(d)
      const c = rv ? doorView({ ...d, veiled: false }, rv) : doorView(d, undefined, title)
      c.position.set(gap + i * (dw + gap), y)
      press(c, {
        tap: () => {
          audio.play("door")
          buzz(20)
          triggerGlitch(0.5, 180)
          enterDoor(run, i)
          if (d.veiled) gainFx(run.event ? loc(run.event.title) : t(DOOR_LABEL[shownDoor(d)]), palette.accent, G.H * 0.35, getLang() === "fr" ? "Derrière le voile…" : "Behind the veil…")
          this.go()
        },
        long: () =>
          rv
            ? inspect(rv.title[getLang()], [`${t(DOOR_LABEL[shownDoor(d)])} — ✦ ${KEYS[rv.key].name[getLang()]}`, ...(rv.choice ? [`${rv.choice.label[getLang()]}${getLang() === "fr" ? " : " : ": "}${rv.choice.hint[getLang()]}`] : [])])
            : inspect(d.veiled ? t("doorVeiled") : (title ?? t(DOOR_LABEL[shownDoor(d)])), [t(hintKey)]),
      })
      this.root.addChild(c)
      const keyed = rv?.key
      if (keyed) {
        const fx = new ColorMatrixFilter()
        c.filters = [fx]
        const start = performance.now()
        const tick = () => {
          if (c.destroyed) return G.app.ticker.remove(tick)
          fx.hue(((performance.now() - start) / 6) % 360, false)
        }
        G.app.ticker.add(tick)
        const tag = txt(`✦ ${KEYS[keyed].name[getLang()]}`, { size: 14, ax: 0.5, ay: 1, color: palette.accent, align: "center", wrap: dw + gap - 6, lineHeight: 14 })
        tag.position.set(dw / 2, -4)
        c.addChild(tag)
      }
      roll?.wrap(c, 500 + i * 450, () => doorView({ type: fakes.door(), veiled: false, seed: fakes.number(0, 99) }))
    })
    const backable = !!run.back
    const deckB = button(t("vessel"), backable ? 130 : 150, 40, () => showVessel())
    deckB.position.set(backable ? W / 2 + 6 : W / 2 - 75, G.H - 56)
    this.root.addChild(deckB)
    if (backable) {
      const bs = run.back!.screen
      const fr = getLang() === "fr"
      const where = bs === "shop" ? (fr ? "au bazar" : "to the bazaar") : bs === "event" ? (fr ? "à l'événement" : "to the event") : bs === "rest" ? (fr ? "à l'escale" : "to the stopover") : fr ? "aux récompenses" : "to the rewards"
      const backB = button(`◂ ${t("back")}`, 130, 40, () => {
        if (!goBack(run)) return
        persist()
        this.go()
      })
      backB.position.set(W / 2 - 136, G.H - 56)
      this.root.addChild(backB)
      const bt = txt(fr ? `Revenir ${where}` : `Go back ${where}`, { size: 13, ax: 0.5, ay: 1, color: 0x8a877f })
      bt.position.set(W / 2 - 71, G.H - 58)
      this.root.addChild(bt)
    }
  }
}

export interface TrackHost {
  root: Container
}

function linkLabel(card: Card, run: RunState): string | null {
  const lang = getLang()
  const r = deckReactions(card, run.deck)
  if (r.length) return "⛓ " + r.slice(0, 2).map((id) => REACTION[id].name[lang]).join(", ") + " ⓘ"
  if (card.aspects && card.aspects.length > 1) return lang === "fr" ? "✦ Multi-lignée" : "✦ Multi-lineage"
  if (card.aspect !== "neutral" && !run.aspects.includes(card.aspect)) return lang === "fr" ? "Autre lignée" : "Other lineage"
  return null
}

function linkText(card: Card, run: RunState, x: number, y: number, parent: Container, maxW = CARD_W + 36): Container | null {
  const link = linkLabel(card, run)
  if (!link) return null
  const lt = txt(link, { size: 13, ax: 0.5, color: palette.accent })
  if (lt.width > maxW) lt.scale.set(maxW / lt.width)
  lt.position.set(x, y)
  parent.addChild(lt)
  const r = deckReactions(card, run.deck)
  if (!r.length) return lt
  const lang = getLang()
  const show = () =>
    inspect(lang === "fr" ? "Réaction" : "Reaction", [
      lang === "fr" ? "Cette carte déclenche une réaction en combinaison avec des cartes de ton deck :" : "This card triggers a reaction combined with cards in your deck:",
      ...r.map((id) => `${REACTION[id].name[lang]} — ${REACTION[id].desc[lang]}`),
    ])
  press(lt, { tap: show, long: show })
  return lt
}

export function engraveOverlay(run: RunState, rarity: Card["rarity"], seed: number, onDone: (card: Card) => void): void {
  const lang = getLang()
  const fr = lang === "fr"
  const layer = new Container()
  G.overlay.addChild(layer)
  const st: EngraveState = {}
  let stepIdx = 0
  const uid = `c${run.uid + 1}`
  const unlocked = unlockedAspects(run.unlocked)
  const fxOk = (d: FxDef) => fxUnlocked(run.unlocked, d.id, d.aspect)
  const STEP_TITLE: Record<EngraveStep, Loc> = {
    aspect: { fr: "Choisis une lignée", en: "Pick a lineage" },
    main: { fr: "Choisis l'effet principal", en: "Pick the main effect" },
    tk: { fr: "Choisis le ciblage", en: "Pick the targeting" },
    rider: { fr: "Ajoute un effet secondaire", en: "Add a secondary effect" },
    cost: { fr: "Choisis le coût (+ cher = + fort)", en: "Pick the cost (pricier = stronger)" },
  }
  const fxLabel = (id: string): string => {
    if (id === "none") return fr ? "Aucun" : "None"
    if (id.startsWith("summon:")) return `${FX_NAME.summon?.[lang] ?? "Invocation"} : ${autoName(id.slice(7) as AutoKind, lang)}`
    return FX_NAME[id]?.[lang] ?? id
  }
  const preview = (s: EngraveState) => engraveCard(s, { uid, rarity, seed: seed + 101 })
  const render = () => {
    for (const ch of layer.removeChildren()) ch.destroy({ children: true })
    const bg = new Graphics()
    bg.rect(-200, -200, W + 400, G.H + 400).fill({ color: INK, alpha: 0.95 })
    bg.eventMode = "static"
    layer.addChild(bg)
    const done = stepIdx >= ENGRAVE_STEPS.length
    const step = ENGRAVE_STEPS[Math.min(stepIdx, ENGRAVE_STEPS.length - 1)]
    const head = txt(done ? (fr ? "Ta carte est prête" : "Your card is ready") : `${stepIdx + 1}/${ENGRAVE_STEPS.length} · ${STEP_TITLE[step][lang]}`, { size: 20, ax: 0.5, color: palette.accent, align: "center", wrap: W - 30 })
    head.position.set(W / 2, 14)
    layer.addChild(head)
    const opts = done ? [] : engraveOptions(new Rng(seedFrom(seed, step, JSON.stringify(st))), step, st, { heroAspects: run.aspects, unlocked, fxOk })
    const card = preview(st)
    let y = 44
    if (card) {
      const big = cardView(card, { big: true, hide: { cost: st.cost === undefined, target: !st.tk, text: !st.main } })
      big.position.set(W / 2 - 75, y)
      layer.addChild(big)
      if (st.main) press(big, { tap: () => inspectCard(card), long: () => inspectCard(card) })
      y += BIG_H + 10
      if (!st.main) {
        const blank = fr ? (st.aspect ? `${aspectName(st.aspect, lang)} · carte vierge` : "Carte vierge") : st.aspect ? `${aspectName(st.aspect, lang)} · blank card` : "Blank card"
        const ct = txt(blank, { size: 15, ax: 0.5, align: "center", wrap: W - 40, color: 0xa9a59b })
        ct.position.set(W / 2, y)
        layer.addChild(ct)
        y += ct.height + 10
      }
    }
    const pickNext = (next: EngraveState) => {
      Object.keys(st).forEach((k) => delete (st as Record<string, unknown>)[k])
      Object.assign(st, next)
      stepIdx += 1
      audio.play("card")
      render()
    }
    const cols = Math.max(1, opts.length)
    const gap = (W - cols * CARD_W) / (cols + 1)
    let rowH = 0
    opts.forEach((o, i) => {
      let label = o
      let next: EngraveState = { ...st }
      if (step === "aspect") {
        label = aspectName(o, lang)
        next = { aspect: o as Aspect }
      } else if (step === "main") {
        label = fxLabel(o)
        next = { aspect: st.aspect, main: o }
      } else if (step === "tk") {
        label = TK_LABEL[o]?.[lang] ?? o
        next = { ...st, tk: o }
      } else if (step === "rider") {
        label = fxLabel(o)
        next = { ...st, rider: o }
      } else {
        label = t("cost", { n: o })
        next = { ...st, cost: Number(o) }
      }
      const c2 = step === "aspect" ? undefined : preview(next)
      if (!c2) {
        const b = button(label, W - 40, 42, () => pickNext(next), { size: 17 })
        b.position.set(20, y)
        layer.addChild(b)
        y += 48
        return
      }
      const x = gap + i * (CARD_W + gap)
      const cv = cardView(c2, { hide: { cost: next.cost === undefined, target: !next.tk } })
      cv.position.set(x, y)
      press(cv, { tap: () => pickNext(next), long: () => inspectCard(c2) })
      layer.addChild(cv)
      const lt = txt(label, { size: 13, ax: 0.5, align: "center", wrap: CARD_W + gap - 4, color: palette.accent })
      lt.position.set(x + CARD_W / 2, y + CARD_H + 12)
      layer.addChild(lt)
      rowH = Math.max(rowH, CARD_H + 15 + lt.height)
    })
    y += rowH ? rowH + 8 : 0
    if (done && card) {
      const ok = button(fr ? "Graver" : "Engrave", W - 40, 48, () => {
        if (!layer.destroyed) layer.destroy({ children: true })
        onDone(card)
      }, { accent: true, icon: "deck" })
      ok.position.set(20, y)
      layer.addChild(ok)
      y += 54
    }
    const by = G.H - 56
    if (stepIdx > 0) {
      const back = button(fr ? "‹ Étape précédente" : "‹ Previous step", (W - 50) / 2, 42, () => {
        stepIdx -= 1
        const s = ENGRAVE_STEPS[stepIdx]
        if (s === "aspect") Object.keys(st).forEach((k) => delete (st as Record<string, unknown>)[k])
        else if (s === "main") {
          delete st.main
          delete st.tk
          delete st.rider
          delete st.cost
        } else delete (st as Record<string, unknown>)[s]
        render()
      }, { size: 15 })
      back.position.set(20, by)
      layer.addChild(back)
    }
    const cancel = button(t("cancel"), (W - 50) / 2, 42, () => {
      if (!layer.destroyed) layer.destroy({ children: true })
    }, { size: 15 })
    cancel.position.set(W / 2 + 5, by)
    layer.addChild(cancel)
  }
  render()
}

let beamTex: Texture | null = null
function beamTexture(): Texture {
  if (beamTex) return beamTex
  const cv = document.createElement("canvas")
  cv.width = 32
  cv.height = 256
  const x = cv.getContext("2d")!
  const h = x.createLinearGradient(0, 0, 32, 0)
  h.addColorStop(0, "rgba(255,255,255,0)")
  h.addColorStop(0.5, "rgba(255,255,255,1)")
  h.addColorStop(1, "rgba(255,255,255,0)")
  x.fillStyle = h
  x.fillRect(0, 0, 32, 256)
  x.globalCompositeOperation = "destination-in"
  const v = x.createLinearGradient(0, 256, 0, 0)
  v.addColorStop(0, "rgba(255,255,255,1)")
  v.addColorStop(0.35, "rgba(255,255,255,0.6)")
  v.addColorStop(1, "rgba(255,255,255,0)")
  x.fillStyle = v
  x.fillRect(0, 0, 32, 256)
  beamTex = Texture.from(cv)
  return beamTex
}

let bloomTex: Texture | null = null
function bloomTexture(): Texture {
  if (bloomTex) return bloomTex
  const cv = document.createElement("canvas")
  cv.width = cv.height = 256
  const x = cv.getContext("2d")!
  const g = x.createRadialGradient(128, 128, 0, 128, 128, 128)
  g.addColorStop(0, "rgba(255,255,255,1)")
  g.addColorStop(0.18, "rgba(255,255,255,0.95)")
  g.addColorStop(0.45, "rgba(255,255,255,0.35)")
  g.addColorStop(1, "rgba(255,255,255,0)")
  x.fillStyle = g
  x.fillRect(0, 0, 256, 256)
  bloomTex = Texture.from(cv)
  return bloomTex
}

function pendingCraft(run: RunState): KeyId | null {
  run.craftAck = (run.craftAck ?? []).filter((k) => canCraft(run, k as KeyId))
  return CRAFTABLE.find((k) => canCraft(run, k) && !run.craftAck!.includes(k)) ?? null
}

function craftPrompt(scene: MapScene, run: RunState, k: KeyId): void {
  const lang = getLang()
  const { layer, close } = overlayBase()
  audio.play("passive")
  const rec = KEYS[k].recipe!
  let y = Math.max(60, G.H / 2 - 230)
  const title = txt(t("craftTitle"), { size: 22, title: true, ax: 0.5, color: palette.accent, wrap: W - 30, align: "center" })
  title.position.set(W / 2, y)
  y += 46
  const body = txt(t("craftBody"), { size: 15, ax: 0.5, color: 0xa9a59b, align: "center", wrap: W - 60 })
  body.position.set(W / 2, y)
  y += body.height + 18
  const ic = sprite(itemTexture(k), 6, 0.5, 0.5)
  ic.position.set(W / 2, y + 34)
  y += 80
  const nm = txt(KEYS[k].name[lang], { size: 22, ax: 0.5, color: PAPER })
  nm.position.set(W / 2, y)
  y += 32
  const owned = inventory(run).keys.filter((x) => x === k).length
  const own = txt(lang === "fr" ? (owned ? `Tu en possèdes déjà ${owned}` : "Tu n'en possèdes aucun") : owned ? `You already own ${owned}` : "You don't own any", { size: 15, ax: 0.5, color: owned ? palette.accent : 0xa9a59b })
  own.position.set(W / 2, y)
  layer.addChild(own)
  y += 26
  const once = CONSUMED_KEYS.includes(k)
  const use = txt(lang === "fr" ? (once ? "Consommable : disparaît à l'usage" : "Permanent : ne s'use pas") : once ? "Consumable: used up when used" : "Permanent: never wears out", { size: 14, ax: 0.5, color: once ? 0xa9a59b : palette.accent })
  use.position.set(W / 2, y)
  layer.addChild(use)
  y += 24
  const desc = txt(KEYS[k].desc[lang], { size: 14, ax: 0.5, color: 0xa9a59b, align: "center", wrap: W - 60 })
  desc.position.set(W / 2, y)
  y += desc.height + 16
  layer.addChild(title, body, ic, nm, desc)
  const inv = inventory(run)
  const ids = Object.keys(rec) as ResourceId[]
  for (const r of ids) {
    const row = new Container()
    const ri = sprite(itemTexture(r), 2.5, 0, 0.5)
    ri.position.set(0, 10)
    const rt = txt(`${rec[r]} ${RESOURCES[r].name[lang]}`, { size: 15, color: PAPER })
    rt.position.set(30, 1)
    const have = txt(lang === "fr" ? ` · tu en as ${inv.res[r] ?? 0}` : ` · you have ${inv.res[r] ?? 0}`, { size: 13, color: palette.accent })
    have.position.set(30 + rt.width, 3)
    row.addChild(ri, rt, have)
    row.position.set(Math.round(W / 2 - (30 + rt.width + have.width) / 2), y)
    layer.addChild(row)
    y += 26
  }
  y += 14
  const done = () => {
    run.craftAck = [...(run.craftAck ?? []).filter((x) => x !== k), k]
    persist()
    close()
    scene.onInventoryChanged()
  }
  const go = button(t("craftDo"), W - 80, 48, () => {
    if (craft(run, k)) {
      audio.play("create")
      buzz([20, 30, 40])
      toast(`${KEYS[k].name[lang]} +1`)
    }
    done()
  }, { accent: true, icon: "gear" })
  go.position.set(40, y)
  const keep = button(t("craftKeep"), W - 80, 42, done, { size: 15 })
  keep.position.set(40, y + 58)
  const hint = txt(t("craftKeepHint"), { size: 12, ax: 0.5, color: 0xa9a59b, align: "center", wrap: W - 60 })
  hint.position.set(W / 2, y + 108)
  layer.addChild(go, keep, hint)
}

const hueHex = (h: number, l = 0.6): number => {
  const f = (n: number) => {
    const k = (n + h * 12) % 12
    const a = Math.min(l, 1 - l)
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
  }
  return (f(0) << 16) | (f(8) << 8) | f(4)
}

export class RewardScene extends MapScene {
  private anim: ((now: number) => boolean) | null = null

  protected _onTick(): void {
    super._onTick()
    if (this.anim && !this.anim(performance.now())) this.anim = null
  }

  private chestRainbow = false

  protected rainbowWanted(): boolean {
    return !!this.roulette || this.chestRainbow
  }

  protected _onTerminate(): void {
    this.anim = null
    this.chestRainbow = false
    super._onTerminate()
  }

  private lootScreen(): void {
    const run = G.run!
    const r = run.reward!
    const lang = getLang()
    let y = this.header()
    const isTreasure = run.screen === "treasure"
    this.craftReady = false
    const head = txt(isTreasure ? t("treasure") : t("lootTitle"), { size: 28, title: true, ax: 0.5, color: palette.accent })
    head.position.set(W / 2, y)
    this.root.addChild(head)
    y += 44
    const cw = Math.floor((W - 48) / 2)
    const grid = (label: string, rows: { tex: ReturnType<typeof glyphTexture>; name: string; n: number; hi: boolean; tap?: () => void }[]) => {
      const lt = txt(label, { size: 16, color: 0xa9a59b })
      lt.position.set(20, y)
      this.root.addChild(lt)
      y += 24
      rows.forEach((row, i) => {
        const cell = new Container()
        cell.addChild(box(cw, 40, { border: row.hi ? palette.accent : SHADOW }))
        const ic = sprite(row.tex, 1, 0.5, 0.5)
        ic.scale.set(Math.min(2.5, 30 / Math.max(row.tex.width, row.tex.height)))
        ic.position.set(22, 20)
        const nm = txt(row.name, { size: 14, color: PAPER, wrap: cw - 84, lineHeight: 13 })
        for (let cut = row.name.length; nm.height > 28 && cut > 1; cut--) nm.text = row.name.slice(0, cut).trimEnd() + "…"
        nm.position.set(42, 20 - nm.height / 2)
        const nn = txt(`× ${row.n}`, { size: 16, ax: 1, ay: 0.5, color: palette.accent })
        nn.position.set(cw - 8, 20)
        cell.addChild(ic, nm, nn)
        cell.position.set(20 + (i % 2) * (cw + 8), y + Math.floor(i / 2) * 46)
        if (row.tap) press(cell, { tap: row.tap })
        this.root.addChild(cell)
      })
      y += Math.ceil(rows.length / 2) * 46 + 8
    }
    const slain = r.slain ?? []
    if (isTreasure) y += 40
    else if (slain.length) grid(t("lootSlain"), slain.map((s) => ({ tex: speciesTexture(s.sp), name: s.sp.name[lang], n: s.n, hi: s.sp.tier === "boss" || s.sp.tier === "elite" })))
    const items = [
      ...(Object.entries(r.loot?.res ?? {}) as [ResourceId, number][]).filter(([, n]) => n > 0).map(([id, n]) => ({ tex: itemTexture(id), name: RESOURCES[id].name[lang], n, hi: false, tap: () => showVessel("bag") })),
      ...(r.loot?.keys ?? []).map((k) => ({ tex: itemTexture(k), name: KEYS[k].name[lang], n: 1, hi: true, tap: () => showVessel("bag") })),
    ]
    if (items.length) grid(t("lootRes"), items)
    else if (!isTreasure) {
      const none = txt(t("lootNone"), { size: 15, color: 0xa9a59b, ax: 0.5 })
      none.position.set(W / 2, y)
      this.root.addChild(none)
      y += 28
    }

    const tier = r.chestTier ?? 1
    const S = tier === 0 ? 5 : 6
    const nRays = [7, 10, 13, 17, 24][tier]
    const spread = [0.55, 0.7, 0.85, 1.0, 1.25][tier]
    const rayLen = [260, 320, 380, 460, 560][tier]
    const cy = Math.max(y + 70, Math.min(G.H - 150, (y + G.H - 62) / 2 + 20))
    const chest = new Container()
    chest.position.set(W / 2, cy)
    const base = sprite(itemTexture(`chestBase${tier}`), S, 0.5, 0)
    const lid = sprite(itemTexture(`chestLid${tier}`), S, 0.5, 1)
    lid.position.set(0, S)
    const mouthY = S * 1.5
    const rays = new Container()
    rays.position.set(0, mouthY)
    const beams = Array.from({ length: nRays }, (_, i) => {
      const b = new Sprite(beamTexture())
      b.anchor.set(0.5, 1)
      b.blendMode = "add"
      const off = nRays === 1 ? 0 : (i / (nRays - 1) - 0.5) * 2 * spread
      const jitter = (Math.sin(i * 12.9898) * 0.5) * (spread / nRays)
      b.rotation = off + jitter
      b.scale.set((14 + ((i * 37) % 30)) / 32, 0)
      rays.addChild(b)
      return { b, rot: b.rotation, len: (0.55 + ((i * 53) % 50) / 100) * rayLen / 256, ph: i * 1.7, w: b.scale.x }
    })
    const bloom = new Sprite(bloomTexture())
    bloom.anchor.set(0.5)
    bloom.blendMode = "add"
    bloom.position.set(0, mouthY)
    bloom.scale.set(0)
    const seam = new Graphics()
    seam.rect(-base.width / 2 + S * 2, S * 0.5, base.width - S * 4, S).fill({ color: 0xffffff })
    seam.alpha = 0
    seam.blendMode = "add"
    const motes = new Container()
    chest.addChild(rays, bloom, base, lid, seam, motes)
    chest.hitArea = new Rectangle(-90, -70, 180, 150)
    this.root.addChild(chest)
    const parts: { s: Sprite; vx: number; vy: number; g: number; life: number; max: number; hue: number }[] = []
    const emit = (n: number, burst: boolean) => {
      for (let i = 0; i < n; i++) {
        const s = new Sprite(Texture.WHITE)
        const sz = burst ? 3 + Math.random() * 4 : 2 + Math.random() * 2
        s.width = s.height = sz
        s.anchor.set(0.5)
        s.blendMode = "add"
        const ang = -Math.PI / 2 + (Math.random() - 0.5) * (burst ? 2.6 : spread * 1.6)
        const sp = burst ? 3 + Math.random() * 6 : 0.4 + Math.random() * 1.2
        s.position.set((Math.random() - 0.5) * base.width * 0.7, mouthY)
        motes.addChild(s)
        const max = burst ? 50 + Math.random() * 40 : 70 + Math.random() * 60
        parts.push({ s, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, g: burst ? 0.12 : -0.01, life: max, max, hue: Math.random() })
      }
    }
    const stepParts = (now: number) => {
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]
        p.s.x += p.vx
        p.s.y += p.vy
        p.vy += p.g
        p.vx *= 0.985
        p.life--
        p.s.alpha = Math.min(1, p.life / (p.max * 0.4))
        p.s.tint = hueHex((p.hue + now / 1500) % 1, 0.7)
        if (p.life <= 0) {
          p.s.destroy()
          parts.splice(i, 1)
        }
      }
    }
    const label = txt(t(`chest${tier}` as UiKey), { size: 16, ax: 0.5, color: tier ? palette.accent : PAPER })
    label.position.set(W / 2, cy + base.height + 10)
    const hint = txt(t("lootOpen"), { size: 14, ax: 0.5, color: 0xa9a59b })
    hint.position.set(W / 2, label.y + 22)
    this.root.addChild(label, hint)

    let opening = 0
    const t0 = performance.now()
    let lastMote = 0
    let lastClack = 0
    this.anim = (now) => {
      if (opening) return false
      const k = (now - t0) / 1000
      chest.y = cy + Math.sin(k * 2.4) * 3
      const rattle = Math.max(0, Math.sin(k * 1.3)) ** 4
      lid.rotation = Math.sin(k * 26) * 0.04 * rattle
      lid.y = S - rattle * 2 * Math.abs(Math.sin(k * 13))
      if (rattle > 0.3 && now - lastClack > 140) {
        lastClack = now
        audio.chest("rattle", tier, rattle * 0.5)
      }
      seam.alpha = tier * 0.12 + rattle * 0.5
      seam.tint = hueHex((k * 0.3) % 1, 0.75)
      hint.alpha = 0.55 + 0.45 * Math.sin(k * 3)
      if (tier >= 3) label.tint = hueHex((k * 0.25) % 1, 0.7)
      if (tier && now - lastMote > 260 / tier) {
        lastMote = now
        emit(1, false)
      }
      stepParts(now)
      return true
    }
    const open = () => {
      if (opening) return
      opening = performance.now()
      G.lock++
      hint.visible = false
      label.visible = false
      audio.chest("rise", tier)
      buzz(20)
      const fade = new Graphics()
      fade.rect(-20, -20, W + 40, G.H + 40).fill({ color: 0xffffff })
      fade.alpha = 0
      G.overlay.addChild(fade)
      const ANT = 650
      const BURST = 520
      const HOLD = [700, 800, 900, 1100, 1400][tier]
      const ZOOM = 950
      let popped = false
      let flipped = false
      let swapped = false
      let P = { x: W / 2, y: cy }
      this.anim = (now) => {
        const e = now - opening
        stepParts(now)
        if (e < ANT) {
          const a = e / ANT
          const amp = (2 + tier * 2) * a * a
          chest.x = W / 2 + (Math.random() - 0.5) * amp
          chest.rotation = (Math.random() - 0.5) * 0.03 * a
          chest.scale.set(1 + 0.1 * a, 1 - 0.12 * a)
          lid.y = S - Math.abs(Math.sin(e / 30)) * 3 * a
          if (now - lastClack > 150 - 90 * a) {
            lastClack = now
            audio.chest("rattle", tier, 0.5 + a)
          }
          seam.alpha = 0.3 + 0.7 * a
          seam.tint = hueHex((e / 400) % 1, 0.75)
          if (Math.random() < a * 0.6) emit(1, false)
          return true
        }
        if (!popped) {
          popped = true
          chest.x = W / 2
          chest.rotation = 0
          this.chestRainbow = true
          audio.chest("open", tier)
          buzz([30, 30, 80])
          screenFlash(0xffffff, 0.35 + tier * 0.1, 420)
          emit(18 + tier * 14, true)
          seam.visible = false
          P = { x: chest.x, y: chest.y + mouthY }
        }
        const eb = e - ANT
        const sq = Math.min(1, eb / 380)
        const st = Math.sin(sq * Math.PI) * (1 - sq)
        chest.scale.set(1.1 - 0.1 * sq - st * 0.25, 0.88 + 0.12 * sq + st * 0.4)
        const lo = Math.min(1, eb / 300)
        if (!flipped && lo >= 0.5) {
          flipped = true
          lid.texture = itemTexture(`chestIn${tier}`)
          chest.setChildIndex(lid, 0)
        }
        const over = lo < 1 ? 0 : Math.sin(Math.min(1, (eb - 300) / 300) * Math.PI) * 0.15
        lid.scale.y = S * (lo < 0.5 ? 1 - lo * 2 : (lo - 0.5) * 2 * 1.1 + over)
        const hop = Math.sin(Math.min(1, eb / 420) * Math.PI) * S * 3
        lid.y = S - lo * S * 3.5 - hop
        lid.x = -lo * S * 1.5
        lid.rotation = -lo * 0.28 - Math.sin(Math.min(1, eb / 420) * Math.PI) * 0.12
        const g = Math.min(1, eb / BURST)
        const back = 1 + 2.2 * (g - 1) ** 3 + 1.2 * (g - 1) ** 2
        const hue = now / 1800
        beams.forEach((o, i) => {
          o.b.rotation = o.rot + Math.sin(now / 700 + o.ph) * 0.05
          o.b.scale.y = o.len * back * (1 + 0.12 * Math.sin(now / 180 + o.ph * 2))
          o.b.scale.x = o.w * (1 + 0.25 * Math.sin(now / 260 + o.ph))
          o.b.tint = hueHex((i / nRays + hue) % 1, 0.62)
          o.b.alpha = 0.5 + 0.3 * Math.sin(now / 150 + o.ph)
        })
        rays.rotation = Math.sin(now / 1500) * 0.04
        const bl = Math.min(1, eb / 400)
        bloom.scale.set((0.32 + tier * 0.08) * bl * (1 + 0.08 * Math.sin(now / 90)))
        bloom.tint = hueHex((hue * 1.3) % 1, 0.85)
        if (Math.random() < 0.5 + tier * 0.2) emit(1, false)
        if (now - lastClack > 120 && Math.random() < 0.25) {
          lastClack = now
          audio.chest("sparkle", tier)
        }
        if (eb < BURST + HOLD) return true
        const z = Math.min(1, (eb - BURST - HOLD) / ZOOM)
        if (chest.getChildIndex(bloom) !== chest.children.length - 1) {
          chest.setChildIndex(bloom, chest.children.length - 1)
          audio.chest("zoom", tier)
        }
        const zk = z * z * (3 - 2 * z) * z
        const s = 1 + zk * 26
        const tx = P.x + (W / 2 - P.x) * z
        const ty = P.y + (G.H / 2 - P.y) * z
        this.root.scale.set(s)
        this.root.position.set(tx - P.x * s, ty - P.y * s)
        bloom.scale.set((0.32 + tier * 0.08) * (1 + z * 6))
        bloom.tint = hueHex((hue * 1.3) % 1, 0.85 + z * 0.15)
        fade.alpha = Math.max(0, Math.min(1, (z - 0.3) / 0.65)) ** 1.5
        if (z < 1) return true
        if (!swapped) {
          swapped = true
          r.chest = false
          persist()
          G.lock = Math.max(0, G.lock - 1)
          this.root.scale.set(1)
          this.root.position.set(0, 0)
          this.rebuild()
          this.chestRainbow = false
          rainbowPulse(900)
          audio.chest("land", tier)
          const f0 = performance.now()
          this.anim = (n2) => {
            if (fade.destroyed) return false
            const f = Math.min(1, (n2 - f0) / 750)
            fade.alpha = (1 - f) ** 2
            if (f >= 1) {
              fade.destroy()
              return false
            }
            return true
          }
          return true
        }
        return false
      }
    }
    press(chest, { tap: open })
    press(hint, { tap: open })
  }

  build(): void {
    const run = G.run!
    const r = run.reward
    if (!r) {
      advance(run)
      this.go()
      return
    }
    if (r.chest && (run.screen === "reward" || run.screen === "treasure")) return this.lootScreen()
    let y = this.header()
    const isTreasure = run.screen === "treasure"
    const isEvent = run.screen === "event"
    if (!isEvent) {
      const head = txt(isTreasure ? t("treasure") : t("victoryCombat"), { size: 28, title: true, ax: 0.5, color: palette.accent })
      head.position.set(W / 2, y)
      this.root.addChild(head)
      y += 44
    }
    if (r.loot && !isEvent) {
      const lang = getLang()
      const parts = [resText(r.loot.res, lang), ...r.loot.keys.map((k) => KEYS[k].name[lang])].filter(Boolean)
      if (parts.length) {
        const lt = txt(`${lang === "fr" ? "Butin" : "Loot"} : ${parts.join(", ")}`, { size: 16, ax: 0.5, color: palette.accent, align: "center", wrap: W - 30 })
        lt.position.set(W / 2, y - 8)
        press(lt, { tap: () => showVessel("bag") })
        this.root.addChild(lt)
        y += lt.height + 6
      }
    }
    const roll = this.startRoulette(`r:${run.seed}:${run.act}:${run.step}:${run.screen}:${run.currentDoor?.seed ?? 0}`)
    const from = this.root.children.length
    const top = y - 10
    y = renderRewardItems(this, y, roll)
    const next = button(t("next"), 200, 46, () => {
      advance(run)
      this.go()
    }, { accent: true })
    next.position.set(W / 2 - 100, G.H - 62)
    this.root.addChild(next)
    scrollRest(this, from, top, freeRewardsLeft(run) > 0 ? G.H - 120 : G.H - 70, y, this.root.children.filter((c) => c.label === "fixed" || c === next))
  }
}

type RowData = [ReturnType<typeof passiveTexture> | null, string, string]

function makeRow(iconTex: RowData[0], label: string, sub: string, taken: boolean, minH = 0): Container {
  const c = new Container()
  const l = txt(label, { size: 19, color: taken ? SHADOW : PAPER, wrap: W - 130 })
  l.position.set(50, 6)
  const s2 = txt(sub, { size: 14, color: taken ? SHADOW : 0xa9a59b, wrap: W - 110, lineHeight: 13 })
  s2.position.set(50, 6 + l.height + 1)
  const h = Math.max(48, minH, s2.y + (sub ? s2.height : 0) + 6)
  c.addChild(box(W - 40, h, { border: taken ? SHADOW : PAPER }))
  if (iconTex) {
    const s = sprite(iconTex, 2.5, 0.5, 0.5)
    s.position.set(26, h / 2)
    if (taken) s.alpha = 0.3
    c.addChild(s)
  }
  c.addChild(l, s2)
  if (taken) {
    const tk = txt(t("taken"), { size: 16, ax: 1, color: palette.accent })
    tk.position.set(W - 52, 6)
    c.addChild(tk)
  }
  return c
}

function shopRow([icon, label, sub]: RowData, price: string, sold: boolean, affordable: boolean, minH = 0): Container {
  const c = new Container()
  const l = txt(label, { size: 18, color: sold ? SHADOW : PAPER, wrap: W - 140 })
  l.position.set(46, 4)
  const st = txt(sub, { size: 14, color: 0xa9a59b, wrap: W - 140, lineHeight: 13 })
  st.position.set(46, 4 + l.height + 2)
  const rowH = Math.max(46, minH, st.y + st.height + 6)
  c.addChild(box(W - 40, rowH, { border: sold ? SHADOW : affordable ? PAPER : 0x6a5555 }))
  if (icon) {
    const s = sprite(icon, 2.5, 0.5, 0.5)
    s.position.set(24, rowH / 2)
    c.addChild(s)
  }
  c.addChild(l, st)
  const p = txt(price, { size: 20, ax: 1, color: sold ? SHADOW : affordable ? palette.accent : 0x8a5555 })
  p.position.set(W - 52, 12)
  c.addChild(p)
  if (!sold) {
    const g = glyph("gold", affordable ? "accent" : "paper", 2)
    g.position.set(p.x - p.width - 16, p.y + p.height / 2)
    if (!affordable) g.alpha = 0.5
    c.addChild(g)
  }
  return c
}

function rollHeight(build: (minH: number) => Container, fake: () => (minH: number) => Container, n = 8): number {
  let h = 0
  for (let i = 0; i <= n; i++) {
    const c = i === 0 ? build(0) : fake()(0)
    h = Math.max(h, c.height)
    c.destroy({ children: true })
  }
  return Math.ceil(h)
}

function scrollRest(scene: Scene, from: number, top: number, bottom: number, contentBottom: number, keep: Container[]): void {
  const root = scene.root
  const viewH = bottom - top
  const overflow = contentBottom + 10 - bottom
  if (overflow <= 0) return
  const content = new Container()
  const moved = root.children.slice(from).filter((c) => !keep.includes(c))
  for (const c of moved) content.addChild(c)
  const mask = new Graphics()
  mask.rect(0, top, W, viewH).fill({ color: 0xffffff })
  content.mask = mask
  root.addChildAt(mask, from)
  root.addChildAt(content, from + 1)
  let sy = 0
  const scrollBy = (dy: number) => {
    sy = Math.max(-overflow, Math.min(0, sy + dy))
    content.y = sy
  }
  const canvas = G.app.canvas
  let lastY: number | null = null
  let vel = 0
  let lastT = 0
  let raf = 0
  const inView = (cy: number) => {
    const r = canvas.getBoundingClientRect()
    const y = ((cy - r.top) / r.height) * G.H
    return y >= top && y <= bottom
  }
  const busy = () => G.overlay.children.length > 0 || !!scene.roulette
  const down = (e: PointerEvent) => {
    if (busy() || !inView(e.clientY)) return
    cancelAnimationFrame(raf)
    lastY = e.clientY
    lastT = performance.now()
    vel = 0
  }
  const move = (e: PointerEvent) => {
    if (lastY === null) return
    const k = G.H / canvas.getBoundingClientRect().height
    const dy = (e.clientY - lastY) * k
    lastY = e.clientY
    const now = performance.now()
    vel = vel * 0.6 + (dy / Math.max(1, now - lastT)) * 16 * 0.4
    lastT = now
    scrollBy(dy)
  }
  const up = () => {
    if (lastY === null) return
    lastY = null
    if (performance.now() - lastT > 90) vel = 0
    const step = () => {
      vel *= 0.93
      if (Math.abs(vel) < 0.3 || content.destroyed) return
      scrollBy(vel)
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
  }
  const wheel = (e: WheelEvent) => {
    if (busy() || !inView(e.clientY)) return
    scrollBy(-e.deltaY * 0.6)
  }
  canvas.addEventListener("pointerdown", down)
  window.addEventListener("pointermove", move)
  window.addEventListener("pointerup", up)
  window.addEventListener("pointercancel", up)
  canvas.addEventListener("wheel", wheel, { passive: true })
  content.on("destroyed", () => {
    cancelAnimationFrame(raf)
    canvas.removeEventListener("pointerdown", down)
    window.removeEventListener("pointermove", move)
    window.removeEventListener("pointerup", up)
    window.removeEventListener("pointercancel", up)
    canvas.removeEventListener("wheel", wheel)
  })
}

function renderRewardItems(scene: Scene, y0: number, roll: Roulette | null = null): number {
  const run = G.run!
  const r = run.reward!
  let y = y0
  const fakes = new Fakes(run)
  let slot = 0
  const row = (iconTex: RowData[0], label: string, sub: string, taken: boolean, onTap: () => void, onLong?: () => void, fake?: () => RowData) => {
    const rolling = roll && fake && !taken
    const minH = rolling ? rollHeight((m) => makeRow(iconTex, label, sub, taken, m), () => (m) => makeRow(...fake(), false, m)) : 0
    const c = makeRow(iconTex, label, sub, taken, minH)
    c.position.set(20, y)
    press(c, { tap: onTap, long: onLong })
    scene.root.addChild(c)
    if (rolling) roll.wrap(c, 450 + slot++ * 380, () => makeRow(...fake(), false, minH))
    y += c.height + 8
  }
  if (r.gold > 0) {
    const taken = !!r.goldTaken
    const gy = y
    row(glyphTexture("gold"), t("gold", { n: r.gold }), taken ? "" : t("tapToTake"), taken, () => {
      const before = run.gold
      if (!takeGold(run)) return
      buzz(20)
      persist()
      scene.rebuild()
      shardFly(r.gold, { x: 60, y: gy + 20 }, before)
    }, undefined, () => [glyphTexture("gold"), t("gold", { n: fakes.number(5, 70) }), ""])
  }
  if (r.passives.length >= 2 && !r.passivesAll) {
    const head = txt(r.passiveTaken ? "" : t("choosePassive"), { size: 18, ax: 0.5, color: 0xa9a59b })
    head.position.set(W / 2, y)
    scene.root.addChild(head)
    y += 24
    const n = r.passives.length
    const gap = 10
    const tw = Math.floor((W - 40 - gap * (n - 1)) / n)
    const th = 150
    const owned = new Set(run.passives.map((x) => x.uid))
    r.passives.forEach((rel, i) => {
      const state = !r.passiveTaken ? "open" : owned.has(rel.uid) ? "chosen" : "lost"
      const tile = passiveTile(rel, tw, th, state)
      tile.position.set(20 + i * (tw + gap), y)
      press(tile, {
        tap: () => {
          if (r.passiveTaken) return inspectPassive2(rel)
          passiveOffer(rel, () => {
            audio.play("reward")
            buzz(25)
            takeRewardPassive(run, rel.uid)
            persist()
            scene.rebuild()
          })
        },
        long: () => inspectPassive2(rel),
      })
      scene.root.addChild(tile)
      roll?.wrap(tile, 450 + slot++ * 380, () => passiveTile(fakes.passive(), tw, th, "open"))
    })
    y += th + 10
  }
  for (const rel of r.passives.length >= 2 && !r.passivesAll ? [] : r.passives) {
    const taken = rewardPassiveTaken(run, rel.uid)
    row(passiveTex(rel), rel.name[getLang()], passiveText(rel, getLang()), taken, () => {
      if (taken) return
      audio.play("reward")
      buzz(25)
      takeRewardPassive(run, rel.uid)
      persist()
      scene.rebuild()
    }, () => inspectPassive2(rel), () => {
      const f = fakes.passive()
      return [passiveTex(f), f.name[getLang()], passiveText(f, getLang())]
    })
  }
  for (const mu of r.mutations ?? []) {
    const taken = run.mutations.some((m) => m.uid === mu.uid)
    row(mutationTexture(mu.icon), mu.name[getLang()], mutationText(mu, getLang()).join(" · "), taken, () => {
      if (!takeRewardMutation(run, mu.uid)) return
      audio.play("reward")
      buzz(25)
      persist()
      scene.rebuild()
    })
  }
  if (r.consumable) {
    const k = r.consumable
    const taken = !!r.consumableTaken
    row(potionTex(k), k.name[getLang()], cardText(k.card, getLang()), taken, () => {
      if (taken) return
      if (takeRewardConsumable(run)) {
        audio.play("reward")
        persist()
        scene.rebuild()
      } else audio.play("error")
    }, () => inspectConsumable(k), () => {
      const f = fakes.consumable()
      return [potionTex(f), f.name[getLang()], cardText(f.card, getLang())]
    })
  }
  if (r.cards.length) {
    const head = txt(r.cardTaken ? "" : t("takeCard"), { size: 18, ax: 0.5, color: 0xa9a59b })
    head.position.set(W / 2, y)
    scene.root.addChild(head)
    y += 24
    const n = r.cards.length
    const gap = (W - n * CARD_W) / (n + 1)
    const mods = computeMods(run)
    r.cards.forEach((card, i) => {
      const mine = !!r.cardTaken && (r.cardTakenUid === card.uid || run.deck.some((d) => d.uid === card.uid))
      const cv = cardView(card, { mods, playable: !r.cardTaken })
      cv.position.set(gap + i * (CARD_W + gap), y)
      if (mine) {
        const tag = txt(t("taken"), { size: 15, ax: 0.5, ay: 1, color: palette.accent })
        tag.position.set(gap + i * (CARD_W + gap) + CARD_W / 2, y - 2)
        scene.root.addChild(tag)
      } else if (r.cardTaken) cv.alpha = 0.5
      press(cv, {
        tap: () => {
          if (r.cardTaken) return inspectCard(card, mods)
          cardOffer(card, () => {
            audio.play("card")
            const n0 = run.deck.length
            takeRewardCard(run, card.uid)
            persist()
            if (run.deck.length > n0) gainFx(getLang() === "fr" ? "Ajoutée au deck" : "Added to deck", palette.accent, G.H * 0.3, card.name?.[getLang()] ?? cardText(card, getLang()))
            scene.go()
          })
        },
        long: () => inspectCard(card, mods),
      })
      scene.root.addChild(cv)
      roll?.wrap(cv, 450 + (slot + i) * 380, () => cardView(fakes.card(), { mods }))
      const lt = linkText(card, run, gap + i * (CARD_W + gap) + CARD_W / 2, y + CARD_H + 14, scene.root, CARD_W + gap - 4)
      roll?.reveal(450 + (slot + i) * 380, lt)
    })
    y += CARD_H + (roll || r.cards.some((cd) => linkLabel(cd, run)) ? 44 : CARD_ROW_GAP)
  }
  if (freeRewardsLeft(run) > 0) {
    const all = button(t("takeAll"), 200, 42, () => {
      const gold = r.goldTaken ? 0 : r.gold
      const before = run.gold
      if (!takeAllFree(run)) return
      audio.play(gold ? "coin" : "reward")
      buzz(25)
      persist()
      scene.rebuild()
      if (gold) shardFly(gold, { x: W / 2, y: G.H - 130 }, before)
    })
    all.position.set(W / 2 - 100, G.H - 112)
    all.label = "fixed"
    scene.root.addChild(all)
  }
  return y
}

function inspectPassive2(r: Passive) {
  inspectPassive(r)
}

export class RestScene extends MapScene {
  build(): void {
    const run = G.run!
    let y = this.header()
    const head = txt(t("rest"), { size: 28, title: true, ax: 0.5, color: palette.accent })
    head.position.set(W / 2, y + 10)
    this.root.addChild(head)
    y += 70
    const fire = new Graphics()
    for (let i = 0; i < 30; i++) fire.rect(W / 2 - 20 + ((i * 7) % 40), y + 40 - ((i * 13) % 30), 4, 4).fill({ color: i % 3 ? palette.accent : PAPER })
    this.root.addChild(fire)
    y += 70
    const add = (label: string, sub: string, fn: () => void, disabled = false) => {
      const b = button(label, 260, 58, fn, { sub, disabled })
      b.position.set(W / 2 - 130, y)
      this.root.addChild(b)
      y += 68
    }
    const full = run.hp >= run.maxHp
    const fr = getLang() === "fr"
    const gain = Math.min(restHealAmount(run), run.maxHp - run.hp)
    add(t("restHeal"), full ? (fr ? "PV déjà au maximum" : "HP already full") : `${t("restHealHint", { p: Math.round(restHealRate(run) * 100) })} (+${gain})`, () => {
      audio.play("heal")
      const healed = restHeal(run)
      healFx(healed)
      gainFx(`+${healed} ${fr ? "PV" : "HP"}`, 0x3cff78, G.H * 0.32, `${run.hp}/${run.maxHp}`)
      this.go()
    }, full)
    add(t("restUpgrade"), t("restUpgradeHint"), () => {
      run.pick = { purpose: "upgrade", then: "rest" }
      this.go()
    }, !run.deck.some((c) => !c.upgraded))
    add(t("restRemove"), t("restRemoveHint"), () => {
      run.pick = { purpose: "remove", then: "rest" }
      this.go()
    }, run.deck.length <= MIN_DECK)
  }
}

export class ShopScene extends MapScene {
  build(): void {
    const run = G.run!
    let y = this.header()
    const head = txt(t("shop"), { size: 26, title: true, ax: 0.5, color: palette.accent })
    head.position.set(W / 2, y)
    this.root.addChild(head)
    y += 40
    const items = run.shop ?? []
    const cards = items.map((it, i) => ({ it, i })).filter((x) => x.it.kind === "card")
    const gap = (W - 4 * CARD_W) / 5
    const mods = computeMods(run)
    const roll = this.startRoulette(`s:${run.seed}:${run.act}:${run.step}:${run.currentDoor?.seed ?? 0}`)
    const fakes = new Fakes(run)
    let slot = 0
    cards.forEach(({ it, i }, k) => {
      const cv = cardView(it.card!, { mods, playable: !it.sold })
      cv.position.set(gap + k * (CARD_W + gap), y)
      press(cv, {
        tap: () => {
          if (it.sold) return
          cardOffer(it.card!, () => this.buy(i), `${t("take")} · ${it.price}`, run.gold < it.price)
        },
        long: () => inspectCard(it.card!, mods),
      })
      this.root.addChild(cv)
      const lock = 450 + slot * 300
      if (!it.sold) roll?.wrap(cv, 450 + slot++ * 300, () => cardView(fakes.card(), { mods }))
      const p = txt(it.sold ? t("sold") : String(it.price), { size: 18, ax: 0.5, color: it.sold ? SHADOW : run.gold >= it.price ? PAPER : 0x8a5555 })
      const px = gap + k * (CARD_W + gap) + CARD_W / 2
      p.position.set(px, y + CARD_H + 2)
      this.root.addChild(p)
      const pg = it.sold ? null : glyph("gold", "paper", 2)
      const placeGlyph = () => {
        if (!pg) return
        p.x = px + 8
        pg.position.set(p.x - p.width / 2 - 16, p.y + p.height / 2)
      }
      if (pg) {
        if (run.gold < it.price) pg.alpha = 0.5
        placeGlyph()
        this.root.addChild(pg)
      }
      if (!it.sold) {
        const lt = linkText(it.card!, run, gap + k * (CARD_W + gap) + CARD_W / 2, y + CARD_H + 24, this.root, CARD_W + gap - 4)
        if (roll) {
          roll.custom(
            lock,
            () => {
              p.text = String(fakes.number(Math.round(it.price * 0.6), Math.round(it.price * 1.5)))
              p.alpha = 0.55
              placeGlyph()
            },
            () => {
              p.text = String(it.price)
              p.alpha = 1
              placeGlyph()
            },
          )
          roll.reveal(lock, lt)
        }
      }
    })
    y += CARD_H + (roll || cards.some(({ it }) => !it.sold && linkLabel(it.card!, run)) ? 50 : 30)
    for (const { it, i } of items.map((it, i) => ({ it, i })).filter((x) => x.it.kind !== "card")) {
      const affordable = run.gold >= it.price && !it.sold
      let data: RowData
      if (it.kind === "passive") data = [passiveTex(it.passive!), it.passive!.name[getLang()], passiveText(it.passive!, getLang())]
      else if (it.kind === "consumable") data = [potionTex(it.consumable!), it.consumable!.name[getLang()], cardText(it.consumable!.card, getLang())]
      else data = [glyphTexture("skull"), t("shopRemove"), t("restRemoveHint")]
      const fake: (() => RowData) | null =
        roll && !it.sold && it.kind === "passive"
          ? () => {
              const f = fakes.passive()
              return [passiveTex(f), f.name[getLang()], passiveText(f, getLang())]
            }
          : roll && !it.sold && it.kind === "consumable"
            ? () => {
                const f = fakes.consumable()
                return [potionTex(f), f.name[getLang()], cardText(f.card, getLang())]
              }
            : null
      const fakePrice = () => fakes.number(Math.round(it.price * 0.6), Math.round(it.price * 1.5))
      const minH = fake ? rollHeight((m) => shopRow(data, String(it.price), !!it.sold, affordable, m), () => (m) => shopRow(fake(), String(fakePrice()), false, true, m)) : 0
      const c = shopRow(data, it.sold ? t("sold") : String(it.price), !!it.sold, affordable, minH)
      c.position.set(20, y)
      press(c, { tap: () => this.buy(i), long: () => (it.passive ? inspectPassive2(it.passive) : it.consumable ? inspectConsumable(it.consumable) : null) })
      this.root.addChild(c)
      if (fake) roll?.wrap(c, 450 + slot++ * 300, () => shopRow(fake(), String(fakePrice()), false, true, minH))
      y += c.height + 6
    }
    const leave = button(t("leave"), 200, 44, () => {
      advance(run)
      this.go()
    })
    leave.position.set(W / 2 - 100, G.H - 56)
    this.root.addChild(leave)
  }

  private buy(i: number): void {
    const run = G.run!
    const it = run.shop?.[i]
    const gold0 = run.gold
    if (buyShopItem(run, i)) {
      audio.play("reward")
      buzz(20)
      const lang = getLang()
      const what = it?.card ? (it.card.name?.[lang] ?? cardText(it.card, lang)) : it?.passive ? it.passive.name[lang] : it?.consumable ? it.consumable.name[lang] : ""
      gainFx(`−${gold0 - run.gold}`, palette.accent, G.H * 0.3, what ? (lang === "fr" ? `Acquis : ${what}` : `Bought: ${what}`) : undefined)
      persist()
      this.go()
    } else audio.play("error")
  }
}

export class EventScene extends MapScene {
  build(): void {
    const run = G.run!
    const e = run.event
    if (!e) {
      advance(run)
      this.go()
      return
    }
    let y = this.header()
    const from = this.root.children.length
    const top = y - 4
    const head = txt(loc(e.title), { size: 24, ax: 0.5, color: palette.accent, align: "center", wrap: W - 30 })
    head.position.set(W / 2, y)
    this.root.addChild(head)
    y += head.height + 12
    const body = txt(loc(e.text), { size: 19, align: "center", ax: 0.5, wrap: W - 40, lineHeight: 18 })
    body.position.set(W / 2, y)
    this.root.addChild(body)
    y += body.height + 16
    if (e.choices.length) {
      for (const ch of e.choices) {
        const b = button(loc(ch.label), W - 60, 56, () => {
          audio.play("door")
          if (e.tpl === "engraver" && (ch.id === "carve" || ch.id === "master")) {
            engraveOverlay(run, ch.id === "master" ? "epic" : "rare", e.seed, (card) => {
              finishEngraving(run, card, ch.id)
              audio.play("create")
              persist()
              this.go()
            })
            return
          }
          triggerGlitch(0.4, 160)
          const goldBefore = run.gold
          resolveEvent(run, ch.id)
          if (run.gold > goldBefore) audio.play("coin")
          const k = `${e.tpl}:${ch.id}`
          if (["nest:eat", "pool:drink"].includes(k)) {
            grossWords(getLang())
            audio.play("gulp")
          }
          const waveCtx: Record<string, WaveCtx> = { "merchant:sell": "trade", "oracle:ask": "oracle", "oracle:stare": "oracle", "rift:enter": "rift", "rift:reach": "rift", "statue:graft": "graft" }
          if (k === "pool:drink") wavePulse("coolant", 3500)
          else if (k === "pool:bathe") {
            wavePulse("coolant", 3500, "coolant")
            mutationRevealAt = performance.now() + 3300
          }
          else if (k === "nest:eat") wavePulse("trip", 4000)
          else if (waveCtx[k]) wavePulse("trip", 4000, waveCtx[k])
          if (k !== "pool:bathe" && run.event?.resultMutation) mutationRevealAt = performance.now() + (k === "nest:eat" || waveCtx[k] ? 3300 : 300)
          persist()
          this.go()
        }, { sub: loc(ch.hint), disabled: ch.disabled })
        b.position.set(30, y)
        this.root.addChild(b)
        y += b.height + 8
      }
      return
    }
    const fresh = eventShownSeed !== e.seed
    eventShownSeed = e.seed
    if (e.roll) {
      const fr = getLang() === "fr"
      const pct = Math.round(e.roll.p * 100)
      const rt = txt(e.roll.ok ? (fr ? "RÉUSSITE" : "SUCCESS") : fr ? "ÉCHEC" : "FAILURE", { size: 28, title: true, ax: 0.5, ay: 0.5, color: e.roll.ok ? 0x6fd08a : 0xd06a6a })
      rt.position.set(W / 2, y + 16)
      this.root.addChild(rt)
      const pt = txt(fr ? `${pct} % de chances de réussite` : `${pct}% chance of success`, { size: 16, ax: 0.5, color: 0xa9a59b })
      pt.position.set(W / 2, y + 36)
      this.root.addChild(pt)
      if (fresh) {
        const ok = e.roll.ok
        const start = performance.now()
        const tick = () => {
          if (rt.destroyed) return G.app.ticker.remove(tick)
          const k = Math.min(1, (performance.now() - start) / 700)
          rt.scale.set(k < 0.6 ? 0.5 + k : 1.1 - (k - 0.6) * 0.25)
          rt.alpha = Math.min(1, k * 2)
          if (k >= 1) {
            G.app.ticker.remove(tick)
            rt.scale.set(1)
            audio.play(ok ? "reward" : "error")
            if (ok) rainbowPulse(700)
            else screenFlash(0xd06a6a, 0.2)
          }
        }
        G.app.ticker.add(tick)
      }
      y += 62
    }
    if (e.result) {
      const res = txt(loc(e.result), { size: 20, align: "center", ax: 0.5, wrap: W - 40, color: palette.accent })
      res.position.set(W / 2, y)
      this.root.addChild(res)
      y += res.height + 10
    }
    const d = e.delta
    if (d) {
      const fr = getLang() === "fr"
      const sg = (n: number) => (n > 0 ? `+${n}` : `−${-n}`)
      const parts: [string, number][] = []
      if (d.hp) parts.push([`${fr ? "PV" : "HP"} ${sg(d.hp)}`, d.hp > 0 ? 0x6fd08a : 0xd06a6a])
      if (d.maxHp) parts.push([`${fr ? "PV max" : "Max HP"} ${sg(d.maxHp)}`, d.maxHp > 0 ? 0x6fd08a : 0xd06a6a])
      if (d.gold) parts.push([`${fr ? "Éclats" : "Shards"} ${sg(d.gold)}`, d.gold > 0 ? 0x6fd08a : 0xd06a6a])
      if (d.corruption) parts.push([`Corruption ${sg(d.corruption)}`, d.corruption > 0 ? 0xd06a6a : 0x6fd08a])
      if (parts.length) {
        const row = new Container()
        let x = 0
        for (const [label, col] of parts) {
          const pt = txt(label, { size: 18, color: col })
          pt.position.set(x, 0)
          row.addChild(pt)
          x += pt.width + 16
        }
        row.position.set(W / 2 - (x - 16) / 2, y)
        this.root.addChild(row)
        y += row.height + 14
        if (fresh && d.hp > 0) healFx(d.hp)
      }
    }
    if (e.sell) y = this.sellList(run, y)
    if (e.resultCards) {
      const [before, after] = e.resultCards
      const mods = computeMods(run)
      const a = cardView(before, { big: true, mods })
      a.position.set(16, y)
      a.alpha = 0.6
      const b = cardView(after, { big: true, mods })
      b.position.set(W - 16 - 150, y)
      press(a, { tap: () => inspectCard(before, mods), long: () => inspectCard(before, mods) })
      press(b, { tap: () => inspectCard(after, mods), long: () => inspectCard(after, mods) })
      const arrow = txt("→", { size: 30, ax: 0.5, ay: 0.5, color: palette.accent })
      arrow.position.set(W / 2, y + BIG_H / 2)
      this.root.addChild(a, b, arrow)
      y += BIG_H + 12
      for (const line of cardDiff(before, after, getLang())) {
        const l = txt("◆ " + line, { size: 18, color: palette.accent, wrap: W - 48 })
        l.position.set(24, y)
        this.root.addChild(l)
        y += l.height + 4
      }
      y += 10
    }
    const mu = e.resultMutation ? run.mutations.find((m) => m.uid === e.resultMutation) : undefined
    if (mu) y = this.mutationReveal(mu, y)
    if (run.reward) y = renderRewardItems(this, y, this.startRoulette(`e:${run.seed}:${run.act}:${run.step}:${e.seed}`))
    const next = button(t("next"), 200, 46, () => {
      advance(run)
      this.go()
    }, { accent: true })
    next.position.set(W / 2 - 100, G.H - 62)
    this.root.addChild(next)
    scrollRest(this, from, top, run.reward && freeRewardsLeft(run) > 0 ? G.H - 120 : G.H - 70, y, this.root.children.filter((c) => c.label === "fixed" || c === next))
  }

  private sellList(run: RunState, y: number): number {
    const lang = getLang()
    const sell = (kind: SellKind, id: string) => {
      closeInspector()
      const gain = sellItem(run, kind, id)
      if (!gain) return audio.play("error")
      audio.play("coin")
      buzz(20)
      toast(`+${gain} ${lang === "fr" ? "éclats" : "shards"}`, 70)
      persist()
      this.go()
    }
    const chip = (kind: SellKind, id: string): InspectLine => {
      const ok = canSell(run, kind, id)
      const p = sellPrice(run, kind, id)
      return ok
        ? { text: "", chips: [{ label: lang === "fr" ? `Vendre (+${p} éclats)` : `Sell (+${p} shards)`, act: () => sell(kind, id) }] }
        : !salesLeft(run)
          ? { text: lang === "fr" ? "Le receleur n'achète plus rien." : "The fence won't buy anything more.", color: 0x8a5555, size: 15 }
          : { text: lang === "fr" ? `Ton deck ne peut pas descendre sous ${MIN_DECK} cartes.` : `Your deck cannot drop below ${MIN_DECK} cards.`, color: 0x8a5555, size: 15 }
    }
    const left = salesLeft(run)
    const lt = txt(lang === "fr" ? `Ventes restantes : ${left}/${MAX_SALES}` : `Sales left: ${left}/${MAX_SALES}`, { size: 17, ax: 0.5, color: left ? PAPER : 0x8a5555 })
    lt.position.set(W / 2, y)
    this.root.addChild(lt)
    y += lt.height + 10
    const section = (fr: string, en: string) => {
      const h = txt(lang === "fr" ? fr : en, { size: 18, color: palette.accent })
      h.position.set(24, y)
      this.root.addChild(h)
      y += h.height + 6
    }
    const row = (data: RowData, kind: SellKind, id: string, open: () => void) => {
      const c = shopRow(data, `+${sellPrice(run, kind, id)}`, false, canSell(run, kind, id))
      c.position.set(20, y)
      press(c, { tap: open, long: open })
      this.root.addChild(c)
      y += c.height + 6
    }
    const mods = computeMods(run)
    section("Cartes", "Cards")
    for (const c of run.deck) {
      const mv = mainValue(c, mods)
      const label = `${cardArchetype(c, lang)}${mv ? " " + mv : ""}${c.upgraded ? " +" : ""}`
      const asp = cardAspects(c).map((a) => aspectName(a, lang)).join(" + ")
      row([cardIcon(c), label, `${t(c.rarity)} · ${asp} — ${cardText(c, lang)}`], "card", c.uid, () => inspectCard(c, mods, [chip("card", c.uid)]))
    }
    if (run.consumables.length) {
      section("Consommables", "Consumables")
      for (const k of run.consumables) row([potionTex(k), k.name[lang], cardText(k.card, lang)], "consumable", k.uid, () => inspect(k.name[lang], [{ text: cardText(k.card, lang) }, chip("consumable", k.uid)], { icon: potionTex(k) }))
    }
    const inv = inventory(run)
    const res = (Object.entries(inv.res) as [ResourceId, number][]).filter(([, n]) => n > 0)
    if (inv.keys.length || res.length) {
      section("Objets", "Items")
      for (const k of [...new Set(inv.keys)]) row([itemTexture(k), KEYS[k].name[lang], KEYS[k].desc[lang]], "key", k, () => inspect(KEYS[k].name[lang], [{ text: KEYS[k].desc[lang] }, chip("key", k)], { icon: itemTexture(k) }))
      for (const [r, n] of res) row([itemTexture(r), `${RESOURCES[r].name[lang]} ×${n}`, RESOURCES[r].desc[lang]], "res", r, () => inspect(`${RESOURCES[r].name[lang]} ×${n}`, [{ text: RESOURCES[r].desc[lang] }, chip("res", r)], { icon: itemTexture(r) }))
    }
    return y + 10
  }

  private mutationReveal(m: Mutation, y: number): number {
    const lang = getLang()
    const c = new Container()
    const ic = sprite(mutationTexture(m.icon), 6, 0.5, 0)
    ic.position.set(0, 0)
    const fr = lang === "fr"
    const kind = m.boon && m.bane ? (fr ? "MUTATION · bonus et malus" : "MUTATION · boon and bane") : m.boon ? (fr ? "MUTATION · bonus" : "MUTATION · boon") : fr ? "MUTATION · malus" : "MUTATION · bane"
    const tag = txt(kind, { size: 15, ax: 0.5, color: m.bane && !m.boon ? 0xd06a6a : m.boon && !m.bane ? 0x6fd08a : 0xa9a59b })
    tag.position.set(0, ic.height + 4)
    const name = txt(m.name[lang], { size: 26, ax: 0.5, color: palette.accent, align: "center", wrap: W - 40 })
    name.position.set(0, tag.y + tag.height + 2)
    c.addChild(ic, tag, name)
    let h = name.y + name.height + 6
    for (const line of mutationText(m, lang)) {
      const l = txt(line, { size: 18, ax: 0.5, align: "center", wrap: W - 50 })
      l.position.set(0, h)
      c.addChild(l)
      h += l.height + 2
    }
    const space = G.H - 80 - y
    c.position.set(W / 2, y + Math.max(0, (space - h) / 2))
    this.root.addChild(c)
    const wait = mutationRevealAt - performance.now()
    if (wait > 0) {
      c.alpha = 0
      const start = mutationRevealAt
      const tick = () => {
        if (c.destroyed) return G.app.ticker.remove(tick)
        const t2 = (performance.now() - start) / 500
        if (t2 < 0) return
        c.alpha = Math.min(1, t2)
        c.scale.set(0.6 + 0.4 * Math.min(1, t2) + Math.sin(Math.min(1, t2) * Math.PI) * 0.12)
        if (t2 >= 1) {
          G.app.ticker.remove(tick)
          audio.play("create")
          screenFlash(palette.accent, 0.25)
        }
      }
      G.app.ticker.add(tick)
    }
    return c.y + h + 10
  }
}

let mutationRevealAt = 0
let eventShownSeed = -1

function pickPreview(purpose: PickPurpose, card: Card, payload: Card | undefined, onConfirm: () => void, onCancel: () => void): void {
  closeInspector()
  const run = G.run!
  const mods = computeMods(run)
  const lang = getLang()
  const layer = new Container()
  const bg = new Graphics()
  bg.rect(-200, -200, W + 400, G.H + 400).fill({ color: INK, alpha: 0.95 })
  bg.eventMode = "static"
  layer.addChild(bg)
  const after = purpose === "upgrade" ? upgradeCard(card) : purpose === "replace" ? payload : undefined
  let y = 16
  if (after) {
    const leftLabel = txt(purpose === "upgrade" ? t("before") : t("outgoing"), { size: 18, ax: 0.5, color: 0xa9a59b })
    leftLabel.position.set(16 + 75, y)
    const rightLabel = txt(purpose === "upgrade" ? t("after") : t("incoming"), { size: 18, ax: 0.5, color: palette.accent })
    rightLabel.position.set(W - 16 - 75, y)
    layer.addChild(leftLabel, rightLabel)
    y += 24
    const a = cardView(card, { big: true, mods, playable: purpose === "upgrade" })
    a.position.set(16, y)
    const b = cardView(after, { big: true, mods })
    b.position.set(W - 16 - 150, y)
    if (purpose === "replace") a.alpha = 0.6
    press(a, { tap: () => inspectCard(card, mods), long: () => inspectCard(card, mods) })
    press(b, { tap: () => inspectCard(after, mods), long: () => inspectCard(after, mods) })
    const arrow = txt("→", { size: 30, ax: 0.5, ay: 0.5, color: palette.accent })
    arrow.position.set(W / 2, y + BIG_H / 2)
    layer.addChild(a, b, arrow)
    y += BIG_H + 12
  } else {
    const c = cardView(card, { big: true, mods })
    c.position.set(W / 2 - 75, y + 10)
    press(c, { tap: () => inspectCard(card, mods), long: () => inspectCard(card, mods) })
    layer.addChild(c)
    y += BIG_H + 26
  }
  if (purpose === "upgrade" && after) {
    const head = txt(t("changes"), { size: 19, color: 0xa9a59b })
    head.position.set(24, y)
    layer.addChild(head)
    y += 24
    const diff = cardDiff(card, after, lang)
    for (const line of diff.length ? diff : [t("noChange")]) {
      const l = txt("◆ " + line, { size: 20, color: palette.accent, wrap: W - 48 })
      l.position.set(24, y)
      layer.addChild(l)
      y += l.height + 4
    }
  } else if (purpose === "remove" || purpose === "duplicate") {
    const l = txt(purpose === "remove" ? t("removeWarn") : t("duplicateWarn"), { size: 19, ax: 0.5, align: "center", wrap: W - 40, color: palette.accent })
    l.position.set(W / 2, y)
    layer.addChild(l)
  }
  const close = () => layer.destroy({ children: true })
  const label = purpose === "upgrade" ? t("confirmUpgrade") : purpose === "remove" ? t("confirmRemove") : purpose === "duplicate" ? t("confirmDuplicate") : t("confirmReplace")
  const ok = button(label, 240, 48, () => {
    close()
    onConfirm()
  }, { accent: true })
  ok.position.set(W / 2 - 120, G.H - 120)
  const back = button(t("back"), 240, 44, () => {
    close()
    onCancel()
  })
  back.position.set(W / 2 - 120, G.H - 62)
  layer.addChild(ok, back)
  G.overlay.addChild(layer)
}

export class PickScene extends Scene {
  build(): void {
    const run = G.run!
    applyRunAccent()
    const p = run.pick!
    let title = p.purpose === "upgrade" ? t("pickUpgrade") : p.purpose === "remove" ? t("pickRemove") : p.purpose === "duplicate" ? t("pickDuplicate") : t("pickReplace")
    const cards = p.purpose === "upgrade" ? run.deck.filter((c) => !c.upgraded) : run.deck
    showDeck(
      cards,
      title,
      (card) => {
        audio.play("ui")
        pickPreview(
          p.purpose,
          card,
          p.payload,
          () => {
            audio.play(p.purpose === "remove" ? "death" : "reward")
            const purpose = p.purpose
            applyPick(run, card.uid)
            persist()
            const fr = getLang() === "fr"
            const nm = card.name?.[getLang()] ?? cardText(card, getLang())
            const head = purpose === "upgrade" ? (fr ? "Carte améliorée" : "Card upgraded") : purpose === "remove" ? (fr ? "Carte retirée" : "Card removed") : purpose === "duplicate" ? (fr ? "Carte dupliquée" : "Card duplicated") : fr ? "Carte remplacée" : "Card replaced"
            gainFx(head, purpose === "remove" ? PAPER : palette.accent, G.H * 0.3, nm)
            if (purpose === "upgrade") rainbowPulse(600)
            this.go()
          },
          () => this.rebuild(),
        )
      },
      t("cancel"),
      () => {
        applyPick(run, null)
        persist()
        this.go()
      },
    )
  }
}

export function threatLabel(run: NonNullable<typeof G.run>): string | null {
  const n = passiveCount(run.passives)
  if (!n) return null
  const p = Math.round((threatHpMult(run.passives) - 1) * 100)
  const tr = threatTraits(run.passives)
  return t("threat", { p, t: tr ? t("threatTraits", { n: tr, s: tr > 1 ? "s" : "" }) : "" })
}
