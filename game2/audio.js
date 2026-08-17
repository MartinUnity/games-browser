/* ============================================================================
 * STARFALL — audio engine + highscores.
 * Music: chiptune loops from SketchyLogic's CC0 "NES Shooter Music" pack
 *        (lpc.opengameart.org), stored as MP3 in audio/.
 * SFX:   synthesized live with the Web Audio API — no asset files.
 * ==========================================================================*/
"use strict";

/* ========================================================= music player == */
// HTMLAudioElement based (works from file:// without a server).
const Music = {
  loopEl: null,
  onceEl: null,
  current: null,
  muted: false,
  VOLUME: 0.55,

  ensure() {
    if (!this.loopEl) {
      // window.Audio: the native constructor (the local `Audio` binding is
      // our SFX object and would shadow it).
      this.loopEl = new window.Audio();
      this.loopEl.preload = "auto";
      this.onceEl = new window.Audio();
      this.onceEl.preload = "auto";
    }
    if (this.loopEl.volume !== (this.muted ? 0 : this.VOLUME)) {
      this.loopEl.volume = this.muted ? 0 : this.VOLUME;
      this.onceEl.volume = this.muted ? 0 : this.VOLUME;
    }
  },

  // Starts (or switches to) a looping background track.
  play(name) {
    this.ensure();
    if (this.current === name && !this.loopEl.paused) return;
    this.current = name;
    this.loopEl.src = "audio/" + name + ".mp3";
    this.loopEl.loop = true;
    const p = this.loopEl.play();
    if (p && p.catch) p.catch(() => { /* autoplay blocked until first gesture */ });
  },

  stop() {
    this.current = null;
    if (this.loopEl) { this.loopEl.pause(); this.loopEl.currentTime = 0; }
  },

  // Plays a short one-shot (jingles, boss intro) over the background.
  playOnce(name, onEnd) {
    this.ensure();
    if (this.onceEl.src.indexOf(name) === -1) {
      this.onceEl.src = "audio/" + name + ".mp3";
      this.onceEl.loop = false;
    }
    this.onceEl.onended = onEnd || null;
    this.onceEl.currentTime = 0;
    const p = this.onceEl.play();
    if (p && p.catch) p.catch(() => {});
  },

  stopOnce() {
    if (this.onceEl) { this.onceEl.onended = null; this.onceEl.pause(); this.onceEl.currentTime = 0; }
  },

  pause() {
    if (this.loopEl && !this.loopEl.paused) this.loopEl.pause();
    if (this.onceEl && !this.onceEl.paused) this.onceEl.pause();
  },

  resume() {
    if (!this.muted) {
      if (this.loopEl && this.current) {
        const p = this.loopEl.play();
        if (p && p.catch) p.catch(() => {});
      }
    }
  },

  setMuted(m) {
    this.muted = m;
    this.ensure();
    this.loopEl.volume = m ? 0 : this.VOLUME;
    this.onceEl.volume = m ? 0 : this.VOLUME;
  },
};

/* ======================================================= procedural SFX == */
const Audio = {
  ctx: null, master: null, sfxGain: null,
  muted: false,
  _noiseBuf: null,
  _shootFlip: false,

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
      // Alternates pitch slightly so the auto-fire doesn't drone.
      shoot: () => {
        A._shootFlip = !A._shootFlip;
        A.tone({
          freq: A._shootFlip ? 920 : 840, end: 320,
          type: "square", dur: 0.055, vol: 0.09,
        });
      },
      eshoot: () => A.tone({ freq: 220, end: 140, type: "triangle", dur: 0.09, vol: 0.07 }),
      pop: () => A.tone({ freq: 1300, end: 700, type: "square", dur: 0.04, vol: 0.08 }),
      boom: () => {
        A.noise({ dur: 0.22, vol: 0.28, filter: 900 });
        A.tone({ freq: 170, end: 40, type: "sine", dur: 0.25, vol: 0.34 });
      },
      bigboom: () => {
        A.noise({ dur: 0.5, vol: 0.34, filter: 500 });
        A.tone({ freq: 120, end: 28, type: "sine", dur: 0.55, vol: 0.45 });
        A.tone({ freq: 90, end: 24, type: "square", dur: 0.4, vol: 0.18, delay: 0.05 });
      },
      hit: () => {
        A.tone({ freq: 240, end: 60, type: "sawtooth", dur: 0.35, vol: 0.34 });
        A.noise({ dur: 0.3, vol: 0.22, filter: 700 });
      },
      shield: () => {
        A.tone({ freq: 620, end: 980, type: "triangle", dur: 0.14, vol: 0.28 });
        A.tone({ freq: 930, end: 1400, type: "triangle", dur: 0.18, vol: 0.18, delay: 0.06 });
      },
      power: () => {
        [440, 554, 659, 880].forEach((f, i) =>
          A.tone({ freq: f, type: "square", dur: 0.09, vol: 0.26, delay: i * 0.05 }));
      },
      bomb: () => {
        A.noise({ dur: 0.7, vol: 0.4, filter: 400 });
        A.tone({ freq: 200, end: 24, type: "sine", dur: 0.8, vol: 0.5 });
        A.tone({ freq: 1400, end: 100, type: "sawtooth", dur: 0.5, vol: 0.12 });
      },
      life: () => {
        [392, 494, 587, 784].forEach((f, i) =>
          A.tone({ freq: f, type: "triangle", dur: 0.13, vol: 0.3, delay: i * 0.08 }));
      },
      alarm: () => {
        [880, 660, 880, 660, 880].forEach((f, i) =>
          A.tone({ freq: f, type: "square", dur: 0.13, vol: 0.2, delay: i * 0.17 }));
      },
      over: () => {
        [392, 330, 262, 196, 131].forEach((f, i) =>
          A.tone({ freq: f, type: "sawtooth", dur: 0.32, vol: 0.3, delay: i * 0.18 }));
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
  KEY: "starfall-highscores-v1",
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
