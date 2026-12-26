# 產品評審團審查意見：`hex-master`

> 修繕進度：已於 v003 完成 Top 3 與關鍵 Bug 修繕
> 審閱日期：2026-12-26｜審閱模式：多觀點產品評審團（唯讀審閱，未修改任何程式碼）
> 綜合評分：**81 / 100**（🟡 75-89 堪用待打磨）｜美學 84 · 介面合理性 76 · 極簡 77 · 傳播 83 · 護城河 86
> 一句總評：把 18 層 AlphaZero CNN 塞進 2MB 離線單檔是硬核奇蹟，但假非同步導致主執行緒卡頓、無效評估檔位與半成品 P2P 規則列拖累了大師級體驗。

---

## 1. 一句總評與五維短評

> **總評（81／100｜🟡 堪用待打磨）**：把 18 層 AlphaZero CNN 塞進 2MB 零依賴離線單檔是硬核工程奇蹟，但 UI 還停在「同步卡頓、假非同步、半成品 P2P 規則列與看不見的模型載入狀態」階段，沒讓玩家感覺到自己在用特級大師版。

| 評審維度 | 分數 | 一句短評 |
| --- | :---: | --- |
| 🎨 美學與視覺 | **84** | 暖紙配色、SVG 立體棋子與版權列極克制，但手機版 `◎ 評估` 勝率字級縮到約 5px 幾乎盲測，頂欄也被語系選單擠胖。 |
| 🖐️ 介面合理性與手感 | **76** | 拇指區與 R053 雙點分享底子好，但 `chooseMoveAsync` 不存在導致主執行緒同步卡死、P2P 規則鍵名不副實、`Setup Clear`/`Resign` 無防呆。 |
| ✂️ 80/20 極簡度 | **77** | 首屏 1 秒可用值得肯定，但 `#language` 霸佔頂欄、`#evalSpeedSelect` 兩檔無效、`Swap` 與 `Switch` 同框撞詞。 |
| 🚀 病毒傳播力 | **83** | QR＋原生分享＋結算 `#statusShareBtn`＋殘局 `#pos=` 連結完整，只差戰績張力文案與觀戰退出動線。 |
| 💎 差異化護城河 | **86** | 純 JS Float16 AlphaZero CNN＋180° 旋轉平均確實打穿同類輕量棋頁，卻沒顯示 CNN 就緒徽章，也沒把 MCTS 驗證接進 `◎ 評估`。 |

---

## 2. 七問直擊

### 賣點是什麼？
- **核心定位**：免安裝、零外部 CDN、全離線可用的「六貫棋（Hex）神經網路特級大師版」——用 `vendor/hexhex-11.bin`（1.27 MB Float16 18 層 AlphaZero CNN）在 11×11 棋盤上提供壓過輕量版 `hex`（MIT）的 **Lv.6 特級大師對弈與 `◎ 評估` 勝率診斷**，同時兼顧名局打譜、擺殘局與 4 碼房號 P2P 連線。
- **誰最受益**：想在手機或離線環境用強 AI 練棋、複盤開局與 Pie Rule 交換判斷的中高階 Hex 玩家與棋類愛好者。
- **真實痛點（賣點能見度不足）**：打開首頁時預設停在 **Lv.3**，右上也沒有任何「AlphaZero CNN 就緒／7×7 與 9×9 僅 MCTS」的提示；對一般玩家來說，進場前 10 秒根本看不出它和輕量版 `hex` 差在哪裡。

### 功能有達到宣稱嗎？（功能核實）
經逐一核對 `README.md`、`HANDOFF.md`、`index.html` 與各模組 JS 實作，發現以下**明確的半成品、假分支與邊界漏洞**：

