export type Sfx =
  | "ui"
  | "tick"
  | "timeout"
  | "card"
  | "move"
  | "charge"
  | "windup"
  | "hit"
  | "heroHit"
  | "block"
  | "parry"
  | "coin"
  | "push"
  | "bump"
  | "death"
  | "fall"
  | "burn"
  | "shoot"
  | "lob"
  | "blast"
  | "curse"
  | "summon"
  | "draw"
  | "turn"
  | "reward"
  | "error"
  | "glitch"
  | "teleport"
  | "door"
  | "heal"
  | "create"
  | "passive"
  | "exhaust"
  | "gulp"
  | "zap"

const DRONE_IDLE = [0.024, 0.016, 0.022]
const DRONE_COMBAT = [0.016, 0.008, 0.015]
const AMB_IDLE = 0.5
const AMB_COMBAT = 0.22
const ACT_BPM = [172, 182, 194]
const AMB_BPM = [0, 84, 98]
export const SCALES: { id: string; fr: string; en: string; s: number[] }[] = [
  { id: "major", fr: "Majeur", en: "Major", s: [0, 2, 4, 5, 7, 9, 11] },
  { id: "aeolian", fr: "Mineur naturel", en: "Natural minor", s: [0, 2, 3, 5, 7, 8, 10] },
  { id: "dorian", fr: "Dorien", en: "Dorian", s: [0, 2, 3, 5, 7, 9, 10] },
  { id: "phrygian", fr: "Phrygien", en: "Phrygian", s: [0, 1, 3, 5, 7, 8, 10] },
  { id: "lydian", fr: "Lydien", en: "Lydian", s: [0, 2, 4, 6, 7, 9, 11] },
  { id: "mixolydian", fr: "Mixolydien", en: "Mixolydian", s: [0, 2, 4, 5, 7, 9, 10] },
  { id: "locrian", fr: "Locrien", en: "Locrian", s: [0, 1, 3, 5, 6, 8, 10] },
  { id: "harmonic", fr: "Mineur harmonique", en: "Harmonic minor", s: [0, 2, 3, 5, 7, 8, 11] },
  { id: "melodic", fr: "Mineur mélodique", en: "Melodic minor", s: [0, 2, 3, 5, 7, 9, 11] },
  { id: "phrygdom", fr: "Phrygien dominant", en: "Phrygian dominant", s: [0, 1, 4, 5, 7, 8, 10] },
  { id: "lyddom", fr: "Lydien dominant", en: "Lydian dominant", s: [0, 2, 4, 6, 7, 9, 10] },
  { id: "doubleharm", fr: "Double harmonique", en: "Double harmonic", s: [0, 1, 4, 5, 7, 8, 11] },
  { id: "hungarian", fr: "Hongrois mineur", en: "Hungarian minor", s: [0, 2, 3, 6, 7, 8, 11] },
  { id: "neapolitan", fr: "Napolitain mineur", en: "Neapolitan minor", s: [0, 1, 3, 5, 7, 8, 11] },
  { id: "persian", fr: "Persan", en: "Persian", s: [0, 1, 4, 5, 6, 8, 11] },
]
export const DEFAULT_SCALES = ["aeolian", "phrygian", "phrygdom"]
export const ACT_ROOT_SEMI = [9, 7, 4]
const scaleById = (id: string) => (SCALES.find((x) => x.id === id) ?? SCALES[1]).s
const JINGLES = new Set<Sfx>(["reward", "passive", "create", "door"])

class Synth {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private sfxBus: GainNode | null = null
  private droneBus: GainNode | null = null
  private noise: AudioBuffer | null = null
  private droneNodes: AudioNode[] = []
  private droneOsc: OscillatorNode[] = []
  private droneTarget = { act: 1, corruption: 0 }
  private beatBus: GainNode | null = null
  private combat = false
  private beatTimer = 0
  private nextStep = 0
  private step = 0
  private startedAt = 0
  private layers = new Set<string>()
  private ambBus: GainNode | null = null
  private nextPad = 0
  private nextBell = 0
  private beatFilter: BiquadFilterNode | null = null
  private outroBus: GainNode | null = null
  private danger = 0
  private drumVar = 0
  private bassVar = 0
  private arpOn = false
  private breakUntil = -1
  private breakFrom = -1
  private actKnown = false
  private nextAmbBeat = 0
  private ambBeat = 0
  enabled = true
  onDoomTick: ((tac: boolean) => void) | null = null
  private doom = false
  private doomMul = 1
  private doomTac = false
  private doomStep = 0
  private scaleIds: (string | null)[] = [null, null, null]
  private paused = false

