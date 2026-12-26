import { Filter, GlProgram } from "pixi.js"

const VERTEX = `in vec2 aPosition;
out vec2 vTextureCoord;
out vec2 vLocal;
out vec2 vPx;
out vec2 vSize;
uniform vec4 uInputSize;
uniform vec4 uOutputFrame;
uniform vec4 uOutputTexture;
vec4 filterVertexPosition(void){
  vec2 position = aPosition * uOutputFrame.zw + uOutputFrame.xy;
  position.x = position.x * (2.0 / uOutputTexture.x) - 1.0;
  position.y = position.y * (2.0*uOutputTexture.z / uOutputTexture.y) - uOutputTexture.z;
  return vec4(position, 0.0, 1.0);
}
void main(void){
  gl_Position = filterVertexPosition();
  vTextureCoord = aPosition * (uOutputFrame.zw * uInputSize.zw);
  vLocal = aPosition;
  vPx = aPosition * uOutputFrame.zw;
  vSize = uOutputFrame.zw;
}`

const FRAGMENT = `in vec2 vTextureCoord;
in vec2 vLocal;
in vec2 vPx;
in vec2 vSize;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform highp vec4 uInputSize;
uniform vec4 uA;
uniform vec4 uB;
uniform vec4 uC;
uniform vec4 uD;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec4 tap(vec2 px){ return texture(uTexture, px * uInputSize.zw); }
float A(vec2 px){ return tap(px).a; }
void main(){
  float burn = uA.x, chill = uA.y, bleed = uA.z, corrode = uA.w;
  float fracture = uB.x, stun = uB.y, snare = uB.z, lockon = uB.w;
  float hijack = uC.x, S = uC.y, t = uC.z, keep = uC.w;
  vec2 px = vTextureCoord * uInputSize.xy;
  vec2 art = floor(vPx / S);
  float ly = vLocal.y;

  vec2 off = vec2(0.0);
  off.x += burn * sin(art.y * 0.9 + t * 9.0) * 0.6 * S * (1.0 - ly) * (1.0 - 0.5 * keep);
  off.x += stun * sin(t * 7.0) * 1.2 * S;
  vec2 p = px + off;
  if (fracture > 0.0) {
    float side = step(0.0, sin(art.x * 0.35 + art.y * 0.8 + 1.7));
    p += vec2((side - 0.5) * S * fracture, 0.0);
  }
  vec4 c = tap(p);
  vec3 base = c.a > 0.0 ? c.rgb / c.a : vec3(0.0);
  float a = c.a;
  float L = dot(base, vec3(0.299, 0.587, 0.114));
  vec3 col = base;
  vec3 glowCol = vec3(0.0);
  float glowA = 0.0;

  if (burn > 0.0) {
    vec3 hot = mix(vec3(1.0, 0.9, 0.3), vec3(1.0, 0.3, 0.05), ly);
    float fl = 0.75 + 0.25 * sin(t * 13.0 + art.x);
    col = mix(col, hot * (0.5 + L), 0.5 * burn * fl * (1.0 - keep));
    col *= 1.0 + 0.15 * burn * keep * sin(t * 13.0 + art.x);
    float n = hash(vec2(art.x, floor(t * 10.0)));
    float rise = (2.0 + 4.0 * n) * S;
    float under = A(p + vec2(0.0, rise));
    float tongue = max(under - a, 0.0) * step(0.45, n) * burn;
    glowCol += mix(vec3(1.0, 0.85, 0.2), vec3(1.0, 0.35, 0.05), n) * tongue;
    glowA = max(glowA, tongue * 0.9);
  }
  if (chill > 0.0) {
    vec3 ice = vec3(0.55, 0.8, 1.0) * (0.45 + 0.8 * L);
    col = mix(col, ice, 0.6 * chill);
    float top = max(a - A(p - vec2(0.0, S)), 0.0);
    col = mix(col, vec3(0.95, 1.0, 1.0), top * chill);
    float spark = step(0.992, hash(art + floor(t * 3.0))) * a;
    col = mix(col, vec3(1.0), spark * chill);
  }
  if (bleed > 0.0) {
    col = mix(col, vec3(0.85, 0.06, 0.1) * (0.35 + 0.7 * L), (0.5 + 0.15 * sin(t * 4.0)) * bleed);
    float h = hash(vec2(art.x, 3.0));
    float len = (1.0 + floor(h * 7.0)) * fract(t * 0.6 + h);
    float above = A(p - vec2(0.0, len * S));
    float drip = max(above - a, 0.0) * step(0.35, h) * bleed;
    glowCol += vec3(0.6, 0.02, 0.05) * drip;
    glowA = max(glowA, drip);
  }
  if (corrode > 0.0) {
    col = mix(col, vec3(0.45, 0.9, 0.2) * (0.35 + L), 0.45 * corrode);
    float hole = step(0.86, hash(art + floor(t * 1.5)));
    col = mix(col, vec3(0.75, 1.0, 0.3), hole * corrode);
    a *= 1.0 - hole * 0.6 * corrode;
  }
  if (fracture > 0.0) {
    float k = abs(sin(art.x * 0.35 + art.y * 0.8 + 1.7));
    float k2 = abs(sin(art.x * 0.9 - art.y * 0.45 + 0.4));
    float crack = max(step(k, 0.12), step(k2, 0.08));
    col = mix(col, vec3(0.08, 0.06, 0.1), crack * fracture);
    float edge = max(step(k, 0.3) - step(k, 0.12), 0.0);
    col = mix(col, vec3(0.9, 0.9, 1.0), edge * 0.35 * fracture);
  }
  if (stun > 0.0) {
    float pulse = 0.5 + 0.5 * sin(t * 10.0);
    col = mix(col, vec3(1.0, 0.85, 0.2) * (0.35 + 0.7 * L), 0.65 * stun);
    col += vec3(1.0, 0.9, 0.2) * pulse * 0.2 * stun * a;
    for (int i = 0; i < 3; i++) {
      float ang = t * 4.0 + float(i) * 2.094;
      vec2 sp = vec2(0.5 * vSize.x + cos(ang) * vSize.x * 0.22, vSize.y * 0.2 + sin(ang) * 2.0 * S);
      vec2 d = abs(floor(vPx / S) - floor(sp / S));
      float star = step(d.x + d.y, 1.0) * stun;
      glowCol += vec3(1.0, 0.95, 0.3) * star * (1.0 - a);
      col = mix(col, vec3(1.0, 0.95, 0.3), star * a);
      glowA = max(glowA, star);
    }
  }
  if (snare > 0.0) {
    float low = 0.35 + 0.65 * smoothstep(0.3, 0.7, ly);
    float vine = step(0.5, fract((art.x + art.y * 0.7) * 0.25 + sin(art.y * 0.6) * 0.2));
    col = mix(col, mix(vec3(0.3, 0.18, 0.08), vec3(0.2, 0.6, 0.15), vine) * (0.45 + 0.5 * L), low * 0.9 * snare);
    float under = A(p + vec2(0.0, 2.0 * S)) + A(p + vec2(S, 3.0 * S));
    float creep = min(max(under - a, 0.0), 1.0) * step(0.55, ly) * step(0.4, hash(vec2(art.x, 9.0))) * snare;
    glowCol += vec3(0.25, 0.65, 0.2) * creep;
    glowA = max(glowA, creep);
  }
  float ring = 0.0;
  if (lockon + hijack > 0.0) {
    for (int i = 0; i < 8; i++) {
      float ang = float(i) * 0.7854;
      ring = max(ring, A(p + vec2(cos(ang), sin(ang)) * 1.5 * S));
    }
    ring = max(ring - a, 0.0);
  }
  if (lockon > 0.0) {
    float pulse = 0.6 + 0.4 * sin(t * 6.0);
    glowCol += vec3(1.0, 0.15, 0.15) * ring * pulse * lockon;
    glowA = max(glowA, ring * pulse * lockon);
  }
  if (hijack > 0.0) {
    vec3 pink = vec3(1.0, 0.45, 0.8);
    col = mix(col, pink * (0.45 + 0.8 * L), 0.45 * hijack);
    float pulse = 0.5 + 0.5 * sin(t * 3.0);
    glowCol += pink * ring * pulse * 0.8 * hijack;
    glowA = max(glowA, ring * pulse * 0.6 * hijack);
    float heart = step(0.994, hash(art + vec2(0.0, floor(t * 4.0)))) * a;
    col = mix(col, vec3(1.0, 0.8, 0.95), heart * hijack);
  }
  float shock = uD.x;
  if (shock > 0.0) {
    float fl = step(0.5, hash(vec2(floor(t * 14.0), 1.0)));
    col = mix(col, vec3(0.45, 0.75, 1.0) * (0.5 + 0.8 * L), 0.35 * shock);
    float edge = 0.0;
    for (int i = 0; i < 4; i++) {
      float ang = float(i) * 1.5708 + 0.785;
      edge = max(edge, A(p + vec2(cos(ang), sin(ang)) * S));
    }
    edge = max(edge - a, 0.0);
    float arc = step(0.55, hash(vec2(floor(art.x * 0.5) + floor(art.y * 0.5) * 7.0, floor(t * 12.0))));
    float spark = edge * arc * shock * (0.6 + 0.4 * fl);
    glowCol += vec3(0.6, 0.85, 1.0) * spark;
    glowA = max(glowA, spark);
    float crack = step(0.985 - 0.02 * shock, hash(art + floor(t * 9.0))) * a;
    col = mix(col, vec3(0.85, 0.95, 1.0), crack * shock);
    col += vec3(0.2, 0.4, 0.8) * fl * 0.15 * shock * a;
  }
  float soak = uD.y;
  if (soak > 0.0) {
    float line = 0.52 + 0.04 * sin(art.x * 0.5 + t * 2.5);
    float sub = smoothstep(line - 0.03, line + 0.03, ly);
    vec3 cool = vec3(0.15, 0.85, 0.8) * (0.4 + 0.7 * L);
    float ripple = 0.5 + 0.5 * sin(art.x * 0.8 - art.y * 0.3 + t * 4.0);
    col = mix(col, cool, sub * (0.45 + 0.15 * ripple) * soak);
    float crest = step(abs(ly - line), 0.025) * a;
    col = mix(col, vec3(0.75, 1.0, 0.95), crest * (0.5 + 0.5 * ripple) * soak);
    float sheen = step(0.985, hash(art + floor(t * 5.0))) * a * sub;
    col = mix(col, vec3(0.9, 1.0, 1.0), sheen * soak);
    float hb = hash(vec2(art.x, 5.0));
    float by = fract(t * (0.25 + 0.3 * hb) + hb);
    float bubbleY = mix(vSize.y * 0.98, vSize.y * line, by);
    float bubble = step(abs(vPx.y - bubbleY), S * 0.6) * step(0.8, hb) * (1.0 - a) * step(line, ly) * soak;
    glowCol += vec3(0.5, 1.0, 0.95) * bubble;
    glowA = max(glowA, bubble * 0.8);
  }
  float guns = uD.z;
  float defense = min(guns, 1.0);
  if (defense > 0.0) {
    vec2 q = art + 0.5 - floor(0.5 * vSize / S);
    float r = length(q);
    float R = 10.0;
    float turn = t * 0.9;
    float dash = step(0.5, fract((atan(q.y, q.x) - turn) * 1.90986));
    float orbit = step(abs(r - R), 0.5) * dash * 0.45 * defense;
    glowCol = mix(glowCol, vec3(0.9, 0.25, 0.3), orbit * (1.0 - a));
    glowA = max(glowA, orbit);
    for (int i = 0; i < 8; i++) {
      if (float(i) >= floor(guns + 0.5)) break;
      float ang = turn + float(i) * 6.28319 / max(guns, 1.0);
      vec2 d = abs(q - (floor(vec2(cos(ang), sin(ang)) * R) + 0.5));
      float hull = step(d.x + d.y, 2.1) * defense;
      float eye = step(d.x + d.y, 0.5) * defense;
      float blink = 0.55 + 0.45 * sin(t * 6.0 + float(i) * 2.0944);
      vec3 pod = mix(vec3(0.95, 0.25, 0.3), vec3(1.0, 0.95, 0.85), eye * blink);
      col = mix(col, pod, hull);
      glowCol = mix(glowCol, pod, hull);
      glowA = max(glowA, hull);
    }
  }
  float outA = max(a, glowA);
  finalColor = vec4(col * a + glowCol * (1.0 - a), outA);
}`

