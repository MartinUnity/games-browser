// NEON BOMBER - game19
// Shared CC0 music wrapper, synthesized Web Audio SFX, highscore storage

const Music = (() => {
  const src = {
    menu: "../assets/audio/menu.mp3",
    gameplay: "../assets/audio/dungeon.mp3",
    boss: "../assets/audio/boss.mp3",
  };
  const els = {};
  let current = null;
  let muted = false;

  function play(name) {
    if (muted) return;
    if (current !== name) {
      if (current && els[current]) els[current].pause();
      current = name;
      const el = els[name] || (els[name] = new window.Audio(src[name]));
      el.loop = true;
      el.volume = 0.10;
      el.currentTime = 0;
      el.play().catch(() => {
        const retry = () => {
          if (!muted && current === name) els[name].play().catch(() => {});
        };
        document.addEventListener("pointerdown", retry, { once: true });
        document.addEventListener("keydown", retry, { once: true });
      });
    } else if (els[name] && els[name].paused) {
      els[name].play().catch(() => {});
    }
  }

  function pause() {
    if (current && els[current]) els[current].pause();
  }

  function stop() {
    if (current && els[current]) {
      els[current].pause();
      els[current].currentTime = 0;
    }
    current = null;
  }

  function setMuted(m) {
    muted = m;
    if (m) pause();
    else if (current && els[current]) els[current].play().catch(() => {});
  }

  return { play, pause, stop, setMuted };
})();

