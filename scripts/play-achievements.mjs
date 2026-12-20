import { execFileSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import { PNG } from "pngjs"
import { createServer } from "vite"

const ICONS = "twa/play-games/icons"
const DOC = "twa/play-games/ACHIEVEMENTS.md"
const IDS = "twa/app/src/main/res/values/games-ids.xml"
// Barème des points Google Play (plafond 2000 pts, multiples de 5 — voir twa/play-games/ACHIEVEMENTS.md) :
// 5 pts : découverte, paliers courants et séries par unité (lignée, gardien, ulti, effet, événement)
// 10 pts : jalons majeurs, gros cumuls et défis sérieux (victoire sous contrainte simple, gros exploits)
// 15 pts : défis d'endgame (Souverain du Vide, contraintes Acte IV, maîtrise extrême, longs cumuls)
// 20 pts : exploits ultimes (profondeur 8, Pureté absolue, Souverain prof. 5+, toutes les lignées)
const TIER_20 = new Set(["feat:depth8", "feat:win:purity", "feat:act4:depth5", "feat:win:alllineages"])
const TIER_15 = new Set([
  "feat:sovereign", "feat:kills250", "feat:minimal", "feat:thread", "feat:depth5",
  "feat:wins25", "feat:runs100", "feat:kills5000", "feat:allguardians", "feat:act3:nohit",
  "feat:win:banes5", "feat:act4:nojoker", "feat:act4:nobane", "feat:act4:solo",
])
const TIER_10 = new Set([
  "feat:victory", "feat:act4", "feat:massacre", "feat:kills150", "feat:untouched",
  "feat:trance", "feat:abyss", "feat:ram", "feat:puppeteer", "feat:veteran",
  "feat:exterminator", "feat:wins5", "feat:wins10", "feat:events20", "feat:ultis250",
  "feat:alchemist15", "feat:boss5", "feat:elite10", "feat:flawless10", "feat:cards12",
  "feat:void20", "feat:ram15", "feat:puppet10", "feat:gold1000", "feat:passives20",
  "feat:hull120", "feat:dmg5000", "feat:soak", "feat:fights30", "feat:marathon",
  "feat:ascetic", "feat:edge", "feat:sober", "feat:pure", "feat:deep", "feat:pristine",
  "feat:win:nojoker", "feat:win:nobane", "feat:win:nomutation", "feat:win:noshop",
  "feat:win:norest", "feat:win:passives3", "feat:boss:nohit", "feat:boss:fast",
  "feat:act:nohit", "feat:burst6", "feat:nuke400", "feat:streak3",
])
const pointsOf = (id) => (TIER_20.has(id) ? 20 : TIER_15.has(id) ? 15 : TIER_10.has(id) ? 10 : 5)
const base = process.argv[2] ?? "en-US"
const out = path.resolve(process.argv[3] ?? "twa/play-games/import.zip")
const [main, alt] = base.startsWith("fr") ? ["fr", "en"] : ["en", "fr"]
const altLocale = alt === "fr" ? "fr-FR" : "en-US"

const server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "error" })
const load = (f) => server.ssrLoadModule(f)
const { UNLOCKS } = await load("/src/game/meta.ts")
const { ALL_ASPECTS } = await load("/src/game/types.ts")
const { ASPECT_ART, ASPECT_GLYPHS } = await load("/src/gfx/aspectArt.ts")
const { effectIconCells } = await load("/src/gfx/effectIcons.ts")
const sprites = await load("/src/gfx/sprites.ts")
const GLYPHS = { ...sprites.ITEM_ART, ...sprites.AUTO_ART, ...sprites.GLYPHS }

