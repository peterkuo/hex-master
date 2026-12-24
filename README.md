# Hex Master

Play online: https://peterkuo.github.io/hex-master/

The Grandmaster edition of **Hex** (**GNU GPL-3.0-or-later**). Inherits the calibrated instant L1–L5 engine and full UI from lightweight [Hex](https://peterkuo.github.io/hex/) (MIT), and powers **Lv.6 Grandmaster** and **◎ Evaluate** on 11×11 with the **`harbecke/HexHex` 18-layer, 64-channel AlphaZero CNN** (`vendor/hexhex-11.bin`, 1.27 MB Float16, zero external CDN dependencies, 180° rotational averaging + MCTS tactical verification).

## Highlights
- **Lv.1–5**: Calibrated instant MCTS + RAVE + Virtual Bridge tiers (zero cold start).
- **Lv.6 Grandmaster & ◎ Evaluate**: Pure-JS Float32Array 18-layer CNN inference (`vendor/hexhex-nn.js`) + MCTS verification (~293 ms P95 on 11×11, 100% deterministic, 8/8 vs Lite Lv.5).
- **Complete Offline Single File**: `offline.html` (~2.04 MB) embeds the CNN weights inline for 100% offline play across 18 languages.
- **License**: GNU GPL-3.0-or-later (includes neural network weights derived from [harbecke/HexHex](https://github.com/harbecke/HexHex), GPL-3.0). For an MIT-licensed edition, use [Hex](https://peterkuo.github.io/hex/).

## Development & Verification
```sh
node tools/sync-ui.mjs
node tools/preview.mjs 4183
node tools/offline.mjs
node --test tools/verify.mjs
node tools/calibrate-levels.mjs
```
