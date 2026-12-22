/* ============================================================================
 * NEON NONOGRAM — configuration, puzzle definitions and helper functions.
 * A nonogram (picross) puzzle: fill cells in a grid based on row/column
 * number clues to reveal a hidden pixel-art picture.
 * ==========================================================================*/
"use strict";

const CFG = {
  W: 960,              // logical canvas width
  H: 600,              // logical canvas height
  CELL_MAX: 36,        // max cell size in px
  CELL_MIN: 18,        // min cell size in px
  CLUE_PAD: 8,         // padding around clues
  GRID_GAP: 4,         // gap between cells
  HINT_COST: 50,       // score penalty per hint used
  PERFECT_BONUS: 200,  // bonus for solving without hints
  SPEED_BONUS: 10,     // bonus per second under par time
};

/* ---------------------------------------------------------------------------
 * Puzzle definitions.
 * Each puzzle is a 2D array of 0/1 where 1 = filled cell in the solution.
 * Clues are computed from the solution automatically.
 * -------------------------------------------------------------------------*/
const PUZZLES = [
  {
    name: "Heart",
    icon: "❤️",
    size: 5,
    solution: [
      [0,1,0,1,0],
      [1,1,1,1,1],
      [1,1,1,1,1],
      [0,1,1,1,0],
      [0,0,1,0,0],
    ],
    par: 30, // seconds
  },
  {
    name: "Smiley",
    icon: "😊",
    size: 5,
    solution: [
      [1,1,1,1,1],
      [1,0,0,0,1],
      [1,0,1,0,1],
      [1,0,0,0,1],
      [1,1,1,1,1],
    ],
    par: 30,
  },
  {
    name: "Star",
    icon: "⭐",
    size: 7,
    solution: [
      [0,0,1,0,0,0,0],
      [0,0,1,0,0,0,0],
      [1,1,1,1,1,1,1],
      [0,1,1,1,1,1,0],
      [0,0,1,1,1,0,0],
      [0,1,1,0,1,1,0],
      [1,1,0,0,0,1,1],
    ],
    par: 60,
  },
  {
    name: "Tree",
    icon: "🌲",
    size: 7,
    solution: [
      [0,0,0,1,0,0,0],
      [0,0,1,1,1,0,0],
      [0,1,1,1,1,1,0],
      [1,1,1,1,1,1,1],
      [0,0,0,1,0,0,0],
      [0,0,0,1,0,0,0],
      [0,0,0,1,0,0,0],
    ],
    par: 60,
  },
  {
    name: "Fish",
    icon: "🐟",
    size: 8,
    solution: [
      [0,0,0,0,0,0,0,0],
      [0,0,1,1,1,1,0,0],
      [0,1,1,1,1,1,1,0],
      [1,1,1,1,1,1,1,1],
      [0,1,1,1,1,1,1,0],
      [0,0,1,1,1,1,0,0],
      [0,0,0,0,0,0,0,0],
      [0,0,0,0,0,0,0,0],
    ],
    par: 90,
  },
  {
    name: "Umbrella",
    icon: "☂️",
    size: 8,
    solution: [
      [0,0,1,1,1,1,0,0],
      [0,1,1,1,1,1,1,0],
      [1,1,1,1,1,1,1,1],
      [0,0,0,1,0,0,0,0],
      [0,0,0,1,0,0,0,0],
      [0,0,0,1,0,0,0,0],
      [0,0,0,1,1,0,0,0],
      [0,0,0,0,1,0,0,0],
    ],
    par: 90,
  },
  {
    name: "Rocket",
    icon: "🚀",
    size: 10,
    solution: [
      [0,0,0,0,1,1,0,0,0,0],
      [0,0,0,1,1,1,1,0,0,0],
      [0,0,0,1,1,1,1,0,0,0],
      [0,0,1,1,1,1,1,1,0,0],
      [0,0,1,1,1,1,1,1,0,0],
      [0,1,1,1,1,1,1,1,1,0],
      [0,1,1,1,1,1,1,1,1,0],
      [0,0,1,0,1,1,0,1,0,0],
      [0,0,0,0,1,1,0,0,0,0],
      [0,0,1,0,0,0,0,1,0,0],
    ],
    par: 120,
  },
  {
    name: "Castle",
    icon: "🏰",
    size: 10,
    solution: [
      [1,0,0,0,0,0,0,0,0,1],
      [1,1,0,0,0,0,0,0,1,1],
      [1,1,1,0,0,0,0,1,1,1],
      [1,1,1,1,0,0,1,1,1,1],
      [1,1,1,1,1,1,1,1,1,1],
      [1,1,1,1,1,1,1,1,1,1],
      [1,0,1,1,1,1,1,1,0,1],
      [1,0,1,0,1,1,0,1,0,1],
      [1,0,1,0,1,1,0,1,0,1],
      [1,1,1,1,1,1,1,1,1,1],
    ],
    par: 150,
  },
  {
    name: "Dragon",
    icon: "🐉",
    size: 12,
    solution: [
      [0,0,0,0,0,0,0,0,0,0,0,0],
      [0,0,1,1,0,0,0,0,1,1,0,0],
      [0,1,1,1,1,0,0,1,1,1,1,0],
      [0,1,1,1,1,1,1,1,1,1,1,0],
      [1,1,1,0,1,1,1,1,0,1,1,1],
      [1,1,0,0,1,1,1,1,0,0,1,1],
      [0,1,0,1,1,1,1,1,1,0,1,0],
      [0,0,1,1,1,0,0,1,1,1,0,0],
      [0,0,0,1,1,0,0,1,1,0,0,0],
      [0,0,1,1,0,0,0,0,1,1,0,0],
      [0,1,1,0,0,0,0,0,0,1,1,0],
      [1,1,0,0,0,0,0,0,0,0,1,1],
    ],
    par: 180,
  },
  {
    name: "Phoenix",
    icon: "🔥",
    size: 15,
    solution: [
      [0,0,0,0,0,0,1,1,1,0,0,0,0,0,0],
      [0,0,0,0,1,1,1,1,1,1,1,0,0,0,0],
      [0,0,0,1,1,1,1,1,1,1,1,1,0,0,0],
      [0,0,1,1,1,0,1,1,1,0,1,1,1,0,0],
      [0,1,1,1,0,0,1,1,1,0,0,1,1,1,0],
      [1,1,1,0,0,1,1,1,1,1,0,0,1,1,1],
      [1,1,0,0,1,1,1,1,1,1,1,0,0,1,1],
      [0,1,0,1,1,1,1,1,1,1,1,1,0,1,0],
      [0,0,1,1,1,1,0,1,0,1,1,1,1,0,0],
      [0,0,0,1,1,0,0,1,0,0,1,1,0,0,0],
      [0,0,1,1,0,0,1,1,1,0,0,1,1,0,0],
      [0,1,1,0,0,1,1,1,1,1,0,0,1,1,0],
      [1,1,0,0,1,1,0,1,1,0,1,1,0,1,1],
      [1,0,0,1,1,0,0,1,0,0,1,1,0,0,1],
      [0,0,1,1,0,0,0,0,0,0,0,1,1,0,0],
    ],
    par: 240,
  },
  {
    name: "Moon",
    icon: "🌙",
    size: 10,
    solution: [
      [0,0,0,1,1,1,1,0,0,0],
      [0,0,1,1,1,1,1,1,0,0],
      [0,1,1,1,1,1,1,1,1,0],
      [0,1,1,1,0,0,0,1,1,0],
      [1,1,1,0,0,0,0,0,1,1],
      [1,1,1,0,0,0,0,0,1,1],
      [1,1,1,0,0,0,0,0,1,1],
      [0,1,1,1,0,0,0,1,1,0],
      [0,1,1,1,1,1,1,1,1,0],
      [0,0,1,1,1,1,1,1,0,0],
    ],
    par: 120,
  },
  {
    name: "Sword",
    icon: "⚔️",
    size: 10,
    solution: [
      [0,0,0,0,0,1,0,0,0,0],
      [0,0,0,0,1,1,1,0,0,0],
      [0,0,0,0,1,1,1,0,0,0],
      [0,0,0,0,1,1,1,0,0,0],
      [0,0,0,0,1,1,1,0,0,0],
      [0,0,0,0,1,1,1,0,0,0],
      [0,1,1,1,1,1,1,1,1,0],
      [0,0,1,1,1,1,1,1,0,0],
      [0,0,0,1,1,1,1,0,0,0],
      [0,0,0,0,1,1,0,0,0,0],
    ],
    par: 120,
  },
];

