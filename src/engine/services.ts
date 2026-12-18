import type { Application, Container } from "pixi.js"
import type { MetaState } from "../game/meta"
import type { RunState } from "../game/types"
import { saveMeta, saveRun, saveSettings, type Settings } from "./save"

export const W = 360

export const G = {
  app: null as unknown as Application,
  world: null as unknown as Container,
  scenes: null as unknown as Container,
  overlay: null as unknown as Container,
  fx: null as unknown as Container,
  H: 640,
  scale: 1,
  textRes: 2,
  run: null as RunState | null,
  savedRun: null as RunState | null,
  meta: null as unknown as MetaState,
  settings: null as unknown as Settings,
  lock: 0,
  glitchBoost: 0,
  dbg: {} as Record<string, number>,
  scene: null as unknown,
}

export function persist(): void {
  if (!G.run?.quick) saveRun(G.run)
  saveMeta(G.meta)
  saveSettings(G.settings)
}

export function exitQuickBattle(): void {
  if (G.run?.quick) {
    G.run = G.savedRun
    G.savedRun = null
  }
}

export function screenFor(run: RunState | null): string {
  if (!run) return "title"
  if (run.pick) return "pick"
  return run.screen
}

export const locked = () => G.lock > 0
