import { Container, Filter, GlProgram, Graphics } from "pixi.js"
import { audio } from "../engine/audio"
import { getLang } from "../engine/i18n"
import { G, W } from "../engine/services"
import { sceneFrame } from "../engine/pixi"
import { txt } from "./kit"
import { palette } from "../gfx/palette"

let layer: Container | null = null
let scan: Filter | null = null
let scanOn = false
let scanStrength = 0
let scanSticky = false

const SCAN_FRAGMENT = `in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform highp vec4 uInputSize;
uniform float uTime;
uniform float uStrength;
uniform vec3 uColor;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  float s = uStrength;
  float t = uTime;
  vec2 px = vTextureCoord * uInputSize.xy;
  float h = uInputSize.y;
  float sweep = fract(t * 0.55) * (h + 160.0) - 80.0;
  float dy = px.y - sweep;
  float near = exp(-abs(dy) / 28.0);
  float jit = (hash(vec2(floor(px.y / 3.0), floor(t * 30.0))) - 0.5) * 10.0 * near * s;
  vec2 uv = (px + vec2(jit, 0.0)) * uInputSize.zw;
  vec4 c = texture(uTexture, uv);
  vec3 base = c.a > 0.0 ? c.rgb / max(c.a, 0.001) : vec3(0.0);
  float line = mod(floor(px.y), 3.0) < 1.0 ? 0.82 : 1.0;
  base *= mix(1.0, line, s);
  vec2 blk = floor(px / 10.0);
  float flick = step(0.985, hash(blk + floor(t * 12.0))) * s;
  base = mix(base, uColor * (0.5 + dot(base, vec3(0.33))), flick * 0.8);
  float band = exp(-abs(dy) / 3.0);
  float trail = dy < 0.0 ? exp(dy / 60.0) * 0.18 : 0.0;
  float glow = (band * 0.9 + trail) * s;
  float a = max(c.a, glow * 0.7 + flick * 0.4);
  vec3 outc = base * c.a + uColor * glow + uColor * flick * 0.3 * (1.0 - c.a);
  finalColor = vec4(outc, a);
}`

let ghostF: Filter | null = null
let ghostOn = false
let ghostSticky = false
let ghostStrength = 0

const GHOST_FRAGMENT = `in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform highp vec4 uInputSize;
uniform float uTime;
uniform float uStrength;
float lum(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
void main(){
  float s = uStrength;
  float t = uTime;
  vec2 px = vTextureCoord * uInputSize.xy;
  vec4 c = texture(uTexture, vTextureCoord);
  float acc = 0.0;
  float wsum = 0.0;
  for (int i = 0; i < 12; i++) {
    float a = float(i) * 0.5236 + t * 0.25;
    for (int r = 1; r <= 3; r++) {
      float fr = float(r);
      float rad = fr * 4.5 * (1.0 + 0.2 * sin(t * 1.7 + float(i) * 1.3));
      vec2 o = vec2(cos(a), sin(a)) * rad + vec2(sin(t * 0.9 + px.y * 0.03) * 2.0, -fr * 2.5);
      vec4 sm = texture(uTexture, (px + o) * uInputSize.zw);
      float l = sm.a > 0.0 ? lum(sm.rgb / max(sm.a, 0.001)) * sm.a : 0.0;
      float w = 1.0 / fr;
      acc += smoothstep(0.5, 0.95, l) * w;
      wsum += w;
    }
  }
  float g = acc / wsum;
  float flick = 0.82 + 0.12 * sin(t * 2.3) + 0.06 * sin(t * 13.0 + px.y * 0.02);
  vec3 base = c.a > 0.0 ? c.rgb / max(c.a, 0.001) : vec3(0.0);
  float L = lum(base);
  base = mix(base, vec3(L) * vec3(0.9, 0.97, 1.06), 0.45 * s);
  float glow = g * flick * s;
  vec3 tint = vec3(0.75, 0.88, 1.0);
  vec3 outc = base * c.a + tint * glow * 0.85 * (1.0 - c.a * L * 0.7);
  float a = max(c.a, clamp(glow * 0.75, 0.0, 1.0));
  finalColor = vec4(outc, a);
}`

export function setGhostFx(on: boolean): void {
  fxLayer()
  ghostSticky = on
}

