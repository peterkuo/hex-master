# Hex Master（六貫棋大師）專案交接

## 目標與使用情境
- 六貫棋特級大師版（**GNU GPL-3.0-or-later**），結合輕量即時 L1–L5 分級引擎（`lite-ai.js`）與 **`harbecke/HexHex` 18 層 64 通道 AlphaZero CNN**（`vendor/hexhex-nn.js` + `vendor/hexhex-11.bin`，1.27 MB Float16，純 JS Float32Array 推論＋180° 旋轉對稱平均＋MCTS 戰術驗證）。
- 支援全離線單檔 `offline.html`（~2.04 MB，內嵌 Base64 CNN 權重、零外部 CDN）、18 語系、名局打譜、擺殘局、存／讀棋譜（`#ioDialog`）、雙人電腦輔助與線上 P2P（4 碼房號＋QR＋最多 8 人唯讀觀戰）。

## 使用者已確認的偏好、專案例外及原因
- **授權**：整體採 **GNU GPL-3.0-or-later**；MIT 輕量版另由 `hex` 提供。
- **單向同步**：原則上維持 `../hex` → `hex-master` 單向同步（`tools/sync-ui.mjs`）。
- **R2 規範升級特記（2026-12-25）**：本輪依使用者全權委任完成 `webapp-kit` `d6540e5` 升級與 UI 打磨（未動 `../hex` 與 `webApps` 公開清單）；若在 `../hex` 跟上之前執行 `tools/sync-ui.mjs`，會覆蓋本輪共用 UI 修正。

## 檔案分工、資料保存、版本與快取機制
- **目前版本**：`v004`（Wave 2 對齊棋類 `v2` 憲法與 `R163` 護眼配色；`v001` 封存於 `history/v001.html` 與 `history/index.json`）。

## Wave 2 對齊紀錄（`v004`，2026-12-27）
- 補齊全域 `[hidden] { display: none !important; }`（R105）、`#helpDialog` 移為首個 `<dialog>`（R168）、精確 `https://peterkuo.github.io/webApps/` 回主頁連結（置於 `<!-- web:install -->` 外，R110；同步於 `tools/verify.mjs` 與 `tools/history.mjs` 精確白名單排除）、`t(key)` 安全 fallback（R095）。
- 手機直向（`≤860px`）修正 `.topbar` 折兩行破版（`80px` → 單行 `≤52px`）、`.workspace { flex: 0 0 auto; }`、`.board-stage { flex: 0 0 auto; }`、`#playBar button` 鎖 `44px–56px`（`mobile-vertical-overlap` 全過）。
- 新增 **R163 護眼背景與功能區配色**（6 組校準預設色票＋自訂 `<input type="color">`，WCAG 亮度推導並持久化於 `hex-master.bgTheme`/`hex-master.bgCustom`，深色模式微降棋盤亮度 `brightness(0.93)`；補齊 18 語系翻譯）。
- 新增 `#evalBar` 細長勝率條（不擠移棋盤 `0px`）、猜招自動暫停評估防洩題；未改動 `ai.js` / `lite-ai.js` / `vendor/` / `nn-loader.js` / `engine.js` / `pvp.js` / `config.js`（HexHex 18 層 CNN 權重與推論完全保留）。
- 驗收：`offline.html`（`v004`）已重建、`verify.mjs` **20/20 PASS**、`stability-lint` **0 error / 0 warn**、`stability-smoke` **8/8 gates PASS**。
- **本機儲存**：`hex-master.language`、`hex-master.sound`、`hex-master.theme`、`hex-master.state`（含 `schemaVersion: 1` 與欄位驗證；全程 `try/catch`＋損毀 JSON 安全降級；不使用 `localStorage.clear()` 以相容歷史單檔鍵前綴隔離）。
- **離線與更新**：Service Worker（`sw.js`）雙軌隔離瀏覽器／主畫面安裝快取；`nn-loader.js`、`pvp.js`、`site.js`、`download.js`、`versions.js` 排除於 `offline.html`。

