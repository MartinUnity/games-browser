// NEON SENTINEL - game21
// All canvas drawing — reads shared state, no game logic

const Render = (() => {
  let canvas = null;
  let ctx = null;
  const W = CFG.W, H = CFG.H;
  const FONT = "'Segoe UI', Arial, sans-serif";

  // pre-generated starfield
  let stars = [];

  function init() {
    canvas = document.getElementById("game-canvas");
    canvas.width = W;
    canvas.height = H;
    ctx = canvas.getContext("2d");
    stars = [];
    const rnd = seededRand(2121);
    for (let i = 0; i < 110; i++) {
      stars.push({
        x: rnd() * W,
        y: rnd() * CFG.GROUND_Y,
        r: 0.5 + rnd() * 1.3,
        tw: rnd() * Math.PI * 2,
        sp: 1 + rnd() * 2,
      });
    }
  }

  // ---------- background ----------

  function drawBg(t) {
    const grd = ctx.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, "#070618");
    grd.addColorStop(0.65, "#04070f");
    grd.addColorStop(1, "#030410");
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, W, H);

    // distant planet
    ctx.save();
    ctx.globalAlpha = 0.25;
    const px = W * 0.16, py = H * 0.16, pr = 48;
    const pg = ctx.createRadialGradient(px - 15, py - 15, 5, px, py, pr);
    pg.addColorStop(0, "#4dd8ff");
    pg.addColorStop(0.6, "#1d5a8f");
    pg.addColorStop(1, "rgba(29, 90, 143, 0)");
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // stars
    ctx.save();
    for (const s of stars) {
      const a = 0.3 + Math.sin(t * s.sp + s.tw) * 0.35;
      ctx.globalAlpha = Math.max(0.05, a);
      ctx.fillStyle = "#cfd8ff";
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawGround() {
    // ground strip
    const grd = ctx.createLinearGradient(0, CFG.GROUND_Y, 0, H);
    grd.addColorStop(0, "#141033");
    grd.addColorStop(1, "#0a0718");
    ctx.fillStyle = grd;
    ctx.fillRect(0, CFG.GROUND_Y, W, H - CFG.GROUND_Y);
    ctx.strokeStyle = "rgba(157, 77, 255, 0.5)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, CFG.GROUND_Y);
    ctx.lineTo(W, CFG.GROUND_Y);
    ctx.stroke();
  }

  // ---------- ground structures ----------

  function drawCity(c) {
    if (!c.alive) {
      // rubble
      ctx.save();
      ctx.fillStyle = "rgba(139, 131, 168, 0.35)";
      for (const r of c.rubble) {
        ctx.fillRect(c.x + r.dx, CFG.GROUND_Y - r.h, r.w, r.h);
      }
      ctx.restore();
      return;
    }
    ctx.save();
    // building cluster
    for (const b of c.blocks) {
      ctx.fillStyle = b.fill;
      ctx.fillRect(c.x + b.dx, CFG.GROUND_Y - b.h, b.w, b.h);
      // windows
      ctx.fillStyle = "rgba(4, 7, 15, 0.85)";
      for (let wy = CFG.GROUND_Y - b.h + 4; wy < CFG.GROUND_Y - 3; wy += 6) {
        for (let wx = c.x + b.dx + 2; wx < c.x + b.dx + b.w - 2; wx += 5) {
          ctx.fillRect(wx, wy, 2, 3);
        }
      }
    }
    // glow dome
    ctx.strokeStyle = c.flash > 0 ? "rgba(255, 93, 77, 0.9)" : "rgba(61, 255, 143, 0.4)";
    ctx.lineWidth = c.flash > 0 ? 2 : 1;
    ctx.beginPath();
    ctx.arc(c.x + 2, CFG.GROUND_Y, 26, Math.PI, 0);
    ctx.stroke();
    if (c.flash > 0) c.flash = Math.max(0, c.flash - 0.016);
    ctx.restore();
  }

  function drawBattery(b, aim) {
    const alive = b.alive;
    const col = alive ? "#4dd8ff" : "rgba(139, 131, 168, 0.4)";
    ctx.save();
    // base mound
    ctx.fillStyle = alive ? "rgba(77, 216, 255, 0.12)" : "rgba(139, 131, 168, 0.1)";
    ctx.beginPath();
    ctx.moveTo(b.x - 26, CFG.GROUND_Y);
    ctx.lineTo(b.x - 14, CFG.GROUND_Y - 16);
    ctx.lineTo(b.x + 14, CFG.GROUND_Y - 16);
    ctx.lineTo(b.x + 26, CFG.GROUND_Y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    if (alive) {
      // turret points at aim
      const ang = Math.atan2(aim.y - (CFG.GROUND_Y - 16), aim.x - b.x);
      ctx.save();
      ctx.translate(b.x, CFG.GROUND_Y - 16);
      ctx.rotate(ang);
      ctx.strokeStyle = "#4dd8ff";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(16, 0);
      ctx.stroke();
      ctx.restore();

      // ammo pips
      for (let i = 0; i < b.ammo; i++) {
        const px = b.x - 12 + (i % 5) * 5;
        const py = CFG.GROUND_Y - 22 - Math.floor(i / 5) * 5;
        ctx.fillStyle = "#4dd8ff";
        ctx.fillRect(px, py, 3, 3);
      }
      // low-ammo glow
      if (b.ammo === 0) {
        ctx.strokeStyle = "rgba(255, 77, 136, 0.5)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(b.x, CFG.GROUND_Y - 8, 12, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = "rgba(139, 131, 168, 0.35)";
      ctx.fillRect(b.x - 8, CFG.GROUND_Y - 6, 16, 6);
    }
    ctx.restore();
  }

  // ---------- entities ----------

  function drawWarheads() {
    ctx.save();
    for (const e of G.enemies) {
      // trail
      ctx.strokeStyle = e.trailCol;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(e.tx, e.ty);
      ctx.lineTo(e.x, e.y);
      ctx.stroke();
      // trail shimmer
      ctx.globalAlpha = 0.4;
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.globalAlpha = 1;

      // head
      ctx.fillStyle = e.col;
      ctx.shadowColor = e.col;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.restore();
  }

  function drawCarrier(t) {
    const c = G.carrier;
    if (!c) return;
    ctx.save();
    // hull
    ctx.fillStyle = "rgba(157, 77, 255, 0.18)";
    ctx.strokeStyle = "#9d4dff";
    ctx.lineWidth = 2;
    ctx.shadowColor = "#9d4dff";
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(c.x - 55, c.y);
    ctx.lineTo(c.x - 25, c.y - 16);
    ctx.lineTo(c.x + 25, c.y - 16);
    ctx.lineTo(c.x + 55, c.y);
    ctx.lineTo(c.x + 25, c.y + 14);
    ctx.lineTo(c.x - 25, c.y + 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // core
    const pulse = 0.5 + Math.sin(t * 6) * 0.3;
    ctx.fillStyle = "rgba(255, 212, 77, " + pulse + ")";
    ctx.beginPath();
    ctx.arc(c.x, c.y, 8, 0, Math.PI * 2);
    ctx.fill();

    // hp bar
    ctx.fillStyle = "rgba(255, 255, 255, 0.15)";
    ctx.fillRect(c.x - 40, c.y - 30, 80, 5);
    ctx.fillStyle = "#ff4d88";
    ctx.fillRect(c.x - 40, c.y - 30, 80 * Math.max(0, c.hp) / c.maxHp, 5);
    ctx.restore();
  }

  function drawInterceptors() {
    ctx.save();
    for (const it of G.interceptors) {
      // trail from launcher to head
      ctx.strokeStyle = "rgba(77, 216, 255, 0.8)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(it.sx, it.sy);
      ctx.lineTo(it.x, it.y);
      ctx.stroke();
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.globalAlpha = 1;
      // head
      ctx.fillStyle = "#cfffff";
      ctx.shadowColor = "#4dd8ff";
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(it.x, it.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.restore();
  }

  function drawBlasts() {
    ctx.save();
    for (const b of G.blasts) {
      const a = Math.min(1, b.r / (b.maxR * 0.5)) * (b.shrink > 0 ? 1 : b.r / b.maxR + 0.3);
      ctx.globalAlpha = Math.max(0.1, Math.min(1, a));
      ctx.fillStyle = b.fill;
      ctx.beginPath();
      ctx.arc(b.x, b.y, Math.max(1, b.r), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = b.col;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawParts() {
    ctx.save();
    for (const p of G.parts) {
      ctx.globalAlpha = Math.max(0, p.t / p.life);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.restore();
  }

  function drawPopups() {
    ctx.save();
    ctx.font = "700 13px " + FONT;
    ctx.textAlign = "center";
    for (const p of G.popups) {
      ctx.globalAlpha = Math.min(1, p.t / 0.4);
      ctx.fillStyle = p.color;
      ctx.fillText(p.txt, p.x, p.y);
    }
    ctx.restore();
  }

  // ---------- crosshair ----------

  function drawCrosshair() {
    if (G.state !== "playing") return;
    const { x, y } = G.aim;
    ctx.save();
    ctx.strokeStyle = "rgba(255, 212, 77, 0.9)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.moveTo(x - 16, y);
    ctx.lineTo(x - 5, y);
    ctx.moveTo(x + 5, y);
    ctx.lineTo(x + 16, y);
    ctx.moveTo(x, y - 16);
    ctx.lineTo(x, y - 5);
    ctx.moveTo(x, y + 5);
    ctx.lineTo(x, y + 16);
    ctx.stroke();

    // faint guide lines from live batteries
    ctx.strokeStyle = "rgba(77, 216, 255, 0.15)";
    ctx.lineWidth = 1;
    for (const b of G.batteries) {
      if (!b.alive || b.ammo <= 0) continue;
      ctx.beginPath();
      ctx.moveTo(b.x, CFG.GROUND_Y - 16);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---------- wave banner ----------

  function drawWaveBanner(t) {
    if (G.bannerT <= 0) return;
    const a = Math.min(1, G.bannerT / 0.5);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = "900 26px " + FONT;
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffd44d";
    ctx.shadowColor = "#ffd44d";
    ctx.shadowBlur = 14;
    ctx.fillText("WAVE " + (G.wave + 1), W / 2, 120);
    ctx.font = "700 13px " + FONT;
    ctx.fillStyle = "#8b83a8";
    ctx.shadowBlur = 0;
    ctx.fillText(WAVES[G.wave].name, W / 2, 142);
    ctx.restore();
  }

  // ---------- master draw ----------

  function draw() {
    if (!ctx) return;
    drawBg(G.t);
    drawGround();
    for (const c of G.cities) drawCity(c);
    for (const b of G.batteries) drawBattery(b, G.aim);
    drawInterceptors();
    drawWarheads();
    drawCarrier(G.t);
    drawBlasts();
    drawParts();
    drawPopups();
    drawCrosshair();
    drawWaveBanner(G.t);
  }

  return { init, draw };
})();