function tickGhost(now: number): void {
  ghostStrength += ((ghostSticky ? 1 : 0) - ghostStrength) * 0.04
  if (!ghostSticky && ghostStrength < 0.02) {
    ghostStrength = 0
    if (ghostOn) {
      G.scenes.filters = ((G.scenes.filters as unknown as Filter[] | null) ?? []).filter((f) => f !== ghostF)
      ghostOn = false
    }
    return
  }
  if (!ghostF) {
    try {
      ghostF = new Filter({
        glProgram: new GlProgram({ vertex: PRISM_VERTEX, fragment: GHOST_FRAGMENT, name: "ghost" }),
        resources: { ghostUniforms: { uTime: { value: 0, type: "f32" }, uStrength: { value: 0, type: "f32" } } },
      })
    } catch {
      return
    }
  }
  if (!ghostOn) {
    G.scenes.filters = [...((G.scenes.filters as unknown as Filter[] | null) ?? []), ghostF]
    ghostOn = true
  }
  const u = ghostF.resources.ghostUniforms.uniforms
  u.uTime = now / 1000
  u.uStrength = ghostStrength
}

let wave: Filter | null = null
let waveOn = false
let waveStrength = 0
let waveUntil = 0
let waveKind = 0

const WAVE_FRAGMENT = `in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform highp vec4 uInputSize;
uniform float uTime;
uniform float uStrength;
uniform float uKind;
void main(){
  float s = uStrength;
  float t = uTime;
  vec2 px = vTextureCoord * uInputSize.xy;
  vec2 ctr = uInputSize.xy * 0.5;
  vec2 d = px - ctr;
  float r = length(d);
  vec2 coolant = vec2(sin(px.y * 0.045 + t * 3.0) * 7.0 + sin(px.y * 0.013 - t * 1.4) * 4.0, sin(px.x * 0.03 + t * 2.2) * 2.5);
  float ang = sin(t * 0.9) * 0.0009 * r;
  vec2 swirl = vec2(cos(ang) * d.x - sin(ang) * d.y, sin(ang) * d.x + cos(ang) * d.y) - d + vec2(sin(px.y * 0.02 + t * 1.7), cos(px.x * 0.02 + t * 1.3)) * 6.0;
  vec2 off = mix(coolant, swirl, uKind) * s;
  vec2 uv = (px + off) * uInputSize.zw;
  vec4 c = texture(uTexture, uv);
  vec2 ghost = vec2(sin(t * 1.1), cos(t * 0.8)) * 9.0 * s * uKind;
  vec4 g = texture(uTexture, (px + off + ghost) * uInputSize.zw);
  c = mix(c, max(c, g * 0.6), uKind * s);
  vec3 col = c.rgb;
  vec3 waterTint = col * vec3(0.75, 0.95, 1.2) + vec3(0.0, 0.02, 0.05) * c.a;
  float h = t * 0.6;
  vec3 tripTint = vec3(col.r * (0.8 + 0.3 * sin(h)), col.g * (0.8 + 0.3 * sin(h + 2.1)), col.b * (0.8 + 0.3 * sin(h + 4.2)));
  col = mix(col, mix(waterTint, tripTint, uKind), s * 0.8);
  finalColor = vec4(col, c.a);
}`

export type WaveCtx = "coolant" | "trade" | "oracle" | "rift" | "graft" | "corrupt"

