// Headless playthrough bot for game23 — no canvas, no key events.
//
// It boots the real scripts through tools/harness.js, then plays complete runs
// with the game's own functions: BFS pathfinding over the generated world,
// real random encounters, real turn-based combat (playerAttack / useTonic /
// tryFlee driven through the frame loop), real inn + shop prices, and the real
// Dragon Lord. Every run uses a seeded PRNG, so a reported outcome reproduces.
//
//   node tools/play.js                 # reachability sweep + 25 playthroughs
//   SEEDS=60 PUSH_LEVEL=10 node tools/play.js
//   node tools/play.js --reach         # connectivity only (fast, many seeds)
//   node tools/play.js --seed 7 -v     # one run, narrated
//
// Phase 1 checks the world-generation invariant the README promises: every town,
// both caves and Dragon Keep are walkable from Start Town, for every seed.
// Phase 2 plays. Exits non-zero if any phase fails or the harness caught an
// exception / non-finite canvas argument.

const path = require("path");
const createHarness = require("./harness");

const DIR = process.argv.includes("--dir") ? process.argv[process.argv.indexOf("--dir") + 1] : path.resolve(__dirname, "..");
const h = createHarness(DIR, { quiet: !process.argv.includes("-v") });
const { frame, errors, R, click, log } = h;

const G = () => R("G");
const CFG = R("CFG");
const TILE = R("TILE");
const TILE_DEFS = R("TILE_DEFS");
const TOWNS = R("TOWNS");
const CASTLE = R("CASTLE");
const TS = CFG.TILE_SIZE;
const CAVE_TILES = R("[CAVE, CAVE2]");

const SEEDS = Number(process.env.SEEDS || 25);
const REACH_SEEDS = Number(process.env.REACH_SEEDS || 200);
const REACH_ONLY = process.argv.includes("--reach");
const VERBOSE = process.argv.includes("-v");
const ONE_SEED = process.argv.includes("--seed") ? Number(process.argv[process.argv.indexOf("--seed") + 1]) : null;

// ---------------------------------------------------------------- PRNG
const realRandom = Math.random;
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function useSeededRandom(seed) { Math.random = mulberry32(seed); }
function restoreRandom() { Math.random = realRandom; }

// ---------------------------------------------------------------- helpers
const W = () => G().world[0].length;
const H = () => G().world.length;
const tileAt = (x, y) => G().world[y][x];
// The bot only steps up to Dragon Keep when it means to fight: until then the
// keep tile is off the pathfinding graph (a level-2 hero poking the gate dies).
let avoidKeep = true;
const passable = (x, y) => x >= 0 && y >= 0 && x < W() && y < H() && R(`isPassable(${tileAt(x, y)})`) &&
  !(avoidKeep && tileAt(x, y) === TILE.CASTLE);
const moveCost = (x, y) => R(`tileDef(${tileAt(x, y)})`).moveCost || 1;

// Dijkstra over tiles, cost = moveCost of the tile entered. Returns the path
// (excluding the start) or null when the target cannot be reached.
function pathTo(sx, sy, tx, ty, goal) {
  const key = (x, y) => y * W() + x;
  const dist = new Map([[key(sx, sy), 0]]);
  const prev = new Map();
  const q = [{ x: sx, y: sy, d: 0 }];
  let found = null;
  while (q.length) {
    let bi = 0;
    for (let i = 1; i < q.length; i++) if (q[i].d < q[bi].d) bi = i;
    const cur = q.splice(bi, 1)[0];
    if (cur.d > (dist.get(key(cur.x, cur.y)) ?? Infinity)) continue;
    if (goal ? goal(cur.x, cur.y) : (cur.x === tx && cur.y === ty)) { found = cur; break; }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!passable(nx, ny)) continue;
      const nd = cur.d + moveCost(nx, ny);
      if (nd < (dist.get(key(nx, ny)) ?? Infinity)) {
        dist.set(key(nx, ny), nd);
        prev.set(key(nx, ny), key(cur.x, cur.y));
        q.push({ x: nx, y: ny, d: nd });
      }
    }
  }
  if (!found) return null;
  const out = [];
  let k = key(found.x, found.y);
  while (k !== key(sx, sy)) {
    out.push({ x: k % W(), y: Math.floor(k / W()) });
    k = prev.get(k);
    if (k === undefined) break;
  }
  return out.reverse();
}

