// Headless smoke test for game23 — stubs DOM/canvas/localStorage and runs the game loop.
const fs = require("fs");
const vm = require("vm");
const path = require("path");

const DIR = process.argv[2] || path.resolve(__dirname, "..");

const errors = [];
const origError = console.error;

// ---------- DOM stubs ----------
const CTX = { on: false, ops: {}, bad: [] };

function makeCtx2D(name) {
  const noop = () => {};
  const store = {};
  const target = {
    canvas: null,
    createPattern: () => ({ __pattern: true }),
    createLinearGradient: () => ({ addColorStop: noop }),
    measureText: () => ({ width: 10 }),
    getImageData: () => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 }),
  };
  return new Proxy(target, {
    get(t, prop) {
      if (prop in t) return t[prop];
      if (typeof prop === "symbol") return undefined;
      if (prop in store) return store[prop];
      // Unknown method: record it so we can check the draw stream for NaN args
      return (...args) => {
        if (!CTX.on) return;
        CTX.ops[prop] = (CTX.ops[prop] || 0) + 1;
        for (const a of args) {
          if (typeof a === "number" && !Number.isFinite(a)) CTX.bad.push(`${name}.${prop}(${args.join(",")})`);
        }
      };
    },
    set(t, prop, v) { store[prop] = v; return true; },
  });
}

let elementSeq = 0;
function makeElement(tag, id) {
  const el = {
    tagName: String(tag).toUpperCase(),
    id: id || "",
    _seq: elementSeq++,
    children: [],
    style: {},
    value: "",
    textContent: "",
    innerHTML: "",
    width: 0,
    height: 0,
    scrollTop: 0,
    scrollHeight: 0,
    _classes: new Set(),
    _listeners: {},
    classList: {
      add: (...c) => c.forEach((x) => el._classes.add(x)),
      remove: (...c) => c.forEach((x) => el._classes.delete(x)),
      toggle: (c) => (el._classes.has(c) ? el._classes.delete(c) : el._classes.add(c)),
      contains: (c) => el._classes.has(c),
    },
    addEventListener(type, fn) { (el._listeners[type] ||= []).push(fn); },
    removeEventListener() {},
    appendChild(c) { el.children.push(c); return c; },
    removeChild(c) { el.children = el.children.filter((x) => x !== c); },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 960, height: 600, right: 960, bottom: 600 }),
    querySelector: (sel) => makeElement("div"),
    querySelectorAll: (sel) => [makeElement("div")],
    focus() {},
    blur() {},
    click() { (el._listeners.click || []).forEach((fn) => fn({ clientX: 0, clientY: 0, preventDefault() {} })); },
    submit() { (el._listeners.submit || []).forEach((fn) => fn({ preventDefault() {} })); },
    getContext: () => makeCtx2D(el.id),
    toDataURL: () => "data:,",
    setAttribute() {},
    getAttribute: () => null,
  };
  return el;
}

const elements = new Map();
function getEl(id) {
  if (!elements.has(id)) elements.set(id, makeElement("div", id));
  return elements.get(id);
}

const documentStub = {
  getElementById: getEl,
  createElement: (tag) => makeElement(tag),
  addEventListener(type, fn) { (docListeners[type] ||= []).push(fn); },
  removeEventListener() {},
  activeElement: null,
  body: makeElement("body"),
  documentElement: makeElement("html"),
};
const docListeners = {};

// Parse the ids that exist in index.html so missing-element bugs surface realistically
const html = fs.readFileSync(path.join(DIR, "index.html"), "utf8");
const idRe = /\bid="([^"]+)"/g;
let m;
const realIds = new Set();
while ((m = idRe.exec(html))) realIds.add(m[1]);

// Strict mode: getElementById returns null for ids not present in index.html
function strictGet(id) {
  if (!realIds.has(id)) return null;
  return getEl(id);
}
documentStub.getElementById = strictGet;

// ---------- other globals ----------
const store = new Map();
const localStorageStub = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};

