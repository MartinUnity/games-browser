// NEON LANDER - game20
// All canvas drawing — reads shared state, no game logic

const Render = (() => {
  let canvas = null;
  let ctx = null;
  const W = CFG.W, H = CFG.H;
  const FONT = "'Segoe UI', Arial, sans-serif";

  // pre-generated starfield
  let stars = [];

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
    canvas.width = W;
    canvas.height = H;
    ctx = canvas.getContext("2d");
    // generate stars
    stars = [];
    const rnd = seededRand(7777);
    for (let i = 0; i < 90; i++) {
      stars.push({
        x: rnd() * W,
        y: rnd() * H * 0.7,
        r: 0.5 + rnd() * 1.3,
        tw: rnd() * Math.PI * 2,
        sp: 1 + rnd() * 2,
      });
    }
  }

  // ---------- background ----------

  function drawBg(t) {
    // deep space gradient
    const grd = ctx.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, "#0a0618");
    grd.addColorStop(0.6, "#05060f");
    grd.addColorStop(1, "#030410");
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, W, H);

    // distant planet
    ctx.save();
    ctx.globalAlpha = 0.25;
    const px = W * 0.82, py = H * 0.14, pr = 52;
    const pg = ctx.createRadialGradient(px - 15, py - 15, 5, px, py, pr);
    pg.addColorStop(0, "#9d4dff");
    pg.addColorStop(0.6, "#4d1d8f");
    pg.addColorStop(1, "rgba(77, 29, 143, 0)");
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(157, 77, 255, 0.3)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(px, py, pr + 8, 0.3, Math.PI * 0.9);
    ctx.stroke();
    ctx.restore();

    // stars
    ctx.save();
    for (const s of stars) {
      const a = 0.3 + Math.sin(t * s.sp + s.tw) * 0.35;
      ctx.globalAlpha = Math.max(0.05, a);
      ctx.fillStyle = "#c8d8ff";
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // subtle grid
    ctx.save();
    ctx.globalAlpha = 0.04;
    ctx.strokeStyle = "#4dd8ff";
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 48) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y <= H; y += 48) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    ctx.restore();
  }

  // ---------- terrain ----------

  function drawTerrain(heights, pads, t) {
    if (!heights) return;

    // fill below terrain
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x < W; x++) {
      ctx.lineTo(x, heights[x]);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, H * 0.5, 0, H);
    g.addColorStop(0, "#0d0a1e");
    g.addColorStop(1, "#05030d");
    ctx.fillStyle = g;
    ctx.fill();

    // neon outline
    ctx.beginPath();
    ctx.moveTo(0, heights[0]);
    for (let x = 1; x < W; x++) {
      ctx.lineTo(x, heights[x]);
    }
    ctx.strokeStyle = "#4dd8ff";
    ctx.lineWidth = 2;
    ctx.shadowColor = "#4dd8ff";
    ctx.shadowBlur = 10;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // secondary thinner line for depth
    ctx.beginPath();
    ctx.moveTo(0, heights[0] + 3);
    for (let x = 1; x < W; x++) {
      ctx.lineTo(x, heights[x] + 3);
    }
    ctx.strokeStyle = "rgba(157, 77, 255, 0.35)";
    ctx.lineWidth = 1;
    ctx.shadowColor = "#9d4dff";
    ctx.shadowBlur = 6;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.restore();

    // landing pads
    for (const p of pads) {
      drawPad(p, t);
    }
  }

  function drawPad(p, t) {
    ctx.save();
    const y = p.y;
    const landed = G.ship && G.ship.landedPad === p;
    const active = G.state === "playing";
    const col = landed ? "#3dff8f" : active ? "#ffd44d" : "#8b83a8";

    // pad surface line
    ctx.strokeStyle = col;
    ctx.lineWidth = 3;
    ctx.shadowColor = col;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(p.startX, y);
    ctx.lineTo(p.endX, y);
    ctx.stroke();

    // pad supports (small vertical ticks)
    ctx.shadowBlur = 6;
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.6;
    for (let x = p.startX + 6; x < p.endX; x += 12) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 7);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // moving indicator
    if (p.move !== 0 && active) {
      const dir = p.move > 0 ? 1 : -1;
      const off = Math.sin(t * 3) * 3;
      ctx.fillStyle = col;
      ctx.font = "bold 10px " + FONT;
      ctx.textAlign = "center";
      ctx.fillText(dir > 0 ? "▶" : "◀", (p.startX + p.endX) / 2, y - 10 + off);
    }

    // landing zone glow when ship is near
    if (active && G.ship && !G.ship.landed && !G.ship.crashed) {
      const dx = G.ship.x - (p.startX + p.endX) / 2;
      const dy = G.ship.y - y;
      const d = Math.hypot(dx, dy);
      if (d < 120) {
        ctx.globalAlpha = (1 - d / 120) * 0.25;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc((p.startX + p.endX) / 2, y - 4, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
  }

  // ---------- fuel pickups ----------

  function drawPickups(t) {
    for (const fp of G.fuelPickups) {
      if (fp.collected) continue;
      const bob = Math.sin(t * 3 + fp.x * 0.01) * 4;
      ctx.save();
      ctx.translate(fp.x, fp.y + bob);
      // glow
      ctx.shadowColor = "#3dff8f";
      ctx.shadowBlur = 14;
      // canister body
      ctx.fillStyle = "rgba(8, 20, 14, 0.9)";
      rr(ctx, -8, -11, 16, 22, 4);
      ctx.fill();
      ctx.strokeStyle = "#3dff8f";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // fuel level inside
      ctx.fillStyle = "#3dff8f";
      rr(ctx, -5, 2, 10, 7, 2);
      ctx.fill();
      // cap
      ctx.fillStyle = "#3dff8f";
      ctx.fillRect(-3, -14, 6, 4);
      ctx.shadowBlur = 0;
      // label
      ctx.fillStyle = "#3dff8f";
      ctx.font = "bold 7px " + FONT;
      ctx.textAlign = "center";
      ctx.fillText("FUEL", 0, 18);
      ctx.restore();
    }
  }

  // ---------- ship ----------

  function drawShip(t) {
    const s = G.ship;
    if (!s || s.crashed) return;

    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);

    const blink = s.invuln > 0 && Math.floor(t * 14) % 2 === 0;
    ctx.globalAlpha = blink ? 0.35 : 1;

    // thrust flame
    if (s.thrusting && s.fuel > 0) {
      const flicker = 0.7 + Math.random() * 0.5;
      const flameLen = 18 + Math.random() * 10;
      const fg = ctx.createLinearGradient(0, 10, 0, 10 + flameLen);
      fg.addColorStop(0, "#ffd44d");
      fg.addColorStop(0.4, "#ff9d40");
      fg.addColorStop(1, "rgba(255, 77, 136, 0)");
      ctx.fillStyle = fg;
      ctx.shadowColor = "#ff9d40";
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.moveTo(-6, 10);
      ctx.lineTo(0, 10 + flameLen * flicker);
      ctx.lineTo(6, 10);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;

      // inner flame
      ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
      ctx.beginPath();
      ctx.moveTo(-3, 10);
      ctx.lineTo(0, 10 + flameLen * 0.6);
      ctx.lineTo(3, 10);
      ctx.closePath();
      ctx.fill();
    }

    // ship body — sleek arrow
    const bodyG = ctx.createLinearGradient(0, -16, 0, 12);
    bodyG.addColorStop(0, "#aef4ff");
    bodyG.addColorStop(0.5, "#4dd8ff");
    bodyG.addColorStop(1, "#1d6fb8");
    ctx.fillStyle = bodyG;
    ctx.shadowColor = "#4dd8ff";
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(0, -18);     // nose
    ctx.lineTo(11, 8);      // right rear
    ctx.lineTo(0, 4);       // notch
    ctx.lineTo(-11, 8);     // left rear
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;

    // outline
    ctx.strokeStyle = "rgba(255, 255, 255, 0.6)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // cockpit
    ctx.fillStyle = "#05060f";
    ctx.beginPath();
    ctx.arc(0, -4, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffd44d";
    ctx.beginPath();
    ctx.arc(0, -4, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // side fins
    ctx.fillStyle = "#9d4dff";
    ctx.shadowColor = "#9d4dff";
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(-11, 4);
    ctx.lineTo(-16, 12);
    ctx.lineTo(-9, 10);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(11, 4);
    ctx.lineTo(16, 12);
    ctx.lineTo(9, 10);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;

    // engine glow at rear
    if (s.thrusting && s.fuel > 0) {
      ctx.fillStyle = "#ffd44d";
      ctx.shadowColor = "#ffd44d";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(0, 9, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    ctx.restore();
  }

  // ---------- particles ----------

  function drawParticles() {
    for (const p of G.parts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.t / p.life);
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 4;
      const sz = p.size * (p.t / p.life);
      ctx.fillRect(p.x - sz / 2, p.y - sz / 2, sz, sz);
      ctx.restore();
    }
  }

  // ---------- popups ----------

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

  // ---------- HUD panels (canvas) ----------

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

  function drawPanels(t) {
    if (!G.ship) return;
    const L = LEVELS[G.level];
    const s = G.ship;

    // ---- left panel: telemetry ----
    panel(16, 16, 152, 200, "TELEMETRY");

    // fuel bar
    ctx.save();
    ctx.fillStyle = "#8b83a8";
    ctx.font = "bold 11px " + FONT;
    ctx.textAlign = "left";
    ctx.fillText("FUEL", 28, 52);
    const fuelFrac = Math.max(0, s.fuel / L.fuel);
    const fuelCol = fuelFrac > 0.4 ? "#3dff8f" : fuelFrac > 0.15 ? "#ffd44d" : "#ff4d88";
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    rr(ctx, 28, 58, 128, 10, 5);
    ctx.fill();
    if (fuelFrac > 0.004) {
      ctx.fillStyle = fuelCol;
      ctx.shadowColor = fuelCol;
      ctx.shadowBlur = 8;
      rr(ctx, 28, 58, Math.max(4, 128 * fuelFrac), 10, 5);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.fillStyle = fuelCol;
    ctx.font = "bold 11px " + FONT;
    ctx.textAlign = "right";
    ctx.fillText(Math.ceil(s.fuel) + " / " + L.fuel, 156, 52);
    ctx.restore();

    // velocity indicators
    const vy = s.vy;
    const vx = s.vx;
    const alt = G.terrain ? Math.max(0, Math.round(terrainAt(G.terrain, s.x) - s.y)) : 0;

    statRow(28, 92, "VERT SPD", (vy >= 0 ? "+" : "") + vy.toFixed(0), vy > CFG.MAX_VY ? "#ff4d88" : "#4dd8ff");
    statRow(28, 116, "HORZ SPD", (vx >= 0 ? "+" : "") + vx.toFixed(0), Math.abs(vx) > CFG.MAX_VX ? "#ff4d88" : "#4dd8ff");
    statRow(28, 140, "ALTITUDE", alt + " M", alt < 40 ? "#ffd44d" : "#e8e4f2");
    statRow(28, 164, "TILT", (s.angle * 180 / Math.PI).toFixed(0) + "°", Math.abs(s.angle) > CFG.MAX_TILT ? "#ff4d88" : "#e8e4f2");

    // landing status
    const onPad = G.pads && padAt(G.pads, s.x) !== null;
    const vyOk = Math.abs(vy) <= CFG.MAX_VY;
    const vxOk = Math.abs(vx) <= CFG.MAX_VX;
    const tiltOk = Math.abs(s.angle) <= CFG.MAX_TILT;
    const status = onPad ? (vyOk && vxOk && tiltOk ? "GO" : "ADJUST") : "NO PAD";
    const statusCol = status === "GO" ? "#3dff8f" : status === "ADJUST" ? "#ffd44d" : "#ff4d88";
    statRow(28, 192, "STATUS", status, statusCol);

    // ---- right panel: level info ----
    panel(792, 16, 152, 200, "MISSION");
    ctx.save();
    ctx.font = "bold 12px " + FONT;
    ctx.textAlign = "left";
    ctx.fillStyle = "#4dd8ff";
    ctx.fillText(L.name, 804, 52);

    statRow(804, 80, "GRAVITY", L.gravity + " m/s²", "#9d4dff");
    statRow(804, 104, "WIND", (L.wind >= 0 ? "+" : "") + L.wind + " m/s", L.wind !== 0 ? "#ff9d40" : "#8b83a8");
    statRow(804, 128, "TIME", Math.floor(G.elapsed) + "S", "#e8e4f2");
    statRow(804, 152, "PAR", L.par + "S", "#8b83a8");

    const padsLeft = G.pads ? G.pads.filter((p) => !p.landed).length : 0;
    statRow(804, 180, "PADS", padsLeft + " / " + (G.pads ? G.pads.length : 0), padsLeft > 0 ? "#ffd44d" : "#3dff8f");
    ctx.restore();

    // ---- bottom-left: controls hint ----
    ctx.save();
    ctx.fillStyle = "#4a4266";
    ctx.font = "10px " + FONT;
    ctx.textAlign = "left";
    ctx.fillText("A/D OR ←/→  ROTATE", 28, H - 36);
    ctx.fillText("W / ↑ / SPACE  THRUST", 28, H - 22);
    ctx.fillText("P PAUSE · M MUTE", 28, H - 8);
    ctx.restore();
  }

  // ---------- velocity vector overlay ----------

  function drawVelocityVector(t) {
    const s = G.ship;
    if (!s || s.crashed || s.landed) return;
    const spd = Math.hypot(s.vx, s.vy);
    if (spd < 20) return;
    ctx.save();
    ctx.strokeStyle = "rgba(255, 212, 77, 0.5)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x + s.vx * 0.15, s.y + s.vy * 0.15);
    ctx.stroke();
    ctx.setLineDash([]);
    // arrowhead
    const ang = Math.atan2(s.vy, s.vx);
    const ex = s.x + s.vx * 0.15, ey = s.y + s.vy * 0.15;
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex - 8 * Math.cos(ang - 0.4), ey - 8 * Math.sin(ang - 0.4));
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex - 8 * Math.cos(ang + 0.4), ey - 8 * Math.sin(ang + 0.4));
    ctx.stroke();
    ctx.restore();
  }

  // ---------- main draw ----------

  function draw() {
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    drawBg(G.t);

    if (!G.terrain) return; // menu backdrop only

    ctx.save();
    if (G.shake > 0) {
      ctx.translate((Math.random() - 0.5) * G.shake * 9, (Math.random() - 0.5) * G.shake * 9);
    }

    drawTerrain(G.terrain, G.pads, G.t);
    drawPickups(G.t);
    drawVelocityVector(G.t);
    drawShip(G.t);
    drawParticles();
    drawPopups();
    drawPanels(G.t);

    ctx.restore();
  }

  return { init, draw };
})();