const resource = (id) => `ach_${id.replace(/[^A-Za-z0-9]/g, "_")}`
const iconFile = (id) => `${id.replace(/[^A-Za-z0-9]/g, "_")}.png`
const published = new Set([...fs.readFileSync(IDS, "utf8").matchAll(/name="(ach_[^"]+)"[^>]*>(?!TODO)/g)].map((m) => m[1]))
const missing = UNLOCKS.filter((u) => !published.has(resource(u.id)))

const INK = [7, 7, 11]
const PAPER = [233, 229, 217]
const hsl = (h, s, l) => {
  const f = (n) => {
    const k = (n + h / 30) % 12
    return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
  }
  return [f(0), f(8), f(4)]
}
const HUE = { feat: 45, challenge: 0, guardian: 280, effect: 190, event: 130, ulti: 320, lineage: 45 }

const GLYPH = {
  "feat:act2": ["door", 2], "feat:act4": ["door", 4], "feat:sovereign": ["trophy", 4],
  "feat:kills150": ["skull", 3], "feat:kills250": ["skull", 4], "feat:kills250total": ["skull", 1, 200], "feat:kills5000": ["skull", 5, 0],
  "feat:boss3": ["fang", 3], "feat:boss5": ["fang", 5], "feat:elite6": ["strike", 2], "feat:elite10": ["strike", 3],
  "feat:flawless10": ["ghost", 2], "feat:cards12": ["deck", 3], "feat:void20": ["veiled", 3], "feat:ram15": ["boom", 2], "feat:puppet10": ["link", 2],
  "feat:gold600": ["gold", 2], "feat:gold1000": ["gold", 3], "feat:passives15": ["lantern", 1], "feat:passives20": ["lantern", 2],
  "feat:alchemist15": ["drop", 3], "feat:deck40": ["book", 1], "feat:minimal": ["deck", 1, 190], "feat:pristine": ["heart", 3], "feat:thread": ["heart", 1, 0],
  "feat:hull80": ["guard", 1], "feat:hull120": ["guard", 2], "feat:dmg2000": ["fire", 1], "feat:dmg5000": ["fire", 2], "feat:soak": ["dmg", 1],
  "feat:fights20": ["flag", 1], "feat:fights30": ["flag", 2], "feat:marathon": ["boot", 1], "feat:duo": ["dna", 2], "feat:trio": ["dna", 3],
  "feat:depth5": ["corruption", 2], "feat:depth8": ["corruption", 3], "feat:runs10": ["calendar", 1], "feat:runs100": ["calendar", 2],
  "feat:wins5": ["trophy", 1, 30], "feat:wins10": ["trophy", 2, 190], "feat:wins25": ["trophy", 3, 280], "feat:allguardians": ["fang", 4, 280],
  "feat:act:nohit": ["heart", 1], "feat:act3:nohit": ["heart", 3, 330], "feat:act:nojoker": ["reset", 1], "feat:win:nojoker": ["reset", 2], "feat:act4:nojoker": ["reset", 4],
  "feat:act2:nobane": ["dna", 1, 130], "feat:win:nobane": ["dna", 2, 130], "feat:act4:nobane": ["dna", 4, 190], "feat:act2:nomutation": ["cell", 1], "feat:win:nomutation": ["cell", 2],
  "feat:win:banes5": ["curse", 5, 100], "feat:win:purity": ["crystal", 3, 190], "feat:boss:nohit": ["fang", 1, 330], "feat:boss:fast": ["fang", 2, 190], "feat:blitz": ["power", 1],
  "feat:burst4": ["skull", 2, 30], "feat:burst6": ["skull", 5, 330], "feat:nuke150": ["boom", 1, 30], "feat:nuke400": ["boom", 2, 330], "feat:win:noshop": ["bag", 1],
  "feat:win:norest": ["moon", 1, 230], "feat:win:passives3": ["lantern", 3, 0], "feat:streak3": ["trophy", 3, 0], "feat:act4:solo": ["trophy", 4, 330], "feat:act4:depth5": ["corruption", 4, 280],
  "feat:win:alllineages": ["spark", 5, 280], "feat:ultis250": ["spark", 3],
  "feat:guardian:cores": ["core"], "feat:guardian:mirror": ["clone"], "feat:guardian:back": ["aegis"], "feat:guardian:cataclysm": ["mine"], "feat:guardian:devourer": ["bramble"],
  "feat:guardian:clockmaker": ["gear"], "feat:guardian:swarm": ["drone"], "feat:guardian:runekeeper": ["totem"], "feat:guardian:tyrant": ["golem"], "feat:guardian:collector": ["grapple"],
  "feat:guardian:lighthouse": ["relay"], "feat:guardian:twins": ["shade"], "feat:guardian:abyss": ["singularity"],
  "feat:event:altar": ["totem", 1], "feat:event:pool": ["drop", 1], "feat:event:hermit": ["eye", 1], "feat:event:merchant": ["gold", 1, 130], "feat:event:dice": ["die", 1],
  "feat:event:oracle": ["eye", 2, 280], "feat:event:surgeon": ["mender", 1], "feat:event:engraver": ["book", 2, 130], "feat:event:rift": ["singularity", 1], "feat:event:throne": ["flag", 3, 280],
  "feat:event:arcade": ["play", 1], "feat:events10": ["globe", 1], "feat:events20": ["globe", 2],
}
const FX_HUE = { push: 190, pull: 270, burn: 20, fracture: 60, bleed: 350, chill: 200, acid: 95, stun: 50, summon: 160, photon: 300, planet: 230, antimatter: 280 }
const TIERS = { win: 1, act3: 3, act4: 4, ulti: 5 }

const double = (g) => {
  const w = Math.max(...g.map((r) => r.length))
  const at = (x, y) => (g[y]?.[x] && g[y][x] !== "." ? g[y][x] : ".")
  const rows = []
  for (let y = 0; y < g.length; y++) {
    let a = ""
    let b = ""
    for (let x = 0; x < w; x++) {
      const [p, u, r, d, l] = [at(x, y), at(x, y - 1), at(x + 1, y), at(x, y + 1), at(x - 1, y)]
      a += l === u && l !== d && u !== r ? u : p
      a += u === r && u !== l && r !== d ? r : p
      b += d === l && d !== r && l !== u ? l : p
      b += r === d && r !== u && d !== l ? d : p
    }
    rows.push(a, b)
  }
  return rows
}

function shade(rows) {
  const on = (x, y) => !!rows[y]?.[x] && rows[y][x] !== "."
  const cells = []
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === ".") return
      const lit = !on(x, y - 1)
      const low = !on(x, y + 1)
      cells.push({ x, y, c: ch === "a" ? "accent" : lit && !low ? "paper" : low && !lit ? "dim" : "accent" })
    }),
  )
  return cells
}

