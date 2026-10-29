// DRAGON'S BANE - game23 (open-world RPG)
// Music player, Web Audio SFX, save/load system

const Music = (() => {
  const src = {
    menu: "../assets/audio/menu.mp3",
    overworld: "../assets/audio/dungeon.mp3",
    battle: "../assets/audio/boss.mp3",
    victory: "../assets/audio/dungeon.mp3", // Reuse for now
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
      el.volume = 0.12;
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

  // SFX definitions
  const sfx = {
    // Menu/navigation
    click: () => tone({ freq: 660, dur: 0.06, vol: 0.25, type: "sine" }),
    deny: () => tone({ freq: 220, end: 160, dur: 0.12, vol: 0.25, type: "sawtooth" }),
    select: () => {
      tone({ freq: 520, dur: 0.08, vol: 0.25, type: "sine" });
      tone({ freq: 880, dur: 0.12, vol: 0.2, delay: 0.08, type: "sine" });
    },
    
    // Movement
    step: () => {
      tone({ freq: 220, dur: 0.05, vol: 0.15, type: "sine" });
      tone({ freq: 260, dur: 0.05, vol: 0.12, delay: 0.02, type: "sine" });
    },
    
    // Combat
    attack: () => {
      tone({ freq: 440, end: 660, dur: 0.1, vol: 0.25, type: "sawtooth" });
      noise({ dur: 0.08, vol: 0.2, delay: 0.05 });
    },
    hit: () => {
      tone({ freq: 330, end: 220, dur: 0.12, vol: 0.3, type: "sawtooth" });
      noise({ dur: 0.1, vol: 0.25 });
    },
    miss: () => tone({ freq: 300, dur: 0.08, vol: 0.2, type: "triangle" }),
    
    // Monster sounds
    monsterHurt: () => {
      tone({ freq: 180, end: 260, dur: 0.1, vol: 0.25, type: "triangle" });
      noise({ dur: 0.08, vol: 0.15, delay: 0.05 });
    },
    monsterDie: () => {
      tone({ freq: 220, end: 80, dur: 0.2, vol: 0.3, type: "sawtooth" });
      noise({ dur: 0.15, vol: 0.25 });
    },
    
    // Encounter
    encounter: () => {
      tone({ freq: 440, dur: 0.08, vol: 0.25, type: "sawtooth" });
      tone({ freq: 550, dur: 0.12, vol: 0.25, delay: 0.08, type: "sawtooth" });
      tone({ freq: 660, dur: 0.16, vol: 0.25, delay: 0.16, type: "sawtooth" });
    },
    
    // Level up
    levelUp: () => {
      tone({ freq: 520, dur: 0.1, vol: 0.3, type: "sine" });
      tone({ freq: 660, dur: 0.1, vol: 0.3, delay: 0.12, type: "sine" });
      tone({ freq: 880, dur: 0.15, vol: 0.3, delay: 0.24, type: "sine" });
      tone({ freq: 1100, dur: 0.2, vol: 0.25, delay: 0.36, type: "sine" });
    },
    
    // Victory
    victory: () => {
      tone({ freq: 520, dur: 0.12, vol: 0.3, type: "sine" });
      tone({ freq: 660, dur: 0.12, vol: 0.3, delay: 0.14, type: "sine" });
      tone({ freq: 880, dur: 0.25, vol: 0.3, delay: 0.28, type: "sine" });
      tone({ freq: 1100, dur: 0.3, vol: 0.25, delay: 0.42, type: "sine" });
    },
    
    // Game over
    gameOver: () => tone({ freq: 260, end: 90, type: "sawtooth", dur: 0.6, vol: 0.35 }),
    
    // Heal
    heal: () => {
      tone({ freq: 660, dur: 0.1, vol: 0.25, type: "triangle" });
      tone({ freq: 880, dur: 0.12, vol: 0.25, delay: 0.08, type: "triangle" });
    },
    
    // Gold
    gold: () => {
      tone({ freq: 880, dur: 0.06, vol: 0.25, type: "sine" });
      tone({ freq: 1100, dur: 0.08, vol: 0.25, delay: 0.06, type: "sine" });
    },
    
    // Save
    save: () => tone({ freq: 700, end: 900, dur: 0.15, vol: 0.25, type: "triangle" }),
    
    // Pause
    pause: () => tone({ freq: 480, dur: 0.08, vol: 0.2, type: "sine" }),
    
    // Fanfare
    fanfare: () => {
      tone({ freq: 392, dur: 0.15, vol: 0.3, type: "sine" });
      tone({ freq: 523, dur: 0.15, vol: 0.3, delay: 0.18, type: "sine" });
      tone({ freq: 659, dur: 0.2, vol: 0.3, delay: 0.36, type: "sine" });
      tone({ freq: 784, dur: 0.25, vol: 0.3, delay: 0.54, type: "sine" });
    },
  };

  function setMuted(m) {
    muted = m;
  }

  return { sfx, setMuted, init };
})();

function setAllMuted(m) { Music.setMuted(m); Audio.setMuted(m); }

// High scores and save game system
const SaveSystem = {
  SAVE_KEY: "dragons-bane-save-v2",
  HIGHSCORE_KEY: "dragons-bane-highscores-v2",
  MAX_SAVES: 1,
  MAX_HIGHSCORES: 10,
  
  // Save current game state
  saveGame(state) {
    try {
      localStorage.setItem(this.SAVE_KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      return false;
    }
  },
  
  // Load saved game
  loadGame() {
    try {
      const data = localStorage.getItem(this.SAVE_KEY);
      return data ? JSON.parse(data) : null;
    } catch (e) {
      return null;
    }
  },
  
  // Clear save
  clearSave() {
    localStorage.removeItem(this.SAVE_KEY);
  },
  
  // High scores
  loadHighScores() {
    try {
      const data = localStorage.getItem(this.HIGHSCORE_KEY);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      return [];
    }
  },
  
  saveHighScores(list) {
    try {
      localStorage.setItem(this.HIGHSCORE_KEY, JSON.stringify(list.slice(0, this.MAX_HIGHSCORES)));
    } catch (e) {
      // Ignore
    }
  },
  
  addHighScore(name, score, level) {
    const list = this.loadHighScores();
    list.push({ name, score, level, date: new Date().toISOString() });
    list.sort((a, b) => b.score - a.score);
    this.saveHighScores(list);
  },
  
  qualifies(score) {
    if (score <= 0) return false;
    const list = this.loadHighScores();
    if (list.length < this.MAX_HIGHSCORES) return true;
    return score > list[list.length - 1].score;
  },
};
