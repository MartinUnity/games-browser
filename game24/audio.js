/* ============================================================================
 * NEON NONOGRAM — audio engine (Web Audio API) + highscores.
 * Music uses the shared CC0 track from ../assets/audio/menu.mp3
 * All SFX are synthesized at runtime.
 * ==========================================================================*/
"use strict";

const Audio = {
  ctx: null, master: null, sfxGain: null, musicGain: null,
  muted: false, musicOn: false,
  music: null,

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
    this.musicGain.gain.value = 0.22;
    this.musicGain.connect(this.master);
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

    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (end != null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, end), t0 + dur);
    }
    this._env(g, t0, vol, dur);
    osc.connect(g).connect(dest);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  },

  /* ------------------------------- SFX ------------------------------- */
  sfx() {
    const A = this;
    return {
      fill: () => A.tone({ freq: 440, end: 550, type: "sine", dur: 0.06, vol: 0.25 }),
      unfill: () => A.tone({ freq: 330, end: 220, type: "sine", dur: 0.06, vol: 0.2 }),
      mark: () => A.tone({ freq: 600, type: "triangle", dur: 0.04, vol: 0.15 }),
      rowDone: () => {
        A.tone({ freq: 523, type: "sine", dur: 0.1, vol: 0.3 });
        A.tone({ freq: 659, type: "sine", dur: 0.1, vol: 0.3, delay: 0.05 });
      },
      colDone: () => {
        A.tone({ freq: 587, type: "sine", dur: 0.1, vol: 0.3 });
        A.tone({ freq: 784, type: "sine", dur: 0.1, vol: 0.3, delay: 0.05 });
      },
      hint: () => {
        [659, 784, 988].forEach((f, i) =>
          A.tone({ freq: f, type: "triangle", dur: 0.08, vol: 0.25, delay: i * 0.04 }));
      },
      error: () => A.tone({ freq: 200, end: 150, type: "sawtooth", dur: 0.15, vol: 0.3 }),
      levelComplete: () => {
        [523, 659, 784, 1047].forEach((f, i) =>
          A.tone({ freq: f, type: "square", dur: 0.15, vol: 0.3, delay: i * 0.08 }));
      },
      allComplete: () => {
        [523, 659, 784, 1047, 1319, 1047, 1319].forEach((f, i) =>
          A.tone({ freq: f, type: "square", dur: 0.2, vol: 0.32, delay: i * 0.1 }));
      },
      click: () => A.tone({ freq: 600, end: 800, type: "triangle", dur: 0.05, vol: 0.2 }),
    };
  },

  /* ------------------------------- music ----------------------------- */
  startMusic() {
    if (!this.ctx || this.musicOn) return;
    this.musicOn = true;
    // Use shared menu.mp3 track
    // window.Audio: the native constructor — the local `Audio` binding above
    // shadows it, so a bare `new Audio()` throws "Audio is not a constructor".
    this.music = new window.Audio("../assets/audio/menu.mp3");
    this.music.loop = true;
    this.music.volume = 0.22;
    this.music.play().catch(() => { /* autoplay blocked */ });
  },

  stopMusic() {
    this.musicOn = false;
    if (this.music) {
      this.music.pause();
      this.music = null;
    }
  },

  pauseMusic() {
    if (this.music) this.music.pause();
  },

  resumeMusic() {
    if (this.music && this.musicOn) {
      this.music.play().catch(() => { /* autoplay blocked */ });
    }
  },
};

/* ============================================================ highscores == */
const HighScores = {
  KEY: "neon-nonogram-highscores-v1",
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
