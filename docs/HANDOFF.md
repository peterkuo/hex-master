# Hex Master（六貫棋大師）專案交接

## 目標與使用情境
- 六貫棋特級大師版（**GNU GPL-3.0-or-later**），透過 `tools/sync-ui.mjs` 單向承繼輕量版 `hex` 的完整 UI 與已校準 L1–L5（`lite-ai.js`），而 **Lv.6 特級大師** 與 **◎ 評估** 搭載 **`harbecke/HexHex` 18 層 64 通道 AlphaZero CNN**（`vendor/hexhex-11.bin`，1.27 MB Float16，零外部 CDN 依賴，純 JS Float32Array 推論＋180° 旋轉對稱平均＋MCTS 戰術驗證）。

## 驗證與效能數據
- `tools/verify.mjs`：**18/18 PASS**；單檔 `offline.html` 體積 **2.04 MB**（內嵌 Base64 CNN 權重，100% 離線無網路呼叫）。
- `tools/calibrate-levels.mjs`：11×11 Lv.6 特級大師對輕量版 Lv.5 **8/8（100.0%）勝率**、100% 確定性、一步必連／必阻 0% 漏殺、P95 延遲 **293.1ms**（遠低於 1000ms 上限）。
- 實機 Edge E2E（`1280×800` 與 `390×844`）：0 錯誤、0px 溢出、瀏覽器成功載入 18 層 CNN、QR `<svg>` 166×166 實機渲染、打譜／擺殘局／匯入／重整／評估全過。

## 本機預覽與指令
- 區網預覽：`node tools/preview.mjs 4183 --lan 192.168.1.25`（目前運行於 `http://192.168.1.25:4183`）
- 單向同步 UI：`node tools/sync-ui.mjs`
- 重建離線檔與驗證：`node tools/offline.mjs && node --test tools/verify.mjs`
- 大師校準：`node tools/calibrate-levels.mjs`
- 尚未執行 `git commit`、`gh` 推送或更新 `webApps`，待使用者試玩確認後再處理。
