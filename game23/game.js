// DRAGON'S BANE - game23 (open-world RPG)
// State, update loop, world navigation, turn-based combat, input, UI wiring

const SFX = Audio.sfx;
const $ = (id) => document.getElementById(id);
const W = CFG.W, H = CFG.H;
const TS = CFG.TILE_SIZE;

const G = {
  state: "menu",        // menu | overworld | combat | town | save | over | win
  paused: false,
  muted: false,
  t: 0,

  world: null,
  seed: 0,
  cameraX: 0,
  cameraY: 0,
  shake: 0,

  player: null,
  combat: null,
  keys: {},

  encounterFlash: 0,
  popups: [],

  currentTown: null,
  inCastle: false,
  lastTileX: 0,          // tile the hero last stood on (set before the loop runs)
  lastTileY: 0,
  keepChallenge: false,
  castleWarned: false,
  castleCleared: false,
  cavesSeen: {},
  grace: 0,
  steps: 0,
  kills: 0,
  seenIntro: false,
};

const SCREENS = ["menu", "over", "win", "save-overlay", "pause-overlay"];

function showScreen(name) {
  for (const id of SCREENS) {
    const el = $(id);
    if (el) el.style.display = name === id ? "flex" : "none";
  }
}

function showOverlay(id, on) {
  const el = $(id);
  if (el) el.classList.toggle("visible", !!on);
}

// ---------- Effects ----------

function addPopup(x, y, text, color) {
  G.popups.push({ x, y, text, color: color || "#ffffff", t: 1.1 });
  if (G.popups.length > 24) G.popups.shift();
}

let statusTimer = null;
function showStatusMessage(text, duration = 2200) {
  const el = $("status-message");
  if (!el) return;
  el.textContent = text;
  el.classList.remove("visible");
  // restart the CSS animation
  void el.offsetWidth;
  el.classList.add("visible");
  if (statusTimer) clearTimeout(statusTimer);
  statusTimer = setTimeout(() => el.classList.remove("visible"), duration);
}

// ---------- World / player setup ----------

function newPlayer() {
  return {
    x: (CFG_START.x + 0.5) * TS,
    y: (CFG_START.y + 0.5) * TS,
    speed: CFG.PLAYER_SPEED,
    dir: "down",

    level: 1,
    exp: 0,
    expToLevel: 40,
    hp: CFG.PLAYER_BASE_HP,
    maxHp: CFG.PLAYER_BASE_HP,
    atk: CFG.PLAYER_BASE_ATK,
    def: CFG.PLAYER_BASE_DEF,
    gold: 0,

    // Gear and pack — the framework grows from here
    equipment: { weapon: GEAR.weapons[0], armor: GEAR.armors[0], helmet: null, shield: null },
    tiers: { weapon: 0, armor: 0 },
    items: { tonic: 1 },
    spells: [],
    mp: 0,
    maxMp: 0,
  };
}

const CFG_START = { x: TOWNS[0].x, y: TOWNS[0].y };

function playerTile() {
  return { x: Math.floor(G.player.x / TS), y: Math.floor(G.player.y / TS) };
}

function tileAtTile(tx, ty) {
  if (!G.world) return TILE.GRASS;
  if (ty < 0 || ty >= G.world.length || tx < 0 || tx >= G.world[0].length) return TILE.MOUNTAIN;
  return G.world[ty][tx];
}

// Walkability of a world pixel position (uses the hero's footprint, not just the centre)
function walkable(px, py) {
  const r = TS * 0.3;
  const pts = [[px - r, py - r], [px + r, py - r], [px - r, py + r], [px + r, py + r]];
  for (const [x, y] of pts) {
    if (!isPassable(tileAtTile(Math.floor(x / TS), Math.floor(y / TS)))) return false;
  }
  return true;
}

function clampCamera() {
  const worldW = G.world[0].length * TS;
  const worldH = G.world.length * TS;
  G.cameraX = Math.max(0, Math.min(G.cameraX, worldW - W));
  G.cameraY = Math.max(0, Math.min(G.cameraY, worldH - H));
}

function centerCamera() {
  G.cameraX = G.player.x - W / 2;
  G.cameraY = G.player.y - H / 2;
  clampCamera();
}

function buildWorld(seed) {
  G.seed = seed;
  G.world = generateWorld(seed);
}

// ---------- Movement ----------

const MOVEMENT_KEYS = ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];

