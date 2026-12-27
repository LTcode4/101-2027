type Wave = 'sine' | 'square' | 'sawtooth' | 'triangle';
type FilterKind = 'lowpass' | 'bandpass' | 'highpass';
interface ToneOptions {
  slide?: number;
  delay?: number;
  at?: number;
  out?: AudioNode;
  attack?: number;
}

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

const BPM = 96;
const QUARTER = 60 / BPM;
const STEPS = 16;
const MELODY = [
  [76, 0, 0, 0, 79, 0, 76, 0, 74, 0, 72, 0, 74, 0, 76, 0],
  [74, 0, 0, 0, 0, 0, 71, 0, 74, 0, 79, 0, 0, 0, 0, 0],
  [72, 0, 0, 0, 76, 0, 81, 0, 79, 0, 76, 0, 72, 0, 76, 0],
  [77, 0, 76, 0, 74, 0, 72, 0, 74, 0, 0, 0, 0, 0, 0, 0],
  [79, 0, 0, 0, 84, 0, 0, 0, 83, 0, 84, 0, 86, 0, 88, 0],
  [86, 0, 0, 0, 83, 0, 0, 0, 79, 0, 0, 0, 81, 0, 83, 0],
  [84, 0, 0, 0, 88, 0, 0, 0, 86, 0, 84, 0, 81, 0, 79, 0],
  [81, 0, 0, 0, 79, 0, 77, 0, 76, 0, 74, 0, 72, 0, 0, 0],
];
const ROOTS = [36, 43, 45, 41, 36, 43, 45, 41];
const CHORDS = [
  [60, 64, 67],
  [59, 62, 67],
  [57, 60, 64],
  [57, 60, 65],
  [60, 64, 67],
  [59, 62, 67],
  [57, 60, 64],
  [57, 60, 65],
];
const ARP: [number, number][] = [
  [0, 0],
  [1, 0],
  [2, 0],
  [1, 1],
  [2, 1],
  [1, 1],
  [2, 0],
  [1, 0],
];
const PIANO_PARTIALS: [number, number, number][] = [
  [1, 1, 1],
  [2, 0.45, 0.7],
  [3, 0.22, 0.5],
  [4, 0.12, 0.35],
  [5, 0.06, 0.25],
];
const MUSIC_LEVEL = 0.5;
const LOOP_RATE = 44100;
const LOOP_TAIL = 4;

const JINGLE_PARTIALS: [number, number, number][] = [
  [1, 0.8, 0.22],
  [1.52, 0.45, 0.14],
  [2.31, 0.25, 0.08],
];
const JINGLE_BELLS = 3;

const FADE_IN = 1.2;
const FADE_OUT = 1.2;
const FADE_PAUSE = 0.4;

class Sound {
  private ctx: AudioContext | null = null;

  private master: GainNode | null = null;

  private musicBus: GainNode | null = null;

  private echo: DelayNode | null = null;

  private leadBus: BiquadFilterNode | null = null;

  private hall: ConvolverNode | null = null;

  private loops = 0;

  private noise: AudioBuffer | null = null;

  private musicTimer = 0;

  private loop: Promise<AudioBuffer | null> | null = null;

  private loopSource: AudioBufferSourceNode | null = null;

  private nextNoteTime = 0;

  private noteIndex = 0;

  private musicOn = false;

  muted = false;

  private intensity = 0;

