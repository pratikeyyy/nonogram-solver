// Nonogram solver — make.fun "Build the best nonogram solver" bounty entry.
// Reads /input/<id>/puzzle.txt for every instance id found and writes
// /output/<id>/solution.txt for each: one line per row, '#' filled, '.' empty.
// Node 22, standard library only. Deterministic: budgets are counts of work
// (line solves), never wall-clock time, so two runs write identical bytes.

import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { parsePuzzle, solvePuzzle, gridText, UNKNOWN } from './solver.js';

const INPUT_DIR = process.env.MAKEFUN_INPUT_DIR || '/input';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// Total work for the whole set, in line solves. The puzzles are ordered small to
// large, so an even share per remaining puzzle leaves the cheap small ones solved
// quickly and most of the budget for the big ones. Sized so the whole run stays
// well inside the 60-second limit on one CPU.
const TOTAL_BUDGET = 1_200_000;

function main() {
  const ids = readdirSync(INPUT_DIR)
    .filter((d) => existsSync(join(INPUT_DIR, d, 'puzzle.txt')))
    .sort();
  let budget = TOTAL_BUDGET;
  let solved = 0;
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    const puzzle = parsePuzzle(readFileSync(join(INPUT_DIR, id, 'puzzle.txt'), 'utf8'));
    const remaining = ids.length - i;
    // A fair share of what is left: a puzzle that finishes early leaves its share
    // for the later, harder ones, and no puzzle can starve the ones after it.
    const share = Math.max(50_000, Math.floor(budget / remaining));
    const t0 = Date.now();
    const r = solvePuzzle(puzzle, Math.min(share, budget));
    budget -= r.work;
    const outDir = join(OUTPUT_DIR, id);
    mkdirSync(outDir, { recursive: true });
    writeFileSync(join(outDir, 'solution.txt'), gridText(puzzle, r.grid));
    let unknown = 0;
    for (let c = 0; c < r.grid.length; c++) if (r.grid[c] === UNKNOWN) unknown++;
    if (r.solved) solved++;
    console.error(
      `${id}: ${puzzle.width}x${puzzle.height} ${r.solved ? 'SOLVED' : `partial (${unknown} unknown)`} work=${r.work} ${Date.now() - t0}ms`,
    );
  }
  console.error(`solved ${solved}/${ids.length}`);
}

main();
