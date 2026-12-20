import { defineConfig } from "vite"
import { VitePWA } from "vite-plugin-pwa"
import { execSync } from "node:child_process"
import { readFileSync } from "node:fs"

const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string }
const changelog = JSON.parse(readFileSync("changelog.json", "utf8")) as { version: string }[]
const sha = (process.env.VERCEL_GIT_COMMIT_SHA ?? (() => {
  try {
    return execSync("git rev-parse HEAD").toString().trim()
  } catch {
    return "dev"
  }
})()).slice(0, 7)
const BUILD = `${pkg.version}+${sha}`

const standalone = process.env.VITE_STANDALONE === "1"

export default defineConfig({
  base: standalone ? "./" : "/",
  define: { __BUILD__: JSON.stringify(BUILD), __STANDALONE__: JSON.stringify(standalone) },
  build: { target: "es2022", chunkSizeWarningLimit: 1500 },
  plugins: [
    {
      name: "build-version",
      generateBundle() {
        this.emitFile({ type: "asset", fileName: "version.json", source: JSON.stringify({ build: BUILD, version: pkg.version, changelog }) })
      },
    },
    VitePWA({
      disable: standalone,
      registerType: "autoUpdate",
      includeAssets: ["icons/*.png"],
      manifest: {
        id: "/",
        name: "RogueKill",
        lang: "fr",
        categories: ["games"],
        short_name: "RogueKill",
        description: "Roguelike deckbuilder tactique hexagonal, procédural, mobile.",
        theme_color: "#07070b",
        background_color: "#07070b",
        display: "fullscreen",
        orientation: "portrait",
        start_url: "/",
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,png,woff,woff2,svg}"],
        globIgnores: ["push/**"],
        navigateFallbackDenylist: [/^\/legal\//, /^\/\.well-known\//, /^\/api\//, /^\/push\//],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
  ],
})
