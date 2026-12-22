// Browser driver for game25 (Neon Beat) — dev tooling, NOT part of the game.
//
//   node .devtools/nb-driver.js                 # file:// run
//   URL=http://localhost:8080/game25/index.html node .devtools/nb-driver.js
//
// Drives real Chrome over the real game: menu -> select -> live bot play ->
// pause/resume (verifies the AudioContext clock freezes) -> an
// OfflineAudioContext render that proves the synth makes sound on the beat
// grid -> results -> fail. Screenshots -> /tmp/nb-shots (override with OUT=...)
// Chrome comes from the system install; playwright-core is vendored in .devtools/.
"use strict";

const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright-core");

const REPO = path.resolve(__dirname, "..");
const OUT = process.env.OUT || "/tmp/nb-shots";
const URL = process.env.URL || "file://" + path.join(REPO, "game25", "index.html");
const CHROME = process.env.CHROME || "/usr/bin/google-chrome";

fs.mkdirSync(OUT, { recursive: true });

const errors = [];        // console errors / page errors / failed requests
const checks = [];
let shotIdx = 0;
let failures = 0;

function check(name, ok, detail) {
  const det = detail === undefined || detail === null ? "" : String(detail);
  checks.push({ name, ok: !!ok, detail: det });
  if (!ok) failures++;
  const mark = ok ? " ok " : "FAIL";
  console.log(`[${mark}] ${name}${det ? "  —  " + det : ""}`);
}

