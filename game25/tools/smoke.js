// Headless smoke test for game25 — boots the real scripts through the DOM /
// canvas / Web Audio harness (tools/harness.js) and plays whole runs with the
// audio clock under test control:
//   menu -> select -> a full PERFECT bot run -> results -> initials submit
//   -> unlock progression -> a full MISS bot run -> fail -> pause/resume
//   -> keyboard input path -> empty-press and typing-guard checks.
// Any exception, blank frame or non-finite canvas argument is reported.
// Run: node tools/smoke.js
"use strict";
const path = require("path");
const createHarness = require("./harness");

const h = createHarness(path.resolve(__dirname, ".."), { quiet: true });
const R = h.R;

let failures = 0;
function check(name, ok, detail) {
  if (!ok) failures++;
  console.log(`[${ok ? " ok " : "FAIL"}] ${name}${detail ? "  — " + detail : ""}`);
}

// ---------- boot ----------
h.frame(4);
check("no load/frame errors after boot", h.errors.length === 0, h.errors.slice(0, 3).join(" | "));
check("boot state is menu", R("G.state") === "menu");
h.frameOps("menu", { min: 15 });
check("menu screen visible", !h.getEl("screen-menu").classList.contains("hidden"));

// ---------- menu -> select ----------
h.click("btn-play");
h.frame(2);
check("state select after PLAY", R("G.state") === "select");
const songBtns = h.getEl("song-list").children;
check("song list has 5 buttons", songBtns.length === 5, `${songBtns.length}`);
check("only first song unlocked at fresh start",
  !songBtns[0].className.includes("locked") &&
  songBtns.slice(1).every((b) => b.className.includes("locked")));

// ---------- start song 1 ----------
songBtns[0].click();
h.frame(2);
check("state playing after song click", R("G.state") === "playing");
check("Music.playing", R("Music.playing") === true);
check("chart loaded", R("G.notes.length") > 0, `${R("G.notes.length")} notes`);
check("count-in: songTime negative at start", R("Music.songTime()") < 0,
  `songTime ${R("Music.songTime()").toFixed(2)}`);
check("overlay hidden while playing", h.getEl("overlay").classList.contains("hidden"));

// ---------- empty press during count-in is free ----------
const st1 = R("Music.startTime");
h.setAudioTime(st1 - 1.0);
const countsBefore = JSON.stringify(R("G.counts"));
h.key("d", true); h.key("d", false);
check("empty press during count-in changes nothing",
  JSON.stringify(R("G.counts")) === countsBefore && R("G.score") === 0);

// ---------- mid-song render sanity ----------
h.setAudioTime(st1 + 5);
h.frameOps("playing-mid", { min: 40 });

// ---------- perfect bot: hit every note at its exact time ----------
// (re-start clean so the count-in press test above doesn't matter)
R("startSong")(0);
h.frame(1);
const st = R("Music.startTime");
const notes = R("G.notes").map((n) => ({ time: n.time, lane: n.lane }));
const total = notes.length;
let i = 0;
while (i < total) {
  const t = notes[i].time;
  h.setAudioTime(st + t);
  let j = i;
  while (j < total && notes[j].time === t) { R("hitLane")(notes[j].lane); j++; }
  i = j;
  h.frame(1);
}
check("perfect bot: all notes judged", R("G.notes.every((n) => n.judged)"));
check("perfect bot: every note PERFECT",
  R("G.counts.perfect") === total && R("G.counts.miss") === 0,
  `perfect=${R("G.counts.perfect")}/${total} miss=${R("G.counts.miss")}`);
check("perfect bot: combo == maxCombo == note count",
  R("G.combo") === total && R("G.maxCombo") === total);
check("perfect bot: score > 0", R("G.score") > 0, `score ${R("G.score")}`);

// ---------- finish -> results ----------
h.setAudioTime(st + R("songDuration")(R("G.song")) + 2);
h.frame(3);
check("state results after song end", R("G.state") === "results");
check("grade S for all-perfect run", R("G.result.grade") === "S");
check("accuracy 100", Math.abs(R("G.result.acc") - 100) < 1e-9);
check("ALL PERFECT flag set", R("G.result.ap") === true);
check("NEW BEST flag set on first clear", R("G.result.isNew") === true);
check("best saved to localStorage", !!h.store.get("neon-beat-bests-v1"));
check("results screen visible", !h.getEl("screen-results").classList.contains("hidden"));
check("overlay visible on results", !h.getEl("overlay").classList.contains("hidden"));
check("menu screen hidden (no overlay leak)", h.getEl("screen-menu").classList.contains("hidden"));
check("pause screen hidden (no overlay leak)", h.getEl("screen-pause").classList.contains("hidden"));

// ---------- initials submit updates the stored name ----------
h.getEl("res-input").value = "zb";
h.getEl("res-form").submit();
const saved = JSON.parse(h.store.get("neon-beat-bests-v1"));
check("initials saved uppercased", saved["first-light"] && saved["first-light"].name === "ZB",
  JSON.stringify(saved["first-light"]));

// ---------- unlock progression ----------
check("song 2 unlocked after clearing song 1", R("BestScores.isUnlocked(1)") === true);
check("song 3 still locked", R("BestScores.isUnlocked(2)") === false);

