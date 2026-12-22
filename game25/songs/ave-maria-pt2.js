/* ============================================================================
 * NEON BEAT — drop-in bonus track: "Ave Maria (Grid)".
 *
 * Contributed by a friend (draft shared 2026-12-22; quoting fixed and the
 * chart validated with tools/chart-check.js — whether the melody actually
 * sounds like Ave Maria is an ears question).
 *
 * To add your own track: copy this file, edit the defineSong block, and add
 * one line to index.html (after songs.js, before audio.js):
 *   <script src="songs/your-file.js"></script>
 * bonus: true  = always unlocked, shown in the BONUS column on the right.
 * Omit bonus   = joins the campaign progression (append at the END of the
 *                load order so existing save data and indices stay stable).
 * tools/chart-check.js validates every file in this directory automatically.
 * ==========================================================================*/
"use strict";

SONGS.push(defineSong({
  id: "ave-maria-pt2",
  title: "Ave Maria (Grid)",
  subtitle: "faster flow",
  bpm: 104, bars: 16, root: 53, leadOct: 12,
  difficulty: 2, drain: 0.45, seed: 1826, color: "#38bdf8",
  bonus: true,
  progression: [0, 3, 4, 0],
  lead: `
    0 - 2 - 4 - 5 - 7 - 5 - 4 - 2 -
    4 - 5 - 4 - 2 - 0 - - - 2 - - -
  `,
  bass: `0 - - 4 - - 3 - - 5 - - 4 - - -`,
  kick:  `x - - - - - - - x - - - x - - -`,
  snare: `- - - - - - - - - - - - - - - -`,
  hat:   `- - x - - - x - - - x - - - x -`,
}));
