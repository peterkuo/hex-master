// Headless calibration & Grandmaster CNN benchmark for Hex Master (GPL-3.0-or-later).
// Usage: node tools/calibrate-levels.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const Eng = require('../engine.js');
const AI = require('../ai.js');
const NN = require('../vendor/hexhex-nn.js');
const LiteAI = require('../lite-ai.js');

assert.ok(NN.isReady(), 'HexHex 18-layer CNN weights failed to load');

function percentile(arr, p) {
  const s = arr.slice().sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))] || 0;
}

// 1. Determinism & P95 latency on 11x11 for Lv.6 Grandmaster
const st11 = Eng.createState({ size: 11, pieRule: true });
['a3', 'f6', 'g5', 'e7', 'd8', 'h4'].forEach(c => Eng.applyMove(st11, { idx: Eng.coordToCell(c, 11) }));
const picks = [];
const times = [];
for (let k = 0; k < 5; k++) {
  const t0 = performance.now();
  const mv = AI.chooseMove(Eng.cloneState(st11), 6);
  times.push(performance.now() - t0);
  picks.push(mv.idx);
}
const p95 = percentile(times, 95);
console.log(`Hex Master 11x11 Lv.6 Grandmaster: picks=[${picks.join(',')}] P95=${p95.toFixed(1)}ms`);
assert.equal(new Set(picks).size, 1, 'Grandmaster Lv.6 must be deterministic');
assert.ok(p95 <= 1000, `Grandmaster Lv.6 P95 ${p95.toFixed(1)}ms exceeds 1000ms`);

// 2. Tactical 0% blunder check on 11x11
const winSt = Eng.createState({ size: 11, pieRule: false, turn: Eng.RED, fromSetup: true });
for (let r = 0; r < 11; r++) if (r !== 5) winSt.board[r * 11 + 5] = Eng.RED;
assert.equal(AI.chooseMove(winSt, 6).idx, 5 * 11 + 5, 'Grandmaster missed 1-move win');

const blkSt = Eng.createState({ size: 11, pieRule: false, turn: Eng.RED, fromSetup: true });
for (let c = 0; c < 11; c++) if (c !== 4) blkSt.board[6 * 11 + c] = Eng.BLUE;
assert.equal(AI.chooseMove(blkSt, 6).idx, 6 * 11 + 4, 'Grandmaster missed 1-move block');

// 3. Head-to-head: Hex Master Lv.6 (CNN+MCTS) vs Hex Lite Lv.5 on 11x11 (8 games, alternating sides)
const OPENINGS_11 = [['a3', 'f6'], ['c2', 'e6'], ['b3', 'g5'], ['a4', 'f5']];
let masterWins = 0;
const totalGames = 8;
const matchTimes = [];
for (let g = 0; g < totalGames; g++) {
  const st = Eng.createState({ size: 11, pieRule: false });
  const op = OPENINGS_11[g % OPENINGS_11.length];
  for (const c of op) Eng.applyMove(st, { idx: Eng.coordToCell(c, 11) });
  const masterSide = g % 2 === 0 ? Eng.RED : Eng.BLUE;
  let ply = 0;
  while (!st.over) {
    if (st.turn === masterSide) {
      const t0 = performance.now();
      const mv = AI.chooseMove(st, 6);
      matchTimes.push(performance.now() - t0);
      assert.ok(Eng.applyMove(st, mv));
    } else {
      const mv = LiteAI.chooseMove(st, 5, { seed: (g * 1009 + ply * 37) >>> 0 });
      assert.ok(Eng.applyMove(st, mv));
    }
    ply++;
  }
  if (st.winner === masterSide) masterWins++;
}
const wr = (masterWins / totalGames) * 100;
const matchP95 = percentile(matchTimes, 95);
console.log(`Hex Master Lv.6 (CNN) vs Lite Lv.5 (11x11): ${masterWins}/${totalGames} (${wr.toFixed(1)}%), P95=${matchP95.toFixed(1)}ms`);
assert.ok(wr >= 75, `Expected Grandmaster CNN to dominate Lite Lv.5 (>=75%), got ${wr.toFixed(1)}%`);
assert.ok(matchP95 <= 1000, `Grandmaster match P95 ${matchP95.toFixed(1)}ms exceeds 1000ms`);
console.log('HEX MASTER CALIBRATION PASSED!');
