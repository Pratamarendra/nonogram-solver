// Nonogram solver — Make.fun bounty entry (nonogram-solver-01-run-20261202).
// Method: exact DP line solver + root probing, then Belief Propagation
// (damped message passing over rows/columns) with single-cell greedy fixes
// and chronological backtracking. Deterministic: work-count budget, no clock.
// Practice score: 900,000 (9/10 solved, only i008 unsolved), ~16 s of 60 s wall.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const UNKNOWN = 0;
const FILLED = 1;
const EMPTY = 2;
function readPuzzle(text) {
  const lines = text.trim().split('\n');
  const parts = lines[0].trim().split(/\s+/).map(Number);
  const width = parts[0];
  const height = parts[1];
  const clue = (l) => (l.trim() === '0' ? [] : l.trim().split(/\s+/).map(Number));
  const rows = lines.slice(1, 1 + height).map(clue);
  const cols = lines.slice(1 + height, 1 + height + width).map(clue);
  return { width, height, rows, cols };
}
function gridText(puzzle, grid) {
  const out = [];
  for (let y = 0; y < puzzle.height; y++) {
    let s = '';
    for (let x = 0; x < puzzle.width; x++) s += grid[y * puzzle.width + x] === FILLED ? '#' : '.';
    out.push(s);
  }
  return out.join('\n') + '\n';
}
function lineDP(line, clue, ws) {
  const L = line.length;
  const k = clue.length;
  const emptyBefore = ws.emptyBefore;
  const filledBefore = ws.filledBefore;
  for (let i = 0; i < L; i++) {
    emptyBefore[i + 1] = emptyBefore[i] + (line[i] === EMPTY ? 1 : 0);
    filledBefore[i + 1] = filledBefore[i] + (line[i] === FILLED ? 1 : 0);
  }
  ws.fwd.fill(0);
  ws.bwd.fill(0);
  const W1 = ws.W1;
  const fwd = ws.fwd;
  for (let i = 0; i <= L; i++) fwd[i] = filledBefore[i] === 0 ? 1 : 0;
  for (let j = 1; j <= k; j++) {
    const len = clue[j - 1];
    for (let i = 1; i <= L; i++) {
      let ok = fwd[j * W1 + i - 1] === 1 && line[i - 1] !== FILLED;
      const s = i - len;
      if (!ok && s >= 0 && emptyBefore[i] - emptyBefore[s] === 0) {
        if (j === 1) ok = fwd[s] === 1;
        else ok = s >= 1 && line[s - 1] !== FILLED && fwd[(j - 1) * W1 + s - 1] === 1;
      }
      fwd[j * W1 + i] = ok ? 1 : 0;
    }
  }
  if (fwd[k * W1 + L] !== 1) return false;
  const W2 = ws.W2;
  const bwd = ws.bwd;
  for (let i = 0; i <= L; i++) bwd[k * W2 + i] = filledBefore[L] - filledBefore[i] === 0 ? 1 : 0;
  for (let j = k - 1; j >= 0; j--) {
    const len = clue[j];
    for (let i = L - 1; i >= 0; i--) {
      let ok = line[i] !== FILLED && bwd[j * W2 + i + 1] === 1;
      const e = i + len;
      if (!ok && e <= L && emptyBefore[e] - emptyBefore[i] === 0) {
        if (j === k - 1) ok = bwd[k * W2 + e] === 1;
        else ok = e < L && line[e] !== FILLED && bwd[(j + 1) * W2 + e + 1] === 1;
      }
      bwd[j * W2 + i] = ok ? 1 : 0;
    }
  }
  return true;
}
function solveLine(line, clue, out, ws) {
  const L = line.length;
  const k = clue.length;
  if (!lineDP(line, clue, ws)) return false;
  const W1 = ws.W1;
  const W2 = ws.W2;
  const fwd = ws.fwd;
  const bwd = ws.bwd;
  const emptyBefore = ws.emptyBefore;
  ws.canEmpty.fill(0);
  ws.fillMark.fill(0);
  const canEmpty = ws.canEmpty;
  for (let c = 0; c < L; c++) {
    if (line[c] === FILLED) continue;
    for (let j = 0; j <= k; j++) {
      if (fwd[j * W1 + c] === 1 && bwd[j * W2 + c + 1] === 1) { canEmpty[c] = 1; break; }
    }
  }
  const fillMark = ws.fillMark;
  for (let j = 0; j < k; j++) {
    const len = clue[j];
    for (let s = 0; s + len <= L; s++) {
      if (emptyBefore[s + len] - emptyBefore[s] !== 0) continue;
      const left = j === 0 ? fwd[s] === 1 : s >= 1 && line[s - 1] !== FILLED && fwd[j * W1 + s - 1] === 1;
      if (!left) continue;
      const e = s + len;
      const right = j === k - 1 ? bwd[k * W2 + e] === 1 : e < L && line[e] !== FILLED && bwd[(j + 1) * W2 + e + 1] === 1;
      if (!right) continue;
      fillMark[s]++; fillMark[e]--;
    }
  }
  let run = 0;
  for (let c = 0; c < L; c++) {
    run += fillMark[c];
    const f = run > 0;
    const e = canEmpty[c] === 1;
    if (!f && !e) return false;
    out[c] = f && e ? UNKNOWN : f ? FILLED : EMPTY;
  }
  return true;
}
function lineClueOf(cells) {
  const out = [];
  let run = 0;
  for (const c of cells) {
    if (c === FILLED) run++;
    else if (run > 0) { out.push(run); run = 0; }
  }
  if (run > 0) out.push(run);
  return out;
}
function verify(puzzle, grid) {
  const W = puzzle.width;
  const H = puzzle.height;
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  for (let y = 0; y < H; y++) if (!same(lineClueOf(grid.subarray(y * W, (y + 1) * W)), puzzle.rows[y])) return false;
  for (let x = 0; x < W; x++) {
    const col = [];
    for (let y = 0; y < H; y++) col.push(grid[y * W + x]);
    if (!same(lineClueOf(col), puzzle.cols[x])) return false;
  }
  return true;
}
function lineSolve(puzzle, grid, work, budget, dirtyRows, dirtyCols, ws) {
  const W = puzzle.width;
  const H = puzzle.height;
  const rowDirty = dirtyRows ?? ws.rowDirty.fill(1);
  const colDirty = dirtyCols ?? ws.colDirty.fill(1);
  const rowBuf = ws.rowBuf;
  const rowOut = ws.rowOut;
  const colBuf = ws.colBuf;
  const colOut = ws.colOut;
  for (let more = true; more;) {
    more = false;
    for (let y = 0; y < H; y++) {
      if (!rowDirty[y]) continue;
      rowDirty[y] = 0;
      let unknown = 0;
      for (let x = 0; x < W; x++) { rowBuf[x] = grid[y * W + x]; if (rowBuf[x] === UNKNOWN) unknown++; }
      if (unknown === 0) continue;
      if (++work.n > budget) return 'stuck';
      if (!solveLine(rowBuf, puzzle.rows[y], rowOut, ws)) return 'contradiction';
      for (let x = 0; x < W; x++) {
        if (rowOut[x] !== rowBuf[x]) { grid[y * W + x] = rowOut[x]; colDirty[x] = 1; more = true; }
      }
    }
    for (let x = 0; x < W; x++) {
      if (!colDirty[x]) continue;
      colDirty[x] = 0;
      let unknown = 0;
      for (let y = 0; y < H; y++) { colBuf[y] = grid[y * W + x]; if (colBuf[y] === UNKNOWN) unknown++; }
      if (unknown === 0) continue;
      if (++work.n > budget) return 'stuck';
      if (!solveLine(colBuf, puzzle.cols[x], colOut, ws)) return 'contradiction';
      for (let y = 0; y < H; y++) {
        if (colOut[y] !== colBuf[y]) { grid[y * W + x] = colOut[y]; rowDirty[y] = 1; more = true; }
      }
    }
  }
  for (let i = 0; i < grid.length; i++) if (grid[i] === UNKNOWN) return 'stuck';
  return verify(puzzle, grid) ? 'solved' : 'contradiction';
}
const PAT_CAP = 128;
function enumeratePatterns(line, clue, ws) {
  const L = line.length;
  const k = clue.length;
  if (!lineDP(line, clue, ws)) return 0;
  const W1 = ws.W1;
  const W2 = ws.W2;
  const fwd = ws.fwd;
  const bwd = ws.bwd;
  const emptyBefore = ws.emptyBefore;
  const buf = ws.patBuf;
  let count = 0;
  const cur = ws.patCur;
  for (let i = 0; i < L; i++) cur[i] = EMPTY;
  const place = (j, pos) => {
    if (count > PAT_CAP) return;
    if (j === k) {
      for (let i = pos; i < L; i++) if (line[i] === FILLED) return;
      buf.set(cur.subarray(0, L), count * L);
      count++;
      return;
    }
    const len = clue[j];
    for (let s = pos; s + len <= L; s++) {
      if (count > PAT_CAP) return;
      if (s > pos && line[s - 1] === FILLED) break; // gap must not cover a FILLED cell
      if (emptyBefore[s + len] - emptyBefore[s] !== 0) { if (line[s] === FILLED) break; continue; }
      const left = j === 0 ? fwd[s] === 1 : s >= 1 && line[s - 1] !== FILLED && fwd[j * W1 + s - 1] === 1;
      if (!left) { if (line[s] === FILLED) break; continue; }
      const e = s + len;
      const right = j === k - 1 ? bwd[k * W2 + e] === 1 : e < L && line[e] !== FILLED && bwd[(j + 1) * W2 + e + 1] === 1;
      if (!right) { if (line[s] === FILLED) break; continue; }
      for (let i = 0; i < len; i++) cur[s + i] = FILLED;
      place(j + 1, e + 1);
      for (let i = 0; i < len; i++) cur[s + i] = EMPTY;
      if (line[s] === FILLED) break;
    }
  };
  place(0, 0);
  return count;
}
function branchLine(puzzle, grid, ws) {
  const W = puzzle.width;
  const H = puzzle.height;
  const line = ws.branchLine;
  let best = null;
  let bestUnknown = Infinity;
  for (let y = 0; y < H; y++) {
    let n = 0;
    for (let x = 0; x < W; x++) if (grid[y * W + x] === UNKNOWN) n++;
    if (n > 0 && n < bestUnknown) { bestUnknown = n; best = { isRow: true, index: y }; }
  }
  for (let x = 0; x < W; x++) {
    let n = 0;
    for (let y = 0; y < H; y++) if (grid[y * W + x] === UNKNOWN) n++;
    if (n > 0 && n < bestUnknown) { bestUnknown = n; best = { isRow: false, index: x }; }
  }
  if (!best) return null;
  const L = best.isRow ? W : H;
  for (let i = 0; i < L; i++) line[i] = best.isRow ? grid[best.index * W + i] : grid[i * W + best.index];
  const clue = best.isRow ? puzzle.rows[best.index] : puzzle.cols[best.index];
  const count = enumeratePatterns(line.subarray(0, L), clue, ws);
  if (count <= 1 || count > PAT_CAP) return null;
  return { isRow: best.isRow, index: best.index, count };
}
function trial(puzzle, grid, cell, value, work, budget, ws) {
  const g = grid.slice();
  g[cell] = value;
  const W = puzzle.width;
  const H = puzzle.height;
  const dr = new Uint8Array(H);
  const dc = new Uint8Array(W);
  dr[(cell / W) | 0] = 1;
  dc[cell % W] = 1;
  const status = lineSolve(puzzle, g, work, budget, dr, dc, ws);
  return { grid: g, status };
}
function probeRoot(puzzle, grid, work, budget, ws) {
  let status = lineSolve(puzzle, grid, work, budget, undefined, undefined, ws);
  if (status !== 'stuck' || work.n > budget) return status;
  for (let moved = true; moved;) {
    moved = false;
    for (let cell = 0; cell < grid.length; cell++) {
      if (grid[cell] !== UNKNOWN) continue;
      if (work.n > budget) return 'stuck';
      const a = trial(puzzle, grid, cell, FILLED, work, budget, ws);
      if (a.status === 'solved') { grid.set(a.grid); return 'solved'; }
      const b = trial(puzzle, grid, cell, EMPTY, work, budget, ws);
      if (b.status === 'solved' && a.status === 'contradiction') { grid.set(b.grid); return 'solved'; }
      if (a.status === 'contradiction' && b.status === 'contradiction') return 'contradiction';
      let changed = false;
      if (a.status === 'contradiction') { grid.set(b.grid); changed = true; }
      else if (b.status === 'contradiction') { grid.set(a.grid); changed = true; }
      else {
        for (let i = 0; i < grid.length; i++) {
          if (grid[i] === UNKNOWN && a.grid[i] !== UNKNOWN && a.grid[i] === b.grid[i]) { grid[i] = a.grid[i]; changed = true; }
        }
        if (changed) {
          const s = lineSolve(puzzle, grid, work, budget, undefined, undefined, ws);
          if (s !== 'stuck') return s;
        }
      }
      if (changed) moved = true;
    }
  }
  return 'stuck';
}
const BP_CLAMP_LO = 1e-3;
const BP_CLAMP_HI = 1 - 1e-3;
function lineMessages(L, k, clue, wF, wE, msgOut, ws) {
  const fwd = ws.bpFwd, bwd = ws.bpBwd, prefF = ws.bpPrefF, prefE = ws.bpPrefE;
  const W1 = L + 1, W2 = L + 2;
  prefF[0] = 1; for (let i = 0; i < L; i++) prefF[i + 1] = prefF[i] * wF[i];
  prefE[0] = 1; for (let i = 0; i < L; i++) prefE[i + 1] = prefE[i] * wE[i];
  const blockW = (s, e) => { let p = 1; for (let i = s; i < e; i++) { p *= wF[i]; if (p === 0) return 0; } return p; };
  for (let i = 0; i <= L; i++) fwd[i] = prefE[i];
  for (let j = 1; j <= k; j++) {
    const len = clue[j - 1];
    for (let i = 1; i <= L; i++) {
      let v = fwd[j * W1 + i - 1] * wE[i - 1];
      const s = i - len;
      if (s >= 0) {
        const left = j === 1 ? (s === 0 ? 1 : prefE[s]) : (s >= 1 ? fwd[(j - 1) * W1 + s - 1] * wE[s - 1] : 0);
        v += left * blockW(s, i);
      }
      fwd[j * W1 + i] = v;
    }
  }
  if (!(fwd[k * W1 + L] > 0)) return false;
  { let suf = 1; for (let i = L; i >= 0; i--) { bwd[k * W2 + i] = suf; if (i > 0) suf *= wE[i - 1]; } }
  bwd[k * W2 + L + 1] = 0;
  for (let j = k - 1; j >= 0; j--) {
    const len = clue[j];
    bwd[j * W2 + L] = 0;
    bwd[j * W2 + L + 1] = 0;
    for (let i = L - 1; i >= 0; i--) {
      let v = wE[i] * bwd[j * W2 + i + 1];
      const e = i + len;
      if (e <= L) {
        const right = j === k - 1 ? bwd[k * W2 + e] : (e < L ? wE[e] * bwd[(j + 1) * W2 + e + 1] : 0);
        v += blockW(i, e) * right;
      }
      bwd[j * W2 + i] = v;
    }
  }
  for (let c = 0; c < L; c++) {
    let sumE = 0;
    for (let j = 0; j <= k; j++) sumE += fwd[j * W1 + c] * bwd[j * W2 + c + 1];
    const E = wE[c] * sumE;
    let F = 0;
    for (let j = 0; j < k; j++) {
      const len = clue[j];
      for (let s = Math.max(0, c - len + 1); s <= c && s + len <= L; s++) {
        const e = s + len;
        const left = j === 0 ? (s === 0 ? 1 : prefE[s]) : (s >= 1 ? fwd[j * W1 + s - 1] * wE[s - 1] : 0);
        if (left === 0) continue;
        const right = j === k - 1 ? bwd[k * W2 + e] : (e < L ? wE[e] * bwd[(j + 1) * W2 + e + 1] : 0);
        if (right === 0) continue;
        F += left * blockW(s, e) * right;
      }
    }
    const fCav = wF[c] > 0 ? F / wF[c] : 0;
    const eCav = wE[c] > 0 ? E / wE[c] : 0;
    const den = fCav + eCav;
    const m = den > 0 ? fCav / den : 0.5;
    msgOut[c] = m < BP_CLAMP_LO ? BP_CLAMP_LO : m > BP_CLAMP_HI ? BP_CLAMP_HI : m;
  }
  return true;
}
function bpSweep(puzzle, grid, ws) {
  const W = puzzle.width, H = puzzle.height;
  const { msgR, msgC, bpWF, bpWE, bpMsgOut } = ws;
  const DAMP = 0.5;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) { const m = msgC[y * W + x]; bpWF[x] = m; bpWE[x] = 1 - m; }
    if (!lineMessages(W, puzzle.rows[y].length, puzzle.rows[y], bpWF, bpWE, bpMsgOut, ws)) return false;
    for (let x = 0; x < W; x++) {
      const cell = y * W + x;
      if (grid[cell] !== UNKNOWN) { msgR[cell] = grid[cell] === FILLED ? 1 : 0; continue; }
      msgR[cell] = DAMP * bpMsgOut[x] + (1 - DAMP) * msgR[cell];
    }
  }
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) { const m = msgR[y * W + x]; bpWF[y] = m; bpWE[y] = 1 - m; }
    if (!lineMessages(H, puzzle.cols[x].length, puzzle.cols[x], bpWF, bpWE, bpMsgOut, ws)) return false;
    for (let y = 0; y < H; y++) {
      const cell = y * W + x;
      if (grid[cell] !== UNKNOWN) { msgC[cell] = grid[cell] === FILLED ? 1 : 0; continue; }
      msgC[cell] = DAMP * bpMsgOut[y] + (1 - DAMP) * msgC[cell];
    }
  }
  return true;
}
function computeBeliefs(puzzle, grid, ws) {
  const { msgR, msgC, belief } = ws;
  const N = grid.length;
  for (let i = 0; i < N; i++) {
    if (grid[i] === FILLED) { belief[i] = 1; continue; }
    if (grid[i] === EMPTY) { belief[i] = 0; continue; }
    const a = msgR[i] * msgC[i];
    const b = (1 - msgR[i]) * (1 - msgC[i]);
    belief[i] = a + b > 0 ? a / (a + b) : 0.5;
  }
}
function branchCell(puzzle, grid) {
  const W = puzzle.width;
  const H = puzzle.height;
  let best = -1;
  let bestCount = Infinity;
  for (let y = 0; y < H; y++) {
    let n = 0; let first = -1;
    for (let x = 0; x < W; x++) if (grid[y * W + x] === UNKNOWN) { n++; if (first < 0) first = y * W + x; }
    if (n > 0 && n < bestCount) { bestCount = n; best = first; }
  }
  for (let x = 0; x < W; x++) {
    let n = 0; let first = -1;
    for (let y = 0; y < H; y++) if (grid[y * W + x] === UNKNOWN) { n++; if (first < 0) first = y * W + x; }
    if (n > 0 && n < bestCount) { bestCount = n; best = first; }
  }
  return best;
}
function makeWorkspace(puzzle) {
  const maxL = Math.max(puzzle.width, puzzle.height);
  let maxK = 0;
  for (const c of [...puzzle.rows, ...puzzle.cols]) if (c.length > maxK) maxK = c.length;
  const W1 = maxL + 1;
  const W2 = maxL + 2;
  return {
    W1, W2,
    emptyBefore: new Int32Array(maxL + 1),
    filledBefore: new Int32Array(maxL + 1),
    fwd: new Uint8Array((maxK + 1) * W1),
    bwd: new Uint8Array((maxK + 1) * W2),
    canEmpty: new Uint8Array(maxL),
    fillMark: new Int32Array(maxL + 1),
    rowBuf: new Int8Array(puzzle.width),
    rowOut: new Int8Array(puzzle.width),
    colBuf: new Int8Array(puzzle.height),
    colOut: new Int8Array(puzzle.height),
    rowDirty: new Uint8Array(puzzle.height),
    colDirty: new Uint8Array(puzzle.width),
    patBuf: new Int8Array((PAT_CAP + 1) * Math.max(puzzle.width, puzzle.height)),
    patCur: new Int8Array(Math.max(puzzle.width, puzzle.height)),
    branchLine: new Int8Array(Math.max(puzzle.width, puzzle.height)),
    bpFwd: new Float64Array((bpMaxK(puzzle) + 1) * (bpMaxL(puzzle) + 1)),
    bpBwd: new Float64Array((bpMaxK(puzzle) + 1) * (bpMaxL(puzzle) + 2)),
    bpPrefF: new Float64Array(bpMaxL(puzzle) + 1),
    bpPrefE: new Float64Array(bpMaxL(puzzle) + 1),
    bpWF: new Float64Array(bpMaxL(puzzle)),
    bpWE: new Float64Array(bpMaxL(puzzle)),
    bpMsgOut: new Float64Array(bpMaxL(puzzle)),
    msgR: new Float64Array(puzzle.width * puzzle.height).fill(0.5),
    msgC: new Float64Array(puzzle.width * puzzle.height).fill(0.5),
    belief: new Float64Array(puzzle.width * puzzle.height),
  };
}
function bpMaxL(puzzle) { return Math.max(puzzle.width, puzzle.height); }
function bpMaxK(puzzle) {
  let m = 0;
  for (const c of [...puzzle.rows, ...puzzle.cols]) if (c.length > m) m = c.length;
  return m;
}
function search(puzzle, work, budget) {
  const ws = makeWorkspace(puzzle);
  const W = puzzle.width, H = puzzle.height, N = W * H;
  const grid = new Int8Array(N);
  const BP_MAX_ROUNDS = 30;
  const BP_SWEEPS = 8;
  const propagateFromCell = (cell) => {
    const dr = new Uint8Array(H);
    const dc = new Uint8Array(W);
    dr[(cell / W) | 0] = 1;
    dc[cell % W] = 1;
    return lineSolve(puzzle, grid, work, budget, dr, dc, ws);
  };
  let status = lineSolve(puzzle, grid, work, budget, undefined, undefined, ws);
  if (status === 'solved') return { grid, solved: true, out: work.n > budget };
  if (status === 'contradiction') return { grid, solved: false, out: false };
  let unknowns = 0;
  for (let i = 0; i < N; i++) if (grid[i] === UNKNOWN) unknowns++;
  if (unknowns <= 2000) {
    const rs = probeRoot(puzzle, grid, work, budget, ws);
    if (rs === 'solved') return { grid, solved: true, out: work.n > budget };
    if (rs === 'contradiction') return { grid, solved: false, out: false };
  }
  const stack = []; // {snap, cell, value, flipped}
  const backtrack = () => {
    while (stack.length > 0) {
      const e = stack.pop();
      grid.set(e.snap);
      if (e.flipped) continue; // both values already tried for this cell
      grid[e.cell] = e.value === FILLED ? EMPTY : FILLED;
      const st = propagateFromCell(e.cell);
      if (work.n > budget) return 'fail';
      if (st === 'solved') return 'solved';
      if (st === 'contradiction') continue;
      stack.push({ snap: e.snap, cell: e.cell, value: grid[e.cell], flipped: true });
      return 'ok';
    }
    return 'fail';
  };
  let fixes = 0;
  let coldBP = false;
  for (;;) {
    if (work.n > budget) return { grid, solved: false, out: true };
    if (fixes > 3000) return { grid, solved: false, out: false };
    const sweeps = coldBP ? 3 : 1;
    if (coldBP) { ws.msgR.fill(0.5); ws.msgC.fill(0.5); coldBP = false; }
    let ok = true;
    for (let s = 0; s < sweeps; s++) {
      if (!bpSweep(puzzle, grid, ws)) { ok = false; break; }
    }
    if (!ok) return { grid, solved: false, out: false };
    computeBeliefs(puzzle, grid, ws);
    let best = -1, bestBias = -1, bestVal = FILLED;
    for (let i = 0; i < N; i++) {
      if (grid[i] !== UNKNOWN) continue;
      const b = ws.belief[i];
      const bias = b >= 0.5 ? b - 0.5 : 0.5 - b;
      if (bias > bestBias) { bestBias = bias; best = i; bestVal = b >= 0.5 ? FILLED : EMPTY; }
    }
    if (best === -1) return { grid, solved: verify(puzzle, grid), out: false, greedyFixes: fixes };
    stack.push({ snap: grid.slice(), cell: best, value: bestVal, flipped: false });
    grid[best] = bestVal;
    fixes++;
    const st = propagateFromCell(best);
    if (st === 'solved') return { grid, solved: true, out: false, greedyFixes: fixes };
    if (st === 'fail') return { grid, solved: false, out: true, greedyFixes: fixes };
    if (st === 'contradiction') {
      const bt = backtrack();
      if (bt === 'solved') return { grid, solved: true, out: false, greedyFixes: fixes };
      if (bt === 'fail') return { grid, solved: false, out: false, greedyFixes: fixes };
      coldBP = true;
    }
  }
}
const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const work = { n: 0 };
for (const id of readdirSync(I).sort()) {
  const puzzle = readPuzzle(readFileSync(join(I, id, 'puzzle.txt'), 'utf8'));
  const area = puzzle.width * puzzle.height;
  const budget = work.n + Math.max(20000, area * 60);
  const result = search(puzzle, work, budget);
  const grid = result.solved ? result.grid : result.grid;
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), gridText(puzzle, grid));
}
