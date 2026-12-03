# Nonogram Solver — make.fun bounty entry

An exact nonogram solver for the make.fun **"Build the best nonogram solver"**
bounty ($150 USDC, 50 places paid, ends Fri 4 Dec 2026 12:00 UTC).

## What it is

A single Node program, `main.ts`, that reads every puzzle in `/input/<id>/puzzle.txt`
and writes the solved grid to `/output/<id>/solution.txt` — one line per row,
`#` filled, `.` empty. Node 22, standard library only, no dependencies.
It is deterministic: budgets are counts of work (line solves), never wall-clock
time, so two runs on the same input write identical bytes.

## How it solves

`solver.js` (pure logic, no I/O) combines four techniques:

1. **Exact line solving** — for each row/column, forward/backward dynamic
   programming over every placement of its blocks that fits the known cells;
   only the cells every placement agrees on are set. Verified against
   brute-force enumeration on 4,000 random small lines.
2. **Propagation** — rows and columns are re-solved to a fixed point, touching
   only the lines a change dirties (incremental, so each search node is cheap).
3. **Probing** — an unknown cell is tried both ways; a value that contradicts
   is ruled out, and cells both trials agree on are set. Cells are tried
   most-constrained first. Probing runs at the root and at shallow search nodes.
4. **Depth-first search** — branching on the unknown cell whose row and column
   together have the fewest unknowns, with propagation at every node and a
   work budget shared fairly across the ten instances.

## Results (practice set, kit scorer)

| | Score |
|---|---|
| This solver | **600,000** (6/10 solved: i001–i006) |
| House baseline (line-guess 1.0.0) | 200,000 (2/10) |

The same 6/10 held on two fresh sets drawn from the kit generator with random
seeds (600,000 each), so the result is not fitted to the practice set. The four
60–70-size puzzles are nearly unconstrained at the root (on i007, line solving
forces 2 of 4,026 cells), so they need a much larger search than the 60-second
limit allows. Whole practice-set run: ~34 s, well inside the limit.

## Files

- `main.ts` — the entry point: reads `/input`, writes `/output`, fair-share budget.
- `solver.js` — the solver (line DP, propagation, probing, search). Also used by the demo.
- `demo/index.html` — a small browser demo reusing `solver.js`: grid, clues,
  Solve / Step / Check / Reset, three built-in puzzles, paste-your-own puzzle
  input. Open it in a browser (no build step). It does not affect the score.
- `LICENSE` — MIT.

## Run it

```sh
MAKEFUN_INPUT_DIR=<kit>/practice/input MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
```

Then score with the kit scorer:

```sh
MAKEFUN_OUTPUT_DIR=/tmp/out MAKEFUN_REFERENCE_DIR=<kit>/practice/reference \
  MAKEFUN_SCORES_DIR=/tmp/scores node program/scorer/score.ts
```
