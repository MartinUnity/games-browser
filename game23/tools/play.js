// Dragon's Bane — scripted playthrough: BFS pathfinding + shopping policy.
// Answers: how long does a competent run take, and where does it stall or die?
const fs = require("fs");
const vm = require("vm");
const path = require("path");

const DIR = path.resolve(process.argv[2] || path.resolve(__dirname, "..")) + "/";

function makeRun(seed, verbose) {
  let html = "";
  try { html = fs.readFileSync(DIR + "index.html", "utf8"); } catch (e) {}
  const realIds = new Set();
  for (const m of html.matchAll(/id="([^"]+)"/g)) realIds.add(m[1]);
  const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);

  const errors = [];
  let vclock = 0;
  const timers = new Map();
  let nextTimer = 1;
  const rafCbs = [];
  const store = new Map();

  const storeItem = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), clear: () => store.clear(), key: () => null, length: 0 };
  try { Object.defineProperty(globalThis, "localStorage", { value: storeItem, configurable: true, writable: true }); } catch (e) {}

  function makeCtx() {
    const noop = () => {};
    const grad = { addColorStop: noop };
    return new Proxy({}, { get: (t, k) => {
      if (k === "createLinearGradient" || k === "createRadialGradient") return () => grad;
      if (k === "canvas") return null;
      if (k === "measureText") return () => ({ width: 10 });
      if (typeof k === "symbol") return undefined;
      return noop;
    }, set: () => true });
  }
  function makeEl(id, extra = {}) {
    const el = {
      id, style: {}, dataset: {}, textContent: "", value: "", disabled: false,
      classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false },
      listeners: {}, appendChild() {}, removeChild() {}, addEventListener(n, fn) { (el.listeners[n] ||= []).push(fn); },
      click() { (el.listeners.click || []).forEach((f) => f({ preventDefault() {} })); },
      submit() { (el.listeners.submit || []).forEach((f) => f({ preventDefault() {} })); },
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 960, height: 600 }),
      blur() {}, focus() {}, scrollIntoView() {}, querySelector: () => null, querySelectorAll: () => [],
      width: 960, height: 600,
      getContext: () => makeCtx(),
      toDataURL: () => "data:,0",
    };
    Object.assign(el, extra);
    return el;
  }
  const els = new Map();
  const getEl = (id) => {
    if (!realIds.has(id)) return null;            // mimic real getElementById strictness
    if (!els.has(id)) els.set(id, makeEl(id));
    return els.get(id);
  };
  const document = {
    getElementById: getEl,
    createElement: (tag) => makeEl("<" + tag + ">"),
    addEventListener(n, fn) { (document._l ||= {})[n] = fn; },
    removeEventListener() {},
    activeElement: null,
    body: makeEl("body"),
    documentElement: makeEl("html"),
    querySelector: () => null,
    querySelectorAll: () => [],
    visibilityState: "visible",
  };
  const AudioContextStub = function () {
    const node = () => ({ connect() {}, disconnect() {}, start() {}, stop() {}, gain: { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} }, frequency: { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {}, exponentialRampToValueAtTime() {} }, type: "", Q: { value: 0, setValueAtTime() {} }, detune: { value: 0, setValueAtTime() {} } });
    return {
      state: "running", currentTime: 0, sampleRate: 44100, destination: {},
      resume() { return Promise.resolve(); }, suspend() { return Promise.resolve(); }, close() { return Promise.resolve(); },
      createOscillator: node, createGain: node, createBiquadFilter: node, createBufferSource: () => ({ buffer: null, loop: false, connect() {}, disconnect() {}, start() {}, stop() {}, playbackRate: { value: 1 } }),
      createDynamicsCompressor: () => ({ connect() {}, disconnect() {}, threshold: { value: 0 }, knee: { value: 0 }, ratio: { value: 1 }, attack: { value: 0 }, release: { value: 0 } }),
      createStereoPanner: () => ({ connect() {}, disconnect() {}, pan: { value: 0, setValueAtTime() {} } }),
      createWaveShaper: () => ({ connect() {}, disconnect() {}, curve: null, oversample: "none" }),
      createBuffer: (ch, len) => ({ getChannelData: () => new Float32Array(len), length: len, numberOfChannels: ch, sampleRate: 44100 }),
      createPeriodicWave: () => ({}),
    };
  };
  const sandbox = {
    console: { log: () => {}, warn: () => {}, error: (...a) => errors.push("console.error " + a.join(" ")) },
    performance: { now: () => vclock },
    requestAnimationFrame: (cb) => { rafCbs.push(cb); return rafCbs.length; },
    cancelAnimationFrame: () => {},
    setTimeout: (fn, ms) => { const id = nextTimer++; timers.set(id, { at: vclock + (ms || 0), fn }); return id; },
    clearTimeout: (id) => { timers.delete(id); },
    setInterval: () => 0, clearInterval: () => {},
    document,
    localStorage: storeItem,
    navigator: { userAgent: "node" },
    location: { href: "file://" + DIR + "index.html", reload() {} },
    devicePixelRatio: 1, innerWidth: 960, innerHeight: 600,
    addEventListener(n, fn) { (sandbox._l ||= {})[n] = fn; },
    removeEventListener() {},
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    Audio: function () { return { play: () => Promise.resolve(), pause: () => {}, load: () => {}, volume: 1, currentTime: 0 }; }, AudioContext: AudioContextStub, webkitAudioContext: AudioContextStub, Image: function () {},
    Math, Date, JSON, Object, Array, String, Number, Boolean, Set, Map, Symbol, Error, TypeError, RangeError, isNaN, parseInt, parseFloat,
    Float32Array, Float64Array, Uint8Array, Uint8ClampedArray, Int32Array, ArrayBuffer, Promise, RegExp,
  };
  vm.createContext(sandbox);
  sandbox.window = sandbox;
  for (const src of scripts.length ? scripts : ["world.js", "audio.js", "render.js", "game.js"]) {
    try { vm.runInContext(fs.readFileSync(DIR + src, "utf8"), sandbox, { filename: src }); }
    catch (e) { errors.push("LOAD " + src + ": " + (e.stack || e)); }
  }
  const R = Object.assign({}, sandbox, vm.runInContext("({G, CFG, W, H, TILE, TOWNS, CASTLE, GEAR, MONSTER_DEFS, isPassable, nextWeapon, nextArmor, tonicCost, restCost, useTonic, playerAttack, tryFlee, onEnterTile})", sandbox));
  if (errors.length) { console.log('LOAD ERRORS:', errors.slice(0,3).join('\n')); }
  if (!R.CFG) { try { console.log('CFG type:', vm.runInContext('typeof CFG', sandbox)); } catch(e){} }
  const key = (code, down) => {
    const fn = (sandbox._l || {})[down ? "keydown" : "keyup"];
    if (fn) fn({ code, key: code, repeat: false, preventDefault() {} });
  };
  const press = (code) => { key(code, true); step(1); key(code, false); };
  function step(n = 1) {
    for (let i = 0; i < n; i++) {
      vclock += 16.667;
      for (const [id, t] of [...timers]) if (t.at <= vclock) { timers.delete(id); try { t.fn(); } catch (e) { errors.push("timer " + e.stack); } }
      const cbs = rafCbs.splice(0);
      for (const cb of cbs) { try { cb(vclock); } catch (e) { errors.push("frame " + (e.stack || e)); } }
    }
  }
  const S = () => R.G;
  const P = () => R.G.player;
  const TS = R.CFG.TILE_SIZE;
  const tileOf = (px) => Math.floor(px / TS);
  const pTile = () => ({ x: tileOf(P().x), y: tileOf(P().y) });

  // --- BFS over walkable tiles (player footprint is 28px < 48px tile, so tile centres are safe) ---
  const R2 = R;
  const passable = (x, y) => {
    if (x < 0 || y < 0) return false;
    const m = R.G && R.G.world;
    if (!m || !m[y]) return false;
    if (x >= m[0].length || y >= m.length) return false;
    return R2.isPassable(m[y][x]);
  };
  // BFS from the player across the whole map; path to the reachable tile nearest the goal.
  function pathTo(goal) {
    const st = pTile();
    const prev = new Map();
    const q = [st];
    const seen = new Set([st.x + "," + st.y]);
    let best = null, bestD = Infinity;
    while (q.length) {
      const c = q.shift();
      const d = Math.abs(c.x - goal.x) + Math.abs(c.y - goal.y);
      if (d < bestD) { bestD = d; best = c; }
      for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        const nx = c.x + dx, ny = c.y + dy;
        const k = nx + "," + ny;
        if (seen.has(k) || !passable(nx, ny)) continue;
        seen.add(k);
        prev.set(k, c);
        q.push({ x: nx, y: ny });
      }
    }
    if (!best || (best.x === st.x && best.y === st.y)) return null;
    const out = [];
    let cur = best;
    while (!(cur.x === st.x && cur.y === st.y)) {
      out.unshift(cur);
      const par = prev.get(cur.x + "," + cur.y);
      if (!par) break;
      cur = par;
    }
    return { path: out, tile: best, dist: bestD };
  }

  function walkTo(goal, budget = 4000) {
    let used = 0;
    while (used < budget) {
      const s = S().state;
      if (s === "combat") { fight(); continue; }
      if (s === "town") { shop(); continue; }
      if (s === "win" || s === "over") return s;
      const st = pTile();
      const found = pathTo(goal);
      if (!found) return st.x === goal.x && st.y === goal.y ? "arrived" : "unreachable";
      if (found.tile.x === goal.x && found.tile.y === goal.y && found.dist === 0 && !found.path.length) return "arrived";
      const next = found.path[0];
      const cx = (next.x + 0.5) * TS, cy = (next.y + 0.5) * TS;
      const dx = cx - P().x, dy = cy - P().y;
      const horiz = Math.abs(dx) > Math.abs(dy);
      let code = horiz ? (dx > 0 ? "ArrowRight" : "ArrowLeft") : (dy > 0 ? "ArrowDown" : "ArrowUp");
      key(code, true);
      for (let f = 0; f < 90; f++) {
        step(1);
        if (S().state !== "overworld") break;
        const t = pTile();
        if (t.x === next.x && t.y === next.y) break;
        if (tileOf(P().x) === next.x && tileOf(P().y) === next.y) break;
      }
      key(code, false);
      used++;
      if (tileOf(P().x) === next.x && tileOf(P().y) === next.y) { /* progress */ }
    }
    return "timeout";
  }

  // --- combat policy: attack; tonic when hurt; flee when out of tonics and nearly dead ---
  function fight() {
    let guard = 0;
    while (S().state === "combat" && guard++ < 400) {
      const c = S().combat, p = P();
      if (!c) break;
      if (c.turn !== "player") { step(40); continue; }
      if (p.hp < p.maxHp * 0.40) {
        if (p.items.tonic > 0) R.useTonic(true);
        else if (!c.boss) { R.tryFlee(); step(40); continue; }
      }
      R.playerAttack();
      step(60);
    }
  }

  // --- town policy: gear first, then tonics, rest if still low ---
  function shop() {
    const p = P();
    for (let i = 0; i < 3; i++) {
      const w = R.nextWeapon(), a = R.nextArmor();
      if (w && p.gold >= w.cost) getEl("town-weapon").click();
      if (a && p.gold >= a.cost) getEl("town-armor").click();
      if ((!w || p.gold < w.cost) && (!a || p.gold < a.cost)) break;
    }
    while (p.gold >= R.tonicCost() && p.items.tonic < 4) getEl("town-tonic").click();
    if (p.hp < p.maxHp * 0.75 && p.gold >= R.restCost()) getEl("town-rest").click();
    step(1);
    press("Escape");
    step(2);
  }

  return { R, S, P, step, walkTo, fight, shop, pTile, errors, store, getEl, press, tileOf, log: (...a) => verbose && console.log(...a) };
}

