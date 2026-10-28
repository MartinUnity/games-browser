// NEON LANDER - game20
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

  // thrust loop nodes
  let thrustSrc = null;
  let thrustGain = null;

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

  function noise({ dur = 0.12, vol = 0.3, delay = 0, decay = 1 }) {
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
    node.connect(g);
    g.connect(sfxGain);
    node.start(t0);
  }

  // Explosion: noise body swept through a lowpass + sub thump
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

  // Continuous thrust rumble — call startThrust() / stopThrust()
  function startThrust() {
    if (muted || !ensure() || thrustSrc) return;
    const bufSize = Math.floor(ctx.sampleRate * 0.3);
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
    thrustSrc = ctx.createBufferSource();
    thrustSrc.buffer = buf;
    thrustSrc.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 320;
    lp.Q.value = 2;
    thrustGain = ctx.createGain();
    thrustGain.gain.setValueAtTime(0, ctx.currentTime);
    thrustGain.gain.linearRampToValueAtTime(0.14, ctx.currentTime + 0.08);
    thrustSrc.connect(lp);
    lp.connect(thrustGain);
    thrustGain.connect(sfxGain);
    thrustSrc.start();
  }

  function stopThrust() {
    if (!thrustSrc) return;
    const g = thrustGain;
    const src = thrustSrc;
    thrustSrc = null;
    thrustGain = null;
    g.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.12);
    setTimeout(() => { try { src.stop(); } catch (e) {} }, 200);
  }

  const sfx = {
    click: () => tone({ freq: 520, dur: 0.06, vol: 0.2 }),
    deny: () => tone({ freq: 220, end: 160, dur: 0.12, vol: 0.25 }),
    tick: () => tone({ freq: 330, dur: 0.025, vol: 0.08, type: "triangle" }),
    thrustOn: () => {
      tone({ freq: 180, end: 90, dur: 0.15, vol: 0.2, type: "sawtooth" });
      startThrust();
    },
    thrustOff: () => stopThrust(),
    bump: () => {
      tone({ freq: 140, end: 70, dur: 0.08, vol: 0.18, type: "triangle" });
      noise({ dur: 0.06, vol: 0.1 });
    },
    land: () => {
      tone({ freq: 440, dur: 0.1, vol: 0.28, type: "sine" });
      tone({ freq: 660, dur: 0.12, vol: 0.24, type: "sine", delay: 0.08 });
      tone({ freq: 880, dur: 0.2, vol: 0.2, type: "sine", delay: 0.16 });
    },
    crash: () => {
      blast({ vol: 0.6, dur: 0.7 });
      tone({ freq: 200, end: 40, type: "sawtooth", dur: 0.6, vol: 0.3 });
    },
    pickup: () => {
      tone({ freq: 700, dur: 0.08, vol: 0.26 });
      tone({ freq: 1050, dur: 0.12, vol: 0.24, delay: 0.08 });
    },
    extraLife: () => {
      tone({ freq: 660, dur: 0.08, vol: 0.3 });
      tone({ freq: 880, dur: 0.08, vol: 0.3, delay: 0.09 });
      tone({ freq: 1100, dur: 0.14, vol: 0.3, delay: 0.18 });
    },
    levelClear: () => {
      tone({ freq: 440, dur: 0.1, vol: 0.3 });
      tone({ freq: 550, dur: 0.1, vol: 0.3, delay: 0.12 });
      tone({ freq: 660, dur: 0.1, vol: 0.3, delay: 0.24 });
      tone({ freq: 880, dur: 0.22, vol: 0.3, delay: 0.36 });
    },
    over: () => tone({ freq: 260, end: 90, type: "sawtooth", dur: 0.6, vol: 0.35 }),
    win: () => {
      tone({ freq: 520, dur: 0.12, vol: 0.3 });
      tone({ freq: 660, dur: 0.12, vol: 0.3, delay: 0.14 });
      tone({ freq: 880, dur: 0.25, vol: 0.3, delay: 0.28 });
      tone({ freq: 1100, dur: 0.3, vol: 0.25, delay: 0.42 });
    },
    pause: () => tone({ freq: 480, dur: 0.08, vol: 0.2 }),
    lowFuel: () => tone({ freq: 880, dur: 0.06, vol: 0.15, type: "triangle" }),
  };

  function setMuted(m) {
    muted = m;
    if (m) stopThrust();
  }

  return { sfx, setMuted, init };
})();

function setAllMuted(m) { Music.setMuted(m); Audio.setMuted(m); }

const HighScores = {
  KEY: "neon-lander-highscores-v1",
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
