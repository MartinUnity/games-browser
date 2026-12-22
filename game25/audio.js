/* ============================================================================
 * NEON BEAT — audio engine: procedural synthwave sequencer (Web Audio),
 * SFX, and per-song best scores.
 *
 * No audio files: every sound is synthesized. Instruments take an explicit
 * AudioContext so the same code renders live music and OfflineAudioContext
 * renders in the browser test (.devtools/nb-driver.js).
 *
 * Sync model: Music.start() fixes startTime (ctx time of song beat 0) after a
 * 4-beat count-in; the scheduler pumps 16th-note steps ~180 ms ahead of
 * ctx.currentTime. Gameplay reads Music.songTime() = ctx.currentTime -
 * startTime, so notes, music and judgement share one clock. Pause suspends
 * the AudioContext, which freezes currentTime — song position included.
 * ==========================================================================*/
"use strict";

/* ------------------------------------------------------------ helpers -- */
function envParam(g, t0, peak, dur, attack) {
  attack = attack == null ? 0.005 : attack;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
}

// Deterministic white noise, cached per context (AudioBuffers are cheap to
// reuse; determinism keeps offline renders reproducible).
function getNoise(ac) {
  if (ac.__nbNoise) return ac.__nbNoise;
  const len = Math.floor(ac.sampleRate * 1.0);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  let seed = 22222;
  for (let i = 0; i < len; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    data[i] = seed / 0x3fffffff - 1;
  }
  ac.__nbNoise = buf;
  return buf;
}

/* --------------------------------------------------------- instruments -- */
const Instruments = {
  kick(ac, dest, t, vel) {
    vel = vel || 1;
    const osc = ac.createOscillator(), g = ac.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.11);
    envParam(g, t, 0.9 * vel, 0.16, 0.004);
    osc.connect(g).connect(dest);
    osc.start(t); osc.stop(t + 0.2);
  },

  snare(ac, dest, t, vel) {
    vel = vel || 1;
    const src = ac.createBufferSource();
    src.buffer = getNoise(ac);
    const f = ac.createBiquadFilter();
    f.type = "bandpass"; f.frequency.value = 1800; f.Q.value = 0.7;
    const g = ac.createGain();
    envParam(g, t, 0.5 * vel, 0.13, 0.002);
    src.connect(f).connect(g).connect(dest);
    src.start(t); src.stop(t + 0.18);

    const osc = ac.createOscillator(), g2 = ac.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(190, t);
    envParam(g2, t, 0.25 * vel, 0.09, 0.002);
    osc.connect(g2).connect(dest);
    osc.start(t); osc.stop(t + 0.12);
  },

  hat(ac, dest, t, vel) {
    vel = vel || 1;
    const src = ac.createBufferSource();
    src.buffer = getNoise(ac);
    const f = ac.createBiquadFilter();
    f.type = "highpass"; f.frequency.value = 7500;
    const g = ac.createGain();
    envParam(g, t, 0.16 * vel, 0.035, 0.001);
    src.connect(f).connect(g).connect(dest);
    src.start(t); src.stop(t + 0.06);
  },

  crash(ac, dest, t) {
    const src = ac.createBufferSource();
    src.buffer = getNoise(ac);
    const f = ac.createBiquadFilter();
    f.type = "highpass"; f.frequency.value = 4500;
    const g = ac.createGain();
    envParam(g, t, 0.3, 1.4, 0.005);
    src.connect(f).connect(g).connect(dest);
    src.start(t); src.stop(t + 1.5);
  },

  bass(ac, dest, t, freq, dur) {
    const osc = ac.createOscillator(), g = ac.createGain();
    const f = ac.createBiquadFilter();
    f.type = "lowpass"; f.frequency.value = 420;
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(freq, t);
    envParam(g, t, 0.5, dur, 0.008);
    osc.connect(f).connect(g).connect(dest);
    osc.start(t); osc.stop(t + dur + 0.05);

    const sub = ac.createOscillator(), g2 = ac.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(freq / 2, t);
    envParam(g2, t, 0.35, dur, 0.008);
    sub.connect(g2).connect(dest);
    sub.start(t); sub.stop(t + dur + 0.05);
  },

  lead(ac, dest, delayInput, t, freq, dur) {
    for (const det of [-6, 6]) {
      const osc = ac.createOscillator(), g = ac.createGain();
      const f = ac.createBiquadFilter();
      f.type = "lowpass"; f.frequency.value = 2600;
      osc.type = "square";
      osc.frequency.setValueAtTime(freq, t);
      osc.detune.setValueAtTime(det, t);
      envParam(g, t, 0.09, dur, 0.004);
      osc.connect(f).connect(g);
      g.connect(dest);
      if (delayInput) g.connect(delayInput);
      osc.start(t); osc.stop(t + dur + 0.05);
    }
  },

  pad(ac, dest, t, freqs, dur) {
    for (const freq of freqs) {
      for (const det of [-8, 8]) {
        const osc = ac.createOscillator(), g = ac.createGain();
        const f = ac.createBiquadFilter();
        f.type = "lowpass"; f.frequency.value = 900;
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(freq, t);
        osc.detune.setValueAtTime(det, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.035, t + 0.35);
        g.gain.setValueAtTime(0.035, t + Math.max(0.4, dur - 0.3));
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(f).connect(g).connect(dest);
        osc.start(t); osc.stop(t + dur + 0.05);
      }
    }
  },

  tick(ac, dest, t, freq) {
    const osc = ac.createOscillator(), g = ac.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq || 1320, t);
    envParam(g, t, 0.35, 0.06, 0.002);
    osc.connect(g).connect(dest);
    osc.start(t); osc.stop(t + 0.09);
  },
};