const Audio = (() => {
  let ctx = null;
  let sfxGain = null;
  let muted = false;

  function init() {
    try {
      ctx = new AudioContext();
      sfxGain = ctx.createGain();
      sfxGain.gain.value = 0.5;
      sfxGain.connect(ctx.destination);
    } catch (e) {
      ctx = null;
    }
  }

  function ensure() {
    if (!ctx) init();
    if (!ctx) return false;
    if (ctx.state === "suspended") ctx.resume();
    return true;
  }

  function tone({ freq = 440, end = null, type = "square", dur = 0.12, vol = 0.25, delay = 0 }) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime + delay;
    const g = ctx.createGain();
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    if (end !== null) o.frequency.exponentialRampToValueAtTime(Math.max(1, end), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g);
    g.connect(sfxGain);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  function noise({ dur = 0.12, vol = 0.3, delay = 0 }) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime + delay;
    const n = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const node = ctx.createBufferSource();
    node.buffer = buf;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    node.connect(g);
    g.connect(sfxGain);
    node.start(t0);
  }

  // Explosion: a noise body swept down through a lowpass, plus a sub thump.
  // Layered so it still reads as a blast under the music.
  function blast({ vol = 0.5, dur = 0.45, delay = 0 }) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime + delay;

    const n = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < n; i++) {
      const k = i / n;
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - k, 2.2);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(2800, t0);
    lp.frequency.exponentialRampToValueAtTime(160, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(lp);
    lp.connect(g);
    g.connect(sfxGain);
    src.start(t0);

    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(130, t0);
    o.frequency.exponentialRampToValueAtTime(36, t0 + 0.3);
    const og = ctx.createGain();
    og.gain.setValueAtTime(vol * 0.85, t0);
    og.gain.exponentialRampToValueAtTime(0.001, t0 + 0.32);
    o.connect(og);
    og.connect(sfxGain);
    o.start(t0);
    o.stop(t0 + 0.36);
  }

  const sfx = {
    click: () => tone({ freq: 520, dur: 0.06, vol: 0.2 }),
    deny: () => tone({ freq: 220, end: 160, dur: 0.12, vol: 0.25 }),
    tick: () => tone({ freq: 330, dur: 0.025, vol: 0.08, type: "triangle" }),
    place: () => {
      tone({ freq: 300, end: 180, dur: 0.09, vol: 0.22, type: "triangle" });
      noise({ dur: 0.05, vol: 0.1 });
    },
    boom: () => blast({ vol: 0.55, dur: 0.5 }),
    chain: () => {
      blast({ vol: 0.5, dur: 0.42 });
      tone({ freq: 420, end: 900, type: "square", dur: 0.16, vol: 0.2, delay: 0.02 });
    },
    crate: () => {
      tone({ freq: 240, end: 120, dur: 0.1, vol: 0.16, type: "triangle" });
      noise({ dur: 0.08, vol: 0.12 });
    },
    pickup: () => {
      tone({ freq: 700, dur: 0.08, vol: 0.26 });
      tone({ freq: 1050, dur: 0.12, vol: 0.24, delay: 0.08 });
    },
    shield: () => {
      tone({ freq: 520, end: 880, type: "sine", dur: 0.22, vol: 0.26 });
      tone({ freq: 880, end: 520, type: "sine", dur: 0.22, vol: 0.18, delay: 0.1 });
    },
    portal: () => {
      tone({ freq: 300, end: 900, type: "sine", dur: 0.4, vol: 0.24 });
      tone({ freq: 450, end: 1350, type: "triangle", dur: 0.4, vol: 0.14, delay: 0.08 });
    },
    exit: () => {
      tone({ freq: 440, dur: 0.1, vol: 0.28 });
      tone({ freq: 660, dur: 0.1, vol: 0.28, delay: 0.1 });
      tone({ freq: 880, dur: 0.1, vol: 0.28, delay: 0.2 });
      tone({ freq: 1320, dur: 0.3, vol: 0.26, delay: 0.3 });
    },
    bossHit: () => {
      tone({ freq: 260, end: 140, type: "square", dur: 0.12, vol: 0.28 });
      noise({ dur: 0.1, vol: 0.18 });
    },
    bossDie: () => {
      blast({ vol: 0.6, dur: 1.1 });
      blast({ vol: 0.45, dur: 0.7, delay: 0.18 });
      tone({ freq: 320, end: 40, type: "sawtooth", dur: 1.0, vol: 0.3 });
      tone({ freq: 880, dur: 0.2, vol: 0.2, delay: 0.5 });
    },
    die: () => {
      tone({ freq: 620, end: 70, type: "sawtooth", dur: 0.7, vol: 0.35 });
      noise({ dur: 0.5, vol: 0.2, delay: 0.2 });
    },
    over: () => tone({ freq: 260, end: 90, type: "sawtooth", dur: 0.6, vol: 0.35 }),
    win: () => {
      tone({ freq: 520, dur: 0.12, vol: 0.3 });
      tone({ freq: 660, dur: 0.12, vol: 0.3, delay: 0.14 });
      tone({ freq: 880, dur: 0.25, vol: 0.3, delay: 0.28 });
    },
    levelClear: () => {
      tone({ freq: 440, dur: 0.1, vol: 0.3 });
      tone({ freq: 550, dur: 0.1, vol: 0.3, delay: 0.12 });
      tone({ freq: 660, dur: 0.1, vol: 0.3, delay: 0.24 });
      tone({ freq: 880, dur: 0.22, vol: 0.3, delay: 0.36 });
    },
    extraLife: () => {
      tone({ freq: 660, dur: 0.08, vol: 0.3 });
      tone({ freq: 880, dur: 0.08, vol: 0.3, delay: 0.09 });
      tone({ freq: 1100, dur: 0.14, vol: 0.3, delay: 0.18 });
    },
    pause: () => tone({ freq: 480, dur: 0.08, vol: 0.2 }),
  };

  function setMuted(m) { muted = m; }

  return { sfx, setMuted, init };
})();

function setAllMuted(m) { Music.setMuted(m); Audio.setMuted(m); }

const HighScores = {
  KEY: "neon-bomber-highscores-v1",
  MAX: 10,
  load() {
    try { return JSON.parse(localStorage.getItem(this.KEY)) || []; }
    catch (e) { return []; }
  },
  save(list) { localStorage.setItem(this.KEY, JSON.stringify(list.slice(0, this.MAX))); },
  qualifies(score) {
    if (score <= 0) return false;
    const list = this.load();
    if (list.length < this.MAX) return true;
    return score > list[list.length - 1].score;
  },
  add(name, score) {
    const list = this.load();
    list.push({ name, score });
    list.sort((a, b) => b.score - a.score);
    this.save(list);
  },
};