  unlock() {
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.setupGraph(this.ctx);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  private static makeHall(ctx: AudioContext): ConvolverNode | null {
    const hall = ctx.createConvolver();
    const ok = [...new Set([ctx.sampleRate, 44100, 48000])].some((rate) => {
      const len = Math.round(rate * 2.2);
      const ir = ctx.createBuffer(2, len, rate);
      for (let ch = 0; ch < 2; ch += 1) {
        const d = ir.getChannelData(ch);
        for (let i = 0; i < len; i += 1) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
      }
      try {
        hall.buffer = ir;
        return true;
      } catch {
        return false;
      }
    });
    return ok ? hall : null;
  }

  private setupGraph(ctx: AudioContext) {
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 10;
    comp.ratio.value = 6;
    comp.attack.value = 0.003;
    comp.release.value = 0.25;
    this.master.connect(comp).connect(ctx.destination);

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0;
    this.musicBus.connect(this.master);

    this.echo = ctx.createDelay(1);
    this.echo.delayTime.value = QUARTER * 0.75;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.28;
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 3200;
    this.echo.connect(tone).connect(feedback).connect(this.echo);
    tone.connect(this.musicBus);

    this.leadBus = ctx.createBiquadFilter();
    this.leadBus.type = 'lowpass';
    this.leadBus.frequency.value = 4200;
    this.leadBus.Q.value = 0.7;
    this.leadBus.connect(this.musicBus);

    this.hall = Sound.makeHall(ctx);
    if (this.hall) {
      const wet = ctx.createGain();
      wet.gain.value = 0.35;
      this.hall.connect(wet).connect(this.musicBus);
    }

    const len = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
  }

  private startTime(opts: { at?: number; delay?: number }) {
    const { ctx } = this;
    if (!ctx) return 0;
    return (opts.at || ctx.currentTime + (opts.delay ?? 0)) + 0.001;
  }

  private tone(freq: number, dur: number, type: Wave, vol: number, opts: ToneOptions = {}) {
    const { slide = 0, out, attack = 0.008 } = opts;
    const { ctx, master } = this;
    if (!ctx || !master || this.muted || vol <= 0) return;
    const t = this.startTime(opts);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(out ?? master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private wobble(
    freq: number,
    dur: number,
    type: Wave,
    vol: number,
    opts: ToneOptions & { rate?: number; depth?: number } = {},
  ) {
    const { slide = 0, rate = 8, depth = 0.04 } = opts;
    const { ctx, master } = this;
    if (!ctx || !master || this.muted) return;
    const t = this.startTime(opts);
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    lfo.frequency.value = rate;
    lfoGain.gain.value = freq * depth;
    lfo.connect(lfoGain).connect(osc.frequency);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.02);
    gain.gain.setValueAtTime(vol, t + dur * 0.6);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(master);
    osc.start(t);
    lfo.start(t);
    osc.stop(t + dur + 0.02);
    lfo.stop(t + dur + 0.02);
  }

  private hiss(
    dur: number,
    vol: number,
    from: number,
    to: number,
    type: FilterKind,
    opts: { at?: number; delay?: number; out?: AudioNode; q?: number } = {},
  ) {
    const { ctx, master, noise } = this;
    if (!ctx || !master || !noise || this.muted || vol <= 0) return;
    const t = this.startTime(opts);
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = opts.q ?? 4;
    filter.frequency.setValueAtTime(from, t);
    filter.frequency.exponentialRampToValueAtTime(to, t + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.01, dur * 0.3));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src
      .connect(filter)
      .connect(gain)
      .connect(opts.out ?? master);
    src.start(t, Math.random() * 1.5);
    src.stop(t + dur + 0.02);
  }

  private bell(midi: number, dur: number, vol: number, opts: ToneOptions = {}) {
    const f = hz(midi);
    this.tone(f, dur, 'sine', vol, opts);
    this.tone(f * 2.76, dur * 0.35, 'sine', vol * 0.35, opts);
    this.tone(f * 5.4, dur * 0.15, 'sine', vol * 0.12, opts);
  }

  private fadeTo(param: AudioParam, target: number, seconds: number) {
    const { ctx } = this;
    if (!ctx) return;
    const t = ctx.currentTime;
    param.cancelScheduledValues(t);
    param.setValueAtTime(param.value, t);
    param.linearRampToValueAtTime(target, t + seconds);
  }

  prepareMusic() {
    if (!this.loop) this.loop = Sound.renderLoop().catch(() => null);
    return this.loop;
  }

  private static async renderLoop() {
    const total = MELODY.length * STEPS;
    const sixteenth = QUARTER / 4;
    const len = Math.round(total * sixteenth * LOOP_RATE);
    const off = new OfflineAudioContext(2, len + LOOP_TAIL * LOOP_RATE, LOOP_RATE);
    const s = new Sound();
    s.ctx = off as unknown as AudioContext;
    s.setupGraph(s.ctx);
    if (!s.musicBus) return null;
    s.musicBus.disconnect();
    s.musicBus.gain.value = 1;
    s.musicBus.connect(off.destination);
    for (let i = 0; i < total; i += 1) s.playStep(i, i * sixteenth, QUARTER);
    const full = await off.startRendering();
    const out = off.createBuffer(2, len, LOOP_RATE);
    for (let ch = 0; ch < 2; ch += 1) {
      const from = full.getChannelData(ch);
      const to = out.getChannelData(ch);
      to.set(from.subarray(0, len));
      for (let i = len; i < from.length; i += 1) to[i - len] += from[i];
    }
    return out;
  }

  startMusic(fade = FADE_IN) {
    const { ctx, musicBus } = this;
    if (!ctx || !musicBus || this.musicOn) return;
    this.musicOn = true;
    this.prepareMusic().then((buffer) => {
      if (!this.musicOn || this.loopSource) return;
      this.fadeTo(musicBus.gain, MUSIC_LEVEL, fade);
      if (!buffer) {
        this.noteIndex = 0;
        this.nextNoteTime = ctx.currentTime + 0.1;
        window.clearInterval(this.musicTimer);
        this.musicTimer = window.setInterval(() => this.scheduleMusic(), 25);
        return;
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      src.connect(musicBus);
      src.start();
      this.loopSource = src;
    });
  }

  stopMusic(fade = FADE_OUT) {
    const { ctx, musicBus } = this;
    if (!ctx || !musicBus || !this.musicOn) return;
    this.musicOn = false;
    window.clearInterval(this.musicTimer);
    this.fadeTo(musicBus.gain, 0, fade);
    this.loopSource?.stop(ctx.currentTime + fade);
    this.loopSource = null;
  }

  setMusicPaused(paused: boolean) {
    const { ctx, musicBus } = this;
    if (!ctx || !musicBus || !this.musicOn) return;
    this.fadeTo(musicBus.gain, paused ? 0 : MUSIC_LEVEL, paused ? FADE_PAUSE : FADE_IN);
  }

  setMuted(on: boolean) {
    this.muted = on;
    if (this.master) this.fadeTo(this.master.gain, on ? 0 : 0.9, 0.3);
  }

  setIntensity(value: number) {
    this.intensity = Math.min(1, Math.max(0, value));
  }

  private scheduleMusic() {
    const { ctx } = this;
    if (!ctx || !this.musicOn) return;
    const sixteenth = QUARTER / 4;
    while (this.nextNoteTime < ctx.currentTime + 0.15) {
      this.playStep(this.noteIndex, this.nextNoteTime, QUARTER);
      this.nextNoteTime += sixteenth;
      this.noteIndex = (this.noteIndex + 1) % (MELODY.length * STEPS);
      if (this.noteIndex === 0) this.loops += 1;
    }
  }

  private playStep(index: number, at: number, beat: number) {
    const { musicBus, leadBus } = this;
    if (!musicBus || !leadBus) return;
    const bar = Math.floor(index / STEPS);
    const step = index % STEPS;
    const note = MELODY[bar][step];
    const chord = CHORDS[bar];
    const root = ROOTS[bar];
    const chorus = bar >= 4;
    const sixteenth = beat / 4;

    if (note) {
      let gap = 1;
      while (step + gap < STEPS && !MELODY[bar][step + gap]) gap += 1;
      const len = gap * sixteenth;
      if (chorus) {
        this.violin(note, at, len * 0.97, 0.05, leadBus);
        this.piano(note + 12, at, 0.6, 0.018, musicBus);
      } else this.piano(note, at, Math.max(0.5, len * 1.4), 0.05, musicBus);
    }
    if (step === 0) {
      this.piano(root + 12, at, beat * 3.5, 0.06, musicBus);
      this.piano(root, at, beat * 3.5, 0.04, musicBus);
    }
    if (step % 2 === 0) {
      const [k, oct] = ARP[step / 2];
      this.piano(chord[k] + oct * 12, at, beat * 1.2, chorus ? 0.026 : 0.032, musicBus);
    }
    if (chorus && step === 0) {
      this.strings(chord, at, beat * 4, leadBus);
      this.violin(root + 12, at, beat * 3.9, 0.035, leadBus);
    }
    if (chorus) {
      if (step === 0 || step === 6 || step === 10) {
        this.tone(110, 0.22, 'sine', 0.22, { at, out: musicBus, slide: -70, attack: 0.002 });
      }
      if (step === 4 || step === 12) {
        this.tone(190, 0.1, 'triangle', 0.06, { at, out: musicBus, slide: -60, attack: 0.001 });
      }
    }
    if (bar === 3 && step === 8) this.strings(chord, at, beat * 2, leadBus, true);
  }

  private piano(midi: number, at: number, dur: number, vol: number, out: AudioNode) {
    const { ctx, hall } = this;
    if (!ctx || this.muted) return;
    const f = hz(midi);
    const decay = Math.min(dur, 2.6) * (midi > 84 ? 0.6 : 1);
    PIANO_PARTIALS.forEach(([m, v, d]) => {
      const pf = f * m * (1 + 0.0004 * m * m);
      if (pf > 12000) return;
      this.tone(pf, Math.max(0.12, decay * d), 'sine', vol * v, { at, out, attack: 0.004 });
      if (hall)
        this.tone(pf, Math.max(0.12, decay * d), 'sine', vol * v * 0.5, {
          at,
          out: hall,
          attack: 0.004,
        });
    });
  }

  private violin(midi: number, at: number, dur: number, vol: number, out: AudioNode) {
    const { ctx, hall } = this;
    if (!ctx || this.muted || dur <= 0.05) return;
    const f = hz(midi);
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f, at);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 5.6;
    const depth = ctx.createGain();
    depth.gain.setValueAtTime(0, at);
    depth.gain.linearRampToValueAtTime(f * 0.006, at + Math.min(0.35, dur * 0.6));
    lfo.connect(depth).connect(osc.frequency);
    const body1 = ctx.createBiquadFilter();
    body1.type = 'peaking';
    body1.frequency.value = 2800;
    body1.Q.value = 1.4;
    body1.gain.value = 6;
    const body2 = ctx.createBiquadFilter();
    body2.type = 'peaking';
    body2.frequency.value = 550;
    body2.Q.value = 1.2;
    body2.gain.value = 5;
    const g = ctx.createGain();
    const atk = Math.min(0.12, dur * 0.3);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(vol, at + atk);
    g.gain.setValueAtTime(vol, at + Math.max(atk, dur - 0.08));
    g.gain.linearRampToValueAtTime(0.0001, at + dur + 0.06);
    osc.connect(body1).connect(body2).connect(g).connect(out);
    if (hall) g.connect(hall);
    osc.start(at);
    lfo.start(at);
    osc.stop(at + dur + 0.1);
    lfo.stop(at + dur + 0.1);
  }

  private strings(notes: number[], at: number, dur: number, out: AudioNode, swell = false) {
    const { ctx, hall } = this;
    if (!ctx || this.muted) return;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 2200;
    const g = ctx.createGain();
    const peak = swell ? 0.03 : 0.02;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(swell ? 0.004 : peak, at + dur * (swell ? 0.2 : 0.25));
    g.gain.linearRampToValueAtTime(peak, at + dur * 0.8);
    g.gain.linearRampToValueAtTime(0.0001, at + dur + 0.2);
    filter.connect(g).connect(out);
    if (hall) g.connect(hall);
    notes.forEach((n) => {
      [-9, 9].forEach((cents) => {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = hz(n);
        osc.detune.value = cents;
        osc.connect(filter);
        osc.start(at);
        osc.stop(at + dur + 0.25);
      });
    });
  }

  private sleighBells(at: number, vol: number, out: AudioNode) {
    for (let i = 0; i < JINGLE_BELLS; i += 1) {
      const f = 2300 + Math.random() * 1500;
      const t = at + Math.random() * 0.03;
      const v = vol * (0.7 + Math.random() * 0.3);
      JINGLE_PARTIALS.forEach(([ratio, amp, decay]) => {
        this.tone(f * ratio, decay * (0.8 + Math.random() * 0.4), 'sine', v * amp, {
          at: t,
          out,
          attack: 0.001,
        });
      });
    }
    this.hiss(0.04, vol * 0.9, 7500, 5000, 'bandpass', { at, out, q: 1.5 });
  }

  private churchBell(at: number, out: AudioNode) {
    const f = hz(60);
    [
      [0.5, 0.05],
      [1, 0.06],
      [1.2, 0.035],
      [1.5, 0.03],
      [2, 0.025],
      [2.5, 0.015],
      [3, 0.012],
    ].forEach(([m, v]) =>
      this.tone(f * m, 2.4 / Math.sqrt(m), 'sine', v, { at, out, attack: 0.004 }),
    );
  }

  private shake(seconds: number, vol: number) {
    const { ctx, master } = this;
    if (!ctx || !master) return;
    const n = Math.round(seconds / 0.045);
    for (let i = 0; i < n; i += 1) {
      this.sleighBells(ctx.currentTime + i * 0.045, vol * (1 - i / n), master);
    }
  }

  dash() {
    this.hiss(0.25, 0.08, 600, 3800, 'bandpass', { q: 1.5 });
    this.tone(300, 0.2, 'triangle', 0.08, { slide: 600 });
  }

  private lastBoom = 0;

  private duck() {
    const { ctx, musicBus } = this;
    if (!ctx || !musicBus || !this.musicOn) return;
    const t = ctx.currentTime;
    musicBus.gain.cancelScheduledValues(t);
    musicBus.gain.setValueAtTime(musicBus.gain.value, t);
    musicBus.gain.linearRampToValueAtTime(MUSIC_LEVEL * 0.45, t + 0.03);
    musicBus.gain.linearRampToValueAtTime(MUSIC_LEVEL, t + 0.6);
  }

  boom() {
    const { ctx } = this;
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastBoom < 0.07) return;
    this.lastBoom = now;
    this.duck();
    this.hiss(0.9, 0.12, 900, 80, 'lowpass', { q: 1 });
    this.tone(70, 0.6, 'sine', 0.2, { slide: -40 });
    for (let i = 0; i < 6; i += 1)
      this.hiss(0.05, 0.03, 6000, 4000, 'bandpass', { delay: 0.3 + Math.random() * 0.6 });
  }