1. **假非同步接口造成主執行緒凍結（`app.js` ↔ `ai.js` / `lite-ai.js`）**：
   - `app.js` L264 檢查 `typeof AI.evaluateMovesAsync === 'function'`、L480 檢查 `typeof AI.chooseMoveAsync === 'function'`，但 **`ai.js` 與 `lite-ai.js` 完全沒有匯出這兩個函式**。
   - 結果是 `Lv.6`（`chooseGrandmaster11` 或 7×7/9×9 的 `sims: 5200`）與 `◎ Evaluate` 全部在 `setTimeout(..., 35)` 內**同步卡死主執行緒 200–900ms**，連 CSS 呼吸燈 `#statusText.is-thinking::before` 都會凍住。
   - 更糟的是：開著 `◎ Evaluate` 與 AI 對弈時，`applyAndAdvance()`（L753）會在 `scheduleAiMove()` 之前先跑一次 `computeEvalIfNeeded()`，造成人類落子後**連續同步執行兩次 CNN 推論**（先算評價、等 35ms 再算 AI 落子）。
2. **`#evalSpeedSelect` 的「深度／極限」在 11×11 CNN 完全沒差別（`ai.js` L93–130）**：
   - `#playBar` 裡的 `#evalSpeedSelect` 提供 `Fast` / `Deep` / `Max` 三檔，但在 `ai.js` 的 `evaluateMoves()` 中，只要 `size === 11 && NN.isReady()`，程式只判斷 `opts.profile !== 'fast'` 決定是否開 180° 旋轉平均，**`Deep` 與 `Max` 跑出來的結果與耗時 100% 一模一樣**；且 `evaluateMoves()` 在 11×11 沒接 MCTS 戰術驗證（與 `chooseGrandmaster11` 的 `0.78*NN + 0.22*MCTS` 不一致）。
3. **Pie Rule 宣稱「用 CNN 評估 Swap」與實際不符＋`◎ 評估` 藏起 Swap 分數**：
   - `ai.js` L21 註解寫 `Pie Rule on ply 1 using CNN evaluation`，實際卻直接呼叫 `Lite.shouldSwapMove(size, firstIdx)` 查靜態座標表。
   - `app.js` L489 `evalMap` 寫 `if (!ev.swap && ev.idx >= 0)`，**直接忽略 `swap: true` 候選著**；即使 `evaluateMoves()` 算出了「現在該 Swap（72% 勝率）」，棋盤與 `#pieSwapBtn` 都不會顯示任何評估數字。
4. **P2P 規則鈕名不副實＋孤兒元件＋觀戰悔棋不同步（`index.html` / `app.js` / `pvp.js`）**：
   - `#pvpRulesBtn` 文案是「規則（Rules）」，點擊（L1324）卻只切換 `#pvpDrawResignBar`（`求和 / 認輸 / 取消`），完全看不到房間規則。
   - `#pvpOppAssistBar`（`index.html` L82）是**完全沒被寫入任何內容的孤兒 DOM**；`pvpRules.assistCap` 與 `PvP.assistCapToEvalOptions` 也未在 `app.js` 生效；雖然 `onMessage` 寫了 `msg.action === 'assist'` 處理，但**前端沒有任何按鈕可發起輔助權限請求**。
   - 線上對戰同意 `undo` 時（L988、L1349）只退回 **1 步**且未呼叫 `broadcastSpectatorState()`，除了可能誤退對手剛下的子，還會讓最多 8 位觀戰者棋盤從此不同步。
5. **18 語系打譜備援語系寫錯順序（`app.js` L153）**：
   - `localizedField(obj)` 寫 `obj[currentLang] || obj['zh-TW'] || obj.en`，而 `classics.js` 只有 `zh-TW / zh-CN / en / ja` 四語；這代表**韓、法、德、西、越、泰等 14 種語系的使用者打開打譜模式，看到的說明全都是繁體中文**，而非英文。
6. **自由棋譜匯入未依最大座標推斷尺寸（`engine.js` L465–471）**：
   - `decodePosition` 的無檔頭純著法備援邏輯特地計算了 `maxCoord`，下一行卻直接寫死 `const size = 11;`，未實作 7×7 / 9×9 自動判斷。
