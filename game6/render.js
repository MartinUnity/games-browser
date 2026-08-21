const Render = (() => {
  let canvas, ctx, dpr = 1, bgCanvas = null;

  function resizeCanvas() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(CFG.W * dpr);
    canvas.height = Math.round(CFG.H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function mulberry32(a) {
    return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }

  function buildBg() {
    bgCanvas = document.createElement("canvas");
    bgCanvas.width = CFG.W; bgCanvas.height = CFG.H;
    const c = bgCanvas.getContext("2d");
    const rng = mulberry32(42);
    c.fillStyle = "#06060e";
    c.fillRect(0, 0, CFG.W, CFG.H);
    for (let i = 0; i < CFG.STAR_COUNT; i++) {
      const x = rng() * CFG.W, y = rng() * CFG.H;
      const s = rng() * 1.8 + 0.3;
      const a = rng() * 0.6 + 0.15;
      c.globalAlpha = a;
      c.fillStyle = "#c8c0e0";
      c.beginPath();
      c.arc(x, y, s, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
    for (let i = 0; i < 30; i++) {
      const x = rng() * CFG.W, y = rng() * CFG.H;
      const r = rng() * 40 + 15;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, "rgba(30,20,60,0.15)");
      g.addColorStop(1, "rgba(30,20,60,0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
    c.strokeStyle = "rgba(60,40,100,0.06)";
    c.lineWidth = 1;
    for (let x = 0; x < CFG.W; x += 60) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, CFG.H); c.stroke(); }
    for (let y = 0; y < CFG.H; y += 60) { c.beginPath(); c.moveTo(0, y); c.lineTo(CFG.W, y); c.stroke(); }
  }

  function drawPlayer(p) {
    const ctx2 = ctx;
    const t = G.time;
    ctx2.save();
    ctx2.translate(p.x, p.y);
    const a = Math.atan2(p.ay, p.ax);
    ctx2.rotate(a);
    if (p.hurtFlash && Math.floor(t * 14) % 2 === 0) ctx2.globalAlpha = 0.4;
    ctx2.shadowColor = "#40d0ff";
    ctx2.shadowBlur = 14;
    ctx2.fillStyle = "#20a0d0";
    ctx2.beginPath();
    ctx2.moveTo(16, 0); ctx2.lineTo(-10, -11); ctx2.lineTo(-5, 0); ctx2.lineTo(-10, 11);
    ctx2.closePath(); ctx2.fill();
    ctx2.shadowBlur = 0;
    ctx2.strokeStyle = "#60e8ff"; ctx2.lineWidth = 1.5; ctx2.stroke();
    ctx2.fillStyle = "#30c8f0";
    ctx2.beginPath(); ctx2.arc(-2, 0, 5, 0, Math.PI * 2); ctx2.fill();
    if (p.shield) {
      ctx2.strokeStyle = `rgba(64,208,255,${0.35 + Math.sin(t * 6) * 0.15})`;
      ctx2.lineWidth = 2;
      ctx2.beginPath(); ctx2.arc(0, 0, 19, 0, Math.PI * 2); ctx2.stroke();
    }
    if (p.nukeActive) {
      ctx2.strokeStyle = `rgba(255,255,255,${0.3 + Math.sin(t * 12) * 0.2})`;
      ctx2.lineWidth = 1.5;
      ctx2.beginPath(); ctx2.arc(0, 0, 24 + Math.sin(t * 8) * 3, 0, Math.PI * 2); ctx2.stroke();
    }
    if (p.fireRate === 0) {
      ctx2.fillStyle = "#ffe040";
      ctx2.beginPath(); ctx2.arc(-8, -3, 2, 0, Math.PI * 2); ctx2.fill();
      ctx2.beginPath(); ctx2.arc(-8, 3, 2, 0, Math.PI * 2); ctx2.fill();
    }
    ctx2.restore();
  }

  function drawEnemy(e, idx) {
    const ctx2 = ctx;
    const t = G.time;
    ctx2.save(); ctx2.translate(e.x, e.y);
    const flash = e.hitFlash && Math.floor(t * 16) % 2 === 0;
    const hpRatio = e.hp / e.maxHp;
    ctx2.shadowColor = e.color;
    ctx2.shadowBlur = 10;
    const c = flash ? "#ffffff" : e.color;
    switch (e.type) {
      case "drifter":
        ctx2.fillStyle = c;
        ctx2.beginPath(); ctx2.arc(0, 0, e.r, 0, Math.PI * 2); ctx2.fill();
        ctx2.strokeStyle = "#fff8"; ctx2.lineWidth = 1;
        ctx2.beginPath(); ctx2.arc(0, 0, e.r - 3, 0, Math.PI * 2); ctx2.stroke();
        break;
      case "blitzer":
        ctx2.fillStyle = c;
        ctx2.beginPath();
        const wobble = Math.sin(t * 14 + idx) * 4;
        ctx2.moveTo(e.r, 0); ctx2.lineTo(-e.r * 0.5, -e.r + wobble); ctx2.lineTo(-e.r * 0.8, 0);
        ctx2.lineTo(-e.r * 0.5, e.r - wobble); ctx2.closePath(); ctx2.fill();
        break;
      case "turret":
        ctx2.fillStyle = c;
        ctx2.fillRect(-e.r, -e.r, e.r * 2, e.r * 2);
        ctx2.strokeStyle = "#fff4"; ctx2.lineWidth = 1.5; ctx2.strokeRect(-e.r, -e.r, e.r * 2, e.r * 2);
        ctx2.fillStyle = "#fff8";
        ctx2.beginPath(); ctx2.arc(0, 0, 4, 0, Math.PI * 2); ctx2.fill();
        break;
      case "bruiser":
        ctx2.fillStyle = c;
        ctx2.beginPath(); ctx2.arc(0, 0, e.r, 0, Math.PI * 2); ctx2.fill();
        ctx2.strokeStyle = "#fff4"; ctx2.lineWidth = 2;
        ctx2.beginPath(); ctx2.arc(0, 0, e.r * 0.6, 0, Math.PI * 2); ctx2.stroke();
        ctx2.beginPath(); ctx2.arc(0, 0, e.r * 0.3, 0, Math.PI * 2); ctx2.stroke();
        break;
      case "bomber":
        ctx2.fillStyle = c;
        ctx2.beginPath(); ctx2.arc(0, 0, e.r, 0, Math.PI * 2); ctx2.fill();
        ctx2.fillStyle = "#ff0";
        const pulse = Math.sin(t * 10) * 0.5 + 0.5;
        ctx2.globalAlpha = pulse;
        ctx2.beginPath(); ctx2.arc(0, 0, 4, 0, Math.PI * 2); ctx2.fill();
        ctx2.globalAlpha = 1;
        break;
      case "shooter":
        ctx2.fillStyle = c;
        ctx2.beginPath(); ctx2.arc(0, 0, e.r, 0, Math.PI * 2); ctx2.fill();
        ctx2.fillStyle = "#fff8";
        ctx2.beginPath(); ctx2.arc(0, 0, 5, 0, Math.PI * 2); ctx2.fill();
        ctx2.strokeStyle = "#ff8"; ctx2.lineWidth = 2;
        ctx2.beginPath();
        const aimAngle = Math.atan2(G.player.y - e.y, G.player.x - e.x);
        ctx2.moveTo(e.r - 2, 0);
        ctx2.lineTo((e.r + 8) * Math.cos(aimAngle), (e.r + 8) * Math.sin(aimAngle));
        ctx2.stroke();
        break;
      case "swarm":
        ctx2.fillStyle = c;
        ctx2.beginPath(); ctx2.arc(0, 0, e.r, 0, Math.PI * 2); ctx2.fill();
        break;
      default:
        ctx2.fillStyle = c;
        ctx2.beginPath(); ctx2.arc(0, 0, e.r, 0, Math.PI * 2); ctx2.fill();
    }
    ctx2.shadowBlur = 0;
    if (hpRatio < 1) {
      const bw = e.r * 2;
      ctx2.fillStyle = "#300"; ctx2.fillRect(-bw / 2, -e.r - 7, bw, 3);
      ctx2.fillStyle = "#f44"; ctx2.fillRect(-bw / 2, -e.r - 7, bw * hpRatio, 3);
    }
    ctx2.restore();
  }

  function drawBoss(b) {
    const ctx2 = ctx;
    const t = G.time;
    ctx2.save(); ctx2.translate(b.x, b.y);
    const scale = Math.max(0.3, b.spawnScale);
    ctx2.scale(scale, scale);
    if (b.hitFlash && Math.floor(t * 12) % 2 === 0) ctx2.globalAlpha = 0.5;
    ctx2.shadowColor = b.color;
    ctx2.shadowBlur = 30;
    ctx2.fillStyle = b.color;
    ctx2.beginPath(); ctx2.arc(0, 0, b.r, 0, Math.PI * 2); ctx2.fill();
    ctx2.shadowBlur = 15;
    ctx2.strokeStyle = "#fff6"; ctx2.lineWidth = 2;
    ctx2.beginPath(); ctx2.arc(0, 0, b.r * 0.7, 0, Math.PI * 2); ctx2.stroke();
    ctx2.beginPath(); ctx2.arc(0, 0, b.r * 0.4, 0, Math.PI * 2); ctx2.stroke();
    ctx2.shadowBlur = 0;
    const eyeGlow = Math.sin(t * 3) * 0.3 + 0.7;
    ctx2.fillStyle = `rgba(255,${b.final ? 200 : 100},${b.final ? 50 : 20},${eyeGlow})`;
    ctx2.beginPath(); ctx2.arc(-8, -6, 5, 0, Math.PI * 2); ctx2.fill();
    ctx2.beginPath(); ctx2.arc(8, -6, 5, 0, Math.PI * 2); ctx2.fill();
    ctx2.fillStyle = "#fff";
    ctx2.beginPath(); ctx2.arc(-8, -6, 2, 0, Math.PI * 2); ctx2.fill();
    ctx2.beginPath(); ctx2.arc(8, -6, 2, 0, Math.PI * 2); ctx2.fill();
    if (b.dashState === "windup") {
      ctx2.strokeStyle = `rgba(255,40,40,${0.5 + Math.sin(t * 16) * 0.3})`;
      ctx2.lineWidth = 3;
      ctx2.beginPath(); ctx2.arc(0, 0, b.r + 8 + Math.sin(t * 10) * 4, 0, Math.PI * 2); ctx2.stroke();
    }
    ctx2.shadowBlur = 0;
    const bw = b.r * 2.5;
    ctx2.fillStyle = "#300"; ctx2.fillRect(-bw / 2, -b.r - 14, bw, 5);
    ctx2.fillStyle = b.final ? "#f40" : "#f80"; ctx2.fillRect(-bw / 2, -b.r - 14, bw * (b.hp / b.maxHp), 5);
    ctx2.fillStyle = "#fff"; ctx2.font = "10px monospace"; ctx2.textAlign = "center";
    ctx2.fillText(b.name, 0, -b.r - 18);
    ctx2.restore();
  }

  function drawBullet(b) {
    ctx.save();
    ctx.shadowColor = b.homing ? "#80ff40" : "#40d0ff";
    ctx.shadowBlur = 8;
    ctx.fillStyle = b.homing ? "#80ff40" : "#40d0ff";
    ctx.beginPath(); ctx.arc(b.x, b.y, CFG.BULLET_R, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(b.x, b.y, CFG.BULLET_R * 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  function drawEBullet(eb) {
    ctx.save();
    ctx.shadowColor = eb.color || "#ff6040";
    ctx.shadowBlur = 6;
    ctx.fillStyle = eb.color || "#ff6040";
    ctx.beginPath(); ctx.arc(eb.x, eb.y, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ff8";
    ctx.beginPath(); ctx.arc(eb.x, eb.y, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  function drawPowerup(pu) {
    const ctx2 = ctx;
    const t = G.time;
    ctx2.save(); ctx2.translate(pu.x, pu.y);
    const bob = Math.sin(t * 5) * 4;
    ctx2.translate(0, bob);
    ctx2.shadowColor = pu.color;
    ctx2.shadowBlur = 15;
    ctx2.strokeStyle = pu.color;
    ctx2.lineWidth = 2;
    ctx2.beginPath(); ctx2.arc(0, 0, 12, 0, Math.PI * 2); ctx2.stroke();
    ctx2.fillStyle = pu.color;
    ctx2.font = "12px monospace"; ctx2.textAlign = "center"; ctx2.textBaseline = "middle";
    ctx2.fillText(pu.icon, 0, 0);
    ctx2.shadowBlur = 0;
    ctx2.restore();
  }

  function drawParticle(pt) {
    ctx.save();
    ctx.globalAlpha = pt.life / pt.maxLife;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    if (pt.text) {
      ctx.font = `${pt.size || 12}px monospace`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(pt.text, pt.x, pt.y);
    } else {
      ctx.arc(pt.x, pt.y, pt.size || 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawBackground() {
    if (!bgCanvas) buildBg();
    ctx.drawImage(bgCanvas, 0, 0);
    const t = G.time;
    const grd = ctx.createRadialGradient(CFG.W / 2, CFG.H / 2, 50, CFG.W / 2, CFG.H / 2, 450);
    grd.addColorStop(0, "rgba(20,10,40,0)");
    grd.addColorStop(1, "rgba(10,5,20,0.3)");
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, CFG.W, CFG.H);
  }

  function drawSpawnTelegraph(s) {
    ctx.save();
    ctx.globalAlpha = 0.3 + Math.sin(G.time * 10) * 0.2;
    ctx.strokeStyle = "#f44"; ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r + 10, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.15;
    ctx.fillStyle = "#f00";
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawVignette() {
    const grd = ctx.createRadialGradient(CFG.W / 2, CFG.H / 2, CFG.W * 0.25, CFG.W / 2, CFG.H / 2, CFG.W * 0.7);
    grd.addColorStop(0, "rgba(0,0,0,0)");
    grd.addColorStop(1, "rgba(0,0,0,0.5)");
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, CFG.W, CFG.H);
  }

  function render() {
    const s = G.state;
    drawBackground();
    if (s === "menu") { drawVignette(); return; }
    if (s === "over" || s === "win") { drawVignette(); return; }
    ctx.save();
    if (G.shake > 0) {
      ctx.translate(Math.random() * G.shake - G.shake / 2, Math.random() * G.shake - G.shake / 2);
      G.shake *= 0.85;
      if (G.shake < 0.3) G.shake = 0;
    }
    for (const s2 of G.spawnQueue) drawSpawnTelegraph(s2);
    for (const pu of G.powerups) drawPowerup(pu);
    for (let i = 0; i < G.enemies.length; i++) drawEnemy(G.enemies[i], i);
    if (G.boss) drawBoss(G.boss);
    for (const eb of G.ebullets) drawEBullet(eb);
    for (const b of G.bullets) drawBullet(b);
    drawPlayer(G.player);
    for (const pt of G.particles) drawParticle(pt);
    ctx.restore();
    drawVignette();
  }

  function boot(c) {
    canvas = c;
    ctx = canvas.getContext("2d");
    resizeCanvas();
    buildBg();
    window.addEventListener("resize", resizeCanvas);
    return { resizeCanvas, render };
  }

  return { boot, render };
})();