// Mirror updateOverworld's tile-crossing bookkeeping for one logical step.
function stepTo(nx, ny) {
  const G_ = G();
  const dirs = { 1: "right", "-1": "left" };
  if (nx !== G_.lastTileX) G_.player.dir = dirs[nx - G_.lastTileX] || G_.player.dir;
  if (ny !== G_.lastTileY && nx === G_.lastTileX) G_.player.dir = ny > G_.lastTileY ? "down" : "up";
  G_.player.x = (nx + 0.5) * TS;
  G_.player.y = (ny + 0.5) * TS;
  R("centerCamera()");
  if (nx !== G_.lastTileX || ny !== G_.lastTileY) {
    G_.lastTileX = nx;
    G_.lastTileY = ny;
    G_.steps++;
    R(`onEnterTile(${nx}, ${ny})`);
  }
}

function followPath(path) {
  for (const node of path) {
    stepTo(node.x, node.y);
    const s = G().state;
    if (s !== "overworld") return false;      // combat/town/boss interrupted the walk
    if (G().player.hp <= 0) return false;
  }
  return true;
}

const playerTile = () => ({ x: G().lastTileX, y: G().lastTileY });

// ---------------------------------------------------------------- combat bot
function fight(stats) {
  const MAX_TURNS = 120;
  let turns = 0;
  const gold0 = G().player.gold;
  stats.lastFoe = G().combat ? G().combat.monster.name : stats.lastFoe;
  while (G().state === "combat" && turns++ < MAX_TURNS) {
    const c = G().combat;
    if (!c) break;
    const p = G().player;
    if (c.turn === "player") {
      const lowHp = p.hp < Math.max(c.monster.atk * 2, p.maxHp * 0.34);
      if (p.items.tonic > 0 && lowHp) {
        if (VERBOSE) log(`    tonic at ${p.hp}/${p.maxHp} vs ${c.monster.name}`);
        click("combat-item");
        stats.tonicsUsed++;
      } else if (!c.boss && p.hp < p.maxHp * 0.25 && p.items.tonic === 0 && stats.turns > 6) {
        if (VERBOSE) log(`    fleeing ${c.monster.name} at ${p.hp}hp`);
        click("combat-flee");
        stats.fled++;
      } else {
        click("combat-attack");
      }
      stats.fights++;
      stats.turns++;
    }
    // let the real loop run the monster's turn and the round timings
    for (let f = 0; f < 200; f++) {
      frame(1);
      if (!G().combat || G().state !== "combat") break;
      if (G().combat.turn === "player") break;
    }
  }
  const c = G().combat;
  if (c && G().state === "combat") stats.stalled = true;
  if (c) stats.lastFoe = c.monster.name;
  stats.goldEarned += G().player.gold - gold0;   // gold only changes on kills here
}

// Field healing: a tonic on the road beats trudging back to the inn
function healUp(stats) {
  const p = G().player;
  if (p.items.tonic > 0 && p.hp < p.maxHp * 0.75) {
    if (R("useTonic(false)")) stats.tonicsUsed++;
    frame(1);
    return true;
  }
  return false;
}

// ---------------------------------------------------------------- town
function shop(stats) {
  const p = G().player;
  let guard = 0, buys = 0;
  const buy = (id, bucket, name) => {
    const g0 = G().player.gold;
    click(id);
    stats.spent[bucket] += g0 - G().player.gold;
    if (name) stats.bought.push(name);
  };
  while (G().state === "town" && guard++ < 24) {
    const w = R("nextWeapon()"), a = R("nextArmor()");
    const rest = R("restCost()"), tonic = R("tonicCost()");
    let acted = false;
    // gear first - it decides the boss fight; tonics keep the hero alive on the
    // way there; the inn only when actually hurt
    if (w && p.gold >= w.cost) { buy("town-weapon", "gear", w.name); buys++; acted = true; }
    else if (a && p.gold >= a.cost) { buy("town-armor", "gear", a.name); buys++; acted = true; }
    else if (p.items.tonic < 3 && p.gold >= tonic * 1.5) { buy("town-tonic", "tonics"); stats.tonicsBought++; buys++; acted = true; }
    else if (p.hp < p.maxHp && p.gold >= rest) { buy("town-rest", "inn"); buys++; acted = true; }
    if (!acted) break;
  }
  if (G().state === "town") { click("town-leave"); frame(2); }
  return buys;
}

