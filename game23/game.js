// DRAGON QUEST STYLE RPG - game23
// State, update loop, combat, world navigation, input, UI wiring

const SFX = Audio.sfx;
const $ = (id) => document.getElementById(id);
const W = CFG.W, H = CFG.H;
const TILE_SIZE = CFG.TILE_SIZE;

const G = {
  state: "menu",       // menu | overworld | combat | town | save | over | win
  paused: false,
  muted: false,
  t: 0,
  
  // World
  world: null,
  cameraX: 0,
  cameraY: 0,
  
  // Player
  player: null,
  
  // Combat
  combat: null,
  
  // Encounter
  encounterFlash: 0,
  
  // Popups
  popups: [],
  
  // Status message
  statusMessage: null,
  statusMessageTimer: 0,
  
  // Town
  currentTown: null,
  
  // Save
  saveSlots: [],
};

// Screen visibility
const SCREENS = ["menu", "over", "win", "save-overlay", "name-input-overlay"];

function showScreen(name) {
  for (const id of SCREENS) {
    const el = $(id);
    if (el) el.style.display = name === id ? "flex" : "none";
  }
  // Hide overlays
  const overlays = ["combat-overlay", "town-overlay"];
  for (const id of overlays) {
    const el = $(id);
    if (el) el.classList.remove("visible");
  }
}

// ---------- Effects ----------

function addPopup(x, y, text, color) {
  G.popups.push({ x, y, text, color, t: 1.0 });
}

function showStatusMessage(text, duration = 2000) {
  G.statusMessage = text;
  G.statusMessageTimer = duration / 1000;
  const el = $("status-message");
  if (el) {
    el.textContent = text;
    el.classList.add("visible");
    setTimeout(() => {
      if (el) el.classList.remove("visible");
    }, duration);
  }
}

// ---------- World Setup ----------

function generateWorld() {
  G.world = generateWorld(42); // Use seed 42 for deterministic world
  
  // Initialize player
  G.player = {
    x: CFG.START_X * TILE_SIZE + TILE_SIZE/2,
    y: CFG.START_Y * TILE_SIZE + TILE_SIZE/2,
    worldX: CFG.START_X,
    worldY: CFG.START_Y,
    vx: 0,
    vy: 0,
    speed: CFG.PLAYER_SPEED,
    direction: null,
    
    // Stats
    level: 1,
    exp: 0,
    expToLevel: 50,
    hp: CFG.PLAYER_BASE_HP,
    maxHp: CFG.PLAYER_BASE_HP,
    atk: CFG.PLAYER_BASE_ATK,
    def: CFG.PLAYER_BASE_DEF,
    gold: 0,
    
    // Position tracking
    lastTileX: CFG.START_X,
    lastTileY: CFG.START_Y,
    
    // Equipment slots (for future expansion)
    equipment: {
      weapon: null,
      armor: null,
      helmet: null,
      shield: null,
    },
    
    // Spells (for future expansion)
    spells: [],
    mp: 0,
    maxMp: 0,
  };
  
  // Center camera on player
  G.cameraX = G.player.x - W/2;
  G.cameraY = G.player.y - H/2;
  
  // Clamp camera to world bounds
  clampCamera();
}

function clampCamera() {
  const worldW = G.world[0].length * TILE_SIZE;
  const worldH = G.world.length * TILE_SIZE;
  
  G.cameraX = Math.max(0, Math.min(G.cameraX, worldW - W));
  G.cameraY = Math.max(0, Math.min(G.cameraY, worldH - H));
}

function getTileAt(worldX, worldY) {
  if (!G.world) return TILE.GRASS;
  const x = Math.floor(worldX);
  const y = Math.floor(worldY);
  if (x >= 0 && x < G.world[0].length && y >= 0 && y < G.world.length) {
    return G.world[y][x];
  }
  return TILE.GRASS;
}