  unlock(): void {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!AC) return
      this.ctx = new AC()
      this.master = this.ctx.createGain()
      this.master.gain.value = this.enabled ? 0.8 : 0
      this.master.connect(this.ctx.destination)
      this.sfxBus = this.ctx.createGain()
      this.sfxBus.gain.value = 0.5
      this.sfxBus.connect(this.master)
      this.droneBus = this.ctx.createGain()
      this.droneBus.gain.value = 0.0
      this.droneBus.connect(this.master)
      const len = this.ctx.sampleRate
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate)
      const d = this.noise.getChannelData(0)
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
      this.startDrone()
      const lp = this.ctx.createBiquadFilter()
      lp.type = "lowpass"
      lp.frequency.value = 2600
      this.beatFilter = lp
      this.beatBus = this.ctx.createGain()
      this.beatBus.gain.value = 0
      this.beatBus.connect(lp).connect(this.master)
      this.outroBus = this.ctx.createGain()
      this.outroBus.gain.value = 1
      this.outroBus.connect(this.master)
      this.startAmbient()
      if (this.combat) {
        this.combat = false
        this.setCombat(true)
      }
    }
    if (!this.paused && this.ctx.state === "suspended") void this.ctx.resume()
  }

  setPaused(p: boolean): void {
    if (this.paused === p) return
    this.paused = p
    const ctx = this.ctx
    if (!ctx) return
    if (p) {
      if (ctx.state === "running") void ctx.suspend()
    } else {
      const now = ctx.currentTime
      this.nextStep = now + 0.08
      this.nextAmbBeat = now + 0.1
      this.nextPad = Math.max(this.nextPad, now + 0.8)
      this.nextBell = Math.max(this.nextBell, now + 0.6)
      if (ctx.state === "suspended") void ctx.resume()
    }
  }

  setEnabled(v: boolean): void {
    this.enabled = v
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(v ? 0.8 : 0, this.ctx.currentTime, 0.05)
  }

  private env(g: GainNode, t: number, a: number, peak: number, dur: number): void {
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(peak, t + a)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  }

  private tone(type: OscillatorType, f0: number, f1: number, dur: number, peak = 0.3, delay = 0, detune = 0): void {
    const ctx = this.ctx!
    const t = ctx.currentTime + delay
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = type
    o.detune.value = detune
    o.frequency.setValueAtTime(f0, t)
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur)
    this.env(g, t, 0.005, peak, dur)
    o.connect(g).connect(this.sfxBus!)
    o.start(t)
    o.stop(t + dur + 0.05)
  }

  private burst(dur: number, freq: number, q: number, peak = 0.4, type: BiquadFilterType = "lowpass", delay = 0, sweep?: number): void {
    const ctx = this.ctx!
    const t = ctx.currentTime + delay
    const s = ctx.createBufferSource()
    s.buffer = this.noise
    const f = ctx.createBiquadFilter()
    f.type = type
    f.frequency.setValueAtTime(freq, t)
    if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + dur)
    f.Q.value = q
    const g = ctx.createGain()
    this.env(g, t, 0.004, peak, dur)
    s.connect(f).connect(g).connect(this.sfxBus!)
    s.start(t, Math.random() * 0.5)
    s.stop(t + dur + 0.05)
  }

  private pad(type: OscillatorType, f: number, dur: number, peak: number, attack: number, delay = 0, detune = 0, f1 = f): void {
    const ctx = this.ctx!
    const t = ctx.currentTime + delay
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = type
    o.detune.value = detune
    o.frequency.setValueAtTime(f, t)
    if (f1 !== f) o.frequency.exponentialRampToValueAtTime(f1, t + dur)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(peak, t + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g).connect(this.sfxBus!)
    o.start(t)
    o.stop(t + dur + 0.05)
  }

  explosion(k = 1): void {
    if (!this.ctx || !this.enabled) return
    const v = Math.max(0.04, Math.min(1, k))
    const near = v * v
    this.burst(0.25 + v * 0.45, 600 + v * 2400, 0.7, 0.55 * v, "lowpass", 0, 60)
    this.tone("sine", 70 + v * 60, 24, 0.25 + v * 0.4, 0.5 * near)
    if (v > 0.45) {
      this.burst(0.08, 3800, 1.2, 0.25 * near, "highpass")
      this.tone("square", 180, 40, 0.18, 0.12 * near)
      this.burst(0.5, 900, 0.9, 0.18 * near, "lowpass", 0.08, 70)
    }
  }

  chest(kind: "rattle" | "rise" | "open" | "sparkle" | "zoom" | "land", tier = 1, k = 1): void {
    if (!this.ctx || !this.enabled) return
    switch (kind) {
      case "rattle":
        this.burst(0.04, 500 + Math.random() * 400, 3, 0.1 * k, "bandpass")
        this.tone("triangle", 160 + Math.random() * 40, 90, 0.05, 0.09 * k)
        break
      case "rise":
        this.burst(0.7, 250, 3, 0.12, "bandpass", 0, 3500 + tier * 1000)
        this.pad("sawtooth", 70, 0.7, 0.05, 0.6, 0, 0, 260 + tier * 60)
        this.pad("sine", this.n(0, 2), 0.7, 0.05, 0.6, 0, 0, this.n(0, 4))
        break
      case "open": {
        this.tone("sine", 110, 40, 0.35, 0.4)
        this.burst(0.1, 1800, 1, 0.35)
        this.tone("sawtooth", 260, 150, 0.22, 0.07, 0.02)
        this.burst(0.6 + tier * 0.15, 700, 2, 0.18, "bandpass", 0.03, 7000)
        const base = [0, 1, 2, 4, 7][tier] ?? 0
        const chord = [0, 2, 4, 7, 9, 11, 14]
        const cnt = 4 + tier
        for (let i = 0; i < cnt; i++) {
          const f = this.n(base + chord[i % chord.length])
          this.tone("sine", f, f, 0.35, 0.09, 0.08 + i * 0.055)
        }
        for (let i = 0; i < 3; i++) this.pad("triangle", this.n([-7, -3, 0][i]), 1.6 + tier * 0.4, 0.05, 0.25, 0.1, (i - 1) * 8)
        if (tier >= 3) {
          this.pad("sawtooth", this.n(0, 1), 1.8, 0.04, 0.05, 0.05, 6)
          this.tone("sine", 55, 30, 0.6, 0.35, 0.02)
        }
        break
      }
      case "sparkle": {
        const f = this.n(Math.floor(Math.random() * 8), 5)
        this.tone("sine", f, f, 0.12, 0.025 * k)
        break
      }
      case "zoom": {
        this.burst(0.9, 400, 1.5, 0.18, "bandpass", 0, 9000)
        const base = [0, 1, 2, 4, 7][tier] ?? 0
        for (const [i, d] of [0, 4, 7, 11].entries()) this.pad("sine", this.n(base + d), 1.2, 0.06, 0.8, 0, i * 5)
        break
      }
      case "land":
        ;[0, 4, 7].forEach((d, i) => this.pad("triangle", this.n(d, 4), 0.9, 0.04, 0.01, i * 0.04))
        break
    }
  }

  confusion(kind: "coolant" | "trip", ms: number): void {
    const ctx = this.ctx
    if (!ctx || !this.enabled || !this.sfxBus) return
    const t = ctx.currentTime + 0.02
    const dur = Math.max(1.2, Math.min(5, ms / 1000))
    const out = ctx.createGain()
    out.gain.setValueAtTime(0, t)
    out.gain.linearRampToValueAtTime(1, t + Math.min(0.6, dur * 0.25))
    out.gain.setValueAtTime(1, t + dur * 0.7)
    out.gain.linearRampToValueAtTime(0, t + dur)
    const lp = ctx.createBiquadFilter()
    lp.type = "lowpass"
    lp.Q.value = 6
    lp.frequency.value = kind === "coolant" ? 700 : 1400
    const sweep = ctx.createOscillator()
    sweep.frequency.value = kind === "coolant" ? 0.7 : 1.3
    const sg = ctx.createGain()
    sg.gain.value = kind === "coolant" ? 380 : 1000
    sweep.connect(sg).connect(lp.frequency)
    lp.connect(out).connect(this.sfxBus)
    const stops: AudioScheduledSourceNode[] = [sweep]
    const degs = kind === "coolant" ? [0, 4, 7] : [0, 1, 4, 6]
    degs.forEach((d, i) => {
      const o = ctx.createOscillator()
      o.type = kind === "coolant" ? "triangle" : i % 2 ? "sawtooth" : "triangle"
      const f = this.n(d, kind === "coolant" ? 2 : 3)
      o.frequency.setValueAtTime(f, t)
      if (kind === "trip") {
        o.frequency.exponentialRampToValueAtTime(f * 0.84, t + dur * 0.35)
        o.frequency.exponentialRampToValueAtTime(f * 1.06, t + dur * 0.7)
        o.frequency.exponentialRampToValueAtTime(f * 0.7, t + dur)
      } else o.frequency.exponentialRampToValueAtTime(f * 0.94, t + dur)
      const vib = ctx.createOscillator()
      vib.frequency.value = (kind === "coolant" ? 2.2 : 4.5) + i * 0.37
      const vg = ctx.createGain()
      vg.gain.value = kind === "coolant" ? 25 : 55
      vib.connect(vg).connect(o.detune)
      const pan = ctx.createStereoPanner()
      pan.pan.value = (i / Math.max(1, degs.length - 1)) * 1.4 - 0.7
      const g = ctx.createGain()
      g.gain.value = (kind === "coolant" ? 0.05 : 0.03) / degs.length * 2
      o.connect(g).connect(pan).connect(lp)
      stops.push(o, vib)
    })
    const ns = ctx.createBufferSource()
    ns.buffer = this.noise
    ns.loop = true
    const nf = ctx.createBiquadFilter()
    nf.type = "bandpass"
    nf.Q.value = kind === "coolant" ? 1.5 : 4
    nf.frequency.setValueAtTime(kind === "coolant" ? 300 : 400, t)
    nf.frequency.exponentialRampToValueAtTime(kind === "coolant" ? 900 : 4200, t + dur * 0.6)
    nf.frequency.exponentialRampToValueAtTime(kind === "coolant" ? 250 : 600, t + dur)
    const ng = ctx.createGain()
    ng.gain.value = kind === "coolant" ? 0.05 : 0.035
    ns.connect(nf).connect(ng).connect(out)
    stops.push(ns)
    for (const n of stops) {
      n.start(t)
      n.stop(t + dur + 0.1)
    }
    const blips = Math.round(dur * (kind === "coolant" ? 5 : 3.5))
    for (let i = 0; i < blips; i++) {
      const at = t + 0.15 + Math.random() * (dur - 0.4)
      const o = ctx.createOscillator()
      const pan = ctx.createStereoPanner()
      pan.pan.value = Math.random() * 1.6 - 0.8
      const g = ctx.createGain()
      if (kind === "coolant") {
        const f = 260 + Math.random() * 500
        o.type = "sine"
        o.frequency.setValueAtTime(f, at)
        o.frequency.exponentialRampToValueAtTime(f * 2.4, at + 0.05)
        g.gain.setValueAtTime(0, at)
        g.gain.linearRampToValueAtTime(0.07, at + 0.006)
        g.gain.exponentialRampToValueAtTime(0.0001, at + 0.07)
      } else {
        const a = this.n(Math.floor(Math.random() * 8), 4)
        const b = this.n(Math.floor(Math.random() * 8) - 3, 3)
        o.type = "sine"
        o.frequency.setValueAtTime(a, at)
        o.frequency.exponentialRampToValueAtTime(b, at + 0.35)
        g.gain.setValueAtTime(0, at)
        g.gain.linearRampToValueAtTime(0.025, at + 0.03)
        g.gain.exponentialRampToValueAtTime(0.0001, at + 0.4)
      }
      o.connect(g).connect(pan).connect(this.sfxBus)
      o.start(at)
      o.stop(at + 0.45)
    }
    if (this.beatFilter) {
      const bf = this.beatFilter.frequency
      const was = bf.value
      bf.setTargetAtTime(kind === "coolant" ? 500 : 900, t, 0.15)
      bf.setTargetAtTime(was, t + dur * 0.8, 0.4)
    }
  }

  play(name: Sfx): void {
    if (!this.ctx || !this.enabled) return
    if (JINGLES.has(name)) this.drumBreak()
    switch (name) {
      case "zap":
        this.burst(0.08, 5200, 2, 0.16, "highpass")
        this.tone("square", 1400, 300, 0.07, 0.08)
        this.tone("sawtooth", 2200, 600, 0.05, 0.05, 0.03)
        break
      case "gulp":
        this.tone("sine", 420, 150, 0.09, 0.22)
        this.tone("sine", 360, 130, 0.09, 0.2, 0.16)
        this.tone("sine", 300, 110, 0.1, 0.18, 0.32)
        this.burst(0.05, 900, 4, 0.12, "bandpass", 0.08)
        this.burst(0.05, 700, 4, 0.1, "bandpass", 0.24)
        this.tone("triangle", 95, 70, 0.18, 0.12, 0.5)
        break
      case "ui":
        this.tone("square", this.n(7), this.n(4), 0.04, 0.12)
        break
      case "card":
        this.tone("triangle", 320, 720, 0.08, 0.25)
        break
      case "tick":
        this.burst(0.025, 3800, 6, 0.16, "bandpass")
        this.tone("square", this.n(12), this.n(12), 0.03, 0.06)
        this.tone("triangle", this.n(19), this.n(24), 0.1, 0.12, 0.03)
        break
      case "timeout":
        this.tone("sine", 140, 38, 0.7, 0.45)
        this.burst(0.5, 300, 1, 0.25, "lowpass", 0, 80)
        for (const [i, f] of [this.n(24), this.n(31), this.n(36)].entries()) {
          this.tone("sine", f, f, 1.1, 0.09, i * 0.012)
          this.tone("triangle", f * 2.76, f * 2.7, 0.5, 0.03, i * 0.012)
        }
        this.burst(0.35, 2500, 1, 0.12, "bandpass", 0.05, 600)
        break
      case "move":
        this.burst(0.035, 700, 1, 0.12)
        this.burst(0.03, 500, 1, 0.08, "lowpass", 0.05)
        break
      case "windup":
        this.tone("sawtooth", 70, 320, 0.18, 0.18)
        this.burst(0.18, 300, 4, 0.15, "bandpass", 0, 1800)
        break
      case "charge":
        this.burst(0.28, 600, 1.5, 0.45, "bandpass", 0, 5000)
        this.tone("square", 180, 60, 0.25, 0.18)
        break
      case "hit":
        this.burst(0.09, 2500, 1, 0.35)
        this.tone("square", 220, 60, 0.12, 0.2)
        break
      case "heroHit":
        this.burst(0.16, 1200, 1, 0.45)
        this.tone("sawtooth", 140, 40, 0.22, 0.25)
        break
      case "block":
        this.tone("triangle", this.n(0, 2), this.n(0, 2), 0.08, 0.2)
        this.tone("triangle", this.n(4, 2), this.n(4, 2), 0.12, 0.2, 0.07)
        this.tone("sine", this.n(4, 4), this.n(4, 4), 0.2, 0.06, 0.07)
        break
      case "coin":
        this.tone("square", 988, 988, 0.07, 0.12)
        this.tone("square", 1319, 1319, 0.38, 0.12, 0.07)
        break
      case "parry":
        this.tone("square", 900, 860, 0.05, 0.1)
        this.tone("sine", 2400, 2350, 0.14, 0.08)
        this.burst(0.04, 3500, 4, 0.12, "bandpass")
        break
      case "push":
        this.burst(0.16, 400, 2, 0.3, "bandpass", 0, 2400)
        break
      case "bump":
        this.tone("sine", 110, 35, 0.16, 0.5)
        this.burst(0.06, 600, 1, 0.3)
        break
      case "death":
        for (let i = 0; i < 4; i++) this.tone("square", 520 / (i + 1), 400 / (i + 1.5), 0.08, 0.15, i * 0.06)
        this.burst(0.3, 800, 1, 0.2, "lowpass", 0.05, 100)
        break
      case "fall":
        this.tone("triangle", 700, 40, 0.6, 0.3)
        break
      case "burn":
        this.burst(0.12, 3000, 3, 0.2, "bandpass")
        break
      case "shoot":
        this.tone("square", 1600, 260, 0.1, 0.15)
        break
      case "lob":
        this.tone("sine", 200, 900, 0.25, 0.15)
        break
      case "blast":
        this.burst(0.35, 1800, 0.7, 0.5, "lowpass", 0, 80)
        this.tone("sine", 90, 30, 0.3, 0.4)
        break
      case "curse":
        this.tone("sawtooth", this.n(1, 2), this.n(0, 2), 0.3, 0.1, 0, 0)
        this.tone("sawtooth", this.n(1, 2), this.n(0, 2), 0.3, 0.1, 0, 30)
        this.tone("sine", this.n(1), this.n(0), 0.3, 0.1)
        break
      case "summon":
        for (let i = 0; i < 3; i++) this.tone("sine", this.n(i * 2 - 2), this.n(i * 2 + 2), 0.06, 0.15, i * 0.05)
        break
      case "draw":
        this.burst(0.03, 4000, 1, 0.1, "highpass")
        break
      case "turn":
        this.tone("sine", this.n(0, 1), this.n(0, 1), 0.6, 0.25)
        this.tone("sine", this.n(4, 1), this.n(4, 1), 0.6, 0.12)
        break
      case "reward":
        ;[0, 1, 2, 3, 4].forEach((d, i) => this.tone("triangle", this.n(d), this.n(d), 0.12, 0.15, i * 0.06))
        break
      case "error":
        this.tone("square", 110, 100, 0.09, 0.15)
        break
      case "glitch":
        for (let i = 0; i < 5; i++) this.tone("square", 200 + Math.random() * 3000, 100 + Math.random() * 2000, 0.02, 0.08, i * 0.02)
        break
      case "teleport":
        this.burst(0.11, 1400, 5, 0.2, "bandpass", 0, 7000)
        this.tone("sine", 900, 3600, 0.09, 0.09)
        this.tone("square", 2600, 1300, 0.05, 0.04, 0.05)
        break
      case "door":
        this.tone("sine", 60, 50, 0.5, 0.35)
        this.burst(0.4, 300, 1, 0.15, "lowpass", 0.05)
        break
      case "create":
        for (let i = 0; i < 4; i++) this.tone("sine", this.n(i * 2, 4), this.n(i * 2 + 1, 4), 0.07, 0.07, i * 0.035)
        this.burst(0.15, 5000, 2, 0.06, "highpass", 0.02)
        break
      case "passive":
        this.tone("triangle", this.n(4, 4), this.n(7, 4), 0.09, 0.09)
        this.tone("sine", this.n(8, 4), this.n(11, 4), 0.12, 0.05, 0.04)
        break
      case "exhaust":
        this.burst(0.32, 2200, 2.5, 0.22, "bandpass", 0, 300)
        this.tone("sawtooth", 420, 70, 0.3, 0.12)
        break
      case "heal":
        this.tone("sine", this.n(0), this.n(2), 0.35, 0.13)
        this.tone("sine", this.n(2), this.n(4), 0.35, 0.1, 0.09)
        this.tone("sine", this.n(4, 4), this.n(4, 4), 0.45, 0.05, 0.18)
        break
    }
  }

  private startDrone(): void {
    const ctx = this.ctx!
    const filter = ctx.createBiquadFilter()
    filter.type = "lowpass"
    filter.frequency.value = 260
    filter.Q.value = 2.2
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.07
    const lfoGain = ctx.createGain()
    lfoGain.gain.value = 140
    lfo.connect(lfoGain).connect(filter.frequency)
    lfo.start()
    const freqs = [55, 82.4, 110]
    this.droneOsc = freqs.map((f, i) => {
      const o = ctx.createOscillator()
      o.type = i === 1 ? "sawtooth" : "sine"
      o.frequency.value = f
      o.detune.value = [-2, 2, 0][i]
      const g = ctx.createGain()
      g.gain.value = i === 2 ? 0 : 0.5
      o.connect(g).connect(filter)
      o.start()
      this.droneNodes.push(g)
      return o
    })
    filter.connect(this.droneBus!)
    this.droneBus!.gain.setTargetAtTime(DRONE_IDLE[this.actIdx()], ctx.currentTime, 2)
    this.applyDrone()
  }

  setCombat(on: boolean): void {
    if (this.combat === on) return
    this.combat = on
    if (!this.ctx) return
    const now = this.ctx.currentTime
    this.ambBus?.gain.setTargetAtTime(on ? AMB_COMBAT : AMB_IDLE, now, 1.5)
    if (on) {
      this.startedAt = now
      this.step = 0
      this.nextStep = now + 0.1
      this.layers = new Set(["chop"])
      this.drumVar = 0
      this.bassVar = 0
      this.arpOn = false
      this.breakUntil = -1
      this.beatBus?.gain.cancelScheduledValues(now)
      this.beatBus?.gain.setValueAtTime(0, now)
      this.beatBus?.gain.setTargetAtTime(1, now, 3)
      if (!this.beatTimer) this.beatTimer = window.setInterval(() => this.schedule(), 60)
    } else this.stopBeat()
  }

  setDoom(on: boolean): void {
    if (on === this.doom) return
    this.doom = on
    this.doomStep = 0
    if (!this.ctx || !this.beatFilter) return
    const target = on ? 650 : 2600 + this.danger * this.danger * 6500
    this.beatFilter.frequency.setTargetAtTime(target, this.ctx.currentTime, on ? 0.25 : 0.6)
  }

  private doomTick(t: number, tac: boolean): void {
    const ctx = this.ctx!
    const d = Math.max(0, t - ctx.currentTime)
    const f = tac ? 52 : 64
    this.tone("sine", f * 1.6, f, 0.35, 0.55, d)
    this.tone("triangle", f * 2, f * 1.2, 0.12, 0.12, d)
    this.burst(0.06, tac ? 420 : 560, 1, 0.35, "lowpass", d)
    this.burst(0.03, tac ? 900 : 1150, 5, 0.12, "bandpass", d)
    const cb = this.onDoomTick
    if (cb) window.setTimeout(() => cb(tac), d * 1000)
  }

  setDanger(d: number): void {
    const v = Math.max(0, Math.min(1, d))
    if (Math.abs(v - this.danger) < 0.02) return
    this.danger = v
    if (this.ctx && this.beatFilter) this.beatFilter.frequency.setTargetAtTime(2600 + v * v * 6500, this.ctx.currentTime, 0.8)
  }

  drumBreak(): void {
    if (!this.combat || !this.ctx) return
    if (this.step < this.breakUntil) return
    this.breakFrom = this.step + 1
    this.breakUntil = this.step + 13
  }

  combatEnd(won: boolean): void {
    if (!this.ctx || !this.outroBus) return
    const ctx = this.ctx
    const t = ctx.currentTime + 0.05
    this.combat = false
    this.stopBeat()
    const root = ([55, 49, 41.2][Math.min(2, this.droneTarget.act - 1)] ?? 55) * 4
    const bus = this.outroBus
    const note = (type: OscillatorType, f: number, at: number, dur: number, peak: number, glideTo?: number) => {
      const o = ctx.createOscillator()
      o.type = type
      o.frequency.setValueAtTime(f, at)
      if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, at + dur)
      const g = ctx.createGain()
      g.gain.setValueAtTime(0, at)
      g.gain.linearRampToValueAtTime(peak, at + 0.02)
      g.gain.setTargetAtTime(0, at + dur * 0.6, dur * 0.3)
      o.connect(g).connect(bus)
      o.start(at)
      o.stop(at + dur * 2 + 0.2)
    }
    const kick = (at: number, peak = 0.12) => {
      const o = ctx.createOscillator()
      o.frequency.setValueAtTime(120, at)
      o.frequency.exponentialRampToValueAtTime(40, at + 0.14)
      const g = ctx.createGain()
      g.gain.setValueAtTime(peak, at)
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.25)
      o.connect(g).connect(bus)
      o.start(at)
      o.stop(at + 0.3)
    }
    const hit = (at: number, type: BiquadFilterType, f: number, peak: number, dur: number) => {
      if (!this.noise) return
      const src = ctx.createBufferSource()
      src.buffer = this.noise
      const fl = ctx.createBiquadFilter()
      fl.type = type
      fl.frequency.value = f
      const g = ctx.createGain()
      g.gain.setValueAtTime(peak, at)
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
      src.connect(fl).connect(g).connect(bus)
      src.start(at, Math.random() * 0.5)
      src.stop(at + dur + 0.02)
    }
    const s16 = 60 / ACT_BPM[this.actIdx()] / 4
    if (won) {
      const up = [0, 2, 4, 7, 9, 11, 14]
      up.forEach((d, i) => note("triangle", root * this.goaScale(d), t + i * s16, s16 * 2, 0.05))
      for (let i = 0; i < 8; i++) hit(t + i * s16, "bandpass", 1800 + i * 150, 0.012 + i * 0.003, 0.06)
      const at = t + 8 * s16
      kick(at, 0.14)
      hit(at, "highpass", 6000, 0.05, 1.2)
      for (const d of [7, 9, 11, 14]) note("sawtooth", root * this.goaScale(d) * 0.5, at, 1.6, 0.018)
      note("sine", root / 2, at, 1.4, 0.08)
      kick(at + 8 * s16, 0.1)
      hit(at + 12 * s16, "bandpass", 1700, 0.03, 0.1)
      kick(at + 16 * s16, 0.12)
      hit(at + 16 * s16, "highpass", 6500, 0.035, 1.6)
    } else {
      note("sawtooth", root / 2, t, 2.2, 0.04, root / 4)
      note("sawtooth", root / 2 * 1.02, t, 2.2, 0.03, root / 4.2)
      note("sine", root / 4, t, 2.6, 0.08, root / 8)
      ;[0, 0.55, 1.1, 1.9].forEach((d, i) => kick(t + d, 0.13 - i * 0.02))
      hit(t + 0.55, "bandpass", 900, 0.03, 0.3)
      hit(t + 1.1, "lowpass", 600, 0.05, 1.8)
    }
  }

  private stopBeat(): void {
    this.doom = false
    this.doomMul = 1
    const ctx = this.ctx
    if (!ctx) return
    const t = ctx.currentTime
    this.beatBus?.gain.cancelScheduledValues(t)
    this.beatBus?.gain.setTargetAtTime(0, t, 0.8)
    this.droneBus?.gain.cancelScheduledValues(t)
    this.droneBus?.gain.setTargetAtTime(DRONE_IDLE[this.actIdx()], t, 0.6)
    this.ambBus?.gain.setTargetAtTime(AMB_IDLE, t, 1.5)
  }

  private evolve(bar: number): void {
    const L = this.layers
    if (bar === 2) L.add("kick")
    if (bar === 4) L.add("hats")
    if (bar === 6) L.add("bass")
    if (bar === 8) L.add("snare")
    if (bar >= 8 && bar % 8 === 0) {
      const d = this.danger
      const weights = [1.2 - d, 0.4 + d, 0.5 - d * 0.3, 0.3 + d]
      let r = Math.random() * weights.reduce((a, b) => a + Math.max(0.05, b), 0)
      let pick = 0
      for (let i = 0; i < weights.length; i++) {
        r -= Math.max(0.05, weights[i])
        if (r <= 0) {
          pick = i
          break
        }
      }
      if (pick === this.drumVar && Math.random() < 0.6) pick = (pick + 1 + Math.floor(Math.random() * 3)) % 4
      this.drumVar = pick
      this.bassVar = d > 0.55 ? 2 : Math.floor(Math.random() * 2)
      this.arpOn = d > 0.35 || Math.random() < (this.actIdx() > 0 ? 0.8 : 0.45)
    }
    if (bar < 12 || bar % 4 !== 0) return
    const optional = ["bass", "hats", "ghost", "roll", "ride", "stab", "pad"]
    const core = ["kick", "snare", "chop"]
    if (Math.random() < 0.6) {
      const off = optional.filter((x) => !L.has(x))
      if (off.length) L.add(off[Math.floor(Math.random() * off.length)])
    }
    if (Math.random() < 0.5) {
      const on = optional.filter((x) => L.has(x))
      if (on.length > 2) L.delete(on[Math.floor(Math.random() * on.length)])
    }
    if (bar % 16 === 0 && Math.random() < 0.35) {
      const c = core[Math.floor(Math.random() * core.length)]
      if (L.has(c)) L.delete(c)
    } else for (const c of core) L.add(c)
  }

  private schedule(): void {
    const ctx = this.ctx
    if (!ctx || !this.beatBus || !this.droneBus || this.paused) return
    if (!this.combat) {
      clearInterval(this.beatTimer)
      this.beatTimer = 0
      return
    }
    const now = ctx.currentTime
    this.doomMul += ((this.doom ? 0.6 : 1) - this.doomMul) * 0.15
    if (Math.abs(this.doomMul - 1) < 0.005) this.doomMul = 1
    const sixteenth = 60 / ((ACT_BPM[this.actIdx()] + Math.round(this.danger * 6)) * this.doomMul) / 4
    if (this.nextStep < now - 0.5) {
      this.nextStep = now + 0.05
    }
    while (this.nextStep < now + 0.25) {
      const t = this.nextStep
      const st = this.step % 16
      const bar = Math.floor(this.step / 16)
      if (st === 0) this.evolve(bar)
      const ramp = Math.min(1, (t - this.startedAt) / 6)
      const amt = ramp * [1, 1.6, 1][this.actIdx()]
      const L = this.layers
      const inBreak = this.step >= this.breakFrom && this.step < this.breakUntil
      if (L.has("chop")) this.chopStep(t, st, sixteenth, ramp)
      else if (st === 0) this.droneBus.gain.setTargetAtTime(DRONE_COMBAT[this.actIdx()], t, 0.2)
      if (inBreak) this.breakStep(t, this.breakUntil - this.step, sixteenth, amt)
      else {
        if (this.step === this.breakUntil) this.noiseHit(t, "highpass", 6000, 0.03 * amt, 0.9)
        if (L.has("bass")) this.bassStep(t, st, bar, sixteenth, amt)
        this.drumStep(t, st, bar, sixteenth, amt, L)
      }
      if (this.arpOn) this.arpStep(t, st, bar, sixteenth, amt * (inBreak ? 1.4 : 1))
      if (L.has("pad") && st === 0 && bar % 2 === 0) this.padChord(t, bar, sixteenth * 32, amt)
      if (this.doom && this.enabled && this.doomStep++ % 8 === 0) {
        this.doomTac = !this.doomTac
        this.doomTick(t, this.doomTac)
      }
      this.nextStep += sixteenth
      this.step++
    }
  }

  private root(): number {
    return [55, 49, 41.2][Math.min(2, this.droneTarget.act - 1)] ?? 55
  }

  private actIdx(): number {
    return Math.max(0, Math.min(2, this.droneTarget.act - 1))
  }

  private breakStep(t: number, left: number, len: number, amt: number): void {
    const m = this.actIdx() === 0 ? 1.8 : 1
    if (left <= 4) {
      this.noiseHit(t, "bandpass", 1600 + (4 - left) * 250, (0.012 + (4 - left) * 0.004) * amt * m, 0.06)
      this.noiseHit(t + len / 2, "bandpass", 1800 + (4 - left) * 250, (0.01 + (4 - left) * 0.004) * amt * m, 0.05)
    } else if (left % 4 === 0) this.noiseHit(t, "highpass", 7000, 0.004 * amt, 0.03)
  }

  private chopStep(t: number, st: number, len: number, amt: number): void {
    const pattern = [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0]
    const g = this.droneBus!.gain
    const hi = DRONE_COMBAT[this.actIdx()]
    const lo = hi * (1 - 0.7 * amt)
    g.setValueAtTime(pattern[st] ? hi : lo, t)
    if (pattern[st]) g.setTargetAtTime(lo, t + len * 0.4, len * 0.6)
  }

  private voice(type: OscillatorType, f: number, t: number, dur: number, peak: number, o: { attack?: number; cutoff?: number; q?: number; cutoffEnd?: number; detune?: number } = {}): void {
    const ctx = this.ctx!
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.value = f
    if (o.detune) osc.detune.value = o.detune
    const g = ctx.createGain()
    const atk = o.attack ?? 0.005
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(peak, t + atk)
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(atk + 0.01, dur))
    let head: AudioNode = osc
    if (o.cutoff) {
      const fl = ctx.createBiquadFilter()
      fl.type = "lowpass"
      fl.Q.value = o.q ?? 0.7
      fl.frequency.setValueAtTime(o.cutoff, t)
      if (o.cutoffEnd) fl.frequency.exponentialRampToValueAtTime(o.cutoffEnd, t + dur)
      osc.connect(fl)
      head = fl
    }
    head.connect(g).connect(this.beatBus!)
    osc.start(t)
    osc.stop(t + dur + 0.05)
  }

  private echo(type: OscillatorType, f: number, t: number, dur: number, peak: number, gap: number, n: number, cutoff: number): void {
    for (let i = 0; i < n; i++) this.voice(type, f, t + i * gap, dur, peak * Math.pow(0.42, i), { cutoff: cutoff * Math.pow(0.7, i), attack: 0.006 })
  }

  setScales(ids: (string | null)[]): void {
    const next = [0, 1, 2].map((i) => ids[i] ?? null)
    const changed = next[this.actIdx()] !== this.scaleIds[this.actIdx()]
    this.scaleIds = next
    if (changed && this.ctx) this.nextPad = 0
  }

  scaleOf(act: number): number[] {
    return scaleById(this.scaleIds[act] ?? DEFAULT_SCALES[act])
  }

  currentAct(): number {
    return this.actIdx()
  }

  previewScale(act: number, id: string): number {
    if (!this.ctx || !this.enabled) return 0
    const sc = scaleById(id)
    const base = ([55, 49, 41.2][act] ?? 55) * 8
    const gap = 0.16
    for (let i = 0; i <= 7; i++) {
      const semi = sc[i % 7] + (i === 7 ? 12 : 0)
      this.pad("triangle", base * Math.pow(2, semi / 12), 0.45, 0.07, 0.01, i * gap)
    }
    ;[0, 2, 4].forEach((d, i) => this.pad("sine", base * Math.pow(2, sc[d] / 12) / 2, 1.4, 0.04, 0.05, 8 * gap + i * 0.02))
    return gap
  }

  private goaScale(deg: number, act = this.actIdx()): number {
    const sc = this.scaleOf(act)
    const o = Math.floor(deg / 7)
    return Math.pow(2, o + sc[((deg % 7) + 7) % 7] / 12)
  }

  private fit(m: number, act = this.actIdx()): number {
    const id = this.scaleIds[act]
    if (!id || id === DEFAULT_SCALES[act]) return m
    const semi = Math.round(12 * Math.log2(m))
    const oct = Math.floor(semi / 12)
    const pc = semi - oct * 12
    const def = scaleById(DEFAULT_SCALES[act])
    let idx = def.indexOf(pc)
    if (idx < 0) idx = def.reduce((b, v, i) => (Math.abs(v - pc) < Math.abs(def[b] - pc) ? i : b), 0)
    return Math.pow(2, oct + scaleById(id)[idx] / 12)
  }

  private n(deg: number, oct = 3): number {
    return this.root() * Math.pow(2, oct) * this.goaScale(deg)
  }

  private goaBass(t: number, st: number, bar: number, len: number, amt: number): void {
    if (st % 4 !== 2) return
    const prog = [0, 0, 1, -1]
    const deg = prog[(bar >> 1) % 4] + (st === 14 && bar % 4 === 3 ? 4 : 0)
    const m = this.goaScale(deg)
    this.voice("triangle", this.root() * m * 2, t, len * 2.6, 0.06 * amt, { cutoff: 700, cutoffEnd: 240, attack: 0.008 })
    this.voice("sine", this.root() * m, t, len * 2.4, 0.08 * amt, { attack: 0.01 })
  }

  private goaLead(t: number, st: number, bar: number, len: number, amt: number): void {
    const motifs = [
      [1, 0, 5, 0, 3, 0, 8, 0, 2, 0, 0, 5, 0, 0, 3, 0],
      [8, 0, 0, 5, 0, 0, 6, 0, 5, 0, 3, 0, 1, 0, 0, 0],
      [5, 0, 3, 0, 2, 0, 1, 0, 0, 0, 3, 0, 5, 0, 0, 0],
    ]
    const d = motifs[(bar >> 2) % motifs.length][st]
    if (!d) return
    const open = 900 + 1500 * (0.5 + 0.5 * Math.sin(bar / 3)) + this.danger * 800
    this.echo("triangle", this.root() * 8 * this.goaScale(d - 1), t, len * 1.8, 0.012 * amt, len * 3, 3, open)
  }

  private psyBass(t: number, st: number, bar: number, len: number, amt: number): void {
    if (st % 4 === 0) return
    const ctx = this.ctx!
    const run = [[1, 1, 1], [1, 1, 1.059], [1, 1.26, 1], [1, 1, 2]][(bar + (st >> 2)) % 4]
    const slot = (st % 4) - 1
    const m = this.fit(run[slot])
    const freq = this.root() * m
    // Slight sidechain duck on the 16th right after the kick for a smooth rolling K-b-b-b groove
    const vel = [0.78, 1.0, 0.92][slot] * amt
    const atk = 0.009
    const hold = len * 0.68
    const rel = len * 0.98

    // Warm sawtooth through cascaded 24 dB/oct gentle lowpass (no harsh Q=4 click)
    const o = ctx.createOscillator()
    o.type = "sawtooth"
    o.frequency.setValueAtTime(freq, t)
    const f1 = ctx.createBiquadFilter()
    f1.type = "lowpass"
    f1.Q.value = 0.9
    const cutStart = 520 + this.danger * 340
    f1.frequency.setValueAtTime(cutStart, t)
    f1.frequency.exponentialRampToValueAtTime(115, t + len * 0.82)
    const f2 = ctx.createBiquadFilter()
    f2.type = "lowpass"
    f2.Q.value = 0.7
    f2.frequency.setValueAtTime(cutStart * 1.15, t)
    f2.frequency.exponentialRampToValueAtTime(140, t + len * 0.85)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(0.11 * vel, t + atk)
    g.gain.linearRampToValueAtTime(0.085 * vel, t + hold)
    g.gain.linearRampToValueAtTime(0, t + rel)
    o.connect(f1).connect(f2).connect(g).connect(this.beatBus!)
    o.start(t)
    o.stop(t + len + 0.005)

    // Clean full-body sine sub with click-free envelope (>2 cycles of 41.2 Hz)
    const sub = ctx.createOscillator()
    sub.frequency.setValueAtTime(freq, t)
    const sg = ctx.createGain()
    sg.gain.setValueAtTime(0, t)
    sg.gain.linearRampToValueAtTime(0.115 * vel, t + atk)
    sg.gain.linearRampToValueAtTime(0.09 * vel, t + hold)
    sg.gain.linearRampToValueAtTime(0, t + rel)
    sub.connect(sg).connect(this.beatBus!)
    sub.start(t)
    sub.stop(t + len + 0.005)
  }

  private acidStep(t: number, st: number, bar: number, len: number, amt: number): void {
    const gate = [1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 0, 1]
    if (!gate[st]) return
    const seq = [
      [1, 1, 2, 1.059, 1, 1.5, 1.26, 1, 2, 1, 1.587, 1, 1.335, 1, 1.782, 2],
      [1, 2, 1, 1.26, 1.335, 1, 1.5, 1.059, 1, 1.26, 2, 1, 1.587, 1.5, 1.335, 1.26],
    ][(bar >> 2) % 2]
    const ctx = this.ctx!
    const accent = st % 4 === 0 || st === 7 || st === 13
    const o = ctx.createOscillator()
    o.type = "sawtooth"
    o.frequency.setValueAtTime(this.root() * 4 * this.fit(seq[st]), t)
    const f = ctx.createBiquadFilter()
    f.type = "lowpass"
    f.Q.value = 16
    const sweep = 0.5 + 0.5 * Math.sin((bar * 16 + st) / 22)
    f.frequency.setValueAtTime(300 + (accent ? 2600 : 1400) * sweep * (0.6 + this.danger * 0.6), t)
    f.frequency.exponentialRampToValueAtTime(260, t + len * 0.9)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime((accent ? 0.02 : 0.013) * amt, t + 0.004)
    g.gain.exponentialRampToValueAtTime(0.0001, t + len * 0.95)
    o.connect(f).connect(g).connect(this.beatBus!)
    o.start(t)
    o.stop(t + len)
  }

  private goaDrums(t: number, st: number, bar: number, len: number, amt: number, L: Set<string>): void {
    if (L.has("kick") && st % 4 === 0) {
      const ctx = this.ctx!
      const o = ctx.createOscillator()
      o.frequency.setValueAtTime(95, t)
      o.frequency.exponentialRampToValueAtTime(44, t + 0.1)
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.1 * amt, t)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2)
      o.connect(g).connect(this.beatBus!)
      o.start(t)
      o.stop(t + 0.22)
    }
    if (L.has("hats") && st % 4 === 2) this.noiseHit(t, "highpass", 9000, 0.005 * amt, 0.05)
    if (L.has("ride") && st % 4 === 3 && bar % 2 === 1) this.noiseHit(t, "highpass", 10000, 0.0025 * amt, 0.03)
    if (L.has("snare") && st === 12 && (bar % 2 === 1 || this.drumVar >= 2)) this.noiseHit(t, "bandpass", 1500, 0.012 * amt, 0.14)
    if (L.has("roll") && bar % 8 === 7 && st >= 12) this.noiseHit(t, "bandpass", 3000 + (st - 12) * 600, 0.004 * amt * (st - 11), 0.05)
  }

  private bassStep(t: number, st: number, bar: number, len: number, amt: number): void {
    if (this.actIdx() === 1) return this.goaBass(t, st, bar, len, amt)
    if (this.actIdx() === 2) return this.psyBass(t, st, bar, len, amt)
    const BANKS: Record<number, number>[][] = [
      [
        { 0: 1, 3: 1, 6: 1.5, 10: 1, 13: bar % 2 ? 1.335 : 1 },
        { 0: 1, 6: 1.189, 8: 1, 11: 0.891, 14: bar % 2 ? 1.5 : 1.335 },
        { 0: 1, 2: 1, 4: 1.189, 7: 1, 10: 1.335, 12: 1, 14: 1.5 },
      ],
      [
        { 0: 1, 3: 1.335, 6: 1, 8: 1.5, 11: 1.335, 14: bar % 2 ? 1.782 : 1.5 },
        { 0: 1, 4: 1.122, 7: 1, 10: 0.891, 12: 1, 15: bar % 2 ? 1.335 : 1.122 },
        { 0: 1, 2: 1, 3: 1.5, 6: 1, 8: 1.335, 10: 1, 11: 1.5, 14: 1.122 },
      ],
      [
        { 0: 1, 3: 1.059, 6: 1, 9: 1.414, 12: 1, 14: bar % 2 ? 1.059 : 0.944 },
        { 0: 1, 1: 1, 4: 1.059, 7: 1, 8: 1, 11: 1.414, 13: 1.189 },
        { 0: 1, 2: 1.059, 4: 1, 6: 1.414, 8: 1, 10: 1.059, 12: 1.189, 14: 1.414 },
      ],
    ]
    const raw = BANKS[this.actIdx()][this.bassVar][st]
    if (!raw) return
    const m = this.fit(raw)
    const ctx = this.ctx!
    const base = this.root() * m
    const reese = this.bassVar === 2
    for (const det of reese ? [-9, 9] : [0]) {
      const o = ctx.createOscillator()
      o.type = reese ? "sawtooth" : "sine"
      o.frequency.setValueAtTime(base, t)
      o.detune.value = det
      const g = ctx.createGain()
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime((reese ? 0.035 : 0.11) * amt, t + 0.01)
      g.gain.setTargetAtTime(0, t + len * 1.4, 0.05)
      if (reese) {
        const f = ctx.createBiquadFilter()
        f.type = "lowpass"
        f.frequency.setValueAtTime(220, t)
        f.frequency.linearRampToValueAtTime(700, t + len * 1.2)
        o.connect(f).connect(g).connect(this.beatBus!)
      } else o.connect(g).connect(this.beatBus!)
      o.start(t)
      o.stop(t + len * 3)
    }
  }

  private arpStep(t: number, st: number, bar: number, len: number, amt: number): void {
    if (this.actIdx() === 1) return this.goaLead(t, st, bar, len, amt)
    if (this.actIdx() === 2) return this.acidStep(t, st, bar, len, amt)
    const fast = this.danger > 0.6
    if (!fast && st % 2 === 1) return
    const seqs = [
      [
        [1, 1.189, 1.5, 2, 1.5, 1.189, 1, 0.891],
        [1, 1.5, 2, 2.378, 2, 1.5, 1.189, 1.5],
        [2, 1.782, 1.5, 1.189, 1, 1.189, 1.5, 1.782],
      ],
      [
        [1, 1.059, 1.5, 2, 1.587, 1.5, 1.059, 1],
        [1.5, 1.587, 2, 2.118, 2, 1.587, 1.5, 1.189],
        [2, 2.118, 1.782, 1.587, 1.5, 1.335, 1.189, 1.059],
      ],
      [
        [1, 1.059, 1.414, 1.5, 1.414, 1.059, 1, 0.944],
        [2, 1.888, 1.414, 1.189, 1.059, 1.189, 1.414, 1.888],
        [1, 1.5, 2.118, 2, 1.414, 1.059, 1.5, 1.414],
      ],
    ][this.actIdx()]
    const seq = seqs[(bar >> 2) % seqs.length]
    const m = this.fit(seq[(fast ? st : st >> 1) % seq.length])
    const ctx = this.ctx!
    const o = ctx.createOscillator()
    o.type = (["triangle", "square", "sawtooth"] as OscillatorType[])[this.actIdx()]
    o.frequency.value = this.root() * 8 * m
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime([0.0055, 0.0032, 0.0026][this.actIdx()] * amt * (st % 4 === 0 ? 1.4 : 1), t + 0.005)
    g.gain.setTargetAtTime(0, t + len * 0.5, 0.04)
    o.connect(g).connect(this.beatBus!)
    o.start(t)
    o.stop(t + len * 2)
  }

  private padChord(t: number, bar: number, dur: number, amt: number): void {
    const ctx = this.ctx!
    const chords = [
      [
        [1, 1.189, 1.5],
        [0.891, 1.122, 1.335],
        [1, 1.335, 1.5],
        [0.891, 1.189, 1.335],
      ],
      [
        [1, 1.189, 1.5],
        [1, 1.189, 1.5],
        [1.059, 1.335, 1.587],
        [0.891, 1.059, 1.335],
      ],
      [
        [1, 1.26, 1.5],
        [1.059, 1.335, 1.587],
        [1, 1.26, 1.5],
        [0.891, 1.059, 1.335],
      ],
    ][this.actIdx()]
    const ch = chords[(bar >> 1) % chords.length]
    for (const m of ch) {
      const o = ctx.createOscillator()
      o.type = "sawtooth"
      o.frequency.value = this.root() * 4 * this.fit(m)
      o.detune.value = (Math.random() - 0.5) * 8
      const f = ctx.createBiquadFilter()
      f.type = "lowpass"
      f.frequency.value = 900 + this.danger * 1200
      const g = ctx.createGain()
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(0.006 * amt, t + dur * 0.3)
      g.gain.setTargetAtTime(0, t + dur * 0.7, dur * 0.15)
      o.connect(f).connect(g).connect(this.beatBus!)
      o.start(t)
      o.stop(t + dur * 1.3)
    }
  }

  private drumStep(t: number, st: number, bar: number, len: number, amt: number, L: Set<string>): void {
    const ctx = this.ctx!
    if (this.actIdx() === 1) return this.goaDrums(t, st, bar, len, amt, L)
    const A: number = this.actIdx() === 2 ? 1 : 0
    const KICKS = [
      [[0, 10], [0, 2, 10, 11], [0, 11], [0, 6, 10]],
      [[0, 4, 8, 12], [0, 4, 8, 12], [0, 4, 8, 12, 14], [0, 4, 8, 12]],
      [[0], [0, 10], [0, 3], [0, 10, 11]],
    ][A]
    const SNARES = [
      [[4, 12], [4, 7, 12, 15], [8], [4, 12]],
      [[4, 12], [4, 12], [12], [4, 12, 15]],
      [[8], [8], [8, 14], [8, 15]],
    ][A]
    const GHOSTS = [
      [[7, 9], [9, 14], [3, 13], [7, 9, 15]],
      [[7, 15], [11, 15], [3, 7], [15]],
      [[5, 13], [6, 13, 15], [3, 11, 13], [2, 6, 13]],
    ][A]
    const v = this.drumVar
    const kickHere = KICKS[v].includes(st) || (A === 0 && bar % 4 === 3 && st === 6) || (A === 0 && v === 3 && bar % 2 === 1 && st === 14)
    if (L.has("kick") && kickHere) {
      const o = ctx.createOscillator()
      o.frequency.setValueAtTime(A === 1 ? 140 : 110, t)
      o.frequency.exponentialRampToValueAtTime(A === 2 ? 36 : 42, t + (A === 2 ? 0.18 : 0.12))
      const g = ctx.createGain()
      g.gain.setValueAtTime((A === 2 ? 0.14 : A === 1 ? 0.14 : 0.11) * amt, t)
      g.gain.exponentialRampToValueAtTime(0.0001, t + (A === 1 ? 0.13 : A === 2 ? 0.3 : 0.18))
      o.connect(g).connect(this.beatBus!)
      o.start(t)
      o.stop(t + 0.2)
    }
    if (L.has("snare") && SNARES[v].includes(st)) {
      const main = A === 2 ? st === 8 : !(st === 7 || st === 15)
      this.noiseHit(t, "bandpass", A === 1 ? 2400 : 1700, (main ? (A === 2 ? 0.04 : A === 1 ? 0.02 : 0.086) : (A === 0 ? 0.051 : 0.016)) * amt, A === 2 && main ? 0.22 : 0.09)
      if (A === 2 && main) {
        const o = ctx.createOscillator()
        o.frequency.setValueAtTime(220, t)
        o.frequency.exponentialRampToValueAtTime(120, t + 0.08)
        const g = ctx.createGain()
        g.gain.setValueAtTime(0.03 * amt, t)
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12)
        o.connect(g).connect(this.beatBus!)
        o.start(t)
        o.stop(t + 0.15)
      }
    }
    if (A === 1 && L.has("hats") && st % 4 === 2) this.noiseHit(t, "highpass", 6500, 0.009 * amt, 0.09)
    if (L.has("ghost") && (GHOSTS[v].includes(st) || (st === 15 && bar % 2 === 1))) this.noiseHit(t, "bandpass", 1900, (A === 0 ? 0.011 : 0.006) * amt, 0.04)
    const hat16 = this.danger > 0.5 || A === 1
    if (A === 2 && L.has("hats") && bar % 2 === 1 && st >= 12) this.noiseHit(t + len * 0.66, "highpass", 7500, 0.004 * amt, 0.02)
    if (A === 2 && L.has("snare") && (st === 2 || st === 10) && bar % 2 === 0) {
      const o = ctx.createOscillator()
      o.type = "square"
      o.frequency.setValueAtTime(this.root() * 24, t)
      o.frequency.exponentialRampToValueAtTime(this.root() * 12, t + 0.06)
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.006 * amt, t)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09)
      o.connect(g).connect(this.beatBus!)
      o.start(t)
      o.stop(t + 0.1)
    }
    if (L.has("hats") && (hat16 || st % 2 === 0)) this.noiseHit(t, "highpass", 7000, (st % 4 === 2 ? 0.006 : 0.0035) * amt, 0.02)
    if (L.has("ride") && st % 4 === 2) this.noiseHit(t, "bandpass", 5200, 0.004 * amt, 0.12)
    if (L.has("roll") && bar % 4 === 3 && st >= 12) {
      this.noiseHit(t, "highpass", 7500, 0.0045 * amt, 0.015)
      this.noiseHit(t + len / 2, "highpass", 7500, 0.0045 * amt, 0.015)
      if (st >= 14) this.noiseHit(t + len / 4, "bandpass", 2100, 0.006 * amt, 0.02)
    }
    if (L.has("stab") && bar % 2 === 1 && st === 6) {
      const base = this.root() * 4
      for (const m of [[1, 1.19, 1.5], [1, 1.335, 1.5], [1, 1.26, 1.5]][A]) {
        const o = ctx.createOscillator()
        o.type = "triangle"
        o.frequency.value = base * this.fit(m)
        const g = ctx.createGain()
        g.gain.setValueAtTime(0, t)
        g.gain.linearRampToValueAtTime(0.008 * amt, t + 0.02)
        g.gain.setTargetAtTime(0, t + 0.08, 0.12)
        o.connect(g).connect(this.beatBus!)
        o.start(t)
        o.stop(t + 0.7)
      }
    }
    if (this.danger > 0.75 && st === 0 && bar % 2 === 0) {
      const o = ctx.createOscillator()
      o.type = "square"
      o.frequency.setValueAtTime(this.root() * 16, t)
      o.frequency.setValueAtTime(this.root() * 16 * this.fit(1.4983), t + len * 4)
      const g = ctx.createGain()
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(0.0025 * amt, t + 0.02)
      g.gain.setTargetAtTime(0, t + len * 7, 0.05)
      o.connect(g).connect(this.beatBus!)
      o.start(t)
      o.stop(t + len * 9)
    }
  }

  private startAmbient(): void {
    const ctx = this.ctx!
    this.ambBus = ctx.createGain()
    this.ambBus.gain.value = 0
    const delay = ctx.createDelay(1.5)
    delay.delayTime.value = 0.42
    const fb = ctx.createGain()
    fb.gain.value = 0.38
    const wet = ctx.createGain()
    wet.gain.value = 0.5
    this.ambBus.connect(this.master!)
    this.ambBus.connect(delay)
    delay.connect(fb).connect(delay)
    delay.connect(wet).connect(this.master!)
    if (this.noise) {
      const src = ctx.createBufferSource()
      src.buffer = this.noise
      src.loop = true
      const f = ctx.createBiquadFilter()
      f.type = "bandpass"
      f.frequency.value = 500
      f.Q.value = 0.8
      const lfo = ctx.createOscillator()
      lfo.frequency.value = 0.05
      const lg = ctx.createGain()
      lg.gain.value = 300
      lfo.connect(lg).connect(f.frequency)
      lfo.start()
      const g = ctx.createGain()
      g.gain.value = 0.05
      src.connect(f).connect(g).connect(this.ambBus)
      src.start()
    }
    this.ambBus.gain.setTargetAtTime(this.combat ? AMB_COMBAT : AMB_IDLE, ctx.currentTime, 2)
    window.setInterval(() => this.ambientTick(), 250)
  }

  private ambientTick(): void {
    const ctx = this.ctx
    if (!ctx || !this.ambBus || this.paused) return
    const now = ctx.currentTime
    const root = this.root() * 4
    const A = this.actIdx()
    if (A > 0 && !this.combat) this.ambientGrid(now, A, root)
    if (!this.combat && now >= this.nextPad) {
      this.nextPad = now + [6, 5, 4][A] + Math.random() * [3, 2, 2][A]
      const chords = [
        [[1, 1.5, 2.378], [0.891, 1.335, 2], [1, 1.189, 1.5]],
        [[1, 1.5, 2], [1, 1.189, 2]],
        [[1, 1.5, 2], [1, 1.26, 2]],
      ][A]
      const ch = chords[Math.floor(Math.random() * chords.length)]
      for (const m of ch) {
        const o = ctx.createOscillator()
        o.type = (["triangle", "sine", "sine"] as OscillatorType[])[A]
        o.frequency.value = root * this.fit(m)
        o.detune.value = (Math.random() - 0.5) * 6
        const f = ctx.createBiquadFilter()
        f.type = "lowpass"
        f.frequency.value = [1100, 1400, 1300][A]
        const g = ctx.createGain()
        g.gain.setValueAtTime(0, now)
        g.gain.linearRampToValueAtTime([0.045, 0.038, 0.032][A], now + 2.2)
        g.gain.setTargetAtTime(0, now + 4.8, 1.5)
        o.connect(f).connect(g).connect(this.ambBus)
        o.start(now)
        o.stop(now + 10)
      }
    }
    if (A === 0 && now >= this.nextBell) {
      this.nextBell = now + 1.8 + Math.random() * 3.0
      const penta = [1, 1.189, 1.335, 1.5, 1.782, 2, 2.378, 2.67]
      const m = this.fit(penta[Math.floor(Math.random() * penta.length)])
      const o = ctx.createOscillator()
      o.type = "sine"
      o.frequency.value = root * 4 * m
      const g = ctx.createGain()
      g.gain.setValueAtTime(0, now)
      g.gain.linearRampToValueAtTime(0.035, now + 0.01)
      g.gain.exponentialRampToValueAtTime(0.0001, now + 2.4)
      o.connect(g).connect(this.ambBus)
      o.start(now)
      o.stop(now + 2.5)
    }
  }

  private noiseHit(t: number, type: BiquadFilterType, freq: number, peak: number, dur: number): void {
    const ctx = this.ctx!
    if (!this.noise || peak <= 0.0005) return
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const f = ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = freq
    const g = ctx.createGain()
    g.gain.setValueAtTime(peak, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    src.connect(f).connect(g).connect(this.beatBus!)
    src.start(t, Math.random() * 0.5)
    src.stop(t + dur + 0.02)
  }

  setDrone(act: number, corruption: number): void {
    const prev = this.droneTarget.act
    this.droneTarget = { act, corruption }
    if (this.actKnown && act > prev) this.actSting(act)
    this.actKnown = true
    this.applyDrone()
  }

  private ambNote(type: OscillatorType, f: number, at: number, dur: number, peak: number, f1 = f): void {
    const ctx = this.ctx!
    const o = ctx.createOscillator()
    o.type = type
    o.frequency.setValueAtTime(f, at)
    if (f1 !== f) o.frequency.exponentialRampToValueAtTime(f1, at + dur)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, at)
    g.gain.linearRampToValueAtTime(peak, at + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    o.connect(g).connect(this.ambBus!)
    o.start(at)
    o.stop(at + dur + 0.05)
  }

  private ambHit(at: number, type: BiquadFilterType, freq: number, peak: number, dur: number): void {
    const ctx = this.ctx!
    if (!this.noise) return
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const f = ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = freq
    const g = ctx.createGain()
    g.gain.setValueAtTime(peak, at)
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    src.connect(f).connect(g).connect(this.ambBus!)
    src.start(at, Math.random() * 0.5)
    src.stop(at + dur + 0.02)
  }

  private ambientGrid(now: number, A: number, root: number): void {
    const eighth = 60 / AMB_BPM[A] / 2
    if (this.nextAmbBeat < now - 0.5) this.nextAmbBeat = now + 0.1
    while (this.nextAmbBeat < now + 0.4) {
      const t = this.nextAmbBeat
      const i = this.ambBeat++
      const st = i % 8
      const bar = Math.floor(i / 8)
      if (st === 0 || st === 4) this.ambNote("sine", this.root() * 2, t, 0.5, st === 0 ? 0.07 : 0.045, this.root() * 1.4)
      const arp = [[0, 4, 7, 1], [1, 5, 8, 4], [0, 2, 4, 7], [-1, 3, 6, 1]][bar % 4].map((d) => this.goaScale(d))
      if (A === 2) {
        if ([1, 0, 1, 1, 0, 1, 1, 1][st]) this.ambNote(st % 2 ? "sawtooth" : "triangle", root * 2 * arp[st % 4], t, eighth * 1.6, st % 2 ? 0.012 : 0.022)
      } else if ([1, 0, 1, 0, 1, 0, 0, 1][st]) this.ambNote("triangle", root * 2 * arp[st % 4], t, eighth * 2.2, 0.018)
      if (st % 2 === 1) this.ambHit(t, "highpass", 8000, 0.006, 0.04)
      this.nextAmbBeat += eighth
    }
  }

  private actSting(act: number): void {
    if (!this.ctx || !this.ambBus) return
    const t = this.ctx.currentTime + 0.05
    const r = ([55, 49, 41.2][Math.min(2, act - 1)] ?? 55) * 4
    this.ambHit(t, "bandpass", 300, 0.08, 2.2)
    this.ambNote("sawtooth", r / 4, t, 2.4, 0.05, r / 2)
    this.ambNote("sine", r / 4, t + 2.2, 2.5, 0.16, r / 8)
    this.ambHit(t + 2.2, "lowpass", 400, 0.12, 1.6)
    const ai = Math.max(0, Math.min(2, act - 1))
    ;[0, 2, 4, 7, 9].forEach((d, i) => this.ambNote(i % 2 ? "triangle" : "sawtooth", r * this.goaScale(d, ai), t + 2.2 + i * 0.09, 3.2, 0.03))
    this.nextAmbBeat = t + 4.4
    this.ambBeat = 0
  }

  private applyDrone(): void {
    if (!this.ctx || !this.droneOsc.length) return
    const { act, corruption } = this.droneTarget
    const base = [55, 49, 41.2][Math.min(2, act - 1)] ?? 55
    const t = this.ctx.currentTime
    this.droneOsc[0].frequency.setTargetAtTime(base, t, 1.5)
    this.droneOsc[1].frequency.setTargetAtTime(act === 2 ? base * 2.0 : base * 1.4983, t, 1.5)
    this.droneOsc[2].frequency.setTargetAtTime(base * 2.0, t, 1.5)
    ;(this.droneNodes[2] as GainNode).gain.setTargetAtTime(Math.min(0.28, (corruption / 30) * 0.28), t, 1)
    if (!this.combat && this.droneBus) this.droneBus.gain.setTargetAtTime(DRONE_IDLE[this.actIdx()], t, 1)
  }
}

export const audio = new Synth()