7. **鍵盤無法在棋盤落子（`style.css` L117 ↔ `app.js` L447）**：
   - CSS 特地為 `.hex-cell:focus-visible` 畫了外框，但動態產生的 `<polygon class="hex-cell">` 沒有 `tabindex="0"` 也沒有 `Enter / Space` 事件，鍵盤使用者完全無法聚焦或落子。

### 操作方式、任務流程與介面配置合理且最佳化了嗎？
- **端到端主流程（「打開 → 落子 → 結算 → 分享／重開」）**：
  - 優點：無教學遮罩、無登入牆，打開 1 秒直接可下 11×11，下完勝負自動高亮 `win-cell` 連線路徑並在狀態列浮出高動機 `#statusShareBtn`，重開與分享動線順暢。
  - 繞遠路與斷鏈點：
    1. **開局預設 Lv.3＋CNN 靜默載入**：若想測試最強賣點 Lv.6，須手動點頂欄 `#levelSelect` 切到 Lv.6；且 `nn-loader.js` 背景下載 1.27MB `hexhex-11.bin` 時毫無狀態提示，剛進頁面就開 Lv.6 會無聲降級成 MCTS。
    2. **觀戰者缺少離開入口**：透過 `?spectate=1234` 進房後，頂欄只剩不可點的 `#pvpRoomBadge`，`#pvpRulesBtn` 被隱藏，想退出觀戰必須繞進 `☰ Modes → Online P2P → Leave`（3 層深）。
    3. **擺殘局直接「開始」的盲點**：`#setupStartBtn` 強制切入 `mode = 'ai'`，無法直接選「開始雙人對弈」或設定 Pie Rule，若擺出已分勝負盤面也不擋下，直接進一個無法落子的終局。
- **手機單手拇指熱區與防誤觸**：
  - `#playBar`（悔棋／重做／換邊／評估／開新局／模式）固定在畫面最下方，主按鈕皆達 `44×44px` 以上，單手拇指可及。
  - **扣分細節**：
    - `.mini-pill`（含關鍵的 `#pieSwapBtn`、`#statusShareBtn`、`#resumeAiBtn`、`#backToStudyBtn`）高度只有 `36px`（低於 44px 標準），且第 1 手最重要的 **Pie Rule `⇄ Swap`** 擠在棋盤下緣高處的狀態列右側，單手不易點到。
    - **危險鍵零確認**：擺殘局 `#setupClearBtn`（一按清空全盤無 Undo）與 P2P `#pvpBarResignBtn`（一按直接判負送出）都沒有二次確認或長按防護。
    - **無回饋假動作**：在 `Local 2-Player` 模式下，`#swapBtn`（`⇅ Switch`）沒有 disabled，按下去卻只翻轉 `humanSide` 變數、畫面零變化；`redoBtn` 在 AI 模式只前進 1 步卻不自動接手或明確提示，只悄悄在狀態列右上多一顆小膠囊。

### KISS 了嗎？最簡了嗎？
- **5 秒直覺度**：盤面乾淨、紅（上下）藍（左右）邊線對比明確，新手 5 秒內能看懂連線目標並開始落子。
- **主頁 80/20 減法待修剪清單（低頻／冗餘控件）**：
  1. **`#language`（19 語系下拉選單）**：語言屬於「設定一次就不太動」的極低頻偏好，卻長期佔據頂欄最重要位置，在 390px 手機版把 `#levelSelect` 壓縮得更窄。應收進 `#helpDialog` 的 `.prefs-box`（和音效、棋盤配色同組）。
  2. **`#evalSpeedSelect`（Fast／Deep／Max）**：主畫面 `◎ Evaluate` 旁多掛一個下拉選單，對 11×11 CNN 還沒有實質差異；日常使用 90% 只需單一 `◎ Evaluate` 開關，速度檔位可收進 `？` 偏好設定或僅在長按／子面板切換。
  3. **`#swapBtn`（`⇅ Switch`）與 `#pieSwapBtn`（`⇄ Swap`）撞詞**：第 1 手同時出現兩顆叫 Swap/Switch 的按鈕極易混淆，且在 `Local 2P`、`Study`、`Setup` 都不需要「人機換邊」。建議將 `#swapBtn` 在 `Local 2P` 直接隱藏或禁用，並把按鈕文案改為具體動詞（例如「換執色／AI 代打」與「派規則換邊」）。
  4. **去工程師腔**：`#statusMeta` 的 `#12` 建議改為較口語的「第 12 手」或 `12 moves`；`#pvpRulesBtn` 改名為「和棋／認輸」或真的放進規則。

