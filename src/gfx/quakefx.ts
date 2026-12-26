import { type Container, Filter, GlProgram } from "pixi.js"

const VERTEX = `in vec2 aPosition;
out vec2 vTextureCoord;
uniform highp vec4 uInputSize;
uniform highp vec4 uOutputFrame;
uniform highp vec4 uOutputTexture;
void main(void){
  vec2 p = aPosition * uOutputFrame.zw + uOutputFrame.xy;
  p.x = p.x * (2.0 / uOutputTexture.x) - 1.0;
  p.y = p.y * (2.0 * uOutputTexture.z / uOutputTexture.y) - uOutputTexture.z;
  gl_Position = vec4(p, 0.0, 1.0);
  vTextureCoord = aPosition * (uOutputFrame.zw * uInputSize.zw);
}`

const FRAGMENT = `in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform highp vec4 uInputSize;
uniform highp vec4 uInputClamp;
uniform highp vec4 uOutputFrame;
uniform highp vec2 uCenter;
uniform highp float uFront;
uniform highp float uWidth;
uniform highp float uAmp;
void main(){
  highp vec2 px = vTextureCoord * uInputSize.xy;
  highp vec2 d = px + uOutputFrame.xy - uCenter;
  highp float r = length(d);
  highp float back = (uFront - r) / uWidth;
  float env = smoothstep(-0.45, 0.0, back) * exp(-max(back, 0.0) * 2.4);
  float swell = sin(back * 6.2832) * env;
  highp vec2 dir = r > 0.5 ? d / r : vec2(0.0);
  highp vec2 off = (dir * swell + vec2(0.0, 0.6 * swell)) * uAmp;
  vec4 c = texture(uTexture, clamp((px + off) * uInputSize.zw, uInputClamp.xy, uInputClamp.zw));
  finalColor = vec4(min(c.rgb * (1.0 + 0.5 * swell * min(uAmp, 1.0)), vec3(c.a)), c.a);
}`

export interface Quake {
  /** Moves the wave front; all lengths are in screen units. */
  set(front: number, amp: number): void
  end(): void
}

const listOf = (target: Container): Filter[] => [...((target.filters as unknown as Filter[] | null) ?? [])]

export function startQuake(target: Container, x: number, y: number, width: number): Quake | null {
  let f: Filter
  try {
    f = new Filter({
      glProgram: GlProgram.from({ vertex: VERTEX, fragment: FRAGMENT, name: "quake" }),
      resources: {
        quakeUniforms: {
          uCenter: { value: new Float32Array([x, y]), type: "vec2<f32>" },
          uFront: { value: 0, type: "f32" },
          uWidth: { value: width, type: "f32" },
          uAmp: { value: 0, type: "f32" },
        },
      },
      resolution: "inherit",
    })
  } catch {
    return null
  }
  target.filters = [...listOf(target), f]
  const u = f.resources.quakeUniforms.uniforms
  return {
    set(front, amp) {
      u.uFront = front
      u.uAmp = amp
    },
    end() {
      if (!target.destroyed) {
        const rest = listOf(target).filter((o) => o !== f)
        target.filters = rest.length ? rest : null
      }
      f.destroy()
    },
  }
}
