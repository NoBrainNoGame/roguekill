import { type MetaState, migrateMeta, newMeta } from "../game/meta"
import type { Lang, RunState } from "../game/types"

export interface Settings {
  lang: Lang | null
  sound: boolean
  haptics: boolean
  extraTop: number
  showStats: boolean
  hue?: number | null
  scales?: (string | null)[]
}

const K_RUN = "roguekill.run.v1"
const K_META = "roguekill.meta.v1"
const K_SET = "roguekill.settings.v1"

function read<T>(k: string): T | null {
  try {
    const s = localStorage.getItem(k)
    return s ? (JSON.parse(s) as T) : null
  } catch {
    return null
  }
}

function write(k: string, v: unknown): void {
  try {
    if (v === null) localStorage.removeItem(k)
    else localStorage.setItem(k, JSON.stringify(v))
  } catch {
    /* storage unavailable */
  }
}

export const loadRun = () => read<RunState>(K_RUN)
export const saveRun = (r: RunState | null) => write(K_RUN, r)
export const loadMeta = (): MetaState => {
  const m = { ...newMeta(), ...(read<MetaState>(K_META) ?? {}) }
  m.unlocked = m.unlocked.map((u) => (u === "hero:fourth" ? "hero:triple" : u))
  migrateMeta(m)
  return m
}
export const saveMeta = (m: MetaState) => write(K_META, m)
export const loadSettings = (): Settings => ({ lang: null, sound: true, haptics: true, extraTop: 0, showStats: true, ...(read<Settings>(K_SET) ?? {}) })
export const saveSettings = (s: Settings) => write(K_SET, s)
