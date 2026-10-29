// NEON RINK - game22
// All canvas drawing — reads shared state, no game logic

const Render = (() => {
  let canvas = null;
  let ctx = null;
  const W = CFG.W, H = CFG.H;
  const FONT = "'Segoe UI', Arial, sans-serif";

  // arena dressing: floor grid + overhead light blooms + ice scratches
  let gridV = [];
  let gridH = [];
  let blooms = [];
  let scratches = [];

  function init() {
    canvas = document.getElementById("game-canvas");
    canvas.width = W;
    canvas.height = H;
    ctx = canvas.getContext("2d");

    const rnd = seededRand(2200);
    gridV = [];
    gridH = [];
    for (let x = 20; x < W; x += 40) gridV.push(x);
    for (let y = 20; y < H; y += 40) gridH.push(y);
    blooms = [];
    for (let i = 0; i < 4; i++) {
      blooms.push({ x: 120 + i * 240 + rnd() * 40, y: 14 + rnd() * 10, r: 150 + rnd() * 60, ph: rnd() * 6.28 });
    }
    scratches = [];
    for (let i = 0; i < 46; i++) {
      const x = CFG.RINK_X0 + 12 + rnd() * (RINK_W - 24);
      const y = CFG.RINK_Y0 + 12 + rnd() * (RINK_H - 24);
      const len = 14 + rnd() * 54;
      const ang = (rnd() - 0.5) * 0.5;
      scratches.push({ x, y, len, ang, a: 0.05 + rnd() * 0.1 });
    }
  }

  // ---------- arena floor ----------

  function drawBg(t) {
    const grd = ctx.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, "#0a0618");
    grd.addColorStop(0.5, "#070714");
    grd.addColorStop(1, "#04030d");
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, W, H);

    // faint circuit grid
    ctx.save();
    ctx.strokeStyle = "rgba(157, 77, 255, 0.05)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const x of gridV) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
    }
    for (const y of gridH) {
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
    }
    ctx.stroke();
    ctx.restore();

    // overhead lights
    ctx.save();
    for (const b of blooms) {
      const a = 0.1 + Math.sin(t * 0.7 + b.ph) * 0.04;
      const g2 = ctx.createRadialGradient(b.x, b.y, 8, b.x, b.y, b.r);
      g2.addColorStop(0, "rgba(206, 216, 255, " + a + ")");
      g2.addColorStop(1, "rgba(206, 216, 255, 0)");
      ctx.fillStyle = g2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // ---------- rink surface ----------

  function roundRectPath(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arc(x + w - r, y + r, r, 0, Math.PI * 0.5);
    ctx.lineTo(x + w - r, y + h);
    ctx.arc(x + r, y + h - r, r, Math.PI * 0.5, Math.PI);
    ctx.lineTo(x, y + r);
    ctx.arc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
    ctx.closePath();
  }

  function outlineArc(cx, cy, rad, a0, a1) {
    ctx.beginPath();
    ctx.arc(cx, cy, rad, a0, a1);
    ctx.stroke();
  }

  function drawSurface() {
    const x0 = CFG.RINK_X0, x1 = CFG.RINK_X1, y0 = CFG.RINK_Y0, y1 = CFG.RINK_Y1;
    const grd = ctx.createLinearGradient(0, y0, 0, y1);
    grd.addColorStop(0, "#101a2e");
    grd.addColorStop(0.5, "#0d1526");
    grd.addColorStop(1, "#0a101d");
    ctx.fillStyle = grd;
    roundRectPath(x0, y0, x1 - x0, y1 - y0, CFG.CORNER_R);
    ctx.fill();

    // sheen down the middle of the ice
    const sh = ctx.createRadialGradient(MIDX, CY, 40, MIDX, CY, RINK_W * 0.55);
    sh.addColorStop(0, "rgba(140, 190, 255, 0.07)");
    sh.addColorStop(1, "rgba(140, 190, 255, 0)");
    ctx.fillStyle = sh;
    roundRectPath(x0, y0, x1 - x0, y1 - y0, CFG.CORNER_R);
    ctx.fill();

    // skate scratches
    ctx.save();
    ctx.lineCap = "round";
    for (const s of scratches) {
      ctx.globalAlpha = s.a;
      ctx.strokeStyle = "#b8d2ff";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x + Math.cos(s.ang) * s.len, s.y + Math.sin(s.ang) * s.len);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawMarkings(t) {
    const x0 = CFG.RINK_X0, x1 = CFG.RINK_X1, y0 = CFG.RINK_Y0, y1 = CFG.RINK_Y1;

    // centre line
    ctx.save();
    ctx.strokeStyle = "rgba(157, 77, 255, 0.55)";
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(MIDX, y0);
    ctx.lineTo(MIDX, y1);
    ctx.stroke();
    ctx.setLineDash([]);

    // centre circle
    ctx.strokeStyle = "rgba(77, 216, 255, 0.4)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(MIDX, CY, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(MIDX, CY, 6, 0, Math.PI * 2);
    ctx.stroke();

    // faceoff spots
    ctx.strokeStyle = "rgba(77, 216, 255, 0.28)";
    for (const fx of [MIDX - 210, MIDX + 210]) {
      for (const fy of [CY - 118, CY + 118]) {
        ctx.beginPath();
        ctx.arc(fx, fy, 16, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // goal creases
    ctx.strokeStyle = "rgba(77, 216, 255, 0.3)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x0, CY, 76, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255, 77, 136, 0.3)";
    ctx.beginPath();
    ctx.arc(x1, CY, 76, Math.PI * 0.5, Math.PI * 1.5);
    ctx.stroke();
    ctx.restore();
  }

  function drawBoards() {
    const x0 = CFG.RINK_X0, x1 = CFG.RINK_X1, y0 = CFG.RINK_Y0, y1 = CFG.RINK_Y1;
    const r = CFG.CORNER_R;
    const mTop = CY - HALF_MOUTH;
    const mBot = CY + HALF_MOUTH;
    ctx.save();
    ctx.lineCap = "round";

    // outer wall — dim, with the neon glow of the near edge
    ctx.strokeStyle = "rgba(157, 77, 255, 0.6)";
    ctx.lineWidth = 3;
    ctx.shadowColor = "#9d4dff";
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(x0 + r, y0);
    ctx.lineTo(x1 - r, y0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x0 + r, y1);
    ctx.lineTo(x1 - r, y1);
    ctx.stroke();
    outlineArc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5);
    outlineArc(x1 - r, y0 + r, r, Math.PI * 1.5, Math.PI * 2);
    outlineArc(x1 - r, y1 - r, r, 0, Math.PI * 0.5);
    outlineArc(x0 + r, y1 - r, r, Math.PI * 0.5, Math.PI);

    // side walls stop at each mouth
    ctx.strokeStyle = "rgba(77, 216, 255, 0.75)";
    ctx.shadowColor = "#4dd8ff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x0, y0 + r);
    ctx.lineTo(x0, mTop);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x0, mBot);
    ctx.lineTo(x0, y1 - r);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255, 77, 136, 0.75)";
    ctx.shadowColor = "#ff4d88";
    ctx.beginPath();
    ctx.moveTo(x1, y0 + r);
    ctx.lineTo(x1, mTop);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x1, mBot);
    ctx.lineTo(x1, y1 - r);
    ctx.stroke();
    ctx.restore();
  }

  function drawGoals(t) {
    const x0 = CFG.RINK_X0, x1 = CFG.RINK_X1;
    const d = CFG.GOAL_DEPTH;
    const mTop = CY - HALF_MOUTH;
    const mBot = CY + HALF_MOUTH;

    // pockets
    const pockets = [
      { gx: x0, dir: -1, col: "77, 216, 255" },   // yours
      { gx: x1, dir: 1, col: "255, 77, 136" },    // theirs
    ];
    for (const p of pockets) {
      const inner = p.gx;
      const outer = p.gx + p.dir * d;
      const xa = Math.min(inner, outer);
      ctx.save();
      const grd = ctx.createLinearGradient(xa, 0, xa + d, 0);
      grd.addColorStop(0, "rgba(" + p.col + ", " + (p.dir > 0 ? 0.02 : 0.22) + ")");
      grd.addColorStop(1, "rgba(" + p.col + ", " + (p.dir > 0 ? 0.22 : 0.02) + ")");
      ctx.fillStyle = grd;
      ctx.fillRect(xa, mTop, d, CFG.GOAL_MOUTH);

      // net hatch
      ctx.strokeStyle = "rgba(" + p.col + ", 0.35)";
      ctx.lineWidth = 1;
      for (let yy = mTop; yy <= mBot; yy += 8) {
        ctx.beginPath();
        ctx.moveTo(xa, yy);
        ctx.lineTo(xa + d, yy);
        ctx.stroke();
      }
      for (let xx = xa; xx <= xa + d; xx += 8) {
        ctx.beginPath();
        ctx.moveTo(xx, mTop);
        ctx.lineTo(xx, mBot);
        ctx.stroke();
      }

      // mouth frame
      ctx.strokeStyle = "rgba(" + p.col + ", 0.9)";
      ctx.lineWidth = 2;
      ctx.shadowColor = "rgba(" + p.col + ", 0.9)";
      ctx.shadowBlur = 10;
      ctx.strokeRect(xa, mTop, d, CFG.GOAL_MOUTH);
      ctx.restore();

      // goal-line glow
      const pulse = 0.25 + Math.sin(t * 3) * 0.1;
      ctx.save();
      ctx.globalAlpha = Math.max(0.08, pulse);
      ctx.strokeStyle = "rgba(" + p.col + ", 1)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(p.gx, mTop);
      ctx.lineTo(p.gx, mBot);
      ctx.stroke();
      ctx.restore();
    }

    // posts
    ctx.save();
    ctx.fillStyle = "#e8e4f2";
    ctx.shadowBlur = 8;
    for (const gx of [x0, x1]) {
      ctx.shadowColor = gx === x0 ? "#4dd8ff" : "#ff4d88";
      for (const gy of [mTop, mBot]) {
        ctx.beginPath();
        ctx.arc(gx, gy, CFG.POST_R, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawLegend() {
    ctx.save();
    ctx.font = "700 10px " + FONT;
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(139, 131, 168, 0.85)";
    ctx.fillText("PROTECT", CFG.RINK_X0 + 62, 30);
    ctx.fillText("SCORE", CFG.RINK_X1 - 56, 30);
    ctx.fillStyle = "rgba(255, 212, 77, 0.5)";
    ctx.fillText("YOU DEFEND THE CYAN NET", MIDX, CFG.RINK_Y1 + 34);
    ctx.restore();
  }

  // ---------- rink perks ----------

  function drawPerk(t) {
    const R = G.rival;
    if (!R) return;
    const x0 = CFG.RINK_X0, x1 = CFG.RINK_X1, y0 = CFG.RINK_Y0, y1 = CFG.RINK_Y1;

    if (R.drift) {
      const v = driftVector();
      const horizontal = Math.abs(v.x) >= Math.abs(v.y);
      const sign = horizontal ? Math.sign(v.x || 1) : Math.sign(v.y || 1);
      ctx.save();
      ctx.strokeStyle = "rgba(77, 216, 255, 0.3)";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      const spacing = 110;
      const scroll = (t * 46) % spacing;
      for (let i = 0; i < Math.ceil(RINK_W / spacing) + 1; i++) {
        let cx = x0 + 30 + i * spacing + scroll * sign;
        cx = ((cx - x0) % (RINK_W + 0.01) + RINK_W + 0.01) % (RINK_W + 0.01) + x0;
        for (const cy of [y0 + 70, CY, y1 - 70]) {
          ctx.globalAlpha = 0.35;
          ctx.beginPath();
          for (let k = -1; k <= 1; k++) {
            const px = cx + k * 9;
            ctx.moveTo(px - 6 * sign, cy - 7);
            ctx.lineTo(px, cy);
            ctx.lineTo(px - 6 * sign, cy + 7);
          }
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    if (R.vortex) {
      ctx.save();
      ctx.translate(MIDX, CY);
      ctx.rotate(t * 1.3);
      ctx.strokeStyle = "rgba(255, 77, 136, 0.34)";
      ctx.lineWidth = 2.5;
      for (let arm = 0; arm < 3; arm++) {
        ctx.rotate(Math.PI * 2 / 3);
        ctx.beginPath();
        for (let a = 0; a <= 2.4; a += 0.12) {
          const rad = 22 + a * 42;
          const px = Math.cos(a) * rad;
          const py = Math.sin(a) * rad;
          if (a === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.restore();
      ctx.save();
      ctx.fillStyle = "rgba(255, 212, 77, " + (0.4 + Math.sin(t * 5) * 0.2) + ")";
      ctx.beginPath();
      ctx.arc(MIDX, CY, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (R.slick) {
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.strokeStyle = "#9de8ff";
      ctx.lineWidth = 1.5;
      const off = (t * 60) % 90;
      for (let yy = y0 + 26; yy < y1; yy += 30) {
        ctx.beginPath();
        ctx.moveTo(x0 + 20, yy + off * 0.2);
        ctx.lineTo(x1 - 20, yy + off * 0.2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // ---------- faceoff ----------

  function drawFaceoff(t) {
    if (G.faceT <= 0 || !G.puck) return;
    const p = G.puck;
    ctx.save();
    ctx.strokeStyle = "rgba(255, 212, 77, 0.8)";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.lineDashOffset = -t * 30;
    ctx.globalAlpha = Math.min(1, G.faceT * 1.6);
    ctx.beginPath();
    ctx.arc(p.x, p.y, CFG.PUCK_R + 12 + Math.sin(t * 8) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // ---------- entities ----------

  function drawPuck() {
    const p = G.puck;
    if (!p) return;
    ctx.save();

    // trail
    const n = G.puck.trail.length;
    for (let i = 0; i < n; i++) {
      const s = G.puck.trail[i];
      const a = (i / n) * 0.5 * s.a;
      if (a <= 0.01) continue;
      ctx.globalAlpha = a;
      ctx.fillStyle = "#ffd44d";
      ctx.beginPath();
      ctx.arc(s.x, s.y, CFG.PUCK_R * (0.35 + (i / n) * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // body
    ctx.fillStyle = "#0d0a18";
    ctx.shadowColor = "#ffd44d";
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(p.x, p.y, CFG.PUCK_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffd44d";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // rim highlight + spin mark
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, CFG.PUCK_R - 4, p.spin, p.spin + 1.7);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, p.y, CFG.PUCK_R - 4, p.spin + Math.PI, p.spin + Math.PI + 1.7);
    ctx.stroke();
    ctx.restore();
  }

  function drawMallets() {
    for (const m of G.mallets) {
      if (!m) continue;
      const sp = Math.hypot(m.vx, m.vy);
      ctx.save();

      // motion smear
      if (sp > 40) {
        ctx.globalAlpha = Math.min(0.5, sp / 900);
        ctx.strokeStyle = m.col;
        ctx.lineWidth = m.r * 1.4;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(m.x - m.vx * 0.05, m.y - m.vy * 0.05);
        ctx.lineTo(m.x, m.y);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // disc
      ctx.fillStyle = "rgba(6, 8, 18, 0.9)";
      ctx.shadowColor = m.col;
      ctx.shadowBlur = 10 + Math.min(22, sp * 0.04);
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = m.col;
      ctx.lineWidth = 3;
      ctx.stroke();

      // hub
      ctx.shadowBlur = 0;
      ctx.fillStyle = m.col;
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = m.col;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(m.x - m.r * 0.66, m.y);
      ctx.lineTo(m.x - m.r * 0.42, m.y);
      ctx.moveTo(m.x + m.r * 0.42, m.y);
      ctx.lineTo(m.x + m.r * 0.66, m.y);
      ctx.stroke();

      // zone marker for the guard mallet
      if (m.role === "guard") {
        ctx.globalAlpha = 0.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r + 7, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // ---------- effects ----------

  function drawRipples() {
    ctx.save();
    for (const rp of G.ripples) {
      const k = rp.t / rp.life;
      ctx.globalAlpha = Math.max(0, (1 - k)) * 0.8;
      ctx.strokeStyle = rp.col;
      ctx.lineWidth = 1 + (1 - k) * 2.5;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r + k * rp.grow, 0, Math.PI * 2);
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
    ctx.font = "700 14px " + FONT;
    ctx.textAlign = "center";
    for (const p of G.popups) {
      ctx.globalAlpha = Math.min(1, p.t / 0.5);
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 8;
      ctx.fillText(p.txt, p.x, p.y);
      ctx.shadowBlur = 0;
    }
    ctx.restore();
  }

  // ---------- on-ice banner ----------

  function drawBanner() {
    if (!G.banner || G.banner.t <= 0) return;
    const a = Math.min(1, G.banner.t / 0.6);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = "center";
    ctx.font = "900 30px " + FONT;
    ctx.fillStyle = G.banner.col;
    ctx.shadowColor = G.banner.col;
    ctx.shadowBlur = 16;
    ctx.fillText(G.banner.txt, MIDX, CFG.RINK_Y0 - 22);
    ctx.shadowBlur = 0;
    if (G.banner.sub) {
      ctx.font = "700 13px " + FONT;
      ctx.fillStyle = "#8b83a8";
      ctx.fillText(G.banner.sub, MIDX, CFG.RINK_Y0 - 4);
    }
    ctx.restore();
  }

  // ---------- master draw ----------

  function draw() {
    if (!ctx) return;
    ctx.save();
    if (G.shake > 0) {
      const s = G.shake;
      ctx.translate((Math.random() - 0.5) * 10 * s, (Math.random() - 0.5) * 10 * s);
    }
    drawBg(G.t);
    drawSurface();
    drawMarkings(G.t);
    drawPerk(G.t);
    drawBoards();
    drawGoals(G.t);
    drawLegend();
    drawFaceoff(G.t);
    drawRipples();
    drawMallets();
    drawPuck();
    drawParts();
    drawPopups();
    drawBanner();
    ctx.restore();
  }

  return { init, draw };
})();