## R053 分享配置與 R2 升級亮點（v002）
- **R053 歸類**：成果／互動／帶參數型。
  - 右上角 `#quickShareBtn` 開啟 `#shareDialog`（QR `<svg>`＋乾淨正式網址＋`#shareNativeBtn` 系統分享＋複製連結／棋譜）。
  - 結算狀態列（`cur.over`）顯示高動機 `#statusShareBtn`，優先呼叫 `navigator.share`，不支援或失敗（不含 `AbortError`）時降級複製乾淨正式網址（`https://peterkuo.github.io/hex-master/...`），搭配 1.8 秒淡出不擠動版面的 `#appToast`。
- **防禦性前端與一致性**：
  - Open Graph（`og:type`、`og:title`、`og:description`、`og:url`）與預設標題 `Hex Master`。
  - Design Tokens（`--bg`、`--surface`、`--ink`、`--accent`、`--line`、`--radius`、`--tap-min: 44px`）、`:focus-visible`、`prefers-reduced-motion: reduce`、WCAG AA+ `--muted`（紙感 `#5b564d`／護眼灰綠 `#4b554e`）。
  - 全域 `error` / `unhandledrejection` 逃生出口 `#errorBanner`（逐鍵重設設定與 `history.go(0)` 重新載入，不觸犯離線單檔禁 `location.reload` 規則）。
  - 快捷鍵：`Esc` 關閉彈窗與對局工具列、`?` 開啟說明、`Ctrl/⌘+S` 下載離線單檔；18 語系補齊分享、快捷鍵與錯誤逃生出口文案。
  - UI 打磨：內聯 SVG 徑向漸層立體棋子與柔影、`:hover` 限定指標裝置防觸控黏著、狀態列固定最小高度與 AI 思考呼吸燈、主要按鈕全面 ≥ 44×44px。
- **修復 Bug**：
  1. `pvp.js` 未匯出 `openSession`，且忽略 `role === 'spectator'` 的 `ANSWER`（並鎖定 spectator `send()` 為唯讀）。
  2. `site.js` `canApplyUpdate()` 誤參考未定義 `count`（改為安全檢查 `count` 或 `data-ai-thinking`）。
  3. `tools/verify.mjs` 封存授權檢查誤寫死 `/MIT License/`（改為 `/GNU GENERAL PUBLIC LICENSE/`）。
- **CI 與知識庫**：新增 `.github/workflows/verify.yml`（`verify.mjs` + `calibrate-levels.mjs` + Playwright `tools/smoke.mjs` + Pages 線上煙霧檢查）；升級四層 `docs/KNOWLEDGE.md`（≤ 150 行）。

## v003 審查修繕亮點（依 `docs/REVIEW.md` Top 3 與關鍵 Bug，2026-12-26）
- **真非同步 CNN+MCTS 推論與取消雙重重算**：`vendor/hexhex-nn.js` 新增分片非同步 `inferProbsAsync`（每 3 層讓出主執行緒，完全相容 `offline.html` 與嚴格 CSP），`ai.js` 補齊 `chooseMoveAsync` / `evaluateMovesAsync` 與真 CNN Pie Rule 評估；`app.js` `applyAndAdvance()` 輪到 AI 時跳過冗餘評估，徹底消除雙重推論與主執行緒凍結。
- **修好 11×11 `Fast` / `Deep` / `Max` 檔位差異與 Swap 勝率**：`fast` 為單次 CNN、`deep` 為 180° 旋轉平均 CNN、`ultra`（Max）加入 MCTS 戰術驗證融合（0.78×CNN + 0.22×MCTS）；第 1 手 `◎ 評估` 計算並於 `#pieSwapBtn` 顯示 Swap 勝率。
- **細節 Bug 與操作體驗**：修正 `localizedField()` 英文優先備援（救回 14 國打譜可讀性）；放大 11×11 `◎ 評估` SVG 氣泡與字級；為 `.hex-cell` 補上 `tabindex="0"` 與鍵盤 Enter/Space 落子；`#setupClearBtn`、`#pvpBarResignBtn` 加上 R099 兩段式 inline 確認；`#setupStartBtn` 阻擋已分勝負殘局；修正 `engine.js` 自由棋譜尺寸自動推斷（7/9/11）與線上 `undo` 觀戰同步。
- **主頁 80/20 減法與 CNN 顯性化**：將 `#language` 移入 `#helpDialog` 偏好設定、`.mini-pill` 高度對齊 `--tap-min: 44px`（R100）、`Local 2P` 停用無效 `#swapBtn`、新增觀戰一鍵退出 `#pvpExitSpecBtn`、接通 `#pvpRulesSummary` 與 `#pvpOppAssistBar`、顯性化 `CNN`/`MCTS` 狀態標記並升級終局分享文案。