const ART_INK = { P: "paper", A: "accent", D: "dim", S: "shadow", K: "ink" }
const artCells = (rows) => rows.flatMap((r, y) => [...r].map((ch, x) => ({ x, y, c: ART_INK[ch] })).filter((k) => k.c))
const twoTone = (rows) => rows.flatMap((r, y) => [...r].map((ch, x) => ({ x, y, c: ch === "#" ? "paper" : ch === "a" ? "accent" : null })).filter((k) => k.c))

function design(u) {
  const [, kind, name] = u.id.split(":")
  if (ALL_ASPECTS.includes(name) && TIERS[kind]) {
    const hue = (ALL_ASPECTS.indexOf(name) * 360) / ALL_ASPECTS.length
    return { cells: ASPECT_ART[name] ? artCells(ASPECT_ART[name]) : shade(double(ASPECT_GLYPHS[name])), hue, pips: TIERS[kind], frame: kind }
  }
  if (kind === "fx") return { cells: effectIconCells(5, "neutral", [name], undefined, 14, 3, 0), hue: FX_HUE[name] ?? HUE.effect, pips: 0, frame: "fx" }
  const m = GLYPH[u.id]
  if (!m || !GLYPHS[m[0]]) throw new Error(`no icon for ${u.id}`)
  const g = GLYPHS[m[0]]
  return { cells: g.length >= 9 ? twoTone(g) : shade(double(g)), hue: m[2] ?? HUE[u.group ?? "feat"], pips: m[1] ?? 0, frame: u.group ?? "feat" }
}