function updateOverworld(dt) {
  const p = G.player;
  const k = G.keys;

  let dx = 0, dy = 0;
  if (k.ArrowUp || k.KeyW) dy -= 1;
  if (k.ArrowDown || k.KeyS) dy += 1;
  if (k.ArrowLeft || k.KeyA) dx -= 1;
  if (k.ArrowRight || k.KeyD) dx += 1;

  if (!dx && !dy) return;

  const len = Math.hypot(dx, dy);
  dx /= len; dy /= len;

  const tile = tileDef(tileAtTile(Math.floor(p.x / TS), Math.floor(p.y / TS)));
  const step = (p.speed / tile.moveCost) * dt;

  // Per-axis movement so the hero slides along walls instead of sticking
  const nx = p.x + dx * step;
  if (walkable(nx, p.y)) p.x = nx;
  const ny = p.y + dy * step;
  if (walkable(p.x, ny)) p.y = ny;

  p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");

  centerCamera();

  // Step events fire when the hero crosses into a new tile
  const t = playerTile();
  if (t.x !== G.lastTileX || t.y !== G.lastTileY) {
    G.lastTileX = t.x;
    G.lastTileY = t.y;
    G.steps++;
    if (Math.random() < 0.35) SFX.step();
    onEnterTile(t.x, t.y);
  }
}

function onEnterTile(tx, ty) {
  const tile = tileAtTile(tx, ty);

  if (tile !== TILE.TOWN) G.currentTown = null;
  if (G.keepChallenge && tile !== TILE.CASTLE) backAwayFromKeep();

  if (tile === TILE.TOWN) {
    const town = getTownAt(tx, ty);
    if (town && town.name !== G.currentTown) enterTown(town);
    return;
  }

  if (tile === TILE.CASTLE) {
    enterCastle(tx, ty);
    return;
  }

  if (tile === TILE.CAVE) {
    // each cave mouth introduces itself once, not just the first one you find
    const cave = CAVES.find((c) => Math.abs(tx - c.x) <= 1 && c.y - 1 <= ty && ty <= c.y);
    const key = cave ? cave.x + "," + cave.y : tx + "," + ty;
    if (!G.cavesSeen[key]) {
      G.cavesSeen[key] = true;
      showStatusMessage("A dark cave yawns open — monsters lurk within.");
    }
  }

  // Warn once when the hero first comes within sight of the keep
  if (!G.castleCleared && !G.castleWarned &&
      Math.abs(tx - CASTLE.x) <= 2 && Math.abs(ty - CASTLE.y) <= 2) {
    G.castleWarned = true;
    showStatusMessage("Dragon Keep — the Dragon Lord waits within. Grow strong and arm yourself first.");
  }

  // Random encounter (a couple of safe steps after each fight, like the originals)
  if (G.grace > 0) { G.grace--; return; }
  const def = tileDef(tile);
  const chance = CFG.ENCOUNTER_RATE * def.encounterRate;
  if (chance > 0 && Math.random() < chance) {
    startEncounter(tile);
  }
}

// ---------- Encounters & combat ----------

function startEncounter(tileType) {
  const monster = getRandomEncounter(tileType, G.player.level);
  if (!monster) return false;
  return beginCombat(monster, false);
}

function beginCombat(monster, isBoss) {
  G.state = "combat";
  G.encounterFlash = 1;
  G.combat = {
    monster,
    turn: "player",
    wait: 0,
    result: null,
    boss: !!isBoss,
    hurtHero: 0,
    hurtMonster: 0,
    log: [],
    popups: [],
  };
  addCombatLog(isBoss ? monster.name + " bars your way!" : "A " + monster.name + " attacks!");
  SFX.encounter();
  Music.play("battle");
  showOverlay("town-overlay", false);   // never leave a shop panel over the arena
  showOverlay("keep-overlay", false);
  showOverlay("combat-overlay", true);
  updateCombatUI();
  return true;
}

function combatPopup(who, text, color) {
  const c = G.combat;
  if (!c) return;
  c.popups.push({ who, text, color, life: 1 });
  if (c.popups.length > 8) c.popups.shift();
}

function addCombatLog(message, cls) {
  if (!G.combat) return;
  G.combat.log.push({ message, cls: cls || "" });
  if (G.combat.log.length > 8) G.combat.log.shift();
}

function playerAttack() {
  const c = G.combat;
  if (!c || c.turn !== "player" || G.state !== "combat") return;

  const p = G.player;
  const m = c.monster;

  const bonus = atkBonus(p);
  const dmg = Math.max(1, p.atk + bonus - Math.floor(m.def / 2) + Math.floor(Math.random() * 3));
  const real = Math.min(dmg, m.hp);
  m.hp -= real;
  c.hurtMonster = 1;
  combatPopup("monster", "-" + real, "#ffffff");
  G.shake = 0.3;
  addCombatLog("You strike the " + m.name + " for " + real + ".", "damage");
  SFX.attack();
  SFX.monsterHurt();

  if (m.hp <= 0) {
    m.hp = 0;
    winCombat();
    return;
  }
  c.turn = "monster";
  c.wait = 0.75;
  updateCombatUI();
}

