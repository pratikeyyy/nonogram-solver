// Nonogram solver — pure logic, no I/O, no clock, no randomness.
// Written from scratch for the make.fun "Build the best nonogram solver" bounty.
// A grid is an Int8Array, row-major: 0 unknown, 1 filled, 2 empty.
// Clues are arrays of block lengths, one per row (top to bottom) and column (left to right).
//
// Method: exact line solving by forward/backward dynamic programming (every placement of
// a line's blocks that fits its known cells is weighed, and only the cells every placement
// agrees on are set), propagation of rows and columns to a fixed point, probing (try an
// unknown cell both ways; a value that contradicts is ruled out), and depth-first search
// over the remaining unknowns with propagation at every node. All budgets are counts of
// work (line solves / search nodes), never wall-clock time, so two runs always write the
// same bytes.

export const UNKNOWN = 0;
export const FILLED = 1;
export const EMPTY = 2;

/** Parse puzzle.txt text into {width, height, rows, cols}. */
export function parsePuzzle(text) {
  const lines = text.trim().split('\n');
  const [width, height] = lines[0].split(' ').map(Number);
  const clue = (l) => (l.trim() === '0' ? [] : l.trim().split(' ').map(Number));
  return {
    width,
    height,
    rows: lines.slice(1, 1 + height).map(clue),
    cols: lines.slice(1 + height, 1 + height + width).map(clue),
  };
}

/** The block lengths of one line of cells (FILLED runs). */
export function lineClue(cells) {
  const out = [];
  let run = 0;
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] === FILLED) run++;
    else if (run > 0) {
      out.push(run);
      run = 0;
    }
  }
  if (run > 0) out.push(run);
  return out;
}

/** Whether a grid with no unknown cell satisfies every clue. */
export function verify(puzzle, grid) {
  const { width: W, height: H, rows, cols } = puzzle;
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  for (let y = 0; y < H; y++) {
    if (!same(lineClue(grid.subarray(y * W, (y + 1) * W)), rows[y])) return false;
  }
  for (let x = 0; x < W; x++) {
    const col = new Int8Array(H);
    for (let y = 0; y < H; y++) col[y] = grid[y * W + x];
    if (!same(lineClue(col), cols[x])) return false;
  }
  return true;
}

/**
 * One line solved exactly: `cells` (0/1/2) against `clue`, every arrangement of the
 * blocks consistent with the known cells weighed. Writes the cells every arrangement
 * agrees on into `out` and returns true, or returns false when no arrangement fits
 * (a contradiction). `ws` is a reusable workspace (see makeWorkspace).
 *
 * Forward table fwd[j][i]: the first j blocks fit in cells [0, i).
 * Backward table suf[j][i]: blocks j..k-1 fit in cells [i, n).
 * A cell is possibly empty when some split of the blocks leaves it out, and possibly
 * filled when some block placement covers it; a cell both ways possible stays unknown.
 */