function getTileCost(worldX, worldY) {
  const tile = getTileAt(worldX, worldY);
  return TILE_DEFS[tile].moveCost;
}

// ---------- Movement ----------

function movePlayer(dx, dy) {
  if (G.state !== "overworld" || G.paused) return;
  
  const newX = G.player.x + dx * G.player.speed * 0.016;
  const newY = G.player.y + dy * G.player.speed * 0.016;
  
  const newWorldX = newX / TILE_SIZE;
  const newWorldY = newY / TILE_SIZE;
  
  // Check if new position is valid
  const tile = getTileAt(newWorldX, newWorldY);
  if (!isPassable(tile)) {
    // Try to slide along walls
    if (dx !== 0 && getTileAt(newWorldX, G.player.worldY) === tile) {
      // Can't move horizontally
      dx = 0;
    }
    if (dy !== 0 && getTileAt(G.player.worldX, newWorldY) === tile) {
      // Can't move vertically
      dy = 0;
    }
    
    if (dx === 0 && dy === 0) {
      // Completely blocked
      return false;
    }
  }
  
  // Update position
  G.player.x += dx * G.player.speed * 0.016;
  G.player.y += dy * G.player.speed * 0.016;
  G.player.worldX = G.player.x / TILE_SIZE;
  G.player.worldY = G.player.y / TILE_SIZE;
  
  // Update direction
  if (dx > 0) G.player.direction = "right";
  else if (dx < 0) G.player.direction = "left";
  else if (dy > 0) G.player.direction = "down";
  else if (dy < 0) G.player.direction = "up";
  
  // Update camera
  G.cameraX = G.player.x - W/2;
  G.cameraY = G.player.y - H/2;
  clampCamera();
  
  // Check for tile transition
  const currentTileX = Math.floor(G.player.worldX);
  const currentTileY = Math.floor(G.player.worldY);
  
  if (currentTileX !== G.player.lastTileX || currentTileY !== G.player.lastTileY) {
    G.player.lastTileX = currentTileX;
    G.player.lastTileY = currentTileY;
    
    // Check for encounters
    checkEncounter();
    
    // Check for town entry
    checkTownEntry();
    
    // Play step sound occasionally
    if (Math.random() < 0.3) {
      SFX.step();
    }
  }
  
  return true;
}

function checkEncounter() {
  if (G.state !== "overworld") return;
  
  const tile = getTileAt(G.player.worldX, G.player.worldY);
  const def = TILE_DEFS[tile];
  
  // No encounters in towns, castles, or impassable tiles
  if (def.encounterRate <= 0 || !isPassable(tile)) return;
  
  // Check for random encounter
  const encounterRate = def.encounterRate * CFG.ENCOUNTER_RATE;
  if (Math.random() < encounterRate) {
    startEncounter(tile);
  }
}

function checkTownEntry() {
  const tile = getTileAt(G.player.worldX, G.player.worldY);
  if (tile === TILE.TOWN) {
    const town = getTownAt(Math.floor(G.player.worldX), Math.floor(G.player.worldY));
    if (town && town.name !== G.currentTown) {
      G.currentTown = town.name;
      enterTown(town);
    }
  } else if (tile === TILE.CASTLE) {
    enterCastle();
  } else if (tile === TILE.CAVE) {
    enterCave();
  }
}

function startEncounter(tile) {
  G.state = "combat";
  G.encounterFlash = 1.0;
  
  const monster = getRandomEncounter(tile, G.player.level);
  if (!monster) return;
  
  G.combat = {
    player: {
      name: "Hero",
      hp: G.player.hp,
      maxHp: G.player.maxHp,
      atk: G.player.atk,
      def: G.player.def,
    },
    monster: {
      ...monster,
      maxHp: monster.hp,
    },
    turn: "player", // player or monster
    log: [],
    action: null,
  };
  
  // Add encounter message to log
  addCombatLog("Encountered " + monster.name + "!");
  
  SFX.encounter();
  
  // Show combat overlay
  $("combat-overlay").classList.add("visible");
}

