import { execFileSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"

const root = process.cwd()
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"))
const releaseDir = path.join(root, "release")
const itchStage = path.join(releaseDir, "itch-html5")
const itchZip = path.join(releaseDir, "roguekill-html5.zip")
const desktopDir = path.join(root, "desktop")
const desktopWeb = path.join(desktopDir, "web")
const desktopBuild = path.join(desktopDir, "build")

console.log(`Building standalone RogueKill v${pkg.version}...`)
execFileSync("npm", ["run", "build"], {
  cwd: root,
  stdio: "inherit",
  env: { ...process.env, VITE_STANDALONE: "1" },
})

fs.mkdirSync(releaseDir, { recursive: true })
fs.rmSync(itchStage, { recursive: true, force: true })
fs.cpSync(path.join(root, "dist"), itchStage, { recursive: true })

// Remove web-only / TWA-only endpoints unused in offline HTML5 / Desktop packages
for (const junk of ["push", ".well-known", "version.json", "manifest.webmanifest"]) {
  fs.rmSync(path.join(itchStage, junk), { recursive: true, force: true })
}

// Create itch.io HTML5 zip with index.html at zip root
fs.rmSync(itchZip, { force: true })
execFileSync("zip", ["-qr", "-X", itchZip, "."], { cwd: itchStage, stdio: "inherit" })

// Sync standalone web assets + icon + version into desktop/
fs.rmSync(desktopWeb, { recursive: true, force: true })
fs.cpSync(itchStage, desktopWeb, { recursive: true })
fs.mkdirSync(desktopBuild, { recursive: true })
fs.copyFileSync(path.join(root, "public", "icons", "icon-512.png"), path.join(desktopBuild, "icon.png"))

const desktopPkgPath = path.join(desktopDir, "package.json")
const desktopPkg = JSON.parse(fs.readFileSync(desktopPkgPath, "utf8"))
if (desktopPkg.version !== pkg.version) {
  desktopPkg.version = pkg.version
  fs.writeFileSync(desktopPkgPath, JSON.stringify(desktopPkg, null, 2) + "\n")
}

const sizeKb = Math.round(fs.statSync(itchZip).size / 1024)
console.log(`Ready: ${path.relative(root, itchZip)} (${sizeKb} KB) + desktop/web synced (v${pkg.version})`)

if (process.argv.includes("--desktop")) {
  const target = process.argv.find((a) => a.startsWith("--target="))?.slice(9) ?? "pack:dir"
  console.log(`Running desktop build (${target})...`)
  if (!fs.existsSync(path.join(desktopDir, "node_modules"))) {
    execFileSync("npm", ["install"], { cwd: desktopDir, stdio: "inherit" })
  }
  execFileSync("npm", ["run", target], { cwd: desktopDir, stdio: "inherit" })
}
