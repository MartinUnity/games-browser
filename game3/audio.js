/* ============================================================================
 * GRIM DELVE — audio engine + highscores.
 * Music: CC0 dungeon loops from the Liberated Pixel Cup archive
 *        (lpc.opengameart.org), stored as MP3 in the shared ../assets/audio/.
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

  // Starts (or switches to) a looping background track: "menu" | "dungeon" | "boss".
  play(name) {
    this.ensure();
    if (this.current === name && !this.loopEl.paused) return;
    this.current = name;
    this.loopEl.src = "../assets/audio/" + name + ".mp3";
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
  _shootFlip: false,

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
    this.sfxGain.gain.value = 0.5;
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
      // Alternates pitch slightly so auto-fire doesn't drone.
      shoot: () => {
        A._shootFlip = !A._shootFlip;
        A.tone({
          freq: A._shootFlip ? 640 : 590, end: 240,
          type: "triangle", dur: 0.07, vol: 0.16,
        });
      },
      eshoot: () => A.tone({ freq: 200, end: 120, type: "sawtooth", dur: 0.1, vol: 0.09 }),
      hit: () => {
        A.tone({ freq: 300, end: 180, type: "square", dur: 0.05, vol: 0.12 });
        A.noise({ dur: 0.04, vol: 0.08, filter: 2500 });
      },
      // `pitch` varies the thump per enemy type.
      kill: (pitch) => {
        pitch = pitch || 220;
        A.tone({ freq: pitch, end: pitch * 0.4, type: "square", dur: 0.14, vol: 0.26 });
        A.noise({ dur: 0.12, vol: 0.16, filter: 900 });
      },
      gem: () => {
        A.tone({ freq: 1150, end: 1750, type: "sine", dur: 0.09, vol: 0.2 });
        A.tone({ freq: 2300, type: "sine", dur: 0.06, vol: 0.1, delay: 0.05 });
      },
      hurt: () => {
        A.tone({ freq: 320, end: 90, type: "sawtooth", dur: 0.28, vol: 0.3 });
        A.noise({ dur: 0.2, vol: 0.18, filter: 700 });
      },
      die: () => {
        A.tone({ freq: 240, end: 40, type: "sawtooth", dur: 0.7, vol: 0.4 });
        A.noise({ dur: 0.5, vol: 0.26, filter: 500 });
      },
      portal: () => {
        A.tone({ freq: 200, end: 900, type: "sine", dur: 0.5, vol: 0.25 });
        A.noise({ dur: 0.4, vol: 0.1, filter: 1800, delay: 0.1 });
      },
      bossIntro: () => {
        A.tone({ freq: 60, end: 45, type: "sawtooth", dur: 1.1, vol: 0.4, detune: -10 });
        A.tone({ freq: 90, end: 60, type: "sawtooth", dur: 1.1, vol: 0.3, delay: 0.1 });
        [220, 174.6, 155.6].forEach((f, i) =>
          A.tone({ freq: f, type: "square", dur: 0.3, vol: 0.2, delay: 0.5 + i * 0.28 }));
      },
      bigboom: () => {
        A.noise({ dur: 0.7, vol: 0.4, filter: 450 });
        A.tone({ freq: 140, end: 26, type: "sine", dur: 0.8, vol: 0.5 });
        A.tone({ freq: 90, end: 22, type: "square", dur: 0.6, vol: 0.2, delay: 0.08 });
      },
      floorClear: () => {
        [392, 523, 659, 784, 1047].forEach((f, i) =>
          A.tone({ freq: f, type: "square", dur: 0.16, vol: 0.28, delay: i * 0.09 }));
      },
      over: () => {
        [392, 330, 262, 196, 131].forEach((f, i) =>
          A.tone({ freq: f, type: "sawtooth", dur: 0.34, vol: 0.3, delay: i * 0.19 }));
      },
      win: () => {
        [523, 659, 784, 1047, 784, 1047, 1319, 1568].forEach((f, i) =>
          A.tone({ freq: f, type: "square", dur: 0.2, vol: 0.3, delay: i * 0.13 }));
      },
      buy: () => {
        [660, 880, 1320].forEach((f, i) =>
          A.tone({ freq: f, type: "triangle", dur: 0.1, vol: 0.26, delay: i * 0.06 }));
      },
      deny: () => A.tone({ freq: 160, end: 110, type: "square", dur: 0.16, vol: 0.2 }),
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
  KEY: "grim-delve-highscores-v1",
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
