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

  load("menu", "audio/title.mp3");
  load("play", "audio/urgent.mp3");
  load("win", "audio/victory.mp3");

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

  function sfx() {
    return {
      shoot() { tone({ freq: 880, end: 660, type: "square", dur: 0.06, vol: 0.15 }); },
      eshoot() { tone({ freq: 220, end: 150, type: "sawtooth", dur: 0.1, vol: 0.1 }); },
      hit() { tone({ freq: 200, type: "square", dur: 0.06, vol: 0.2 }); noise({ dur: 0.06, vol: 0.25, filter: 2000 }); },
      kill(pitch = 400) { tone({ freq: pitch, end: 120, type: "square", dur: 0.18, vol: 0.2 }); noise({ dur: 0.15, vol: 0.2, filter: 3000 }); },
      gem() { tone({ freq: 660, end: 1100, type: "sine", dur: 0.1, vol: 0.18 }); },
      hurt() { tone({ freq: 180, end: 80, type: "sawtooth", dur: 0.2, vol: 0.25 }); noise({ dur: 0.15, vol: 0.3, filter: 600 }); },
      die() { noise({ dur: 0.5, vol: 0.4, filter: 400, q: 0.5 }); tone({ freq: 300, end: 50, type: "sawtooth", dur: 0.4, vol: 0.2 }); },
      bossIntro() { tone({ freq: 80, end: 160, type: "sawtooth", dur: 0.8, vol: 0.2, delay: 0 }); noise({ dur: 0.6, vol: 0.2, filter: 200, q: 2, delay: 0.3 }); },
      bigboom() { noise({ dur: 0.8, vol: 0.5, filter: 300, q: 1 }); tone({ freq: 150, end: 30, type: "sawtooth", dur: 0.7, vol: 0.3 }); },
      floorClear() { tone({ freq: 440, end: 880, type: "sine", dur: 0.25, vol: 0.2, delay: 0 }); tone({ freq: 880, end: 1320, type: "sine", dur: 0.3, vol: 0.2, delay: 0.2 }); },
      over() { tone({ freq: 400, end: 200, type: "square", dur: 0.4, vol: 0.2, delay: 0 }); tone({ freq: 300, end: 150, type: "square", dur: 0.5, vol: 0.2, delay: 0.3 }); },
      win() { tone({ freq: 523, end: null, type: "sine", dur: 0.15, vol: 0.2, delay: 0 }); tone({ freq: 659, end: null, type: "sine", dur: 0.15, vol: 0.2, delay: 0.15 }); tone({ freq: 784, end: null, type: "sine", dur: 0.15, vol: 0.2, delay: 0.3 }); tone({ freq: 1047, end: null, type: "sine", dur: 0.5, vol: 0.25, delay: 0.45 }); },
      buy() { tone({ freq: 500, end: 900, type: "sine", dur: 0.1, vol: 0.15 }); },
      deny() { tone({ freq: 200, end: 150, type: "square", dur: 0.08, vol: 0.15 }); },
      click() { tone({ freq: 700, type: "sine", dur: 0.03, vol: 0.1 }); },
      powerup() { noise({ dur: 0.2, vol: 0.2, filter: 4000, q: 2 }); tone({ freq: 440, end: 1760, type: "sine", dur: 0.15, vol: 0.15 }); },
      emp() { noise({ dur: 0.6, vol: 0.45, filter: 5000, q: 0.5 }); tone({ freq: 1000, end: 100, type: "sawtooth", dur: 0.5, vol: 0.2 }); },
      nuke() { noise({ dur: 1.2, vol: 0.5, filter: 1000, q: 0.3 }); tone({ freq: 200, end: 20, type: "sawtooth", dur: 1.0, vol: 0.3 }); },
    };
  }

  return {
    init,
    sfx,
    setMuted(m) { if (sfxGain) sfxGain.gain.value = m ? 0 : 0.5; },
  };
})();

const HighScores = {
  KEY: "void-surge-highscores-v1", MAX: 10,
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
