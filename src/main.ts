import { initPlayGames } from "./engine/playgames"
import { cardView, inspectCard } from "./ui/kit"
import { generateCard } from "./gen/cards"
import { Rng } from "./engine/rng"
import "@fontsource/vt323"
import "@fontsource/silkscreen"
import { Runner, StateMachine } from "@ghom/booyah"
import { registerSW } from "virtual:pwa-register"
import { pushBoot } from "./engine/push"
import { audio } from "./engine/audio"
import { setHaptics } from "./engine/haptics"
import { detectLang, setLang } from "./engine/i18n"
import { initApp } from "./engine/pixi"
import { loadMeta, loadRun, loadSettings, saveRun } from "./engine/save"
import { G, screenFor } from "./engine/services"
import { ArcadeScene } from "./scenes/arcade"
import { CombatScene } from "./scenes/combat"
import { DoorsScene, engraveOverlay, EventScene, PickScene, RestScene, RewardScene, ShopScene } from "./scenes/map"
import { EndScene, HeroSelectScene, RevealScene, TitleScene } from "./scenes/menus"
import * as runlib from "./game/run"
import * as combatlib from "./game/combat"
import * as fx from "./ui/screenfx"
import { showColors, showDeck, showMenu } from "./ui/hud"
import { showScales } from "./ui/scales"
import { showVersions } from "./ui/versions"
import { showVersionTag, STANDALONE, VERSION, watchUpdates } from "./engine/version"

async function boot(): Promise<void> {
  await Promise.all([document.fonts.load("16px VT323"), document.fonts.load("16px Silkscreen")]).catch(() => undefined)
  G.meta = loadMeta()
  initPlayGames()
  G.settings = loadSettings()
  setLang(G.settings.lang ?? detectLang())
  audio.setEnabled(G.settings.sound)
  audio.setScales(G.settings.scales ?? [])
  setHaptics(G.settings.haptics)
  const run = await loadRun()
  if (run && run.version === 1 && !run.ended) G.run = run
  else if (run) saveRun(null)
  await initApp()
  const unlock = () => audio.unlock()
  window.addEventListener("pointerdown", unlock)
  window.addEventListener("keydown", unlock)
  document.addEventListener("contextmenu", (e) => e.preventDefault())
  const states = {
    title: () => new TitleScene(),
    heroSelect: () => new HeroSelectScene(),
    doors: () => new DoorsScene(),
    combat: () => new CombatScene(),
    reward: () => new RewardScene(),
    treasure: () => new RewardScene(),
    shop: () => new ShopScene(),
    rest: () => new RestScene(),
    event: () => new EventScene(),
    arcade: () => new ArcadeScene(),
    pick: () => new PickScene(),
    gameover: () => new EndScene(),
    victory: () => new EndScene(),
    reveal: () => new RevealScene(),
  }
  const sm = new StateMachine(states, { startingState: "title" })
  const runner = new Runner(sm)
  const proto = runner as unknown as { _onTick: () => void; _isRunning: boolean; _lastTimeStamp: number }
  const tick = proto._onTick.bind(runner)
  let bgPaused = document.hidden
  let loopStopped = false
  proto._onTick = () => {
    if (bgPaused) {
      loopStopped = true
      return
    }
    try {
      if (proto._isRunning && performance.now() <= proto._lastTimeStamp) {
        requestAnimationFrame(() => proto._onTick())
        return
      }
      tick()
    } catch (err) {
      console.error("tick failed", err)
      if (proto._isRunning && !bgPaused) requestAnimationFrame(() => proto._onTick())
      else loopStopped = true
    }
  }
  const setBgPaused = (paused: boolean) => {
    if (bgPaused === paused) return
    bgPaused = paused
    audio.setPaused(paused)
    if (paused) {
      G.app.ticker.stop()
    } else {
      proto._lastTimeStamp = performance.now()
      G.app.ticker.start()
      if (loopStopped && proto._isRunning) {
        loopStopped = false
        requestAnimationFrame(() => proto._onTick())
      }
    }
  }
  document.addEventListener("visibilitychange", () => setBgPaused(document.hidden))
  window.addEventListener("pagehide", () => setBgPaused(true))
  window.addEventListener("pageshow", () => setBgPaused(document.hidden))
  document.addEventListener("freeze", () => setBgPaused(true))
  document.addEventListener("resume", () => setBgPaused(document.hidden))
  if (bgPaused) {
    audio.setPaused(true)
    G.app.ticker.stop()
  }
  runner.start()
  void screenFor
  document.getElementById("boot")?.remove()
  if (location.search.includes("debug")) Object.assign(window, { __rk: G, __rkx: { go: (s: string) => sm.changeState(s as never), runlib, combatlib, fx, audio, showMenu, showScales, showColors, cardView, showDeck, generateCard, Rng, inspectCard, engraveOverlay } })
}

if (!STANDALONE) {
  registerSW({ immediate: true })
  watchUpdates(() => showVersions(true))
  void pushBoot(VERSION)
}
showVersionTag()
void boot()
