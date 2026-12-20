import fs from "node:fs"
import path from "node:path"
import { PNG } from "pngjs"
import { createServer } from "vite"

const SRC_ICONS = "twa/play-games/icons"
const OUT_DIR = path.resolve(process.argv[2] ?? "release/steam-achievements")
const OUT_ICONS = path.join(OUT_DIR, "icons")

const apiName = (id) => `ach_${id.replace(/[^A-Za-z0-9]/g, "_")}`
const iconFile = (id) => `${id.replace(/[^A-Za-z0-9]/g, "_")}.png`
const vdfEscape = (s) => String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r?\n/g, " ")

function resize256(srcPng, grayscale) {
  const dst = new PNG({ width: 256, height: 256 })
  const scaleX = srcPng.width / 256
  const scaleY = srcPng.height / 256
  for (let y = 0; y < 256; y++) {
    const sy = Math.min(srcPng.height - 1, Math.floor(y * scaleY))
    for (let x = 0; x < 256; x++) {
      const sx = Math.min(srcPng.width - 1, Math.floor(x * scaleX))
      const si = (sy * srcPng.width + sx) * 4
      const di = (y * 256 + x) * 4
      let r = srcPng.data[si]
      let g = srcPng.data[si + 1]
      let b = srcPng.data[si + 2]
      const a = srcPng.data[si + 3]
      if (grayscale) {
        const lum = Math.round((0.299 * r + 0.587 * g + 0.114 * b) * 0.48)
        r = lum
        g = lum
        b = lum
      }
      dst.data[di] = r
      dst.data[di + 1] = g
      dst.data[di + 2] = b
      dst.data[di + 3] = a
    }
  }
  return PNG.sync.write(dst)
}

const server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "error" })
const { UNLOCKS } = await server.ssrLoadModule("/src/game/meta.ts")
await server.close()

fs.mkdirSync(OUT_ICONS, { recursive: true })

const list = []
const enTokens = []
const frTokens = []

for (let i = 0; i < UNLOCKS.length; i++) {
  const u = UNLOCKS[i]
  const id = apiName(u.id)
  const srcPath = path.join(SRC_ICONS, iconFile(u.id))
  if (!fs.existsSync(srcPath)) {
    throw new Error(`Missing source icon: ${srcPath} (run scripts/play-achievements.mjs first)`)
  }
  const srcPng = PNG.sync.read(fs.readFileSync(srcPath))
  const unlockedFile = `${id}.png`
  const lockedFile = `${id}_locked.png`
  fs.writeFileSync(path.join(OUT_ICONS, unlockedFile), resize256(srcPng, false))
  fs.writeFileSync(path.join(OUT_ICONS, lockedFile), resize256(srcPng, true))

  list.push({
    index: i + 1,
    gameId: u.id,
    apiName: id,
    name: u.name,
    description: u.cond,
    iconUnlocked: `icons/${unlockedFile}`,
    iconLocked: `icons/${lockedFile}`,
  })
  enTokens.push(`\t\t\t"${id}_NAME"\t"${vdfEscape(u.name.en)}"`)
  enTokens.push(`\t\t\t"${id}_DESC"\t"${vdfEscape(u.cond.en)}"`)
  frTokens.push(`\t\t\t"${id}_NAME"\t"${vdfEscape(u.name.fr)}"`)
  frTokens.push(`\t\t\t"${id}_DESC"\t"${vdfEscape(u.cond.fr)}"`)
}

fs.writeFileSync(path.join(OUT_DIR, "achievements.json"), JSON.stringify(list, null, 2) + "\n")

const vdf = `"lang"
{
\t"english"
\t{
\t\t"Tokens"
\t\t{
${enTokens.join("\n")}
\t\t}
\t}
\t"french"
\t{
\t\t"Tokens"
\t\t{
${frTokens.join("\n")}
\t\t}
\t}
}
`
fs.writeFileSync(path.join(OUT_DIR, "achievements_loc.vdf"), vdf)

console.log(`Generated ${list.length} Steam achievements (${list.length * 2} icons 256x256 + JSON + VDF) -> ${OUT_DIR}`)
process.exit(0)
