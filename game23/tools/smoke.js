// Headless smoke test for game23 — boots the real scripts through the shared
// DOM/canvas/localStorage harness (tools/harness.js) and plays a whole run:
// menu, walking, combat, town shopping, keep warning, save/load, pause, the
// Dragon Lord, death and the high-score board. Any exception, blank frame or
// non-finite canvas argument is collected and reported at the end.
const path = require("path");
const createHarness = require("./harness");

const DIR = process.argv[2] || path.resolve(__dirname, "..");
const h = createHarness(DIR);

const errors = h.errors;
const origError = h.origError;
const getEl = h.getEl;
const frame = h.frame;
const call = h.call;
const key = h.key;
const frameOps = h.frameOps;
const sandbox = h.sandbox;

// Access the game's top-level globals from inside the sandbox.
const R = h.R(
  "({G, CFG, TILE, TILE_DEFS, GEAR, TOWNS, CASTLE, MONSTER, MONSTER_DEFS, makeMonster, makeBoss, startEncounter, generateWorld, onEnterTile, getTownAt, getRandomEncounter, SaveSystem, Render, Music, Audio, SFX, walkable, tileAtTile, snapshot, loadGame, saveGame, winGame, gameOver, toMenu, init})");
const G = () => R.G;
const atkOf = (p) => p.atk + (p.equipment.weapon ? p.equipment.weapon.atk : 0);
const defOf = (p) => p.def + (p.equipment.armor ? p.equipment.armor.def : 0);

(async () => {
  // boot happened at load (init()); run some frames
  frame(4);
  frameOps("menu", { drawImage: true });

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
  if (G().state === "overworld") frameOps("overworld", { drawImage: true });

  // Force a combat encounter if none happened
  if (G().state !== "combat") {
    call("force encounter", () => R.startEncounter(R.TILE.GRASS));
    frame(3);
  }
  console.log("combat:", G().combat && { monster: G().combat.monster.name, hp: G().combat.monster.hp, turn: G().combat.turn });
  if (G().state === "combat") frameOps("combat", { drawImage: true });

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
    if (G().state === "town") frameOps("town", { drawImage: true });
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
    if (G().keepChallenge) {   // the gate asks first — no fight without a choice
      console.log("keep challenge — overlay:", getEl("keep-overlay").style.display,
        "combat:", G().state === "combat", "|", getEl("keep-blurb").textContent);
      call("press a movement key to back off", () => key("ArrowLeft", true));
      for (let i = 0; i < 40 && G().keepChallenge; i++) frame(1);
      call("release", () => key("ArrowLeft", false));
      console.log("backed off — challenge:", G().keepChallenge, "overlay:", getEl("keep-overlay").style.display,
        "state:", G().state, "msg:", getEl("status-message").textContent);
    } else if (G().state === "combat") {   // walked straight into the keep: finish or lose the boss fight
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
  console.log("at the gate: challenge:", G().keepChallenge, "overlay:", getEl("keep-overlay").style.display,
    "state:", G().state, "|", getEl("keep-blurb").textContent);
  call("face the Dragon Lord", () => getEl("keep-enter").click());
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
