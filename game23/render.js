// DRAGON'S BANE - game23 (open-world RPG)
// All canvas drawing — reads shared state, no game logic

const Render = (() => {
  let canvas = null;
  let ctx = null;
  let minimapCanvas = null;
  let minimapCtx = null;

  const W = CFG.W, H = CFG.H;
  const TS = CFG.TILE_SIZE;
  const FONT = "'Segoe UI', Arial, sans-serif";

  let worldCanvas = null;
  let worldKey = null;

  function init() {
    canvas = document.getElementById("game-canvas");
    canvas.width = W;
    canvas.height = H;
    ctx = canvas.getContext("2d");

    const minimapEl = document.getElementById("minimap");
    if (minimapEl) {
      minimapCanvas = document.createElement("canvas");
      minimapCanvas.width = 140;
      minimapCanvas.height = 105;
      minimapCtx = minimapCanvas.getContext("2d");
      minimapEl.appendChild(minimapCanvas);
    }
  }

  // Deterministic per-tile noise so decorations stay put between frames
  function hash2(x, y) {
    let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
    h = (h ^ (h >>> 13)) * 1274126177;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  // ---------- World cache (whole map prerendered once per world) ----------

  function ensureWorldCache() {
    if (!G.world) return false;
    const key = G.seed + ":" + G.world.length + "x" + G.world[0].length;
    if (worldCanvas && worldKey === key) return true;

    const ww = G.world[0].length * TS;
    const wh = G.world.length * TS;
    worldCanvas = document.createElement("canvas");
    worldCanvas.width = ww;
    worldCanvas.height = wh;
    worldKey = key;
    const c = worldCanvas.getContext("2d");

    for (let y = 0; y < G.world.length; y++) {
      for (let x = 0; x < G.world[0].length; x++) {
        drawGroundTile(c, x, y);
      }
    }
    for (let y = 0; y < G.world.length; y++) {
      for (let x = 0; x < G.world[0].length; x++) {
        drawTileDecor(c, x, y);
      }
    }
    return true;
  }

  function shade(color, amt) {
    // amt < 0 darkens, > 0 lightens; color is #rrggbb
    const n = parseInt(color.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    r = Math.max(0, Math.min(255, r + amt));
    g = Math.max(0, Math.min(255, g + amt));
    b = Math.max(0, Math.min(255, b + amt));
    return "rgb(" + r + "," + g + "," + b + ")";
  }

  function drawGroundTile(c, x, y) {
    const t = G.world[y][x];
    const base = tileDef(t).color;
    const px = x * TS, py = y * TS;
    const n = hash2(x, y);

    c.fillStyle = base;
    c.fillRect(px, py, TS, TS);

    // Checker-ish mottling so flat terrain does not look like one big sheet
    c.fillStyle = shade(base, t === TILE.WATER ? 12 : 10);
    if (n < 0.5) c.fillRect(px, py, TS / 2, TS / 2);
    if (n >= 0.5) c.fillRect(px + TS / 2, py + TS / 2, TS / 2, TS / 2);

    if (t === TILE.ROAD || t === TILE.BRIDGE) {
      c.fillStyle = shade(base, 18);
      for (let i = 0; i < 5; i++) {
        const rx = px + ((hash2(x * 3 + i, y) * (TS - 6)) | 0);
        const ry = py + ((hash2(x, y * 5 + i) * (TS - 6)) | 0);
        c.fillRect(rx, ry, 4, 3);
      }
    }

    if (t === TILE.GRASS || t === TILE.FOREST || t === TILE.ROAD) {
      c.fillStyle = shade(base, 22);
      for (let i = 0; i < 3; i++) {
        const rx = px + 4 + ((hash2(x + i * 11, y + 7) * (TS - 8)) | 0);
        const ry = py + 4 + ((hash2(x + 3, y + i * 13) * (TS - 8)) | 0);
        c.fillRect(rx, ry, 2, 4);
      }
    }
  }

  function drawTileDecor(c, x, y) {
    const t = G.world[y][x];
    const px = x * TS, py = y * TS;
    const cx = px + TS / 2, cy = py + TS / 2;
    const n = hash2(x + 17, y + 29);

    if (t === TILE.WATER) {
      c.strokeStyle = "rgba(150,200,255,0.35)";
      c.lineWidth = 2;
      for (let i = 0; i < 2; i++) {
        const wy = py + 12 + i * 20 + n * 8;
        c.beginPath();
        c.moveTo(px + 6, wy);
        c.quadraticCurveTo(px + TS / 2, wy - 5, px + TS - 6, wy);
        c.stroke();
      }
      return;
    }

    if (t === TILE.FOREST) {
      c.fillStyle = "rgba(0,0,0,0.25)";
      c.beginPath();
      c.ellipse(cx, py + TS - 8, TS * 0.3, 5, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#4a3020";
      c.fillRect(cx - 3, cy + 4, 6, 14);
      c.fillStyle = "#24602a";
      c.beginPath();
      c.arc(cx, cy - 4, 15, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#2f7a35";
      c.beginPath();
      c.arc(cx - 5, cy - 9, 9, 0, Math.PI * 2);
      c.fill();
      return;
    }

    if (t === TILE.MOUNTAIN) {
      c.fillStyle = "#4a3a2c";
      c.beginPath();
      c.moveTo(px + 2, py + TS - 2);
      c.lineTo(cx, py + 6);
      c.lineTo(px + TS - 2, py + TS - 2);
      c.closePath();
      c.fill();
      c.fillStyle = "#6e5a46";
      c.beginPath();
      c.moveTo(px + 10, py + TS - 2);
      c.lineTo(cx - 2, py + 12);
      c.lineTo(px + TS - 14, py + TS - 2);
      c.closePath();
      c.fill();
      c.fillStyle = "#c9c2d4";
      c.beginPath();
      c.moveTo(cx - 7, py + 16);
      c.lineTo(cx, py + 6);
      c.lineTo(cx + 7, py + 16);
      c.closePath();
      c.fill();
      return;
    }

    if (t === TILE.TOWN) {
      // Houses, one per tile, with lit windows
      c.fillStyle = "rgba(0,0,0,0.25)";
      c.fillRect(px + 7, py + TS - 10, TS - 14, 5);
      c.fillStyle = "#a5764d";
      c.fillRect(px + 9, cy - 4, TS - 18, TS / 2 - 4);
      c.fillStyle = "#c98a5a";
      c.beginPath();
      c.moveTo(px + 6, cy - 2);
      c.lineTo(cx, py + 7);
      c.lineTo(px + TS - 6, cy - 2);
      c.closePath();
      c.fill();
      c.fillStyle = "#3a2a1a";
      c.fillRect(cx - 4, cy + 8, 8, 10);
      c.fillStyle = "#ffd44d";
      c.fillRect(px + 13, cy + 2, 5, 5);
      c.fillRect(px + TS - 18, cy + 2, 5, 5);
      return;
    }

    if (t === TILE.CASTLE) {
      c.fillStyle = "#554a5e";
      c.fillRect(px + 4, py + 6, TS - 8, TS - 10);
      c.fillStyle = "#6f6280";
      c.fillRect(px + 6, py + 10, TS - 12, TS - 18);
      // crenellations
      c.fillStyle = "#554a5e";
      for (let i = 0; i < 3; i++) c.fillRect(px + 6 + i * 14, py + 2, 8, 6);
      // gate
      c.fillStyle = "#241c2e";
      c.beginPath();
      c.moveTo(cx - 7, py + TS - 4);
      c.lineTo(cx - 7, cy + 4);
      c.arc(cx, cy + 4, 7, Math.PI, 0);
      c.lineTo(cx + 7, py + TS - 4);
      c.closePath();
      c.fill();
      // banner
      c.fillStyle = "#c0404d";
      c.fillRect(px + TS - 14, py + 12, 6, 14);
      return;
    }

    if (t === TILE.CAVE) {
      c.fillStyle = "#2a2018";
      c.beginPath();
      c.arc(cx, cy + 6, TS * 0.38, Math.PI, 0);
      c.fill();
      c.fillStyle = "#0d0a10";
      c.beginPath();
      c.arc(cx, cy + 8, TS * 0.26, Math.PI, 0);
      c.fill();
      c.fillRect(cx - TS * 0.26, cy + 8, TS * 0.52, 10);
      c.fillStyle = "#4a3a2a";
      c.fillRect(px + 4, py + 4, 6, 6);
      c.fillRect(px + TS - 10, py + 8, 5, 5);
      return;
    }

    if (t === TILE.BRIDGE) {
      c.strokeStyle = "rgba(0,0,0,0.3)";
      c.lineWidth = 2;
      for (let i = 1; i < 4; i++) {
        c.beginPath();
        c.moveTo(px, py + i * (TS / 4));
        c.lineTo(px + TS, py + i * (TS / 4));
        c.stroke();
      }
      c.fillStyle = "#7a6a48";
      c.fillRect(px, py, TS, 4);
      c.fillRect(px, py + TS - 4, TS, 4);
      return;
    }

    if (t === TILE.ROAD && n > 0.72) {
      c.fillStyle = "#78664c";
      c.beginPath();
      c.ellipse(cx, cy, 5, 4, 0, 0, Math.PI * 2);
      c.fill();
    }
  }

  // ---------- Overworld ----------

  function drawWorld() {
    if (!ensureWorldCache()) return;

    const sx = Math.max(0, Math.min(G.cameraX, worldCanvas.width - W));
    const sy = Math.max(0, Math.min(G.cameraY, worldCanvas.height - H));
    ctx.drawImage(worldCanvas, sx, sy, W, H, 0, 0, W, H);
  }

  const TUNIC_BY_ARMOR = ["#4dd8ff", "#a8763e", "#8fa3bd", "#dfe9f7"];
  const BLADE_BY_WEAPON = ["#8a6a3a", "#cfd6e2", "#e8eef8", "#ff8a3d"];
  const BLADE_LEN = [13, 16, 19, 22];

  function drawHero(x, y, scale) {
    // x,y = feet position; scale 1 is an overworld-sized hero
    const bob = Math.sin(G.t * 11) * 1.5 * scale;
    const s = scale;
    const p = G.player || {};
    const tiers = p.tiers || { weapon: 0, armor: 0 };
    const wt = Math.min(3, tiers.weapon || 0);
    const at = Math.min(3, tiers.armor || 0);

    ctx.save();
    ctx.translate(x, y);

    // shadow
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.ellipse(0, 0, 11 * s, 4.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, bob);

    // legs
    ctx.fillStyle = "#3a2f4a";
    ctx.fillRect(-7 * s, -9 * s, 5 * s, 9 * s);
    ctx.fillRect(2 * s, -9 * s, 5 * s, 9 * s);

    // tunic (colour shows the armour tier)
    ctx.fillStyle = TUNIC_BY_ARMOR[at];
    ctx.fillRect(-9 * s, -24 * s, 18 * s, 16 * s);
    ctx.fillStyle = shade(TUNIC_BY_ARMOR[at], -32);
    ctx.fillRect(-9 * s, -12 * s, 18 * s, 4 * s);
    if (at >= 2) {                      // pauldrons once the steel is real
      ctx.fillStyle = shade(TUNIC_BY_ARMOR[at], -18);
      ctx.fillRect(-12 * s, -24 * s, 4 * s, 5 * s);
      ctx.fillRect(8 * s, -24 * s, 4 * s, 5 * s);
    }
    if (at === 3) {                     // mirror mail catches the light
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.fillRect(-6 * s, -22 * s, 2 * s, 10 * s);
    }

    // arms
    ctx.fillStyle = "#e8c9a0";
    ctx.fillRect(-12 * s, -22 * s, 3.5 * s, 10 * s);
    ctx.fillRect(8.5 * s, -22 * s, 3.5 * s, 10 * s);

    // head
    ctx.fillStyle = "#e8c9a0";
    ctx.fillRect(-7 * s, -35 * s, 14 * s, 12 * s);
    ctx.fillStyle = "#c8863a";
    ctx.fillRect(-8 * s, -37 * s, 16 * s, 6 * s);

    // face by direction
    const dir = G.player ? G.player.dir : "down";
    ctx.fillStyle = "#241c2e";
    if (dir !== "up") {
      const ex = dir === "left" ? -3 : dir === "right" ? 3 : 0;
      ctx.fillRect((-4 + ex) * s, -29 * s, 2.5 * s, 2.5 * s);
      ctx.fillRect((1.5 + ex) * s, -29 * s, 2.5 * s, 2.5 * s);
    }

    // sword (blade grows and changes metal with the tier)
    const bl = BLADE_LEN[wt];
    ctx.fillStyle = "#ffd44d";
    ctx.fillRect(9.5 * s, -28 * s, 5.5 * s, 2.5 * s);
    if (wt === 3) {
      ctx.fillStyle = "rgba(255,122,58,0.25)";
      ctx.fillRect(9.5 * s, (-29 - bl) * s, 6 * s, (bl + 2) * s);
    }
    ctx.fillStyle = BLADE_BY_WEAPON[wt];
    ctx.fillRect(11 * s, (-29 - bl) * s, 2.5 * s, bl * s);
    ctx.fillStyle = "#3a2f24";
    ctx.fillRect(11 * s, -29 * s, 2.5 * s, 4 * s);

    ctx.restore();
  }

  function drawPlayer() {
    if (!G.player) return;
    const x = G.player.x - G.cameraX;
    const y = G.player.y - G.cameraY + TS * 0.36;
    drawHero(x, y, 1.05);
  }

  // ---------- Combat ----------

  function drawMonsterSprite(x, y, r, color, shape, t, wob) {
    const light = shade(color, 30);
    const dark = shade(color, -35);
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.ellipse(0, r * 1.02, r * 0.85, r * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();

    const eyes = (ex, ey, er, dx) => {
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(-dx, ey, er, 0, Math.PI * 2);
      ctx.arc(dx, ey, er, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#1a1020";
      ctx.beginPath();
      ctx.arc(-dx, ey + er * 0.25, er * 0.45, 0, Math.PI * 2);
      ctx.arc(dx, ey + er * 0.25, er * 0.45, 0, Math.PI * 2);
      ctx.fill();
    };

    switch (shape) {
      case "blob": {
        const sq = 1 + Math.sin(t * 4) * 0.07;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(0, r * (1 - sq * 0.35) * 0.2, r * 0.95, r * sq * 0.85, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = light;
        ctx.beginPath();
        ctx.ellipse(-r * 0.3, -r * 0.35, r * 0.25, r * 0.18, -0.4, 0, Math.PI * 2);
        ctx.fill();
        eyes(0, -r * 0.1, r * 0.16, r * 0.28);
        break;
      }
      case "goblin": {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(0, r * 0.35, r * 0.6, r * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, -r * 0.4, r * 0.48, 0, Math.PI * 2);
        ctx.fill();
        // ears
        ctx.beginPath();
        ctx.moveTo(-r * 0.42, -r * 0.5);
        ctx.lineTo(-r * 0.95, -r * 0.8);
        ctx.lineTo(-r * 0.4, -r * 0.22);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(r * 0.42, -r * 0.5);
        ctx.lineTo(r * 0.95, -r * 0.8);
        ctx.lineTo(r * 0.4, -r * 0.22);
        ctx.closePath();
        ctx.fill();
        eyes(0, -r * 0.42, r * 0.13, r * 0.2);
        ctx.strokeStyle = dark;
        ctx.lineWidth = r * 0.09;
        ctx.beginPath();
        ctx.moveTo(-r * 0.2, -r * 0.14);
        ctx.lineTo(r * 0.2, -r * 0.14);
        ctx.stroke();
        break;
      }
      case "skull": {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(0, -r * 0.2, r * 0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(-r * 0.34, r * 0.1, r * 0.68, r * 0.45);
        ctx.fillStyle = "#1a1020";
        ctx.beginPath();
        ctx.arc(-r * 0.26, -r * 0.24, r * 0.17, 0, Math.PI * 2);
        ctx.arc(r * 0.26, -r * 0.24, r * 0.17, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(-r * 0.06, -r * 0.05, r * 0.12, r * 0.22);
        for (let i = -2; i <= 2; i++) {
          ctx.fillRect(i * r * 0.16 - r * 0.03, r * 0.3, r * 0.06, r * 0.25);
        }
        break;
      }
      case "brute": {
        ctx.fillStyle = dark;
        ctx.fillRect(-r * 0.9, -r * 0.1, r * 0.28, r * 0.9);
        ctx.fillRect(r * 0.62, -r * 0.1, r * 0.28, r * 0.9);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(0, r * 0.2, r * 0.72, r * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, -r * 0.55, r * 0.42, 0, Math.PI * 2);
        ctx.fill();
        eyes(0, -r * 0.58, r * 0.11, r * 0.18);
        // tusks
        ctx.fillStyle = "#f0ead8";
        ctx.beginPath();
        ctx.moveTo(-r * 0.28, -r * 0.28);
        ctx.lineTo(-r * 0.16, -r * 0.55);
        ctx.lineTo(-r * 0.1, -r * 0.26);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(r * 0.28, -r * 0.28);
        ctx.lineTo(r * 0.16, -r * 0.55);
        ctx.lineTo(r * 0.1, -r * 0.26);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case "beast": {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(0, r * 0.25, r * 0.85, r * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(r * 0.6, -r * 0.25, r * 0.38, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(r * 0.42, -r * 0.55);
        ctx.lineTo(r * 0.34, -r * 0.95);
        ctx.lineTo(r * 0.66, -r * 0.6);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-r * 0.8, r * 0.1);
        ctx.lineTo(-r * 1.15, -r * 0.35);
        ctx.lineTo(-r * 0.6, -r * 0.05);
        ctx.closePath();
        ctx.fill();
        eyes(0, 0, r * 0.1, r * 0.16);
        ctx.fillStyle = "#fff";
        for (let i = 0; i < 4; i++) ctx.fillRect(-r * 0.5 + i * r * 0.24, r * 0.45, r * 0.1, r * 0.3);
        break;
      }
      case "spider": {
        ctx.strokeStyle = dark;
        ctx.lineWidth = r * 0.1;
        for (let i = 0; i < 4; i++) {
          const a = -0.9 + i * 0.5 + Math.sin(t * 5 + i) * 0.08;
          for (const sgn of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(sgn * r * Math.cos(a) * 1.1, r * Math.sin(a) - r * 0.1);
            ctx.lineTo(sgn * r * Math.cos(a) * 1.25, r * 0.75);
            ctx.stroke();
          }
        }
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(0, r * 0.05, r * 0.55, r * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = light;
        ctx.beginPath();
        ctx.arc(0, -r * 0.4, r * 0.28, 0, Math.PI * 2);
        ctx.fill();
        eyes(0, -r * 0.42, r * 0.09, r * 0.13);
        break;
      }
      case "chest": {
        ctx.fillStyle = "#8a5a2a";
        ctx.fillRect(-r * 0.85, -r * 0.2, r * 1.7, r * 0.95);
        ctx.fillStyle = "#b07a3a";
        ctx.fillRect(-r * 0.9, -r * 0.75, r * 1.8, r * 0.55);
        ctx.fillStyle = "#ffd44d";
        ctx.fillRect(-r * 0.9, -r * 0.25, r * 1.8, r * 0.14);
        ctx.fillRect(-r * 0.1, -r * 0.3, r * 0.2, r * 0.4);
        ctx.fillStyle = "#2a1408";
        ctx.beginPath();
        ctx.arc(-r * 0.4, r * 0.25, r * 0.12, 0, Math.PI * 2);
        ctx.arc(r * 0.4, r * 0.25, r * 0.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff";
        for (let i = -2; i <= 2; i++) ctx.fillRect(i * r * 0.22 - r * 0.04, r * 0.45, r * 0.08, r * 0.18);
        break;
      }
      case "ghost": {
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(0, -r * 0.15, r * 0.6, Math.PI, 0);
        const fl = Math.sin(t * 4) * r * 0.12;
        ctx.lineTo(r * 0.6, r * 0.55 + fl);
        for (let i = 2; i >= -2; i--) {
          ctx.lineTo(i * r * 0.24, r * 0.35 - (i % 2 ? 0.18 : 0) * r + fl);
        }
        ctx.lineTo(-r * 0.6, r * 0.55 + fl);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
        eyes(0, -r * 0.2, r * 0.13, r * 0.22);
        break;
      }
      case "imp": {
        ctx.fillStyle = dark;
        ctx.beginPath();
        ctx.moveTo(-r * 0.5, -r * 0.1);
        ctx.lineTo(-r * 1.15, -r * 0.6);
        ctx.lineTo(-r * 0.45, -r * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(r * 0.5, -r * 0.1);
        ctx.lineTo(r * 1.15, -r * 0.6);
        ctx.lineTo(r * 0.45, -r * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(0, r * 0.25, r * 0.45, r * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, -r * 0.35, r * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-r * 0.3, -r * 0.62);
        ctx.lineTo(-r * 0.4, -r * 1.0);
        ctx.lineTo(-r * 0.12, -r * 0.66);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(r * 0.3, -r * 0.62);
        ctx.lineTo(r * 0.4, -r * 1.0);
        ctx.lineTo(r * 0.12, -r * 0.66);
        ctx.closePath();
        ctx.fill();
        eyes(0, -r * 0.36, r * 0.12, r * 0.18);
        break;
      }
      case "dragon":
      default: {
        // wings
        ctx.fillStyle = dark;
        for (const sgn of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(sgn * r * 0.3, -r * 0.3);
          ctx.lineTo(sgn * r * 1.35, -r * 0.95 + Math.sin(t * 3) * r * 0.12);
          ctx.lineTo(sgn * r * 1.15, -r * 0.2);
          ctx.lineTo(sgn * r * 1.3, r * 0.25);
          ctx.lineTo(sgn * r * 0.35, r * 0.15);
          ctx.closePath();
          ctx.fill();
        }
        // body + tail
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(0, r * 0.3, r * 0.62, r * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(r * 0.4, r * 0.5);
        ctx.quadraticCurveTo(r * 1.2, r * 0.9, r * 1.35, r * 0.3);
        ctx.lineTo(r * 1.05, r * 0.42);
        ctx.quadraticCurveTo(r * 0.9, r * 0.72, r * 0.35, r * 0.68);
        ctx.closePath();
        ctx.fill();
        // neck + head
        ctx.beginPath();
        ctx.moveTo(-r * 0.2, r * 0.05);
        ctx.quadraticCurveTo(-r * 0.55, -r * 0.5, -r * 0.2, -r * 0.8);
        ctx.lineTo(r * 0.42, -r * 0.72);
        ctx.quadraticCurveTo(r * 0.6, -r * 0.45, r * 0.2, -0.02 * r);
        ctx.closePath();
        ctx.fill();
        // horns
        ctx.fillStyle = "#f0ead8";
        ctx.beginPath();
        ctx.moveTo(-r * 0.28, -r * 0.8);
        ctx.lineTo(-r * 0.42, -r * 1.12);
        ctx.lineTo(-r * 0.1, -r * 0.84);
        ctx.closePath();
        ctx.fill();
        // eye + jaw fire
        ctx.fillStyle = "#ffd44d";
        ctx.beginPath();
        ctx.arc(r * 0.16, -r * 0.68, r * 0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ff8a3a";
        ctx.beginPath();
        ctx.moveTo(r * 0.44, -r * 0.6);
        ctx.lineTo(r * 0.95, -r * 0.52);
        ctx.lineTo(r * 0.44, -r * 0.42);
        ctx.closePath();
        ctx.fill();
        // belly
        ctx.fillStyle = light;
        ctx.beginPath();
        ctx.ellipse(0, r * 0.4, r * 0.34, r * 0.34, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
    }
    ctx.restore();
  }

  function drawCombat() {
    if (!G.combat) return;
    const c = G.combat;
    const m = c.monster;

    // Arena backdrop
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, "#140b22");
    grad.addColorStop(0.55, "#241436");
    grad.addColorStop(1, "#0e0816");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "rgba(255,255,255,0.05)";
    for (let i = 0; i < 40; i++) {
      const sx = (hash2(i, 7) * W) | 0;
      const sy = (hash2(i, 13) * H * 0.45) | 0;
      ctx.fillRect(sx, sy, 2, 2);
    }

    // Ground line — kept high so the DOM action panel never covers the fighters
    const groundY = H * 0.55;
    ctx.fillStyle = "rgba(157,77,255,0.18)";
    ctx.fillRect(0, groundY, W, 3);
    ctx.fillStyle = "rgba(157,77,255,0.06)";
    ctx.fillRect(0, groundY + 3, W, H - groundY - 3);

    const heroX = W * 0.18;
    const monX = W * 0.82;

    // Hero
    ctx.save();
    if (c.hurtHero > 0) {
      ctx.globalAlpha = 1 - c.hurtHero * 0.5;
      drawHero(heroX + Math.sin(G.t * 60) * 5 * c.hurtHero, groundY, 2.4);
    } else {
      drawHero(heroX, groundY, 2.4);
    }
    ctx.restore();

    // Monster
    const r = c.boss ? 95 : 66;
    ctx.save();
    if (m && m.hp > 0) {
      if (c.hurtMonster > 0) {
        ctx.globalAlpha = 1 - c.hurtMonster * 0.45;
        drawMonsterSprite(monX + Math.sin(G.t * 60) * 6 * c.hurtMonster, groundY - r, r, m.color, m.shape, G.t, c.hurtMonster);
      } else {
        drawMonsterSprite(monX, groundY - r, r, m.color, m.shape, G.t, 0);
      }
    } else if (m) {
      ctx.globalAlpha = 0.18;
      drawMonsterSprite(monX, groundY - r, r, m.color, m.shape, G.t, 0);
    }
    ctx.restore();

    // Floating combat numbers — kept clear of the name plates below them
    if (c.popups && c.popups.length) {
      ctx.textAlign = "center";
      for (const p of c.popups) {
        const bx = p.who === "hero" ? heroX : monX;
        const by = groundY - (p.who === "hero" ? 136 : r * 2 + 46) - (1 - p.life) * 28;
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.7));
        ctx.font = "700 " + (p.text.length > 4 ? 16 : 24) + "px " + FONT;
        ctx.fillStyle = "rgba(0,0,0,0.6)";
        ctx.fillText(p.text, bx + 2, by + 2);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, bx, by);
      }
      ctx.globalAlpha = 1;
    }

    // Name plates above each fighter (HP bars live in the DOM panel)
    ctx.textAlign = "center";
    ctx.font = "bold 15px " + FONT;
    ctx.fillStyle = "#4dd8ff";
    ctx.fillText("HERO Lv." + G.player.level, heroX, groundY - 96);
    if (m) {
      ctx.font = "bold 16px " + FONT;
      ctx.fillStyle = c.boss ? "#ff5d4d" : "#ffd44d";
      ctx.fillText((c.boss ? "\u2605 " : "") + m.name.toUpperCase(), monX, groundY - r * 2 - 10);
    }

    // Turn banner
    ctx.font = "bold 14px " + FONT;
    ctx.fillStyle = "#8b83a8";
    const banner =
      c.turn === "player" ? "YOUR MOVE \u2014 SPACE ATTACK \u00b7 F FLEE"
      : c.turn === "monster" ? m.name.toUpperCase() + " MOVES..."
      : c.result === "lose" ? "DEFEAT..."
      : c.result === "fled" ? "YOU ESCAPE"
      : "VICTORY";
    ctx.fillText(banner, W / 2, 70);
  }

  // ---------- Minimap / effects ----------

  let minimapBase = null;
  let minimapKey = null;

  // Terrain, towns and the keep never change — paint them once per world
  function ensureMinimapBase() {
    const worldW = G.world[0].length;
    const worldH = G.world.length;
    const key = G.seed + ":" + worldW + "x" + worldH;
    if (minimapBase && minimapKey === key) return;

    const cw = minimapCanvas.width, ch = minimapCanvas.height;
    const sx = cw / worldW, sy = ch / worldH;
    minimapBase = document.createElement("canvas");
    minimapBase.width = cw;
    minimapBase.height = ch;
    minimapKey = key;
    const m = minimapBase.getContext("2d");

    m.fillStyle = "#12081c";
    m.fillRect(0, 0, cw, ch);

    for (let y = 0; y < worldH; y++) {
      for (let x = 0; x < worldW; x++) {
        m.fillStyle = tileDef(G.world[y][x]).color;
        m.fillRect(x * sx, y * sy, sx + 0.6, sy + 0.6);
      }
    }

    // Towns and the castle stay readable
    for (const t of TOWNS) {
      m.fillStyle = "#ffd44d";
      m.fillRect((t.x - 1) * sx, (t.y - 1) * sy, sx * 3, sy * 3);
    }
    m.fillStyle = "#ff5d4d";
    m.fillRect((CASTLE.x - 1) * sx, (CASTLE.y - 1) * sy, sx * 3, sy * 3);
  }

  function drawMinimap() {
    if (!minimapCtx || !G.world) return;

    const worldW = G.world[0].length;
    const worldH = G.world.length;
    const cw = minimapCanvas.width, ch = minimapCanvas.height;
    const sx = cw / worldW, sy = ch / worldH;

    ensureMinimapBase();
    minimapCtx.clearRect(0, 0, cw, ch);
    minimapCtx.drawImage(minimapBase, 0, 0);

    if (G.castleCleared) {
      minimapCtx.fillStyle = "#12081c";
      minimapCtx.fillRect((CASTLE.x - 1) * sx, (CASTLE.y - 1) * sy, sx * 3, sy * 3);
      minimapCtx.fillStyle = "#4dff6a";
      minimapCtx.fillRect((CASTLE.x - 0.6) * sx, (CASTLE.y - 0.6) * sy, sx * 2.2, sy * 2.2);
    }

    if (G.player) {
      const px = (G.player.x / TS / worldW) * cw;
      const py = (G.player.y / TS / worldH) * ch;
      minimapCtx.fillStyle = "#4dd8ff";
      minimapCtx.beginPath();
      minimapCtx.arc(px, py, 2.6, 0, Math.PI * 2);
      minimapCtx.fill();

      const vw = (W / TS / worldW) * cw;
      const vh = (H / TS / worldH) * ch;
      minimapCtx.strokeStyle = "rgba(255,255,255,0.5)";
      minimapCtx.lineWidth = 1;
      minimapCtx.strokeRect((G.cameraX / TS / worldW) * cw, (G.cameraY / TS / worldH) * ch, vw, vh);
    }
  }

  function drawEffects() {
    if (G.encounterFlash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, G.encounterFlash);
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    for (const p of G.popups) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.t / 0.6));
      ctx.font = "bold 16px " + FONT;
      ctx.textAlign = "center";
      ctx.fillStyle = p.color || "#fff";
      ctx.fillText(p.text, p.x, p.y);
      ctx.restore();
    }

    if (G.shake > 0) {
      ctx.fillStyle = "rgba(255,93,77," + (G.shake * 0.25) + ")";
      ctx.fillRect(0, 0, W, H);
    }

    // Vignette keeps the play area readable against the HUD
    const v = ctx.createLinearGradient(0, 0, 0, H);
    v.addColorStop(0, "rgba(0,0,0,0.35)");
    v.addColorStop(0.15, "rgba(0,0,0,0)");
    v.addColorStop(0.85, "rgba(0,0,0,0)");
    v.addColorStop(1, "rgba(0,0,0,0.35)");
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
  }

  function draw() {
    if (!ctx) return;

    ctx.fillStyle = "#0a080c";
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    if (G.shake > 0) {
      ctx.translate(Math.sin(G.t * 55) * G.shake * 5, Math.cos(G.t * 47) * G.shake * 4);
    }

    if (G.state === "combat") drawCombat();
    else {
      drawWorld();
      drawPlayer();
    }

    drawEffects();
    ctx.restore();

    drawMinimap();
  }

  return { init, draw };
})();
