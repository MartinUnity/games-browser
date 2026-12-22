// Headless harness for the game25 dev tools — forked from
// game23/tools/harness.js (same DOM/canvas/localStorage/rAF stubs, same
// script-loading order), extended for a rhythm game:
//   - mutable Web Audio clock:  h.setAudioTime(t) / h.R("Audio.ctx.currentTime = t")
//   - fuller Web Audio stubs (analyser, delay, filters, detune, suspend/resume)
//   - setInterval stub:         h.runIntervals()
//   - document.querySelector(All), classList.toggle(name, force), typed arrays
//
//   const h = require("./harness")();       // or require("./harness")(dir)
//   h.frame(10);                            // pump rAF frames
//   h.key("KeyD");                          // synthetic keydown+keyup
//   h.R("({G, CFG})")                       // reach into the game's globals
//
// `h.errors` collects load errors, frame exceptions and non-finite canvas args.
// Used by tools/chart-check.js and tools/smoke.js — not loaded by the game.

const fs = require("fs");
const vm = require("vm");
const path = require("path");

module.exports = function createHarness(dir, opts = {}) {
  const DIR = dir || path.resolve(__dirname, "..");
  const errors = [];
  const origError = console.error;
  const quiet = !!opts.quiet;
  const log = (...a) => { if (!quiet) console.log(...a); };

  // ---------- canvas 2D stub (records ops, flags non-finite arguments) ----------
  const CTX = { on: false, ops: {}, bad: [] };

  function makeCtx2D(name) {
    const noop = () => {};
    const store = {};
    const target = {
      canvas: null,
      createPattern: () => ({ __pattern: true }),
      createLinearGradient: () => ({ addColorStop: noop }),
      createRadialGradient: () => ({ addColorStop: noop }),
      measureText: () => ({ width: 10 }),
      getImageData: () => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 }),
    };
    return new Proxy(target, {
      get(t, prop) {
        if (prop in t) return t[prop];
        if (typeof prop === "symbol") return undefined;
        if (prop in store) return store[prop];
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

  // ---------- DOM stub ----------
  let elementSeq = 0;
  function makeElement(tag, id) {
    const el = {
      tagName: String(tag).toUpperCase(),
      id: id || "",
      _seq: elementSeq++,
      children: [],
      style: { setProperty(k, v) { this[k] = v; } },
      value: "",
      textContent: "",
      width: 0,
      height: 0,
      clientWidth: 960,
      clientHeight: 600,
      scrollTop: 0,
      scrollHeight: 0,
      _classes: new Set(),
      _listeners: {},
      classList: {
        add: (...c) => c.forEach((x) => el._classes.add(x)),
        remove: (...c) => c.forEach((x) => el._classes.delete(x)),
        toggle: (c, force) => {
          const want = force === undefined ? !el._classes.has(c) : !!force;
          if (want) el._classes.add(c); else el._classes.delete(c);
          return want;
        },
        contains: (c) => el._classes.has(c),
      },
      addEventListener(type, fn) { (el._listeners[type] ||= []).push(fn); },
      removeEventListener() {},
      appendChild(c) { el.children.push(c); return c; },
      removeChild(c) { el.children = el.children.filter((x) => x !== c); },
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 960, height: 600, right: 960, bottom: 600 }),
      querySelector: () => makeElement("div"),
      querySelectorAll: () => [makeElement("div")],
      focus() {},
      blur() {},
      click() { (el._listeners.click || []).forEach((fn) => fn({ clientX: 0, clientY: 0, preventDefault() {} })); },
      submit() { (el._listeners.submit || []).forEach((fn) => fn({ preventDefault() {} })); },
      getContext: () => makeCtx2D(el.id),
      toDataURL: () => "data:,",
      setAttribute() {},
      getAttribute: () => null,
    };
    // innerHTML="" clears children like a real browser — buildSongList()
    // relies on this when the select screen is rebuilt.
    Object.defineProperty(el, "innerHTML", {
      get() { return el._innerHTML || ""; },
      set(v) { el._innerHTML = v; if (v === "") el.children.length = 0; },
    });
    return el;
  }

  const elements = new Map();
  function getEl(id) {
    if (!elements.has(id)) elements.set(id, makeElement("div", id));
    return elements.get(id);
  }

  const docListeners = {};
  const documentStub = {
    getElementById: getEl,
    createElement: (tag) => makeElement(tag),
    addEventListener(type, fn) { (docListeners[type] ||= []).push(fn); },
    removeEventListener() {},
    activeElement: null,
    body: makeElement("body"),
    documentElement: makeElement("html"),
    querySelector: () => null,
    querySelectorAll: (sel) => {
      // ".screen" resolves to the real screen sections declared in index.html
      if (sel === ".screen") return screenIds.map((id) => getEl(id));
      return [];
    },
  };

  // Only ids that really exist in index.html resolve, so missing-element bugs
  // surface the way they would in a browser.
  const html = fs.readFileSync(path.join(DIR, "index.html"), "utf8");
  const realIds = new Set();
  let m;
  const idRe = /\bid="([^"]+)"/g;
  while ((m = idRe.exec(html))) realIds.add(m[1]);
  const screenIds = [...html.matchAll(/id="(screen-[^"]+)"/g)].map((x) => x[1]);
  documentStub.getElementById = (id) => (realIds.has(id) ? getEl(id) : null);

  // ---------- storage, timers, audio ----------
  const store = new Map();
  const localStorageStub = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };

  const intervals = [];
  let rafQueue = [];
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
    Uint8Array,
    Float32Array,
    Uint8ClampedArray,
    setTimeout: (fn, ms) => setTimeout(fn, Math.min(ms || 0, 1)),
    clearTimeout,
    setInterval: (fn) => { intervals.push(fn); return intervals.length; },
    clearInterval: () => {},
    document: documentStub,
    localStorage: localStorageStub,
    performance: { now: () => Date.now() },
    requestAnimationFrame: (fn) => { rafQueue.push(fn); return rafQueue.length; },
    cancelAnimationFrame: () => {},
    Audio: function AudioStub(src) {
      return { src, play: () => Promise.resolve(), pause: () => {}, loop: false, volume: 1, currentTime: 0, paused: false };
    },
    AudioContext: function AudioContextStub() {
      const param = (v) => ({
        value: v || 0,
        setValueAtTime() {},
        exponentialRampToValueAtTime() {},
        linearRampToValueAtTime() {},
        setTargetAtTime() {},
      });
      const node = () => ({
        connect(d) { return d || node(); },
        disconnect() {},
      });
      const ac = {
        state: "running",
        currentTime: 0,               // writable: tests drive the audio clock
        sampleRate: 44100,
        destination: { __dest: true },
        resume() { ac.state = "running"; return Promise.resolve(); },
        suspend() { ac.state = "suspended"; return Promise.resolve(); },
        createGain: () => ({ ...node(), gain: param(1) }),
        createOscillator: () => ({
          ...node(),
          type: "square",
          frequency: param(440),
          detune: param(0),
          start() {}, stop() {},
        }),
        createBufferSource: () => ({
          ...node(),
          buffer: null,
          playbackRate: param(1),
          start() {}, stop() {},
        }),
        createBiquadFilter: () => ({
          ...node(),
          type: "lowpass",
          frequency: param(350),
          Q: param(1),
          gain: param(0),
        }),
        createDelay: () => ({ ...node(), delayTime: param(0) }),
        createAnalyser: () => ({
          ...node(),
          fftSize: 128,
          frequencyBinCount: 64,
          getByteFrequencyData(arr) { for (let i = 0; i < arr.length; i++) arr[i] = (i * 37) % 256; },
        }),
        createBuffer: (ch, len, rate) => ({
          getChannelData: () => new Float32Array(len),
          length: len,
          sampleRate: rate || 44100,
        }),
      };
      return ac;
    },
  };
  const winListeners = {};
  sandbox.addEventListener = (type, fn) => { (winListeners[type] ||= []).push(fn); };
  sandbox.removeEventListener = () => {};
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;
  vm.createContext(sandbox);

  // ---------- load the game in index.html order ----------
  const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map((x) => x[1]);
  log("script order:", scripts.join(", "));
  for (const src of scripts) {
    const code = fs.readFileSync(path.join(DIR, src), "utf8");
    try {
      vm.runInContext(code, sandbox, { filename: src });
      log("loaded", src);
    } catch (e) {
      errors.push(`LOAD ERROR in ${src}: ${e.stack || e}`);
      origError("LOAD ERROR", src, e.stack || e);
    }
  }

  // ---------- drivers ----------
  let vclock = 0;
  function frame(n = 1) {
    for (let i = 0; i < n; i++) {
      const q = rafQueue;
      rafQueue = [];
      vclock += 16.667;
      for (const fn of q) {
        try { fn(vclock); }
        catch (e) { errors.push(`FRAME ERROR: ${e.stack || e}`); return false; }
      }
    }
    return true;
  }
  function call(label, fn) {
    try { return fn(); }
    catch (e) { errors.push(`${label}: ${e.stack || e}`); origError(label, e.stack || e); }
  }
  function key(code, down = true) {
    const type = down ? "keydown" : "keyup";
    const all = [...(docListeners[type] || []), ...(winListeners[type] || [])];
    all.forEach((fn) => {
      try { fn({ code, key: code, preventDefault() {}, repeat: false }); }
      catch (e) { errors.push(`KEY ${type} ${code}: ${e.stack || e}`); }
    });
  }
  function keyTap(code) { key(code, true); key(code, false); }
  function click(id) {
    const el = documentStub.getElementById(id);
    if (!el) { errors.push(`click: #${id} is not in index.html`); return false; }
    el.click();
    return true;
  }
  function setAudioTime(t) {
    const ac = vm.runInContext("Audio.ctx", sandbox);
    if (!ac) { errors.push("setAudioTime: Audio.ctx is null (Audio.init never ran)"); return; }
    ac.currentTime = t;
  }
  function runIntervals() {
    intervals.forEach((fn) => {
      try { fn(); } catch (e) { errors.push(`INTERVAL: ${e.stack || e}`); }
    });
  }

  // Count canvas ops for one frame and flag a blank / broken frame.
  function frameOps(label, opts2 = {}) {
    CTX.on = true; CTX.ops = {}; CTX.bad = [];
    frame(1);
    CTX.on = false;
    const ops = CTX.ops;
    const total = Object.values(ops).reduce((a, b) => a + b, 0);
    if (CTX.bad.length) errors.push(`ops[${label}] non-finite ctx args: ${CTX.bad.slice(0, 4).join(" | ")}`);
    if (total < (opts2.min || 15)) errors.push(`ops[${label}] only ${total} draw calls — frame is probably blank`);
    if (!quiet) {
      const top = Object.entries(ops).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => k + ":" + v).join(" ");
      console.log(`ops[${label}]: ${total} calls (${top})`);
    }
    return ops;
  }

  const R = (expr) => vm.runInContext(expr, sandbox);

  return {
    DIR, sandbox, errors, origError, log, getEl, click, elements, realIds, screenIds,
    docListeners, winListeners, localStorageStub, store,
    frame, call, key, keyTap, frameOps, R, CTX, scripts,
    setAudioTime, runIntervals,
  };
};
