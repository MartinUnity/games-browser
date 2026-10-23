/* ============================================================================
 * NEON PINBALL — procedural audio engine (Web Audio API) + highscores.
 * All sounds are synthesized at runtime: no external asset files needed.
 * ==========================================================================*/
"use strict";

const Audio = {
  ctx: null, master: null, sfxGain: null, musicGain: null,
  muted: false, musicOn: false,
  seq: { timer: null, step: 0, next: 0 },
  _noiseBuf: null,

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
    this.musicGain.gain.value = 0.22;
    this.musicGain.connect(this.master);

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
      flipper: () => A.noise({ dur: 0.04, vol: 0.15, filter: 3000 }),
      bumper: () => {
        A.tone({ freq: 800, end: 400, type: "square", dur: 0.1, vol: 0.35 });
        A.noise({ dur: 0.08, vol: 0.2, filter: 4000 });
      },
      target: (combo) => {
        const base = 400 + Math.min(combo || 0, 8) * 40;
        A.tone({ freq: base, end: base * 1.5, type: "triangle", dur: 0.12, vol: 0.3 });
      },
      sling: () => A.tone({ freq: 300, end: 200, type: "sawtooth", dur: 0.08, vol: 0.2 }),
      wall: () => A.tone({ freq: 200, end: 180, type: "triangle", dur: 0.05, vol: 0.15 }),
      plunger: () => {
        A.tone({ freq: 100, end: 80, type: "sawtooth", dur: 0.2, vol: 0.3 });
        A.noise({ dur: 0.15, vol: 0.15, filter: 800 });
      },
      bonus: () => {
        [523, 659, 784, 1047].forEach((f, i) =>
          A.tone({ freq: f, type: "triangle", dur: 0.1, vol: 0.3, delay: i * 0.06 }));
      },
      lose: () => {
        A.tone({ freq: 200, end: 80, type: "sawtooth", dur: 0.5, vol: 0.3 });
        A.noise({ dur: 0.4, vol: 0.15, filter: 400 });
      },
      over: () => {
        [330, 262, 220, 165, 131].forEach((f, i) =>
          A.tone({ freq: f, type: "sawtooth", dur: 0.3, vol: 0.28, delay: i * 0.15 }));
      },
      win: () => {
        [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) =>
          A.tone({ freq: f, type: "square", dur: 0.18, vol: 0.3, delay: i * 0.1 }));
      },
      click: () => A.tone({ freq: 600, end: 800, type: "triangle", dur: 0.05, vol: 0.2 }),
    };
  },

  /* ------------------------------- music ----------------------------- */
  // A steady pinball-hall ambience: bass pulse + shimmering arps.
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
    const stepDur = 0.14;
    const BASS = [55, 55, 55, 55, 43.65, 43.65, 43.65, 43.65,
                 48.99, 48.99, 48.99, 48.99, 58.27, 58.27, 58.27, 58.27];
    const ARP = [
      [220, 261.6, 329.6, 392],
      [220, 392, 261.6, 329.6],
      [174.6, 220, 261.6, 349.2],
      [174.6, 349.2, 220, 261.6],
      [164.8, 196, 246.9, 293.7],
      [164.8, 293.7, 196, 246.9],
      [196, 246.9, 293.7, 392],
      [196, 392, 246.9, 293.7],
    ];
    const horizon = this.ctx.currentTime + 0.12;
    while (this.seq.next < horizon) {
      const s = this.seq.step;
      const t = this.seq.next - this.ctx.currentTime;
      const bar = Math.floor(s / 8) % 4;
      const inBar = s % 8;
      // Bass on every step.
      this.tone({ freq: BASS[s % 16], type: "sawtooth", dur: 0.12, vol: 0.4, delay: t, dest: this.musicGain, detune: -6 });
      // Arp on 16ths.
      this.tone({ freq: ARP[bar][inBar % 4] * (inBar % 2 ? 2 : 1), type: "square", dur: 0.08, vol: 0.12, delay: t, dest: this.musicGain });
      // Sub pulse on beats.
      if (inBar === 0 || inBar === 4) {
        this.tone({ freq: BASS[s % 16] / 2, type: "sine", dur: 0.2, vol: 0.2, delay: t, dest: this.musicGain });
      }
      this.seq.next += stepDur;
      this.seq.step = (this.seq.step + 1) % (8 * 4);
// NEON RACER - game16
// Music and SFX for endless neon runner

const Audio = {
  ctx: null,
  music: null,
  sfxGain: null,
  firstGesture() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0;
      this.sfxGain.connect(this.ctx.destination);
    }
    this.ctx.resume().then(() => {
      this.music = new Audio(this.ctx, "../assets/audio/dungeon.mp3");
      this.music.play();
    });
  },
  playMusic() {
    if (this.music) this.music.play();
  },
  pauseMusic() {
    if (this.music) this.music.pause();
  },
  stopMusic() {
    if (this.music) this.music.stop();
  },
  init() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0;
      this.sfxGain.connect(this.ctx.destination);
    }
  },
};

/* ============================================================ highscores == */
const HighScores = {
  KEY: "neon-pinball-highscores-v1",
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

  add(name, score) {
    const list = this.load();
    list.push({ name: name, score: score });
    list.sort((a, b) => b.score - a.score);
    const top = list.slice(0, this.MAX);
    this.save(top);
    return top;
  },
};
function firstGesture() {
  Audio.firstGesture();
}

function toggleMute() {
  const btn = document.getElementById("mute-btn");
  if (btn) {
    btn.classList.toggle("off");
  }
}

function isMuted() {
  const btn = document.getElementById("mute-btn");
  return btn && btn.classList.contains("off");
}