  eventStart(spooky: boolean) {
    if (spooky) {
      this.wobble(hz(58), 1.4, 'sine', 0.12, { rate: 4, depth: 0.05 });
      this.wobble(hz(59), 1.4, 'sine', 0.08, { rate: 5, depth: 0.05, delay: 0.1 });
      return;
    }
    this.wobble(2600, 0.3, 'sine', 0.08, { rate: 30, depth: 0.03 });
    this.tone(880, 0.12, 'square', 0.04, { delay: 0.32 });
  }

  swish() {
    this.hiss(0.12, 0.05, 1800, 4200, 'bandpass', { q: 2 });
  }

  jump() {
    this.tone(320, 0.18, 'square', 0.04, { slide: 520 });
  }

  slide() {
    this.hiss(0.35, 0.06, 2400, 500, 'bandpass', { q: 1.2 });
  }

  bonk() {
    this.tone(180, 0.25, 'sine', 0.2, { slide: -120 });
    this.tone(90, 0.12, 'square', 0.05);
  }

  garbageTruck() {
    [76, 75, 76, 75, 76, 71, 74, 72, 69].forEach((n, k) =>
      this.bell(n, 0.3, 0.07, { delay: k * 0.17 }),
    );
  }

  tick() {
    this.tone(1200, 0.04, 'square', 0.03);
  }

