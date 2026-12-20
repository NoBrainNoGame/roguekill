import fs from "node:fs"
import path from "node:path"
import { createServer } from "vite"

const root = process.cwd()
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"))
const changelog = JSON.parse(fs.readFileSync(path.join(root, "changelog.json"), "utf8"))
const desktopPkg = JSON.parse(fs.readFileSync(path.join(root, "desktop", "package.json"), "utf8"))
const twaManifest = JSON.parse(fs.readFileSync(path.join(root, "twa", "twa-manifest.json"), "utf8"))
const gradle = fs.readFileSync(path.join(root, "twa", "app", "build.gradle"), "utf8")
const xml = fs.readFileSync(path.join(root, "twa", "app", "src", "main", "res", "values", "games-ids.xml"), "utf8")
const md = fs.readFileSync(path.join(root, "twa", "play-games", "ACHIEVEMENTS.md"), "utf8")
const steamAppId = fs.readFileSync(path.join(root, "desktop", "steam_appid.txt"), "utf8").trim()

const server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "error" })
const { ALL_ASPECTS } = await server.ssrLoadModule("/src/game/types.ts")
const { UNLOCKS } = await server.ssrLoadModule("/src/game/meta.ts")
await server.close()

const ok = []
const warn = []
const fail = []
const check = (cond, label, detail = "", fatal = false) => {
  if (cond) ok.push(`${label}${detail ? ` (${detail})` : ""}`)
  else (fatal ? fail : warn).push(`${label}${detail ? ` — ${detail}` : ""}`)
}

// 1. Versions
check(changelog[0]?.version === pkg.version, "changelog.json[0] == package.json", `v${pkg.version}`, true)
check(desktopPkg.version === pkg.version, "desktop/package.json == package.json", `desktop=${desktopPkg.version}, root=${pkg.version}`)
const gradleVc = gradle.match(/versionCode\s+(\d+)/)?.[1]
check(String(twaManifest.appVersionCode) === gradleVc, "TWA versionCode aligned", `manifest=${twaManifest.appVersionCode}, gradle=${gradleVc}`, true)

// 2. Achievements & lineages
const resName = (id) => `ach_${id.replace(/[^A-Za-z0-9]/g, "_")}`
const xmlNames = new Set([...xml.matchAll(/name="(ach_[^"]+)"/g)].map((m) => m[1]))
const mdRows = [...md.matchAll(/^\| (\d+) \| `([^`]+)` \| `([^`]+)` \| [^|]+ \| [^|]+ \| [^|]+ \| [^|]+ \| (\d+) \| `[^`]+` \|$/gm)]
const mdPts = mdRows.reduce((s, r) => s + Number(r[4]), 0)
const missingXml = UNLOCKS.filter((u) => !xmlNames.has(resName(u.id))).map((u) => u.id)
const missingMd = UNLOCKS.filter((u) => !mdRows.some((r) => r[2] === u.id)).map((u) => u.id)
check(missingXml.length === 0, "games-ids.xml covers all active UNLOCKS", `${UNLOCKS.length} active, ${xmlNames.size} in XML`, true)
check(missingMd.length === 0, "ACHIEVEMENTS.md covers all active UNLOCKS", `${mdRows.length} rows, ${mdPts}/2000 pts`, true)
check(mdPts <= 2000, "Play Games points within 2000 cap", `${mdPts}/2000`, true)

// 3. Artifacts & platform readiness
const html5Zip = path.join(root, "release", "roguekill-html5.zip")
check(fs.existsSync(html5Zip), "itch.io HTML5 zip built", fs.existsSync(html5Zip) ? `${Math.round(fs.statSync(html5Zip).size / 1024)} KB` : "run npm run pack:all")
const steamJson = path.join(root, "release", "steam-achievements", "achievements.json")
if (fs.existsSync(steamJson)) {
  const sCount = JSON.parse(fs.readFileSync(steamJson, "utf8")).length
  check(sCount === UNLOCKS.length, "Steam achievements export up to date", `${sCount}/${UNLOCKS.length}`)
} else {
  warn.push("Steam achievements export missing — run npm run steam:achievements")
}
check(steamAppId !== "0" && /^\d+$/.test(steamAppId), "Steam AppID configured", steamAppId === "0" ? "still 0 (DRM-free / waiting for Steamworks)" : `AppID ${steamAppId}`)
check(fs.existsSync(path.join(root, "twa", "android.keystore")), "Android upload keystore present", "needed only to build a new .aab")

console.log(`=== RogueKill v${pkg.version} (${ALL_ASPECTS.length} lineages, ${UNLOCKS.length} achievements) ===\n`)
for (const m of ok) console.log(`  [OK]   ${m}`)
for (const m of warn) console.log(`  [WARN] ${m}`)
for (const m of fail) console.log(`  [FAIL] ${m}`)

console.log(`\nPublish commands for v${pkg.version}:`)
console.log(`  Web (Vercel) : git push origin main`)
console.log(`  itch.io HTML5: butler push release/roguekill-html5.zip ghomkrosmonaute/roguekill:html5 --userversion ${pkg.version}`)
console.log(`  SteamPipe    : steamcmd +login <user> +run_app_build "$(pwd)/desktop/steam/app_build.vdf" +quit`)
console.log(`  Android TWA  : cd twa && ./gradlew bundleRelease  (shell v${twaManifest.appVersionCode})`)
console.log(`  Full guide   : .claude/skills/release-all/SKILL.md`)

if (fail.length) process.exit(1)
process.exit(0)
