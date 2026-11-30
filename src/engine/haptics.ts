let enabled = true
export const setHaptics = (v: boolean) => {
  enabled = v
}
export function buzz(pattern: number | number[]): void {
  if (!enabled) return
  try {
    navigator.vibrate?.(pattern)
  } catch {
    /* unsupported */
  }
}