  success() {
    [72, 76, 79, 84].forEach((n, k) => this.bell(n, 0.35, 0.08, { delay: k * 0.06 }));
  }

  fail() {
    this.wobble(220, 0.45, 'triangle', 0.14, { slide: -90, rate: 11, depth: 0.06 });
    this.tone(110, 0.3, 'sine', 0.14, { slide: -30 });
  }

  checkpoint() {
    [79, 84, 88].forEach((n, k) => this.bell(n, 0.4, 0.09, { delay: k * 0.08 }));
    this.shake(0.4, 0.05);
  }

  win() {
    [72, 76, 79, 84, 88, 91, 96].forEach((n, k) => this.bell(n, 0.6, 0.08, { delay: k * 0.07 }));
    this.churchBell(this.ctx ? this.ctx.currentTime + 0.6 : 0, this.master as AudioNode);
  }

  gameOver() {
    [79, 76, 72].forEach((n, k) => this.bell(n, 0.4, 0.1, { delay: k * 0.22 }));
    this.wobble(hz(67), 0.7, 'triangle', 0.08, { delay: 0.66, rate: 5, depth: 0.02 });
    [60, 64, 67, 72].forEach((n) => this.bell(n, 1.4, 0.05, { delay: 1 }));
  }
}

export const sound = new Sound();