const WAVE_WORDS: Record<WaveCtx, Record<"fr" | "en", string[]>> = {
  coolant: {
    fr: ["Glou glou...", "Tout est flou", "Ça tangue", "Blub", "Du caloporteur dans les capteurs", "Ça ondule...", "Pschhh", "Respire...", "Mal de l'espace", "Tout flotte"],
    en: ["Glug glug...", "All blurry", "It sways", "Blub", "Coolant in my sensors", "Rippling...", "Pssshh", "Breathe...", "Space-sick", "Everything floats"],
  },
  trade: {
    fr: ["Marché conclu ?", "J'ai vendu quoi ?", "Il sourit trop", "Les pièces fondent", "Ça tourne...", "Signé où ?", "Mon âme... ?"],
    en: ["Deal?", "What did I sell?", "He smiles too much", "The coins melt", "Spinning...", "Signed where?", "My soul...?"],
  },
  oracle: {
    fr: ["Je vois... tout", "Trop de futurs", "Chut...", "Qui parle ?", "Le temps se plie", "Ses yeux !", "Déjà vu"],
    en: ["I see... everything", "Too many futures", "Hush...", "Who's talking?", "Time folds", "Those eyes!", "Déjà vu"],
  },
  rift: {
    fr: ["Où suis-je ?", "Haut = bas ?", "Ça m'aspire", "Le vide chuchote", "Mes mains...", "Tout s'étire", "Trop loin"],
    en: ["Where am I?", "Up = down?", "It pulls me in", "The void whispers", "My hands...", "Everything stretches", "Too far"],
  },
  graft: {
    fr: ["C'est mon bras ?", "Ça pousse...", "Pierre et chair", "Ça gratte", "Je me sens... autre", "Ça bouge tout seul"],
    en: ["Is that my arm?", "It grows...", "Stone and flesh", "It itches", "I feel... different", "It moves by itself"],
  },
  corrupt: {
    fr: ["Ça grouille", "Ma tête...", "Les couleurs mentent", "Qu'est-ce que...", "Ça contamine", "Pas net", "Bzzz"],
    en: ["It crawls", "My head...", "Colors lie", "What the...", "Spreading", "Not right", "Bzzz"],
  },
}

export function wavePulse(kind: "coolant" | "trip", ms: number, ctx?: WaveCtx): void {
  fxLayer()
  audio.confusion(kind, ms)
  if (ctx) floatWords(WAVE_WORDS[ctx][getLang() === "fr" ? "fr" : "en"], ms, Math.max(3, Math.min(6, Math.round(ms / 700))))
  waveKind = kind === "trip" ? 1 : 0
  waveUntil = Math.max(waveUntil, performance.now() + ms)
}

function tickWave(now: number): void {
  const on = now < waveUntil
  waveStrength += ((on ? 1 : 0) - waveStrength) * 0.06
  if (!on && waveStrength < 0.02) {
    waveStrength = 0
    if (waveOn) {
      G.scenes.filters = ((G.scenes.filters as unknown as Filter[] | null) ?? []).filter((f) => f !== wave)
      waveOn = false
    }
    return
  }
  if (!wave) {
    try {
      wave = new Filter({
        glProgram: new GlProgram({ vertex: PRISM_VERTEX, fragment: WAVE_FRAGMENT, name: "wave" }),
        resources: { waveUniforms: { uTime: { value: 0, type: "f32" }, uStrength: { value: 0, type: "f32" }, uKind: { value: 0, type: "f32" } } },
      })
    } catch {
      return
    }
  }
  if (!waveOn) {
    G.scenes.filters = [wave, ...((G.scenes.filters as unknown as Filter[] | null) ?? [])]
    waveOn = true
  }
  const u = wave.resources.waveUniforms.uniforms
  u.uTime = now / 1000
  u.uStrength = waveStrength
  u.uKind = waveKind
}

let prism: Filter | null = null
let prismOn = false
let strength = 0

const PRISM_VERTEX = `in vec2 aPosition;
out vec2 vTextureCoord;
uniform vec4 uInputSize;
uniform vec4 uOutputFrame;
uniform vec4 uOutputTexture;
vec4 filterVertexPosition(void){
  vec2 position = aPosition * uOutputFrame.zw + uOutputFrame.xy;
  position.x = position.x * (2.0 / uOutputTexture.x) - 1.0;
  position.y = position.y * (2.0*uOutputTexture.z / uOutputTexture.y) - uOutputTexture.z;
  return vec4(position, 0.0, 1.0);
}
vec2 filterTextureCoord(void){ return aPosition * (uOutputFrame.zw * uInputSize.zw); }
void main(void){ gl_Position = filterVertexPosition(); vTextureCoord = filterTextureCoord(); }`

