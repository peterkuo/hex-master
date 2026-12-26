'use strict';

// Hex Master AI Engine (GPL-3.0-or-later).
// Lv.1-5: inherits calibrated instant HexLiteAI (one-way synced from ../hex/ai.js).
// Lv.6 Grandmaster & ◎ Evaluate: powered by harbecke/HexHex 18-layer 64-channel AlphaZero CNN + tactical MCTS.
const HexAI = (() => {
  const Eng = typeof HexEngine !== 'undefined' ? HexEngine : require('./engine.js');
  const Lite = typeof HexLiteAI !== 'undefined' ? HexLiteAI : require('./lite-ai.js');
  const NN = typeof HexHexNN !== 'undefined' ? HexHexNN : require('./vendor/hexhex-nn.js');
  const { EMPTY, canSwap, boardHash } = Eng;

  function yieldSlice() {
    return new Promise(resolve => setTimeout(resolve, 0));
  }

  function buildSharpPrior(board, size, nnProbs) {
    const prior = new Float32Array(size * size);
    let maxP = 0;
    for (let i = 0; i < size * size; i++) {
      if (board[i] === EMPTY && nnProbs[i] > maxP) maxP = nnProbs[i];
    }
    for (let i = 0; i < size * size; i++) {
      if (board[i] === EMPTY) {
        const diff = nnProbs[i] - maxP;
        prior[i] = Math.exp(diff * 10);
      }
    }
    return { prior, maxP };
  }

  function blendGrandmasterMove(st, nnProbs, tac, opts = {}) {
    const size = st.size;
    const player = st.turn;

    // Pie Rule on ply 1 using real CNN evaluation of best direct reply
    if (canSwap(st)) {
      let bestDirect = 0;
      for (let i = 0; i < size * size; i++) {
        if (st.board[i] === EMPTY && nnProbs[i] > bestDirect) bestDirect = nnProbs[i];
      }
      if (bestDirect < 0.48) return { swap: true, idx: -1 };
    }

    // If multiple 1-move opponent wins exist, pick highest NN-rated block
    if (tac.blockMoves.length > 1) {
      tac.blockMoves.sort((a, b) => nnProbs[b] - nnProbs[a]);
      return { idx: tac.blockMoves[0], swap: false };
    }

    // Sharp policy prior from CNN -> guide tactical MCTS + blend NN value with MCTS verification
    const { prior } = buildSharpPrior(st.board, size, nnProbs);
    const seed = (boardHash(st.board, size, player, st.swapped) ^ 0x517cc1b7) >>> 0;
    const mcts = Lite.runMCTS(st, {
      sims: opts.sims || 900,
      maxMs: opts.maxMs || 520,
      fixedNodes: true,
      seed,
      priorProbs: prior
    });

    // Combine CNN win probability (78% weight — 18-layer global strategic mastery)
    // with MCTS tactical verification (22% weight — concrete bridge/ladder verification)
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

  function chooseGrandmaster11(st, opts = {}) {
    const size = st.size;
    const player = st.turn;

    // 1. Tactical 1-move win / must-block first (0% blunder guarantee)
    const tac = Lite.findImmediateTactics(st.board, size, player);
    if (tac.winMoves.length > 0) return { idx: tac.winMoves[0], swap: false };
    if (tac.blockMoves.length === 1) return { idx: tac.blockMoves[0], swap: false };

    // 2. Balanced swap-fair opening on empty 11x11 when Pie Rule is active
    if (st.moves.length === 0 && !st.fromSetup && st.pieRule) {
      // Classic tournament fair opening a3 (row 2, col 0)
      return { idx: 2 * size + 0, swap: false };
    }

    // 3. Run 18-layer HexHex CNN (180-deg averaged)
    const nnProbs = NN.inferProbs(st.board, size, player, true);
    if (!nnProbs) {
      if (canSwap(st) && Lite.shouldSwapMove(size, st.moves[0].idx)) return { swap: true, idx: -1 };
      return Lite.chooseMove(st, 6, { sims: 5000, maxMs: 900, ...opts });
    }
    return blendGrandmasterMove(st, nnProbs, tac, opts);
  }

  async function chooseGrandmaster11Async(st, opts = {}) {
    const signal = opts.signal || null;
    if (signal && signal.aborted) return null;
    const size = st.size;
    const player = st.turn;

    const tac = Lite.findImmediateTactics(st.board, size, player);
    if (tac.winMoves.length > 0) return { idx: tac.winMoves[0], swap: false };
    if (tac.blockMoves.length === 1) return { idx: tac.blockMoves[0], swap: false };

    if (st.moves.length === 0 && !st.fromSetup && st.pieRule) {
      return { idx: 2 * size + 0, swap: false };
    }

    const nnProbs = typeof NN.inferProbsAsync === 'function'
      ? await NN.inferProbsAsync(st.board, size, player, true, signal)
      : NN.inferProbs(st.board, size, player, true);
    if (signal && signal.aborted) return null;
    if (!nnProbs) {
      if (canSwap(st) && Lite.shouldSwapMove(size, st.moves[0].idx)) return { swap: true, idx: -1 };
      await yieldSlice();
      if (signal && signal.aborted) return null;
      return Lite.chooseMove(st, 6, { sims: 5000, maxMs: 900, ...opts });
    }

    await yieldSlice();
    if (signal && signal.aborted) return null;
    return blendGrandmasterMove(st, nnProbs, tac, opts);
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

  async function chooseMoveAsync(st, level = 3, opts = {}) {
    const signal = opts.signal || null;
    if (signal && signal.aborted) return null;
    const lv = Math.max(1, Math.min(6, Number(level) || 3));
    if (lv <= 5) {
      await yieldSlice();
      if (signal && signal.aborted) return null;
      return Lite.chooseMove(st, lv, opts);
    }
    if (st.size === 11 && NN.isReady()) {
      return chooseGrandmaster11Async(st, opts);
    }
    await yieldSlice();
    if (signal && signal.aborted) return null;
    return Lite.chooseMove(st, 6, { sims: 5200, maxMs: 900, ...opts });
  }

  function buildEvalListFromNN(st, nnProbs, tac, oppLevel, profile, opts = {}) {
    const size = st.size;
    const player = st.turn;
    const mustBlockSet = new Set(tac.blockMoves);

    // Profile differentiation on 11x11:
    // - fast: single-pass CNN (no rotation avg)
    // - deep: 180-deg rotation-averaged CNN
    // - ultra (Max): 180-deg CNN + MCTS tactical verification blend (matches Lv.6 Grandmaster)
    let mctsMap = null;
    if (profile === 'ultra') {
      const { prior } = buildSharpPrior(st.board, size, nnProbs);
      const seed = (boardHash(st.board, size, player, st.swapped) ^ 0x517cc1b7) >>> 0;
      const mcts = Lite.runMCTS(st, {
        sims: opts.sims || 900,
        maxMs: opts.maxMs || 520,
        fixedNodes: true,
        seed,
        priorProbs: prior
      });
      mctsMap = new Map();
      for (const m of mcts.moves) mctsMap.set(m.idx, m.winProb);
    }

    let bestDirectProb = 0;
    const list = [];
    for (let i = 0; i < size * size; i++) {
      if (st.board[i] !== EMPTY) continue;
      let rawP = nnProbs[i];
      if (mctsMap) {
        const pMC = mctsMap.has(i) ? mctsMap.get(i) : 0.5;
        rawP = 0.78 * rawP + 0.22 * pMC;
      }
      if (rawP > bestDirectProb) bestDirectProb = rawP;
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
      // Evaluate Pie Rule Swap directly from CNN's assessment of best non-swap reply
      const swapRaw = Math.max(0.05, Math.min(0.95, 1 - bestDirectProb));
      list.push({
        idx: -1,
        swap: true,
        winRate: Math.round(Math.max(0, Math.min(100, Lite.applyOpponentWinRate(swapRaw, oppLevel) * 100))),
        rawWinProb: swapRaw
      });
    }

    list.sort((a, b) => b.rawWinProb - a.rawWinProb);
    return list.slice(0, 6);
  }

  function evaluateMoves(st, level = 6, opts = {}) {
    if (st.over) return [];
    const oppLevel = opts.opponentLevel !== undefined ? opts.opponentLevel : 6;
    const profile = opts.profile || 'deep';
    if (st.size === 11 && NN.isReady()) {
      const size = st.size;
      const player = st.turn;
      const tac = Lite.findImmediateTactics(st.board, size, player);
      if (tac.winMoves.length > 0) {
        return tac.winMoves.slice(0, 5).map(idx => ({ idx, swap: false, winRate: 100, rawWinProb: 1.0 }));
      }
      const nnProbs = NN.inferProbs(st.board, size, player, profile !== 'fast');
      if (nnProbs) {
        return buildEvalListFromNN(st, nnProbs, tac, oppLevel, profile, opts);
      }
    }
    return Lite.evaluateMoves(st, 6, opts);
  }

  async function evaluateMovesAsync(st, level = 6, opts = {}) {
    const signal = opts.signal || null;
    if (st.over || (signal && signal.aborted)) return [];
    const oppLevel = opts.opponentLevel !== undefined ? opts.opponentLevel : 6;
    const profile = opts.profile || 'deep';
    if (st.size === 11 && NN.isReady()) {
      const size = st.size;
      const player = st.turn;
      const tac = Lite.findImmediateTactics(st.board, size, player);
      if (tac.winMoves.length > 0) {
        return tac.winMoves.slice(0, 5).map(idx => ({ idx, swap: false, winRate: 100, rawWinProb: 1.0 }));
      }
      const nnProbs = typeof NN.inferProbsAsync === 'function'
        ? await NN.inferProbsAsync(st.board, size, player, profile !== 'fast', signal)
        : NN.inferProbs(st.board, size, player, profile !== 'fast');
      if (signal && signal.aborted) return null;
      if (nnProbs) {
        if (profile === 'ultra') {
          await yieldSlice();
          if (signal && signal.aborted) return null;
        }
        return buildEvalListFromNN(st, nnProbs, tac, oppLevel, profile, opts);
      }
    }
    await yieldSlice();
    if (signal && signal.aborted) return null;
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
    chooseMoveAsync,
    evaluateMoves,
    evaluateMovesAsync
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = HexAI;