/* ------------------------------------------------- sequencer (one step) -- */
// Schedules every voice for one 16th-note step. Used live by Music.pump()
// and offline by the browser driver's render test.
function scheduleSongStep(ac, dest, delayInput, song, step, t, stepDur) {
  const bar = Math.floor(step / 16), s = step % 16;
  const chordDeg = song.progression[bar % song.progression.length];
  const spb = stepDur * 4;

  const fillOn = song.fill && (bar % 4 === 3);
  const snarePat = fillOn ? song.fill.snare : song.snare;
  if (song.kick[s]) Instruments.kick(ac, dest, t, song.kick[s] === 2 ? 1.3 : 1);
  if (snarePat[s]) Instruments.snare(ac, dest, t, snarePat[s] === 2 ? 1.3 : 1);
  if (song.hat[s]) Instruments.hat(ac, dest, t, song.hat[s] === 2 ? 1.4 : 1);
  if (bar === song.bars - 1 && s === 0) Instruments.crash(ac, dest, t);

  const b = song.bass[s];
  if (b != null) {
    Instruments.bass(ac, dest, t,
      midiToFreq(degreeToMidi(song.root - 12, chordDeg + b)), stepDur * 1.7);
  }

  const entry = song.lead[(bar % 2) * 16 + s];
  if (entry != null) {
    const degs = Array.isArray(entry) ? entry : [entry];
    for (const d of degs) {
      Instruments.lead(ac, dest, delayInput, t,
        midiToFreq(degreeToMidi(song.root + song.leadOct, chordDeg + d)), stepDur * 1.5);
    }
  }

  if (s === 0) {
    const freqs = [0, 2, 4].map((iv) => midiToFreq(degreeToMidi(song.root, chordDeg + iv)));
    Instruments.pad(ac, dest, t, freqs, spb * 3.8);
  }
}

/* -------------------------------------------------------------- Audio -- */
const Audio = {
  ctx: null, master: null, sfxGain: null, musicGain: null,
  analyser: null, freqData: null,
  delay: null, delayFb: null, delayWet: null,
  muted: false,

  // Must be called from a user gesture (click / keypress) — autoplay policy.
  init() {
    if (this.ctx) {
      if (this.ctx.state === "suspended" && this.ctx.resume) this.ctx.resume();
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
    this.musicGain.gain.value = 0.22; // music sits under 0.5-gain SFX (rule 5)
    if (this.ctx.createAnalyser) {
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
      this.musicGain.connect(this.analyser);
      this.analyser.connect(this.master);
    } else {
      this.musicGain.connect(this.master);
    }

    // Feedback delay for the lead voice (dotted-eighth, set per song).
    if (this.ctx.createDelay) {
      this.delay = this.ctx.createDelay(1.0);
      this.delay.delayTime.value = 0.28;
      this.delayFb = this.ctx.createGain();
      this.delayFb.gain.value = 0.28;
      this.delayWet = this.ctx.createGain();
      this.delayWet.gain.value = 0.5;
      this.delay.connect(this.delayFb);
      this.delayFb.connect(this.delay);
      this.delay.connect(this.delayWet);
      this.delayWet.connect(this.musicGain);
    }
  },

  setMuted(m) {
    this.muted = m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.02);
    }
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
    envParam(g, t0, vol, dur);
    osc.connect(g).connect(dest);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  },

  sfx() {
    const A = this;
    return {
      hit: (lane) => A.tone({ freq: [660, 550, 440, 330][lane] || 440, type: "triangle", dur: 0.04, vol: 0.12 }),
      empty: () => A.tone({ freq: 300, type: "triangle", dur: 0.03, vol: 0.05 }),
      miss: () => A.tone({ freq: 140, end: 90, type: "sawtooth", dur: 0.12, vol: 0.18 }),
      click: () => A.tone({ freq: 600, end: 800, type: "triangle", dur: 0.05, vol: 0.2 }),
      clear: () => [523, 659, 784, 1047].forEach((f, i) =>
        A.tone({ freq: f, type: "square", dur: 0.16, vol: 0.3, delay: i * 0.09 })),
      fail: () => [330, 277, 220, 165].forEach((f, i) =>
        A.tone({ freq: f, type: "sawtooth", dur: 0.22, vol: 0.25, delay: i * 0.12 })),
      newBest: () => [659, 784, 988, 1319].forEach((f, i) =>
        A.tone({ freq: f, type: "triangle", dur: 0.14, vol: 0.28, delay: i * 0.07 })),
    };
  },
};

