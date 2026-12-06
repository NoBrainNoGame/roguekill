import { PNG } from "pngjs"
import fs from "node:fs"

const INK = [7, 7, 11]
const PAPER = [233, 229, 217]
const ACC = [255, 79, 160]
const ART = [
  "................",
  "......####......",
  "....##....##....",
  "...#........#...",
  "..#..######..#..",
  "..#.########.#..",
  ".#.###aa#aa##.#.",
  ".#.###aa#aa##.#.",
  ".#.##########.#.",
  ".#..########..#.",
  "..#..#.##.#..#..",
  "..#..#.##.#..#..",
  "...#........#...",
  "....##....##....",
  "......####......",
  "................",
]

function make(size, mono = false) {
  const png = new PNG({ width: size, height: size })
  const cell = Math.floor(size / 16)
  const off = Math.floor((size - cell * 16) / 2)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4
      const ax = Math.floor((x - off) / cell)
      const ay = Math.floor((y - off) / cell)
      const ch = ART[ay]?.[ax] ?? "."
      if (mono) {
        png.data[i] = 255
        png.data[i + 1] = 255
        png.data[i + 2] = 255
        png.data[i + 3] = ch === "#" ? 255 : 0
      } else {
        const c = ch === "#" ? PAPER : ch === "a" ? ACC : INK
        png.data[i] = c[0]
        png.data[i + 1] = c[1]
        png.data[i + 2] = c[2]
        png.data[i + 3] = 255
      }
    }
  return PNG.sync.write(png)
}

fs.mkdirSync("public/icons", { recursive: true })
fs.writeFileSync("public/icons/icon-192.png", make(192))
fs.writeFileSync("public/icons/icon-512.png", make(512))
fs.writeFileSync("public/icons/icon-monochrome.png", make(512, true))
console.log("icons ok")