const PRISM_FRAGMENT = `in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform highp vec4 uInputSize;
uniform float uTime;
uniform float uStrength;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 hsv(float h, float s, float v){
  vec3 k = clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
  return v * mix(vec3(1.0), k, s);
}
void main(){
  float s = uStrength;
  float t = uTime;
  vec2 px = vTextureCoord * uInputSize.xy;
  vec2 warp = vec2(sin(px.y * 0.021 + t * 2.3), cos(px.x * 0.018 + t * 1.9)) * 0.7 * s;
  vec2 uv = (px + warp) * uInputSize.zw;
  float ab = 2.0 * s * uInputSize.z;
  vec4 c = texture(uTexture, uv);
  float cr = texture(uTexture, uv + vec2(ab, 0.0)).r;
  float cb = texture(uTexture, uv - vec2(ab, 0.0)).b;
  vec3 base = c.a > 0.0 ? vec3(cr, c.g, cb) / max(c.a, 0.001) : vec3(0.0);
  float lum = dot(base, vec3(0.299, 0.587, 0.114));
  float hue = fract(px.x * 0.0011 + px.y * 0.0017 - t * 0.22 + sin(px.y * 0.009 + t * 1.3) * 0.08 + sin(px.x * 0.013 - t) * 0.05);
  vec3 rb = hsv(hue, 0.8, 1.0);
  vec3 col = mix(base, base * 0.45 + rb * (0.25 + lum * 0.95), 0.6 * s);
  float d = fract((px.x * 0.7 + px.y) * 0.0032 - t * 0.33);
  float streak = smoothstep(0.0, 0.015, d) * (1.0 - smoothstep(0.015, 0.05, d));
  vec3 prismc = hsv(fract(hue + 0.5), 0.35, 1.0);
  col += prismc * streak * (0.25 + lum) * 0.55 * s;
  float glow = (0.05 + 0.05 * sin(px.y * 0.02 + t * 2.0)) * s;
  float unit = max(1.0, uInputSize.y / 900.0);
  float cs2 = 34.0 * unit;
  vec2 drift = vec2(sin(t * 0.7) * 6.0 * unit, t * 34.0 * unit);
  vec2 cell = floor((px + drift) / cs2);
  float r = hash(cell);
  vec2 center = (cell + vec2(0.2 + 0.6 * hash(cell + 3.1), 0.2 + 0.6 * hash(cell + 7.7))) * cs2 - drift;
  float tw = pow(max(0.0, sin(t * 2.2 + r * 6.283)), 3.0);
  vec2 dp = abs(px - center) / unit;
  float core = smoothstep(2.4, 0.0, length(dp));
  float cross = smoothstep(0.9, 0.0, min(dp.x, dp.y)) * smoothstep(7.0, 0.0, max(dp.x, dp.y));
  float halo = smoothstep(5.0, 0.0, length(dp)) * 0.25;
  float spark = r > 0.9 ? tw * clamp(core + cross + halo, 0.0, 1.0) * 1.8 : 0.0;
  vec3 sparkc = mix(vec3(1.0), hsv(r, 0.5, 1.0), 0.5);
  float a = max(c.a, max(glow, spark * s));
  vec3 outc = col * c.a + rb * glow * (1.0 - c.a) + sparkc * spark * s;
  finalColor = vec4(outc, a);
}`
let rainbowUntil = 0
let rainbowSticky = false
let rainbowLevel = 1
let ticking = false

interface Particle {
  g: Graphics
  vx: number
  vy: number
  life: number
  max: number
  wobble: number
}

const particles: Particle[] = []
const flashes: { g: Graphics; t0: number; ms: number; a: number }[] = []

const words: { c: Container; t0: number; ms: number; rot: number; y: number; seed: number }[] = []

const GROSS: Record<"fr" | "en", string[]> = {
  fr: ["hmm...", "Beurk", "Pas très bon...", "(vomit)", "Blurp", "Ça se mange ?", "Gloups", "Hic !", "Ugh", "C'était vivant ?", "Ça gigote...", "*glou glou*", "Bwerk", "Ça pique la langue", "Encore ?", "Mmmh... non.", "(rot)", "Ça a un goût de pixel", "Hmpf", "Pouah !"],
  en: ["hmm...", "Yuck", "Not great...", "(vomits)", "Blurp", "Is this edible?", "Gulp", "Hic!", "Ugh", "Was it alive?", "It wiggles...", "*glug glug*", "Bleh", "It stings", "More?", "Mmmh... no.", "(burp)", "Tastes like pixels", "Hmpf", "Eww!"],
}

export function grossWords(lang: "fr" | "en", ms = 3800): void {
  floatWords(GROSS[lang], ms, 7 + Math.floor(Math.random() * 4))
}

