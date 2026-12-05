import { Filter, GlProgram } from "pixi.js"

const VERTEX = `in vec2 aPosition;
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

const FRAGMENT = `in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform highp vec4 uInputSize;
uniform float uTime;
uniform float uMono;
uniform float uScale;
uniform vec3 uTint;
void main(){
  float t = uTime;
  vec2 px = vTextureCoord * uInputSize.xy;
  float y = px.y / uScale;
  vec2 wob = vec2(sin(y * 0.55 + t * 5.0) * 1.4 + sin(y * 0.17 - t * 2.1) * 0.9, 0.0) * uScale;
  vec2 p = px + wob;
  vec4 c = texture(uTexture, p * uInputSize.zw);
  float glow = 0.0;
  for (int i = 0; i < 10; i++) {
    float a = float(i) * 0.6283 + t * 0.8;
    glow += texture(uTexture, (p + vec2(cos(a), sin(a)) * 2.6 * uScale) * uInputSize.zw).a;
  }
  glow /= 10.0;
  vec3 base = c.a > 0.0 ? c.rgb / c.a : vec3(0.0);
  float L = dot(base, vec3(0.299, 0.587, 0.114));
  vec3 col = mix(base * 1.25, uTint * (0.75 + 0.5 * L), uMono);
  float band = 0.5 + 0.5 * sin(y * 1.3 - t * 6.0);
  float alpha = c.a * (0.6 + 0.3 * band) * (0.85 + 0.15 * sin(t * 9.0));
  float halo = max(glow - c.a, 0.0) * (0.6 + 0.25 * sin(t * 3.0));
  finalColor = vec4(col * alpha + uTint * halo, max(alpha, halo));
}`

export function veilFilter(tint: number, mono: boolean, scale: number): Filter | null {
  try {
    const f = new Filter({
      glProgram: new GlProgram({ vertex: VERTEX, fragment: FRAGMENT, name: "veil" }),
      resources: {
        veilUniforms: {
          uTime: { value: 0, type: "f32" },
          uMono: { value: mono ? 1 : 0, type: "f32" },
          uScale: { value: scale, type: "f32" },
          uTint: { value: new Float32Array([((tint >> 16) & 255) / 255, ((tint >> 8) & 255) / 255, (tint & 255) / 255]), type: "vec3<f32>" },
        },
      },
    })
    f.padding = 8 * scale
    return f
  } catch {
    return null
  }
}

export function setVeilTime(f: Filter, now: number, tint?: number): void {
  const u = f.resources.veilUniforms.uniforms
  u.uTime = now / 1000
  if (tint !== undefined) {
    const v = u.uTint as Float32Array
    v[0] = ((tint >> 16) & 255) / 255
    v[1] = ((tint >> 8) & 255) / 255
    v[2] = (tint & 255) / 255
  }
}