const RUNS = Number(process.argv[2] || 5);
const TARGET = Number(process.env.TARGET || 12);
const seeds = [42, 1, 7, 99, 1234, 20240117, 555, 55, 77, 31337];
const rows = [];
let wins = 0;

for (let i = 0; i < RUNS; i++) {
  const run = makeRun(seeds[i % seeds.length], false);
  run.getEl("start-btn").click();
  run.step(3);

  const milestone = [];
  let lv = 1, outcome = "unfinished", iter = 0;

  const towns = () => run.R.TOWNS;
  const nearestTown = () => {
    const t = run.pTile();
    let best = null, bd = Infinity;
    for (const town of towns()) {
      const d = Math.abs(town.x - t.x) + Math.abs(town.y - t.y);
      if (d < bd) { bd = d; best = town; }
    }
    return { x: best.x, y: best.y };
  };

  while (iter++ < 5000 && run.S().state !== "win" && run.S().state !== "over") {
    const p = run.P();
    if (p.level !== lv) { lv = p.level; milestone.push("L" + lv + "@" + run.S().steps + "s/" + run.S().kills + "k"); }

    if (p.hp < p.maxHp * 0.5) {
      run.walkTo(nearestTown(), 400);
      if (run.S().state === "town") run.shop();
      continue;
    }
    if (p.level >= TARGET) {
      const c = run.R.CASTLE;
      run.walkTo({ x: c.x, y: c.y - 1 }, 600);
      run.walkTo({ x: c.x, y: c.y }, 60);
      if (run.S().state === "combat") run.fight();
      continue;
    }
    // grind: wander to a random passable tile within a few steps
    const t = run.pTile();
    const spread = Number(process.env.SPREAD || 8);
    const goal = { x: t.x + ((iter * 5 + i * 3) % (spread * 2 + 1)) - spread, y: t.y + ((iter * 3 + i * 7) % (spread * 2 + 1)) - spread };
    const res = run.walkTo(goal, 150);
    if (res === "unreachable") { run.step(2); continue; }
  }

  const p = run.P();
  outcome = run.S().state === "win" ? "won" : run.S().state === "over" ? "died" : outcome;
  if (outcome === "won") wins++;
  rows.push({ seed: seeds[i % seeds.length], outcome, lv: p.level, steps: run.S().steps, kills: run.S().kills, gold: p.gold, w: p.equipment.weapon.name, a: p.equipment.armor.name, tonics: p.items.tonic, ms: milestone.filter((m, k) => k % 3 === 0 || k === milestone.length - 1).join(" ") });
}

console.table(rows);
console.log(wins + "/" + RUNS + " won (target level " + TARGET + ")");