export function solveLine(clue, cells, out, ws) {
  const n = cells.length;
  const k = clue.length;
  const W = n + 1;
  const fwd = ws.fwd;
  const suf = ws.suf;
  // Prefix counts of FILLED / EMPTY, so a range check is O(1).
  const fillPre = ws.fillPre;
  const emptyPre = ws.emptyPre;
  fillPre[0] = 0;
  emptyPre[0] = 0;
  for (let i = 0; i < n; i++) {
    fillPre[i + 1] = fillPre[i] + (cells[i] === FILLED ? 1 : 0);
    emptyPre[i + 1] = emptyPre[i] + (cells[i] === EMPTY ? 1 : 0);
  }
  const noFilled = (a, b) => fillPre[b] - fillPre[a] === 0;
  const noEmpty = (a, b) => emptyPre[b] - emptyPre[a] === 0;

  for (let i = 0; i <= n; i++) fwd[i] = noFilled(0, i) ? 1 : 0;
  for (let j = 1; j <= k; j++) {
    const L = clue[j - 1];
    const base = j * W;
    const prev = (j - 1) * W;
    fwd[base] = 0;
    for (let i = 1; i <= n; i++) {
      let ok = 0;
      // Cell i-1 empty: the j blocks already fit in the first i-1 cells.
      if (cells[i - 1] !== FILLED && fwd[base + i - 1]) ok = 1;
      // Block j-1 ends at i-1: it occupies [s, i), with an empty separator before it.
      if (!ok) {
        const s = i - L;
        if (s >= 0 && noEmpty(s, i)) {
          if (s === 0) {
            if (j === 1) ok = 1;
          } else if (cells[s - 1] !== FILLED && fwd[prev + s - 1]) {
            ok = 1;
          }
        }
      }
      fwd[base + i] = ok;
    }
  }
  if (!fwd[k * W + n]) return false;

  const W2 = n + 2;
  for (let i = 0; i <= n; i++) suf[k * W2 + i] = noFilled(i, n) ? 1 : 0;
  for (let j = k - 1; j >= 0; j--) {
    const L = clue[j];
    const base = j * W2;
    const next = (j + 1) * W2;
    suf[base + n] = 0;
    for (let i = n - 1; i >= 0; i--) {
      let ok = 0;
      // Cell i empty: blocks j.. fit in the cells after it.
      if (cells[i] !== FILLED && suf[base + i + 1]) ok = 1;
      // Block j starts at i: it occupies [i, e), with an empty separator after it.
      if (!ok) {
        const e = i + L;
        if (e <= n && noEmpty(i, e)) {
          if (e === n) {
            if (j === k - 1) ok = 1;
          } else if (cells[e] !== FILLED && suf[next + e + 1]) {
            ok = 1;
          }
        }
      }
      suf[base + i] = ok;
    }
  }

  // Possibly empty: some split of the blocks leaves this cell out.
  const canEmpty = ws.canEmpty;
  for (let x = 0; x < n; x++) {
    let e = 0;
    if (cells[x] !== FILLED) {
      for (let j = 0; j <= k; j++) {
        if (fwd[j * W + x] && suf[j * W2 + x + 1]) {
          e = 1;
          break;
        }
      }
    }
    canEmpty[x] = e;
  }
  // Possibly filled: some block placement covers this cell (range-marked per placement).
  const diff = ws.diff;
  for (let i = 0; i <= n; i++) diff[i] = 0;
  for (let j = 0; j < k; j++) {
    const L = clue[j];
    for (let s = 0; s + L <= n; s++) {
      if (!noEmpty(s, s + L)) continue;
      const left = s === 0 ? j === 0 : cells[s - 1] !== FILLED && fwd[j * W + s - 1];
      if (!left) continue;
      const e = s + L;
      const right = e === n ? j === k - 1 : cells[e] !== FILLED && suf[(j + 1) * W2 + e + 1];
      if (!right) continue;
      diff[s]++;
      diff[e]--;
    }
  }
  let run = 0;
  for (let x = 0; x < n; x++) {
    run += diff[x];
    const f = run > 0 && cells[x] !== EMPTY;
    const e = canEmpty[x] === 1;
    if (!f && !e) return false;
    out[x] = f && e ? UNKNOWN : f ? FILLED : EMPTY;
  }
  return true;
}

/** Reusable scratch buffers for solveLine and propagate, sized to the longest line and clue count. */
export function makeWorkspace(maxLen, maxClues) {
  const W = maxLen + 1;
  const W2 = maxLen + 2;
  return {
    fwd: new Uint8Array((maxClues + 1) * W),
    suf: new Uint8Array((maxClues + 1) * W2),
    fillPre: new Int32Array(maxLen + 1),
    emptyPre: new Int32Array(maxLen + 1),
    canEmpty: new Uint8Array(maxLen),
    diff: new Int32Array(maxLen + 1),
    rowBuf: new Int8Array(maxLen),
    rowOut: new Int8Array(maxLen),
    colBuf: new Int8Array(maxLen),
    colOut: new Int8Array(maxLen),
    rowDirty: new Uint8Array(maxLen),
    colDirty: new Uint8Array(maxLen),
  };
}