### 有更好的做法嗎？
- **架構級升級建議（不破版型的最小結構調整）**：
  1. **Web Worker 化 `HexHexNN` 與 `MCTS`**：把 `vendor/hexhex-nn.js`＋`lite-ai.js`＋`ai.js` 包進單一 inline/blob Web Worker（或保留純 JS fallback 供 `file://` 無 Worker 限制時使用），徹底實現真正的 `chooseMoveAsync` / `evaluateMovesAsync`，讓棋盤互動與思考呼吸燈在 Lv.6 / `◎ Evaluate` 期間維持 60fps 零卡頓，並可隨時中斷舊任務。
  2. **顯性化「AlphaZero CNN 大腦狀態」**：在 `#levelSelect` 的 Lv.6 選項或 `#statusMeta` 旁顯示精簡狀態標記（例：`CNN 載入中…` → `CNN 11×11 就緒`，7×7/9×9 顯示 `MCTS`），讓這顆 1.27MB 核心護城河真正被看見與信任。
  3. **打譜 Guess Move 升級為「執特定邊對戰練習」**：與其讓玩家猜紅藍雙方的每一手，不如讓玩家選擇演練紅方或藍方，系統自動走對手的應手，體驗直接翻倍。

---

## 3. 六大評審犀利點評

- **🎨 美學與視覺總監**：暖紙色票與 SVG 漸層棋子非常有日本木製棋具的安定感，但 11×11 棋盤上 `◎ Evaluate` 的百分比數字在手機端只剩約 5px，等於強迫玩家拿放大鏡看勝率；此外棋盤四個尖角沒處理紅藍交會標記，對 Hex 新手辨識角落歸屬少了一點精緻度。
- **🖐️ 互動／流程與介面合理性審查員**：`app.js` 都已經幫 `chooseMoveAsync` 和 `evaluateMovesAsync` 寫好非同步接線了，結果 `ai.js` 根本沒交貨，導致點一下 `◎ Evaluate` 再落子會連續卡死主執行緒兩次；再加上 `#pvpRulesBtn` 打開的是求和認輸、`.hex-cell` 沒鍵盤焦點支援、`Setup Clear` 沒防呆，手感打磨只完成了一半。
- **✂️ 80/20 減法極簡師**：主頁同時塞了 `#language` 下拉、`#evalSpeedSelect` 下拉、以及意義重疊的 `⇄ Swap` 與 `⇅ Switch`；語言和評估深度都是低頻設定，全收進 `？` 的偏好區塊後，頂欄跟操作列立刻乾淨 30%。
- **🚀 病毒傳播與分享顧問**：R053 雙點分享與純 SVG QR 做得很到位，但我打贏一盤 11×11 Lv.6 卻只分享出一句乾癟的 `Hex Master · Red wins`，把「11×11 · 第 38 手擊敗 Lv.6 AlphaZero」寫進分享預設文字，點擊率會完全不同。
- **😈 魔鬼代言人**：你宣稱這是主打 18 層 AlphaZero CNN 的「Master 特級大師版」，結果開局預設是 Lv.3、7×7/9×9 沒有 CNN、`◎ Evaluate` 的 `Deep` 和 `Max` 在 11×11 完全跑同一段程式碼、連背景下載 1.27MB 權重成不成功都不告訴玩家——要是網路慢一點，Lv.6 就默默退化成普通版 `hex` 了，憑什麼叫 Master？
- **🎯 領域／目標族群專家（Hex 棋手）**：Hex 的靈魂是第一手 Pie Rule 與 2-Bridge 虛擬連接；現在第 1 手開啟 `◎ Evaluate` 時卻把 `Swap` 的評估勝率藏起來不顯示，打譜題庫也只有 7 題且缺泛英文備援（14 國玩家被迫看繁中），對想精進棋力的中高階玩家還不夠解渴。

