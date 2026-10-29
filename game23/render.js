// DRAGON QUEST STYLE RPG - game23
// All canvas drawing — reads shared state, no game logic

const Render = (() => {
  let canvas = null;
  let ctx = null;
  let minimapCanvas = null;
  let minimapCtx = null;
  const W = CFG.W, H = CFG.H;
  const TILE_SIZE = CFG.TILE_SIZE;
  const FONT = "'Segoe UI', Arial, sans-serif";

  // Pre-rendered tile textures (simple colors for now, can be replaced with images)
  const tileColors = {
    [TILE.GRASS]: "#2a5c2a",
    [TILE.WATER]: "#1a3a8f",
    [TILE.FOREST]: "#1a4c1a",
    [TILE.MOUNTAIN]: "#5c4a3a",
    [TILE.TOWN]: "#8b6a4a",
    [TILE.CASTLE]: "#6a5a4a",
    [TILE.CAVE]: "#3a2a1a",
    [TILE.BRIDGE]: "#6a5a3a",
    [TILE.ROAD]: "#5c4a2a",
  };

  // Tile patterns for visual variety
  const tilePatterns = {};

  function init() {
    canvas = document.getElementById("game-canvas");
    canvas.width = W;
    canvas.height = H;
    ctx = canvas.getContext("2d");
    
    // Create minimap canvas
    const minimapEl = document.getElementById("minimap");
    if (minimapEl) {
      minimapCanvas = document.createElement("canvas");
      minimapCanvas.width = 120;
      minimapCanvas.height = 90;
      minimapCtx = minimapCanvas.getContext("2d");
      minimapEl.appendChild(minimapCanvas);
    }
    
    // Create simple tile patterns
    createPatterns();
  }

  function createPatterns() {
    // Create a simple grass pattern
    const grassPattern = document.createElement("canvas");
    grassPattern.width = 8;
    grassPattern.height = 8;
    const gctx = grassPattern.getContext("2d");
    gctx.fillStyle = "#2a5c2a";
    gctx.fillRect(0, 0, 8, 8);
    gctx.fillStyle = "#3a6c3a";
    gctx.fillRect(0, 0, 4, 4);
    gctx.fillRect(4, 4, 4, 4);
    tilePatterns[TILE.GRASS] = ctx.createPattern(grassPattern, "repeat");
    
    // Water pattern
    const waterPattern = document.createElement("canvas");
    waterPattern.width = 8;
    waterPattern.height = 8;
    const wctx = waterPattern.getContext("2d");
    wctx.fillStyle = "#1a3a8f";
    wctx.fillRect(0, 0, 8, 8);
    wctx.fillStyle = "#2a4a9f";
    wctx.fillRect(0, 4, 8, 2);
    tilePatterns[TILE.WATER] = ctx.createPattern(waterPattern, "repeat");
    
    // Forest pattern
    const forestPattern = document.createElement("canvas");
    forestPattern.width = 8;
    forestPattern.height = 8;
    const fctx = forestPattern.getContext("2d");
    fctx.fillStyle = "#1a4c1a";
    fctx.fillRect(0, 0, 8, 8);
    fctx.fillStyle = "#2a5c2a";
    fctx.beginPath();
    fctx.arc(4, 4, 3, 0, Math.PI * 2);
    fctx.fill();
    tilePatterns[TILE.FOREST] = ctx.createPattern(forestPattern, "repeat");
    
    // Mountain pattern
    const mountainPattern = document.createElement("canvas");
    mountainPattern.width = 8;
    mountainPattern.height = 8;
    const mctx = mountainPattern.getContext("2d");
    mctx.fillStyle = "#5c4a3a";
    mctx.fillRect(0, 0, 8, 8);
    mctx.fillStyle = "#7c6a5a";
    mctx.beginPath();
    mctx.moveTo(0, 8);
    mctx.lineTo(4, 2);
    mctx.lineTo(8, 8);
    mctx.closePath();
    mctx.fill();
    tilePatterns[TILE.MOUNTAIN] = ctx.createPattern(mountainPattern, "repeat");
    
    // Road pattern
    const roadPattern = document.createElement("canvas");
    roadPattern.width = 8;
    roadPattern.height = 8;
    const rctx = roadPattern.getContext("2d");
    rctx.fillStyle = "#5c4a2a";
    rctx.fillRect(0, 0, 8, 8);
    rctx.fillStyle = "#7c6a5a";
    rctx.fillRect(2, 0, 4, 8);
    tilePatterns[TILE.ROAD] = ctx.createPattern(roadPattern, "repeat");
  }

  // Draw the game world
  function drawWorld(t) {
    if (!ctx || !G.world) return;
    
    const cameraX = G.cameraX || 0;
    const cameraY = G.cameraY || 0;
    
    // Draw visible portion of the world
    const startTileX = Math.floor(cameraX / TILE_SIZE);
    const startTileY = Math.floor(cameraY / TILE_SIZE);
    const endTileX = Math.ceil((cameraX + W) / TILE_SIZE);
    const endTileY = Math.ceil((cameraY + H) / TILE_SIZE);
    
    for (let y = startTileY; y <= endTileY; y++) {
      for (let x = startTileX; x <= endTileX; x++) {
        if (x >= 0 && x < G.world[0].length && y >= 0 && y < G.world.length) {
          drawTile(x, y, cameraX, cameraY);
        }
      }
    }
    
    // Draw grid lines (optional)
    // drawGrid(cameraX, cameraY);
  }

  function drawTile(x, y, cameraX, cameraY) {
    const tileType = G.world[y][x];
    const screenX = x * TILE_SIZE - cameraX;
    const screenY = y * TILE_SIZE - cameraY;
    
    // Skip tiles outside screen
    if (screenX + TILE_SIZE < 0 || screenX > W || 
        screenY + TILE_SIZE < 0 || screenY > H) {
      return;
    }
    
    const def = TILE_DEFS[tileType];
    const color = tileColors[tileType];
    
    // Use pattern if available, otherwise solid color
    if (tilePatterns[tileType]) {
      ctx.fillStyle = tilePatterns[tileType];
    } else {
      ctx.fillStyle = color;
    }
    
    ctx.fillRect(screenX, screenY, TILE_SIZE, TILE_SIZE);
    
    // Add some shading for depth
    ctx.fillStyle = "rgba(0, 0, 0, 0.2)";
    ctx.fillRect(screenX, screenY, TILE_SIZE, 2);
    ctx.fillRect(screenX, screenY, 2, TILE_SIZE);
    
    // Highlight top-left edge
    ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
    ctx.fillRect(screenX + 1, screenY + 1, 1, 1);
    
    // Draw tile symbol for debugging
    // if (G.debug) {
    //   ctx.fillStyle = "#ffffff";
    //   ctx.font = "10px " + FONT;
    //   ctx.textAlign = "center";
    //   ctx.fillText(def.symbol, screenX + TILE_SIZE/2, screenY + TILE_SIZE/2 + 3);
    // }
  }

  function drawGrid(cameraX, cameraY) {
    ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
    ctx.lineWidth = 0.5;
    
    const startX = Math.floor(cameraX / TILE_SIZE) * TILE_SIZE - cameraX;
    const startY = Math.floor(cameraY / TILE_SIZE) * TILE_SIZE - cameraY;
    
    for (let x = startX; x < W; x += TILE_SIZE) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    
    for (let y = startY; y < H; y += TILE_SIZE) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
  }

  // Draw player
  function drawPlayer() {
    if (!ctx || !G.player) return;
    
    const screenX = G.player.x - (G.cameraX || 0);
    const screenY = G.player.y - (G.cameraY || 0);
    
    // Player sprite (simple diamond shape)
    ctx.save();
    ctx.translate(screenX + TILE_SIZE/2, screenY + TILE_SIZE/2);
    
    // Animation based on movement
    const animOffset = Math.sin(G.t * 10) * 2;
    
    // Draw player body
    ctx.fillStyle = "#ff4d4d";
    ctx.beginPath();
    ctx.moveTo(0, -TILE_SIZE/2 + 4);
    ctx.lineTo(TILE_SIZE/2 - 4, 0);
    ctx.lineTo(0, TILE_SIZE/2 - 4);
    ctx.lineTo(-TILE_SIZE/2 + 4, 0);
    ctx.closePath();
    ctx.fill();
    
    // Draw player outline
    ctx.strokeStyle = "#ff9d4d";
    ctx.lineWidth = 2;
    ctx.stroke();
    
    // Draw direction indicator
    if (G.player.direction) {
      const dir = G.player.direction;
      ctx.fillStyle = "#ffd44d";
      const arrowSize = 6;
      if (dir === "up") {
        ctx.beginPath();
        ctx.moveTo(0, -TILE_SIZE/2 + 4);
        ctx.lineTo(-arrowSize/2, -TILE_SIZE/2 + 4 - arrowSize);
        ctx.lineTo(arrowSize/2, -TILE_SIZE/2 + 4 - arrowSize);
        ctx.closePath();
        ctx.fill();
      } else if (dir === "down") {
        ctx.beginPath();
        ctx.moveTo(0, TILE_SIZE/2 - 4);
        ctx.lineTo(-arrowSize/2, TILE_SIZE/2 - 4 + arrowSize);
        ctx.lineTo(arrowSize/2, TILE_SIZE/2 - 4 + arrowSize);
        ctx.closePath();
        ctx.fill();
      } else if (dir === "left") {
        ctx.beginPath();
        ctx.moveTo(-TILE_SIZE/2 + 4, 0);
        ctx.lineTo(-TILE_SIZE/2 + 4 - arrowSize, -arrowSize/2);
        ctx.lineTo(-TILE_SIZE/2 + 4 - arrowSize, arrowSize/2);
        ctx.closePath();
        ctx.fill();
      } else if (dir === "right") {
        ctx.beginPath();
        ctx.moveTo(TILE_SIZE/2 - 4, 0);
        ctx.lineTo(TILE_SIZE/2 - 4 + arrowSize, -arrowSize/2);
        ctx.lineTo(TILE_SIZE/2 - 4 + arrowSize, arrowSize/2);
        ctx.closePath();
        ctx.fill();
      }
    }
    
    ctx.restore();
  }

  // Draw monsters (in combat)
  function drawCombat() {
    if (!ctx || G.state !== "combat") return;
    
    // Draw combat background
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = "#1a102a";
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    
    // Draw player in combat
    const playerX = W / 2 - 100;
    const playerY = H / 2;
    
    ctx.fillStyle = "#ff4d4d";
    ctx.beginPath();
    ctx.arc(playerX, playerY, 30, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.strokeStyle = "#ff9d4d";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(playerX, playerY, 30, 0, Math.PI * 2);
    ctx.stroke();
    
    // Draw player name
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 14px " + FONT;
    ctx.textAlign = "center";
    ctx.fillText("Hero", playerX, playerY + 50);
    
    // Draw player HP bar
    ctx.fillStyle = "#3a2a1a";
    ctx.fillRect(playerX - 40, playerY + 65, 80, 12);
    ctx.fillStyle = "#3dff8f";
    const hpWidth = 80 * (G.combat.player.hp / G.combat.player.maxHp);
    ctx.fillRect(playerX - 40, playerY + 65, hpWidth, 12);
    ctx.fillStyle = "#ffffff";
    ctx.font = "12px " + FONT;
    ctx.fillText(G.combat.player.hp + "/" + G.combat.player.maxHp, playerX, playerY + 78);
    
    // Draw monster
    const monster = G.combat.monster;
    if (monster) {
      const monsterX = W / 2 + 100;
      const monsterY = H / 2;
      
      ctx.fillStyle = monster.color;
      ctx.beginPath();
      ctx.arc(monsterX, monsterY, 35, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(monsterX, monsterY, 35, 0, Math.PI * 2);
      ctx.stroke();
      
      // Draw monster name
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 14px " + FONT;
      ctx.textAlign = "center";
      ctx.fillText(monster.name, monsterX, monsterY + 50);
      
      // Draw monster HP bar
      ctx.fillStyle = "#3a2a1a";
      ctx.fillRect(monsterX - 50, monsterY + 65, 100, 12);
      ctx.fillStyle = "#ff5d4d";
      const monsterHpWidth = 100 * (monster.hp / monster.maxHp);
      ctx.fillRect(monsterX - 50, monsterY + 65, monsterHpWidth, 12);
      ctx.fillStyle = "#ffffff";
      ctx.font = "12px " + FONT;
      ctx.fillText(monster.hp + "/" + monster.maxHp, monsterX, monsterY + 78);
    }
  }

  // Draw minimap
  function drawMinimap() {
    if (!minimapCtx || !G.world) return;
    
    const worldW = G.world[0].length;
    const worldH = G.world.length;
    const scaleX = minimapCanvas.width / worldW;
    const scaleY = minimapCanvas.height / worldH;
    
    // Draw minimap background
    minimapCtx.fillStyle = "#1a102a";
    minimapCtx.fillRect(0, 0, minimapCanvas.width, minimapCanvas.height);
    
    // Draw world on minimap
    for (let y = 0; y < worldH; y++) {
      for (let x = 0; x < worldW; x++) {
        const tileType = G.world[y][x];
        const color = getMinimapColor(tileType);
        minimapCtx.fillStyle = color;
        minimapCtx.fillRect(
          x * scaleX,
          y * scaleY,
          scaleX + 1,
          scaleY + 1
        );
      }
    }
    
    // Draw player position on minimap
    if (G.player) {
      const px = (G.player.worldX / worldW) * minimapCanvas.width;
      const py = (G.player.worldY / worldH) * minimapCanvas.height;
      minimapCtx.fillStyle = "#ff4d4d";
      minimapCtx.beginPath();
      minimapCtx.arc(px, py, 3, 0, Math.PI * 2);
      minimapCtx.fill();
      
      // Draw viewport
      const viewportW = (W / TILE_SIZE / worldW) * minimapCanvas.width;
      const viewportH = (H / TILE_SIZE / worldH) * minimapCanvas.height;
      const vx = ((G.cameraX || 0) / TILE_SIZE / worldW) * minimapCanvas.width;
      const vy = ((G.cameraY || 0) / TILE_SIZE / worldH) * minimapCanvas.height;
      minimapCtx.strokeStyle = "#ffffff";
      minimapCtx.lineWidth = 1;
      minimapCtx.strokeRect(vx, vy, viewportW, viewportH);
    }
  }

  function getMinimapColor(tileType) {
    const colors = {
      [TILE.GRASS]: "#2a5c2a",
      [TILE.WATER]: "#1a3a8f",
      [TILE.FOREST]: "#1a4c1a",
      [TILE.MOUNTAIN]: "#5c4a3a",
      [TILE.TOWN]: "#ffd44d",
      [TILE.CASTLE]: "#ff9d4d",
      [TILE.CAVE]: "#3a2a1a",
      [TILE.BRIDGE]: "#6a5a3a",
      [TILE.ROAD]: "#8b6a4a",
    };
    return colors[tileType] || "#3a2a1a";
  }

  // Draw particles/effects
  function drawEffects() {
    if (!ctx) return;
    
    // Draw encounter flash
    if (G.encounterFlash > 0) {
      ctx.save();
      ctx.globalAlpha = G.encounterFlash;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
      G.encounterFlash = Math.max(0, G.encounterFlash - 0.02);
    }
    
    // Draw damage numbers
    for (const popup of G.popups) {
      const alpha = Math.min(1, popup.t / 0.6);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = "bold 16px " + FONT;
      ctx.textAlign = "center";
      ctx.fillStyle = popup.color || "#ffffff";
      ctx.fillText(popup.text, popup.x, popup.y - popup.t * 20);
      ctx.restore();
    }
  }

  // Master draw function
  function draw() {
    if (!ctx) return;
    
    // Clear canvas
    ctx.fillStyle = "#0a080c";
    ctx.fillRect(0, 0, W, H);
    
    // Draw world
    drawWorld(G.t);
    
    // Draw player
    drawPlayer();
    
    // Draw combat overlay
    drawCombat();
    
    // Draw effects
    drawEffects();
    
    // Draw minimap
    drawMinimap();
  }

  return { init, draw };
})();
