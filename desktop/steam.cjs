const fs = require("node:fs")
const path = require("node:path")

const toSteamApiName = (gameId) => `ach_${String(gameId).replace(/[^A-Za-z0-9]/g, "_")}`

function readAppId() {
  if (process.env.STEAM_APP_ID) {
    const n = Number(process.env.STEAM_APP_ID)
    if (Number.isInteger(n) && n > 0) return n
  }
  const candidates = [
    path.join(path.dirname(process.execPath), "steam_appid.txt"),
    path.join(__dirname, "steam_appid.txt"),
  ]
  for (const file of candidates) {
    try {
      const raw = fs.readFileSync(file, "utf8").trim()
      const n = Number(raw)
      if (Number.isInteger(n) && n > 0) return n
    } catch {
      /* optional */
    }
  }
  return 0
}

function initSteam() {
  const appId = readAppId()
  if (!appId) {
    return { available: false, appId: 0, unlock: () => 0 }
  }
  let steamworks
  try {
    steamworks = require("steamworks.js")
  } catch (err) {
    console.warn("[steam] steamworks.js not installed:", err?.message ?? err)
    return { available: false, appId, unlock: () => 0 }
  }
  try {
    const client = steamworks.init(appId)
    if (typeof steamworks.electronEnableSteamOverlay === "function") {
      try {
        steamworks.electronEnableSteamOverlay()
      } catch {
        /* overlay unsupported on this platform/config */
      }
    }
    const unlocked = new Set()
    return {
      available: true,
      appId,
      unlock(gameIds) {
        if (!Array.isArray(gameIds)) return 0
        let count = 0
        for (const id of gameIds) {
          if (!id || unlocked.has(id)) continue
          const apiName = toSteamApiName(id)
          try {
            if (!client.achievement.isActivated(apiName)) {
              if (client.achievement.activate(apiName)) count++
            }
            unlocked.add(id)
          } catch (err) {
            console.warn(`[steam] unlock failed for ${apiName}:`, err?.message ?? err)
          }
        }
        return count
      },
    }
  } catch (err) {
    console.warn("[steam] Steam client unavailable, running DRM-free:", err?.message ?? err)
    return { available: false, appId, unlock: () => 0 }
  }
}

module.exports = { initSteam, toSteamApiName }