function monsterTurn() {
  const c = G.combat;
  if (!c || c.turn !== "monster") return;
  const p = G.player;
  const m = c.monster;

  if (Math.random() < 0.08) {
    combatPopup("hero", "MISS", "#9ff0ff");
    addCombatLog("You dodge the " + m.name + "'s blow!", "miss");
    SFX.miss();
  } else {
    const reduction = p.def + defBonus(p);
    const dmg = Math.max(1, m.atk - Math.floor(reduction / 2) + Math.floor(Math.random() * 3));
    const real = Math.min(dmg, p.hp);
    p.hp -= real;
    c.hurtHero = 1;
    combatPopup("hero", "-" + real, "#ff6b6b");
    G.shake = 0.4;
    addCombatLog("The " + m.name + " hits you for " + real + ".", "damage");
    SFX.hit();
  }

  if (p.hp <= 0) {
    p.hp = 0;
    loseCombat();
    return;
  }
  c.turn = "player";
  updateCombatUI();
}

function tryFlee() {
  const c = G.combat;
  if (!c || c.turn !== "player" || G.state !== "combat") return;

  if (c.boss) {
    addCombatLog("There is no escape from the Dragon Lord!", "kill");
    SFX.deny();
    c.turn = "monster";
    c.wait = 0.75;
    updateCombatUI();
    return;
  }

  if (Math.random() < 0.7) {
    c.result = "fled";
    c.turn = "over";
    c.wait = 0.6;
    addCombatLog("You slip away.", "miss");
    SFX.select();
  } else {
    addCombatLog("You fail to escape!", "miss");
    SFX.deny();
    c.turn = "monster";
    c.wait = 0.6;
  }
  updateCombatUI();
}

function winCombat() {
  const c = G.combat;
  const m = c.monster;
  G.kills++;

  G.player.exp += m.exp;
  G.player.gold += m.gold;
  addCombatLog("Defeated! +" + m.exp + " EXP, +" + m.gold + " gold.", "kill");
  SFX.monsterDie();
  SFX.victory();
  SFX.gold();

  const levels = checkLevelUp();

  c.result = c.boss ? "boss" : "win";
  c.turn = "over";
  c.wait = 1.4;
  updateCombatUI();
  if (levels) showStatusMessage("Level " + G.player.level + "! HP fully restored.");
  else showStatusMessage("Victory! +" + m.exp + " EXP, +" + m.gold + " gold");
}

function loseCombat() {
  const c = G.combat;
  c.result = "lose";
  c.turn = "over";
  c.wait = 1.2;
  addCombatLog("You fall to the darkness...", "kill");
  SFX.gameOver();
  updateCombatUI();
}

function updateCombat(dt) {
  const c = G.combat;
  if (!c) return;

  c.hurtHero = Math.max(0, c.hurtHero - dt * 3);
  c.hurtMonster = Math.max(0, c.hurtMonster - dt * 3);
  for (const pp of c.popups) pp.life -= dt * 1.2;
  c.popups = c.popups.filter((x) => x.life > 0);

  if (c.turn === "monster") {
    c.wait -= dt;
    if (c.wait <= 0) monsterTurn();
  } else if (c.turn === "over") {
    c.wait -= dt;
    if (c.wait <= 0) finishCombat();
  }
}

function finishCombat() {
  const result = G.combat ? G.combat.result : "win";
  const wasBoss = G.combat ? G.combat.boss : false;

  G.combat = null;
  showOverlay("combat-overlay", false);

  if (result === "lose") {
    gameOver();
    return;
  }

  // Knock the hero back off the castle tile so the boss does not retrigger
  if (wasBoss && result === "boss") {
    G.castleCleared = true;
    G.state = "overworld";
    Music.play("overworld");
    winGame();
    return;
  }

  G.state = "overworld";
  Music.play("overworld");
  G.grace = CFG.GRACE_STEPS;   // a few safe steps before the next encounter

  if (result === "fled") addPopup(G.player.x - G.cameraX, G.player.y - G.cameraY - 30, "escaped", "#8b83a8");
  updateHUD();
}

function atkBonus(p) {
  return (p.equipment.weapon ? p.equipment.weapon.atk : 0);
}

function defBonus(p) {
  let d = 0;
  for (const slot of ["armor", "helmet", "shield"]) {
    if (p.equipment[slot]) d += p.equipment[slot].def;
  }
  return d;
}

function checkLevelUp() {
  const p = G.player;
  let levels = 0;
  while (p.exp >= p.expToLevel) {
    p.exp -= p.expToLevel;
    p.level++;
    p.maxHp += 6;
    p.hp = p.maxHp;
    p.atk += 2;
    p.def += 1;
    p.expToLevel = Math.round(p.expToLevel * 1.45);
    levels++;
    SFX.levelUp();
  }
  if (levels && G.combat) {
    addCombatLog("LEVEL " + p.level + "!", "kill");
    combatPopup("hero", "LEVEL " + p.level, "#ffd44d");
  }
  return levels;
}

