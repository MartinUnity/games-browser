// Balance probe for Dragon's Bane (game23) — Monte Carlo over the REAL data.
//
//   node tools/combat-sim.js            # normal run
//   N=8000 node tools/combat-sim.js     # more samples per cell
//
// Monster stats, scaling, encounter tables, tier gating, gear and the boss all
// come from ../world.js, so this file cannot drift from the game. The damage
// formulas below mirror game.js (playerAttack / monsterTurn); if those lines
// change, the guard at the bottom prints a warning.
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const DIR = process.argv[2] || path.resolve(__dirname, "..");

// Deterministic sampling: the README quotes the numbers this tool prints, so the
// whole run is seeded (SEED=n re-rolls it). world.js runs inside the same
// sandbox, so even encounter rolls come from this stream.
const SEED = Number(process.env.SEED || 11235813);
let _st = SEED >>> 0;
const rand = () => {
  _st = (_st + 0x6d2b79f5) | 0;
  let t = _st;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const MathF = Object.create(Math);
MathF.random = rand;

const ctx = vm.createContext({ Math: MathF, JSON, Array, Object, Number, String, console });
vm.runInContext(fs.readFileSync(path.join(DIR, "world.js"), "utf8"), ctx, { filename: "world.js" });
const W = vm.runInContext(
  "({ CFG, TILE, MONSTER, MONSTER_DEFS, ENCOUNTER_TABLES, GEAR, makeMonster, makeBoss, getRandomEncounter })",
  ctx
);

const N = Number(process.env.N || 4000);
const r3 = () => Math.floor(rand() * 3);
console.log(`N=${N}  seed=${SEED}`);

// hero base stats — must match newPlayer() + checkLevelUp() in game.js
const stats = (level) => ({ maxHp: 32 + (level - 1) * 6, atk: 9 + (level - 1) * 2, def: 3 + (level - 1) });
const DODGE = 0.08;

// one fight, attack-only hero. returns { win, hpLeft, rounds }
function fight(level, m, weapon, armor) {
  const h = stats(level);
  const atk = h.atk + (weapon || 0), def = h.def + (armor || 0);
  let hp = h.maxHp, rounds = 0;
  while (rounds++ < 400) {
    const d = Math.max(1, atk - Math.floor(m.def / 2) + r3());
    m.hp -= Math.min(d, m.hp);
    if (m.hp <= 0) return { win: true, hpLeft: hp, rounds };
    if (rand() >= DODGE) {
      const md = Math.max(1, m.atk - Math.floor(def / 2) + r3());
      hp -= Math.min(md, hp);
      if (hp <= 0) return { win: false, hpLeft: 0, rounds };
    }
  }
  return { win: false, hpLeft: hp, rounds };
}

// hero that drinks a tonic when below 40% (drinking costs the turn, as in game.js)
function fightSmart(level, m, weapon, armor, tonics) {
  const h = stats(level);
  const atk = h.atk + (weapon || 0), def = h.def + (armor || 0);
  let hp = h.maxHp, t = tonics || 0, round = 0;
  while (round++ < 400) {
    if (hp < h.maxHp * 0.4 && t > 0) {
      t--; hp = Math.min(h.maxHp, hp + Math.round(h.maxHp * W.CFG.TONIC_HEAL));
    } else {
      m.hp -= Math.max(1, atk - Math.floor(m.def / 2) + r3());
      if (m.hp <= 0) return true;
    }
    if (rand() >= DODGE) hp -= Math.max(1, m.atk - Math.floor(def / 2) + r3());
    if (hp <= 0) return false;
  }
  return false;
}

const rate = (fn) => { let w = 0; for (let i = 0; i < N; i++) if (fn()) w++; return (w / N) * 100; };
const pct = (p) => p.toFixed(0) + "%";

// ---------------- per-monster win chance, at full HP, no gear ----------------
const levels = [1, 2, 3, 4, 5, 6, 7, 8, 10, 12];
console.log(`P(win) with no gear, full HP before the fight (${N} samples per cell)\n`);
console.log("monster".padEnd(12), "tier", levels.map((l) => ("L" + l).padStart(8)).join(""));
for (const key of Object.keys(W.MONSTER)) {
  const id = W.MONSTER[key];
  const def = W.MONSTER_DEFS[id];
  const row = levels.map((l) => {
    const p = rate(() => fight(l, W.makeMonster(id, l), 0, 0).win);
    return pct(p).padStart(8);
  });
  console.log(def.name.padEnd(12), String(def.tier).padStart(4), row.join(""));
}

// ---------------- attrition: the real cost of grinding ----------------
console.log(`\nmean HP lost per fight, % of max HP (wins only, no gear)\n`);
console.log("monster".padEnd(12), levels.map((l) => ("L" + l).padStart(7)).join(""));
for (const key of Object.keys(W.MONSTER)) {
  const id = W.MONSTER[key];
  const def = W.MONSTER_DEFS[id];
  const row = levels.map((l) => {
    let lost = 0, wins = 0;
    for (let i = 0; i < N / 2; i++) {
      const r = fight(l, W.makeMonster(id, l), 0, 0);
      if (r.win) { wins++; lost += (stats(l).maxHp - r.hpLeft) / stats(l).maxHp; }
    }
    return (wins ? ((lost / wins) * 100).toFixed(0) + "%" : "-").padStart(7);
  });
  console.log(def.name.padEnd(12), row.join(""));
}

// ---------------- what the road actually throws at you ----------------
console.log("\nencounter mix by terrain (tier gate: monster tier <= level + 1)");
const tiles = Object.keys(W.TILE).filter((t) => W.ENCOUNTER_TABLES[W.TILE[t]]);
for (const t of tiles) {
  for (const lv of [1, 4, 8, 12]) {
    const seen = {};
    for (let i = 0; i < 2000; i++) {
      const m = W.getRandomEncounter(W.TILE[t], lv);
      if (m) seen[m.name] = (seen[m.name] || 0) + 1;
    }
    const mix = Object.entries(seen).sort((a, b) => b[1] - a[1]).map(([n, c]) => n + " " + (c / 20).toFixed(0) + "%");
    console.log(`  ${t.padEnd(8)} L${String(lv).padStart(2)}: ${mix.join(", ")}`);
  }
}

// ---------------- level pacing on real tables ----------------
console.log("\nfights to each level (grass table, tonic when below 35%, no gear)");
for (const tile of ["GRASS", "FOREST", "CAVE"]) {
  if (!(tile in W.TILE)) continue;
  let need = 40, got = 0, level = 1, f = 0, deaths = 0, tonics = 0;
  const marks = [];
  let pool = stats(1).maxHp;
  while (level < 13 && deaths < 4 && f < 4000) {
    const m = W.getRandomEncounter(W.TILE[tile], level);
    if (!m) break;
    const h = stats(level);
    let hp = pool, won = false, t = 4;
    while (true) {
      if (hp < h.maxHp * 0.35 && t > 0) { t--; tonics++; hp = Math.min(h.maxHp, hp + Math.round(h.maxHp * W.CFG.TONIC_HEAL)); }
      else { m.hp -= Math.max(1, h.atk - Math.floor(m.def / 2) + r3()); if (m.hp <= 0) { won = true; break; } }
      if (rand() >= DODGE) hp -= Math.max(1, m.atk - Math.floor(h.def / 2) + r3());
      if (hp <= 0) break;
    }
    f++;
    if (won) {
      pool = hp; got += m.exp;
      while (got >= need) { got -= need; level++; pool = stats(level).maxHp; marks.push("L" + level + "@" + f + "f"); need = Math.round(need * 1.45); }
    } else { deaths++; pool = stats(level).maxHp; }
  }
  console.log(`  ${tile.padEnd(7)} deaths ${deaths} tonics ${tonics}: ${marks.join(" ")}`);
}

// ---------------- gold vs the gear ladder ----------------
console.log("\ngold income by band (attack-only hero, real tables)");
for (const [tile, lo, hi] of [["GRASS", 1, 4], ["ROAD", 2, 6], ["FOREST", 4, 8], ["CAVE", 6, 10], ["FOREST", 9, 12]]) {
  if (!(tile in W.TILE)) continue;
  let gold = 0, wins = 0, exp = 0;
  for (let i = 0; i < 1500; i++) {
    const lv = lo + (i % (hi - lo + 1));
    const m = W.getRandomEncounter(W.TILE[tile], lv);
    if (!m) continue;
    const r = fight(lv, W.makeMonster(m.type, lv), 0, 0);
    if (r.win) { wins++; gold += m.gold; exp += m.exp; }
  }
  console.log(`  ${tile.padEnd(7)} L${lo}-${hi}: ${pct((wins / 1500) * 100)} wins, ${(gold / Math.max(1, wins)).toFixed(1)}g and ${(exp / Math.max(1, wins)).toFixed(1)} exp per kill`);
}
const ladder = [...W.GEAR.weapons.slice(1).map((g) => [g.name, g.cost]), ...W.GEAR.armors.slice(1).map((g) => [g.name, g.cost])].sort((a, b) => a[1] - b[1]);
console.log("  gear ladder:", ladder.map(([n, c]) => n + " " + c + "g").join(", "), "| total", ladder.reduce((a, [, c]) => a + c, 0) + "g");

// ---------------- the Dragon Lord ----------------
console.log("\nDragon Lord vs a prepared hero (full HP at the gate, tonic below 40%)");
const wm = Object.fromEntries(W.GEAR.weapons.map((g) => [g.name, g.atk]));
const am = Object.fromEntries(W.GEAR.armors.map((g) => [g.name, g.def]));
const cases = [
  [8, "Wooden Staff", "Cloth Garb", 0], [8, "Short Sword", "Leather Coat", 0],
  [9, "Short Sword", "Leather Coat", 1], [9, "Long Sword", "Chain Mail", 2],
  [10, "Long Sword", "Chain Mail", 0], [10, "Long Sword", "Chain Mail", 2],
  [10, "Flame Blade", "Mirror Mail", 0], [10, "Flame Blade", "Mirror Mail", 2],
  [12, "Long Sword", "Chain Mail", 1], [12, "Flame Blade", "Mirror Mail", 1],
  [14, "Flame Blade", "Mirror Mail", 0],
];
for (const [lv, w, a, t] of cases) {
  const p = rate(() => fightSmart(lv, W.makeBoss(lv), wm[w], am[a], t));
  console.log(`  L${String(lv).padStart(2)} ${w.padEnd(13)} ${a.padEnd(12)} tonics ${t} -> ${pct(p)}`);
}

// ---------------- guard: do the formulas still match game.js? ----------------
const game = fs.readFileSync(path.join(DIR, "game.js"), "utf8");
const expect = [
  "p.atk + bonus - Math.floor(m.def / 2) + Math.floor(Math.random() * 3)",
  "m.atk - Math.floor(reduction / 2) + Math.floor(Math.random() * 3)",
  "Math.random() < 0.08",
  "p.expToLevel = Math.round(p.expToLevel * 1.45)",
];
const drift = expect.filter((e) => !game.includes(e));
if (drift.length) console.log("\nWARNING: combat-sim.js assumptions no longer match game.js:\n  " + drift.join("\n  "));
