# SUBMIT — make.fun "Build the best nonogram solver" bounty

## Bounty facts (from the make.fun page and kit, opened 3 Dec 2026)

- **Bounty:** "Build the best nonogram solver, 2 December 2026"
- **URL:** https://make.fun/bounty/nonogram-solver-01-run-20261202
- **Reward:** $150 USDC, 50 places paid — 1st $30, 2nd $18, 3rd $12, 4th $9, 5th $6,
  6th–8th $4 each, 9th–11th $3 each, 12th–26th $2 each, 27th–50th $1 each.
- **Deadline:** Fri 4 Dec 2026 12:00 UTC (17:30 IST). Entries opened 2 Dec 2026 12:00 UTC.
  Escrow $150 USDC locked on Solana since 2026-12-01 12:07:20 UTC. Max 10
  submissions/day, 20 total.
- **What to build:** a CODE bounty (program/v1), NOT a game. The scored artifact is a
  Node program, `main.ts` at the repo root (Node 22, stdlib only, nothing installed).
  It reads `/input/<id>/puzzle.txt` and writes `/output/<id>/solution.txt` for 10
  instances (i001–i010), in one run of at most 60 seconds for the whole set, 1 CPU,
  512 MB. Two executions must write identical bytes (deterministic). Whole repo
  ≤ 1 MiB (1,048,576 bytes).
- **Score:** 1,000 × mean checker points, max 1,000,000. The checker gives 1,000
  points only for a grid satisfying every row and column clue; any other grid 0
  (no partial credit, no time term). A reward needs every instance answered in the
  stated format AND a score strictly above the house baseline line-guess 1.0.0.
  Tie-break: smaller entry size, then earlier receipt.
- **Instances:** 10 puzzles of mixed sizes, drawn by the published generator
  (plants a random grid, computes clues, keeps only puzzles line solving alone
  cannot finish). Tiers: 2 of 15–25 a side at density 0.58–0.66, 2 of 20–30 at
  0.58–0.64, 2 of 40–50 at 0.5–0.56, 4 of 60–70 at 0.49–0.53. Scored set is a fresh
  draw from drand round 34527612, first emitted once the final phase starts
  (4 Dec 2026 12:10 UTC).
- **Transcripts:** NOT required for this competition (per kit RULES.txt); may be
  sent optionally with `--bundle`.

## Correction to the original task

The task's step 3 asked for a browser app/game with UI (grid, clues, solve/step/
reset, win state, built-in puzzles) following the Sunset GP game pattern. That
pattern does **not** apply here: this bounty scores ONLY `main.ts`; a browser game
would score 0. The solver program is the entry. A small browser demo is included
anyway in `demo/` (reuses the same `solver.js`, does not affect the score).
Step 4's screenshots/dossier requirement also does not apply to program bounties.

## What was built (this session, original code)

- `main.ts` — entry point: reads `/input`, writes `/output`, fair-share work budget.
- `solver.js` — exact DP line solver (verified against brute force on 4,000 random
  lines), incremental propagation to a fixed point, focused probing (most-constrained
  cells first, at the root and shallow search nodes), depth-first search with
  propagation at every node. Deterministic work-count budgets, no clock, no randomness.
- `demo/index.html` — browser demo reusing `solver.js` (Solve/Step/Check/Reset,
  3 built-in puzzles, paste-your-own input). No Chromium on this VM, so it was
  verified by syntax check + solving its three puzzles in Node (all solve and verify).
- `LICENSE` (MIT), `README.md`.

## Results (kit scorer, official)

| Set | Score | Solved |
|---|---|---|
| Practice set | **600,000** | 6/10 (i001–i006) |
| Fresh generated set 1 (random seed) | **600,000** | 6/10 |
| Fresh generated set 2 (random seed) | **600,000** | 6/10 |
| House baseline line-guess 1.0.0 (practice) | 200,000 | 2/10 |

Practice-set run: ~34 s (limit 60 s). Determinism verified: two runs wrote
identical bytes (`diff -r` clean). The four 60–70-size puzzles are nearly
unconstrained at the root (on i007, line solving forces 2 of 4,026 cells), so
they need a much larger search than the 60-second limit allows.

## Kit check result (3 Dec 2026 ~20:45 IST)

```
node cli/makefun.mjs check --kit . --repo <entry> --worktree
kit nonogram-solver-01-run-20261202 dev: verified 46 files
5 passed, 0 failed, 15 skipped, 5 checked at submission
```

Passes: competition_open, snapshot (5 files, 31,084 bytes), license_osi (MIT),
entrypoint (main.ts → node22), entry_size (31,084 ≤ 1,048,576 bytes).
Skips: transcripts gates do not bind (not required for this bounty).
At submission (need the repo on GitHub): repo_public, repo_owner, repo_created_after_open,
commit_in_repo, duplicate_snapshot.

## Remaining steps (parent/human — do NOT do these as this subagent)

1. **Create a new public GitHub repo** (after 2 Dec 2026 12:00 UTC — a fresh repo;
   the racing-game repo `sunset-gp` is a different entry, do not reuse it).
   Owner must be the make.fun account's linked GitHub login (`pratikeyy`), or
   commit `.makefun/owner.json` naming one of the account's entry wallets.
2. **Push these files** (31,084 bytes total): `main.ts`, `solver.js`, `LICENSE`,
   `README.md`, `demo/index.html`. Nothing else.
3. **Optional:** build a transcript bundle (`--bundle`) — not required for this bounty.
4. **Run the kit check again against the pushed commit** (it must pass, including
   the 5 at-submission checks).
5. **Submit** via `node cli/makefun.mjs submit` (needs the make.fun API key or
   browser sign-in) with the pushed commit SHA, **before Fri 4 Dec 2026 12:00 UTC
   (17:30 IST)**.

## Notes for the parent

- The repo must be created AFTER the bounty opened (2 Dec 12:00 UTC) — a repo
  created earlier fails `repo_created_after_open`.
- Do not push the kit directory or any test/scratch files; the entry is only the
  5 files above.
- The scored set is drawn at 4 Dec 12:10 UTC, after the deadline — the entry is
  graded on a fresh draw, so the practice-set 600,000 is an estimate, not a guarantee.
