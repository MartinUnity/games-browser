/* ============================================================================
 * NEON NONOGRAM — canvas rendering: background, grid, cells, clues, effects.
 * ==========================================================================*/
"use strict";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
let dpr = 1;

function resizeCanvas() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(CFG.W * dpr);
  canvas.height = Math.round(CFG.H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener("resize", resizeCanvas);

/* ------------------------------------------------------------ background -- */
function drawBackground(time) {
  // Base gradient
  const grad = ctx.createLinearGradient(0, 0, 0, CFG.H);
  grad.addColorStop(0, "#0d0d1f");
  grad.addColorStop(0.5, "#0a0a14");
  grad.addColorStop(1, "#0f0a1f");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CFG.W, CFG.H);

  // Subtle animated grid pattern in background
  ctx.strokeStyle = "rgba(0, 240, 255, 0.03)";
  ctx.lineWidth = 1;
  const spacing = 40;
  const offset = (time * 10) % spacing;
  for (let x = -spacing + offset; x < CFG.W; x += spacing) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, CFG.H);
    ctx.stroke();
  }
  for (let y = -spacing + offset; y < CFG.H; y += spacing) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(CFG.W, y);
    ctx.stroke();
  }
}

/* ------------------------------------------------------------------ grid -- */
function drawGrid(puzzle, cellStates, layout, time) {
  const { gridX, gridY, cellSize, cols, rows } = layout;
  const gap = CFG.GRID_GAP;

  // Draw grid background
  ctx.fillStyle = "rgba(5, 6, 20, 0.6)";
  ctx.fillRect(gridX - 2, gridY - 2, cols * cellSize + 4, rows * cellSize + 4);

  // Draw grid border with glow
  ctx.strokeStyle = "rgba(0, 240, 255, 0.4)";
  ctx.lineWidth = 2;
  ctx.shadowColor = "rgba(0, 240, 255, 0.6)";
  ctx.shadowBlur = 10;
  ctx.strokeRect(gridX - 2, gridY - 2, cols * cellSize + 4, rows * cellSize + 4);
  ctx.shadowBlur = 0;

  // Draw cells
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = gridX + c * cellSize;
      const y = gridY + r * cellSize;
      const state = cellStates[r][c]; // 0=empty, 1=filled, 2=marked

      // Cell background
      ctx.fillStyle = "rgba(10, 12, 30, 0.4)";
      ctx.fillRect(x + gap/2, y + gap/2, cellSize - gap, cellSize - gap);

      // Cell border
      ctx.strokeStyle = "rgba(0, 240, 255, 0.1)";
      ctx.lineWidth = 1;
      ctx.strokeRect(x + gap/2, y + gap/2, cellSize - gap, cellSize - gap);

      if (state === 1) {
        // Filled cell with neon glow
        const pulse = 0.7 + 0.3 * Math.sin(time * 4 + r * 0.5 + c * 0.3);
        ctx.fillStyle = `rgba(0, 240, 255, ${pulse})`;
        ctx.shadowColor = "rgba(0, 240, 255, 0.8)";
        ctx.shadowBlur = 12;
        ctx.fillRect(x + gap/2 + 2, y + gap/2 + 2, cellSize - gap - 4, cellSize - gap - 4);
        ctx.shadowBlur = 0;

        // Inner highlight
        ctx.fillStyle = "rgba(255, 255, 255, 0.3)";
        ctx.fillRect(x + gap/2 + 4, y + gap/2 + 4, cellSize - gap - 8, 3);
      } else if (state === 2) {
        // Marked cell (X)
        ctx.strokeStyle = "rgba(255, 45, 149, 0.6)";
        ctx.lineWidth = 2;
        const pad = cellSize * 0.3;
        ctx.beginPath();
        ctx.moveTo(x + pad, y + pad);
        ctx.lineTo(x + cellSize - pad, y + cellSize - pad);
        ctx.moveTo(x + cellSize - pad, y + pad);
        ctx.lineTo(x + pad, y + cellSize - pad);
        ctx.stroke();
      }
    }
  }

  // Draw thicker lines every 5 cells for larger grids
  if (cols >= 10) {
    ctx.strokeStyle = "rgba(0, 240, 255, 0.3)";
    ctx.lineWidth = 2;
    for (let c = 5; c < cols; c += 5) {
      const x = gridX + c * cellSize;
      ctx.beginPath();
      ctx.moveTo(x, gridY);
      ctx.lineTo(x, gridY + rows * cellSize);
      ctx.stroke();
    }
    for (let r = 5; r < rows; r += 5) {
      const y = gridY + r * cellSize;
      ctx.beginPath();
      ctx.moveTo(gridX, y);
      ctx.lineTo(gridX + cols * cellSize, y);
      ctx.stroke();
    }
  }
}