/**
 * Line solving to a fixed point on `grid` (changed in place). Only the dirty lines are
 * re-solved; a line that changes marks its crossing lines dirty. `dirtyCell` is the one
 * cell that changed since the grid was last at a fixed point (-1: every line is dirty,
 * used for a fresh grid). Returns {status: 'solved' | 'stuck' | 'contradiction', work}
 * where work counts line solves. `budget` caps the line solves; hitting it returns 'stuck'.
 */
export function propagate(puzzle, grid, budget, ws, dirtyCell = -1) {
  const { width: W, height: H, rows, cols } = puzzle;
  const rowDirty = ws.rowDirty;
  const colDirty = ws.colDirty;
  const rowBuf = ws.rowBuf;
  const rowOut = ws.rowOut;
  const colBuf = ws.colBuf;
  const colOut = ws.colOut;
  for (let y = 0; y < H; y++) rowDirty[y] = dirtyCell < 0 ? 1 : 0;
  for (let x = 0; x < W; x++) colDirty[x] = dirtyCell < 0 ? 1 : 0;
  if (dirtyCell >= 0) {
    rowDirty[Math.floor(dirtyCell / W)] = 1;
    colDirty[dirtyCell % W] = 1;
  }
  let work = 0;
  for (let more = true; more; ) {
    more = false;
    for (let y = 0; y < H; y++) {
      if (!rowDirty[y]) continue;
      rowDirty[y] = 0;
      let unknown = 0;
      for (let x = 0; x < W; x++) {
        rowBuf[x] = grid[y * W + x];
        if (rowBuf[x] === UNKNOWN) unknown++;
      }
      if (unknown === 0) continue;
      if (++work > budget) return { status: 'stuck', work };
      if (!solveLine(rows[y], rowBuf.subarray(0, W), rowOut.subarray(0, W), ws))
        return { status: 'contradiction', work };
      for (let x = 0; x < W; x++) {
        if (rowOut[x] !== rowBuf[x]) {
          grid[y * W + x] = rowOut[x];
          colDirty[x] = 1;
          more = true;
        }
      }
    }
    for (let x = 0; x < W; x++) {
      if (!colDirty[x]) continue;
      colDirty[x] = 0;
      let unknown = 0;
      for (let y = 0; y < H; y++) {
        colBuf[y] = grid[y * W + x];
        if (colBuf[y] === UNKNOWN) unknown++;
      }
      if (unknown === 0) continue;
      if (++work > budget) return { status: 'stuck', work };
      if (!solveLine(cols[x], colBuf.subarray(0, H), colOut.subarray(0, H), ws))
        return { status: 'contradiction', work };
      for (let y = 0; y < H; y++) {
        if (colOut[y] !== colBuf[y]) {
          grid[y * W + x] = colOut[y];
          rowDirty[y] = 1;
          more = true;
        }
      }
    }
  }
  for (let i = 0; i < grid.length; i++) {
    if (grid[i] === UNKNOWN) return { status: 'stuck', work };
  }
  return { status: verify(puzzle, grid) ? 'solved' : 'contradiction', work };
}

/** One trial: set one cell, propagate on a copy. Returns {grid, status, work}. */
function trial(puzzle, grid, cell, value, budget, ws) {
  const g = grid.slice();
  g[cell] = value;
  const r = propagate(puzzle, g, budget, ws, cell);
  return { grid: g, status: r.status, work: r.work };
}

/**
 * Probing on `grid` (changed in place): propagate, then try unknown cells both ways;
 * a value that contradicts is ruled out, and cells both trials agree on are set.
 * Cells are tried most-constrained first (fewest unknowns in their row and column),
 * so the informative cells come first on big grids. Passes repeat until one moves
 * nothing. Returns {status, work}. Budget caps work.
 */
