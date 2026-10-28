// NEON CASCADE - game18
// All canvas drawing — reads shared state, no game logic

const Render = (() => {
  let canvas = null;
  let ctx = null;
  let sprites = null; // one pre-glowed block sprite per shape id

  const C = CFG.CELL;
  const PAD = 8;
  const WX = CFG.WELL_X, WY = CFG.WELL_Y;
  const WW = CFG.COLS * C, WH = CFG.ROWS * C;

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
    buildSprites();
  }

  function buildSprites() {
    sprites = {};
    for (const s of SHAPES) {
      const cvs = document.createElement("canvas");
      cvs.width = cvs.height = C + PAD * 2;
      const g = cvs.getContext("2d");
      g.shadowColor = s.color;
      g.shadowBlur = 10;
      g.fillStyle = s.color;
      rr(g, PAD + 1, PAD + 1, C - 2, C - 2, 5);
      g.fill();
      g.shadowBlur = 0;
      g.fillStyle = "rgba(255,255,255,0.28)";
      rr(g, PAD + 4, PAD + 4, C - 10, 5, 2);
      g.fill();
      g.fillStyle = "rgba(0,0,0,0.3)";
      rr(g, PAD + 4, PAD + C - 9, C - 8, 4, 2);
      g.fill();
      sprites[s.id] = cvs;
    }
  }

  function block(gx, gy, id) {
    const sp = sprites[id];
    if (!sp) return;
    ctx.drawImage(sp, WX + gx * C - PAD, WY + gy * C - PAD);
  }

  // lowest row the in-flight piece would rest on
  function restY() {
    let y = piece.y;
    const cells = SHAPES[piece.si].rots[piece.rot];
    for (;;) {
      let blocked = false;
      for (const [cx, cy] of cells) {
        const gx = piece.x + cx, gy = y + cy + 1;
        if (gy >= CFG.ROWS || (gy >= 0 && board[gy * CFG.COLS + gx])) { blocked = true; break; }
      }
      if (blocked) return y;
      y++;
    }
  }

  function topRow() {
    for (let y = 0; y < CFG.ROWS; y++) {
      for (let x = 0; x < CFG.COLS; x++) if (board[y * CFG.COLS + x]) return y;
    }
    return CFG.ROWS;
  }

  function drawBg(t) {
    ctx.fillStyle = "#05060f";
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
    ctx.font = "bold 11px 'Segoe UI', Arial, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(label, x + 12, y + 19);
    ctx.restore();
  }

  function miniPiece(key, cx, cy, unit, silhouette) {
    const s = SHAPES[SHAPE_OF[key]];
    const cells = s.rots[0];
    let minx = 9, maxx = -1, miny = 9, maxy = -1;
    for (const [x, y] of cells) {
      minx = Math.min(minx, x); maxx = Math.max(maxx, x);
      miny = Math.min(miny, y); maxy = Math.max(maxy, y);
    }
    const ox = cx - ((maxx - minx + 1) * unit) / 2 - minx * unit;
    const oy = cy - ((maxy - miny + 1) * unit) / 2 - miny * unit;
    const col = silhouette ? "#28304d" : s.color;
    ctx.save();
    ctx.fillStyle = col;
    if (!silhouette) {
      ctx.shadowColor = col;
      ctx.shadowBlur = 8;
    }
    for (const [x, y] of cells) {
      rr(ctx, ox + x * unit + 1, oy + y * unit + 1, unit - 2, unit - 2, 3);
      ctx.fill();
    }
    ctx.restore();
  }

  function gauge(x, y, label, note, frac, color) {
    ctx.save();
    ctx.font = "bold 11px 'Segoe UI', Arial, sans-serif";
    ctx.fillStyle = "#8b83a8";
    ctx.textAlign = "left";
    ctx.fillText(label, x, y);
    ctx.fillStyle = "#e8e4f2";
    ctx.textAlign = "right";
    ctx.fillText(note, x + 248, y);
    ctx.fillStyle = "rgba(255,255,255,0.07)";
    rr(ctx, x, y + 8, 248, 11, 5);
    ctx.fill();
    const f = Math.max(0, Math.min(1, frac));
    if (f > 0.004) {
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 8;
      rr(ctx, x, y + 8, Math.max(7, 248 * f), 11, 5);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPanels(t) {
    const L = LEVELS[G.levelIdx];

    // next queue
    panel(26, 54, 272, 300, "NEXT");
    const shown = L ? L.preview : 3;
    for (let i = 0; i < shown && i < queue.length; i++) {
      miniPiece(queue[i], 162, 118 + i * 88, 17, !!L.dim);
    }

    // hold box
    panel(26, 372, 272, 178, "HOLD");
    if (holdKey) miniPiece(holdKey, 162, 470, 17, false);
    else {
      ctx.save();
      ctx.fillStyle = "#3a3457";
      ctx.font = "bold 13px 'Segoe UI', Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("EMPTY", 162, 474);
      ctx.restore();
    }

    // stats
    panel(662, 54, 272, 496, "WELL");
    const goal = L ? L.lines : 8;
    const filled = topRow();
    const stack = (CFG.ROWS - filled) / CFG.ROWS;
    gauge(674, 88, "STACK", filled === CFG.ROWS ? "OPEN" : (CFG.ROWS - filled) + " HIGH",
      stack, stack > 0.75 ? "#ff4d88" : "#4dd8ff");
    gauge(674, 168, "LINES", G.lines + " / " + goal, G.lines / goal, "#9d4dff");
    const gravFrac = Math.min(1, 0.34 / (L ? L.gravity : 1));
    const spiking = G.spike === "active";
    gauge(674, 248, "GRAVITY", (1 / (L ? L.gravity : 1)).toFixed(2) + " ROWS/S",
      spiking ? Math.min(1, gravFrac * CFG.SPIKE_MULT) : gravFrac, spiking ? "#ff9d40" : "#ffd44d");

    ctx.save();
    ctx.font = "bold 13px 'Segoe UI', Arial, sans-serif";
    ctx.textAlign = "left";
    let yy = 320;
    if (spiking) {
      ctx.fillStyle = Math.floor(t * 8) % 2 === 0 ? "#ff9d40" : "#ffd44d";
      ctx.fillText("SURGE x" + CFG.SPIKE_MULT, 674, yy);
    } else if (G.spike === "warn") {
      ctx.fillStyle = Math.floor(t * 10) % 2 === 0 ? "#ff9d40" : "#8b83a8";
      ctx.fillText("SURGE INBOUND", 674, yy);
    } else if (L && L.spike) {
      ctx.fillStyle = "#4a4266";
      ctx.fillText("SURGE IN " + Math.max(0, Math.ceil(G.spikeNext)) + "S", 674, yy);
    }
    if (G.backBack) {
      ctx.fillStyle = "#3dff8f";
      ctx.fillText("BACK-TO-BACK", 674, yy + 34);
    }
    if (G.combo > 0) {
      ctx.fillStyle = "#ffd44d";
      ctx.fillText("COMBO x" + G.combo, 674, yy + 62);
    }
    ctx.restore();

    if (prize) {
      ctx.save();
      ctx.fillStyle = "#ffd44d";
      ctx.font = "bold 12px 'Segoe UI', Arial, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("PRIZE CELL LIT", 674, 500);
      ctx.restore();
    }
  }

  function drawWell(t) {
    ctx.save();
    rr(ctx, WX - 8, WY - 8, WW + 16, WH + 16, 12);
    ctx.fillStyle = "rgba(8, 10, 24, 0.72)";
    ctx.fill();
    ctx.save();
    ctx.strokeStyle = G.spike === "active" && Math.floor(t * 8) % 2 === 0 ? "#ff9d40" : "#4dd8ff";
    ctx.lineWidth = 2;
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 16;
    ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 0.06;
    ctx.strokeStyle = "#9d4dff";
    ctx.lineWidth = 1;
    for (let x = 1; x < CFG.COLS; x++) {
      ctx.beginPath(); ctx.moveTo(WX + x * C, WY); ctx.lineTo(WX + x * C, WY + WH); ctx.stroke();
    }
    for (let y = 1; y < CFG.ROWS; y++) {
      ctx.beginPath(); ctx.moveTo(WX, WY + y * C); ctx.lineTo(WX + WW, WY + y * C); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    const grd = ctx.createLinearGradient(0, WY, 0, WY + C * 2);
    grd.addColorStop(0, "rgba(255, 77, 136, 0.24)");
    grd.addColorStop(1, "rgba(255, 77, 136, 0)");
    ctx.fillStyle = grd;
    ctx.fillRect(WX, WY, WW, C * 2);
    ctx.restore();
  }

  function drawBlocks() {
    for (let y = 0; y < CFG.ROWS; y++) {
      for (let x = 0; x < CFG.COLS; x++) {
        const id = board[y * CFG.COLS + x];
        if (id) block(x, y, id);
      }
    }
  }

  function drawFlash(t) {
    if (!flash) return;
    const blink = Math.floor(t * 22) % 2 === 0;
    ctx.save();
    for (const y of flash.rows) {
      ctx.fillStyle = blink ? "rgba(255,255,255,0.8)" : "rgba(255,212,77,0.45)";
      ctx.fillRect(WX, WY + y * C, WW, C);
    }
    ctx.restore();
  }

  function drawPrize(t) {
    if (!prize) return;
    const px = WX + prize.x * C + C / 2, py = WY + prize.y * C + C / 2;
    const r = 6 + Math.sin(t * 6) * 2.5;
    ctx.save();
    ctx.globalAlpha = prize.t < 2.5 && Math.floor(t * 8) % 2 === 0 ? 0.25 : 1;
    ctx.strokeStyle = "#ffd44d";
    ctx.shadowColor = "#ffd44d";
    ctx.shadowBlur = 12;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px, py - r * 0.5);
    ctx.lineTo(px + r * 0.5, py);
    ctx.lineTo(px, py + r * 0.5);
    ctx.lineTo(px - r * 0.5, py);
    ctx.closePath();
    ctx.fillStyle = "#ffd44d";
    ctx.fill();
    ctx.restore();
  }

  function drawGhost() {
    if (!piece) return;
    const cells = SHAPES[piece.si].rots[piece.rot];
    const gy = restY();
    if (gy === piece.y) return;
    ctx.save();
    ctx.globalAlpha = 0.24;
    ctx.strokeStyle = "#aef4ff";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    for (const [cx, cy] of cells) {
      ctx.strokeRect(WX + (piece.x + cx) * C + 4, WY + (gy + cy) * C + 4, C - 8, C - 8);
    }
    ctx.restore();
  }

  function drawPiece(t) {
    if (!piece) return;
    const s = SHAPES[piece.si];
    const cells = s.rots[piece.rot];
    ctx.save();
    // dims as the lock delay runs out
    ctx.globalAlpha = 1 - 0.55 * Math.min(1, piece.lockT / CFG.LOCK_DELAY);
    for (const [cx, cy] of cells) {
      const gx = piece.x + cx, gy = piece.y + cy;
      if (gy < 0) continue;
      ctx.drawImage(sprites[s.id], WX + gx * C - PAD, WY + gy * C - PAD);
    }
    if (piece.lockT > 0.01) {
      // countdown ring: the piece is about to harden
      ctx.globalAlpha = 0.7;
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = "#ff4d88";
      ctx.lineWidth = 1.5;
      let minx = 9, maxx = -1, miny = 9, maxy = -1;
      for (const [cx, cy] of cells) {
        minx = Math.min(minx, piece.x + cx); maxx = Math.max(maxx, piece.x + cx);
        miny = Math.min(miny, piece.y + cy); maxy = Math.max(maxy, piece.y + cy);
      }
      ctx.strokeRect(WX + minx * C + 2, WY + miny * C + 2, (maxx - minx + 1) * C - 4, (maxy - miny + 1) * C - 4);
    }
    ctx.restore();
  }

  function drawParticles(dt) {
    for (const p of G.parts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.t / p.life);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
      ctx.restore();
    }
  }

  function drawPopups() {
    ctx.save();
    ctx.font = "bold 15px 'Segoe UI', Arial, sans-serif";
    ctx.textAlign = "center";
    for (const p of G.popups) {
      const a = Math.max(0, p.t / p.life);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 6;
      ctx.fillText(p.txt, p.x, p.y - (1 - a) * 24);
    }
    ctx.restore();
  }

  function drawTints(t) {
    if (G.spike === "active") {
      ctx.save();
      ctx.globalAlpha = 0.06 + Math.sin(t * 8) * 0.03;
      ctx.fillStyle = "#ff9d40";
      ctx.fillRect(WX, WY, WW, WH);
      ctx.restore();
    }
    const danger = topRow();
    if (danger < 3) {
      ctx.save();
      ctx.globalAlpha = 0.12 + Math.sin(t * 6) * 0.06;
      ctx.fillStyle = "#ff4d88";
      ctx.fillRect(WX, WY, WW, C * 3);
      ctx.restore();
    }
    if (G.flashT > 0 && Math.floor(t * 12) % 2 === 0) {
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      rr(ctx, WX - 8, WY - 8, WW + 16, WH + 16, 12);
      ctx.stroke();
      ctx.restore();
    }
  }

  function draw() {
    if (!ctx) return;
    ctx.clearRect(0, 0, CFG.W, CFG.H);
    drawBg(G.t);
    if (!board) return; // menu backdrop only

    ctx.save();
    if (G.shake > 0) {
      ctx.translate((Math.random() - 0.5) * G.shake * 8, (Math.random() - 0.5) * G.shake * 8);
    }
    drawPanels(G.t);
    drawWell(G.t);
    drawBlocks();
    drawFlash(G.t);
    drawPrize(G.t);
    drawGhost();
    drawPiece(G.t);
    drawParticles();
    drawPopups();
    drawTints(G.t);
    ctx.restore();
  }

  return { init, draw };
})();
