import { it } from "vitest"
import { writeFileSync } from "node:fs"
import { PNG } from "pngjs"
import { heroPix } from "../src/gfx/sprites"

it("renders a hero sprite sheet", () => {
  const aspects = ["gravitics", "plasma", "refraction", "fission", "chrono", "psionics", "predation", "robotics"]
  const cell = 20
  const scale = 4
  const cols = 9
  const rows = 4
  const png = new PNG({ width: cols * cell * scale, height: rows * cell * scale })
  const pal: Record<number, number[]> = { 1: [7, 7, 11], 2: [233, 229, 217], 3: [80, 230, 220], 4: [20, 70, 70], 5: [34, 33, 42] }
  for (let i = 0; i < png.data.length; i += 4) png.data.set([12, 12, 18, 255], i)
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const p = heroPix(1000 + r * 31 + c * 7, [aspects[c], aspects[(c + 1 + r * 2) % 9]])
      for (let y = 0; y < p.h; y++)
        for (let x = 0; x < p.w; x++) {
          const v = p.get(x, y)
          if (!v) continue
          for (let dy = 0; dy < scale; dy++)
            for (let dx = 0; dx < scale; dx++) {
              const X = (c * cell + x + 1) * scale + dx
              const Y = (r * cell + y + 1) * scale + dy
              const i = (Y * png.width + X) * 4
              png.data.set([...pal[v], 255], i)
            }
        }
    }
  if (process.env.SHEET) writeFileSync(process.env.SHEET, PNG.sync.write(png))
})