## 已測項目與結果、實機待測項目
- `node --test tools/verify.mjs`：**20/20 PASS**（含 v003 非同步推論、檔位差異、尺寸推斷與 R099/R100 回歸測試）。
- `node tools/calibrate-levels.mjs`：**PASS**（11×11 Lv.6 確定性 `[61,61,61,61,61]`、P95 `220.6ms`；對 Lite Lv.5 **6/8（75.0%）**、P95 `287.3ms`）。
- `stability-lint hex-master`：**PASS**（0 error, 0 warn）。
- `stability-smoke hex-master`：**PASS**（5/5 gates）。
- 暫存無頭 Chrome CDP 煙霧測試（測畢已刪除）：
  - 桌面 `1280×800`：0 錯誤、0px 溢出、所有主按鍵 ≥ 44×44px、OG 完備、`BoardPvP.openSession` 可用、`localStorage` `schemaVersion: 1` 重整還原＋損毀 JSON 降級、R053 分享＋QR＋1.8s Toast 淡出、`?`/`Esc`、`zh-TW`/`zh-CN`、錯誤逃生出口全 PASS。
  - 手機 `390×844`：0 錯誤、0px 溢出、所有頂部與操作按鈕 ≥ 44px 且不超寬。
  - 離線單檔 `offline.html`（`file://`）：`v002`、18 層 CNN 就緒、121 格、QR 正常、0 錯誤。
  - 歷史封存 `history/v001.html`（`file://`）：`v001`、121 格、0 錯誤。
- **待實機驗證**：iOS Safari 主畫面安裝版手動更新流程、真機雙裝置 WebRTC P2P 連線與觀戰。

## 本機預覽、測試、建置及發布指令
- 預覽：`node tools/preview.mjs 4183`
- 靜態驗證：`node --test tools/verify.mjs`
- AI 校準：`node tools/calibrate-levels.mjs`
- 重建離線檔：`node tools/offline.mjs`
- 封存舊版：`node tools/history.mjs <full-commit-sha>`
- **公開目錄 `webApps`**：本輪未修改（交由協調者統一批次同步）。

## GitHub 儲存庫、分支、Pages 來源、正式網址
- Repo：`https://github.com/peterkuo/hex-master.git`（分支 `main`）
- 正式網址：`https://peterkuo.github.io/hex-master/`

## 下一步
- 協調者批次同步 `webApps` 公開清單版號至 `v002`；後續將共用 UI 升級與 `pvp.js`／`site.js` 修正回流 `../hex` 後再恢復單向同步。

## 2026-12-29 · wave3 HEX-MASTER-P2-001

按原題修正操作區與顯示，保留原規則，逐項核對網頁與離線版。 Chrome 本機網頁與離線檔、專案測試 20 項通過，靜態檢查無新增錯誤或警告。v005 僅本機預覽，未提交、未發布。

## T5 靜態回測 · v005

已處理 hardware-missing-pagehide、lifecycle-audio、moreapps-id-nonstandard。Chrome 網頁與離線版、專案測試 20 項及 strict 通過。沿用本機候選，未提交、未發布。