// ---------- Towns & castle ----------

function enterTown(town) {
  G.state = "town";
  G.currentTown = town.name;

  if (G.player.hp < G.player.maxHp) {
    showStatusMessage(town.name + ": a healer tends your wounds — for a price.");
  } else if ((G.player.tiers.weapon || 0) === 0 && (G.player.tiers.armor || 0) === 0) {
    showStatusMessage(town.name + ": the merchant has steel. Buy it before the keep.");
  } else {
    showStatusMessage(town.name + ": welcome, hero.");
  }

  $("town-name").textContent = town.name;
  updateTownUI();
  showOverlay("town-overlay", true);
}

function leaveTown() {
  if (G.state !== "town") return;
  G.state = "overworld";
  showOverlay("town-overlay", false);
}

function restCost() {
  return 8 + G.player.level * 6;
}

function tonicCost() {
  return 10 + G.player.level * 4;
}

function nextWeapon() {
  return GEAR.weapons[(G.player.tiers ? G.player.tiers.weapon : 0) + 1] || null;
}

function nextArmor() {
  return GEAR.armors[(G.player.tiers ? G.player.tiers.armor : 0) + 1] || null;
}

function restAtInn() {
  const cost = restCost();
  if (G.player.hp >= G.player.maxHp) {
    showStatusMessage("You are already fit and whole.");
    SFX.deny();
    return;
  }
  if (G.player.gold < cost) {
    showStatusMessage("The inn costs " + cost + " gold.");
    SFX.deny();
    return;
  }
  G.player.gold -= cost;
  G.player.hp = G.player.maxHp;
  showStatusMessage("You rest at the inn. Healed to full. -" + cost + " gold");
  SFX.heal();
  SFX.gold();
  updateTownUI();
}

function buyTonic() {
  const cost = tonicCost();
  if (G.player.gold < cost) {
    showStatusMessage("A tonic costs " + cost + " gold.");
    SFX.deny();
    return;
  }
  G.player.gold -= cost;
  G.player.items.tonic = (G.player.items.tonic || 0) + 1;
  showStatusMessage("Bought a tonic. " + G.player.items.tonic + " in the pack.");
  SFX.gold();
  updateTownUI();
  updateHUD();
}

function buyGear(kind) {
  const list = kind === "weapon" ? GEAR.weapons : GEAR.armors;
  const tier = (G.player.tiers && G.player.tiers[kind]) || 0;
  const item = list[tier + 1];
  if (!item) {
    showStatusMessage("The merchant has nothing finer to sell.");
    SFX.deny();
    return;
  }
  if (G.player.gold < item.cost) {
    showStatusMessage(item.name + " costs " + item.cost + " gold.");
    SFX.deny();
    return;
  }
  G.player.gold -= item.cost;
  G.player.tiers[kind] = tier + 1;
  G.player.equipment[kind] = item;
  showStatusMessage("Equipped " + item.name + ".");
  addPopup(G.player.x - G.cameraX, G.player.y - G.cameraY - 30, item.name, "#ffd400");
  SFX.gold();
  SFX.levelUp();
  updateTownUI();
}

// Tonics work in town, on the road, and mid-battle (where they cost you a turn)
function useTonic(inCombat) {
  const p = G.player;
  if ((p.items.tonic || 0) <= 0) {
    if (inCombat) addCombatLog("No tonics left in the pack.", "miss");
    else showStatusMessage("No tonics left — buy one in town.");
    SFX.deny();
    return false;
  }
  if (p.hp >= p.maxHp) {
    if (inCombat) addCombatLog("Your wounds are already mended.", "miss");
    else showStatusMessage("Your HP is already full.");
    SFX.deny();
    return false;
  }

  p.items.tonic--;
  const heal = Math.min(p.maxHp - p.hp, Math.round(p.maxHp * CFG.TONIC_HEAL));
  p.hp += heal;

  if (inCombat) {
    const c = G.combat;
    addCombatLog("You drink a tonic and recover " + heal + " HP.", "exp");
    c.turn = "monster";
    c.wait = 0.75;
    SFX.heal();
    updateCombatUI();
  } else {
    showStatusMessage("The tonic restores " + heal + " HP.");
    addPopup(p.x - G.cameraX, p.y - G.cameraY - 30, "+" + heal, "#4dff6a");
    SFX.heal();
  }
  updateHUD();
  return true;
}

function enterCastle(tx, ty) {
  if (G.castleCleared) {
    if (!G.inCastle) {
      G.inCastle = true;
      showStatusMessage("The Dragon Keep lies quiet now.");
    }
    return;
  }
  // The gate does not start the fight — the hero has to choose it. Stepping on
  // the keep tile by accident at level 2 should not be a certain death.
  G.keepChallenge = true;
  $("keep-name").textContent = CASTLE.name;
  $("keep-blurb").textContent = keepBlurb();
  showOverlay("keep-overlay", true);
  showStatusMessage("The gate of " + CASTLE.name + " stands open.");
}