// ---------- fail bot: never hit anything ----------
h.click("btn-retry");
h.frame(2);
check("state playing after retry", R("G.state") === "playing");
const st2 = R("Music.startTime");
let guard = 0;
while (R("G.state") === "playing" && guard++ < 4000) {
  h.setAudioTime(st2 + guard * 0.05);
  h.frame(1);
}
check("fail state reached by missing notes", R("G.state") === "fail",
  `after ${(guard * 0.05).toFixed(1)}s, misses=${R("G.counts.miss")}`);
check("misses recorded", R("G.counts.miss") > 0);
check("fail screen visible", !h.getEl("screen-fail").classList.contains("hidden"));
check("results screen hidden after fail", h.getEl("screen-results").classList.contains("hidden"));

// ---------- pause / resume ----------
h.click("btn-fail-retry");
h.frame(2);
const st3 = R("Music.startTime");
h.setAudioTime(st3 + 1.0);
h.frame(1);
R("togglePause")();
check("paused state", R("G.state") === "paused");
check("AudioContext suspended on pause", R("Audio.ctx.state") === "suspended");
const tFrozen = R("Music.songTime()");
h.frame(10);
check("songTime frozen while paused", R("Music.songTime()") === tFrozen,
  `t=${tFrozen.toFixed(3)}`);
check("pause screen visible", !h.getEl("screen-pause").classList.contains("hidden"));
R("togglePause")();
check("resumed state", R("G.state") === "playing");
check("AudioContext running after resume", R("Audio.ctx.state") === "running");

// ---------- keyboard input path ----------
const n0 = R("G.notes").find((n) => n.lane === 0 && !n.judged);
h.setAudioTime(R("Music.startTime") + n0.time);
h.key("d", true); h.key("d", false);
check("keyboard hit on lane 0 registers PERFECT",
  R("G.counts.perfect") >= 1, `perfect=${R("G.counts.perfect")}`);

// ---------- typing guard: keys ignored while an input is focused ----------
h.R("document.activeElement = { tagName: 'INPUT' }");
h.key("p", true);
check("pause key ignored while typing in an input", R("G.state") === "playing");
h.R("document.activeElement = null");

// ---------- mute toggle ----------
h.key("m", true);
check("mute key mutes", R("Audio.muted") === true);
h.key("m", true);
check("mute key unmutes", R("Audio.muted") === false);

// ---------- quit ----------
R("quitToMenu")();
check("menu state after quit", R("G.state") === "menu");
check("Music stopped after quit", R("Music.playing") === false);
check("menu screen visible after quit", !h.getEl("screen-menu").classList.contains("hidden"));

// ---------- interval pump backup runs clean ----------
h.runIntervals();
check("interval pump runs without errors", h.errors.length === 0, h.errors.slice(0, 3).join(" | "));

// ---------- bonus tracks (drop-in game25/songs/ files) ----------
h.click("btn-play");
h.frame(2);
check("state select after PLAY (bonus flow)", R("G.state") === "select");
const bonusBtns = h.getEl("bonus-list").children;
check("bonus list has 1 track", bonusBtns.length === 1, `${bonusBtns.length} buttons`);
check("campaign list still has 5 tracks", h.getEl("song-list").children.length === 5,
  `${h.getEl("song-list").children.length} buttons`);
if (bonusBtns.length === 1) {
  check("bonus track unlocked without clearing anything", !bonusBtns[0].className.includes("locked"));
  bonusBtns[0].click();
  h.frame(2);
  check("state playing after bonus track click", R("G.state") === "playing");
  check("bonus song flagged in data", R("G.song.bonus") === true, R("G.song.id"));
  // perfect-bot the bonus song, same pattern as the campaign perfect bot
  const bst = R("Music.startTime");
  const bnotes = R("G.notes").map((n) => ({ time: n.time, lane: n.lane }));
  let bi = 0;
  while (bi < bnotes.length) {
    const t = bnotes[bi].time;
    h.setAudioTime(bst + t);
    let bj = bi;
    while (bj < bnotes.length && bnotes[bj].time === t) { R("hitLane")(bnotes[bj].lane); bj++; }
    bi = bj;
    h.frame(1);
  }
  h.setAudioTime(bst + R("songDuration")(R("G.song")) + 2);
  h.frame(3);
  check("bonus results reached", R("G.state") === "results");
  check("NEXT TRACK hidden on bonus results", h.getEl("btn-next").classList.contains("hidden"));
  const savedMap = JSON.parse(h.store.get("neon-beat-bests-v1") || "{}");
  check("bonus best saved under its own id", !!savedMap["ave-maria-pt2"]);
  R("quitToMenu")();
  h.frame(1);
  check("menu counter counts campaign tracks only",
    h.getEl("menu-cleared").textContent === "TRACKS CLEARED 1/5",
    h.getEl("menu-cleared").textContent);
} else {
  check("bonus track playable end-to-end", false, "no bonus button found");
}

// ---------- summary ----------
check("no harness errors in entire run", h.errors.length === 0, h.errors.slice(0, 5).join(" | "));
console.log(failures ? `\n${failures} FAILURES` : "\nALL CHECKS PASSED");
process.exit(failures || h.errors.length ? 1 : 0);
