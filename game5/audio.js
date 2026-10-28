/* ============================================================================
 * BUBBLE CAVERNS — audio engine + highscores.
 * Music: "Happy Adventure (Loop)" by TinyWorlds, CC0, OpenGameArt
 *        (opengameart.org/content/happy-adventure-loop) — stored as MP3 in audio/.
 * SFX:   synthesized live with the Web Audio API — no asset files.
 * ==========================================================================*/
"use strict";

/* ========================================================= music player == */
// HTMLAudioElement based (works from file:// without a server).
const Music = {
  loopEl: null,
  current: null,
  muted: false,
  VOLUME: 0.22,

  ensure() {
    if (!this.loopEl) {
      // window.Audio: the native constructor (the local `Audio` binding is
      // our SFX object and would shadow it).
      this.loopEl = new window.Audio();
      this.loopEl.preload = "auto";
      this.loopEl.loop = true;
    }
    if (this.loopEl.volume !== (this.muted ? 0 : this.VOLUME)) {
      this.loopEl.volume = this.muted ? 0 : this.VOLUME;
    }
  },

  // Starts (or switches to) a looping background track: "music".
  play(name) {
    this.ensure();
    if (this.current === name && !this.loopEl.paused) return;
    this.current = name;
    this.loopEl.src = "audio/" + name + ".mp3";
    const p = this.loopEl.play();
    if (p && p.catch) p.catch(() => { /* autoplay blocked until first gesture */ });
  },

  stop() {
    this.current = null;
    if (this.loopEl) { this.loopEl.pause(); this.loopEl.currentTime = 0; }
  },

  pause() {
    if (this.loopEl && !this.loopEl.paused) this.loopEl.pause();
  },

  resume() {
    if (!this.muted && this.current && this.loopEl && this.loopEl.paused) {
      const p = this.loopEl.play();
      if (p && p.catch) p.catch(() => {});
    }
  },

  setMuted(m) {
    this.muted = m;
    this.ensure();
    this.loopEl.volume = m ? 0 : this.VOLUME;
  },
};

/* ======================================================= procedural SFX == */
const Audio = {
  ctx: null, master: null, sfxGain: null,
  muted: false,
  _noiseBuf: null,

  // Must be called from a user gesture because of browser autoplay policies.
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
    this.sfxGain.value = 0.5;
    this.sfxGain.connect(this.master);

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

  suspend() { if (this.ctx && this.ctx.state === "running") this.ctx.suspend(); },
  resume() { if (this.ctx && this.ctx.state === "suspended") this.ctx.resume(); },

  _env(g, t0, peak, dur, attack) {
    attack = attack == null ? 0.004 : attack;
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
      // Bubble spit: short rising blip.
      spit: () => {
        A.tone({ freq: 300, end: 720, type: "sine", dur: 0.08, vol: 0.16 });
      },
      // Empty bubble pop: soft "pip".
      pop: () => {
        A.tone({ freq: 900, end: 1600, type: "sine", dur: 0.07, vol: 0.2 });
        A.noise({ dur: 0.04, vol: 0.06, filter: 4000, q: 2 });
      },
      // Bubble with enemy in it: bigger, juicier pop.
      bigpop: (chain) => {
        const base = Math.min(1.6, 1 + (chain || 1) * 0.12);
        A.tone({ freq: 500 * base, end: 1500 * base, type: "sine", dur: 0.12, vol: 0.26 });
        A.noise({ dur: 0.08, vol: 0.12, filter: 3000, q: 2 });
      },
      jump: () => A.tone({ freq: 240, end: 560, type: "triangle", dur: 0.1, vol: 0.16 }),
      land: () => A.tone({ freq: 160, end: 90, type: "triangle", dur: 0.05, vol: 0.08 }),
      kill: (nth) => {
        nth = nth || 1;
        const f = 440 * Math.pow(1.15, Math.min(nth, 6));
        A.tone({ freq: f, end: f * 0.5, type: "square", dur: 0.1, vol: 0.2 });
        A.tone({ freq: f * 1.5, type: "square", dur: 0.08, vol: 0.12, delay: 0.05 });
      },
      item: () => {
        [660, 880, 1320].forEach((f, i) =>
          A.tone({ freq: f, type: "sine", dur: 0.06, vol: 0.14, delay: i * 0.04 }));
      },
      powerup: () => {
        [523, 659, 784, 1047, 1319].forEach((f, i) =>
          A.tone({ freq: f, type: "square", dur: 0.08, vol: 0.16, delay: i * 0.05 }));
      },
      rock: () => {
        A.noise({ dur: 0.1, vol: 0.14, filter: 700 });
        A.tone({ freq: 110, end: 70, type: "sine", dur: 0.1, vol: 0.14 });
      },
      throwB: () => A.tone({ freq: 500, end: 900, type: "triangle", dur: 0.08, vol: 0.1 }),
      water: () => {
        A.noise({ dur: 0.5, vol: 0.2, filter: 900, q: 0.7 });
        A.tone({ freq: 300, end: 120, type: "sine", dur: 0.4, vol: 0.16 });
      },
      lightning: () => {
        A.noise({ dur: 0.25, vol: 0.2, filter: 5000, q: 1.5 });
        A.tone({ freq: 1800, end: 200, type: "sawtooth", dur: 0.25, vol: 0.18 });
      },
      hurry: () => {
        [392, 392, 392].forEach((f, i) =>
          A.tone({ freq: f, type: "square", dur: 0.12, vol: 0.2, delay: i * 0.18 }));
      },
      skel: () => {
        [220, 262, 220, 262, 330].forEach((f, i) =>
          A.tone({ freq: f, type: "sawtooth", dur: 0.1, vol: 0.16, delay: i * 0.1 }));
      },
      death: () => {
        [660, 520, 390, 260, 130].forEach((f, i) =>
          A.tone({ freq: f, type: "square", dur: 0.14, vol: 0.22, delay: i * 0.09 }));
      },
      extraLife: () => {
        [784, 988, 1175, 1568].forEach((f, i) =>
          A.tone({ freq: f, type: "triangle", dur: 0.1, vol: 0.2, delay: i * 0.07 }));
      },
      levelClear: () => {
        [392, 523, 659, 784, 1047, 1319].forEach((f, i) =>
          A.tone({ freq: f, type: "square", dur: 0.12, vol: 0.2, delay: i * 0.07 }));
      },
      gameOver: () => {
        [392, 330, 262, 196, 131].forEach((f, i) =>
          A.tone({ freq: f, type: "sawtooth", dur: 0.3, vol: 0.24, delay: i * 0.2 }));
      },
      win: () => {
        [523, 659, 784, 1047, 784, 1047, 1319, 1568, 2093].forEach((f, i) =>
          A.tone({ freq: f, type: "square", dur: 0.16, vol: 0.22, delay: i * 0.11 }));
      },
      click: () => A.tone({ freq: 620, end: 840, type: "triangle", dur: 0.05, vol: 0.18 }),
    };
  },
};

function setAllMuted(m) {
  Music.setMuted(m);
  Audio.setMuted(m);
}

/* ============================================================ highscores == */
const HighScores = {
  KEY: "bubble-caverns-highscores-v1",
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
