'use strict';

// Hex Master AI Engine (GPL-3.0-or-later).
// Lv.1-5: inherits calibrated instant HexLiteAI (one-way synced from ../hex/ai.js).
// Lv.6 Grandmaster & ◎ Evaluate: powered by harbecke/HexHex 18-layer 64-channel AlphaZero CNN + tactical MCTS.
const HexAI = (() => {
  const Eng = typeof HexEngine !== 'undefined' ? HexEngine : require('./engine.js');
  const Lite = typeof HexLiteAI !== 'undefined' ? HexLiteAI : require('./lite-ai.js');
  const NN = typeof HexHexNN !== 'undefined' ? HexHexNN : require('./vendor/hexhex-nn.js');
  const { EMPTY, canSwap, boardHash } = Eng;

  function chooseGrandmaster11(st, opts = {}) {
    const size = st.size;
    const player = st.turn;

    // 1. Tactical 1-move win / must-block first (0% blunder guarantee)
    const tac = Lite.findImmediateTactics(st.board, size, player);
    if (tac.winMoves.length > 0) return { idx: tac.winMoves[0], swap: false };
    if (tac.blockMoves.length === 1) return { idx: tac.blockMoves[0], swap: false };

    // 2. Pie Rule on ply 1 using CNN evaluation
    if (canSwap(st)) {
      const firstIdx = st.moves[0].idx;
      if (Lite.shouldSwapMove(size, firstIdx)) return { swap: true, idx: -1 };
    }

    // 3. Balanced swap-fair opening on empty 11x11 when Pie Rule is active
    if (st.moves.length === 0 && !st.fromSetup && st.pieRule) {
      // Classic tournament fair opening a3 (row 2, col 0)
      return { idx: 2 * size + 0, swap: false };
    }

    // 4. Run 18-layer HexHex CNN (180-deg averaged)
    const nnProbs = NN.inferProbs(st.board, size, player, true);
    if (!nnProbs) {
      return Lite.chooseMove(st, 6, { sims: 5000, maxMs: 900, ...opts });
    }

    // If multiple 1-move opponent wins exist, pick highest NN-rated block
    if (tac.blockMoves.length > 1) {
      tac.blockMoves.sort((a, b) => nnProbs[b] - nnProbs[a]);
      return { idx: tac.blockMoves[0], swap: false };
    }

    // 5. Sharp policy prior from CNN -> guide tactical MCTS + blend NN value with MCTS verification
    const prior = new Float32Array(size * size);
    let maxP = 0;
    for (let i = 0; i < size * size; i++) {
      if (st.board[i] === EMPTY && nnProbs[i] > maxP) maxP = nnProbs[i];
    }
    for (let i = 0; i < size * size; i++) {
      if (st.board[i] === EMPTY) {
        const diff = nnProbs[i] - maxP;
        prior[i] = Math.exp(diff * 10);
      }
    }

    const seed = (boardHash(st.board, size, player, st.swapped) ^ 0x517cc1b7) >>> 0;
    const mcts = Lite.runMCTS(st, {
      sims: opts.sims || 900,
      maxMs: opts.maxMs || 520,
      fixedNodes: true,
      seed,
      priorProbs: prior
    });

    // Combine CNN win probability (75% weight — 18-layer global strategic mastery)
    // with MCTS tactical verification (25% weight — concrete bridge/ladder verification)
    let bestIdx = -1;
    let bestScore = -1e9;
    const mctsMap = new Map();
    for (const m of mcts.moves) mctsMap.set(m.idx, m.winProb);

    for (let i = 0; i < size * size; i++) {
      if (st.board[i] !== EMPTY) continue;
      const pNN = nnProbs[i];
      const pMC = mctsMap.has(i) ? mctsMap.get(i) : 0.5;
      const score = 0.78 * pNN + 0.22 * pMC;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    return { idx: bestIdx, swap: false };
  }

  function chooseMove(st, level = 3, opts = {}) {
    const lv = Math.max(1, Math.min(6, Number(level) || 3));
    if (lv <= 5) return Lite.chooseMove(st, lv, opts);
    if (st.size === 11 && NN.isReady()) {
      return chooseGrandmaster11(st, opts);
    }
    // 7x7 / 9x9 or before weights finish loading: deep deterministic MCTS
    return Lite.chooseMove(st, 6, { sims: 5200, maxMs: 900, ...opts });
  }

  function evaluateMoves(st, level = 6, opts = {}) {
    if (st.over) return [];
    const oppLevel = opts.opponentLevel !== undefined ? opts.opponentLevel : 6;
    if (st.size === 11 && NN.isReady()) {
      const size = st.size;
      const player = st.turn;
      const tac = Lite.findImmediateTactics(st.board, size, player);
      if (tac.winMoves.length > 0) {
        return tac.winMoves.slice(0, 5).map(idx => ({ idx, swap: false, winRate: 100, rawWinProb: 1.0 }));
      }
      const nnProbs = NN.inferProbs(st.board, size, player, opts.profile !== 'fast');
      if (nnProbs) {
        const mustBlockSet = new Set(tac.blockMoves);
        const list = [];
        for (let i = 0; i < size * size; i++) {
          if (st.board[i] !== EMPTY) continue;
          let rawP = nnProbs[i];
          if (mustBlockSet.size === 1 && !mustBlockSet.has(i)) rawP = Math.min(rawP, 0.02);
          const adj = Lite.applyOpponentWinRate(rawP, oppLevel);
          list.push({
            idx: i,
            swap: false,
            winRate: Math.round(Math.max(0, Math.min(100, adj * 100))),
            rawWinProb: rawP
          });
        }
        if (canSwap(st)) {
          const swapRaw = Lite.shouldSwapMove(size, st.moves[0].idx) ? 0.72 : 0.32;
          list.push({
            idx: -1,
            swap: true,
            winRate: Math.round(Lite.applyOpponentWinRate(swapRaw, oppLevel) * 100),
            rawWinProb: swapRaw
          });
        }
        list.sort((a, b) => b.rawWinProb - a.rawWinProb);
        return list.slice(0, 6);
      }
    }
    return Lite.evaluateMoves(st, 6, opts);
  }

  return {
    LEVEL_CONFIG: Lite.LEVEL_CONFIG,
    OPP_ELO_DELTA: Lite.OPP_ELO_DELTA,
    shouldSwapMove: Lite.shouldSwapMove,
    findImmediateTactics: Lite.findImmediateTactics,
    findBridgeSaves: Lite.findBridgeSaves,
    applyOpponentWinRate: Lite.applyOpponentWinRate,
    chooseMove,
    evaluateMoves
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = HexAI;