/* -------------------------------------------------------------- Music -- */
const Music = {
  song: null,
  playing: false,
  paused: false,
  startTime: 0,   // ctx time of song beat 0 (after the count-in)
  step: 0,        // next 16th-note step to schedule
  stepTime: 0,    // ctx time of that step
  stepDur: 0,
  LOOKAHEAD: 0.18,

  start(song) {
    this.stop();
    const ac = Audio.ctx;
    if (!ac) return false;
    this.song = song;
    this.stepDur = (60 / song.bpm) / 4;
    const spb = this.stepDur * 4;
    const t0 = ac.currentTime + 0.25;
    this.startTime = t0 + CFG.COUNT_IN_BEATS * spb;
    this.step = 0;
    this.stepTime = this.startTime;
    this.playing = true;
    this.paused = false;
    // Restore the music bus (failSong() ducks it between tracks).
    Audio.musicGain.gain.setValueAtTime(0.22, ac.currentTime);
    if (Audio.delay) {
      Audio.delay.delayTime.setValueAtTime(spb * 0.75, ac.currentTime);
    }
    // Count-in ticks, sample-accurate on the music bus.
    for (let i = 0; i < CFG.COUNT_IN_BEATS; i++) {
      Instruments.tick(ac, Audio.musicGain, t0 + i * spb,
        i === CFG.COUNT_IN_BEATS - 1 ? 1760 : 1320);
    }
    this.pump();
    return true;
  },

  // Schedule every step that falls inside the lookahead horizon. Called from
  // the game loop and (when available) a setInterval, so music keeps playing
  // even if a frame is late.
  pump() {
    if (!this.playing || this.paused) return;
    const ac = Audio.ctx;
    if (!ac || !this.song) return;
    const horizon = ac.currentTime + this.LOOKAHEAD;
    const total = this.song.bars * 16;
    let guard = 0;
    while (this.step < total && this.stepTime < horizon && guard++ < 64) {
      scheduleSongStep(ac, Audio.musicGain, Audio.delay, this.song,
        this.step, this.stepTime, this.stepDur);
      this.step++;
      this.stepTime = this.startTime + this.step * this.stepDur;
    }
  },

  // Seconds since song beat 0; negative during the count-in.
  songTime() {
    return Audio.ctx ? Audio.ctx.currentTime - this.startTime : 0;
  },

  stop() {
    this.playing = false;
    this.paused = false;
    this.song = null;
    this.step = 0;
  },

  // Suspending the context freezes currentTime, so the song position freezes
  // with it — pause is sample-accurate with no clock bookkeeping.
  pause() {
    if (!this.playing) return;
    this.paused = true;
    if (Audio.ctx && Audio.ctx.suspend) Audio.ctx.suspend();
  },

  resume() {
    if (!this.playing) return;
    this.paused = false;
    if (Audio.ctx && Audio.ctx.resume) Audio.ctx.resume();
  },
};

/* ------------------------------------------------- per-song best scores -- */
const BestScores = {
  KEY: "neon-beat-bests-v1",

  load() {
    try {
      const raw = localStorage.getItem(this.KEY);
      const obj = raw ? JSON.parse(raw) : {};
      return obj && typeof obj === "object" ? obj : {};
    } catch (e) {
      return {};
    }
  },

  save(map) {
    try { localStorage.setItem(this.KEY, JSON.stringify(map)); } catch (e) { /* ignore */ }
  },

  get(songId) {
    return this.load()[songId] || null;
  },

  // Stores the entry when it beats (or ties) the previous best — ties are
  // stored so a re-submit can update the initials. isNew is strict: only a
  // strictly higher score counts as a new best. Returns { best, isNew }.
  submit(songId, entry) {
    const map = this.load();
    const prev = map[songId] || null;
    const isNew = !prev || entry.score > prev.score;
    if (!prev || entry.score >= prev.score) {
      map[songId] = entry;
      this.save(map);
    }
    return { best: map[songId] || null, isNew };
  },

  // Campaign clears only — bonus tracks must not inflate the menu counter.
  clearedCount() {
    const map = this.load();
    return SONGS.filter((s) => !s.bonus && map[s.id]).length;
  },

  // Sequential unlock for campaign tracks: a track opens once the previous
  // CAMPAIGN track is cleared (scanning backwards, so interleaved bonus
  // tracks never break the chain). Bonus tracks are always open.
  isUnlocked(index) {
    const song = SONGS[index];
    if (!song) return false;
    if (song.bonus) return true;
    if (index <= 0) return true;
    for (let i = index - 1; i >= 0; i--) {
      if (SONGS[i].bonus) continue;
      return !!this.get(SONGS[i].id);
    }
    return true;
  },
};
