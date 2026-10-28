// NEON BOMBER - game19
// All canvas drawing — reads shared state, no game logic

const Render = (() => {
  let canvas = null;
  let ctx = null;

  const C = CFG.CELL;
  const BX = CFG.BOARD_X, BY = CFG.BOARD_Y;
  const BW = CFG.COLS * C, BH = CFG.ROWS * C;
  const FONT = "'Segoe UI', Arial, sans-serif";

  function rr(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.lineTo(x + w - r, y);
    c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r);
    c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r);
    c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }

  function init() {
    canvas = document.getElementById("game-canvas");
    canvas.width = CFG.W;
    canvas.height = CFG.H;
    ctx = canvas.getContext("2d");
  }

  function cellX(x) { return BX + x * C + C / 2; }
  function cellY(y) { return BY + y * C + C / 2; }

  function drawBg(t) {
    ctx.fillStyle = "#05060f";
    ctx.fillRect(0, 0, CFG.W, CFG.H);

    const grd = ctx.createRadialGradient(CFG.W / 2, CFG.H / 2, 60, CFG.W / 2, CFG.H / 2, 620);
    grd.addColorStop(0, "rgba(157, 77, 255, 0.10)");
    grd.addColorStop(1, "rgba(5, 6, 15, 0)");
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, CFG.W, CFG.H);

    ctx.save();
    ctx.globalAlpha = 0.05;
    ctx.strokeStyle = "#9d4dff";
    ctx.lineWidth = 1;
    for (let x = 0; x <= CFG.W; x += C) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, CFG.H); ctx.stroke();
    }
    for (let y = 0; y <= CFG.H; y += C) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(CFG.W, y); ctx.stroke();
    }
    ctx.restore();
  }

  function panel(x, y, w, h, label) {
    ctx.save();
    rr(ctx, x, y, w, h, 10);
    ctx.fillStyle = "rgba(10, 14, 30, 0.55)";
    ctx.fill();
    ctx.strokeStyle = "rgba(157, 77, 255, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#8b83a8";
    ctx.font = "bold 11px " + FONT;
    ctx.textAlign = "left";
    ctx.fillText(label, x + 12, y + 19);
    ctx.restore();
  }

  function statRow(x, y, label, value, color) {
    ctx.save();
    ctx.font = "bold 11px " + FONT;
    ctx.textAlign = "left";
    ctx.fillStyle = "#8b83a8";
    ctx.fillText(label, x, y);
    ctx.textAlign = "right";
    ctx.fillStyle = color;
    ctx.fillText(value, x + 128, y);
    ctx.restore();
  }

  function pips(x, y, n, max, color) {
    ctx.save();
    for (let i = 0; i < max; i++) {
      ctx.fillStyle = i < n ? color : "rgba(255,255,255,0.08)";
      if (i < n) {
        ctx.shadowColor = color;
        ctx.shadowBlur = 6;
      } else {
        ctx.shadowBlur = 0;
      }
      rr(ctx, x + i * 15, y, 11, 7, 3);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPanels(t) {
    if (G.mode === "versus") drawVersusPanels(t);
    else drawSoloPanels(t);
  }

  function drawLoadout(x, y, w, h, p, label) {
    panel(x, y, w, h, label);
    statRow(x + 12, y + 14, "BOMBS", String(p.bombs), "#ffd44d");
    pips(x + 12, y + 20, p.bombs, CFG.MAX_BOMBS, "#ffd44d");
    statRow(x + 12, y + 68, "FIRE", String(p.fire), "#ff9d40");
    pips(x + 12, y + 74, p.fire, CFG.MAX_FIRE, "#ff9d40");
    statRow(x + 12, y + 122, "SPEED", p.speed.toFixed(2) + "x", "#3dff8f");
    statRow(x + 12, y + 152, "SHIELD", p.shield > 0 ? Math.ceil(p.shield) + "S" : "—", "#4dd8ff");
    statRow(x + 12, y + 182, "WINS", String(p.wins), p.color);
  }

  function drawVersusPanels(t) {
    const p1 = players[0], p2 = players[1];
    if (p1) drawLoadout(16, BY, 152, 250, p1, "P1 · WASD");
    if (p2) drawLoadout(792, BY, 152, 250, p2, "P2 · ARROWS");

    ctx.save();
    ctx.font = "bold 11px " + FONT;
    ctx.textAlign = "left";
    ctx.fillStyle = "#8b83a8";
    ctx.fillText("FIRST TO " + CFG.VERSUS_WINS, 28, 330);
    ctx.fillText("BOMB: SPACE", 28, 352);
    ctx.fillText("BOMB: ENTER", 804, 352);

    ctx.fillText("HOSTILES", 28, 400);
    ctx.fillStyle = "#ff4d88";
    ctx.font = "bold 22px " + FONT;
    ctx.fillText(String(enemies.filter((e) => e.alive).length), 28, 426);

    ctx.fillStyle = "#8b83a8";
    ctx.font = "bold 11px " + FONT;
    ctx.fillText("CRATES", 804, 400);
    ctx.fillStyle = "#e8e4f2";
    ctx.font = "bold 22px " + FONT;
    ctx.fillText(String(G.crates), 804, 426);

    ctx.fillStyle = "#4a4266";
    ctx.font = "10px " + FONT;
    ctx.fillText("BLAST THE OTHER", 28, 470);
    ctx.fillText("BOMBER, DODGE", 28, 484);
    ctx.fillText("THE HOSTILES", 28, 498);
    ctx.fillText("LAST ONE STANDING", 804, 470);
    ctx.fillText("TAKES THE ROUND", 804, 484);
    ctx.restore();
  }

  function drawSoloPanels(t) {
    const L = GRIDS[G.gridIdx];

    // ---- left: loadout ----
    panel(16, BY, 152, BH, "LOADOUT");
    statRow(28, 62, "BOMBS", String(players[0].bombs), "#ffd44d");
    pips(28, 68, players[0].bombs, CFG.MAX_BOMBS, "#ffd44d");
    statRow(28, 116, "FIRE", String(players[0].fire), "#ff9d40");
    pips(28, 122, players[0].fire, CFG.MAX_FIRE, "#ff9d40");
    statRow(28, 170, "SPEED", players[0].speed.toFixed(2) + "x", "#3dff8f");
    statRow(28, 200, "SHIELD", players[0].shield > 0 ? Math.ceil(players[0].shield) + "S" : "—", "#4dd8ff");

    ctx.save();
    ctx.font = "bold 11px " + FONT;
    ctx.textAlign = "left";
    ctx.fillStyle = "#8b83a8";
    ctx.fillText("BEST CHAIN", 28, 250);
    ctx.fillStyle = "#9d4dff";
    ctx.font = "bold 22px " + FONT;
    ctx.fillText("x" + G.bestChain, 28, 276);

    ctx.fillStyle = "#8b83a8";
    ctx.font = "bold 11px " + FONT;
    ctx.fillText("CRATES", 28, 320);
    ctx.fillStyle = "#e8e4f2";
    ctx.font = "bold 22px " + FONT;
    ctx.fillText(String(G.crates), 28, 346);

    ctx.fillStyle = "#4a4266";
    ctx.font = "10px " + FONT;
    ctx.fillText("SPACE / X", 28, 470);
    ctx.fillText("PLANT BOMB", 28, 484);
    ctx.fillText("WASD / ARROWS", 28, 504);
    ctx.fillText("MOVE", 28, 518);
    ctx.restore();

    // ---- right: grid info ----
    panel(792, BY, 152, BH, "GRID " + (G.gridIdx + 1) + " / " + GRIDS.length);
    ctx.save();
    ctx.font = "bold 12px " + FONT;
    ctx.textAlign = "left";
    ctx.fillStyle = "#4dd8ff";
    ctx.fillText(L.name, 804, 62);

    const alive = enemies.filter((e) => e.alive).length;
    statRow(804, 100, "ENEMIES", String(alive), alive ? "#ff4d88" : "#3dff8f");
    statRow(804, 130, "TIME", Math.floor(G.elapsed) + "S", "#e8e4f2");
    statRow(804, 160, "PAR", L.par + "S", "#8b83a8");

    const state = !portal ? "—" : portal.open ? "OPEN" : portal.revealed ? "FOUND" : "HIDDEN";
    const pcol = !portal ? "#8b83a8" : portal.open ? "#3dff8f" : portal.revealed ? "#ffd44d" : "#8b83a8";
    statRow(804, 200, "EXIT", state, pcol);

    if (boss && !boss.dead) {
      ctx.fillStyle = "#ff4d88";
      ctx.font = "bold 11px " + FONT;
      ctx.fillText("CORE WARDEN", 804, 250);
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      rr(ctx, 804, 258, 128, 10, 5);
      ctx.fill();
      const f = Math.max(0, boss.hp / boss.maxHp);
      if (f > 0.004) {
        ctx.fillStyle = "#ff4d88";
        ctx.shadowColor = "#ff4d88";
        ctx.shadowBlur = 8;
        rr(ctx, 804, 258, Math.max(6, 128 * f), 10, 5);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }

    ctx.fillStyle = "#4a4266";
    ctx.font = "10px " + FONT;
    ctx.fillText("BLAST THE CRATES", 804, 470);
    ctx.fillText("FIND THE EXIT", 804, 484);
    ctx.fillText("CLEAR THE HOSTILES", 804, 498);
    ctx.fillText("THEN STEP THROUGH", 804, 512);
    ctx.restore();
    }

  function drawFloor(t) {
    ctx.save();
    ctx.fillStyle = "#080a18";
    ctx.fillRect(BX, BY, BW, BH);
    for (let y = 0; y < CFG.ROWS; y++) {
      for (let x = 0; x < CFG.COLS; x++) {
        if ((x + y) % 2) continue;
        ctx.fillStyle = "rgba(157, 77, 255, 0.045)";
        ctx.fillRect(BX + x * C, BY + y * C, C, C);
      }
    }
    ctx.globalAlpha = 0.07;
    ctx.strokeStyle = "#4dd8ff";
    ctx.lineWidth = 1;
    for (let x = 1; x < CFG.COLS; x++) {
      ctx.beginPath(); ctx.moveTo(BX + x * C, BY); ctx.lineTo(BX + x * C, BY + BH); ctx.stroke();
    }
    for (let y = 1; y < CFG.ROWS; y++) {
      ctx.beginPath(); ctx.moveTo(BX, BY + y * C); ctx.lineTo(BX + BW, BY + y * C); ctx.stroke();
    }
    ctx.restore();
  }

  function drawHard(x, y) {
    const px = BX + x * C, py = BY + y * C;
    ctx.save();
    const g = ctx.createLinearGradient(px, py, px, py + C);
    g.addColorStop(0, "#1d2444");
    g.addColorStop(1, "#0d1128");
    rr(ctx, px + 2, py + 2, C - 4, C - 4, 6);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = "rgba(77, 216, 255, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.shadowColor = "rgba(77, 216, 255, 0.5)";
    ctx.shadowBlur = 8;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(255,255,255,0.10)";
    rr(ctx, px + 7, py + 7, C - 14, 4, 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSoft(x, y) {
    const px = BX + x * C, py = BY + y * C;
    ctx.save();
    rr(ctx, px + 3, py + 3, C - 6, C - 6, 5);
    ctx.fillStyle = "#2a1f45";
    ctx.fill();
    ctx.strokeStyle = "rgba(157, 77, 255, 0.6)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.strokeStyle = "rgba(157, 77, 255, 0.28)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + 8, py + 8);
    ctx.lineTo(px + C - 8, py + C - 8);
    ctx.moveTo(px + C - 8, py + 8);
    ctx.lineTo(px + 8, py + C - 8);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.10)";
    rr(ctx, px + 9, py + 9, C - 18, 3, 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPortal(t) {
    if (!portal || !portal.revealed) return;
    const px = cellX(portal.x), py = cellY(portal.y);
    const open = portal.open;
    const col = open ? "#3dff8f" : "#ffd44d";
    ctx.save();
    ctx.translate(px, py);
    ctx.strokeStyle = col;
    ctx.shadowColor = col;
    ctx.shadowBlur = open ? 18 : 8;
    ctx.lineWidth = 2;
    ctx.globalAlpha = open ? 1 : 0.55;
    for (let i = 0; i < 3; i++) {
      const r = 6 + i * 5 + (open ? Math.sin(t * 4 + i) * 1.6 : 0);
      ctx.beginPath();
      ctx.arc(0, 0, r, t * (1.4 + i * 0.5), t * (1.4 + i * 0.5) + Math.PI * 1.3);
      ctx.stroke();
    }
    if (open) {
      ctx.globalAlpha = 0.22 + Math.sin(t * 5) * 0.08;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBombs(t) {
    for (const b of bombs) {
      const px = cellX(b.x), py = cellY(b.y);
      const urgency = 1 - Math.max(0, Math.min(1, b.fuse / CFG.FUSE));
      const pulse = 1 + Math.sin(t * (8 + urgency * 22)) * (0.05 + urgency * 0.12);
      const r = 13 * pulse;
      ctx.save();
      ctx.translate(px, py);
      const base = b.owner === 2 ? "#ff4d88" : "#ffd44d";
      const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 1, 0, 0, r);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.35, urgency > 0.7 ? "#ff9d40" : base);
      g.addColorStop(1, b.owner === 2 ? "#5a0f28" : "#7a3a00");
      ctx.fillStyle = g;
      ctx.shadowColor = urgency > 0.7 ? "#ff9d40" : base;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      // fuse spark
      ctx.strokeStyle = "#ff9d40";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.quadraticCurveTo(5, -r - 7, 1, -r - 12);
      ctx.stroke();
      ctx.fillStyle = Math.floor(t * 18) % 2 ? "#ffffff" : "#ff4d88";
      ctx.beginPath();
      ctx.arc(1, -r - 13, 2.4, 0, Math.PI * 2);
      ctx.fill();
      // fuse ring
      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - urgency));
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawBlasts(t) {
    for (const b of blasts) {
      const px = BX + b.x * C, py = BY + b.y * C;
      const k = Math.max(0, b.t / b.life);
      const grow = 1 - k;
      const inset = 2 + grow * 5;
      ctx.save();
      ctx.globalAlpha = 0.35 + k * 0.65;
      const g = ctx.createRadialGradient(px + C / 2, py + C / 2, 2, px + C / 2, py + C / 2, C * 0.8);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.4, b.chain > 0 ? "#ff9d40" : "#ffd44d");
      g.addColorStop(1, "rgba(255, 77, 136, 0.15)");
      ctx.fillStyle = g;
      ctx.shadowColor = b.chain > 0 ? "#ff9d40" : "#ffd44d";
      ctx.shadowBlur = 20;
      rr(ctx, px + inset, py + inset, C - inset * 2, C - inset * 2, 8);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawPowerups(t) {
    for (const p of powerups) {
      const px = cellX(p.x), py = cellY(p.y);
      const def = POWERUPS[p.kind];
      const bob = Math.sin(t * 4 + p.x + p.y) * 2;
      ctx.save();
      ctx.translate(px, py + bob);
      ctx.fillStyle = "rgba(8, 10, 24, 0.85)";
      rr(ctx, -13, -13, 26, 26, 6);
      ctx.fill();
      ctx.strokeStyle = def.color;
      ctx.shadowColor = def.color;
      ctx.shadowBlur = 10;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = def.color;
      ctx.strokeStyle = def.color;
      ctx.lineWidth = 2;
      if (p.kind === "bomb") {
        ctx.beginPath();
        ctx.arc(0, 1, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(2, -5);
        ctx.lineTo(6, -9);
        ctx.stroke();
      } else if (p.kind === "fire") {
        ctx.beginPath();
        ctx.moveTo(0, -9);
        ctx.lineTo(6, 4);
        ctx.lineTo(0, 9);
        ctx.lineTo(-6, 4);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === "speed") {
        ctx.beginPath();
        ctx.moveTo(-7, -6); ctx.lineTo(1, 0); ctx.lineTo(-7, 6);
        ctx.moveTo(1, -6); ctx.lineTo(9, 0); ctx.lineTo(1, 6);
        ctx.stroke();
      } else if (p.kind === "life") {
        ctx.beginPath();
        ctx.moveTo(0, 8);
        ctx.bezierCurveTo(-11, 0, -6, -9, 0, -3);
        ctx.bezierCurveTo(6, -9, 11, 0, 0, 8);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(0, -9);
        ctx.lineTo(8, -4);
        ctx.lineTo(8, 3);
        ctx.lineTo(0, 9);
        ctx.lineTo(-8, 3);
        ctx.lineTo(-8, -4);
        ctx.closePath();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawEnemy(e, t) {
    const px = cellX(e.x), py = cellY(e.y);
    const def = ENEMY_TYPES[e.type];
    ctx.save();
    ctx.translate(px, py);
    ctx.shadowColor = def.color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = def.color;
    ctx.strokeStyle = def.color;
    if (e.type === "drifter") {
      ctx.rotate(t * 1.6 + e.x);
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(10, 8);
      ctx.lineTo(-10, 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#05060f";
      ctx.beginPath();
      ctx.arc(0, 2, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.type === "hunter") {
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-8, -8, 16, 16);
      ctx.rotate(-Math.PI / 4);
      ctx.fillStyle = "#05060f";
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffd44d";
      ctx.beginPath();
      ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(0, 0, 13 + i * 3, t * 2 + i, t * 2 + i + Math.PI * 0.9);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#05060f";
      ctx.beginPath();
      ctx.arc(-3, -2, 2, 0, Math.PI * 2);
      ctx.arc(3, -2, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBoss(t) {
    if (!boss || boss.dead) return;
    const hurt = boss.hurtT > 0;
    ctx.save();
    ctx.translate(boss.x, boss.y);
    ctx.shadowColor = hurt ? "#ffffff" : "#ff4d88";
    ctx.shadowBlur = 26;
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, boss.r);
    g.addColorStop(0, hurt ? "#ffffff" : "#ffd44d");
    g.addColorStop(0.5, hurt ? "#ff9d40" : "#ff4d88");
    g.addColorStop(1, "rgba(157, 77, 255, 0.25)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, boss.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, boss.r + 5 + i * 5, t * (1.2 + i * 0.4), t * (1.2 + i * 0.4) + Math.PI * 1.2);
      ctx.stroke();
    }
    ctx.fillStyle = "#05060f";
    ctx.beginPath();
    ctx.arc(0, 0, boss.r * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hurt ? "#ffffff" : "#4dd8ff";
    ctx.beginPath();
    ctx.arc(0, 0, boss.r * 0.22 + Math.sin(t * 6) * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPlayer(p, t) {
    if (!p.alive) return;
    const px = cellX(p.x), py = cellY(p.y);
    const blink = p.invuln > 0 && Math.floor(t * 14) % 2 === 0;
    ctx.save();
    ctx.translate(px, py);
    ctx.globalAlpha = blink ? 0.35 : 1;

    if (p.shield > 0) {
      ctx.strokeStyle = "#4dd8ff";
      ctx.shadowColor = "#4dd8ff";
      ctx.shadowBlur = 14;
      ctx.lineWidth = 2;
      ctx.globalAlpha = (blink ? 0.2 : 0.75) * (p.shield < 3 && Math.floor(t * 8) % 2 ? 0.4 : 1);
      ctx.beginPath();
      ctx.arc(0, 0, 17 + Math.sin(t * 5) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = blink ? 0.35 : 1;
      ctx.shadowBlur = 0;
    }

    const g = ctx.createLinearGradient(0, -13, 0, 13);
    g.addColorStop(0, p.id === 2 ? "#ffc2d6" : "#aef4ff");
    g.addColorStop(1, p.id === 2 ? "#c62b62" : "#2b8fd6");
    ctx.fillStyle = g;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 14;
    rr(ctx, -12, -12, 24, 24, 7);
    ctx.fill();
    ctx.shadowBlur = 0;

    // visor points where the bomber is heading
    ctx.fillStyle = "#05060f";
    const d = DIRS[p.dir] || DIRS.down;
    rr(ctx, -7 + d.x * 4, -7 + d.y * 4, 14, 14, 4);
    ctx.fill();
    ctx.fillStyle = "#ffd44d";
    ctx.beginPath();
    ctx.arc(d.x * 5, d.y * 5, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawParticles() {
    for (const p of G.parts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.t / p.life);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      ctx.restore();
    }
  }

  function drawPopups() {
    ctx.save();
    ctx.font = "bold 14px " + FONT;
    ctx.textAlign = "center";
    for (const p of G.popups) {
      const a = Math.max(0, p.t / p.life);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 6;
      ctx.fillText(p.txt, p.x, p.y - (1 - a) * 22);
    }
    ctx.restore();
  }

  function drawFrame(t) {
    ctx.save();
    rr(ctx, BX - 8, BY - 8, BW + 16, BH + 16, 12);
    ctx.strokeStyle = G.state === "dying" ? "#ff4d88" : "#4dd8ff";
    ctx.lineWidth = 2;
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 16;
    ctx.stroke();
    ctx.restore();
  }

  function draw() {
    if (!ctx) return;
    ctx.clearRect(0, 0, CFG.W, CFG.H);
    drawBg(G.t);
    if (!tiles) return; // menu backdrop only

    ctx.save();
    if (G.shake > 0) {
      ctx.translate((Math.random() - 0.5) * G.shake * 9, (Math.random() - 0.5) * G.shake * 9);
    }
    drawPanels(G.t);
    drawFloor(G.t);
    drawPortal(G.t);

    for (let y = 0; y < CFG.ROWS; y++) {
      for (let x = 0; x < CFG.COLS; x++) {
        const t = tiles[y * CFG.COLS + x];
        if (t === TILE.HARD) drawHard(x, y);
        else if (t === TILE.SOFT) drawSoft(x, y);
      }
    }

    drawPowerups(G.t);
    drawBombs(G.t);
    for (const e of enemies) if (e.alive) drawEnemy(e, G.t);
    drawBoss(G.t);
    for (const p of players) drawPlayer(p, G.t);
    drawBlasts(G.t);
    drawParticles();
    drawPopups();
    drawFrame(G.t);
    ctx.restore();
  }

  return { init, draw };
})();