> **⚖️ 評審團觀點衝突焦點**：**「減法極簡師」**主張將 `#evalSpeedSelect` 直接從 `#playBar` 拔除收進 `？`，主頁只留單一 `◎ 評估` 顆鈕；**「領域專家」**則認為分析型棋手需要快速切換「秒算預覽」與「深度 MCTS+CNN 驗證」。折衷解法：主頁僅保留單一 `◎ 評估` 鍵（預設跑先快速 CNN、再深度驗證），若真的提供速度檔位，須先讓 `Deep` 與 `Max` 在 11×11 上有實質 MCTS 運算差異，再收進 `？` 偏好設定，避免留一顆無效下拉選單在主頁。

---

## 4. 🏆 Top 3 最該改的高槓桿升級建議

1. **補齊真非同步推論＋取消「開著評估下棋時雙重計算」＋修好 `Deep`/`Max` 差異**
   - **位置**：`ai.js`（`evaluateMoves` / 新增 Web Worker 或分片非同步 `chooseMoveAsync`、`evaluateMovesAsync`）、`app.js`（L264、L480、L753 `applyAndAdvance`）。
   - **問題與爽度**：目前 `AI.chooseMoveAsync` / `evaluateMovesAsync` 不存在，且 11×11 `◎ Evaluate` 忽略 `Deep` vs `Max`、也沒做 MCTS 驗證；在 `applyAndAdvance()` 還會對 AI 回合多算一次沒人看的 `evaluateMoves`。補上 Worker 化非同步（並讓 AI 回合跳過預評估、且 `Max` 加上 MCTS 驗證＋把 `Swap` 勝率顯示在 `#pieSwapBtn` 上），立刻消除所有 UI 凍結與無效檔位，Lv.6 呼吸燈也會真正流動起來。
2. **修掉 4 個零成本高體感 Bug：`localizedField` 備援語系、手機 `◎` 字級、鍵盤落子、危險鍵防呆**
   - **位置**：
     - `app.js` L153：`obj[currentLang] || obj['zh-TW'] || obj.en` 改為 `obj[currentLang] || obj.en || obj['zh-TW']`，立刻救回 14 國語系的打譜可讀性。
     - `app.js` L495–505（SVG 評估氣泡）：手機版 `11×11` 將氣泡半徑放大至 `geom.rHex * 0.72`、字級至少 `11.5` 並加細白邊描邊，讓 390px 手機也能一眼看清 `68%`。
     - `app.js` L447（`.hex-cell`）：補上 `tabindex="0"` 與 `Enter/Space` 落子監聽，讓現有的 `:focus-visible` 樣式真正可用。
     - `app.js` `#setupClearBtn`、`#pvpBarResignBtn`：加上 inline 兩段式確認（如第一次點擊變「確定清空？」／「確認認輸？」1.8 秒自動復原），零彈窗就能徹底防誤觸。
3. **頂欄與按鈕減法＋顯性化 CNN 狀態（讓 Master 真正像 Master）**
   - **位置**：`index.html`（`.top-controls`、`#helpDialog .prefs-box`、`#playBar`）、`nn-loader.js`、`app.js`（`renderStatus`、`#swapBtn`、`#pvpRulesBtn`）。
   - **具體改法**：
     - 將低頻 `#language` 移入 `#helpDialog` 的 `Preferences` 區塊（並可加小圖示或留在偏好列），讓頂欄只剩「難度選單＋分享＋`？`」。
     - 將 `#pvpRulesBtn` 文案改為具體的「和棋／認輸」（或真加入規則說明），觀戰模式於 `#pvpRoomBadge` 旁提供一鍵「離開觀戰」膠囊；`Local 2P` 下隱藏或禁用無效的 `#swapBtn`，並將所有 `.mini-pill` 高度從 `36px` 升至 `44px`。
     - 在 `nn-loader.js` 載入完成時派發狀態事件，於 `#levelSelect` Lv.6 旁或 `#statusMeta` 顯示 `CNN` 就緒狀態（並在 7×7/9×9 誠實標示 `MCTS`），讓玩家明確感受到特級大師神經網路的價值。