async function main() {
  const browser = await chromium.launch({
    executablePath: CHROME,
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--mute-audio",
      "--autoplay-policy=no-user-gesture-required",
    ],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });

  const warnings = [];
  const IGNORE = [/willReadFrequently/];
  const note = (s) => { if (IGNORE.some((re) => re.test(s))) warnings.push(s); else errors.push(s); };

  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") {
      const L = m.location() || {};
      note(`console.${m.type()}: ${m.text()} @ ${L.url || "?"}:${L.lineNumber ?? "?"}`);
    }
  });
  page.on("pageerror", (e) => errors.push("pageerror: " + (e.stack || e.message)));
  page.on("requestfailed", (r) => errors.push(`requestfailed: ${r.url()} (${r.failure() && r.failure().errorText})`));
  page.on("response", (r) => { if (r.status() >= 400) errors.push(`http ${r.status()}: ${r.url()}`); });

  const shot = async (name) => {
    const file = path.join(OUT, `${String(++shotIdx).padStart(2, "0")}-${name}.png`);
    await page.locator("#stage").screenshot({ path: file });
    console.log(`  shot -> ${file}`);
  };
  const sleep = (ms) => page.waitForTimeout(ms);

  // ---------- boot ----------
  await page.goto(URL);
  await sleep(600);
  check("page title is Neon Beat", (await page.title()) === "Neon Beat", await page.title());
  check("no console/page errors after boot", errors.length === 0, errors.slice(0, 3).join(" | "));
  check("boot state is menu", (await page.evaluate(() => G.state)) === "menu");
  check("menu screen visible",
    await page.evaluate(() => !document.getElementById("screen-menu").classList.contains("hidden")));
  const canvasStats = await page.evaluate(() => {
    const c = document.getElementById("game");
    const r = c.getBoundingClientRect();
    return { w: c.width, h: c.height, cssW: Math.round(r.width), cssH: Math.round(r.height) };
  });
  check("canvas has real pixels", canvasStats.w > 0 && canvasStats.h > 0, JSON.stringify(canvasStats));
  await shot("menu");

  // ---------- menu -> select ----------
  await page.click("#btn-play");
  await sleep(200);
  check("state select after PLAY", (await page.evaluate(() => G.state)) === "select");
  const songInfo = await page.evaluate(() => {
    const btns = [...document.querySelectorAll("#song-list .song-btn")];
    return {
      count: btns.length,
      locked: btns.filter((b) => b.className.includes("locked")).length,
      titles: btns.map((b) => b.querySelector(".s-title").textContent),
    };
  });
  check("5 track buttons", songInfo.count === 5, songInfo.titles.join(", "));
  check("4 tracks locked on fresh profile", songInfo.locked === 4, `${songInfo.locked} locked`);
  await shot("select");

  // ---------- start track 1 ----------
  await page.click("#song-list .song-btn:not(.locked)");
  await sleep(400);
  check("state playing after track click", (await page.evaluate(() => G.state)) === "playing");
  check("Music.playing", await page.evaluate(() => Music.playing === true));
  const ctxState = await page.evaluate(() => Audio.ctx && Audio.ctx.state);
  check("AudioContext running after gesture", ctxState === "running", ctxState);
  check("overlay hidden while playing",
    await page.evaluate(() => document.getElementById("overlay").classList.contains("hidden")));

  // real-time clock advances
  const t1 = await page.evaluate(() => Music.songTime());
  await sleep(500);
  const t2 = await page.evaluate(() => Music.songTime());
  check("audio clock advances in real time", t2 - t1 > 0.3 && t2 - t1 < 0.8, `dt=${(t2 - t1).toFixed(3)}s`);

  // ---------- live bot: synthetic key events, ~10 s of real play ----------
  await page.evaluate(() => {
    window.__bot = { hits: 0, stop: false };
    const KEY = ["d", "f", "j", "k"];
    window.__botTimer = setInterval(() => {
      if (window.__bot.stop || G.state !== "playing") return;
      const t = Music.songTime();
      for (const n of G.notes) {
        if (n.judged) continue;
        const dt = n.time - t;
        if (dt <= 0.012 && dt > -0.05) {
          const k = KEY[n.lane];
          document.dispatchEvent(new KeyboardEvent("keydown", { key: k }));
          document.dispatchEvent(new KeyboardEvent("keyup", { key: k }));
          window.__bot.hits++;
        }
      }
    }, 4);
  });
  await sleep(10000);
  const bot = await page.evaluate(() => {
    window.__bot.stop = true;
    clearInterval(window.__botTimer);
    return {
      hits: window.__bot.hits,
      perfect: G.counts.perfect,
      great: G.counts.great,
      good: G.counts.good,
      miss: G.counts.miss,
      combo: G.combo,
      maxCombo: G.maxCombo,
      score: G.score,
      state: G.state,
    };
  });
  check("bot landed hits via real key events", bot.hits >= 8, JSON.stringify(bot));
  check("judgements registered (perfect/great)", bot.perfect + bot.great >= 8,
    `perfect=${bot.perfect} great=${bot.great} good=${bot.good} miss=${bot.miss}`);
  check("combo built up", bot.maxCombo >= 8, `maxCombo=${bot.maxCombo}`);
  check("score accumulated", bot.score > 0, `score=${bot.score}`);
  check("still playing (health survived)", bot.state === "playing", bot.state);

  // analyser sees real signal (visualizer is driven by the music)
  const analyserSum = await page.evaluate(() => {
    if (!Audio.analyser || !Audio.freqData) return -1;
    Audio.analyser.getByteFrequencyData(Audio.freqData);
    return Array.from(Audio.freqData).reduce((a, b) => a + b, 0);
  });
  check("analyser receives non-zero music signal", analyserSum > 0, `sum=${analyserSum}`);
  await shot("playing");

  // ---------- pause freezes the audio clock ----------
  await page.keyboard.press("p");
  await sleep(300);
  check("state paused after P", (await page.evaluate(() => G.state)) === "paused");
  const suspendedState = await page.evaluate(() => Audio.ctx.state);
  check("AudioContext suspended on pause", suspendedState === "suspended", suspendedState);
  const tp1 = await page.evaluate(() => Music.songTime());
  await sleep(700);
  const tp2 = await page.evaluate(() => Music.songTime());
  check("songTime FROZEN while suspended (700 ms real time)", tp1 === tp2,
    `t1=${tp1.toFixed(4)} t2=${tp2.toFixed(4)}`);
  check("pause screen visible",
    await page.evaluate(() => !document.getElementById("screen-pause").classList.contains("hidden")));
  await shot("paused");

  await page.keyboard.press("p");
  await sleep(400);
  check("state playing after resume", (await page.evaluate(() => G.state)) === "playing");
  check("AudioContext running after resume", (await page.evaluate(() => Audio.ctx.state)) === "running");
  const tr1 = await page.evaluate(() => Music.songTime());
  await sleep(400);
  const tr2 = await page.evaluate(() => Music.songTime());
  check("songTime advances again after resume", tr2 > tr1, `${tr1.toFixed(3)} -> ${tr2.toFixed(3)}`);

  // ---------- offline render: the synth makes sound on the beat grid ----------
  const offline = await page.evaluate(async () => {
    const song = SONGS[2]; // midnight-drive, 128 BPM
    const stepDur = (60 / song.bpm) / 4;
    const totalSteps = 4 * 16; // 4 bars
    const dur = totalSteps * stepDur + 1.5;
    const ac = new OfflineAudioContext(2, Math.ceil(44100 * dur), 44100);
    const master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
    const music = ac.createGain(); music.gain.value = 0.22; music.connect(master);
    for (let step = 0; step < totalSteps; step++) {
      scheduleSongStep(ac, music, null, song, step, 0.1 + step * stepDur, stepDur);
    }
    const buf = await ac.startRendering();
    const data = buf.getChannelData(0);
    let sum = 0;
    for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
    const rms = Math.sqrt(sum / data.length);
    const win = 441; // 10 ms
    const env = [];
    for (let w = 0; w + win < data.length; w += win) {
      let s = 0;
      for (let i = w; i < w + win; i++) s += data[i] * data[i];
      env.push(Math.sqrt(s / win));
    }
    const sorted = [...env].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    const kicks = [];
    for (let step = 0; step < totalSteps; step++) {
      if (song.kick[step % 16]) kicks.push(0.1 + step * stepDur);
    }
    let onBeat = 0;
    let worstOffsetMs = 0;
    for (const kt of kicks) {
      const c = Math.round(kt * 100); // 10 ms windows
      let local = 0, localIdx = c;
      for (let w = Math.max(0, c - 4); w <= Math.min(env.length - 1, c + 4); w++) {
        if (env[w] > local) { local = env[w]; localIdx = w; }
      }
      if (local > Math.max(median * 3, 0.02)) {
        onBeat++;
        worstOffsetMs = Math.max(worstOffsetMs, Math.abs(localIdx - c) * 10);
      }
    }
    return { rms, median, kicks: kicks.length, onBeat, worstOffsetMs, seconds: dur };
  });
  check("offline render is not silent", offline.rms > 0.01, `rms=${offline.rms.toFixed(4)}`);
  check("every notated kick produces a transient on the beat grid",
    offline.onBeat === offline.kicks,
    `${offline.onBeat}/${offline.kicks} kicks, worst offset ${offline.worstOffsetMs} ms, median env ${offline.median.toFixed(4)}`);

  // ---------- fast-forward to results ----------
  await page.evaluate(() => {
    for (const n of G.notes) {
      if (!n.judged) {
        n.judged = true; n.result = "perfect";
        G.counts.perfect++; G.combo++;
        G.maxCombo = Math.max(G.maxCombo, G.combo);
        G.score += 300;
      }
    }
    G.health = 100;
    Music.playing = false;      // stop the scheduler for the jump
    Music.startTime -= 1000;    // songTime jumps past the end
  });
  await sleep(400);
  const res = await page.evaluate(() => ({
    state: G.state,
    grade: document.getElementById("res-grade").textContent,
    score: document.getElementById("res-score").textContent,
    acc: document.getElementById("res-acc").textContent,
    flags: document.getElementById("res-flags").textContent,
    resultsVisible: !document.getElementById("screen-results").classList.contains("hidden"),
    menuHidden: document.getElementById("screen-menu").classList.contains("hidden"),
    best: localStorage.getItem("neon-beat-bests-v1"),
  }));
  check("state results after fast-forward", res.state === "results", res.state);
  check("results screen visible, menu hidden (no overlay leak)", res.resultsVisible && res.menuHidden);
  check("grade shown on results", /^[SABCD]$/.test(res.grade), `grade=${res.grade} acc=${res.acc} flags="${res.flags}"`);
  check("score shown on results", Number(res.score) > 0, `score=${res.score}`);
  check("best score persisted to localStorage", !!res.best && res.best.includes("first-light"), (res.best || "null").slice(0, 120));
  await shot("results");

  // ---------- initials entry ----------
  const entryVisible = await page.evaluate(() => !document.getElementById("res-entry").classList.contains("hidden"));
  if (entryVisible) {
    await page.fill("#res-input", "vibe");
    await page.click("#res-form button[type=submit]");
    await sleep(200);
    const savedName = await page.evaluate(() => {
      const m = JSON.parse(localStorage.getItem("neon-beat-bests-v1") || "{}");
      return m["first-light"] && m["first-light"].name;
    });
    check("initials saved (uppercased, 3 chars)", savedName === "VIB", `name=${savedName}`);
  } else {
    check("initials entry offered for a new best", false, "res-entry hidden");
  }

  // ---------- fail flow ----------
  await page.click("#btn-retry");
  await sleep(300);
  check("state playing after RETRY", (await page.evaluate(() => G.state)) === "playing");
  await page.evaluate(() => {
    G.health = 1;
    Music.playing = false;
    Music.startTime -= 1000; // every note auto-misses on the next frame
  });
  await sleep(400);
  const fail = await page.evaluate(() => ({
    state: G.state,
    visible: !document.getElementById("screen-fail").classList.contains("hidden"),
    misses: G.counts.miss,
  }));
  check("state fail after mass miss", fail.state === "fail", `misses=${fail.misses}`);
  check("fail screen visible", fail.visible);
  await shot("fail");

  // ---------- mute + home link ----------
  await page.click("#btn-fail-quit");
  await sleep(200);
  await page.click("#btn-mute");
  check("mute button mutes", await page.evaluate(() => Audio.muted === true));
  await page.click("#btn-mute");
  check("mute button unmutes", await page.evaluate(() => Audio.muted === false));
  const homeHref = await page.evaluate(() => document.getElementById("btn-home").getAttribute("href"));
  check("home link points at the game menu", homeHref === "../index.html", homeHref);

  // ---------- bonus tracks (drop-in game25/songs/ files) ----------
  await page.click("#btn-play");
  await sleep(250);
  const bonusInfo = await page.evaluate(() => {
    const el = document.getElementById("bonus-list");
    if (!el) return null;
    const btns = [...el.querySelectorAll(".song-btn")];
    return {
      count: btns.length,
      locked: btns.filter((b) => b.className.includes("locked")).length,
      titles: btns.map((b) => b.querySelector(".s-title").textContent),
    };
  });
  check("bonus column present with 1 unlocked track",
    !!bonusInfo && bonusInfo.count === 1 && bonusInfo.locked === 0,
    JSON.stringify(bonusInfo));
  if (bonusInfo && bonusInfo.count > 0) {
    await page.click("#bonus-list .song-btn");
    await sleep(350);
    check("bonus track starts playing", (await page.evaluate(() => G.state)) === "playing");
    check("bonus song flagged in data", await page.evaluate(() => !!G.song && G.song.bonus === true),
      await page.evaluate(() => G.song && G.song.id));
    await shot("bonus-playing");
    await page.evaluate(() => quitToMenu());
    await sleep(200);
    check("back to menu after bonus quit", (await page.evaluate(() => G.state)) === "menu");
  } else {
    check("bonus track starts playing", false, "no bonus button found");
    check("bonus song flagged in data", false, "no bonus button found");
  }

  // ---------- summary ----------
  check("no console/page errors in entire run", errors.length === 0, errors.slice(0, 5).join(" | "));
  if (warnings.length) console.log(`  (ignored warnings: ${warnings.length})`);
  await browser.close();

  console.log(`\n${checks.length - failures}/${checks.length} checks passed`);
  console.log(failures ? `${failures} FAILURES` : "ALL CHECKS PASSED");
  process.exit(failures || errors.length ? 1 : 0);
}

main().catch((e) => { console.error("DRIVER CRASH", e); process.exit(2); });
