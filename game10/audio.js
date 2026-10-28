// Neon Drift — music, synthesized SFX, highscores

const Music = (() => {
  let tracks = {};
  let current = null;
  const ctx = new (window.AudioContext || window.webkitAudioContext)();

  function load(name, src) {
    const el = new window.Audio(src);
    el.loop = true;
    el.volume = 0.22;
    tracks[name] = el;
    return el;
  }

  load("menu", "../assets/audio/menu.mp3");
  load("play", "../assets/audio/dungeon.mp3");
  load("boss", "../assets/audio/boss.mp3");

  return {
    play(name) {
      if (ctx.state === "suspended") ctx.resume();
      if (current && current !== name) { tracks[current].pause(); }
      if (current === name) { tracks[current].pause(); current = null; return; }
      current = name;
      const el = tracks[name];
      if (el) { el.currentTime = 0; el.play().catch(() => {}); }
    },
    pause() { if (current) tracks[current].pause(); current = null; },
    stop() { if (current) tracks[current].pause(); current = null; },
    setMuted(m) { Object.values(tracks).forEach(t => t.volume = m ? 0 : 0.22); },
    init() { if (ctx.state === "suspended") ctx.resume(); },
  };
})();

const Audio = (() => {
  let actx = null, masterGain = null, sfxGain = null, noiseBuf = null;

  function init() {
    if (actx) return;
    actx = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = actx.createGain();
    masterGain.connect(actx.destination);
    sfxGain = actx.createGain();
    sfxGain.gain.value = 0.5;
    sfxGain.connect(masterGain);
    const len = actx.sampleRate * 1.0;
    noiseBuf = actx.createBuffer(1, len, actx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  function tone({ freq = 440, end = null, type = "square", dur = 0.12, vol = 0.25, delay = 0, detune = 0 }) {
    if (!actx) return;
    const t = actx.currentTime + delay;
    const o = actx.createOscillator();
    const g = actx.createGain();
    o.type = type;
    o.frequency.value = freq;
    if (end !== null) o.frequency.linearRampToValueAtTime(end, t + dur);
    o.detune.value = detune;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(sfxGain);
    o.start(t);
    o.stop(t + dur + 0.01);
  }

  function noise({ dur = 0.12, vol = 0.3, filter = 800, q = 1, delay = 0 }) {
    if (!actx) return;
    const t = actx.currentTime + delay;
    const s = actx.createBufferSource();
    s.buffer = noiseBuf;
    const f = actx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = filter;
    f.Q.value = q;
    const g = actx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(sfxGain);
    s.start(t);
    s.stop(t + dur + 0.01);
  }

  return {
    init,
    setMuted(m) { if (sfxGain) sfxGain.gain.value = m ? 0 : 0.5; },
    sfx: {
      shoot() { tone({ freq: 880, end: 440, type: "square", dur: 0.08, vol: 0.12 }); },
      hit() { tone({ freq: 300, end: 120, type: "square", dur: 0.09, vol: 0.16 }); noise({ dur: 0.06, vol: 0.12, filter: 1600 }); },
      large() { noise({ dur: 0.35, vol: 0.35, filter: 500, q: 0.7 }); tone({ freq: 220, end: 70, type: "sawtooth", dur: 0.3, vol: 0.2 }); },
      medium() { noise({ dur: 0.24, vol: 0.3, filter: 700, q: 0.8 }); tone({ freq: 320, end: 90, type: "sawtooth", dur: 0.22, vol: 0.18 }); },
      small() { noise({ dur: 0.14, vol: 0.24, filter: 1100, q: 1 }); tone({ freq: 480, end: 160, type: "square", dur: 0.14, vol: 0.16 }); },
      boss() { tone({ freq: 160, end: 60, type: "sawtooth", dur: 0.2, vol: 0.28 }); noise({ dur: 0.16, vol: 0.24, filter: 320, q: 0.6 }); },
      thrust() { noise({ dur: 0.08, vol: 0.08, filter: 420, q: 0.6 }); },
      hurt() { tone({ freq: 240, end: 80, type: "square", dur: 0.2, vol: 0.24 }); noise({ dur: 0.16, vol: 0.22, filter: 500 }); },
      die() { noise({ dur: 0.6, vol: 0.45, filter: 320, q: 0.5 }); tone({ freq: 200, end: 40, type: "sawtooth", dur: 0.5, vol: 0.26 }); },
      powerup() { tone({ freq: 520, end: 1320, type: "sine", dur: 0.16, vol: 0.2 }); noise({ dur: 0.12, vol: 0.14, filter: 3600, q: 2 }); },
      bomb() { noise({ dur: 0.7, vol: 0.5, filter: 420, q: 0.6 }); tone({ freq: 120, end: 40, type: "sawtooth", dur: 0.6, vol: 0.3 }); },
      shield() { tone({ freq: 600, end: 1200, type: "sine", dur: 0.14, vol: 0.2 }); noise({ dur: 0.08, vol: 0.12, filter: 3000 }); },
      waveClear() { tone({ freq: 523, end: null, type: "sine", dur: 0.15, vol: 0.2 }); tone({ freq: 659, end: null, type: "sine", dur: 0.15, vol: 0.2, delay: 0.12 }); tone({ freq: 784, end: null, type: "sine", dur: 0.15, vol: 0.2, delay: 0.24 }); tone({ freq: 1047, end: null, type: "sine", dur: 0.35, vol: 0.24, delay: 0.36 }); },
      over() { tone({ freq: 300, end: 150, type: "square", dur: 0.4, vol: 0.2 }); tone({ freq: 220, end: 110, type: "square", dur: 0.6, vol: 0.2, delay: 0.3 }); },
      win() { tone({ freq: 523, end: null, type: "sine", dur: 0.15, vol: 0.2 }); tone({ freq: 659, end: null, type: "sine", dur: 0.15, vol: 0.2, delay: 0.15 }); tone({ freq: 784, end: null, type: "sine", dur: 0.15, vol: 0.2, delay: 0.3 }); tone({ freq: 1047, end: null, type: "sine", dur: 0.5, vol: 0.25, delay: 0.45 }); },
      buy() { tone({ freq: 700, end: 1000, type: "sine", dur: 0.08, vol: 0.15 }); },
      deny() { tone({ freq: 200, end: 150, type: "square", dur: 0.08, vol: 0.15 }); },
      click() { tone({ freq: 700, type: "sine", dur: 0.03, vol: 0.1 }); },
    },
  };
})();

const HighScores = {
  KEY: "neon-drift-highscores-v1", MAX: 10,
  load() {
    try { return JSON.parse(localStorage.getItem(this.KEY)) || []; }
    catch { return []; }
  },
  save(list) { localStorage.setItem(this.KEY, JSON.stringify(list.slice(0, this.MAX))); },
  qualifies(score) { const list = this.load(); return list.length < this.MAX || score > (list[this.MAX - 1] || 0).score; },
  add(name, score) {
    const list = this.load();
    list.push({ name, score, date: Date.now() });
    list.sort((a, b) => b.score - a.score);
    this.save(list);
  },
};

function setAllMuted(m) { Music.setMuted(m); Audio.setMuted(m); }