function render(u) {
  const { cells, hue, pips, frame } = design(u)
  const png = new PNG({ width: 512, height: 512 })
  const accent = hsl(hue, 0.9, 0.6)
  const tone = { paper: PAPER, accent, dim: hsl(hue, 0.65, 0.3), shadow: hsl(hue, 0.35, 0.16), ink: INK }
  const rect = (x0, y0, w, h, c) => {
    for (let y = Math.max(0, y0); y < Math.min(512, y0 + h); y++) for (let x = Math.max(0, x0); x < Math.min(512, x0 + w); x++) png.data.set([...c, 255], (y * 512 + x) * 4)
  }
  rect(0, 0, 512, 512, INK)
  const border = (m, t, c) => {
    rect(m, m, 512 - 2 * m, t, c)
    rect(m, 512 - m - t, 512 - 2 * m, t, c)
    rect(m, m, t, 512 - 2 * m, c)
    rect(512 - m - t, m, t, 512 - 2 * m, c)
  }
  border(24, 12, accent)
  if (frame === "act4" || frame === "challenge") border(44, 6, tone.dim)
  if (frame === "ulti") for (const [x, y] of [[24, 24], [448, 24], [24, 448], [448, 448]]) rect(x, y, 40, 40, accent)
  if (frame === "guardian") for (const [x, y] of [[24, 24], [448, 24], [24, 448], [448, 448]]) rect(x, y, 40, 40, tone.dim)
  const xs = cells.map((c) => c.x)
  const ys = cells.map((c) => c.y)
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs) + 1, Math.min(...ys), Math.max(...ys) + 1]
  const px = Math.floor(300 / Math.max(x1 - x0, y1 - y0))
  const ox = Math.round(256 - ((x1 - x0) * px) / 2)
  const oy = Math.round((pips ? 236 : 256) - ((y1 - y0) * px) / 2)
  for (const c of cells) rect(ox + (c.x - x0) * px, oy + (c.y - y0) * px, px, px, tone[c.c])
  for (let i = 0; i < pips; i++) rect(256 - (pips * 32 - 12) / 2 + i * 32, 424, 20, 20, i < 4 ? accent : PAPER)
  return PNG.sync.write(png)
}

const tmp = fs.mkdtempSync(path.join(process.env.TMPDIR ?? "/tmp", "rk-ach-"))
const seen = new Map()
const meta = []
const loc = []
const maps = []
const first = [...published].length + 1
missing.forEach((u, i) => {
  const file = iconFile(u.id)
  const data = render(u)
  const hash = data.toString("base64")
  if (seen.has(hash)) throw new Error(`same icon: ${seen.get(hash)} and ${u.id}`)
  seen.set(hash, u.id)
  fs.writeFileSync(path.join(ICONS, file), data)
  fs.writeFileSync(path.join(tmp, file), data)
  for (const v of [u.name[main], u.cond[main], u.name[alt], u.cond[alt]]) if (/[,\n]/.test(v)) throw new Error(`comma in ${u.id}`)
  const pts = pointsOf(u.id)
  meta.push([u.name[main], u.cond[main], "False", "", "Revealed", pts, first + i].join(","))
  loc.push([u.name[main], u.name[alt], u.cond[alt], altLocale].join(","))
  maps.push([u.name[main], file].join(","))
})
fs.writeFileSync(path.join(tmp, "AchievementsMetadata.csv"), meta.join("\n") + "\n")
fs.writeFileSync(path.join(tmp, "AchievementsLocalizations.csv"), loc.join("\n") + "\n")
fs.writeFileSync(path.join(tmp, "AchievementsIconsMappings.csv"), maps.join("\n") + "\n")
fs.rmSync(out, { force: true })
execFileSync("zip", ["-q", "-X", "-j", out, ...fs.readdirSync(tmp).map((f) => path.join(tmp, f))])
fs.rmSync(tmp, { recursive: true })

const doc = fs.readFileSync(DOC, "utf8").trimEnd().split("\n")
const known = new Set(doc.map((l) => l.match(/^\| \d+ \| `([^`]+)`/)?.[1]).filter(Boolean))
missing.forEach((u, i) => {
  if (!known.has(u.id)) doc.push(`| ${first + i} | \`${u.id}\` | \`${resource(u.id)}\` | ${u.name.fr} | ${u.cond.fr} | ${u.name.en} | ${u.cond.en} | ${pointsOf(u.id)} | \`${iconFile(u.id)}\` |`)
})
fs.writeFileSync(DOC, doc.join("\n") + "\n")
await server.close()
const totalPts = missing.reduce((s, u) => s + pointsOf(u.id), 0)
console.log(`${missing.length} achievements, ${totalPts} points -> ${out}`)
process.exit(0)
