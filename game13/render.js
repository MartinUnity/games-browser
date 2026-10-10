// Neon Tether — all canvas drawing (reads shared state, no game logic)

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

let starfield = [];

function initCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = CFG.W * dpr;
  canvas.height = CFG.H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  let seed = 0x9e3779b9;
  const rnd = () => {
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
  starfield = [];
  for (let i = 0; i < 120; i++) {
    starfield.push({
      x: rnd() * CFG.W, y: rnd() * CFG.H,
      s: 1 + rnd() * 1.6, p: rnd() * 6.28, a: 0.25 + rnd() * 0.55,
      color: rnd() < 0.5 ? "#4de0ff" : "#c060ff",
    });
  }
}

function rnd2() { return Math.random(); }

// ---------- background ----------

function drawBg(now) {
  const g = ctx.createLinearGradient(0, 0, 0, CFG.H);
  g.addColorStop(0, "#0a0516");
  g.addColorStop(0.6, "#070312");
  g.addColorStop(1, "#12040f");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CFG.W, CFG.H);
  for (const s of starfield) {
    const a = 0.3 + 0.5 * Math.abs(Math.sin(now / 900 + s.p));
    ctx.globalAlpha = a * s.a;
    ctx.fillStyle = s.color;
    ctx.fillRect(s.x, s.y, s.s, s.s);
  }
  ctx.globalAlpha = 1;
}

// ---------- world ----------

function drawGround() {
  const y = CFG.groundY;
  const lg = ctx.createLinearGradient(0, y - 30, 0, CFG.H);
  lg.addColorStop(0, "rgba(255,70,30,0.9)");
  lg.addColorStop(0.15, "rgba(200,30,20,0.55)");
  lg.addColorStop(1, "rgba(60,6,10,0.95)");
  ctx.fillStyle = lg;
  ctx.fillRect(0, y, CFG.W, CFG.H - y);
  ctx.shadowColor = "#ff4020";
  ctx.shadowBlur = 18;
  ctx.strokeStyle = "#ff7030";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, y);
  ctx.lineTo(CFG.W, y);
  ctx.stroke();
  ctx.shadowBlur = 0;
}

function drawPegs() {
  for (const p of G.pegs) {
    ctx.shadowColor = "#c060ff";
    ctx.shadowBlur = 12;
    ctx.fillStyle = "#3a1d5e";
    ctx.strokeStyle = "#c060ff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // mounting line to ceiling
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(192,96,255,0.5)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x, 0);
    ctx.lineTo(p.x, p.y - 8);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
}

function drawTether() {
  if (!G.tether) return;
  const s = G.ship, p = G.tether.peg;
  ctx.shadowColor = "#4de0ff";
  ctx.shadowBlur = 10;
  ctx.strokeStyle = "#4de0ff";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(s.x, s.y);
  ctx.stroke();
  ctx.shadowBlur = 0;
  // hook ring at ship
  ctx.strokeStyle = "#e6ecff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(s.x, s.y, s.r + 3, 0, Math.PI * 2);
  ctx.stroke();
}

function drawSpikes() {
  for (const sp of G.spikes) {
    ctx.shadowColor = "#ff4020";
    ctx.shadowBlur = 8;
    ctx.fillStyle = "#ff5030";
    const n = Math.max(1, Math.round(sp.w / 20));
    const step = sp.w / n;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const x0 = sp.x + i * step;
      const xm = x0 + step / 2;
      if (i === 0) ctx.moveTo(x0, sp.y);
      ctx.lineTo(xm, sp.y - sp.h);
      ctx.lineTo(x0 + step, sp.y);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.shadowBlur = 0;
}

function drawGems() {
  for (const gem of G.gemArr) {
    if (gem.taken) continue;
    const bob = Math.sin(G.t / 300 + gem.x) * 2.5;
    const cx = gem.x, cy = gem.y + bob;
    const rot = G.t / 500 + gem.x;
    const r = gem.r;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.shadowColor = "#ffe14d";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#ffe14d";
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.5, -r * 0.1);
    ctx.lineTo(0, 0);
    ctx.lineTo(-r * 0.5, -r * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.shadowBlur = 0;
  }
}

function drawShip() {
  const s = G.ship;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.ang);
  ctx.shadowColor = "#4de0ff";
  ctx.shadowBlur = 14;
  ctx.fillStyle = "#4de0ff";
  ctx.beginPath();
  ctx.moveTo(s.r + 4, 0);
  ctx.lineTo(-s.r, s.r * 0.8);
  ctx.lineTo(-s.r * 0.5, 0);
  ctx.lineTo(-s.r, -s.r * 0.8);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#e6ecff";
  ctx.beginPath();
  ctx.arc(-s.r * 0.15, 0, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGoal() {
  const x = G.goalX, y0 = 40, y1 = CFG.groundY;
  ctx.shadowColor = "#3dff8f";
  ctx.shadowBlur = 16;
  // pole
  ctx.strokeStyle = "#e6ecff";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y0);
  ctx.lineTo(x, y1);
  ctx.stroke();
  // flag
  const t = G.t / 200;
  ctx.fillStyle = "#3dff8f";
  ctx.beginPath();
  ctx.moveTo(x, y0);
  ctx.lineTo(x + 44 + Math.sin(t) * 4, y0 + 14);
  ctx.lineTo(x, y0 + 30);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
}

// ---------- particles / flash ----------

function drawParts() {
  ctx.globalCompositeOperation = "lighter";
  for (const p of G.parts) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.col;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
}

function drawFlash() {
  if (G.flash > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, G.flash)})`;
    ctx.fillRect(0, 0, CFG.W, CFG.H);
  }
}

// ---------- frame ----------

function render(t) {
  G.t = t;
  ctx.save();
  if (G.shake > 0) {
    ctx.translate((rnd2() - 0.5) * G.shake, (rnd2() - 0.5) * G.shake);
  }
  drawBg(t);
  ctx.save();
  ctx.translate(-G.camera.x, -G.camera.y);
  drawGround();
  drawSpikes();
  drawPegs();
  drawTether();
  drawGems();
  drawGoal();
  if (G.ship && G.state !== "menu") drawShip();
  drawParts();
  ctx.restore();
  drawFlash();
  ctx.restore();
}