function enterTown(town) {
  G.state = "town";
  G.currentTown = town.name;
  
  // Heal player when entering town
  if (G.player.hp < G.player.maxHp) {
    const healed = G.player.maxHp - G.player.hp;
    G.player.hp = G.player.maxHp;
    showStatusMessage("Welcome to " + town.name + "! HP restored.");
    SFX.heal();
  } else {
    showStatusMessage("Welcome to " + town.name + "!");
  }
  
  // Update town panel
  updateTownUI();
  
  // Show town overlay
  $("town-overlay").classList.add("visible");
}

function enterCastle() {
  showStatusMessage("You've reached the Castle!");
  // For now, just show a message
  // Could trigger boss battle or win condition
}

function enterCave() {
  showStatusMessage("You entered a dark cave...");
  // Could trigger special encounters
}

// ---------- Combat System ----------

function playerAttack() {
  if (G.state !== "combat" || G.combat.turn !== "player") return;
  
  const player = G.combat.player;
  const monster = G.combat.monster;
  
  // Calculate damage
  const damage = Math.max(1, player.atk - Math.floor(monster.def / 2));
  const actualDamage = Math.min(damage, monster.hp);
  
  monster.hp -= actualDamage;
  
  // Add to log
  addCombatLog("You attack " + monster.name + " for " + actualDamage + " damage!");
  
  // Check if monster died
  if (monster.hp <= 0) {
    monster.hp = 0;
    combatVictory();
    return;
  }
  
  // Monster's turn
  G.combat.turn = "monster";
  
  // Monster attacks back
  setTimeout(monsterAttack, 800);
  
  SFX.attack();
  SFX.monsterHurt();
}

function monsterAttack() {
  if (G.state !== "combat" || G.combat.turn !== "monster") return;
  
  const player = G.combat.player;
  const monster = G.combat.monster;
  
  // Calculate damage
  const damage = Math.max(1, monster.atk - Math.floor(player.def / 2));
  const actualDamage = Math.min(damage, player.hp);
  
  player.hp -= actualDamage;
  G.player.hp = player.hp; // Sync with player
  
  // Add to log
  addCombatLog(monster.name + " attacks you for " + actualDamage + " damage!");
  
  // Check if player died
  if (player.hp <= 0) {
    player.hp = 0;
    combatDefeat();
    return;
  }
  
  // Player's turn again
  G.combat.turn = "player";
  
  SFX.hit();
}

function combatVictory() {
  const monster = G.combat.monster;
  
  // Award EXP
  const expGain = monster.exp;
  G.player.exp += expGain;
  addCombatLog("Gained " + expGain + " EXP!");
  
  // Award gold
  const goldGain = monster.gold;
  G.player.gold += goldGain;
  addCombatLog("Found " + goldGain + " gold!");
  
  // Check for level up
  checkLevelUp();
  
  // Show victory message
  addCombatLog("Victory! " + monster.name + " defeated!");
  showStatusMessage("Victory! +" + expGain + " EXP, +" + goldGain + " Gold");
  
  SFX.victory();
  SFX.gold();
  
  // Return to overworld
  setTimeout(() => {
    endCombat(true);
  }, 1500);
}

function combatDefeat() {
  addCombatLog("Defeated! Game Over...");
  showStatusMessage("You were defeated...");
  
  SFX.gameOver();
  
  // Return to overworld, but player is dead
  setTimeout(() => {
    endCombat(false);
    gameOver();
  }, 1500);
}

function endCombat(victory) {
  G.state = "overworld";
  G.combat = null;
  $("combat-overlay").classList.remove("visible");
  
  if (victory) {
    // Small chance of healing after combat
    if (Math.random() < 0.1 && G.player.hp < G.player.maxHp) {
      G.player.hp = Math.min(G.player.maxHp, G.player.hp + 2);
    }
  }
}