let rafQueue = [];
const win = {};
const sandbox = {
  console,
  Math,
  JSON,
  Date,
  Object,
  Array,
  String,
  Number,
  Boolean,
  Set,
  Map,
  Symbol,
  Promise,
  Error,
  TypeError,
  isNaN,
  parseInt,
  parseFloat,
  setTimeout: (fn, ms) => setTimeout(fn, Math.min(ms || 0, 1)),
  clearTimeout,
  document: documentStub,
  localStorage: localStorageStub,
  performance: { now: () => Date.now() },
  requestAnimationFrame: (fn) => { rafQueue.push(fn); return rafQueue.length; },
  cancelAnimationFrame: () => {},
  Audio: function AudioStub(src) {
    return { src, play: () => Promise.resolve(), pause: () => {}, loop: false, volume: 1, currentTime: 0, paused: false };
  },
  AudioContext: function AudioContextStub() {
    const node = () => ({ connect() {}, disconnect() {}, gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} } });
    return {
      state: "running",
      currentTime: 0,
      sampleRate: 44100,
      destination: {},
      resume: () => Promise.resolve(),
      createGain: node,
      createOscillator: () => ({ ...node(), type: "square", frequency: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} }, start() {}, stop() {} }),
      createBufferSource: () => ({ ...node(), buffer: null, start() {}, stop() {} }),
      createBuffer: (ch, len) => ({ getChannelData: () => new Float32Array(len), length: len }),
    };
  },
};
const winListeners = {};
sandbox.addEventListener = (type, fn) => { (winListeners[type] ||= []).push(fn); };
sandbox.removeEventListener = () => {};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
sandbox.self = sandbox;

vm.createContext(sandbox);

// ---------- load scripts in index.html order ----------
const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map((x) => x[1]);
console.log("script order:", scripts.join(", "));
for (const src of scripts) {
  const code = fs.readFileSync(path.join(DIR, src), "utf8");
  try {
    vm.runInContext(code, sandbox, { filename: src });
    console.log("loaded", src);
  } catch (e) {
    errors.push(`LOAD ERROR in ${src}: ${e.stack || e}`);
    origError("LOAD ERROR", src, e.stack || e);
  }
}

// ---------- drive the game ----------
let vclock = 0;
function frame(n = 1) {
  for (let i = 0; i < n; i++) {
    const q = rafQueue;
    rafQueue = [];
    vclock += 16.667;
    for (const fn of q) {
      try { fn(vclock); }
      catch (e) { errors.push(`FRAME ERROR: ${e.stack || e}`); return; }
    }
  }
}
function call(label, fn) {
  try { fn(); } catch (e) { errors.push(`${label}: ${e.stack || e}`); origError(label, e.stack || e); }
}

function key(code, down = true) {
  const type = down ? "keydown" : "keyup";
  const all = [...(docListeners[type] || []), ...(winListeners[type] || [])];
  all.forEach((fn) => {
    try { fn({ code, key: code, preventDefault() {} }); }
    catch (e) { errors.push(`KEY ${type} ${code}: ${e.stack || e}`); }
  });
}

function frameOps(label) {
  CTX.on = true; CTX.ops = {}; CTX.bad = [];
  frame(1);
  CTX.on = false;
  const total = Object.values(CTX.ops).reduce((a, b) => a + b, 0);
  const top = Object.entries(CTX.ops).sort((a, b) => b[1] - a[1]).slice(0, 8)
    .map(([k, v]) => k + ":" + v).join(" ");
  console.log(`ops[${label}]: ${total} calls (${top})`);
  if (CTX.bad.length) errors.push(`ops[${label}] non-finite ctx args: ${CTX.bad.slice(0, 4).join(" | ")}`);
  if (total < 15) errors.push(`ops[${label}] only ${total} draw calls — frame is probably blank`);
  if (!CTX.ops.drawImage) errors.push(`ops[${label}] no drawImage — world/minimap not blitted`);
}

// Access lexically-scoped top-level consts from later scripts in the same context.
const R = vm.runInContext(
  "({G, CFG, TILE, TOWNS, CASTLE, MONSTER, MONSTER_DEFS, TILE_DEFS, makeMonster, makeBoss, startEncounter, generateWorld, onEnterTile, getTownAt, getRandomEncounter, SaveSystem, Render, Music, Audio, SFX, makeBoss, makeMonster, walkable, tileAtTile, snapshot, loadGame, saveGame, winGame, gameOver, toMenu, init})",
  sandbox
);
const G = () => R.G;
const atkOf = (p) => p.atk + (p.equipment.weapon ? p.equipment.weapon.atk : 0);
const defOf = (p) => p.def + (p.equipment.armor ? p.equipment.armor.def : 0);

