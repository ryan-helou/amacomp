/**
 * The house band: a drum loop, a bass line and the sound effects, all made in
 * the browser, so there is no audio file to load on restaurant wifi. It only
 * ever starts from a tap, which is also the only way iOS lets it.
 */
export type Sfx = "pop" | "ding" | "buzz" | "horn" | "sad" | "roll";

const ROOTS = [55, 55, 43.65, 49, 55, 55, 65.41, 49];
const STEP = 60 / 114 / 4;

export class Band {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private at = 0;
  private step = 0;

  start() {
    if (this.timer) return;
    this.ctx ??= new AudioContext();
    void this.ctx.resume();
    if (!this.out) {
      this.out = this.ctx.createGain();
      this.out.gain.value = 0.5;
      this.out.connect(this.ctx.destination);
    }
    this.at = this.ctx.currentTime + 0.05;
    this.timer = setInterval(() => this.schedule(), 90);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    void this.ctx?.suspend();
  }

  private schedule() {
    if (!this.ctx) return;
    // A phone that slept comes back far behind; skip ahead, don't machine-gun.
    if (this.at < this.ctx.currentTime) this.at = this.ctx.currentTime + 0.02;
    while (this.at < this.ctx.currentTime + 0.28) {
      const s = this.step % 16;
      const root = ROOTS[Math.floor(this.step / 16) % ROOTS.length];
      if (s % 4 === 0) this.tone(130, 0.2, "sine", 0.85, this.at, 42);
      if (s === 4 || s === 12) this.noise(0.13, 0.26, this.at, 1500);
      if (s % 2 === 0) this.noise(0.03, s % 4 === 2 ? 0.13 : 0.05, this.at, 7500);
      if ([0, 3, 6, 10, 13].includes(s)) this.tone(root * (s === 6 ? 2 : 1), 0.17, "sawtooth", 0.16, this.at);
      if (s === 2 || s === 8 || s === 11) for (const r of [4, 4.76, 6]) this.tone(root * r, 0.12, "triangle", 0.055, this.at);
      this.step++;
      this.at += STEP;
    }
  }

  private tone(f: number, len: number, type: OscillatorType, vol: number, at: number, to?: number) {
    if (!this.ctx || !this.out) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, at);
    if (to) o.frequency.exponentialRampToValueAtTime(to, at + len);
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + len);
    o.connect(g).connect(this.out);
    o.start(at);
    o.stop(at + len + 0.02);
  }

  private noise(len: number, vol: number, at: number, hp: number) {
    if (!this.ctx || !this.out) return;
    const buf = this.ctx.createBuffer(1, Math.ceil(this.ctx.sampleRate * len), this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = "highpass";
    f.frequency.value = hp;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(this.out);
    src.start(at);
  }

  play(name: Sfx) {
    if (!this.ctx || !this.timer) return;
    const t = this.ctx.currentTime + 0.01;
    if (name === "pop") this.tone(420, 0.09, "sine", 0.4, t, 880);
    if (name === "ding") [880, 1108.7, 1318.5].forEach((f, i) => this.tone(f, 0.4, "triangle", 0.3, t + i * 0.07));
    if (name === "buzz") this.tone(118, 0.34, "square", 0.24, t, 92);
    if (name === "horn") for (const s of [0, 0.17, 0.34]) for (const f of [466, 470, 700]) this.tone(f, s === 0.34 ? 0.7 : 0.13, "sawtooth", 0.13, t + s, f * 0.96);
    if (name === "sad") [311, 293, 277, 261].forEach((f, i) => this.tone(f, i === 3 ? 1 : 0.32, "sawtooth", 0.2, t + i * 0.33, f * (i === 3 ? 0.88 : 0.98)));
    if (name === "roll") for (let i = 0; i < 34; i++) this.noise(0.06, 0.06 + i * 0.008, t + i * 0.05, 900);
  }
}
