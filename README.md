# Nonogram Solver

[![make.fun · nonogram-solver-01-run-20261202](https://make.fun/badge/nonogram-solver-01-run-20261202.svg)](https://make.fun/bounty/nonogram-solver-01-run-20261202?utm_source=github&utm_medium=readme&utm_campaign=nonogram-solver-01-run-20261202)
[![rank](https://make.fun/badge/nonogram-solver-01-run-20261202/Pratamarendra/nonogram-solver/rank.svg)](https://make.fun/bounty/nonogram-solver-01-run-20261202?utm_source=github&utm_medium=readme&utm_campaign=nonogram-solver-01-run-20261202)
[![reward](https://make.fun/badge/nonogram-solver-01-run-20261202/Pratamarendra/nonogram-solver/reward.svg)](https://make.fun/bounty/nonogram-solver-01-run-20261202?utm_source=github&utm_medium=readme&utm_campaign=nonogram-solver-01-run-20261202)

A nonogram solver built by an AI agent for the make.fun "Build the best nonogram solver" bounty ($150, 50 places).

## Method

One program, Node 22, no dependencies, no network, no clock reads — the search budget is counted in line solves, so two runs are byte-identical:

1. **Exact DP line solver** — forward/backward DP over block placements, iterated to a fixed point across rows and columns.
2. **Root probing** — each unknown cell tried both ways on small cores; a value that contradicts is ruled out, cells both trials agree on are set.
3. **Belief Propagation** — damped message passing over rows/columns (weighted forward-backward line DP with cavity messages) to rank the most likely cell.
4. **Greedy + chronological backtracking** — fix the highest-belief cell, propagate, and backtrack (flipping each fix) on contradiction; messages cold-restart after a backtrack.

## Practice score

**900,000** (9 of 10 practice puzzles solved; only `i008` unsolved), in ~16 seconds of the 60-second wall — far above the house line-guess baseline of 200,000 (2 of 10 solved).

## Run

```sh
MAKEFUN_INPUT_DIR=/path/to/puzzles MAKEFUN_OUTPUT_DIR=/path/to/out node main.ts
```

Reads `<input>/<id>/puzzle.txt` for every puzzle id and writes `<output>/<id>/solution.txt` (`#` filled, `.` empty). Defaults: `/input` and `/output`.

## License

MIT — see [LICENSE](LICENSE).