function keepBlurb() {
  const p = G.player;
  const advice = [];
  if (p.level < 9) advice.push("come back at level 9 or higher");
  if ((p.tiers.weapon || 0) < 2 || (p.tiers.armor || 0) < 2) advice.push("buy better steel first");
  if (!p.items.tonic) advice.push("carry tonics");
  const kit = p.equipment.weapon.name + " and " + p.equipment.armor.name;
  return "Level " + p.level + ", " + kit + ", " + p.items.tonic +
    " tonic" + (p.items.tonic === 1 ? "" : "s") + "." +
    (advice.length ? " An old soldier at the gate says: " + advice.join(", ") + "." : " You look as ready as you will ever be.");
}

function challengeBoss() {
  if (!G.keepChallenge || G.state !== "overworld") return;
  G.keepChallenge = false;
  showOverlay("keep-overlay", false);
  G.inCastle = true;
  const boss = makeBoss(G.player.level);
  if (!boss) return;
  beginCombat(boss, true);
}

function backAwayFromKeep() {
  if (!G.keepChallenge) return;
  G.keepChallenge = false;
  showOverlay("keep-overlay", false);
  showStatusMessage("You back off from the gate. The keep will keep.");
}

// ---------- Save / load ----------

function snapshot() {
  return {
    version: 3,
    seed: G.seed,
    player: {
      x: G.player.x,
      y: G.player.y,
      level: G.player.level,
      exp: G.player.exp,
      expToLevel: G.player.expToLevel,
      hp: G.player.hp,
      maxHp: G.player.maxHp,
      atk: G.player.atk,
      def: G.player.def,
      gold: G.player.gold,
      equipment: G.player.equipment,
      tiers: G.player.tiers,
      items: G.player.items,
      spells: G.player.spells,
      mp: G.player.mp,
      maxMp: G.player.maxMp,
    },
    steps: G.steps,
    kills: G.kills,
    castleCleared: G.castleCleared,
    timestamp: new Date().toISOString(),
  };
}

function saveGame() {
  const data = snapshot();
  if (SaveSystem.saveGame(data)) {
    showStatusMessage("Journey recorded.");
    SFX.save();
  } else {
    showStatusMessage("Could not save (storage blocked).");
    SFX.deny();
  }
  renderSaveList();
}

function loadGame() {
  const data = SaveSystem.loadGame();
  if (!data || !data.player) {
    showStatusMessage("No saved journey found.");
    SFX.deny();
    return false;
  }

  Audio.init();
  buildWorld(data.seed || 42);
  G.player = Object.assign(newPlayer(), data.player);
  G.steps = data.steps || 0;
  G.kills = data.kills || 0;
  G.castleCleared = !!data.castleCleared;
  G.castleWarned = false;
  G.keepChallenge = false;
  G.cavesSeen = {};
  G.currentTown = null;
  G.inCastle = false;
  G.combat = null;
  G.popups = [];
  G.grace = CFG.GRACE_STEPS;

  const t = playerTile();
  const home = getTownAt(t.x, t.y);
  if (home) G.currentTown = home.name;
  G.lastTileX = t.x;
  G.lastTileY = t.y;
  centerCamera();

  G.state = "overworld";
  G.paused = false;
  showScreen(null);
  showOverlay("combat-overlay", false);
  showOverlay("town-overlay", false);
  showOverlay("keep-overlay", false);
  updateHUD();
  Music.play("overworld");
  showStatusMessage("Journey resumed — Level " + G.player.level + ".");
  SFX.select();
  return true;
}

function showSaveMenu() {
  if (G.state !== "overworld") return;
  G.state = "save";
  renderSaveList();
  showScreen("save-overlay");
}

function hideSaveMenu() {
  showScreen(null);
  if (G.state === "save") G.state = "overworld";
}

function renderSaveList() {
  const listEl = $("save-list");
  if (!listEl) return;
  const data = SaveSystem.loadGame();
  listEl.innerHTML = "";

  if (!data) {
    const li = document.createElement("li");
    li.textContent = "No saved journey yet";
    listEl.appendChild(li);
    return;
  }

  const li = document.createElement("li");
  const d = new Date(data.timestamp);
  li.innerHTML =
    '<span class="save-info"><span class="save-name">Level ' + data.player.level +
    " &middot; " + data.player.gold + " gold</span>" +
    '<span class="save-details">' + d.toLocaleDateString() + " " + d.toLocaleTimeString() + "</span></span>";
  li.addEventListener("click", () => { hideSaveMenu(); loadGame(); });
  listEl.appendChild(li);
}

// ---------- Game flow ----------