export function floatWords(list: string[], ms = 3800, n = 5): void {
  const l = fxLayer()
  const pool = [...list].sort(() => Math.random() - 0.5)
  const now = performance.now()
  for (let i = 0; i < n; i++) {
    const big = Math.random() < 0.3
    const t = txt(pool[i % pool.length], { size: big ? 28 : 18 + Math.floor(Math.random() * 7), wrap: W - 40, align: "center", title: Math.random() < 0.5, ax: 0.5, ay: 0.5, color: Math.random() < 0.4 ? palette.accent : 0xf2efe6 })
    const hw = Math.min(W / 2 - 10, (t.width * 1.25) / 2 + 8)
    const x = hw + Math.random() * Math.max(0, W - 2 * hw)
    const y = G.H * (0.12 + Math.random() * 0.76)
    t.position.set(x, y)
    t.visible = false
    l.addChild(t)
    words.push({ c: t, t0: now + i * (ms / (n + 2)) + Math.random() * 120, ms: 1300 + Math.random() * 700, rot: (Math.random() - 0.5) * 0.5, y, seed: Math.random() * 10 })
  }
}

function fxLayer(): Container {
  if (!layer || layer.destroyed) {
    layer = new Container()
    layer.eventMode = "none"
    G.world.addChild(layer)
  }
  if (layer.parent && layer.parent.children[layer.parent.children.length - 1] !== layer) layer.parent.addChild(layer)
  ensureTicker()
  return layer
}

function ensureTicker(): void {
  if (ticking) return
  ticking = true
  let last = performance.now()
  G.app.ticker.add(() => {
    const now = performance.now()
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    for (const f of [...flashes]) {
      const k = (now - f.t0) / f.ms
      if (k >= 1 || f.g.destroyed) {
        if (!f.g.destroyed) f.g.destroy()
        flashes.splice(flashes.indexOf(f), 1)
      } else f.g.alpha = f.a * (1 - k) * (1 - k)
    }
    for (const p of [...particles]) {
      p.life += dt
      if (p.life >= p.max || p.g.destroyed) {
        if (!p.g.destroyed) p.g.destroy()
        particles.splice(particles.indexOf(p), 1)
        continue
      }
      p.g.x += (p.vx + Math.sin(p.life * 9 + p.wobble) * 12) * dt
      p.g.y += p.vy * dt
      const k = p.life / p.max
      p.g.alpha = k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8
      p.g.scale.set(1 + k * 0.3)
    }
    for (const w of [...words]) {
      const k = (now - w.t0) / w.ms
      if (w.c.destroyed || k >= 1) {
        if (!w.c.destroyed) w.c.destroy()
        words.splice(words.indexOf(w), 1)
        continue
      }
      if (k < 0) {
        w.c.visible = false
        continue
      }
      w.c.visible = true
      const pop = k < 0.12 ? (k / 0.12) * 1.25 : k < 0.2 ? 1.25 - ((k - 0.12) / 0.08) * 0.25 : 1 + Math.sin(now / 90 + w.seed) * 0.04
      w.c.scale.set(pop)
      w.c.rotation = w.rot + Math.sin(now / 160 + w.seed) * 0.08
      w.c.y = w.y - k * 18
      w.c.alpha = k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1
    }
    tickRainbow(now)
    tickScan(now)
    tickWave(now)
    tickGhost(now)
    const any = prismOn || scanOn || waveOn || ghostOn
    if (any && G.scenes.filterArea !== sceneFrame) G.scenes.filterArea = sceneFrame
    else if (!any && G.scenes.filterArea) G.scenes.filterArea = undefined as unknown as typeof G.scenes.filterArea
  })
}

function tickScan(now: number): void {
  scanStrength += ((scanSticky ? 1 : 0) - scanStrength) * 0.12
  if (!scanSticky && scanStrength < 0.02) {
    scanStrength = 0
    if (scanOn) {
      G.scenes.filters = ((G.scenes.filters as unknown as Filter[] | null) ?? []).filter((f) => f !== scan)
      scanOn = false
    }
    return
  }
  if (!scan) {
    try {
      scan = new Filter({
        glProgram: new GlProgram({ vertex: PRISM_VERTEX, fragment: SCAN_FRAGMENT, name: "scan" }),
        resources: { scanUniforms: { uTime: { value: 0, type: "f32" }, uStrength: { value: 0, type: "f32" }, uColor: { value: new Float32Array([1, 0.3, 0.6]), type: "vec3<f32>" } } },
      })
    } catch {
      return
    }
  }
  if (!scanOn) {
    G.scenes.filters = [...((G.scenes.filters as unknown as Filter[] | null) ?? []), scan]
    scanOn = true
  }
  const u = scan.resources.scanUniforms.uniforms
  u.uTime = now / 1000
  u.uStrength = scanStrength
  const a = palette.accent
  ;(u.uColor as Float32Array).set([((a >> 16) & 255) / 255, ((a >> 8) & 255) / 255, (a & 255) / 255])
}

