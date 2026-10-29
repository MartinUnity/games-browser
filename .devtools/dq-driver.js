// Browser driver for game23 (Dragon's Bane) — dev tooling, NOT part of the game.
//
//   node .devtools/dq-driver.js                 # file:// run
//   URL=http://localhost:8080/game23/index.html node .devtools/dq-driver.js
//
// Screenshots -> /tmp/dq-shots  (override with OUT=...)
// Chrome comes from the system install; playwright-core is vendored in .devtools/.
"use strict";

const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright-core");

const REPO = path.resolve(__dirname, "..");
const OUT = process.env.OUT || "/tmp/dq-shots";
const URL = process.env.URL || "file://" + path.join(REPO, "game23", "index.html");
const ONLY = (process.env.ONLY || "").split(",").filter(Boolean);
const CHROME = process.env.CHROME || "/usr/bin/google-chrome";

fs.mkdirSync(OUT, { recursive: true });

const errors = [];        // console errors / page errors / failed requests
const checks = [];        // { name, ok, detail }
let shotIdx = 0;

function check(name, ok, detail) {
  const det = detail === undefined || detail === null ? "" : String(detail);
  checks.push({ name, ok: !!ok, detail: det });
  const mark = ok ? " ok " : "FAIL";
  console.log(`[${mark}] ${name}${det ? "  —  " + det : ""}`);
}