export function probe(puzzle, grid, budget, ws, dirtyCell = -1) {
  const { width: W, height: H } = puzzle;
  let work = 0;
  let r = propagate(puzzle, grid, budget, ws, dirtyCell);
  work += r.work;
  if (r.status !== 'stuck' || work > budget) return { status: r.status, work };
  for (let moved = true; moved; ) {
    moved = false;
    // Order the unknown cells by how constrained their row and column are.
    const rowUnknown = new Int32Array(H);
    const colUnknown = new Int32Array(W);
    const cells = [];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (grid[y * W + x] === UNKNOWN) {
          rowUnknown[y]++;
          colUnknown[x]++;
          cells.push(y * W + x);
        }
      }
    }
    cells.sort(
      (a, b) =>
        rowUnknown[Math.floor(a / W)] + colUnknown[a % W] - (rowUnknown[Math.floor(b / W)] + colUnknown[b % W]),
    );
    for (const cell of cells) {
      if (grid[cell] !== UNKNOWN) continue;
      const a = trial(puzzle, grid, cell, FILLED, budget - work, ws);
      work += a.work;
      if (a.status === 'solved') {
        grid.set(a.grid);
        return { status: 'solved', work };
      }
      if (work > budget) return { status: 'stuck', work };
      const b = trial(puzzle, grid, cell, EMPTY, budget - work, ws);
      work += b.work;
      if (work > budget) return { status: 'stuck', work };
      if (a.status === 'contradiction' && b.status === 'contradiction') {
        return { status: 'contradiction', work };
      }
      let changed = false;
      if (a.status === 'contradiction') {
        grid.set(b.grid);
        changed = true;
      } else if (b.status === 'contradiction') {
        grid.set(a.grid);
        changed = true;
      } else {
        for (let i = 0; i < grid.length; i++) {
          if (grid[i] === UNKNOWN && a.grid[i] !== UNKNOWN && a.grid[i] === b.grid[i]) {
            grid[i] = a.grid[i];
            changed = true;
          }
        }
        if (changed) {
          r = propagate(puzzle, grid, budget - work, ws);
          work += r.work;
          if (r.status !== 'stuck') return { status: r.status, work };
          if (work > budget) return { status: 'stuck', work };
        }
      }
      if (changed) moved = true;
    }
  }
  return { status: 'stuck', work };
}

/**
 * The unknown cell to branch on: the one whose row and column together have the
 * fewest unknowns, so the guess is as constrained as possible from both sides.
 */
function branchCell(puzzle, grid) {
  const { width: W, height: H } = puzzle;
  const rowUnknown = new Int32Array(H);
  const colUnknown = new Int32Array(W);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (grid[y * W + x] === UNKNOWN) {
        rowUnknown[y]++;
        colUnknown[x]++;
      }
    }
  }
  let best = -1;
  let bestScore = Infinity;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (grid[y * W + x] === UNKNOWN) {
        const s = rowUnknown[y] + colUnknown[x];
        if (s < bestScore) {
          bestScore = s;
          best = y * W + x;
        }
      }
    }
  }
  return best;
}

/**
 * Depth-first search for one solution. `settle` propagates (and, at the root only,
 * probes) each node; branching tries FILLED then EMPTY on the most constrained line's
 * first unknown cell. `budget` caps total line solves across the whole search, so the
 * search is deterministic: the same puzzle always returns the same grid. Returns
 * {grid|null, work, solved, exhausted}: solved with a full grid, or the best partial
 * grid reached when the budget runs out (exhausted, unsolved), or null on contradiction.
 */
