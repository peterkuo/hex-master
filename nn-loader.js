'use strict';

// Online binary loader for hexhex-11.bin (excluded from offline.html, which embeds __HEXHEX_WEIGHTS_B64 inline).
(() => {
  if (typeof HexHexNN === 'undefined' || HexHexNN.isReady()) return;
  if (typeof fetch !== 'function') return;
  fetch('./vendor/hexhex-11.bin')
    .then(r => (r.ok ? r.arrayBuffer() : null))
    .then(ab => {
      if (ab) HexHexNN.loadFromBytes(new Uint8Array(ab));
    })
    .catch(() => {});
})();
