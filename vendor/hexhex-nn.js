'use strict';

// Pure JS zero-dependency inference engine for harbecke/HexHex 18-layer 64-channel CNN (GPL-3.0).
// Binary format: 'HXNN' + [size=11, layers=18, channels=64, quant=16] + Float16 conv weights + Float32 biases.
const HexHexNN = (() => {
  let model = null;

  function f16ToF32(h) {
    const s = (h & 0x8000) >> 15;
    const e = (h & 0x7c00) >> 10;
    const f = h & 0x03ff;
    if (e === 0) return (s ? -1 : 1) * Math.pow(2, -14) * (f / 1024);
    if (e === 31) return f ? NaN : (s ? -Infinity : Infinity);
    return (s ? -1 : 1) * Math.pow(2, e - 15) * (1 + f / 1024);
  }

  function decodeBase64(b64) {
    if (typeof Buffer !== 'undefined') {
      const buf = Buffer.from(b64, 'base64');
      return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
    }
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function loadFromBytes(u8) {
    if (!u8 || u8.byteLength < 16) throw Error('Invalid HexHex weight buffer');
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    if (u8[0] !== 0x48 || u8[1] !== 0x58 || u8[2] !== 0x4e || u8[3] !== 0x4e) {
      throw Error('Invalid HXNN magic');
    }
    const N = u8[4];
    const L = u8[5];
    const C = u8[6];
    let off = 8;

    function readF16(len) {
      const arr = new Float32Array(len);
      for (let i = 0; i < len; i++, off += 2) arr[i] = f16ToF32(dv.getUint16(off, true));
      return arr;
    }
    function readF32(len) {
      const arr = new Float32Array(len);
      for (let i = 0; i < len; i++, off += 4) arr[i] = dv.getFloat32(off, true);
      return arr;
    }

    const w0 = readF16(C * 2 * 9);
    const b0 = readF32(C);
    const layers = [];
    for (let l = 0; l < L; l++) {
      layers.push({ w: readF16(C * C * 9), b: readF32(C) });
    }
    const wp = readF16(C * 9);
    const bp = readF32(N * N);

    // Pre-allocate reusable scratch buffers (zero GC pressure during inference)
    const S = N * N;
    const NP = N + 2;
    model = {
      N, L, C, S, NP, w0, b0, layers, wp, bp,
      cur: new Float32Array(C * S),
      nxt: new Float32Array(C * S),
      pad: new Float32Array(C * NP * NP),
      inp: new Float32Array(2 * NP * NP),
      inpRot: new Float32Array(2 * NP * NP)
    };
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      try {
        window.__HEXHEX_NN_STATE = 'ready';
        window.dispatchEvent(new CustomEvent('hexhex-nn-ready'));
      } catch {}
    }
    return true;
  }

  function ensureLoadedSync() {
    if (model) return true;
    if (typeof globalThis !== 'undefined' && typeof globalThis.__HEXHEX_WEIGHTS_B64 === 'string') {
      return loadFromBytes(decodeBase64(globalThis.__HEXHEX_WEIGHTS_B64));
    }
    if (typeof require === 'function') {
      try {
        const fs = require('node:fs');
        const path = require('node:path');
        const p = path.join(__dirname, 'hexhex-11.bin');
        if (fs.existsSync(p)) {
          const buf = fs.readFileSync(p);
          return loadFromBytes(new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength));
        }
      } catch {}
    }
    return false;
  }

  function yieldSlice() {
    return new Promise(resolve => setTimeout(resolve, 0));
  }

  function runConv0(inp) {
    const { N, C, S, NP, w0, b0, cur } = model;
    for (let oc = 0; oc < C; oc++) {
      const bo = b0[oc], ob = oc * S, wb = oc * 18;
      for (let r = 0; r < N; r++) {
        const outR = ob + r * N;
        for (let c = 0; c < N; c++) {
          let sum = bo;
          for (let ic = 0; ic < 2; ic++) {
            const ib = ic * NP * NP, wic = wb + ic * 9;
            const r0 = ib + r * NP + c, r1 = r0 + NP, r2 = r1 + NP;
            sum +=
              inp[r0] * w0[wic] + inp[r0 + 1] * w0[wic + 1] + inp[r0 + 2] * w0[wic + 2] +
              inp[r1] * w0[wic + 3] + inp[r1 + 1] * w0[wic + 4] + inp[r1 + 2] * w0[wic + 5] +
              inp[r2] * w0[wic + 6] + inp[r2 + 1] * w0[wic + 7] + inp[r2 + 2] * w0[wic + 8];
          }
          cur[outR + c] = sum;
        }
      }
    }
  }

  function runResLayer(l) {
    const { N, C, S, NP, layers, cur, nxt, pad } = model;
    const { w, b } = layers[l];
    pad.fill(0);
    for (let ic = 0; ic < C; ic++) {
      const sb = ic * S, pb = ic * NP * NP;
      for (let r = 0; r < N; r++) {
        const sr = sb + r * N, pr = pb + (r + 1) * NP + 1;
        for (let c = 0; c < N; c++) pad[pr + c] = cur[sr + c];
      }
    }
    for (let oc = 0; oc < C; oc++) {
      const ob = oc * S, bo = b[oc];
      for (let i = 0; i < S; i++) nxt[ob + i] = bo;
      const woc = oc * C * 9;
      for (let ic = 0; ic < C; ic++) {
        const pb = ic * NP * NP, wic = woc + ic * 9;
        const w00 = w[wic], w01 = w[wic + 1], w02 = w[wic + 2],
              w10 = w[wic + 3], w11 = w[wic + 4], w12 = w[wic + 5],
              w20 = w[wic + 6], w21 = w[wic + 7], w22 = w[wic + 8];
        for (let r = 0; r < N; r++) {
          const outR = ob + r * N;
          const r0 = pb + r * NP, r1 = r0 + NP, r2 = r1 + NP;
          for (let c = 0; c < N; c++) {
            nxt[outR + c] +=
              pad[r0 + c] * w00 + pad[r0 + c + 1] * w01 + pad[r0 + c + 2] * w02 +
              pad[r1 + c] * w10 + pad[r1 + c + 1] * w11 + pad[r1 + c + 2] * w12 +
              pad[r2 + c] * w20 + pad[r2 + c + 1] * w21 + pad[r2 + c + 2] * w22;
          }
        }
      }
      for (let i = 0; i < S; i++) {
        const z = cur[ob + i] + nxt[ob + i];
        nxt[ob + i] = z / (1 + Math.exp(-z));
      }
    }
    cur.set(nxt);
  }

  function runPolicyHead() {
    const { N, C, S, NP, wp, bp, cur, pad } = model;
    const out = new Float32Array(bp);
    pad.fill(0);
    for (let ic = 0; ic < C; ic++) {
      const sb = ic * S, pb = ic * NP * NP;
      for (let r = 0; r < N; r++) {
        const sr = sb + r * N, pr = pb + (r + 1) * NP + 1;
        for (let c = 0; c < N; c++) pad[pr + c] = cur[sr + c];
      }
    }
    for (let ic = 0; ic < C; ic++) {
      const pb = ic * NP * NP, wic = ic * 9;
      for (let r = 0; r < N; r++) {
        const r0 = pb + r * NP, r1 = r0 + NP, r2 = r1 + NP, or = r * N;
        for (let c = 0; c < N; c++) {
          out[or + c] +=
            pad[r0 + c] * wp[wic] + pad[r0 + c + 1] * wp[wic + 1] + pad[r0 + c + 2] * wp[wic + 2] +
            pad[r1 + c] * wp[wic + 3] + pad[r1 + c + 1] * wp[wic + 4] + pad[r1 + c + 2] * wp[wic + 5] +
            pad[r2 + c] * wp[wic + 6] + pad[r2 + c + 1] * wp[wic + 7] + pad[r2 + c + 2] * wp[wic + 8];
        }
      }
    }
    return out;
  }

  function forwardRaw(inp) {
    runConv0(inp);
    for (let l = 0; l < model.L; l++) runResLayer(l);
    return runPolicyHead();
  }

  async function forwardRawAsync(inp, signal) {
    if (signal && signal.aborted) return null;
    runConv0(inp);
    for (let l = 0; l < model.L; l++) {
      if (signal && signal.aborted) return null;
      runResLayer(l);
      if ((l + 1) % 3 === 0 && l + 1 < model.L) {
        await yieldSlice();
      }
    }
    if (signal && signal.aborted) return null;
    return runPolicyHead();
  }

  function fillInputTensor(board, turn) {
    const { N, NP, inp } = model;
    inp.fill(0);
    // Goal-edge borders: ch0 top/bottom, ch1 left/right
    for (let i = 1; i <= N; i++) {
      inp[0 * NP * NP + 0 * NP + i] = 1;
      inp[0 * NP * NP + (N + 1) * NP + i] = 1;
      inp[1 * NP * NP + i * NP + 0] = 1;
      inp[1 * NP * NP + i * NP + (N + 1)] = 1;
    }
    const isBlue = turn === 2;
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const v = board[r * N + c];
        if (!v) continue;
        if (!isBlue) {
          const ch = v === 1 ? 0 : 1;
          inp[ch * NP * NP + (r + 1) * NP + (c + 1)] = 1;
        } else {
          const ch = v === 2 ? 0 : 1;
          inp[ch * NP * NP + (c + 1) * NP + (r + 1)] = 1;
        }
      }
    }
    return isBlue;
  }

  function buildRotInput() {
    const { NP, inp, inpRot } = model;
    for (let ch = 0; ch < 2; ch++) {
      const base = ch * NP * NP;
      for (let i = 0; i < NP * NP; i++) {
        inpRot[base + i] = inp[base + (NP * NP - 1 - i)];
      }
    }
    return inpRot;
  }

  function logitsToProbs(logits, isBlue) {
    const { N, S } = model;
    const probs = new Float32Array(S);
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const srcIdx = isBlue ? (c * N + r) : (r * N + c);
        const z = logits[srcIdx];
        probs[r * N + c] = 1 / (1 + Math.exp(-z));
      }
    }
    return probs;
  }

  // Build canonical HexHex input tensor [2, 13, 13] for Red (1) or Blue (2) to move.
  // Returns Float32Array(121) of win probabilities mapped back to board indices (r * 11 + c).
  function inferProbs(board, size, turn, useRotationAvg = true) {
    if (size !== 11) return null;
    if (!ensureLoadedSync()) return null;

    const isBlue = fillInputTensor(board, turn);
    const logits = forwardRaw(model.inp);
    if (useRotationAvg) {
      const logitsRot = forwardRaw(buildRotInput());
      for (let i = 0; i < model.S; i++) {
        logits[i] = 0.5 * (logits[i] + logitsRot[model.S - 1 - i]);
      }
    }
    return logitsToProbs(logits, isBlue);
  }

  // Time-sliced non-blocking inference (yields every 3 layers so UI & animations stay 60fps).
  async function inferProbsAsync(board, size, turn, useRotationAvg = true, signal = null) {
    if (size !== 11) return null;
    if (!ensureLoadedSync()) return null;
    if (signal && signal.aborted) return null;

    const isBlue = fillInputTensor(board, turn);
    // Copy inp locally so concurrent/interleaved callers cannot overwrite scratch before rot pass
    const inpSnap = new Float32Array(model.inp);
    const logits = await forwardRawAsync(inpSnap, signal);
    if (!logits || (signal && signal.aborted)) return null;

    if (useRotationAvg) {
      await yieldSlice();
      if (signal && signal.aborted) return null;
      const { NP } = model;
      const rotSnap = new Float32Array(2 * NP * NP);
      for (let ch = 0; ch < 2; ch++) {
        const base = ch * NP * NP;
        for (let i = 0; i < NP * NP; i++) {
          rotSnap[base + i] = inpSnap[base + (NP * NP - 1 - i)];
        }
      }
      const logitsRot = await forwardRawAsync(rotSnap, signal);
      if (!logitsRot || (signal && signal.aborted)) return null;
      for (let i = 0; i < model.S; i++) {
        logits[i] = 0.5 * (logits[i] + logitsRot[model.S - 1 - i]);
      }
    }
    return logitsToProbs(logits, isBlue);
  }

  return {
    isReady: () => ensureLoadedSync(),
    loadFromBytes,
    inferProbs,
    inferProbsAsync
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = HexHexNN;
