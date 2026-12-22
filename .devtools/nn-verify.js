// Verification harness for game24 Neon Nonogram fixes — dev tooling, NOT part of the game.
// Covers: audio constructor shadowing, grid layout, click mapping, HUD/topbar overlap,
// completion flow. Run: node .devtools/nn-verify.js
"use strict";

const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright-core");

const REPO = path.resolve(__dirname, "..");
const URL = "file://" + path.join(REPO, "game24", "index.html");
const CHROME = process.env.CHROME || "/usr/bin/google-chrome";
const OUT = "/tmp/nn-shots";
fs.mkdirSync(OUT, { recursive: true });

const checks = [];
function check(name, ok, detail) {
  checks.push({ name, ok: !!ok });
  console.log(`[${ok ? " ok " : "FAIL"}] ${name}${detail ? "  —  " + detail : ""}`);
}

async function newPage(browser, dpr) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: dpr });
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  return page;
}

// Click the center of logical canvas cell (r,c); returns nothing.
async function clickCell(page, r, c, button = "left") {
  const pt = await page.evaluate(({ r, c }) => {
    const L = G.layout;
    const rect = document.getElementById("game").getBoundingClientRect();
    const mx = L.gridX + c * L.cellSize + L.cellSize / 2;
    const my = L.gridY + r * L.cellSize + L.cellSize / 2;
    return { x: rect.x + mx * (rect.width / 960), y: rect.y + my * (rect.height / 600) };
  }, { r, c });
  await page.mouse.click(pt.x, pt.y, { button });
  await page.waitForTimeout(60);
}

async function cellStates(page) {
  return page.evaluate(() => JSON.stringify(G.cellStates));
}

