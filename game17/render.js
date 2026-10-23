// NEON CHOMP - game17
// All canvas drawing — reads shared state, no game logic

const Render = (() => {
  let canvas = null;
  let ctx = null;
  let wallPath = null; // pre-built path of wall outlines for the loaded maze

  const C = CFG.CELL;

  function init() {
    canvas = document.getElementById("game-canvas");
    canvas.width = CFG.W;
    canvas.height = CFG.H;
    ctx = canvas.getContext("2d");
  }

  function idx(x, y) { return y * CFG.COLS + x; }

  // Build a Path2D outlining the walls: for each wall cell, stroke the edges
  // that face a non-wall cell. One path, stroked twice (glow + core).
  function buildWalls(wallsGrid) {
    wallPath = new Path2D();
    const COLS = CFG.COLS, ROWS = CFG.ROWS;
    const isWall = (x, y) => x < 0 || y < 0 || x >= COLS || y >= ROWS || wallsGrid[idx(x, y)] === 1;
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (wallsGrid[idx(x, y)] !== 1) continue;
        const px = x * C, py = y * C;
        if (!isWall(x, y - 1)) { wallPath.moveTo(px, py); wallPath.lineTo(px + C, py); }
        if (!isWall(x, y + 1)) { wallPath.moveTo(px, py + C); wallPath.lineTo(px + C, py + C); }
        if (!isWall(x - 1, y)) { wallPath.moveTo(px, py); wallPath.lineTo(px, py + C); }
        if (!isWall(x + 1, y)) { wallPath.moveTo(px + C, py); wallPath.lineTo(px + C, py + C); }
      }
    }
  }

  function clearWalls() { wallPath = null; }

  function drawMaze(t) {
    ctx.save();
    ctx.strokeStyle = "#2e9cc8";
    ctx.lineWidth = 3;
    ctx.shadowColor = "#2e9cc8";
    ctx.shadowBlur = 10;
    ctx.stroke(wallPath);
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = G.flashT > 0 && Math.floor(t * 12) % 2 === 0 ? "#ffffff" : "#bdeffd";
    ctx.lineWidth = 1.5;
    ctx.stroke(wallPath);
    ctx.restore();
  }

  function drawPenDoor() {
    const d = maze.door[0];
    const x0 = d[0] * C, x1 = (maze.door[1][0] + 1) * C, y = d[1] * C + C / 2;
    ctx.save();
    ctx.strokeStyle = "#ff4d88";
    ctx.lineWidth = 3;
    ctx.shadowColor = "#ff4d88";
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    ctx.stroke();
    ctx.restore();
  }

  function drawPellets(t) {
    ctx.save();
    for (let y = 0; y < CFG.ROWS; y++) {
      for (let x = 0; x < CFG.COLS; x++) {
        const p = pellets[idx(x, y)];
        if (!p) continue;
        const px = x * C + C / 2, py = y * C + C / 2;
        if (p === 1) {
          ctx.fillStyle = "#ffe9b0";
          ctx.fillRect(px - 2, py - 2, 4, 4);
        } else {
          const r = 6 + Math.sin(t * 5) * 2;
          ctx.fillStyle = "#fff3c8";
          ctx.shadowColor = "#ffd44d";
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      }
    }
    ctx.restore();
  }

  function drawFruit(t) {
    if (!G.fruitActive) return;
    const fx = maze.fruit[0] * C + C / 2, fy = maze.fruit[1] * C + C / 2;
    const blink = G.fruitT < 2.5 && Math.floor(t * 8) % 2 === 0;
    if (blink) return;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(Math.sin(t * 2) * 0.3);
    ctx.fillStyle = "#ff4d88";
    ctx.shadowColor = "#ff4d88";
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(9, 0);
    ctx.lineTo(0, 11);
    ctx.lineTo(-9, 0);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#ffd7e8";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(0, 11);
    ctx.moveTo(-9, 0);
    ctx.lineTo(9, 0);
    ctx.stroke();
    ctx.restore();
  }

  function drawPlayer(t) {
    if (!player) return;
    if (G.dying) {
      // shrinking death spiral
      const k = Math.max(0, 1 - G.deathT / 1.1);
      if (k <= 0) return;
      ctx.save();
      ctx.translate(player.px, player.py);
      ctx.rotate((1 - k) * Math.PI * 4);
      chompArc(0, 0, C * 0.55 * k, 0.6, "#ffd44d");
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.shadowColor = "#ffd44d";
    ctx.shadowBlur = 16;
    const mouth = 0.12 + Math.abs(Math.sin(t * 14)) * 0.42;
    chompArc(player.px, player.py, C * 0.55, mouth, "#ffd44d");
    ctx.restore();
  }

  function chompArc(px, py, r, mouth, color) {
    const ang = player && player.dir ? Math.atan2(player.dir[1], player.dir[0]) : 0;
    const a = mouth * Math.PI;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.arc(px, py, r, ang + a, ang - a);
    ctx.closePath();
    ctx.fill();
  }

  function drawGhosts(t) {
    for (const g of ghosts) {
      if (g.state === "pen" || g.state === "leaving") {
        // bob in place while waiting / leaving handled by movement too
      }
      drawGhostBody(g, t);
    }
  }

  function drawGhostBody(g, t) {
    const px = g.px, py = g.py;
    const r = C * 0.52;
    if (g.state === "eyes") { drawGhostEyes(px, py, r, g.dir, true); return; }
    const fright = g.state === "fright";
    const blink = fright && G.frightT < 2 && Math.floor(t * 8) % 2 === 0;
    const body = fright ? (blink ? "#ffffff" : "#3355ff") : g.color;
    ctx.save();
    ctx.shadowColor = body;
    ctx.shadowBlur = 14;
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(px, py - r * 0.15, r, Math.PI, 0);
    const wobble = Math.sin(t * 10 + g.cx) * 2;
    ctx.lineTo(px + r, py + r * 0.65 + wobble);
    ctx.lineTo(px + r * 0.5, py + r * 0.35 + wobble);
    ctx.lineTo(px, py + r * 0.65 + wobble);
    ctx.lineTo(px - r * 0.5, py + r * 0.35 + wobble);
    ctx.lineTo(px - r, py + r * 0.65 + wobble);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    if (fright) {
      // scared face
      ctx.save();
      ctx.fillStyle = blink ? "#3355ff" : "#ffffff";
      ctx.beginPath();
      ctx.arc(px - r * 0.35, py - r * 0.25, 2.5, 0, Math.PI * 2);
      ctx.arc(px + r * 0.35, py - r * 0.25, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = blink ? "#3355ff" : "#ffffff";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const mx = px - r * 0.5;
      ctx.moveTo(mx, py + r * 0.2);
      for (let i = 1; i <= 4; i++) {
        ctx.lineTo(mx + (i * r) / 4, py + r * 0.2 + (i % 2 ? 3 : -1));
      }
      ctx.stroke();
      ctx.restore();
    } else {
      drawGhostEyes(px, py, r, g.dir, false);
    }
  }

  function drawGhostEyes(px, py, r, dir, bare) {
    ctx.save();
    if (bare) {
      ctx.shadowColor = "#aef4ff";
      ctx.shadowBlur = 8;
    }
    ctx.fillStyle = "#ffffff";
    const ex = r * 0.35, ey = -r * 0.2;
    const dx = (dir ? dir[0] : 0) * r * 0.14;
    const dy = (dir ? dir[1] : 0) * r * 0.14;
    ctx.beginPath();
    ctx.ellipse(px - ex, py + ey, r * 0.28, r * 0.34, 0, 0, Math.PI * 2);
    ctx.ellipse(px + ex, py + ey, r * 0.28, r * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1227a8";
    ctx.beginPath();
    ctx.arc(px - ex + dx, py + ey + dy, r * 0.13, 0, Math.PI * 2);
    ctx.arc(px + ex + dx, py + ey + dy, r * 0.13, 0, Math.PI * 2);
    ctx.fill();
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

  function drawBg(t) {
    ctx.fillStyle = "#05060f";
    ctx.fillRect(0, 0, CFG.W, CFG.H);
    // faint vignette grid
    ctx.save();
    ctx.globalAlpha = 0.05;
    ctx.strokeStyle = "#4dd8ff";
    ctx.lineWidth = 1;
    for (let x = 0; x <= CFG.W; x += C) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, CFG.H); ctx.stroke();
    }
    for (let y = 0; y <= CFG.H; y += C) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(CFG.W, y); ctx.stroke();
    }
    ctx.restore();
  }

  function draw() {
    if (!ctx) return;
    ctx.clearRect(0, 0, CFG.W, CFG.H);
    drawBg(G.t);

    if (!maze || !pellets) return; // menu backdrop only

    ctx.save();
    if (G.shake > 0) {
      ctx.translate((Math.random() - 0.5) * G.shake * 8, (Math.random() - 0.5) * G.shake * 8);
    }
    drawMaze(G.t);
    drawPenDoor();
    drawPellets(G.t);
    drawFruit(G.t);
    drawGhosts(G.t);
    drawPlayer(G.t);
    drawParticles();
    drawPopups();
    ctx.restore();

    if (G.frightT > 0) {
      ctx.save();
      ctx.globalAlpha = 0.05 + Math.sin(G.t * 6) * 0.03;
      ctx.fillStyle = "#3355ff";
      ctx.fillRect(0, 0, CFG.W, CFG.H);
      ctx.restore();
    }
  }

  return { init, draw, buildWalls, clearWalls };
})();
