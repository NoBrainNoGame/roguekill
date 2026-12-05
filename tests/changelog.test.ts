import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { compareVersions, needsStore, pendingUpdates, type ChangeEntry } from "../src/engine/version"

const log = JSON.parse(readFileSync("changelog.json", "utf8")) as ChangeEntry[]
const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string }

describe("changelog", () => {
  it("starts with the package version", () => {
    expect(log[0].version).toBe(pkg.version)
  })
  it("is sorted newest first with unique versions", () => {
    for (let i = 1; i < log.length; i++) expect(compareVersions(log[i - 1].version, log[i].version)).toBeGreaterThan(0)
  })
  it("has text in both languages", () => {
    for (const e of log) {
      expect(e.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(e.fr.length).toBeGreaterThan(0)
      expect(e.en.length).toBe(e.fr.length)
    }
  })
  it("lists pending updates and Play Store needs", () => {
    const remote: ChangeEntry[] = [
      { version: "1.10.0", date: "2026-01-03", fr: ["c"], en: ["c"], store: 2 },
      { version: "1.9.0", date: "2026-01-02", fr: ["b"], en: ["b"] },
      { version: "1.2.0", date: "2026-01-01", fr: ["a"], en: ["a"] },
    ]
    const p = pendingUpdates(remote, "1.2.0")
    expect(p.map((e) => e.version)).toEqual(["1.10.0", "1.9.0"])
    expect(needsStore(p, 0)).toBe(false)
    expect(needsStore(p, 1)).toBe(true)
    expect(needsStore(p, 2)).toBe(false)
  })
})
