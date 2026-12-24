# Hex Master（六貫棋大師）專案知識庫

> 最後壓縮日期：2026-12-25

## 🏛️ 第一層：憲法原則
- 整體採 **GNU GPL-3.0-or-later** 授權（納入 `harbecke/HexHex` `11_2w4_2000.onnx` 衍生權重 `vendor/hexhex-11.bin`）。
- 嚴格維持 `../hex` → `hex-master` 單向同步（`tools/sync-ui.mjs`），不反向修改 `../hex`。

## ⭐ 第二層：核心重點與現行決策
- **零依賴純 JS CNN 推論**：將 ONNX 已折疊 BatchNorm 的 18 層 64 通道 Conv2d 權重量化為 Float16（`vendor/hexhex-11.bin`，1.27 MB），由 `vendor/hexhex-nn.js` 以 Float32Array 執行 180° 旋轉平均推論（~135ms）並導引 MCTS 驗證。
- **離線單檔無 `fetch` 隔離**：線上權重載入獨立放於 `nn-loader.js`（排除於 `offline.html` 外），`offline.mjs` 將權重內嵌為 `window.__HEXHEX_WEIGHTS_B64`，確保 `offline.html`（2.04 MB）100% 通過 `verify.mjs` 與 `history.mjs` 靜態隔離檢查。

## 📥 第三層：近期討論收件區
（無）