async function main() {
  const browser = await chromium.launch({
    executablePath: CHROME,
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--mute-audio"],
  });

  /* ---------- dpr=1 main pass ---------- */
  const page = await newPage(browser, 1);
  await page.goto(URL);
  await page.waitForTimeout(400);

  // Real UI flow: PLAY -> first puzzle button (Heart 5x5). First real gesture.
  await page.click("#btn-play");
  await page.waitForTimeout(200);
  await page.click(".puzzle-btn:first-child");
  await page.waitForTimeout(200);

  // A) audio: no constructor shadowing error, music element created
  const audioErr = page.errors.find(e => /Audio is not a constructor/.test(e));
  check("A1 no 'Audio is not a constructor' pageerror", !audioErr, audioErr || "");
  const musicOk = await page.evaluate(() =>
    !!(window.Audio && G && typeof Audio !== "undefined" && Audio.music && Audio.music instanceof HTMLAudioElement));
  check("A2 music HTMLAudioElement created on first gesture", musicOk);

  // B) layout for all 12 puzzles
  const layouts = await page.evaluate(() => {
    const out = [];
    for (let i = 0; i < PUZZLES.length; i++) {
      selectPuzzle(i);
      const L = G.layout;
      const gW = L.cellSize * L.cols, gH = L.cellSize * L.rows;
      const blockW = (L.clueW || 0) + gW, blockH = (L.clueH || 0) + gH;
      out.push({
        name: PUZZLES[i].name, size: PUZZLES[i].size, cellSize: L.cellSize, gW, gH,
        fits: L.gridX >= 0 && L.gridY >= 0 && L.gridX + gW <= 960 && L.gridY + gH <= 600,
        cluesFit: L.gridX - (L.clueW || 0) >= 0 && L.gridY - (L.clueH || 0) >= 64,
        bigEnough: gW >= 300,
        centeredX: Math.abs(L.gridX - (L.clueW || 0) + blockW / 2 - 480) <= 2,
        centeredY: Math.abs(L.gridY - (L.clueH || 0) + blockH / 2 - 332) <= 2,
      });
    }
    return out;
  });
  for (const L of layouts) {
    check(`B layout ${L.name} ${L.size}x${L.size}: cell=${L.cellSize} grid=${L.gW}px fits=${L.fits} cluesFit=${L.cluesFit} big=${L.bigEnough} cX=${L.centeredX} cY=${L.centeredY}`,
      L.fits && L.cluesFit && L.bigEnough && L.centeredX && L.centeredY);
  }

  // C) click mapping on Sword 10x10 (index 11)
  await page.evaluate(() => selectPuzzle(11));
  await page.waitForTimeout(100);
  await clickCell(page, 0, 0);
  await clickCell(page, 3, 4);
  await clickCell(page, 9, 9);
  let st = JSON.parse(await cellStates(page));
  check("C1 clicks fill exactly (0,0),(3,4),(9,9)",
    st[0][0] === 1 && st[3][4] === 1 && st[9][9] === 1 &&
    st.flat().filter(v => v === 1).length === 3, JSON.stringify(st.flat().filter(v => v !== 0)));
  await clickCell(page, 3, 4);
  st = JSON.parse(await cellStates(page));
  check("C2 second click on (3,4) unfills it", st[3][4] === 0);
  await clickCell(page, 2, 2, "right");
  st = JSON.parse(await cellStates(page));
  check("C3 right-click marks (2,2) as X", st[2][2] === 2);
  await clickCell(page, 2, 2, "right");
  st = JSON.parse(await cellStates(page));
  check("C4 right-click again clears mark", st[2][2] === 0);
  // click far outside the grid -> no change
  const before = await cellStates(page);
  await page.mouse.click(170, 120); // near canvas top-left, outside grid
  await page.waitForTimeout(60);
  check("C5 click outside grid changes nothing", (await cellStates(page)) === before);

  // E) HUD clears the topbar while playing
  const overlap = await page.evaluate(() => {
    const hud = document.getElementById("hud").getBoundingClientRect();
    const top = document.getElementById("topbar").getBoundingClientRect();
    return { hudRight: hud.right, topLeft: top.left, hudHidden: document.getElementById("hud").classList.contains("hidden") };
  });
  check("E hud does not overlap topbar", !overlap.hudHidden && overlap.hudRight <= overlap.topLeft + 1,
    `hudRight=${overlap.hudRight.toFixed(0)} topLeft=${overlap.topLeft.toFixed(0)}`);

  // D) completion flow: fill solution programmatically -> level complete screen
  await page.evaluate(() => {
    G.cellStates = G.currentPuzzle.solution.map(r => r.slice());
    checkPuzzleComplete();
  });
  await page.waitForTimeout(1200);
  const done = await page.evaluate(() => ({
    state: G.state,
    screenVisible: !document.getElementById("screen-level-complete").classList.contains("hidden"),
  }));
  check("D puzzle completion shows level-complete screen", done.state === "levelComplete" && done.screenVisible, JSON.stringify(done));

  // Screenshots of three sizes
  for (const [idx, name] of [[0, "heart-5x5"], [11, "sword-10x10"], [9, "phoenix-15x15"]]) {
    await page.evaluate((i) => selectPuzzle(i), idx);
    await page.waitForTimeout(150);
    await page.locator("#stage").screenshot({ path: path.join(OUT, `fix-${name}.png`) });
  }

  const errs1 = page.errors.filter(e => !/Audio is not a constructor/.test(e));
  check("F no other pageerrors (dpr=1)", errs1.length === 0, errs1.join(" | "));
  await page.close();

  /* ---------- dpr=2 pass: click mapping under retina scaling ---------- */
  const page2 = await newPage(browser, 2);
  await page2.goto(URL);
  await page2.waitForTimeout(400);
  await page2.evaluate(() => selectPuzzle(11));
  await page2.waitForTimeout(100);
  await clickCell(page2, 5, 5);
  await clickCell(page2, 0, 9);
  const st2 = JSON.parse(await cellStates(page2));
  check("G dpr=2 clicks map to correct cells", st2[5][5] === 1 && st2[0][9] === 1 &&
    st2.flat().filter(v => v === 1).length === 2);
  await page2.close();

  await browser.close();

  const failed = checks.filter(c => !c.ok);
  console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
  process.exit(failed.length ? 1 : 0);
}

main().catch(e => { console.error(e); process.exit(1); });