export type StatusWeights = { defense: number; soak: number; shock: number; burn: number; chill: number; bleed: number; corrode: number; fracture: number; stun: number; snare: number; lockon: number; hijack: number }

export function statusFilter(scale: number): Filter | null {
  try {
    const f = new Filter({
      glProgram: new GlProgram({ vertex: VERTEX, fragment: FRAGMENT, name: "status" }),
      resources: {
        statusUniforms: {
          uA: { value: new Float32Array(4), type: "vec4<f32>" },
          uB: { value: new Float32Array(4), type: "vec4<f32>" },
          uC: { value: new Float32Array([0, scale, 0, 0]), type: "vec4<f32>" },
          uD: { value: new Float32Array(4), type: "vec4<f32>" },
        },
      },
    })
    f.padding = 8 * scale
    return f
  } catch {
    return null
  }
}

export function setStatus(f: Filter, w: StatusWeights, scale: number, now: number): void {
  const u = f.resources.statusUniforms.uniforms
  const a = u.uA as Float32Array
  const b = u.uB as Float32Array
  const c = u.uC as Float32Array
  a[0] = w.burn
  a[1] = w.chill
  a[2] = w.bleed
  a[3] = w.corrode
  b[0] = w.fracture
  b[1] = w.stun
  b[2] = w.snare
  b[3] = w.lockon
  c[0] = w.hijack
  c[1] = scale
  c[2] = (now / 1000) % 1000
  ;(u.uD as Float32Array)[0] = w.shock
  ;(u.uD as Float32Array)[1] = w.soak
  ;(u.uD as Float32Array)[2] = w.defense
}
