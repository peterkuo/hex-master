'use strict';

// Online binary loader for hexhex-11.bin (excluded from offline.html, which embeds __HEXHEX_WEIGHTS_B64 inline).
(() => {
  if (typeof HexHexNN === 'undefined') return;
  if (HexHexNN.isReady()) {
    window.__HEXHEX_NN_STATE = 'ready';
    return;
  }
  if (typeof fetch !== 'function') return;
  window.__HEXHEX_NN_STATE = 'loading';
  fetch('./vendor/hexhex-11.bin')
    .then(r => (r.ok ? r.arrayBuffer() : null))
    .then(ab => {
      if (ab) {
        HexHexNN.loadFromBytes(new Uint8Array(ab));
      } else {
        window.__HEXHEX_NN_STATE = 'error';
        try { window.dispatchEvent(new CustomEvent('hexhex-nn-error')); } catch {}
      }
    })
    .catch(() => {
      window.__HEXHEX_NN_STATE = 'error';
      try { window.dispatchEvent(new CustomEvent('hexhex-nn-error')); } catch {}
    });
})();
