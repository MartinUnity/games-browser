# Changelog

One entry per significant change, newest first. Written for future maintainers: why the change exists, what the user asked for, what alternatives were rejected — not a diff summary.

## 2024-12-22 — Built game24: Neon Nonogram

**What:** Created game24 — Neon Nonogram, a picross/logic grid puzzle game with 12 hand-crafted puzzles.

**Why:** The user wanted a puzzle game for game24. Nonogram/picross was chosen as a classic puzzle genre not yet covered in the repo, that doesn't duplicate existing games (game15 = territory-claiming, game18 = block-stacking).

**What changed:**
- Created `game24/` with full file structure: index.html, style.css, levels.js, audio.js, render.js, game.js, README.md
- 12 puzzles from 5x5 (Heart, Smiley) to 15x15 (Phoenix)
- Neon glow effects, timer/hint scoring, high score persistence
- Added card to root `index.html`, entry to root `README.md`
- Model attribution: Mistral Vibe

## 2024-12-22 — AGENTS.md restructured + game24 planned

**What:** Re-wrote the root `AGENTS.md` following the structure from `/home/martin/src/ai/agents-template/AGENTS.md`, and planned game24 as a Nonogram/Picross puzzle game.

**Why:** The user wanted a structured way to onboard AI agents to build new games. The template provides a proven workflow: versioned commits, changelog in lockstep, backlog/handover ledger, evidence log, and test harness patterns.

**What changed:**
- Restructured `AGENTS.md` into: Golden Rules → Build/test/tools → Knowledge model → Versioning → Testing → Where things live → Session protocol
- Preserved all 17 existing golden rules (invariants learned from building games 6 and 23)
- Added Golden Rule 18: model attribution requirement
- Created supporting docs: `BACKLOG.md`, `docs/history/CHANGELOG.md`, `docs/notes.md`, `docs/MODULES.md`
- Planned game24: Neon Nonogram (picross/logic grid puzzle)

**Alternatives rejected:** Keeping the old flat AGENTS.md — it mixed conventions with state and had no structure for handovers between sessions.