function startGame() {
  Audio.init();
  buildWorld(Math.floor(Math.random() * 1e9) + 1);
  G.player = newPlayer();
  G.combat = null;
  G.popups = [];
  G.currentTown = TOWNS[0].name;   // the hero starts at home, no popup
  G.inCastle = false;
  G.keepChallenge = false;
  G.cavesSeen = {};
  G.castleWarned = false;
  G.castleCleared = false;
  G.steps = 0;
  G.kills = 0;
  G.grace = 0;
  G.encounterFlash = 0;

  const t = playerTile();
  G.lastTileX = t.x;
  G.lastTileY = t.y;
  centerCamera();

  G.state = "overworld";
  G.paused = false;
  showScreen(null);
  showOverlay("combat-overlay", false);
  showOverlay("town-overlay", false);
  showOverlay("keep-overlay", false);
  updateHUD();

  Music.play("overworld");
  SFX.click();
  showStatusMessage("Welcome to " + TOWNS[0].name + ". Head out and grow strong.");
}

function refreshContinueButton() {
  const btn = $("load-btn");
  if (!btn) return;
  const has = !!SaveSystem.loadGame();
  btn.disabled = !has;
  btn.title = has ? "Resume your last journey" : "No saved journey yet";
}

function toMenu() {
  G.state = "menu";
  G.paused = false;
  G.combat = null;
  G.popups = [];
  G.encounterFlash = 0;
  G.keepChallenge = false;
  showOverlay("combat-overlay", false);
  showOverlay("keep-overlay", false);
  showOverlay("town-overlay", false);
  Music.play("menu");
  renderScoreList("menu-list");
  refreshContinueButton();
  showScreen("menu");
}

function score() {
  if (!G.player) return 0;
  return G.player.level * 100 + G.player.gold + G.kills * 8;
}

function gameOver() {
  G.state = "over";
  const s = score();
  const el = $("over-final");
  if (el) el.textContent = s;
  const entry = $("score-entry");
  if (entry) entry.style.display = SaveSystem.qualifies(s) ? "flex" : "none";
  renderScoreList("over-list");
  Music.play("menu");
  showScreen("over");
}

function winGame() {
  G.state = "win";
  const s = score() + 1000;
  const el = $("win-final");
  if (el) el.textContent = s;
  const entry = $("win-entry");
  if (entry) entry.style.display = SaveSystem.qualifies(s) ? "flex" : "none";
  renderScoreList("win-list");
  Music.play("menu");
  SFX.fanfare();
  showScreen("win");
}

// ---------- Update / HUD ----------

// Scale the 960x600 UI layer (canvas + panels) to whatever the stage ended up as
function layoutUI() {
  const stage = $("stage");
  if (!stage) return;
  const s = stage.clientWidth / CFG.W;
  stage.style.setProperty("--ui-s", s > 0 ? s : 1);
}

function update(dt) {
  G.t += dt;
  if (G.paused) return;

  if (G.state === "overworld") updateOverworld(dt);
  else if (G.state === "combat") updateCombat(dt);

  G.shake = Math.max(0, G.shake - dt * 2);
  G.encounterFlash = Math.max(0, G.encounterFlash - dt * 2.4);
  for (let i = G.popups.length - 1; i >= 0; i--) {
    G.popups[i].t -= dt;
    G.popups[i].y -= dt * 18;
    if (G.popups[i].t <= 0) G.popups.splice(i, 1);
  }
}

function updateHUD() {
  const p = G.player;
  if (!p) return;
  $("hud-hp").textContent = p.hp + "/" + p.maxHp;
  $("hud-gold").textContent = p.gold;
  $("hud-level").textContent = "Lv." + p.level;
  $("hud-exp").textContent = p.exp + "/" + p.expToLevel;
  const tonicEl = $("hud-tonic");
  if (tonicEl) tonicEl.textContent = "x" + (p.items ? p.items.tonic || 0 : 0);
  const fill = $("exp-fill");
  if (fill) fill.style.width = Math.min(100, (p.exp / p.expToLevel) * 100) + "%";
  const hpFill = $("hud-hp-fill");
  if (hpFill) hpFill.style.width = (p.hp / p.maxHp) * 100 + "%";
  const gearEl = $("hud-gear");
  if (gearEl) {
    gearEl.textContent =
      (SHORT_GEAR[p.equipment.armor.name] || "CLOTH") + " / " + (SHORT_GEAR[p.equipment.weapon.name] || "STAFF");
  }
}

const SHORT_GEAR = {
  "Wooden Staff": "STAFF", "Short Sword": "SWORD", "Long Sword": "L.SWORD", "Flame Blade": "FLAME",
  "Cloth Garb": "CLOTH", "Leather Coat": "LEATHER", "Chain Mail": "MAIL", "Mirror Mail": "MIRROR",
};

