# hex-master 專案知識庫

> 最後壓縮日期：2026-12-25
> 本檔為 `hex-master` 專案專屬知識（純標準 Markdown、隨專案 Git 保存，換任何 AI 皆可無痛接手；壓縮後維持 ≤ 150 行）。完整規則見 `../webapp-kit/docs/KNOWLEDGE.md`。

## ⚠️ 待裁決衝突／待確認是否過時

- 2026-12-25｜`tools/sync-ui.mjs` 單向同步衝突：`hex-master` v002 已率先套用 R2 規範升級（Design Tokens、Open Graph、`schemaVersion`、錯誤逃生出口、R053 原生分享、`pvp.js` 修正）；若在 `../hex` 尚未跟上前執行 `tools/sync-ui.mjs`，會覆蓋上述升級。待後續將共用修正回流 `../hex` 再恢復同步。

## 🎯 第一層：願景、憲法與真人原話（神聖不可動區）

> 僅在使用者明確拍板後才可增修或廢止；壓縮時不得自動刪除或改寫。任何 AI 接手前必先完整閱讀此區。

### 專案願景與「為什麼要做」
- 提供免安裝、零外部 CDN、100% 可離線運作的六貫棋特級大師版，結合輕量即時 L1–L5 分級引擎與 18 層 AlphaZero 神經網路（Lv.6 特級大師與 `◎ 評估`）。

### 🏛️ 不可動憲法原則
- 整體採 **GNU GPL-3.0-or-later** 授權（納入 `harbecke/HexHex` `11_2w4_2000.onnx` 衍生權重 `vendor/hexhex-11.bin`）；MIT 授權輕量版由獨立 `hex` 提供。
- 嚴格維持 `../hex` → `hex-master` 單向同步方向（`tools/sync-ui.mjs`），不反向修改 `../hex`。
- 完整保留象棋母版（`TWO-PLAYER-GAME-SPEC.md`）要求：名局打譜、擺殘局、存／讀棋譜（`#ioDialog`）、雙人電腦輔助、依對手實力換算勝率、互動棋譜、悔棋鐵律、右上角獨立分享鍵＋QR 與線上 P2P。

### 🗣️ 真人關鍵原話摘錄（原汁原味保留，公開專案不含個資）
- 2026-12-25：「依 Web App 開發與 UI 專業自行判斷、全面升級最新規範（含 `2026-12-25 09:52` `webapp-kit` 新規 `d6540e5`）、再打磨既有 UI/互動、自動封存舊版（archive）、自動 `git commit` 與 `git push`（發布 GitHub Pages）、留下完整交接與知識庫文件並收尾。」

## 💡 第二層：給人看的技術真相與決策依據（消滅 AI 黑盒）

- 2026-12-25｜**離線單檔禁 `location.reload` 與 `localStorage.clear()`**｜`tools/verify.mjs` 與 `tools/history.mjs` 會靜態阻擋離線單檔內的 `location.reload` 與非 `getItem/setItem/removeItem` 之 `localStorage` 操作（確保歷史單檔能安全隔離儲存鍵且不會自動重整）；錯誤逃生出口因此改用逐鍵 `localStorage.removeItem(...)` 與 `history.go(0)`。
- 2026-12-25｜**GPL-3.0 封存檢查修正**｜`tools/verify.mjs` 原本誤繼承範本寫死檢查 `/MIT License/`，導致 GPL-3.0-or-later 的 `history/v001.html` 驗收失敗；已改為檢查 `/GNU GENERAL PUBLIC LICENSE/`。
- 2026-12-25｜**R053 分享按鈕位置（成果／互動型）**｜右上角 `#quickShareBtn` 維持開啟 `#shareDialog`（QR＋乾淨網址＋原生 `navigator.share`＋複製連結／棋譜），同時於對局結束（`cur.over`）狀態列顯示高動機 `#statusShareBtn`，點擊優先呼叫系統分享，不支援時降級複製乾淨正式網址並顯示 1.8s 不擠動版面 Toast。
- 2026-12-25｜**`pvp.js` 零依賴 WebRTC**｜線上連線依賴 PeerJS 公開 signaling WebSocket，離線單檔已排除 `pvp.js` 與 `nn-loader.js`，確保 `offline.html` 與 `history/v*.html` 符合純離線 CSP（`default-src 'none'`）。

## ⭐ 第三層：核心決策與踩坑解法（按重要度排序）

### 關鍵決策（為何這樣做）
- **零依賴純 JS CNN 推論**：將 ONNX 已折疊 BatchNorm 的 18 層 64 通道 Conv2d 權重量化為 Float16（`vendor/hexhex-11.bin`，1.27 MB），由 `vendor/hexhex-nn.js` 以 Float32Array 執行 180° 旋轉平均推論並導引 MCTS 驗證。
- **離線單檔無 `fetch` 隔離**：線上權重載入獨立放於 `nn-loader.js`（排除於 `offline.html` 外），`offline.mjs` 將權重內嵌為 `window.__HEXHEX_WEIGHTS_B64`，確保 `offline.html`（~2.04 MB）100% 通過 `verify.mjs` 與 `history.mjs` 檢查。
- **Design Tokens 與觸控打磨**：補齊 `--line`、`--tap-min: 44px`、`:focus-visible`、`prefers-reduced-motion`、WCAG AA+ `--muted` 對比色（紙感 `#5b564d`／護眼灰綠 `#4b554e`）、純內聯 SVG 漸層立體棋子與 `data-ai-thinking` 狀態同步。

### 踩坑與解法（防重踩）
- 2026-12-25｜`pvp.js` 未匯出 `openSession` 且忽略 `role === 'spectator'` 的 `ANSWER`｜點擊線上 P2P 會拋出 `TypeError`；已補匯出 `openSession`、放行 spectator `ANSWER` 握手並鎖定 spectator `send()` 為唯讀。
- 2026-12-25｜`site.js` 的 `canApplyUpdate()` 誤參考未定義變數 `count`｜PWA 主畫面版嘗試檢查更新並重載時會拋 `ReferenceError`；改為 `typeof count !== 'undefined' ? count === 0 : !document.body?.hasAttribute('data-ai-thinking')`，兼顧實機與既有 `verify.mjs` 測試。
- 2026-12-25｜`localStorage` 讀取缺 `schemaVersion` 與型別驗證｜補 `STORAGE_SCHEMA_VERSION = 1` 與欄位驗證，讀到損毀 JSON 或無痕阻擋時安全降級不白屏。
- 2026-12-25｜GitHub Actions CI 缺 `tools/smoke.mjs`｜已比照 `webapp-kit` 範本補齊 `tools/smoke.mjs` 與 `.github/workflows/verify.yml`（含 `verify.mjs`、`calibrate-levels.mjs` 與 Playwright 桌機＋手機煙霧測試）。

## 📥 第四層：近期討論收件區（待壓縮）

（目前無）