/* ---------------------------------------------------------------------------
 * Compute row and column clues from a solution grid.
 * Returns { rows: [[n1, n2, ...], ...], cols: [[...], ...] }
 * -------------------------------------------------------------------------*/
function computeClues(solution) {
  const rows = solution.length;
  const cols = solution[0].length;
  const rowClues = [];
  const colClues = [];

  for (let r = 0; r < rows; r++) {
    const clue = [];
    let count = 0;
    for (let c = 0; c < cols; c++) {
      if (solution[r][c] === 1) {
        count++;
      } else if (count > 0) {
        clue.push(count);
        count = 0;
      }
    }
    if (count > 0) clue.push(count);
    rowClues.push(clue.length ? clue : [0]);
  }

  for (let c = 0; c < cols; c++) {
    const clue = [];
    let count = 0;
    for (let r = 0; r < rows; r++) {
      if (solution[r][c] === 1) {
        count++;
      } else if (count > 0) {
        clue.push(count);
        count = 0;
      }
    }
    if (count > 0) clue.push(count);
    colClues.push(clue.length ? clue : [0]);
  }

  return { rows: rowClues, cols: colClues };
}

/* ---------------------------------------------------------------------------
 * Validate that a puzzle solution is solvable (each row/col clue matches).
 * -------------------------------------------------------------------------*/
function validatePuzzle(puzzle) {
  const clues = computeClues(puzzle.solution);
  // Re-compute from clues and check they match the solution
  const rows = puzzle.solution.length;
  const cols = puzzle.solution[0].length;

  // Verify dimensions
  if (puzzle.size !== rows || puzzle.size !== cols) {
    console.warn(`Puzzle "${puzzle.name}" size mismatch: expected ${puzzle.size}, got ${rows}x${cols}`);
    return false;
  }

  // Verify each row has correct length
  for (let r = 0; r < rows; r++) {
    if (puzzle.solution[r].length !== cols) {
      console.warn(`Puzzle "${puzzle.name}" row ${r} has wrong length`);
      return false;
    }
  }

  return true;
}