/* ----------------------------------------------------------------- clues -- */
function drawClues(puzzle, clues, layout, cellStates, time) {
  const { gridX, gridY, cellSize, cols, rows } = layout;
  const clueFontSize = Math.max(10, cellSize * 0.35);
  ctx.font = `bold ${clueFontSize}px "Segoe UI", Arial, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Row clues (left side)
  for (let r = 0; r < rows; r++) {
    const clue = clues.rows[r];
    const y = gridY + r * cellSize + cellSize / 2;
    const isComplete = isRowComplete(r, cellStates, puzzle.solution);

    ctx.fillStyle = isComplete ? "rgba(61, 255, 143, 0.9)" : "rgba(0, 240, 255, 0.7)";
    if (isComplete) {
      ctx.shadowColor = "rgba(61, 255, 143, 0.6)";
      ctx.shadowBlur = 8;
    }

    // Draw clue numbers right-aligned
    let x = gridX - CFG.CLUE_PAD;
    for (let i = clue.length - 1; i >= 0; i--) {
      ctx.fillText(clue[i], x, y);
      x -= clueFontSize * 1.2;
    }
    ctx.shadowBlur = 0;
  }

  // Column clues (top side)
  for (let c = 0; c < cols; c++) {
    const clue = clues.cols[c];
    const x = gridX + c * cellSize + cellSize / 2;
    const isComplete = isColComplete(c, cellStates, puzzle.solution);

    ctx.fillStyle = isComplete ? "rgba(61, 255, 143, 0.9)" : "rgba(0, 240, 255, 0.7)";
    if (isComplete) {
      ctx.shadowColor = "rgba(61, 255, 143, 0.6)";
      ctx.shadowBlur = 8;
    }

    // Draw clue numbers bottom-aligned
    let y = gridY - CFG.CLUE_PAD;
    for (let i = clue.length - 1; i >= 0; i--) {
      ctx.fillText(clue[i], x, y);
      y -= clueFontSize * 1.2;
    }
    ctx.shadowBlur = 0;
  }
}

/* -------------------------------------------------------------- effects -- */
function drawParticles(particles) {
  for (const p of particles) {
    const alpha = p.life / p.maxLife;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
}

function drawFloatingText(texts) {
  for (const t of texts) {
    const alpha = t.life / t.maxLife;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = t.color;
    ctx.font = `bold ${t.size}px "Segoe UI", Arial, sans-serif`;
    ctx.textAlign = "center";
    ctx.shadowColor = t.color;
    ctx.shadowBlur = 10;
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
}

/* ------------------------------------------------------------- helpers -- */
function isRowComplete(row, cellStates, solution) {
  for (let c = 0; c < solution[row].length; c++) {
    const expected = solution[row][c];
    const actual = cellStates[row][c] === 1 ? 1 : 0;
    if (expected !== actual) return false;
  }
  return true;
}

function isColComplete(col, cellStates, solution) {
  for (let r = 0; r < solution.length; r++) {
    const expected = solution[r][col];
    const actual = cellStates[r][col] === 1 ? 1 : 0;
    if (expected !== actual) return false;
  }
  return true;
}

function isPuzzleComplete(cellStates, solution) {
  for (let r = 0; r < solution.length; r++) {
    for (let c = 0; c < solution[r].length; c++) {
      const expected = solution[r][c];
      const actual = cellStates[r][c] === 1 ? 1 : 0;
      if (expected !== actual) return false;
    }
  }
  return true;
}

/* ------------------------------------------------------------ main draw -- */
function render(time, dt) {
  drawBackground(time);

  if (G.state === "playing" && G.currentPuzzle) {
    const layout = G.layout;
    drawGrid(G.currentPuzzle, G.cellStates, layout, time);
    drawClues(G.currentPuzzle, G.clues, layout, G.cellStates, time);
  }

  drawParticles(G.particles);
  drawFloatingText(G.floatingTexts);
}