function flee() {
  if (G.state !== "combat" || G.combat.turn !== "player") return;
  
  // 70% chance to flee
  if (Math.random() < 0.7) {
    addCombatLog("You escaped successfully!");
    showStatusMessage("Escaped!");
    SFX.click();
    endCombat(true);
  } else {
    addCombatLog("Failed to escape!");
    // Monster gets a free attack
    monsterAttack();
  }
}

function addCombatLog(message) {
  if (!G.combat) return;
  
  G.combat.log.push({ message, time: G.t });
  
  // Keep only last 10 messages
  if (G.combat.log.length > 10) {
    G.combat.log.shift();
  }
  
  // Update UI
  updateCombatUI();
}

// ---------- Level Up System ----------

function checkLevelUp() {
  while (G.player.exp >= G.player.expToLevel) {
    G.player.exp -= G.player.expToLevel;
    G.player.level++;
    G.player.maxHp += 5;
    G.player.hp = G.player.maxHp; // Full heal on level up
    G.player.atk += 2;
    G.player.def += 1;
    G.player.expToLevel = Math.floor(G.player.expToLevel * 1.5);
    
    showStatusMessage("Level Up! Lv. " + G.player.level);
    SFX.levelUp();
    
    // Add level up message to combat log if in combat
    if (G.combat) {
      addCombatLog("Level Up! Lv. " + G.player.level + "!");
    }
  }
}

// ---------- Town System ----------

function updateTownUI() {
  const panel = $("town-panel");
  if (!panel) return;
  
  const statsEl = panel.querySelector(".town-stats");
  if (statsEl) {
    statsEl.innerHTML = `
      <div class="stat-row">
        <span class="stat-label">Level</span>
        <span class="stat-value">${G.player.level}</span>
      </div>
      <div class="stat-row">
        <span class="stat-label">HP</span>
        <span class="stat-value">${G.player.hp}/${G.player.maxHp}</span>
      </div>
      <div class="stat-row">
        <span class="stat-label">Attack</span>
        <span class="stat-value">${G.player.atk}</span>
      </div>
      <div class="stat-row">
        <span class="stat-label">Defense</span>
        <span class="stat-value">${G.player.def}</span>
      </div>
      <div class="stat-row">
        <span class="stat-label">Gold</span>
        <span class="stat-value">${G.player.gold}</span>
      </div>
      <div class="stat-row">
        <span class="stat-label">EXP</span>
        <span class="stat-value">${G.player.exp}/${G.player.expToLevel}</span>
      </div>
    `;
  }
}

function leaveTown() {
  G.state = "overworld";
  $("town-overlay").classList.remove("visible");
  showStatusMessage("Back to the world map.");
}

function healInTown() {
  if (G.player.hp >= G.player.maxHp) {
    showStatusMessage("HP is already full!");
    SFX.deny();
    return;
  }
  
  // Heal for a cost
  const cost = Math.floor(G.player.maxHp * 0.5);
  if (G.player.gold < cost) {
    showStatusMessage("Not enough gold!");
    SFX.deny();
    return;
  }
  
  G.player.gold -= cost;
  G.player.hp = G.player.maxHp;
  showStatusMessage("Healed! -" + cost + " Gold");
  SFX.heal();
  SFX.gold();
  
  updateTownUI();
}

// ---------- Save System ----------

function saveGame(slot) {
  const saveData = {
    player: G.player,
    world: G.world,
    cameraX: G.cameraX,
    cameraY: G.cameraY,
    timestamp: new Date().toISOString(),
    version: 1,
  };
  
  SaveSystem.saveGame(saveData);
  showStatusMessage("Game Saved!");
  SFX.save();
  
  // Update save list
  loadSaveSlots();
}