// ---------------------------------------------------------------- one run
function playRun(seed) {
  useSeededRandom(seed);
  const stats = { seed, fights: 0, turns: 0, fled: 0, died: null, outcome: "timeout", bought: [], tonicsBought: 0, tonicsUsed: 0, stalled: false, lastFoe: null, goldEarned: 0, spent: { gear: 0, tonics: 0, inn: 0 } };
  avoidKeep = true;
  R("startGame()");
  frame(2);

  const pushLevel = Number(process.env.PUSH_LEVEL || 9);
  const pushGear = Number(process.env.PUSH_GEAR || 2);      // tiers bought, per slot
  const pushTonics = Number(process.env.PUSH_TONICS || 2);
  const caveGrindAt = Number(process.env.CAVE_GRIND || 6);
  const maxSteps = Number(process.env.MAX_STEPS || 9000);

  let guard = 0;
  while (guard++ < 4000) {
    const G_ = G();
    const p = G_.player;

    if (G_.state === "combat") { fight(stats); continue; }
    if (G_.state === "town") { shop(stats); continue; }
    if (G_.state === "over") { stats.died = stats.lastFoe || "unknown"; stats.outcome = "death"; break; }
    if (G_.state === "win") { stats.outcome = "win"; break; }
    if (G_.state === "save" || G_.state === "pause") { R("hideSaveMenu(); G.paused = false;"); frame(2); continue; }
    if (G_.state !== "overworld") break;

    if (G_.steps > maxSteps) { stats.outcome = "step-cap"; break; }

    const tiers = p.tiers;
    const kitted = p.level >= pushLevel && tiers.weapon >= pushGear && tiers.armor >= pushGear && p.items.tonic >= pushTonics;
    const fit = p.hp >= p.maxHp * 0.9;                 // a player walks into the inn before a boss
    const ready = kitted && fit;
    const t = playerTile();
    avoidKeep = !ready;

    // The gate asks before it fights: answer it, or back off and keep grinding.
    if (G_.keepChallenge) {
      if (ready) {
        if (VERBOSE) log(`  at the gate: lv${p.level} ${p.equipment.weapon.name}, ${p.items.tonic} tonics - face him`);
        click("keep-enter"); frame(3); continue;
      }
      R("backAwayFromKeep()"); frame(1); continue;
    }

    if (ready) {
      const path = pathTo(t.x, t.y, CASTLE.x, CASTLE.y, (x, y) => tileAt(x, y) === TILE.CASTLE);
      if (path && followPath(path)) continue;
    }

    // patch up on the road before thinking about town
    if (healUp(stats)) continue;

    const w = R("nextWeapon()"), a = R("nextArmor()");
    const tonic = R("tonicCost()");
    const wantsGear = (w && p.gold >= w.cost) || (a && p.gold >= a.cost);
    const wantsTonics = p.items.tonic < 2 && p.gold >= tonic * 1.5;
    const desperate = p.hp < p.maxHp * 0.4;          // badly hurt and nothing left to drink
    if (wantsGear || wantsTonics || desperate) {
      let best = null;
      for (const town of TOWNS) {
        const path = pathTo(t.x, t.y, town.x, town.y, (x, y) => tileAt(x, y) === TILE.TOWN);
        if (path && (!best || path.length < best.len)) best = { len: path.length, path };
      }
      if (best && followPath(best.path)) continue;
    }

    // grind: caves pay far better once we can take them, otherwise cheap tiles
    const pool = [];
    const radius = p.level >= caveGrindAt ? 3 : 6;
    const want = p.level >= caveGrindAt ? [TILE.CAVE] : [TILE.GRASS, TILE.ROAD, TILE.BRIDGE, TILE.FOREST];
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const x = t.x + dx, y = t.y + dy;
        if (!passable(x, y)) continue;
        if (want.includes(tileAt(x, y))) pool.push({ x, y });
      }
    }
    if (!pool.length) {
      for (let dy = -8; dy <= 8; dy++) {
        for (let dx = -8; dx <= 8; dx++) {
          const x = t.x + dx, y = t.y + dy;
          if (passable(x, y) && (x !== t.x || y !== t.y)) pool.push({ x, y });
        }
      }
    }
    if (!pool.length) { stats.outcome = "stuck"; break; }
    const target = pool[Math.floor(Math.random() * pool.length)];
    const path = pathTo(t.x, t.y, target.x, target.y);
    if (!path) { stats.outcome = "stuck"; break; }
    followPath(path);
  }

  const p = G().player;
  Object.assign(stats, {
    level: p.level, hp: Math.round(p.hp), maxHp: p.maxHp, gold: p.gold, kills: G().kills,
    steps: G().steps, weapon: p.equipment.weapon.name, armor: p.equipment.armor.name,
    tonics: p.items.tonic, score: R("score()"),
  });
  restoreRandom();
  return stats;
}