async function main() {
  const browser = await chromium.launch({
    executablePath: CHROME,
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--mute-audio"],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });

  const warnings = [];
  // Chrome's readback hint is provoked by *this driver's* getImageData probes,
  // not by the game, so it is recorded separately instead of failing a check.
  const IGNORE = [/willReadFrequently/];
  const note = (s) => { if (IGNORE.some((re) => re.test(s))) warnings.push(s); else errors.push(s); };

  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") {
      const L = m.location() || {};
      note(`console.${m.type()}: ${m.text()} @ ${L.url || "?"}:${L.lineNumber ?? "?"}`);
    }
  });
  page.on("pageerror", (e) => errors.push("pageerror: " + (e.stack || e.message)));
  page.on("requestfailed", (r) => errors.push(`requestfailed: ${r.url()} (${r.failure() && r.failure().errorText})`));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(`http ${r.status()}: ${r.url()}`);
  });

  const want = (s) => !ONLY.length || ONLY.some((o) => s.startsWith(o));
  const shot = async (name) => {
    const file = path.join(OUT, `${String(++shotIdx).padStart(2, "0")}-${name}.png`);
    await page.locator("#stage").screenshot({ path: file });
    console.log(`  shot -> ${file}`);
    return file;
  };
  const full = async (name) => {
    const file = path.join(OUT, `${String(++shotIdx).padStart(2, "0")}-${name}-full.png`);
    await page.screenshot({ path: file });
    return file;
  };

  // ---------- in-page helpers ----------
  const pageHelpers = () => {
    // exposed on window.__dq
    window.__dq = {
      canvasStats(id) {
        const c = document.getElementById(id) || document.querySelector(id);
        if (!c) return { err: "no canvas " + id };
        const ctx = c.getContext("2d");
        const d = ctx.getImageData(0, 0, c.width, c.height).data;
        const set = new Set();
        let sum = 0, n = 0, maxA = 0;
        for (let i = 0; i < d.length; i += 4) {
          const a = d[i + 3];
          if (i % (4 * 13) === 0) set.add((d[i] >> 3) + "," + (d[i + 1] >> 3) + "," + (d[i + 2] >> 3));
          sum += d[i] + d[i + 1] + d[i + 2];
          maxA = Math.max(maxA, a);
          n++;
        }
        const r = c.getBoundingClientRect();
        return {
          w: c.width, h: c.height, cssW: +r.width.toFixed(2), cssH: +r.height.toFixed(2),
          ratio: +(r.width / r.height).toFixed(4),
          distinct: set.size, mean: +(sum / (n * 3)).toFixed(1), maxAlpha: maxA,
          blank: set.size < 3,
        };
      },
      minimapStats() {
        const c = document.querySelector("#minimap canvas");
        if (!c) return { err: "no minimap canvas" };
        const ctx = c.getContext("2d");
        const d = ctx.getImageData(0, 0, c.width, c.height).data;
        const set = new Set();
        for (let i = 0; i < d.length; i += 4) set.add((d[i] >> 2) + "," + (d[i + 1] >> 2) + "," + (d[i + 2] >> 2));
        return { w: c.width, h: c.height, distinct: set.size, blank: set.size < 3 };
      },
      minimapPixel(tx, ty) {
        const c = document.querySelector("#minimap canvas");
        if (!c) return null;
        const st = window.__dq.state();
        const worldH = st.worldH, worldW = st.worldW;
        const x = Math.round(((tx + 0.5) / worldW) * c.width);
        const y = Math.round(((ty + 0.5) / worldH) * c.height);
        const d = c.getContext("2d").getImageData(x, y, 1, 1).data;
        return [d[0], d[1], d[2]];
      },
      stage() {
        const s = document.getElementById("stage");
        const c = document.getElementById("game-canvas");
        const sr = s.getBoundingClientRect(), cr = c.getBoundingClientRect();
        const panel = document.querySelector(".combat-panel");
        const pr = panel ? panel.getBoundingClientRect() : null;
        const scale = cr.height / 600;
        return {
          stage: { w: +sr.width.toFixed(2), h: +sr.height.toFixed(2), ratio: +(sr.width / sr.height).toFixed(4) },
          canvas: { w: +cr.width.toFixed(2), h: +cr.height.toFixed(2), ratio: +(cr.width / cr.height).toFixed(4), scale: +scale.toFixed(4), top: cr.top, left: cr.left },
          panelTopCanvas: pr ? +(((pr.top - cr.top) / scale)).toFixed(1) : null,
          panelBox: pr ? { top: +pr.top.toFixed(1), bottom: +pr.bottom.toFixed(1), h: +pr.height.toFixed(1), left: +pr.left.toFixed(1), w: +pr.width.toFixed(1) } : null,
          scroll: { x: window.scrollX, y: window.scrollY },
        };
      },
      state() {
        const p = G.player;
        return {
          state: G.state, paused: G.paused, muted: G.muted,
          seed: G.seed, worldW: G.world[0].length, worldH: G.world.length,
          cam: [Math.round(G.cameraX), Math.round(G.cameraY)],
          tile: [Math.floor(p.x / CFG.TILE_SIZE), Math.floor(p.y / CFG.TILE_SIZE)],
          pos: [Math.round(p.x), Math.round(p.y)],
          hp: p.hp, maxHp: p.maxHp, gold: p.gold, level: p.level, exp: p.exp,
          tonics: p.items.tonic, weapon: p.equipment.weapon.name, armor: p.equipment.armor.name,
          tiers: p.tiers, kills: G.kills, steps: G.steps, grace: G.grace,
          castleWarned: G.castleWarned, castleCleared: G.castleCleared, keepChallenge: G.keepChallenge,
          combat: G.combat ? {
            name: G.combat.monster.name, hp: G.combat.monster.hp, maxHp: G.combat.monster.maxHp,
            atk: G.combat.monster.atk, turn: G.combat.turn, boss: G.combat.boss, result: G.combat.result,
            popups: G.combat.popups.map((p) => ({ who: p.who, text: p.text, color: p.color, life: +p.life.toFixed(2) })),
          } : null,
          popups: G.popups.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y), text: p.text })),
          town: G.currentTown,
          hud: {
            hp: document.getElementById("hud-hp").textContent,
            gold: document.getElementById("hud-gold").textContent,
            level: document.getElementById("hud-level").textContent,
            tonic: document.getElementById("hud-tonic").textContent,
            gear: document.getElementById("hud-gear").textContent,
          },
        };
      },
      visible(id) {
        const el = document.getElementById(id);
        if (!el) return { err: "missing #" + id };
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return { display: cs.display, visibility: cs.visibility, opacity: cs.opacity, w: +r.width.toFixed(1), h: +r.height.toFixed(1) };
      },
      btn(id) {
        const el = document.getElementById(id);
        if (!el) return { err: "missing #" + id };
        const r = el.getBoundingClientRect();
        return { text: el.textContent, disabled: el.disabled, w: +r.width.toFixed(1), h: +r.height.toFixed(1), visible: r.width > 0 };
      },
      // count non-background pixels of a given colour family inside a canvas region
      pixels(x, y, w, h, pred) {
        const c = document.getElementById("game-canvas");
        const d = c.getContext("2d").getImageData(x, y, w, h).data;
        let hits = 0;
        const f = new Function("r", "g", "b", "return " + pred);
        for (let i = 0; i < d.length; i += 4) if (f(d[i], d[i + 1], d[i + 2])) hits++;
        return hits;
      },
      regionHash(x, y, w, h) {
        const c = document.getElementById("game-canvas");
        const d = c.getContext("2d").getImageData(x, y, w, h).data;
        let h1 = 0;
        for (let i = 0; i < d.length; i += 4) h1 = (h1 * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) >>> 0;
        return h1;
      },
      diffRegion(x, y, w, h, before) {
        const c = document.getElementById("game-canvas");
        const d = c.getContext("2d").getImageData(x, y, w, h).data;
        let diff = 0;
        for (let i = 0; i < d.length; i += 4) {
          const j = i / 4;
          if (Math.abs(d[i] - before[j * 3]) > 12 || Math.abs(d[i + 1] - before[j * 3 + 1]) > 12 || Math.abs(d[i + 2] - before[j * 3 + 2]) > 12) diff++;
        }
        return diff;
      },
      grabRegion(x, y, w, h) {
        const c = document.getElementById("game-canvas");
        const d = c.getContext("2d").getImageData(x, y, w, h).data;
        const out = new Array(w * h * 3);
        for (let i = 0, j = 0; i < d.length; i += 4, j += 3) { out[j] = d[i]; out[j + 1] = d[i + 1]; out[j + 2] = d[i + 2]; }
        return out;
      },
    };
  };

  page.addInitScript(pageHelpers);   // survive reloads (save/continue test)

  const S = () => page.evaluate(() => window.__dq.state());
  const V = (id) => page.evaluate((i) => window.__dq.visible(i), id);
  const B = (id) => page.evaluate((i) => window.__dq.btn(i), id);
  const ST = () => page.evaluate(() => window.__dq.stage());
  const wait = (ms) => page.waitForTimeout(ms);
  const waitFor = (fn, arg, timeout = 8000) => page.waitForFunction(fn, arg, { timeout });

  // =====================================================================
  // 1. load + console hygiene
  // =====================================================================
  // every section may be run on its own (ONLY=...), so always navigate here
  await page.goto(URL, { waitUntil: "load" });
  await wait(400);
  await page.evaluate(pageHelpers);

  if (want("load")) {
    console.log("\n== load:", URL);
    const st = await S();
    check("loads with no console/page errors", errors.length === 0, errors.slice(0, 6).join(" | "));
    check("boot state is menu", st.state === "menu", st.state);
    check("menu screen visible", (await V("menu")).display === "flex");
    const c = await page.evaluate(() => window.__dq.canvasStats("game-canvas"));
    const mm = await page.evaluate(() => window.__dq.minimapStats());
    check("menu canvas not blank", !c.blank && c.distinct > 10, JSON.stringify(c));
    check("minimap painted at menu", !mm.blank && mm.distinct > 8, JSON.stringify(mm));
    await shot("menu");

    const loadBtn = await B("load-btn");
    check("CONTINUE disabled with no save", loadBtn.disabled === true, JSON.stringify(loadBtn));
    const list = await page.evaluate(() => document.getElementById("menu-list").textContent.trim());
    check("menu high-score list empty state", list === "no legends yet", JSON.stringify(list));
  }

  // =====================================================================
  // 2. stage geometry at several window sizes
  // =====================================================================
  if (want("geom")) {
    console.log("\n== stage geometry");
    for (const vp of [{ width: 1280, height: 800 }, { width: 1000, height: 640 }, { width: 820, height: 500 }, { width: 700, height: 450 }]) {
      await page.setViewportSize(vp);
      await wait(150);
      const st = await ST();
      const ok = Math.abs(st.stage.ratio - 1.6) < 0.01 && Math.abs(st.canvas.ratio - 1.6) < 0.01;
      check(`stage + canvas keep 1.6 aspect at ${vp.width}x${vp.height}`, ok,
        `stage ${st.stage.w}x${st.stage.h} (r=${st.stage.ratio}) canvas ${st.canvas.w}x${st.canvas.h} (r=${st.canvas.ratio})`);
      const fits = st.stage.h <= vp.height && st.stage.w <= vp.width;
      check(`stage fits inside ${vp.width}x${vp.height}`, fits, `${st.stage.w}x${st.stage.h}`);
      if (vp.width === 700) await shot("menu-small-window");
    }
    await page.setViewportSize({ width: 1280, height: 800 });
    await wait(150);
  }

  // =====================================================================
  // 3. new game -> overworld
  // =====================================================================
  if (want("over")) {
    console.log("\n== new game / overworld");
    await page.click("#start-btn");
    await wait(500);
    let st = await S();
    check("NEW GAME starts overworld", st.state === "overworld", st.state);
    check("music started (no rejected promise in console)", errors.filter((e) => /AudioContext|play\(\)/.test(e)).length === 0, errors.slice(0, 4).join(" | "));
    const c = await page.evaluate(() => window.__dq.canvasStats("game-canvas"));
    check("overworld frame has many colours", c.distinct > 25, JSON.stringify(c));
    const mm = await page.evaluate(() => window.__dq.minimapStats());
    check("minimap not empty", mm.distinct > 8, JSON.stringify(mm));
    const townPix = await page.evaluate(() => {
      const t = TOWNS[1];
      return window.__dq.minimapPixel(t.x, t.y);
    });
    check("minimap shows Start Town marker", townPix && townPix[0] > 200 && townPix[1] > 170, JSON.stringify(townPix));
    await shot("overworld-start");

    // HUD reflects a fresh hero
    check("HUD gear line at start", st.hud.gear === "CLOTH / STAFF", st.hud.gear);
    check("HUD tonic count at start", st.hud.tonic === "x1", st.hud.tonic);
    check("hero starts in Start Town", st.tile[0] === 20 && st.tile[1] === 15, JSON.stringify(st.tile));
  }

  // =====================================================================
  // 4. movement, terrain speed, blocking, camera clamp
  // =====================================================================
  if (want("move")) {
    console.log("\n== movement");
    // no random encounters while we measure walking; start on open grass well
    // away from town, the keep and the caves so no tile transition hijacks state
    const walkSpot = await page.evaluate(() => {
      CFG.ENCOUNTER_RATE = 0;
      if (G.state === "town") leaveTown();
      G.state = "overworld"; G.combat = null;
      showOverlay("combat-overlay", false); showOverlay("town-overlay", false);
      let best = null;
      for (let y = 4; y < G.world.length - 4; y++) {
        for (let x = 4; x < G.world[0].length - 10; x++) {
          if (G.world[y][x] !== TILE.GRASS) continue;
          let run = 0;
          while (x + run < G.world[0].length && G.world[y][x + run] === TILE.GRASS) run++;
          if (run < 9) continue;
          let near = false;
          for (let yy = y - 4; yy <= y + 4 && !near; yy++)
            for (let xx = x - 4; xx <= x + 9 && !near; xx++)
              if (G.world[yy][xx] === TILE.TOWN || G.world[yy][xx] === TILE.CASTLE) near = true;
          if (near) continue;
          best = { x, y }; break;
        }
        if (best) break;
      }
      if (!best) best = { x: 14, y: 17 };
      G.player.x = (best.x + 0.5) * 48; G.player.y = (best.y + 0.5) * 48;
      G.lastTileX = best.x; G.lastTileY = best.y; G.grace = 9999; G.currentTown = null;
      centerCamera();
      return best;
    });
    console.log(`  walking on grass at tile ${JSON.stringify(walkSpot)}`);
    // WASD
    await page.keyboard.down("KeyD");
    await wait(900);
    await page.keyboard.up("KeyD");
    let after = await S();
    check("KeyD walks right", after.pos[0] > (walkSpot.x + 0.5) * 48, JSON.stringify(after.pos));

    // arrows
    await page.keyboard.down("ArrowLeft");
    await wait(600);
    await page.keyboard.up("ArrowLeft");
    let a2 = await S();
    check("walking stays in the overworld", a2.state === "overworld", a2.state);
    check("ArrowLeft walks left", a2.pos[0] < after.pos[0], `${after.pos} -> ${a2.pos}`);

    // camera clamps at the world edges (the hero cannot reach them on foot, so
    // drive the camera directly and check the follow logic + draw source rect)
    const clamp = await page.evaluate(() => {
      G.player.x = 2 * 48; G.player.y = 2 * 48; centerCamera();
      const nw = [G.cameraX, G.cameraY];
      G.player.x = (G.world[0].length - 2) * 48; G.player.y = (G.world.length - 2) * 48; centerCamera();
      const se = [G.cameraX, G.cameraY];
      const worldPxW = G.world[0].length * CFG.TILE_SIZE, worldPxH = G.world.length * CFG.TILE_SIZE;
      G.player.x = 984; G.player.y = 744; centerCamera();
      return { nw, se, max: [worldPxW - CFG.W, worldPxH - CFG.H] };
    });
    check("camera clamps at the NW edge", clamp.nw[0] === 0 && clamp.nw[1] === 0, JSON.stringify(clamp.nw));
    check("camera clamps at the SE edge", clamp.se[0] === clamp.max[0] && clamp.se[1] === clamp.max[1],
      `${JSON.stringify(clamp.se)} expected ${JSON.stringify(clamp.max)}`);

    // and the hero himself cannot walk off the map: park him on the walkable
    // tile closest to the NW border and walk hard into it
    const edgeSpot = await page.evaluate(() => {
      let best = null;
      for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) {
        if (!isPassable(G.world[y][x])) continue;
        if (!best || x + y < best.x + best.y) best = { x, y };
      }
      if (!best) return null;
      G.state = "overworld";
      G.combat = null;
      G.grace = 9999;
      G.player.x = (best.x + 0.5) * 48; G.player.y = (best.y + 0.5) * 48;
      G.lastTileX = best.x; G.lastTileY = best.y;
      centerCamera();
      return best;
    });
    check("found a walkable tile near the NW border", !!edgeSpot, JSON.stringify(edgeSpot));
    await page.keyboard.down("ArrowLeft");
    await wait(1600);
    await page.keyboard.up("ArrowLeft");
    await page.keyboard.down("ArrowUp");
    await wait(1600);
    await page.keyboard.up("ArrowUp");
    let edge = await S();
    check("hero cannot leave the map", edge.tile[0] >= 1 && edge.tile[1] >= 1 && edge.tile[0] < edge.worldW - 1 && edge.tile[1] < edge.worldH - 1, JSON.stringify(edge.tile));
    check("camera never shows void past the world edge", edge.cam[0] >= 0 && edge.cam[1] >= 0,
      `cam ${JSON.stringify(edge.cam)} max ${JSON.stringify(clamp.max)}`);
    await shot("camera-nw-edge");

    // blocking: find a water and a mountain tile next to walkable ground, walk into it
    const blockers = await page.evaluate(() => {
      const out = [];
      const w = G.world;
      for (let y = 1; y < w.length - 1; y++) {
        for (let x = 1; x < w[0].length - 1; x++) {
          const t = w[y][x];
          if (t !== TILE.WATER && t !== TILE.MOUNTAIN) continue;
          if (isPassable(w[y][x - 1]) && x + 1 < w[0].length && isPassable(w[y][x + 1])) {
            out.push({ x, y, tile: t });
            if (out.length >= 6) return out;
          }
        }
      }
      return out;
    });
    for (const b of blockers.slice(0, 2)) {
      const res = await page.evaluate(({ x, y, tile }) => {
        G.player.x = (x + 1.5) * CFG.TILE_SIZE;   // stand to the right of the blocker
        G.player.y = (y + 0.5) * CFG.TILE_SIZE;
        centerCamera();
        G.lastTileX = x + 1; G.lastTileY = y;
        G.grace = 999;
        return { tile: tileDef(tile).name, pos: [G.player.x, G.player.y] };
      }, b);
      await page.keyboard.down("ArrowLeft");
      await wait(1200);
      await page.keyboard.up("ArrowLeft");
      const now = await S();
      const blocked = now.pos[0] > (b.x + 1) * 48;   // never crossed into the blocker tile
      check(`${res.tile} blocks walking`, blocked, `blocker (${b.x},${b.y}) hero x=${now.pos[0]} left edge=${(b.x + 1) * 48}`);
    }

    // terrain speed: measure px/s on a straight road run vs a forest interior
    const speed = await page.evaluate(async () => {
      const w = G.world;
      const runOf = (want) => {
        for (let y = 2; y < w.length - 2; y++) {
          for (let x = 2; x < w[0].length - 6; x++) {
            let ok = true;
            for (let k = 0; k < 5; k++) if (w[y][x + k] !== want) { ok = false; break; }
            if (ok) return { x, y };
          }
        }
        return null;
      };
      const measure = (tileType) => {
        const spot = runOf(tileType);
        if (!spot) return null;
        G.state = "overworld";
        G.combat = null;
        G.player.x = (spot.x + 0.5) * CFG.TILE_SIZE;
        G.player.y = (spot.y + 0.5) * CFG.TILE_SIZE;
        G.grace = 9999;
        const t0 = performance.now(), x0 = G.player.x;
        G.keys.KeyD = true;
        // run the game's own update for a fixed slice of time
        for (let i = 0; i < 60; i++) update(1 / 60);
        G.keys.KeyD = false;
        return { tile: tileDef(tileType).name, px: G.player.x - x0, spot };
      };
      const road = measure(TILE.ROAD), forest = measure(TILE.FOREST), grass = measure(TILE.GRASS);
      G.grace = 0;
      return { road, forest, grass };
    });
    const pxs = (o) => (o ? o.px.toFixed(0) : "n/a");
    check("roads are faster than grass", speed.road && speed.grass && speed.road.px > speed.grass.px * 1.15,
      `road ${pxs(speed.road)} px/s grass ${pxs(speed.grass)} px/s`);
    check("forests are slower than grass", speed.forest && speed.grass && speed.forest.px < speed.grass.px * 0.9,
      `forest ${pxs(speed.forest)} px/s grass ${pxs(speed.grass)} px/s`);
    await page.evaluate(() => { CFG.ENCOUNTER_RATE = 0.045; G.grace = 0; });
  }

  // =====================================================================
  // 5. encounter + combat
  // =====================================================================
  if (want("combat")) {
    console.log("\n== encounters and combat");
    // walk until a *random* encounter fires (real rolls, no forcing): pace a
    // grass strip near Start Town so the hero cannot wander into the keep
    const pace = await page.evaluate(() => {
      let best = null;
      for (let y = 13; y < 24 && !best; y++) {
        for (let x = 14; x < 28 && !best; x++) {
          if (G.world[y][x] !== TILE.GRASS) continue;
          let run = 0;
          while (x + run < G.world[0].length && G.world[y][x + run] === TILE.GRASS) run++;
          if (run >= 8) best = { x, y };
        }
      }
      return best || { x: 20, y: 16 };
    });
    let fired = false;
    for (let i = 0; i < 14 && !fired; i++) {
      await page.evaluate((p) => {
        if (G.state === "town") leaveTown();
        G.state = "overworld"; G.combat = null; showOverlay("combat-overlay", false);
        showOverlay("town-overlay", false);
        G.player.x = (p.x + 0.5) * 48; G.player.y = (p.y + 0.5) * 48;
        G.lastTileX = p.x; G.lastTileY = p.y; G.grace = 0; G.currentTown = null;
        centerCamera();
      }, pace);
      await page.keyboard.down("ArrowRight");
      await page.waitForFunction(() => G.state === "combat", null, { timeout: 6000 }).then(() => { fired = true; }).catch(() => {});
      await page.keyboard.up("ArrowRight");
    }
    check("random encounter fires on grass", fired, `paced a grass run at ${JSON.stringify(pace)}`);
    if (!fired) {
      await page.evaluate(() => startEncounter(TILE.GRASS));
      await wait(200);
    }
    // the rest of this section is about ordinary fights, not the boss
    const wasBoss = await page.evaluate(() => !!G.combat.boss);
    if (wasBoss) {
      console.log("  (the roll produced the Dragon Lord — starting an ordinary fight instead)");
      await page.evaluate(() => { G.combat = null; showOverlay("combat-overlay", false); G.state = "overworld"; startEncounter(TILE.FOREST); });
      await wait(250);
    }
    let st = await S();
    check("combat overlay visible", (await V("combat-overlay")).display === "flex");
    check("combat state", st.state === "combat", st.state);
    check("monster name in DOM panel", (await page.textContent("#monster-name")).length > 2);
    await shot("combat-player-turn");

    // panel must not cover the fighters
    const geo = await ST();
    check("combat panel sits below the fighters' ground line", geo.panelTopCanvas > 342,
      `panel top at canvas y=${geo.panelTopCanvas}, ground line y=330, panel ${JSON.stringify(geo.panelBox)}`);

    // attack -> white number over the monster, red number on the hero after its turn
    await page.evaluate(() => {
      // keep the foe alive so the number is still on screen when we scan it
      G.combat.monster.hp = 900; G.combat.monster.maxHp = 900; updateCombatUI();
    });
    await page.click("#combat-attack");
    await waitFor(() => G.combat && G.combat.popups.some((p) => p.who === "monster" && p.text[0] === "-"), null, 3000).catch(() => {});
    await wait(120);   // let a frame render the number before scanning pixels
    const afterAtk = await S();
    check("ATTACK damages the monster", afterAtk.combat && afterAtk.combat.hp < afterAtk.combat.maxHp, JSON.stringify(afterAtk.combat && { hp: afterAtk.combat.hp, maxHp: afterAtk.combat.maxHp }));
    const popInfo = await page.evaluate(() => {
      const c = document.getElementById("game-canvas");
      const pr = document.querySelector(".combat-panel").getBoundingClientRect();
      const cr = c.getBoundingClientRect();
      const scale = cr.height / 600;
      const H = 600, W = 960, groundY = H * 0.55, r = G.combat.boss ? 95 : 66;
      const pops = G.combat.popups.map((p) => {
        const bx = p.who === "hero" ? W * 0.18 : W * 0.82;
        const by = groundY - (p.who === "hero" ? 136 : r * 2 + 46) - (1 - p.life) * 28;
        return { who: p.who, text: p.text, color: p.color, cx: bx, cy: by, screenY: cr.top + by * scale, panelTop: pr.top };
      });
      return { pops, panelTop: pr.top, canvasTop: cr.top, scale, groundY };
    });
    const badPop = popInfo.pops.find((p) => p.cy > 330 - 40);
    check("floating numbers are above the panel", popInfo.pops.length > 0 && !badPop,
      JSON.stringify(popInfo.pops.map((p) => `${p.who}:${p.text}@y${p.cy.toFixed(0)} panelTop=${popInfo.panelTop}`)));
    // Scan the strip between the number's baseline and the top of the sprite.
    // The sprite body starts lower, so anything white up there is the number.
    const whiteScan = await page.evaluate(() => {
      const r = G.combat.boss ? 95 : 66;
      const top = 330 - (r * 2 + 46) - 40, bot = 330 - r * 2 - 20;
      const x = Math.round(960 * 0.82) - 70;
      const c = document.getElementById("game-canvas");
      const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      let n = 0, y0 = -1, y1 = -1, x0 = -1, x1 = -1;
      for (let y = 0; y < c.height; y++) for (let xx = 0; xx < c.width; xx++) {
        const i = (y * c.width + xx) * 4;
        if (d[i] > 225 && d[i + 1] > 225 && d[i + 2] > 225) { n++; if (y0 < 0) y0 = y; y1 = y; if (x0 < 0) x0 = xx; x1 = xx; }
      }
      return {
        band: [x, top, 140, bot - top],
        inBand: window.__dq.pixels(x, top, 140, bot - top, "(r>225&&g>225&&b>225)"),
        allWhite: n, whiteBox: n ? [x0, y0, x1, y1] : null,
        state: G.state, pops: G.combat ? G.combat.popups.map((p) => `${p.who}:${p.text}@${p.life.toFixed(2)}`) : null,
      };
    });
    const white = whiteScan.inBand;
    if (white === 0) console.log("  debug popup scan: " + JSON.stringify(whiteScan));
    check("white damage number is drawn over the monster", white > 8, `${white} white pixels in the monster popup band`);
    const whiteOnPlate = await page.evaluate(() => {
      const r = G.combat.boss ? 95 : 66, plate = 330 - r * 2 - 10;
      return window.__dq.pixels(Math.round(960 * 0.82) - 70, plate - 12, 140, 24, "(r>225&&g>225&&b>225)");
    });
    check("monster damage number does not sit on its name plate", whiteOnPlate === 0, `${whiteOnPlate} stray white pixels on the plate row`);
    await shot("combat-hero-attacks");

    // monster turn -> red number on the hero
    await waitFor(() => G.combat && G.combat.turn === "player" && G.combat.popups.some((p) => p.who === "hero" && p.text[0] === "-"), null, 9000).catch(() => {});
    const heroPop = await page.evaluate(() => (G.combat.popups || []).filter((p) => p.who === "hero"));
    const red = await page.evaluate((x) => window.__dq.pixels(x - 60, 330 - 136 - 40, 120, 54, "(r>235&&g<150&&b<150)"), Math.round(960 * 0.18));
    const redOnPlate = await page.evaluate((x) => window.__dq.pixels(x - 60, 330 - 96 - 12, 120, 24, "(r>235&&g<150&&b<150)"), Math.round(960 * 0.18));
    check("monster turn damages hero with a red number", heroPop.length > 0 && red > 8, `popups=${JSON.stringify(heroPop)} redpx=${red}`);
    check("hero damage number does not sit on his name plate", redOnPlate === 0, `${redOnPlate} stray red pixels on the plate row`);
    await shot("combat-monster-turn");
    check("battle music plays", !errors.some((e) => /boss\.mp3/.test(e)), errors.filter((e) => /mp3/.test(e)).join(" | "));

    // tonic heals and costs the turn
    await page.evaluate(() => { G.player.hp = Math.max(1, G.player.maxHp - 8); G.player.items.tonic = 2; updateHUD(); });
    const beforeTonic = await S();
    await page.keyboard.press("KeyT");
    await wait(150);
    const afterTonic = await S();
    check("TONIC (T) heals", afterTonic.hp > beforeTonic.hp, `${beforeTonic.hp} -> ${afterTonic.hp}`);
    check("TONIC consumes one tonic", afterTonic.tonics === beforeTonic.tonics - 1, `${beforeTonic.tonics} -> ${afterTonic.tonics}`);
    check("TONIC costs the turn (monster moves next)", afterTonic.combat && afterTonic.combat.turn === "monster", afterTonic.combat && afterTonic.combat.turn);
    const logTxt = await page.textContent("#combat-log");
    check("combat log mentions the tonic", /tonic/i.test(logTxt), logTxt.slice(0, 120));

    // flee — 70% chance, so retry; each failure must hand the turn to the monster
    let fled = null, fleeTries = 0, failedTurns = 0, escaped = 0, stuckPlayer = 0;
    for (let i = 0; i < 5; i++) {
      await waitFor(() => G.combat && G.combat.turn === "player", null, 9000).catch(() => {});
      await page.evaluate(() => { G.player.hp = G.player.maxHp; updateHUD(); });   // don't die mid-test
      await page.keyboard.press("KeyF");
      fleeTries++;
      await wait(80);   // the roll is instant - sample before the monster acts
      const mid = await page.evaluate(() => (G.combat ? G.combat.turn : "gone"));
      if (mid === "monster") failedTurns++;
      else if (mid === "over" || mid === "gone") escaped++;
      else stuckPlayer++;
      await wait(900);
      const s2 = await S();
      if (s2.state !== "combat") { fled = s2; break; }
    }
    check("FLEE leaves combat", !!fled, `tries=${fleeTries} state=${(await S()).state} log=${(await page.textContent("#combat-log")).slice(0, 80)}`);
    check("a failed flee hands the turn to the monster, a good one ends the fight",
      stuckPlayer === 0 && failedTurns + escaped === fleeTries,
      `${fleeTries} attempts: ${failedTurns} failed (monster's turn), ${escaped} escaped, ${stuckPlayer} unexplained`);
    if (!fled) {
      await page.evaluate(() => { G.combat = null; showOverlay("combat-overlay", false); G.state = "overworld"; G.grace = 0; });
    }
    const graceAfter = fled ? fled.grace : (await S()).grace;
    check("grace steps after a fight", graceAfter > 0, "grace=" + graceAfter);

    // buttons grey out between turns (spot check while monster acts)
    await page.evaluate(() => startEncounter(TILE.FOREST));
    await wait(200);
    await page.evaluate(() => { G.combat.turn = "monster"; G.combat.wait = 5; updateCombatUI(); });
    const dis = await B("combat-attack");
    check("ATTACK disabled while the monster acts", dis.disabled === true, JSON.stringify(dis));
    await page.evaluate(() => { G.combat.turn = "player"; G.combat.wait = 0; updateCombatUI(); });

    // no tonics -> TONIC button disabled
    await page.evaluate(() => { G.player.items.tonic = 0; updateCombatUI(); });
    const tb = await B("combat-item");
    check("TONIC button disabled with none left", tb.disabled === true, JSON.stringify(tb));
    await shot("combat-buttons-state");

    // finish the fight to clear state
    await page.evaluate(() => { G.player.items.tonic = 1; G.combat.monster.hp = 1; });
    await page.click("#combat-attack");
    await wait(2200);
    st = await S();
    check("winning a fight returns to the overworld", st.state === "overworld", st.state);
    check("victory grants EXP and gold", st.exp > 0 && st.gold > 0, JSON.stringify({ exp: st.exp, gold: st.gold }));
  }

  // =====================================================================
  // 6. gear changes HUD + hero sprite
  // =====================================================================
  if (want("gear")) {
    console.log("\n== gear changes the hero");
    const heroBox = await page.evaluate(() => {
      G.player.x = 20.5 * 48; G.player.y = 17 * 48;
      G.t = 0; centerCamera(); G.popups = [];
      const x = Math.round(G.player.x - G.cameraX), y = Math.round(G.player.y - G.cameraY + CFG.TILE_SIZE * 0.36);
      return { x: x - 20, y: y - 42, w: 40, h: 44 };
    });
    await page.evaluate(() => Render.draw());
    const snap0 = await page.evaluate(([x, y, w, h]) => window.__dq.grabRegion(x, y, w, h), [heroBox.x, heroBox.y, heroBox.w, heroBox.h]);
    const hud0 = (await S()).hud.gear;
    await shot("hero-tier0");

    await page.evaluate(() => {
      G.player.gold = 10000;
      buyGear("weapon"); buyGear("weapon"); buyGear("weapon");
      buyGear("armor"); buyGear("armor"); buyGear("armor");
      updateHUD(); G.t = 0; Render.draw();
    });
    const st = await S();
    const diff = await page.evaluate(([x, y, w, h, snap]) => window.__dq.diffRegion(x, y, w, h, snap), [heroBox.x, heroBox.y, heroBox.w, heroBox.h, snap0]);
    check("buying gear changes the hero sprite", diff > 60, `${diff} pixels differ in the hero box`);
    check("HUD GEAR line updates after shopping", hud0 === "CLOTH / STAFF" && st.hud.gear === "MIRROR / FLAME", `${hud0} -> ${st.hud.gear}`);
    check("hero now carries top tier gear", st.weapon === "Flame Blade" && st.armor === "Mirror Mail", `${st.weapon} / ${st.armor}`);
    const glow = await page.evaluate(([x, y]) => window.__dq.pixels(x, y, 40, 44, "(r>200&&g>90&&g<170&&b<90)"), [heroBox.x, heroBox.y]);
    check("flame blade is drawn with its orange glow", glow > 10, `${glow} flame pixels`);
    await shot("hero-tier3");
  }

  // =====================================================================
  // 7. town
  // =====================================================================
  if (want("town")) {
    console.log("\n== town");
    // walk into Start Town from the south
    await page.evaluate(() => {
      if (G.combat) { G.combat = null; showOverlay("combat-overlay", false); }
      G.state = "overworld"; G.paused = false; showOverlay("pause-overlay", false);
      // the shop section expects a fresh, unequipped hero
      G.player.tiers = { weapon: 0, armor: 0 };
      G.player.equipment = { weapon: GEAR.weapons[0], armor: GEAR.armors[0], helmet: null, shield: null };
      G.player.x = 20.5 * 48; G.player.y = 18 * 48; centerCamera();
      G.lastTileX = 20; G.lastTileY = 18; G.currentTown = null; G.grace = 999;
      CFG.ENCOUNTER_RATE = 0;                 // walk in without an ambush
      G.player.hp = 10; G.player.gold = 0; updateHUD(); updateTownUI();
    });
    await page.keyboard.down("ArrowUp");
    await page.waitForFunction(() => G.state === "town", null, { timeout: 10000 }).catch(() => {});
    await page.keyboard.up("ArrowUp");
    let st = await S();
    check("walking into a town opens the town panel", st.state === "town", st.state);
    check("town overlay visible", (await V("town-overlay")).display === "flex");
    st = await S();
    check("entering town does not heal for free", st.hp === 10, "hp=" + st.hp);
    await shot("town-broke");

    const broke = {};
    for (const id of ["town-rest", "town-tonic", "town-weapon", "town-armor"]) broke[id] = (await B(id)).disabled;
    check("all town buttons disabled when broke", Object.values(broke).every((v) => v === true), JSON.stringify(broke));

    // only the next tier is offered
    await page.evaluate(() => { G.player.gold = 500; updateTownUI(); });
    const w1 = (await B("town-weapon")).text, a1 = (await B("town-armor")).text;
    check("shop offers only the next weapon tier", /SHORT SWORD/.test(w1), w1);
    check("shop offers only the next armor tier", /LEATHER COAT/.test(a1), a1);
    await page.click("#town-weapon");
    await wait(60);
    const w2 = (await B("town-weapon")).text;
    check("after buying, the next tier up is offered", /LONG SWORD/.test(w2), w2);
    const stB = await S();
    check("buying a weapon deducts gold and equips it", stB.weapon === "Short Sword" && stB.gold === 410, `${stB.weapon} gold=${stB.gold}`);

    // inn heals full for a price
    await page.evaluate(() => { updateTownUI(); });
    const rest = await B("town-rest");
    const goldBefore = (await S()).gold;
    await page.click("#town-rest");
    await wait(100);
    const stR = await S();
    check("INN heals to full", stR.hp === stR.maxHp, `${stR.hp}/${stR.maxHp}`);
    check("INN charges gold (8 + 6*level)", goldBefore - stR.gold === 8 + 6 * stR.level, `${goldBefore} -> ${stR.gold} (L${stR.level})`);
    const restAfter = await B("town-rest");
    check("INN disables at full HP", restAfter.disabled === true, JSON.stringify(restAfter));

    // tonic purchase
    const tCost = await page.evaluate(() => tonicCost());
    const tBefore = (await S()).tonics;
    await page.click("#town-tonic");
    await wait(60);
    const stT = await S();
    check("TONIC purchase adds one tonic", stT.tonics === tBefore + 1, `${tBefore} -> ${stT.tonics} (${tCost}g)`);
    const brokeNow = await page.evaluate(() => { G.player.gold = 0; updateTownUI(); return null; });
    const broke2 = {};
    for (const id of ["town-rest", "town-tonic", "town-weapon", "town-armor"]) broke2[id] = (await B(id)).disabled;
    check("buttons grey out again when broke", Object.values(broke2).every((v) => v === true), JSON.stringify(broke2));
    await shot("town-panel");

    // Escape leaves town and must NOT open the pause menu
    await page.keyboard.press("Escape");
    await wait(200);
    st = await S();
    check("Escape leaves town", st.state === "overworld", st.state);
    check("Escape in town does not pause", st.paused === false, "paused=" + st.paused);
    check("pause overlay hidden after leaving town", (await V("pause-overlay")).display === "none");
    await page.evaluate(() => { CFG.ENCOUNTER_RATE = 0.045; });
  }

  // =====================================================================
  // 8. pause rules + focus/space safety
  // =====================================================================
  if (want("pause")) {
    console.log("\n== pause + input safety");
    await page.evaluate(() => { G.player.x = 20.5 * 48; G.player.y = 17 * 48; centerCamera(); });
    await page.keyboard.press("KeyP");
    await wait(150);
    let st = await S();
    check("P pauses from the overworld", st.paused === true, "paused=" + st.paused);
    check("pause overlay visible", (await V("pause-overlay")).display === "flex");
    await shot("pause");
    // movement is frozen while paused
    const p0 = (await S()).pos;
    await page.keyboard.down("KeyD");
    await wait(600);
    await page.keyboard.up("KeyD");
    const p1 = (await S()).pos;
    check("no movement while paused", p1[0] === p0[0], `${p0} -> ${p1}`);

    await page.keyboard.press("Escape");
    await wait(150);
    st = await S();
    check("Escape resumes", st.paused === false && st.state === "overworld", JSON.stringify({ p: st.paused, s: st.state }));

    // P must not pause from town or combat
    await page.evaluate(() => { G.state = "town"; showOverlay("town-overlay", true); });
    await page.keyboard.press("KeyP");
    await wait(120);
    st = await S();
    check("P is ignored inside a town", st.paused === false, "paused=" + st.paused);
    await page.evaluate(() => { G.state = "overworld"; showOverlay("town-overlay", false); startEncounter(TILE.GRASS); });
    await wait(200);
    await page.keyboard.press("KeyP");
    await page.keyboard.press("Escape");
    await wait(150);
    st = await S();
    check("P/Esc are ignored in combat", st.paused === false && st.state === "combat", JSON.stringify({ p: st.paused, s: st.state }));
    await page.evaluate(() => { finishCombat(); });
    await wait(200);

    // Space/Enter on a focused button must not double-fire or scroll the page
    await page.evaluate(() => { G.state = "overworld"; });
    await page.click("#mute-btn");
    await wait(80);
    const focusAfterClick = await page.evaluate(() => document.activeElement && document.activeElement.id);
    check("buttons blur themselves on click (no stuck focus)", !focusAfterClick || focusAfterClick === "body", "activeElement=" + focusAfterClick);
    const scrollBefore = (await ST()).scroll;
    await page.focus("#save-hud-btn");
    const scrollY = await page.evaluate(() => window.scrollY);
    check("page does not scroll when a button is focused", scrollY === 0, "scrollY=" + scrollY + " before=" + JSON.stringify(scrollBefore));
    await page.keyboard.press("Enter");
    await wait(200);
    let st2 = await S();
    check("Enter on a focused button opens the save menu once", st2.state === "save", st2.state);
    const mutedAfter = await page.evaluate(() => G.muted);
    await page.keyboard.press("Space");
    await wait(200);
    st2 = await S();
    const mutedNow = await page.evaluate(() => G.muted);
    check("Space inside the save menu does nothing silly",
      st2.state === "save" && mutedNow === mutedAfter, `${st2.state} muted=${mutedAfter}->${mutedNow}`);
    await page.evaluate(() => hideSaveMenu());
    await wait(100);
  }

  // =====================================================================
  // 9. save / reload / continue
  // =====================================================================
  if (want("save")) {
    console.log("\n== save / reload / continue");
    await page.evaluate(() => {
      G.state = "overworld";
      G.player.level = 6; G.player.maxHp = 62; G.player.hp = 40; G.player.atk = 19; G.player.def = 8;
      G.player.gold = 777; G.player.exp = 21; G.player.items.tonic = 3;
      G.player.tiers = { weapon: 2, armor: 1 };
      G.player.equipment.weapon = GEAR.weapons[2]; G.player.equipment.armor = GEAR.armors[1];
      G.player.x = 9.5 * 48; G.player.y = 9.5 * 48; G.kills = 19; G.steps = 333;
      updateHUD();
    });
    await page.keyboard.press("KeyQ");
    await wait(200);
    let st = await S();
    check("Q opens the save menu", st.state === "save", st.state);
    check("save overlay visible", (await V("save-overlay")).display === "flex");
    await shot("save-menu");
    await page.click("#save-btn");
    await wait(200);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("dragons-bane-save-v2") || "null"));
    check("save written to localStorage", saved && saved.version === 3, JSON.stringify(saved && { v: saved.version, seed: saved.seed, gold: saved.player.gold }));
    await page.click("#save-close-btn");
    await wait(150);
    st = await S();
    check("CLOSE returns to the overworld", st.state === "overworld", st.state);
    await page.keyboard.press("KeyQ");
    await wait(150);
    await page.keyboard.press("Escape");
    await wait(150);
    st = await S();
    check("Escape closes the save menu (does not pause)", st.state === "overworld" && st.paused === false, JSON.stringify({ s: st.state, p: st.paused }));

    const before = await S();
    await page.reload({ waitUntil: "load" });
    await wait(300);
    await page.evaluate(pageHelpers);
    const loadBtn = await B("load-btn");
    check("CONTINUE enabled when a save exists", loadBtn.disabled === false, JSON.stringify(loadBtn));
    const menuLine = await page.evaluate(() => document.getElementById("menu-list").textContent);
    await page.click("#load-btn");
    await wait(400);
    st = await S();
    const same = st.pos[0] === before.pos[0] && st.pos[1] === before.pos[1];
    check("CONTINUE restores position", same, `${before.pos} -> ${st.pos}`);
    check("CONTINUE restores gold/gear/tonics",
      st.gold === 777 && st.weapon === "Long Sword" && st.armor === "Leather Coat" && st.tonics === 3,
      JSON.stringify({ gold: st.gold, w: st.weapon, a: st.armor, t: st.tonics }));
    check("CONTINUE restores level and HP", st.level === 6 && st.hp === 40 && st.maxHp === 62, JSON.stringify({ l: st.level, hp: st.hp + "/" + st.maxHp }));
    check("CONTINUE rebuilds the same world", st.seed === before.seed, `${before.seed} -> ${st.seed}`);
    check("HUD gear line restored", st.hud.gear === "LEATHER / L.SWORD", st.hud.gear);
    check("no console errors after reload", errors.length === 0, errors.slice(0, 5).join(" | "));

    await page.evaluate(() => SaveSystem.clearSave());
    await page.reload({ waitUntil: "load" });
    await wait(300);
    const lb = await B("load-btn");
    check("CONTINUE disabled after clearing the save", lb.disabled === true, JSON.stringify(lb));
  }

  // =====================================================================
  // 10. cave mouths — each one introduces itself, once
  // =====================================================================
  if (want("caves")) {
    console.log("\n== cave mouths");
    if ((await S()).state !== "overworld") {   // earlier sections may leave us elsewhere
      await page.click("#start-btn");
      await wait(400);
    }
    const mouths = await page.evaluate(() => {
      G.cavesSeen = {};
      G.grace = 9999;                          // no encounter while we read messages
      return { a: { x: CAVE.x, y: CAVE.y }, b: { x: CAVE2.x, y: CAVE2.y },
               caveA: G.world[CAVE.y][CAVE.x] === TILE.CAVE, caveB: G.world[CAVE2.y][CAVE2.x] === TILE.CAVE };
    });
    check("both cave mouths are on the map", mouths.caveA && mouths.caveB,
      `A=${mouths.caveA} B=${mouths.caveB}`);

    const stepOn = (t) => page.evaluate(({ x, y }) => {
      const sm = document.getElementById("status-message");
      sm.textContent = ""; sm.classList.remove("visible");   // so "quiet" is measurable
      G.state = "overworld"; G.combat = null; G.grace = 9999;
      showOverlay("combat-overlay", false);
      G.player.x = (x + 0.5) * CFG.TILE_SIZE; G.player.y = (y + 0.5) * CFG.TILE_SIZE;
      G.lastTileX = x; G.lastTileY = y;
      onEnterTile(x, y);
      centerCamera();
      return { msg: sm.textContent, seen: Object.keys(G.cavesSeen).length };
    }, t);

    const r1 = await stepOn(mouths.a);
    check("the first cave announces itself", /cave/i.test(r1.msg), r1.msg);
    const r2 = await stepOn(mouths.b);
    check("the far cave announces itself too", /cave/i.test(r2.msg) && r2.seen === 2, r2.msg + " seen=" + r2.seen);
    // another tile of the first cave's mouth: same cave, so it stays quiet
    const r3 = await stepOn({ x: mouths.a.x + 1, y: mouths.a.y });
    check("a cave you have already met stays quiet", r3.msg === "" && r3.seen === 2,
      JSON.stringify(r3));
    await page.evaluate(() => { G.cavesSeen = {}; });
    const r4 = await stepOn(mouths.a);
    check("a new hero hears the warning again", /cave/i.test(r4.msg) && r4.seen === 1, r4.msg + " seen=" + r4.seen);
  }

  // =====================================================================
  // 11. the Dragon Keep
  // =====================================================================
  if (want("keep")) {
    console.log("\n== the Dragon Keep");
    if ((await S()).state !== "overworld") {   // the save test leaves us at the menu
      await page.click("#start-btn");
      await wait(400);
    }
    // first: what the gate says to a hero who is not ready for it
    await page.evaluate(() => {
      G.player.level = 3; G.player.maxHp = 44; G.player.hp = 44;
      G.player.tiers = { weapon: 0, armor: 0 };
      G.player.equipment.weapon = GEAR.weapons[0]; G.player.equipment.armor = GEAR.armors[0];
      G.player.items.tonic = 0;
      G.castleWarned = false; G.castleCleared = false; G.keepChallenge = false;
      G.player.x = (CASTLE.x + 0.5) * 48; G.player.y = (CASTLE.y + 0.5) * 48;
      G.lastTileX = CASTLE.x; G.lastTileY = CASTLE.y; G.grace = 999;
      onEnterTile(CASTLE.x, CASTLE.y);
      centerCamera(); updateHUD();
    });
    await wait(200);
    const weakBlurb = await page.textContent("#keep-blurb");
    check("the gate reads an unready hero his kit", /^Level 3, Wooden Staff and Cloth Garb, 0 tonics\./.test(weakBlurb), weakBlurb);
    check("the gate says what he still lacks", /level 9/.test(weakBlurb) && /better steel/.test(weakBlurb) && /tonics/.test(weakBlurb), weakBlurb.slice(0, 160));
    check("the unready gate is open but warns", (await V("keep-overlay")).display === "flex" && (await S()).state === "overworld");
    await shot("keep-gate-unready");
    await page.click("#keep-back");
    await wait(200);
    let weak = await S();
    check("WALK AWAY closes the gate without a fight", weak.keepChallenge === false && (await V("keep-overlay")).display === "none" && weak.state === "overworld" && !weak.combat,
      JSON.stringify({ k: weak.keepChallenge, overlay: (await V("keep-overlay")).display, state: weak.state }));
    await page.evaluate(() => {
      localStorage.clear();
      G.player.level = 11; G.player.maxHp = 92; G.player.hp = 92; G.player.atk = 29; G.player.def = 13;
      G.player.tiers = { weapon: 3, armor: 3 };
      G.player.equipment.weapon = GEAR.weapons[3]; G.player.equipment.armor = GEAR.armors[3];
      G.player.items.tonic = 3; G.player.gold = 500; G.castleWarned = false; G.castleCleared = false;
      G.player.x = (CASTLE.x + 0.5) * 48; G.player.y = (CASTLE.y - 3.5) * 48;
      G.lastTileX = CASTLE.x; G.lastTileY = CASTLE.y - 4; G.grace = 999;
      centerCamera(); updateHUD();
    });
    await page.keyboard.down("ArrowDown");
    await page.waitForFunction(() => G.keepChallenge || G.state === "combat", null, { timeout: 8000 }).catch(() => {});
    await wait(150);
    const msg = await page.evaluate(() => ({ warned: G.castleWarned, msg: document.getElementById("status-message").textContent }));
    check("approaching the keep warns once", msg.warned === true && /Dragon Keep/i.test(msg.msg), JSON.stringify(msg));
    await page.keyboard.up("ArrowDown");
    let st = await S();
    check("stepping onto the keep does not start a fight", st.state === "overworld" && !st.combat, `${st.state} combat=${!!st.combat}`);
    check("the gate offers a challenge instead", st.keepChallenge === true && (await V("keep-overlay")).display === "flex", JSON.stringify({ k: st.keepChallenge, overlay: (await V("keep-overlay")).display }));
    const blurb = await page.textContent("#keep-blurb");
    check("the gate reads back the hero's kit", /Level 11/.test(blurb) && /tonic/.test(blurb), blurb.slice(0, 120));
    check("a well-armed hero is told he looks ready", /ready as you will ever be/.test(blurb), blurb.slice(0, 140));
    await shot("keep-warning");

    await page.keyboard.press("ArrowLeft");
    await wait(250);
    st = await S();
    check("a movement key backs off from the gate", st.keepChallenge === false && (await V("keep-overlay")).display === "none", JSON.stringify({ k: st.keepChallenge, overlay: (await V("keep-overlay")).display, msg: await page.textContent("#status-message") }));

    // ...and walking in the keep's sight radius again does not re-warn him
    const rewarm = await page.evaluate(() => {
      const sm = document.getElementById("status-message");
      sm.textContent = ""; sm.classList.remove("visible");
      G.grace = 999;
      onEnterTile(CASTLE.x - 2, CASTLE.y - 2);   // in the radius, off the keep tiles
      return { msg: sm.textContent, warned: G.castleWarned, state: G.state };
    });
    check("the keep warning is not repeated", rewarm.msg === "" && rewarm.warned === true && rewarm.state === "overworld", JSON.stringify(rewarm));

    // step back onto the gate and choose to fight with the button
    await page.evaluate(() => {
      G.player.x = (CASTLE.x + 0.5) * 48; G.player.y = (CASTLE.y + 0.5) * 48;
      G.lastTileX = CASTLE.x; G.lastTileY = CASTLE.y; G.grace = 999;
      onEnterTile(CASTLE.x, CASTLE.y);
    });
    await wait(200);
    await page.click("#keep-enter");
    await wait(400);
    st = await S();
    check("facing the Dragon Lord starts the boss fight", st.state === "combat" && st.combat && st.combat.boss && st.combat.name === "Dragon Lord", JSON.stringify(st.combat));
    // flee is refused by the boss
    await page.keyboard.press("KeyF");
    await wait(200);
    check("boss refuses FLEE", /no escape/i.test(await page.textContent("#combat-log")), (await page.textContent("#combat-log")).slice(0, 100));
    st = await S();
    check("boss flee attempt still costs the turn", st.combat && st.combat.turn === "monster", st.combat && st.combat.turn);
    await shot("combat-boss");

    // fight it for real with the game's own buttons
    const t0 = Date.now();
    for (let i = 0; i < 120; i++) {
      const s = await page.evaluate(() => (G.combat ? { turn: G.combat.turn, hp: G.player.hp, t: G.player.items.tonic, mhp: G.combat.monster.hp } : null));
      if (!s || (await S()).state !== "combat") break;
      if (s.turn === "player") {
        if (s.hp < (await S()).maxHp * 0.45 && s.t > 0) await page.click("#combat-item");
        else await page.click("#combat-attack");
      }
      await wait(220);
    }
    st = await S();
    check("a prepared hero beats the Dragon Lord", st.state === "win", `state=${st.state} hp=${st.hp} tonics=${st.tonics} (took ${((Date.now() - t0) / 1000).toFixed(1)}s of clicking)`);
    check("win screen visible", (await V("win")).display === "flex");
    await shot("win-screen");
    const clearedPix = await page.evaluate(([x, y]) => window.__dq.minimapPixel(x, y), [36, 28]);
    check("keep shows as cleared on the minimap", clearedPix && clearedPix[1] > 180 && clearedPix[0] < 120, JSON.stringify(clearedPix));
    const scoreShown = await page.textContent("#win-final");
    check("win score includes the +1000 bonus", Number(scoreShown) > 1000, "score=" + scoreShown);

    await page.fill("#win-name", "XYZ");
    await page.click("#win-entry button[type=submit]");
    await wait(200);
    const hs = await page.evaluate(() => JSON.parse(localStorage.getItem("dragons-bane-highscores-v2") || "[]"));
    check("high score entry persists", hs.length > 0 && hs[0].name === "XYZ", JSON.stringify(hs));
    await shot("win-highscore");

    await page.click("#menu-btn-win");
    await wait(300);
    st = await S();
    check("MENU from the win screen works", st.state === "menu", st.state);
    const menuHS = await page.evaluate(() => document.getElementById("menu-list").textContent);
    check("menu shows the recorded score", /XYZ/.test(menuHS), menuHS.slice(0, 60));
  }

  // =====================================================================
  // 12. death -> game over -> high score
  // =====================================================================
  if (want("death")) {
    console.log("\n== death");
    await page.evaluate(() => {
      startGame();
      startEncounter(TILE.GRASS);
      G.combat.monster.hp = 99999; G.combat.monster.atk = 999;
      G.player.hp = 1;
    });
    await wait(200);
    for (let i = 0; i < 12; i++) {
      const s = await S();
      if (s.state !== "combat") break;
      if (s.combat && s.combat.turn === "player") await page.click("#combat-attack");
      await wait(300);
    }
    let st = await S();
    check("dying ends the run", st.state === "over", st.state);
    check("game over screen visible", (await V("over")).display === "flex");
    await shot("game-over");
    const entryShown = await page.evaluate(() => getComputedStyle(document.getElementById("score-entry")).display);
    check("score entry offered on game over", entryShown === "flex", "display=" + entryShown);
    await page.fill("#score-name", "rip");
    await page.click("#score-entry button[type=submit]");
    await wait(200);
    const hs = await page.evaluate(() => JSON.parse(localStorage.getItem("dragons-bane-highscores-v2") || "[]"));
    check("initials sanitised to 3 uppercase letters", hs.some((h) => h.name === "RIP"), JSON.stringify(hs));
    await page.click("#retry-btn");
    await wait(300);
    st = await S();
    check("NEW HERO starts a fresh run", st.state === "overworld" && st.level === 1 && st.hp === 32, JSON.stringify({ s: st.state, l: st.level, hp: st.hp }));
  }

  // =====================================================================
  // 13. 60 second soak: caches, frame times, error growth
  // =====================================================================
  if (want("soak")) {
    console.log("\n== 60s soak");
    await page.evaluate(() => {
      startGame();
      window.__soak = { draws: [], blits: [], frames: [], t: performance.now(), last: performance.now() };
      const proto = CanvasRenderingContext2D.prototype;
      if (!proto.__patched) {
        const origDraw = proto.drawImage, origFill = proto.fillRect, origStroke = proto.stroke, origFillText = proto.fillText;
        proto.drawImage = function (...a) { window.__soak.blits.push([this.canvas.width, a.length]); window.__draws++; return origDraw.apply(this, a); };
        proto.fillRect = function (...a) { window.__draws++; return origFill.apply(this, a); };
        proto.stroke = function (...a) { window.__draws++; return origStroke.apply(this, a); };
        proto.fillText = function (...a) { window.__draws++; return origFillText.apply(this, a); };
        const origArc = proto.arc;
        proto.arc = function (...a) { window.__draws++; return origArc.apply(this, a); };
        proto.__patched = true;
      }
      window.__draws = 0;
      (function tick() {
        const now = performance.now();
        window.__soak.frames.push(now - window.__soak.last);
        window.__soak.last = now;
        window.__soak.draws.push(window.__draws);
        window.__draws = 0;
        requestAnimationFrame(tick);
      })();
    });
    const errsBefore = errors.length;
    // wander around, occasionally entering combat
    const keys = ["KeyD", "KeyS", "KeyA", "KeyW"];
    const end = Date.now() + 60000;
    let i = 0;
    while (Date.now() < end) {
      const k = keys[i++ % 4];
      await page.keyboard.down(k);
      await wait(1200);
      await page.keyboard.up(k);
      const s = await S();
      if (s.state === "combat") {
        await page.evaluate(() => { G.combat.monster.hp = 1; });
        await page.click("#combat-attack");
        await wait(2000);
      }
      if (s.state === "over") { await page.evaluate(() => startGame()); }
    }
    const soak = await page.evaluate(() => {
      const s = window.__soak;
      const sorted = [...s.frames].sort((a, b) => a - b);
      const dsorted = [...s.draws].sort((a, b) => a - b);
      const q = (arr, p) => arr[Math.min(arr.length - 1, Math.floor(arr.length * p))];
      const first = s.draws.slice(0, 30), last = s.draws.slice(-30);
      const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
      return {
        frames: s.frames.length,
        fps: +(1000 / (s.frames.reduce((a, b) => a + b, 0) / s.frames.length)).toFixed(1),
        frameMedian: +q(sorted, 0.5).toFixed(2), frameP95: +q(sorted, 0.95).toFixed(2), frameMax: +sorted[sorted.length - 1].toFixed(2),
        drawsMedian: q(dsorted, 0.5), drawsMax: sorted.length ? dsorted[dsorted.length - 1] : 0,
        drawsFirstAvg: +avg(first).toFixed(1), drawsLastAvg: +avg(last).toFixed(1),
        blitsPerFrame: +(s.blits.length / s.frames.length).toFixed(2),
      };
    });
    console.log("  soak:", JSON.stringify(soak));
    check("soak keeps ~60fps", soak.fps > 45, JSON.stringify(soak));
    check("no frame-time creep", soak.frameP95 < 40 && soak.drawsLastAvg <= soak.drawsFirstAvg * 1.35 + 2,
      `median ${soak.frameMedian}ms p95 ${soak.frameP95}ms; draws/frame first ${soak.drawsFirstAvg} last ${soak.drawsLastAvg}`);
    check("world + minimap stay cached (<= 4 drawImage per frame)", soak.blitsPerFrame <= 4, `blits/frame=${soak.blitsPerFrame}`);
    check("no console errors during the soak", errors.length === errsBefore, errors.slice(errsBefore, errsBefore + 5).join(" | "));
    const mem = await page.evaluate(() => performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null);
    console.log("  js heap MB:", mem);
    await shot("soak-end");
  }

  // =====================================================================
  // 14. small-window combat layout (must be re-checked after any layout fix)
  // =====================================================================
  if (want("small")) {
    console.log("\n== combat layout at small window sizes");
    for (const vp of [{ width: 1280, height: 800 }, { width: 980, height: 650 }, { width: 800, height: 500 }, { width: 640, height: 420 }]) {
      await page.setViewportSize(vp);
      await wait(200);
      await page.evaluate(() => {
        if (G.state !== "overworld") { G.combat = null; showOverlay("combat-overlay", false); G.state = "overworld"; }
        startGame();
        startEncounter(TILE.CAVE);
        G.combat.popups = [];
        combatPopup("monster", "-17", "#ffffff");
        combatPopup("hero", "-9", "#ff6b6b");
      });
      await wait(300);
      const geo = await ST();
      const fightersOk = geo.panelTopCanvas >= 342;   // ground line 330 + hero shadow reach
      const heroTopCanvas = 330 - 84, monTopCanvas = 330 - 2 * 66;
      check(`fighters clear the panel at ${vp.width}x${vp.height}`, fightersOk,
        `stage ${geo.stage.w}x${geo.stage.h} scale ${geo.canvas.scale} panel top y=${geo.panelTopCanvas} (hero occupies ${heroTopCanvas}..330, monster ${monTopCanvas}..330, feet shadow to 341)`);
      await shot(`combat-${vp.width}x${vp.height}`);
      await page.evaluate(() => { G.combat = null; showOverlay("combat-overlay", false); G.state = "overworld"; });
    }
  }

  // =====================================================================
  console.log("\n================ SUMMARY ================");
  const failed = checks.filter((c) => !c.ok);
  console.log(`${checks.length - failed.length}/${checks.length} checks passed`);
  if (warnings.length) console.log(`(${warnings.length} ignored browser hints, e.g. ${warnings[0].slice(0, 70)})`);
  if (failed.length) {
    console.log("\nFAILED CHECKS:");
    for (const f of failed) console.log("  - " + f.name + (f.detail ? "  —  " + f.detail : ""));
  }
  console.log("\nCONSOLE / PAGE / NETWORK ERRORS: " + errors.length);
  for (const e of errors.slice(0, 25)) console.log("  ! " + e);
  fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify({ url: URL, checks, errors }, null, 2));
  console.log("report -> " + path.join(OUT, "report.json"));

  await browser.close();
  process.exit(failed.length || errors.length ? 1 : 0);
}

main().catch((e) => { console.error("DRIVER CRASH", e); process.exit(2); });