function loadGame(slot) {
  const saveData = SaveSystem.loadGame();
  if (!saveData) {
    showStatusMessage("No save found!");
    SFX.deny();
    return;
  }
  
  G.player = saveData.player;
  G.world = saveData.world;
  G.cameraX = saveData.cameraX || 0;
  G.cameraY = saveData.cameraY || 0;
  
  // Clamp camera
  clampCamera();
  
  // Update player position from world coordinates
  G.player.x = G.player.worldX * TILE_SIZE + TILE_SIZE/2;
  G.player.y = G.player.worldY * TILE_SIZE + TILE_SIZE/2;
  G.player.lastTileX = Math.floor(G.player.worldX);
  G.player.lastTileY = Math.floor(G.player.worldY);
  
  G.state = "overworld";
  showScreen(null);
  showStatusMessage("Game Loaded!");
  SFX.select();
  
  // Update UI
  updateHUD();
}

function loadSaveSlots() {
  const saveData = SaveSystem.loadGame();
  G.saveSlots = saveData ? [saveData] : [];
  
  const listEl = $("save-list");
  if (!listEl) return;
  
  listEl.innerHTML = "";
  
  if (G.saveSlots.length === 0) {
    const li = document.createElement("li");
    li.innerHTML = '<span class="save-info"><span class="save-name">No saves found</span></span>';
    listEl.appendChild(li);
    return;
  }
  
  for (const save of G.saveSlots) {
    const li = document.createElement("li");
    const date = new Date(save.timestamp);
    li.innerHTML = `
      <div class="save-info">
        <span class="save-name">Save Slot - Lv. ${save.player.level}</span>
        <span class="save-details">${date.toLocaleDateString()} ${date.toLocaleTimeString()}</span>
      </div>
    `;
    li.addEventListener("click", () => loadGame(0));
    listEl.appendChild(li);
  }
}

function showSaveMenu() {
  G.state = "save";
  loadSaveSlots();
  showScreen("save-overlay");
}

function hideSaveMenu() {
  showScreen(null);
  G.state = "overworld";
}

// ---------- Game Flow ----------

function startGame() {
  generateWorld();
  G.state = "overworld";
  G.paused = false;
  G.score = 0;
  G.clearedWaves = 0;
  G.extraSpawns = [];
  Audio.init();
  Music.play("overworld");
  
  showScreen(null);
  updateHUD();
  SFX.click();
}

function toMenu() {
  G.state = "menu";
  G.paused = false;
  G.world = null;
  G.player = null;
  G.combat = null;
  G.popups = [];
  G.encounterFlash = 0;
  Music.play("menu");
  
  renderScoreList("menu-list");
  showScreen("menu");
}

function gameOver() {
  G.state = "over";
  SFX.gameOver();
  Music.play("menu");
  
  // Save high score
  if (G.player) {
    const score = G.player.level * 100 + G.player.gold;
    $("over-final").textContent = score;
    
    // Check if qualifies for high score
    if (SaveSystem.qualifies(score)) {
      $("score-entry").style.display = "flex";
    } else {
      $("score-entry").style.display = "none";
    }
    
    renderScoreList("over-list");
  }
  
  showScreen("over");
}

function winGame() {
  G.state = "win";
  SFX.win();
  Music.play("menu");
  
  if (G.player) {
    const score = G.player.level * 1000 + G.player.gold * 10;
    $("win-final").textContent = score;
    
    if (SaveSystem.qualifies(score)) {
      $("win-entry").style.display = "flex";
    } else {
      $("win-entry").style.display = "none";
    }
    
    renderScoreList("win-list");
  }
  
  showScreen("win");
}

// ---------- Update ----------

function update(dt) {
  G.t += dt;
  
  if (G.paused) return;
  
  if (G.state === "overworld") {
    updateOverworld(dt);
  } else if (G.state === "combat") {
    updateCombat(dt);
  }
  
  // Update effects
  updateEffects(dt);
}