export function search(puzzle, budget, ws, probeBudget = 0, nodeProbeBudget = 0, nodeProbeDepth = 0) {
  const { width: W, height: H } = puzzle;
  const start = new Int8Array(W * H);
  let work = 0;
  let bestPartial = null;
  let bestUnknown = Infinity;
  const settle = (grid, depth, dirtyCell) => {
    let r;
    if (depth === 0 && probeBudget > 0) {
      r = probe(puzzle, grid, Math.min(probeBudget, budget - work), ws, dirtyCell);
    } else if (depth <= nodeProbeDepth && nodeProbeBudget > 0) {
      r = probe(puzzle, grid, Math.min(nodeProbeBudget, budget - work), ws, dirtyCell);
    } else {
      r = propagate(puzzle, grid, budget - work, ws, dirtyCell);
    }
    work += r.work;
    return r.status;
  };
  // Explicit stack: each frame owns its grid; tried 0 = nothing, 1 = FILLED tried, 2 = both.
  // changedCell is the cell set to create this frame's grid (-1 at the root, where the
  // whole grid is dirty); only the root is probed, deeper nodes use propagation.
  const stack = [{ grid: start, cell: -1, tried: 0, changedCell: -1, depth: 0 }];
  while (stack.length > 0) {
    if (work > budget) break;
    const frame = stack[stack.length - 1];
    if (frame.cell === -1) {
      const status = settle(frame.grid, frame.depth, frame.changedCell);
      if (status === 'solved') return { grid: frame.grid, work, solved: true, exhausted: false };
      if (status === 'contradiction') {
        stack.pop();
        continue;
      }
      // Stuck: remember the most-determined partial grid, then branch.
      let unknown = 0;
      for (let i = 0; i < frame.grid.length; i++) if (frame.grid[i] === UNKNOWN) unknown++;
      if (unknown < bestUnknown) {
        bestUnknown = unknown;
        bestPartial = frame.grid.slice();
      }
      frame.cell = branchCell(puzzle, frame.grid);
      if (frame.cell < 0) {
        stack.pop();
        continue;
      }
      frame.tried = 0;
    }
    if (frame.tried === 0) {
      frame.tried = 1;
      const g = frame.grid.slice();
      g[frame.cell] = FILLED;
      stack.push({ grid: g, cell: -1, tried: 0, changedCell: frame.cell, depth: frame.depth + 1 });
    } else if (frame.tried === 1) {
      frame.tried = 2;
      const g = frame.grid.slice();
      g[frame.cell] = EMPTY;
      stack.push({ grid: g, cell: -1, tried: 0, changedCell: frame.cell, depth: frame.depth + 1 });
    } else {
      stack.pop();
    }
  }
  return { grid: bestPartial, work, solved: false, exhausted: work > budget };
}

/**
 * Solve one puzzle within a work budget. Returns {grid, solved, work}.
 * The grid always has the puzzle's size; unsolved cells stay UNKNOWN (the caller
 * prints them as '.'). Probing is used at the root when the puzzle is small enough
 * for it to pay off; larger puzzles rely on search with propagation.
 */
export function solvePuzzle(puzzle, budget) {
  const maxLen = Math.max(puzzle.width, puzzle.height);
  const maxClues = Math.max(
    ...puzzle.rows.map((c) => c.length),
    ...puzzle.cols.map((c) => c.length),
    1,
  );
  const ws = makeWorkspace(maxLen, maxClues);
  // Probing (try an unknown cell both ways) is what cracks puzzles line solving
  // alone cannot finish; it runs at the root with a capped share of the budget,
  // and again at shallow search nodes where the branch constraints help it.
  const probeBudget = Math.floor(budget / 3);
  const nodeProbeBudget = Math.floor(budget / 20);
  const r = search(puzzle, budget, ws, probeBudget, nodeProbeBudget, 2);
  if (r.solved) return { grid: r.grid, solved: true, work: r.work };
  // Search exhausted or the tree ran out: fall back to plain propagation for a partial grid.
  const grid = new Int8Array(puzzle.width * puzzle.height);
  const p = propagate(puzzle, grid, budget, ws);
  void p;
  if (r.grid) {
    // Keep whichever partial grid knows more cells.
    let a = 0;
    let b = 0;
    for (let i = 0; i < grid.length; i++) {
      if (grid[i] !== UNKNOWN) a++;
      if (r.grid[i] !== UNKNOWN) b++;
    }
    if (b > a) return { grid: r.grid, solved: false, work: r.work };
  }
  return { grid, solved: false, work: r.work };
}

/** Render a grid (UNKNOWN prints as '.') as solution.txt text. */
export function gridText(puzzle, grid) {
  const { width: W, height: H } = puzzle;
  const lines = [];
  for (let y = 0; y < H; y++) {
    let s = '';
    for (let x = 0; x < W; x++) s += grid[y * W + x] === FILLED ? '#' : '.';
    lines.push(s);
  }
  return lines.join('\n') + '\n';
}