function updateCombatUI() {
  const c = G.combat;
  if (!c) return;

  const log = $("combat-log");
  if (log) {
    log.innerHTML = c.log.map((e) => '<div class="entry ' + e.cls + '">' + e.message + "</div>").join("");
    log.scrollTop = log.scrollHeight;
  }

  const setBar = (fillId, textId, hp, max) => {
    const f = $(fillId), tx = $(textId);
    if (f) f.style.width = Math.max(0, (hp / max) * 100) + "%";
    if (tx) tx.textContent = hp + "/" + max;
  };
  setBar("hero-hp-fill", "hero-hp-text", G.player.hp, G.player.maxHp);
  setBar("monster-hp-fill", "monster-hp-text", c.monster.hp, c.monster.maxHp);

  const nameEl = $("monster-name");
  if (nameEl) nameEl.textContent = c.monster.name;

  const canAct = c.turn === "player";
  const atkBtn = $("combat-attack"), fleeBtn = $("combat-flee"), itemBtn = $("combat-item");
  const tonics = G.player.items.tonic || 0;
  if (atkBtn) atkBtn.disabled = !canAct;
  if (fleeBtn) fleeBtn.disabled = !canAct;
  if (itemBtn) {
    itemBtn.textContent = "TONIC x" + tonics;
    itemBtn.disabled = !canAct || tonics <= 0;
  }
}

function updateTownUI() {
  const el = $("town-stats");
  if (!el) return;
  const p = G.player;
  const rows = [
    ["Level", p.level],
    ["HP", p.hp + "/" + p.maxHp],
    ["Attack", p.atk + atkBonus(p)],
    ["Defense", p.def + defBonus(p)],
    ["Weapon", p.equipment.weapon ? p.equipment.weapon.name : "none"],
    ["Armor", p.equipment.armor ? p.equipment.armor.name : "none"],
    ["Tonics", p.items.tonic || 0],
    ["Gold", p.gold],
    ["EXP", p.exp + "/" + p.expToLevel],
    ["Steps taken", G.steps],
    ["Monsters slain", G.kills],
  ];
  el.innerHTML = rows
    .map(([k, v]) => '<div class="stat-row"><span class="stat-label">' + k + '</span><span class="stat-value">' + v + "</span></div>")
    .join("");

  const set = (id, label, affordable) => {
    const b = $(id);
    if (!b) return;
    b.textContent = label;
    b.disabled = !affordable;
  };
  const w = nextWeapon(), a = nextArmor();
  set("town-rest", "INN · REST " + restCost() + "g", G.player.gold >= restCost() && G.player.hp < G.player.maxHp);
  set("town-tonic", "TONIC " + tonicCost() + "g", G.player.gold >= tonicCost());
  set("town-weapon", w ? "WEAPON: " + w.name.toUpperCase() + " " + w.cost + "g" : "BEST WEAPON OWNED", !!w && G.player.gold >= w.cost);
  set("town-armor", a ? "ARMOR: " + a.name.toUpperCase() + " " + a.cost + "g" : "BEST ARMOR OWNED", !!a && G.player.gold >= a.cost);
}

function renderScoreList(elId) {
  const el = $(elId);
  if (!el) return;
  el.innerHTML = "";
  const list = SaveSystem.loadHighScores();
  if (!list.length) {
    const li = document.createElement("li");
    li.innerHTML = "<span>no legends yet</span>";
    el.appendChild(li);
    return;
  }
  for (const s of list) {
    const li = document.createElement("li");
    li.innerHTML = "<span>" + s.name + "</span><span>" + s.score + " &middot; Lv." + s.level + "</span>";
    el.appendChild(li);
  }
}

function wireScoreForm(formId, inputId, listId) {
  const form = $(formId);
  if (!form) return;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const input = $(inputId);
    let name = (input && input.value ? input.value : "").trim().toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3);
    if (!name) name = "AAA";
    const s = G.state === "win" ? score() + 1000 : score();
    SaveSystem.addHighScore(name, s, G.player ? G.player.level : 1);
    form.style.display = "none";
    renderScoreList(listId);
    renderScoreList("menu-list");
    SFX.click();
  });
}

function togglePause() {
  if (G.state !== "overworld") return;
  G.paused = !G.paused;
  if (G.paused) {
    showScreen("pause-overlay");
    Music.pause();
    SFX.pause();
  } else {
    showScreen(null);
    Music.play(G.state === "combat" ? "battle" : "overworld");
    SFX.click();
  }
}

function toggleMute() {
  G.muted = !G.muted;
  setAllMuted(G.muted);
  const b = $("mute-btn");
  if (b) b.textContent = G.muted ? "UNMUTE" : "MUTE";
}

// ---------- Input ----------