function updateOverworld(dt) {
  // Handle keyboard movement
  const keys = G.keys || {};
  let moved = false;
  
  if (keys.ArrowUp || keys.KeyW) {
    movePlayer(0, -1);
    moved = true;
  }
  if (keys.ArrowDown || keys.KeyS) {
    movePlayer(0, 1);
    moved = true;
  }
  if (keys.ArrowLeft || keys.KeyA) {
    movePlayer(-1, 0);
    moved = true;
  }
  if (keys.ArrowRight || keys.KeyD) {
    movePlayer(1, 0);
    moved = true;
  }
  
  // Diagonal movement
  if (keys.ArrowUp && keys.ArrowLeft) movePlayer(-0.7, -0.7);
  if (keys.ArrowUp && keys.ArrowRight) movePlayer(0.7, -0.7);
  if (keys.ArrowDown && keys.ArrowLeft) movePlayer(-0.7, 0.7);
  if (keys.ArrowDown && keys.ArrowRight) movePlayer(0.7, 0.7);
}

function updateCombat(dt) {
  // Combat is turn-based, so no continuous updates needed
  // Just update animations
}

function updateEffects(dt) {
  // Update popups
  for (let i = G.popups.length - 1; i >= 0; i--) {
    G.popups[i].t -= dt;
    if (G.popups[i].t <= 0) {
      G.popups.splice(i, 1);
    }
  }
  
  // Update status message timer
  if (G.statusMessageTimer > 0) {
    G.statusMessageTimer -= dt;
    if (G.statusMessageTimer <= 0) {
      G.statusMessage = null;
    }
  }
}

// ---------- HUD / UI ----------

function updateHUD() {
  if (!G.player) return;
  
  $("hud-hp").textContent = G.player.hp + "/" + G.player.maxHp;
  $("hud-gold").textContent = G.player.gold;
  $("hud-level").textContent = "Lv. " + G.player.level;
  $("hud-exp").textContent = G.player.exp + "/" + G.player.expToLevel;
  
  // Update exp bar
  const expBar = $("exp-fill");
  if (expBar) {
    const expPercent = (G.player.exp / G.player.expToLevel) * 100;
    expBar.style.width = expPercent + "%";
  }
}

function updateCombatUI() {
  const combat = G.combat;
  if (!combat) return;
  
  // Update log
  const logEl = $("combat-log");
  if (logEl) {
    logEl.innerHTML = combat.log.map(entry => 
      `<div class="entry">${entry.message}</div>`
    ).join("");
    logEl.scrollTop = logEl.scrollHeight;
  }
  
  // Update HP bars
  const playerHpEl = document.querySelector(".combat-entity:first-child .hp-fill");
  const monsterHpEl = document.querySelector(".combat-entity:last-child .hp-fill");
  
  if (playerHpEl) {
    const percent = (combat.player.hp / combat.player.maxHp) * 100;
    playerHpEl.style.width = percent + "%";
  }
  
  if (monsterHpEl && combat.monster) {
    const percent = (combat.monster.hp / combat.monster.maxHp) * 100;
    monsterHpEl.style.width = percent + "%";
  }
}

function renderScoreList(elId) {
  const el = $(elId);
  if (!el) return;
  
  el.innerHTML = "";
  const list = SaveSystem.loadHighScores();
  
  if (!list.length) {
    const li = document.createElement("li");
    li.innerHTML = "<span>no scores yet</span>";
    el.appendChild(li);
    return;
  }
  
  for (const s of list) {
    const li = document.createElement("li");
    li.innerHTML = "<span>" + s.name + "</span><span>" + s.score + " (Lv. " + s.level + ")</span>";
    el.appendChild(li);
  }
}

