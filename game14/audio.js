const _Audio = window.Audio;

const Music = (() => {
  const tracks = { menu: "../assets/audio/menu.mp3", gameplay: "../assets/audio/dungeon.mp3" };
  let _audio, current, muted, started;

  function init() {
    if (_audio) return;
    _audio = new _Audio();
    _audio.volume = 0.22;
    _audio.loop = true;
  }

  function play(name) {
    init();
    if (muted) return;
    if (current === name && _audio.paused) { _audio.resume(); return; }
    current = name;
    _audio.src = tracks[name];
    if (!_audio.src) return;
    const tryPlay = () => {
      _audio.play().catch(() => {
        document.addEventListener("pointerdown", tryPlay, { once: true });
        document.addEventListener("keydown", tryPlay, { once: true });
      });
      if (_audio._ctxResumed) return;
      _audio._ctxResumed = true;
      try { const c = new (window.AudioContext || window.webkitAudioContext)(); c.resume(); c.close(); } catch(e) {}
    };
    document.addEventListener("pointerdown", tryPlay, { once: true });
    document.addEventListener("keydown", tryPlay, { once: true });
    tryPlay();
  }

  function pause() { if (_audio) _audio.pause(); }
  function stop() { if (_audio) { _audio.pause(); _audio.currentTime = 0; } current = null; }

  return { play, pause, stop, setMuted(m) { muted = m; if (muted) pause(); else if (current) play(current); }, init };
})();

const Audio = (() => {
  let ctx, sfxGain;

  function ensure() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      sfxGain = ctx.createGain();
      sfxGain.gain.value = 0.5;
      sfxGain.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume();
  }

  function tone({ freq, end, type = "square", dur, vol = 0.3, delay = 0, detune = 0 }) {
    ensure();
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (end !== undefined) o.frequency.linearRampToValueAtTime(end, t + (dur || 0.1));
    o.detune.value = detune;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (dur || 0.1));
    o.connect(g);
    g.connect(sfxGain);
    o.start(t);
    o.stop(t + (dur || 0.1) + 0.05);
  }

  function noise({ dur = 0.15, vol = 0.3, filter = 3000, q = 1, delay = 0 }) {
    ensure();
    const bufSize = ctx.sampleRate * dur;
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = "lowpass";
    filt.frequency.value = filter;
    filt.Q.value = q;
    const g = ctx.createGain();
    const t = ctx.currentTime + delay;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(sfxGain);
    src.start(t);
  }

  return {
    sfx: {
      flip() { tone({ freq: 600, end: 900, type: "sine", dur: 0.08, vol: 0.25 }); },
      grab() { tone({ freq: 800, end: 1200, type: "sine", dur: 0.1, vol: 0.2 }); },
      hurt() { noise({ dur: 0.2, vol: 0.4, filter: 1500, q: 2 }); tone({ freq: 200, end: 80, type: "sawtooth", dur: 0.25, vol: 0.3 }); },
      die() { noise({ dur: 0.4, vol: 0.5, filter: 2000, q: 1.5 }); tone({ freq: 300, end: 50, type: "sawtooth", dur: 0.5, vol: 0.35 }); },
      reach() { tone({ freq: 523, end: 523, type: "sine", dur: 0.15, vol: 0.25 }); tone({ freq: 659, end: 659, type: "sine", dur: 0.15, vol: 0.25, delay: 0.12 }); tone({ freq: 784, end: 784, type: "sine", dur: 0.25, vol: 0.3, delay: 0.24 }); },
      over() { tone({ freq: 400, end: 200, type: "square", dur: 0.3, vol: 0.2 }); tone({ freq: 300, end: 100, type: "square", dur: 0.5, vol: 0.2, delay: 0.25 }); },
      win() { [523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, type: "sine", dur: 0.2, vol: 0.25, delay: i * 0.15 })); },
      click() { tone({ freq: 1000, end: 800, type: "sine", dur: 0.04, vol: 0.15 }); },
      deny() { tone({ freq: 300, end: 200, type: "square", dur: 0.1, vol: 0.15 }); },
      warn() { tone({ freq: 440, type: "square", dur: 0.08, vol: 0.15 }); },
    },
    setMuted(m) { if (sfxGain) sfxGain.gain.value = m ? 0 : 0.5; },
  };
})();

const HighScores = {
  KEY: "neon-flip-highscores-v1",
  MAX: 10,
  load() { try { return JSON.parse(localStorage.getItem(this.KEY)) || []; } catch { return []; } },
  save(list) { localStorage.setItem(this.KEY, JSON.stringify(list.slice(0, this.MAX))); },
  qualifies(score) { const s = this.load(); return s.length < this.MAX || score > s[s.length - 1]?.score; },
  add(name, score) { const s = this.load(); s.push({ name, score }); s.sort((a, b) => b.score - a.score); this.save(s); return s; },
};

function setAllMuted(m) { Music.setMuted(m); Audio.setMuted(m); }