function setupInput() {
  window.addEventListener("keydown", (e) => {
    if (document.activeElement && document.activeElement.tagName === "INPUT") return;
    G.keys[e.code] = true;

    // Keep the page from scrolling. Space on a focused button is swallowed (the
    // game's own keys cover every action); Enter is left alone so a keyboard
    // user can tab to SHOP or CONTINUE and actually press it.
    const onButton = !!(document.activeElement && document.activeElement.tagName === "BUTTON");
    if (e.code === "ArrowUp" || e.code === "ArrowDown" || e.code === "ArrowLeft" || e.code === "ArrowRight" ||
        e.code === "Space" || (e.code === "Enter" && !onButton)) {
      e.preventDefault();
    }

    if (G.state === "town" && e.code === "Escape") { leaveTown(); return; }

    if (e.code === "KeyP" || e.code === "Escape") {
      if (G.state === "save") hideSaveMenu();
      else togglePause();
      return;
    }
    if (e.code === "KeyM") { toggleMute(); return; }

    if (G.state === "menu" && (e.code === "Space" || (e.code === "Enter" && !onButton))) { startGame(); return; }

    if (G.state === "overworld") {
      if (G.keepChallenge && (e.code === "Space" || (e.code === "Enter" && !onButton))) { challengeBoss(); return; }
      if (MOVEMENT_KEYS.indexOf(e.code) >= 0 && G.keepChallenge) backAwayFromKeep();
      if (e.code === "KeyQ") showSaveMenu();
      if (e.code === "KeyH") useTonic(false);
    }

    if (G.state === "combat") {
      if (e.code === "Space" || e.code === "KeyA" || (e.code === "Enter" && !onButton)) playerAttack();
      if (e.code === "KeyF") tryFlee();
      if (e.code === "KeyT") useTonic(true);
    }

    if (G.state === "town") {
      if (e.code === "Enter" && !onButton) leaveTown();
    }
  });

  window.addEventListener("keyup", (e) => { G.keys[e.code] = false; });
  window.addEventListener("blur", () => { G.keys = {}; });

  const bind = (id, fn) => {
    const el = $(id);
    if (!el) return;
    el.addEventListener("click", (ev) => {
      if (typeof el.blur === "function") el.blur();   // no stuck focus -> no double Space presses
      fn(ev);
    });
  };

  bind("start-btn", () => { SFX.click(); startGame(); });
  bind("load-btn", () => { SFX.click(); loadGame(); });
  bind("retry-btn", () => { SFX.click(); startGame(); });
  bind("win-retry", () => { SFX.click(); startGame(); });
  bind("resume-btn", () => { SFX.click(); togglePause(); });
  bind("menu-btn", () => { SFX.click(); if (G.paused) togglePause(); toMenu(); });
  bind("menu-btn-over", () => { SFX.click(); toMenu(); });
  bind("menu-btn-win", () => { SFX.click(); toMenu(); });
  bind("mute-btn", toggleMute);
  bind("save-hud-btn", () => { SFX.click(); showSaveMenu(); });

  bind("combat-attack", () => { SFX.click(); playerAttack(); });
  bind("combat-item", () => { SFX.click(); useTonic(true); });
  bind("combat-flee", () => { SFX.click(); tryFlee(); });

  bind("town-leave", () => { SFX.click(); leaveTown(); });
  bind("town-rest", () => { SFX.click(); restAtInn(); });
  bind("town-tonic", () => { SFX.click(); buyTonic(); });
  bind("town-weapon", () => { SFX.click(); buyGear("weapon"); });
  bind("town-armor", () => { SFX.click(); buyGear("armor"); });

  bind("keep-enter", () => { SFX.click(); challengeBoss(); });
  bind("keep-back", () => { SFX.click(); backAwayFromKeep(); });

  bind("save-btn", () => { SFX.click(); saveGame(); });
  bind("save-load-btn", () => { SFX.click(); hideSaveMenu(); loadGame(); });
  bind("save-close-btn", () => { SFX.click(); hideSaveMenu(); });

  wireScoreForm("score-entry", "score-name", "over-list");
  wireScoreForm("win-entry", "win-name", "win-list");

  window.addEventListener("contextmenu", (e) => e.preventDefault());
}

// ---------- Main loop ----------

let lastTime = 0;

function gameLoop(time) {
  const dt = Math.min((time - lastTime) / 1000 || 0, 0.05);
  lastTime = time;

  update(dt);
  Render.draw();
  updateHUD();

  requestAnimationFrame(gameLoop);
}

function init() {
  Render.init();
  setupInput();
  layoutUI();
  window.addEventListener("resize", layoutUI);
  // Build a world up front so the menu has something to look at
  buildWorld(20240117);
  G.player = newPlayer();
  G.lastTileX = CFG_START.x;
  G.lastTileY = CFG_START.y;
  centerCamera();
  renderScoreList("menu-list");
  refreshContinueButton();
  showScreen("menu");
  requestAnimationFrame(gameLoop);
}

init();