(async () => {
  // boot happened at load (init()); run some frames
  frame(4);
  frameOps("menu");

  // Start a new game via the menu button
  call("start-btn click", () => getEl("start-btn").click());
  frame(10);
  console.log("state after start:", G().state, "player:", G().player && {
    x: Math.round(G().player.x), y: Math.round(G().player.y),
    worldX: G().player.worldX, worldY: G().player.worldY,
    hp: G().player.hp, lv: G().player.level,
  });

  // Walk right for a while (D key)
  call("hold D", () => key("KeyD", true));
  for (let i = 0; i < 900; i++) { frame(1); if (G().state === "combat") break; }
  call("release D", () => key("KeyD", false));
  console.log("state after walking:", G().state);
  if (G().state === "overworld") frameOps("overworld");

  // Force a combat encounter if none happened
  if (G().state !== "combat") {
    call("force encounter", () => R.startEncounter(R.TILE.GRASS));
    frame(3);
  }
  console.log("combat:", G().combat && { monster: G().combat.monster.name, hp: G().combat.monster.hp, turn: G().combat.turn });
  if (G().state === "combat") frameOps("combat");

  // Fight until resolved
  for (let i = 0; i < 40 && G().state === "combat"; i++) {
    call("attack click", () => getEl("combat-attack").click());
    frame(90);
  }
  console.log("state after fight:", G().state, "hp:", G().player && G().player.hp, "gold:", G().player && G().player.gold, "exp:", G().player && G().player.exp);

  // Walk into a town
  if (G().state === "overworld") {
    const town = R.TOWNS[0];
    call("teleport to town", () => {
      G().player.x = (town.x + 0.5) * R.CFG.TILE_SIZE;
      G().player.y = (town.y - 3 + 0.5) * R.CFG.TILE_SIZE;
      G().player.worldX = G().player.x / R.CFG.TILE_SIZE;
      G().player.worldY = G().player.y / R.CFG.TILE_SIZE;
      G().player.lastTileX = Math.floor(G().player.worldX);
      G().player.lastTileY = Math.floor(G().player.worldY) - 3;
    });
    call("hold S(movement w/ KeyW? use arrows)", () => key("ArrowDown", true));
    for (let i = 0; i < 400; i++) { frame(1); if (G().state === "town") break; }
    call("release", () => key("ArrowDown", false));
    console.log("state after walking to town:", G().state);
    if (G().state === "town") frameOps("town");
    if (G().state === "town") {
      call("rest click (broke)", () => getEl("town-rest").click());
      console.log("broke rest: hp:", G().player.hp, "gold:", G().player.gold);
      call("give gold", () => { G().player.gold = 1400; });
      call("wound hero", () => { G().player.hp = 5; });
      call("buy tonic", () => getEl("town-tonic").click());
      call("buy weapon x3", () => { getEl("town-weapon").click(); getEl("town-weapon").click(); getEl("town-weapon").click(); });
      call("buy armor x3", () => { getEl("town-armor").click(); getEl("town-armor").click(); getEl("town-armor").click(); });
      call("rest click (rich)", () => getEl("town-rest").click());
      const p = G().player;
      console.log("town shop:", { hp: p.hp + "/" + p.maxHp, gold: p.gold, weapon: p.equipment.weapon.name, armor: p.equipment.armor.name, tonics: p.items.tonic, atk: p.atk + R.G ? undefined : undefined });
      console.log("gear bonus atk/def:", atkOf(p), defOf(p));
      call("escape leaves town", () => key("Escape", true));
      frame(2);
      call("escape up", () => key("Escape", false));
      console.log("state after escape:", G().state, "paused:", G().paused);
    }
  }

  // Approaching the keep should warn once
  if (G().state === "overworld") {
    call("teleport near castle", () => {
      G().player.x = (R.CASTLE.x + 0.5) * R.CFG.TILE_SIZE;
      G().player.y = (R.CASTLE.y - 2 + 0.5) * R.CFG.TILE_SIZE;
      G().lastTileX = R.CASTLE.x;
      G().lastTileY = R.CASTLE.y - 3;
    });
    call("step toward castle", () => key("ArrowDown", true));
    for (let i = 0; i < 120; i++) { frame(1); if (G().castleWarned) break; }
    call("release", () => key("ArrowDown", false));
    console.log("castle warned:", G().castleWarned, "state:", G().state, "msg:", getEl("status-message").textContent);
    if (G().state === "combat") {   // walked straight into the keep: finish or lose the boss fight
      call("nerf boss", () => { G().combat.monster.hp = 12; G().combat.monster.atk = 1; });
      for (let i = 0; i < 40 && G().state === "combat"; i++) {
        call("attack", () => key("Space", true)); frame(1); call("attack up", () => key("Space", false));
        for (let j = 0; j < 40; j++) frame(1);
      }
      console.log("after castle fight:", G().state, "castleCleared:", G().castleCleared);
      if (G().state === "win") call("back to menu", () => getEl("menu-btn-win").click());
    }
  }

  // Save / load
  call("save menu key Q", () => key("KeyQ", true));
  frame(2);
  if (G().state === "save") {
    call("save click", () => getEl("save-btn").click());
    call("close click", () => getEl("save-close-btn").click());
  } else {
    console.log("NOTE: save menu not opened by KeyQ; state=", G().state);
  }
  call("load click from menu", () => { sandbox.toMenu(); getEl("load-btn").click(); });
  frame(3);
  console.log("state after load:", G().state);

  // Pause
  call("pause", () => key("KeyP", true));
  frame(2);
  console.log("paused:", G().paused, "pause-overlay display:", getEl("pause-overlay").style.display);
  call("unpause", () => key("KeyP", false));
  call("resume click", () => getEl("resume-btn").click());

  // Castle boss path (win) — a level-12 hero as a grinded run would arrive:
  // 98 HP, 31 attack, 14 defence, the town's finest steel, three tonics.
  call("prepare hero", () => {
    const p = G().player;
    p.level = 12; p.maxHp = 32 + 11 * 6; p.hp = p.maxHp;
    p.atk = 9 + 11 * 2; p.def = 3 + 11;
    p.items.tonic = 3;
  });
  console.log("prepared:", { lv: G().player.level, hp: G().player.hp, atk: atkOf(G().player), def: defOf(G().player), tonics: G().player.items.tonic });
  call("step into castle", () => {
    const t = R.CASTLE;
    G().castleCleared = false;
    G().player.x = (t.x + 0.5) * R.CFG.TILE_SIZE;
    G().player.y = (t.y + 0.5) * R.CFG.TILE_SIZE;
    G().inCastle = false;
    R.onEnterTile(t.x, t.y);
  });
  frame(2);
  console.log("boss fight:", G().state, G().combat && { name: G().combat.monster.name, hp: G().combat.monster.hp, atk: G().combat.monster.atk, boss: G().combat.boss });
  for (let i = 0; i < 60 && G().state === "combat"; i++) {
    const c = G().combat, p = G().player;
    if (!c || c.turn !== "player") { frame(30); continue; }
    if (p.hp < p.maxHp * 0.45 && p.items.tonic > 0) call("drink tonic", () => getEl("combat-item").click());
    else call("attack boss", () => getEl("combat-attack").click());
    frame(60);
  }
  console.log("boss fight ended:", G().state, "hero hp:", G().player.hp, "tonics left:", G().player.items.tonic);
  await new Promise((r) => setTimeout(r, 60));
  frame(3);
  console.log("state after boss:", G().state);
  call("submit win score", () => { getEl("win-name").value = "WIN"; getEl("win-entry").submit(); });
  console.log("castle cleared:", G().castleCleared);

  // Start a fresh run for the death path
  call("restart", () => getEl("win-retry").click());
  frame(3);

  // Death path
  call("force defeat", () => {
    R.startEncounter(R.TILE.GRASS);
    if (G().combat) {
      G().player.hp = 1;
      G().combat.monster.hp = 100000;
      G().combat.monster.atk = 999;
    }
  });
  for (let i = 0; i < 20 && G().state === "combat"; i++) {
    call("attack", () => getEl("combat-attack").click());
    frame(90);
  }
  await new Promise((r) => setTimeout(r, 200));
  frame(3);
  console.log("state after death:", G().state);

  // Score submit
  call("submit score", () => { getEl("score-name").value = "ABC"; getEl("score-entry").submit(); });

  console.log("\nhighscores:", JSON.stringify(R.SaveSystem.loadHighScores()));
  console.log("save exists:", !!R.SaveSystem.loadGame());

  // World sanity
  let w = null;
  try { w = R.generateWorld(42); } catch (e) { errors.push("generateWorld: " + (e.stack || e)); }
  if (!w) { console.log("\n=== ERRORS:", errors.length, "==="); errors.forEach((e) => origError("\n- " + e.slice(0, 400))); process.exit(1); }
  const flat = w.flat();
  const counts = {};
  flat.forEach((t) => { counts[t] = (counts[t] || 0) + 1; });
  console.log("world tile counts:", JSON.stringify(counts));

  // Render sweep: every monster shape, both combat sides hurt, and menu/world/combat states
  call("render sweep", () => {
    const types = Object.keys(R.MONSTER_DEFS);
    for (const t of types) {
      G().state = "combat";
      G().combat = {
        monster: R.makeMonster(Number(t), 7),
        turn: "player", result: null, wait: 0, isBatty: false,
        hurtMonster: 0.5, hurtHero: 0.5, fleeAttempts: 0,
      };
      G().combat.monster.hp = 5;
      R.Render.draw();
      G().combat.boss = true;
      R.Render.draw();
    }
    G().combat = null;
    G().state = "overworld";
    R.Render.draw();
  });

  console.log("\n=== ERRORS:", errors.length, "===");
  errors.forEach((e) => origError("\n- " + e));
  process.exit(errors.length ? 1 : 0);
})();
