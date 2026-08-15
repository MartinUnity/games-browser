/* ============================================================================
 * NEON BREAKER — procedural audio engine (Web Audio API) + highscores.
 * All sounds are synthesized at runtime: no external asset files needed.
 * ==========================================================================*/
"use strict";

const Audio = {
  ctx: null, master: null, sfxGain: null, musicGain: null,
  muted: false, musicOn: false,
  seq: { timer: null, step: 0, next: 0 },
  _noiseBuf: null,

  // Must be called from a user gesture (click / keypress) because of
  // browser autoplay policies.
  init() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(this.ctx.destination);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.5;
    this.sfxGain.connect(this.master);

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.25;
    this.musicGain.connect(this.master);

    // Reusable white-noise buffer for percussion / impacts.
    const len = Math.floor(this.ctx.sampleRate * 1);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this._noiseBuf = buf;
  },

  setMuted(m) {
    this.muted = m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.02);
    }
  },

  _env(g, t0, peak, dur, attack) {
    attack = attack == null ? 0.005 : attack;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  },

  tone(opt) {
    if (!this.ctx) return;
    const freq = opt.freq != null ? opt.freq : 440;
    const end = opt.end;
    const type = opt.type || "square";
    const dur = opt.dur != null ? opt.dur : 0.12;
    const vol = opt.vol != null ? opt.vol : 0.3;
    const delay = opt.delay || 0;
    const dest = opt.dest || this.sfxGain;
    const detune = opt.detune || 0;

    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.detune.value = detune;
    osc.frequency.setValueAtTime(freq, t0);
    if (end != null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, end), t0 + dur);
    }
    this._env(g, t0, vol, dur);
    osc.connect(g).connect(dest);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  },

  noise(opt) {
    if (!this.ctx) return;
    const dur = opt.dur != null ? opt.dur : 0.2;
    const vol = opt.vol != null ? opt.vol : 0.3;
    const delay = opt.delay || 0;
    const filter = opt.filter != null ? opt.filter : 1200;
    const q = opt.q != null ? opt.q : 1;
    const dest = opt.dest || this.sfxGain;

    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = filter;
    f.Q.value = q;
    const g = this.ctx.createGain();
    this._env(g, t0, vol, dur);
    src.connect(f).connect(g).connect(dest);
    src.start(t0);
    src.stop(t0 + dur + 0.03);
  },

  /* ------------------------------- SFX ------------------------------- */
  sfx() {
    const A = this;
    return {
      paddle: () => A.tone({ freq: 220, end: 330, type: "square", dur: 0.08, vol: 0.35 }),
      wall:   () => A.tone({ freq: 160, end: 140, type: "triangle", dur: 0.05, vol: 0.2 }),
      brick:  (combo) => {
        const base = 340 + Math.min(combo || 0, 12) * 30;
        A.tone({ freq: base, end: base * 1.4, type: "square", dur: 0.07, vol: 0.3 });
        A.noise({ dur: 0.05, vol: 0.12, filter: 2400 });
      },
      steel:  () => A.tone({ freq: 90, end: 70, type: "sawtooth", dur: 0.09, vol: 0.25 }),
      power:  () => {
        [523, 659, 784, 1047].forEach((f, i) =>
          A.tone({ freq: f, type: "triangle", dur: 0.1, vol: 0.3, delay: i * 0.055 }));
      },
      laser:  () => A.tone({ freq: 900, end: 200, type: "sawtooth", dur: 0.14, vol: 0.22 }),
      fire:   () => A.noise({ dur: 0.18, vol: 0.18, filter: 700 }),
      life:   () => {
        [392, 523, 659, 784].forEach((f, i) =>
          A.tone({ freq: f, type: "triangle", dur: 0.14, vol: 0.35, delay: i * 0.09 }));
      },
      lose:   () => {
        A.tone({ freq: 300, end: 90, type: "sawtooth", dur: 0.4, vol: 0.32 });
        A.noise({ dur: 0.3, vol: 0.2, filter: 500 });
      },
      level:  () => {
        [523, 659, 784, 1047, 1319].forEach((f, i) =>
          A.tone({ freq: f, type: "square", dur: 0.16, vol: 0.3, delay: i * 0.09 }));
      },
      over:   () => {
        [440, 349, 293, 220, 164].forEach((f, i) =>
          A.tone({ freq: f, type: "sawtooth", dur: 0.3, vol: 0.3, delay: i * 0.16 }));
      },
      win:    () => {
        [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) =>
          A.tone({ freq: f, type: "square", dur: 0.2, vol: 0.32, delay: i * 0.12 }));
      },
      click:  () => A.tone({ freq: 600, end: 800, type: "triangle", dur: 0.05, vol: 0.2 }),
    };
  },

  /* ------------------------------- music ----------------------------- */
  // A dark, driving 8-step loop (bass + arpeggio + hats), Am–F–Dm–G.
  startMusic() {
    if (!this.ctx || this.musicOn) return;
    this.musicOn = true;
    this.seq.step = 0;
    this.seq.next = this.ctx.currentTime + 0.1;
    this.seq.timer = setInterval(() => this._sched(), 25);
  },

  stopMusic() {
    this.musicOn = false;
    if (this.seq.timer) {
      clearInterval(this.seq.timer);
      this.seq.timer = null;
    }
  },

  _sched() {
    if (!this.musicOn) return;
    const stepDur = 0.16;
    const BASS = [55, 55, 65.41, 65.41, 48.99, 48.99, 58.27, 51.91];
    const ARP = [
      [220, 261.6, 329.6, 392],   // Am
      [220, 261.6, 329.6, 440],
      [174.6, 220, 261.6, 349.2], // F
      [174.6, 220, 261.6, 349.2],
      [164.8, 196, 246.9, 293.7], // Dm
      [164.8, 196, 246.9, 329.6],
      [196, 246.9, 293.7, 392],   // G
      [196, 246.9, 329.6, 392],
    ];
    const horizon = this.ctx.currentTime + 0.12;
    while (this.seq.next < horizon) {
      const s = this.seq.step;
      const t = this.seq.next - this.ctx.currentTime;
      const bar = Math.floor(s / 8) % 4;
      const inBar = s % 8;
      // Bass on every step.
      this.tone({ freq: BASS[s % 8], type: "sawtooth", dur: 0.14, vol: 0.5, delay: t, dest: this.musicGain, detune: -8 });
      // Arpeggio on 16ths.
      this.tone({ freq: ARP[bar][inBar % 4] * (inBar % 2 ? 2 : 1), type: "square", dur: 0.09, vol: 0.16, delay: t, dest: this.musicGain });
      // Hat on off-beats.
      if (inBar % 2 === 1) {
        this.noise({ dur: 0.03, vol: 0.08, filter: 8000, delay: t, dest: this.musicGain });
      }
      this.seq.next += stepDur;
      this.seq.step = (this.seq.step + 1) % (8 * 4);
    }
  },
};

/* ============================================================ highscores == */
const HighScores = {
  KEY: "neon-breaker-highscores-v1",
  MAX: 10,

  load() {
    try {
      const raw = localStorage.getItem(this.KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  },

  save(list) {
    try {
      localStorage.setItem(this.KEY, JSON.stringify(list.slice(0, this.MAX)));
    } catch (e) { /* storage unavailable — ignore */ }
  },

  qualifies(score) {
    if (!(score > 0)) return false;
    const list = this.load();
    if (list.length < this.MAX) return true;
    return score > list[list.length - 1].score;
  },

  // Returns the new top-10 list.
  add(name, score) {
    const list = this.load();
    list.push({ name: name, score: score });
    list.sort((a, b) => b.score - a.score);
    const top = list.slice(0, this.MAX);
    this.save(top);
    return top;
  },
};