// ---------------------------------------------------------------- phase 1
function reachability(seed) {
  useSeededRandom(seed);
  const world = R(`generateWorld(${seed})`);
  restoreRandom();
  const w = world[0].length, hh = world.length;
  const passableAt = (x, y) => x >= 0 && y >= 0 && x < w && y < hh && world[y][x] !== TILE.WATER && world[y][x] !== TILE.MOUNTAIN;
  const start = TOWNS[0];
  if (!passableAt(start.x, start.y)) return { seed, fail: "start town tile impassable" };
  const seen = new Set([start.y * w + start.x]);
  const q = [[start.x, start.y]];
  while (q.length) {
    const [x, y] = q.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!passableAt(nx, ny) || seen.has(ny * w + nx)) continue;
      seen.add(ny * w + nx);
      q.push([nx, ny]);
    }
  }
  const missing = [];
  for (const town of TOWNS) if (!seen.has(town.y * w + town.x)) missing.push(town.name);
  for (const c of CAVE_TILES) if (!seen.has(c.y * w + c.x)) missing.push(`cave@${c.x},${c.y}`);
  if (!seen.has(CASTLE.y * w + CASTLE.x)) missing.push("Dragon Keep");
  const counts = {};
  world.flat().forEach((tile) => { counts[tile] = (counts[tile] || 0) + 1; });
  return { seed, reach: seen.size, missing, counts };
}

// ---------------------------------------------------------------- main
(async () => {
  frame(4);   // boot frames (menu)

  console.log(`\n== connectivity over ${REACH_SEEDS} seeds`);
  let bad = 0;
  for (let s = 1; s <= REACH_SEEDS; s++) {
    const r = reachability(s);
    if (r.missing && r.missing.length) { bad++; console.log(`  seed ${s}: UNREACHABLE ${r.missing.join(", ")}`); }
  }
  console.log(bad ? `  ${bad}/${REACH_SEEDS} seeds are not fully walkable` : `  all ${REACH_SEEDS} seeds: towns, caves and the keep reachable from Start Town`);

  if (REACH_ONLY) { report(bad ? 1 : 0); return; }

  const seeds = ONE_SEED ? [ONE_SEED] : Array.from({ length: SEEDS }, (_, i) => 1000 + i);
  console.log(`\n== ${seeds.length} playthroughs (push at level ${process.env.PUSH_LEVEL || 9}, gear tier ${process.env.PUSH_GEAR || 2}, ${process.env.PUSH_TONICS || 2} tonics)`);
  const runs = [];
  for (const seed of seeds) {
    const s = playRun(seed);
    runs.push(s);
    console.log(`  seed ${String(seed).padStart(5)}  ${s.outcome.padEnd(9)} lv${String(s.level).padStart(2)} ${s.weapon}/${s.armor}` +
      ` ${s.kills}k ${s.steps} steps ${s.gold}g ${s.tonics} tonic${s.tonics === 1 ? "" : "s"}` +
      ` used ${s.tonicsUsed} bought ${s.tonicsBought}  score ${s.score}` +
      (s.died ? `  died to ${s.died}` : "") + (s.stalled ? "  [STALL]" : ""));
    await new Promise((r) => setTimeout(r, 0));
  }

  const wins = runs.filter((r) => r.outcome === "win");
  const deaths = runs.filter((r) => r.outcome === "death");
  const caps = runs.filter((r) => r.outcome !== "win" && r.outcome !== "death");
  const mean = (xs) => (xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1) : "-");
  console.log(`\n  wins ${wins.length}/${runs.length}   deaths ${deaths.length}   capped ${caps.length}` +
    (wins.length ? "" : `  (${[...new Set(caps.map((r) => r.outcome))].join(", ")})`));
  console.log(`  mean level ${mean(runs.map((r) => r.level))}  mean kills ${mean(runs.map((r) => r.kills))}  ` +
    `mean fights ${mean(runs.map((r) => r.fights))}  mean steps ${mean(runs.map((r) => r.steps))}  mean gold ${mean(runs.map((r) => r.gold))}`);
  console.log(`  mean score ${mean(runs.map((r) => r.score))}  (wins: ${mean(wins.map((r) => r.score))})`);
  console.log(`  gold: earned ${mean(runs.map((r) => r.goldEarned))}  gear ${mean(runs.map((r) => r.spent.gear))}` +
    `  tonics ${mean(runs.map((r) => r.spent.tonics))}  inn ${mean(runs.map((r) => r.spent.inn))}` +
    `  left ${mean(runs.map((r) => r.gold))}  (mean level at push, tonics used ${mean(runs.map((r) => r.tonicsUsed))})`);
  if (deaths.length) {
    const by = {};
    deaths.forEach((r) => { by[r.died] = (by[r.died] || 0) + 1; });
    console.log("  deaths by: " + Object.entries(by).map(([k, v]) => `${k} ${v}`).join(", "));
  }
  const stalls = runs.filter((r) => r.stalled).length;
  if (stalls) console.log(`  WARNING: ${stalls} run(s) had a combat that never resolved`);
  report(bad ? 1 : 0);
})();

function report(extraFail) {
  console.log(`\n=== harness errors: ${errors.length} ===`);
  errors.slice(0, 10).forEach((e) => console.error("\n- " + String(e).slice(0, 400)));
  process.exit(errors.length || extraFail ? 1 : 0);
}