export function setScan(on: boolean): void {
  fxLayer()
  scanSticky = on
}

function tickRainbow(now: number): void {
  const on = rainbowSticky || now < rainbowUntil
  const goal = now < rainbowUntil ? 1 : rainbowSticky ? rainbowLevel : 0
  strength += (goal - strength) * 0.08
  if (!on && strength < 0.02) {
    strength = 0
    if (prismOn) {
      G.scenes.filters = ((G.scenes.filters as unknown as Filter[] | null) ?? []).filter((f) => f !== prism)
      prismOn = false
    }
    return
  }
  if (!prism) {
    try {
      prism = new Filter({
        glProgram: new GlProgram({ vertex: PRISM_VERTEX, fragment: PRISM_FRAGMENT, name: "prism" }),
        resources: { prismUniforms: { uTime: { value: 0, type: "f32" }, uStrength: { value: 0, type: "f32" } } },
      })
    } catch {
      return
    }
  }
  if (!prismOn) {
    G.scenes.filters = [...((G.scenes.filters as unknown as Filter[] | null) ?? []), prism]
    prismOn = true
  }
  const u = prism.resources.prismUniforms.uniforms
  u.uTime = now / 1000
  u.uStrength = strength
}

export function screenFlash(color: number, alpha = 0.35, ms = 380): void {
  const l = fxLayer()
  const g = new Graphics()
  g.rect(-200, -200, W + 400, G.H + 400).fill({ color })
  g.alpha = alpha
  l.addChild(g)
  flashes.push({ g, t0: performance.now(), ms, a: alpha })
}

function spawn(g: Graphics, x: number, y: number, vx: number, vy: number, max: number): void {
  g.position.set(x, y)
  g.alpha = 0
  fxLayer().addChild(g)
  particles.push({ g, vx, vy, life: 0, max, wobble: Math.random() * 6 })
}

export function damageFlash(amount: number): void {
  screenFlash(0xff2a2a, Math.min(0.5, 0.18 + amount / 30), 360)
}

export function healFx(amount: number): void {
  screenFlash(0x3cff78, Math.min(0.32, 0.12 + amount / 50), 450)
  const n = Math.min(18, 6 + amount)
  for (let i = 0; i < n; i++) {
    const s = 3 + Math.floor(Math.random() * 3)
    const g = new Graphics()
    g.rect(-s / 2, -s * 1.5, s, s * 3).fill({ color: 0x3cff78 })
    g.rect(-s * 1.5, -s / 2, s * 3, s).fill({ color: 0x3cff78 })
    spawn(g, 20 + Math.random() * (W - 40), G.H * (0.25 + Math.random() * 0.6), (Math.random() - 0.5) * 10, -30 - Math.random() * 40, 0.9 + Math.random() * 0.6)
  }
}

export function burnFx(amount: number): void {
  screenFlash(0xff8a1a, Math.min(0.38, 0.14 + amount / 30), 420)
  const n = Math.min(26, 10 + amount * 2)
  for (let i = 0; i < n; i++) {
    const left = i % 2 === 0
    const h = 10 + Math.random() * 18
    const w = h * 0.55
    const g = new Graphics()
    g.poly([0, -h, w / 2, 0, -w / 2, 0]).fill({ color: Math.random() < 0.5 ? 0xff8a1a : 0xffd23a })
    g.poly([0, -h * 0.55, w / 4, 0, -w / 4, 0]).fill({ color: 0xfff0a0 })
    const x = left ? Math.random() * 26 : W - Math.random() * 26
    spawn(g, x, G.H * (0.35 + Math.random() * 0.65), left ? 8 : -8, -60 - Math.random() * 60, 0.7 + Math.random() * 0.5)
  }
}

export function rainbowPulse(ms: number): void {
  fxLayer()
  rainbowUntil = Math.max(rainbowUntil, performance.now() + ms)
}

export function setRainbow(on: boolean, level = 1): void {
  fxLayer()
  rainbowSticky = on
  rainbowLevel = level
}
