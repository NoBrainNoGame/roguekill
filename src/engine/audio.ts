export type Sfx =
  | "ui"
  | "card"
  | "move"
  | "charge"
  | "windup"
  | "hit"
  | "heroHit"
  | "block"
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
  | "door"
  | "heal"
  | "create"
  | "relic"
  | "exhaust"

class Synth {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private sfxBus: GainNode | null = null
  private droneBus: GainNode | null = null
  private noise: AudioBuffer | null = null
  private droneNodes: AudioNode[] = []
  private droneOsc: OscillatorNode[] = []
  private droneTarget = { act: 1, corruption: 0 }
  enabled = true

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
    }
    if (this.ctx.state === "suspended") void this.ctx.resume()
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

  play(name: Sfx): void {
    if (!this.ctx || !this.enabled) return
    switch (name) {
      case "ui":
        this.tone("square", 880, 660, 0.04, 0.12)
        break
      case "card":
        this.tone("triangle", 320, 720, 0.08, 0.25)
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
        this.tone("sine", 1250, 1180, 0.09, 0.15)
        this.tone("sine", 1870, 1800, 0.09, 0.1)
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
        this.tone("sawtooth", 233, 220, 0.3, 0.1, 0, 0)
        this.tone("sawtooth", 247, 230, 0.3, 0.1, 0, 30)
        this.tone("sine", 466, 440, 0.3, 0.1)
        break
      case "summon":
        for (let i = 0; i < 3; i++) this.tone("sine", 300 + i * 120, 500 + i * 140, 0.06, 0.15, i * 0.05)
        break
      case "draw":
        this.burst(0.03, 4000, 1, 0.1, "highpass")
        break
      case "turn":
        this.tone("sine", 98, 96, 0.6, 0.25)
        this.tone("sine", 147, 145, 0.6, 0.12)
        break
      case "reward":
        ;[523, 587, 659, 740, 831].forEach((f, i) => this.tone("triangle", f, f, 0.12, 0.15, i * 0.06))
        break
      case "error":
        this.tone("square", 110, 100, 0.09, 0.15)
        break
      case "glitch":
        for (let i = 0; i < 5; i++) this.tone("square", 200 + Math.random() * 3000, 100 + Math.random() * 2000, 0.02, 0.08, i * 0.02)
        break
      case "door":
        this.tone("sine", 60, 50, 0.5, 0.35)
        this.burst(0.4, 300, 1, 0.15, "lowpass", 0.05)
        break
      case "create":
        for (let i = 0; i < 4; i++) this.tone("sine", 900 + i * 260, 1300 + i * 300, 0.07, 0.07, i * 0.035)
        this.burst(0.15, 5000, 2, 0.06, "highpass", 0.02)
        break
      case "relic":
        this.tone("triangle", 1320, 1760, 0.09, 0.09)
        this.tone("sine", 1980, 2640, 0.12, 0.05, 0.04)
        break
      case "exhaust":
        this.burst(0.32, 2200, 2.5, 0.22, "bandpass", 0, 300)
        this.tone("sawtooth", 420, 70, 0.3, 0.12)
        break
      case "heal":
        this.tone("sine", 440, 880, 0.2, 0.15)
        this.tone("sine", 660, 1320, 0.2, 0.1, 0.05)
        break
    }
  }

  private startDrone(): void {
    const ctx = this.ctx!
    const filter = ctx.createBiquadFilter()
    filter.type = "lowpass"
    filter.frequency.value = 260
    filter.Q.value = 6
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.07
    const lfoGain = ctx.createGain()
    lfoGain.gain.value = 140
    lfo.connect(lfoGain).connect(filter.frequency)
    lfo.start()
    const freqs = [55, 82.4, 110.5]
    this.droneOsc = freqs.map((f, i) => {
      const o = ctx.createOscillator()
      o.type = i === 1 ? "sawtooth" : "sine"
      o.frequency.value = f
      o.detune.value = i * 7
      const g = ctx.createGain()
      g.gain.value = i === 2 ? 0 : 0.5
      o.connect(g).connect(filter)
      o.start()
      this.droneNodes.push(g)
      return o
    })
    filter.connect(this.droneBus!)
    this.droneBus!.gain.setTargetAtTime(0.09, ctx.currentTime, 2)
    this.applyDrone()
  }

  setDrone(act: number, corruption: number): void {
    this.droneTarget = { act, corruption }
    this.applyDrone()
  }

  private applyDrone(): void {
    if (!this.ctx || !this.droneOsc.length) return
    const { act, corruption } = this.droneTarget
    const base = [55, 49, 41.2][Math.min(2, act - 1)] ?? 55
    const t = this.ctx.currentTime
    this.droneOsc[0].frequency.setTargetAtTime(base, t, 1.5)
    this.droneOsc[1].frequency.setTargetAtTime(base * 1.498, t, 1.5)
    this.droneOsc[2].frequency.setTargetAtTime(base * 2.12, t, 1.5)
    ;(this.droneNodes[2] as GainNode).gain.setTargetAtTime(Math.min(0.5, corruption / 30), t, 1)
  }
}

export const audio = new Synth()