---

## 5. 💎 最值得保留、千萬別改壞的原亮點

1. **極簡無印紙感美學與純 SVG 棋子／QR 工藝**：`#f4f1e8` 紙感底色、低彩度 `#38574a` 強調色、純內聯 `radialGradient` 立體棋子、完全零外部圖示與零 emoji 雜訊的界面氣質極為難得，後續調整切勿改花或加炫光特效。
2. **純前端零依賴 18 層 Float16 CNN＋離線單檔架構**：`vendor/hexhex-nn.js`＋`nn-loader.js` 隔離線上 `fetch` 與離線 Base64 內嵌，讓 `offline.html` 在 `default-src 'none'` 嚴格 CSP 下仍能完整跑起 AlphaZero AI 與 QR 分享，是整個專案最硬核的工程資產。
3. **R053 雙軌分享＋防禦性前端保護網**：右上角 `#quickShareBtn`（QR＋乾淨網址＋複製棋譜）搭配終局 `#statusShareBtn` 的高動機觸發、1.8 秒不擠動版面的 `#appToast`、以及 `localStorage` `schemaVersion` 降級與 `#errorBanner` 逃生出口，整體可靠性設計非常紮實。

---

## 6. 📋 給開發窗口的討論起手式（精準改版指令）

> 我們已完成 `hex-master` v002 的多觀點審查（總分 81／100）。核心引擎與離線單檔工藝非常強，但有幾個「功能沒接通」與「主頁減法／防誤觸」問題需要本輪優先修完再對外收錄：
> 1. **解決主執行緒卡頓與假檔位**：`app.js` 呼叫的 `AI.chooseMoveAsync` 與 `AI.evaluateMovesAsync` 目前在 `ai.js` 並不存在，導致 Lv.6 與 `◎ 評估` 同步凍結主執行緒（且人類落子時會重算兩次 CNN）。請將 CNN+MCTS 推論移入 Web Worker（保留同步 fallback 供特殊離線環境），讓 `applyAndAdvance()` 在輪到 AI 時跳過冗餘評估，並讓 11×11 `evaluateMoves` 的 `Max` 檔位真正啟用 MCTS 戰術驗證與輸出 `Swap` 勝率（同步顯示於 `#pieSwapBtn`）。
> 2. **修補高槓桿細節 Bug**：修正 `localizedField()` 的 fallback 順序（`en` 先於 `zh-TW`）；放大 11×11 棋盤 `◎ 評估` SVG 氣泡與字級以免手機無法辨識；為 `.hex-cell` 補上 `tabindex="0"` 與鍵盤落子事件；為 `#setupClearBtn` 與 `#pvpBarResignBtn` 加上 2 秒內二次確認；修正線上 `undo` 的觀戰同步與 `engine.js` 純棋譜尺寸推斷。
> 3. **主頁 80/20 瘦身與 P2P 補完**：將 `#language` 收進 `#helpDialog` 偏好設定、將 `.mini-pill` 觸控高度拉齊 `--tap-min: 44px`、於 `Local 2P` 停用無效的 `#swapBtn`、將 `#pvpRulesBtn` 改為明確動詞（並清理或接通孤兒元件 `#pvpOppAssistBar` 與觀戰離開鈕），最後加上 `HexHex` CNN 就緒狀態提示，讓「特級大師版」的差異化一眼可見。
> 請先就「Web Worker 方案對 `offline.html` 單檔無外部檔案限制的打包作法」與「主頁 `#evalSpeedSelect` 去留」提出設計方案後再動手實作。
