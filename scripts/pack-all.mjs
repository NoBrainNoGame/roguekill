import { execFileSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"

const root = process.cwd()
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"))
const releaseDir = path.join(root, "release")
const desktopDir = path.join(root, "desktop")
const args = new Set(process.argv.slice(2))

const skipWeb = args.has("--skip-web")
const skipSteam = args.has("--skip-steam")
const skipDesktop = args.has("--skip-desktop")
const skipAndroid = args.has("--skip-android")
const currentOsOnly = args.has("--current-os")
const dryRun = args.has("--dry-run")

const results = []
const record = (target, status, detail = "") => {
  results.push({ target, status, detail })
  const tag = status === "ok" ? "OK" : status === "skip" ? "SKIP" : "FAIL"
  console.log(`[${tag}] ${target}${detail ? ` — ${detail}` : ""}`)
}

const run = (cmd, cmdArgs, opts = {}) => {
  if (dryRun) {
    console.log(`  (dry-run) ${cmd} ${cmdArgs.join(" ")}`)
    return
  }
  execFileSync(cmd, cmdArgs, { cwd: root, stdio: "inherit", ...opts })
}

const fileSize = (p) => {
  try {
    const b = fs.statSync(p).size
    if (b >= 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(1)} MB`
    return `${Math.round(b / 1024)} KB`
  } catch {
    return null
  }
}

console.log(`=== RogueKill v${pkg.version} — Pack All Platforms ===\n`)
fs.mkdirSync(releaseDir, { recursive: true })

// 1. Itch.io HTML5 standalone + desktop/web sync
if (skipWeb) {
  record("itch-html5", "skip", "--skip-web")
} else {
  try {
    console.log("-> Packaging itch.io HTML5 standalone + syncing desktop/web...")
    run("node", ["scripts/itch-pack.mjs"])
    const zip = path.join(releaseDir, "roguekill-html5.zip")
    record("itch-html5", "ok", fileSize(zip) ? `release/roguekill-html5.zip (${fileSize(zip)})` : "built")
  } catch (err) {
    record("itch-html5", "fail", err?.message ?? String(err))
  }
}

// 2. Steam achievements export (256x256 unlocked/locked icons + JSON + VDF)
if (skipSteam) {
  record("steam-achievements", "skip", "--skip-steam")
} else {
  try {
    console.log("-> Exporting Steam achievements...")
    run("node", ["scripts/steam-achievements.mjs"])
    const jsonPath = path.join(releaseDir, "steam-achievements", "achievements.json")
    const count = fs.existsSync(jsonPath) ? JSON.parse(fs.readFileSync(jsonPath, "utf8")).length : "?"
    record("steam-achievements", "ok", `${count} achievements -> release/steam-achievements/`)
  } catch (err) {
    record("steam-achievements", "fail", err?.message ?? String(err))
  }
}

// 3. Desktop Electron builds (macOS / Windows / Linux)
if (skipDesktop) {
  record("desktop", "skip", "--skip-desktop")
} else {
  const ensureDesktopDeps = () => {
    if (!dryRun && !fs.existsSync(path.join(desktopDir, "node_modules"))) {
      console.log("-> Installing desktop dependencies...")
      run("npm", ["install"], { cwd: desktopDir })
    }
  }

  const hostTarget = process.platform === "darwin" ? "pack:mac" : process.platform === "win32" ? "pack:win" : "pack:linux"
  const targets = currentOsOnly
    ? [[`desktop-${process.platform}`, hostTarget]]
    : [
        ["desktop-mac", "pack:mac"],
        ["desktop-win", "pack:win"],
        ["desktop-linux", "pack:linux"],
      ]

  try {
    ensureDesktopDeps()
    for (const [label, script] of targets) {
      // Cross-building native macOS DMGs only works on macOS
      if (script === "pack:mac" && process.platform !== "darwin") {
        record(label, "skip", "macOS builds require macOS (use GitHub Actions workflow)")
        continue
      }
      try {
        console.log(`-> Packaging ${label} (${script})...`)
        run("npm", ["run", script], { cwd: desktopDir })
        record(label, "ok", "release/desktop/")
      } catch (err) {
        record(label, "fail", `${err?.message ?? err} (tip: use .github/workflows/release-desktop.yml for native cross-OS builds)`)
      }
    }
  } catch (err) {
    record("desktop", "fail", err?.message ?? String(err))
  }
}

// 4. Android TWA bundle (optional: requires twa/android.keystore + JDK/Android SDK)
if (skipAndroid) {
  record("android-twa", "skip", "--skip-android")
} else {
  const twaDir = path.join(root, "twa")
  const keystore = path.join(twaDir, "android.keystore")
  const hasJava = (() => {
    try {
      execFileSync("java", ["-version"], { stdio: "ignore" })
      return true
    } catch {
      return false
    }
  })()

  if (!fs.existsSync(keystore)) {
    record("android-twa", "skip", "twa/android.keystore not found")
  } else if (!hasJava) {
    record("android-twa", "skip", "Java runtime not installed")
  } else {
    try {
      console.log("-> Packaging Android TWA bundle (bundleRelease)...")
      run(process.platform === "win32" ? "gradlew.bat" : "./gradlew", ["bundleRelease"], { cwd: twaDir })
      const aab = path.join(twaDir, "app", "build", "outputs", "bundle", "release", "app-release.aab")
      record("android-twa", "ok", fileSize(aab) ? `app-release.aab (${fileSize(aab)})` : "built")
    } catch (err) {
      record("android-twa", "fail", err?.message ?? String(err))
    }
  }
}

// 5. Write release manifest & print summary
const artifacts = []
if (fs.existsSync(releaseDir)) {
  for (const name of fs.readdirSync(releaseDir)) {
    const full = path.join(releaseDir, name)
    const st = fs.statSync(full)
    if (st.isFile()) artifacts.push({ file: `release/${name}`, size: fileSize(full) })
  }
}
const desktopOut = path.join(releaseDir, "desktop")
if (fs.existsSync(desktopOut)) {
  for (const name of fs.readdirSync(desktopOut)) {
    const full = path.join(desktopOut, name)
    const st = fs.statSync(full)
    if (st.isFile() && /\.(dmg|zip|exe|AppImage|tar\.gz)$/i.test(name)) {
      artifacts.push({ file: `release/desktop/${name}`, size: fileSize(full) })
    }
  }
}

const manifest = { version: pkg.version, date: new Date().toISOString(), results, artifacts }
if (!dryRun) {
  fs.writeFileSync(path.join(releaseDir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n")
}

console.log("\n=== Summary ===")
for (const r of results) console.log(`  [${r.status.toUpperCase()}] ${r.target}${r.detail ? `: ${r.detail}` : ""}`)
if (artifacts.length) {
  console.log("\n=== Artifacts ===")
  for (const a of artifacts) console.log(`  ${a.file} (${a.size})`)
}
if (results.some((r) => r.status === "fail")) {
  process.exitCode = 1
}