function wireScoreForm(formId, inputId) {
  $(formId).addEventListener("submit", (e) => {
    e.preventDefault();
    let name = $(inputId).value.trim().toUpperCase().slice(0, 3);
    if (!name) name = "AAA";
    
    const score = G.player ? (G.player.level * 100 + G.player.gold) : 0;
    const level = G.player ? G.player.level : 1;
    
    SaveSystem.addHighScore(name, score, level);
    $(formId).style.display = "none";
    renderScoreList(formId === "win-entry" ? "win-list" : "over-list");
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
    Music.play("overworld");
  }
}

function toggleMute() {
  G.muted = !G.muted;
  setAllMuted(G.muted);
  $("mute-btn").textContent = G.muted ? "UNMUTE" : "MUTE";
}

function canvasPos(e) {
  const r = document.getElementById("game-canvas").getBoundingClientRect();
  return {
    x: (e.clientX - r.left) / r.width * W,
    y: (e.clientY - r.top) / r.height * H,
  };
}

function setupInput() {
  G.keys = {};
  
  window.addEventListener("keydown", (e) => {
    const typing = document.activeElement && document.activeElement.tagName === "INPUT";
    if (typing) return;
    
    G.keys[e.code] = true;
    
    switch (e.code) {
      case "KeyP": case "Escape": togglePause(); break;
      case "KeyM": toggleMute(); break;
      case "KeyS": 
        if (G.state === "overworld" && !G.paused) {
          showSaveMenu();
        }
        break;
    }
  });
  
  window.addEventListener("keyup", (e) => {
    G.keys[e.code] = false;
  });
  
  // Touch/mouse movement
  let touchStartX = 0, touchStartY = 0;
  let touchActive = false;
  
  window.addEventListener("mousedown", (e) => {
    if (G.state !== "overworld" || G.paused) return;
    touchStartX = e.clientX;
    touchStartY = e.clientY;
    touchActive = true;
  });
  
  window.addEventListener("mousemove", (e) => {
    if (!touchActive) return;
    // Could implement drag movement here
  });
  
  window.addEventListener("mouseup", () => {
    touchActive = false;
  });
  
  // Button wiring
  $("start-btn").addEventListener("click", () => { SFX.click(); startGame(); });
  $("retry-btn").addEventListener("click", () => { SFX.click(); startGame(); });
  $("win-retry").addEventListener("click", () => { SFX.click(); startGame(); });
  $("resume-btn").addEventListener("click", () => { SFX.click(); togglePause(); });
  $("menu-btn").addEventListener("click", () => { SFX.click(); toMenu(); });
  $("menu-btn-over").addEventListener("click", () => { SFX.click(); toMenu(); });
  $("menu-btn-win").addEventListener("click", () => { SFX.click(); toMenu(); });
  $("mute-btn").addEventListener("click", toggleMute);
  
  // Combat buttons
  $("combat-attack").addEventListener("click", () => { SFX.click(); playerAttack(); });
  $("combat-flee").addEventListener("click", () => { SFX.click(); flee(); });
  
  // Town buttons
  $("town-leave").addEventListener("click", () => { SFX.click(); leaveTown(); });
  $("town-heal").addEventListener("click", () => { SFX.click(); healInTown(); });
  
  // Save menu buttons
  $("save-btn").addEventListener("click", () => { SFX.click(); saveGame(0); });
  $("load-btn").addEventListener("click", () => { SFX.click(); loadGame(0); });
  $("save-menu-close").addEventListener("click", () => { SFX.click(); hideSaveMenu(); });
  
  // Wire score forms
  wireScoreForm("score-entry", "score-name");
  wireScoreForm("win-entry", "win-name");
  
  // Prevent context menu
  window.addEventListener("contextmenu", (e) => e.preventDefault());
}

// ---------- Init ----------

let lastTime = 0;
function gameLoop(time) {
  const dt = Math.min((time - lastTime) / 1000, 0.05);
  lastTime = time;
  
  update(dt);
  Render.draw();
  updateHUD();
  
  requestAnimationFrame(gameLoop);
}

function init() {
  Render.init();
  setupInput();
  generateWorld(); // Generate world for menu background
  renderScoreList("menu-list");
  showScreen("menu");
  Music.play("menu");
  lastTime = performance.now();
  requestAnimationFrame(gameLoop);
}

// Start the game when DOM is ready
init();
