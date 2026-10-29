// NEON RINK - game22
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
      el.volume = 0.22;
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

  function noise({ dur = 0.12, vol = 0.3, delay = 0, decay = 1, lowpass = 0 }) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime + delay;
    const n = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay);
    const node = ctx.createBufferSource();
    node.buffer = buf;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    if (lowpass) {
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = lowpass;
      node.connect(lp);
      lp.connect(g);
    } else {
      node.connect(g);
    }
    g.connect(sfxGain);
    node.start(t0);
  }

  // slap: the crisp composite crack of mallet on puck
  function slap({ vol = 0.3, dur = 0.1, delay = 0 }) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime + delay;
    noise({ dur: dur, vol: vol, delay: delay, decay: 3, lowpass: 5200 });
    tone({ freq: 1500, end: 320, type: "triangle", dur: dur, vol: vol * 0.6, delay: delay });
  }

  // horn: two-note fanfare for a scored goal
  function horn({ vol = 0.3, delay = 0, down = false }) {
    if (muted || !ensure()) return;
    const a = down ? [660, 470, 300] : [430, 620, 880];
    for (let i = 0; i < a.length; i++) {
      tone({
        freq: a[i],
        end: down ? a[i] * 0.7 : a[i] * 1.25,
        type: "sawtooth",
        dur: 0.2,
        vol: vol,
        delay: delay + i * 0.11,
      });
    }
  }

  const sfx = {
    click: () => tone({ freq: 520, dur: 0.06, vol: 0.2 }),
    deny: () => tone({ freq: 220, end: 150, dur: 0.12, vol: 0.25 }),

    // puck on mallet — louder and lower the harder the strike
    clack: (pw) => {
      const k = Math.max(0, Math.min(1, pw / 900));
      slap({ vol: 0.16 + k * 0.3, dur: 0.06 + k * 0.08 });
      tone({ freq: 240 + (1 - k) * 520, end: 90, type: "sawtooth", dur: 0.05 + k * 0.09, vol: 0.1 + k * 0.22 });
    },

    // puck on boards — a duller thud, pitch follows impact speed
    wall: (pw) => {
      const k = Math.max(0, Math.min(1, pw / 900));
      noise({ dur: 0.05 + k * 0.07, vol: 0.08 + k * 0.2, decay: 4, lowpass: 1600 });
      tone({ freq: 180 + (1 - k) * 260, end: 70, type: "triangle", dur: 0.05 + k * 0.06, vol: 0.06 + k * 0.16 });
    },

    post: () => tone({ freq: 1180, end: 760, type: "square", dur: 0.14, vol: 0.2 }),

    scrape: () => {
      if (!ensure()) return;
      tone({ freq: 320, end: 240, type: "square", dur: 0.3, vol: 0.05 });
    },

    whistle: () => {
      tone({ freq: 2050, end: 2450, type: "triangle", dur: 0.16, vol: 0.22 });
      tone({ freq: 2450, end: 2150, type: "triangle", dur: 0.12, vol: 0.16, delay: 0.17 });
    },

    goalMe: () => {
      horn({ vol: 0.32 });
      noise({ dur: 0.4, vol: 0.3, decay: 2, lowpass: 900 });
      tone({ freq: 120, end: 46, type: "sawtooth", dur: 0.4, vol: 0.3 });
    },

    goalThem: () => {
      horn({ vol: 0.28, down: true });
      noise({ dur: 0.35, vol: 0.26, decay: 2, lowpass: 700 });
      tone({ freq: 200, end: 60, type: "sawtooth", dur: 0.42, vol: 0.26 });
    },

    // mallet on mallet — a shove, not a shot
    shove: () => {
      noise({ dur: 0.09, vol: 0.16, decay: 3, lowpass: 2400 });
      tone({ freq: 420, end: 180, type: "triangle", dur: 0.09, vol: 0.14 });
    },

    // rally kept alive
    rapid: () => {
      tone({ freq: 700, dur: 0.07, vol: 0.22 });
      tone({ freq: 1000, dur: 0.07, vol: 0.22, delay: 0.08 });
      tone({ freq: 1350, dur: 0.11, vol: 0.22, delay: 0.16 });
    },

    matchClear: () => {
      tone({ freq: 440, dur: 0.1, vol: 0.3 });
      tone({ freq: 550, dur: 0.1, vol: 0.3, delay: 0.12 });
      tone({ freq: 660, dur: 0.1, vol: 0.3, delay: 0.24 });
      tone({ freq: 880, dur: 0.22, vol: 0.3, delay: 0.36 });
    },

    warn: () => tone({ freq: 880, dur: 0.06, vol: 0.15, type: "triangle" }),

    over: () => tone({ freq: 260, end: 90, type: "sawtooth", dur: 0.6, vol: 0.35 }),

    win: () => {
      tone({ freq: 520, dur: 0.12, vol: 0.3 });
      tone({ freq: 660, dur: 0.12, vol: 0.3, delay: 0.14 });
      tone({ freq: 880, dur: 0.25, vol: 0.3, delay: 0.28 });
      tone({ freq: 1100, dur: 0.3, vol: 0.25, delay: 0.42 });
    },

    pause: () => tone({ freq: 480, dur: 0.08, vol: 0.2 }),
  };

  function setMuted(m) {
    muted = m;
  }

  return { sfx, setMuted, init };
})();

function setAllMuted(m) { Music.setMuted(m); Audio.setMuted(m); }

const HighScores = {
  KEY: "neon-rink-highscores-v1",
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
