# JK529 畫布編輯器 ↔ BUYFORYOUS 合併計畫

## 目標

1. **BUYFORYOUS**（`C:\Users\user\buyforyous-site-life`）改用 **JK529 Circular Canvas 編輯器**
2. **JK529 Studio** 保留並擴充 **BUYFORYOUS 未重複的區塊 schema**
3. 既有 `page.pageBuilder` 資料可繼續編輯（透過 `pageBuilder` 欄位與區塊標籤對照）

---

## Phase 1（已完成）

### BUYFORYOUS Studio

| 路徑 | 說明 |
|------|------|
| `sanity/jk529-canvas/components.tsx` | 自 JK529 複製的畫布編輯器（已改 preview / pageBuilder） |
| `sanity/jk529-canvas/canvas-layout.css` | 三欄 WYSIWYG 樣式 |
| `sanity/jk529-canvas/studio.css` | Studio 覆寫樣式 |
| `sanity/jk529-canvas/canvas-config.ts` | 預覽網域、buyforyous secret id |
| `sanity/jk529-canvas/buyforyousBlockRegistry.ts` | 區塊中文標籤 |

### JK529 Studio

| 路徑 | 說明 |
|------|------|
| `src/buyforyous/schemas/` | Life + 通用區塊 schema |
| `src/buyforyous/buyforyousBlockRegistry.ts` | 區塊標籤／積木選單 |
| `src/schemaTypes.ts` | `sitePage.sections` 新增 BUYFORYOUS 區塊 |
| `src/components.tsx` | 支援 `pageBuilder`、BUYFORYOUS 區塊標籤 |

---

## Phase 2（已完成 — 2026-09-02）

### 畫布 WYSIWYG（兩邊同步）

共用模組（**請保持兩份檔案一致**）：

| JK529 | BUYFORYOUS |
|-------|------------|
| `src/buyforyous/buyforyousCanvasBlocks.tsx` | `sanity/jk529-canvas/buyforyousCanvasBlocks.tsx` |

已實作專用畫布渲染 + `createBlockPreset` 預設值：

| `_type` | 畫布預覽重點 |
|---------|-------------|
| `lifeDecisionGuide` | 標題 + 場景／分支計數 + 場景卡 |
| `lifeStories` | 輪播故事卡（標籤、標題、引言、分享者） |
| `lifeCandidates` | 候選清單卡（分類、狀態、筆記） |
| `lifePrinciples` | 原則標籤 chips |
| `lifeProposals` | 提案卡網格（與 JK529 `lifeProposal` 欄位不同，用 `items`） |
| `sectionFeatureGrid` | 圖卡網格 + 欄數 |
| `sectionStats` | 數據列 |
| `sectionSteps` | 步驟流程 |
| `sectionLeadCapture` | 表單欄位預覽 |
| `canvasTagGroup` | 標籤 chips |
| `canvasProofCards` | 證言卡 |
| `sectionBlock` | 群組標籤 + 子積木列表 |

`blockLabel` / `blockIcon`：透過 `buyforyousBlockRegistry` + 動態副標（如「互動決策 · 3 場景 · 12 分支」）。

**既有舊區塊相容**（`canvasText`、`sectionHero`、`canvasColumns`、`richTextHTMLCSS`、`orthomol*`、`sectionBlock` 等）：顯示中文標籤 + 關鍵欄位摘要，不阻斷載入／儲存。

### JK529 新增 schema（Phase 2）

| 路徑 | 說明 |
|------|------|
| `src/buyforyous/schemas/canvasTagGroup.ts` | 標籤組（簡化：純字串，無 portableText） |
| `src/buyforyous/schemas/canvasProofCards.ts` | 證言卡（簡化：純字串標題／副標） |
| `src/buyforyous/schemas/sectionBlock.ts` | 群組 wrapper（內層用 JK529 區塊類型） |

已加入 `sitePage.sections` 與 `schemaTypes` 匯出。

### 樣式

`canvas-layout.css`（兩邊）新增 `.bfy-*` 畫布預覽樣式。

### 測試

- `tests/components.test.tsx`：BUYFORYOUS preset 測試
- `tests/schemaTypes.test.ts`：新 schema + subtitle helper

---

## 代理驗收紀錄

**日期**：2026-09-02  
**驗收者**：Cursor Agent（自動驗收，非用戶）

### 建置／測試

| 命令 | 結果 |
|------|------|
| `jk529-sanity-studio`: `npm run check` | ✅ PASS |
| `jk529-sanity-studio`: `npm test` | ✅ PASS（33 tests / 4 files） |
| `buyforyous-site-life`: `npm run studio:build` | ✅ PASS |

### 功能檢查（程式碼＋單元測試）

| 項目 | 結果 | 依據 |
|------|------|------|
| CanvasEditor 掛載於 page 文件 | ✅ | BFY `sanity/structure.ts` L16；JK529 `structure.ts` sitePage/article |
| `resolveSectionsField` 優先讀 `pageBuilder` | ✅ | `components.tsx` `resolveSectionsField` |
| Block registry 含 BFY 區塊中文標籤 | ✅ | `buyforyousBlockRegistry.ts` |
| 9 種 Life/通用 BFY 區塊有專用 renderer | ✅ | `buyforyousCanvasBlocks.tsx` + `isBuyforyousDedicatedType` |
| `canvasTagGroup` / `canvasProofCards` / `sectionBlock` 專用 renderer | ✅ | 同上 |
| Legacy 類型有 documented fallback | ✅ | `bfy-legacy-wrap` + `buyforyousLegacyBlockHint` |
| `createBlockPreset` 覆蓋新類型 | ✅ | `extendBuyforyousPreset` + `tests/components.test.tsx` |
| 無 broken import / TS 錯誤 | ✅ | `npm run check` + `studio:build` |
| 舊 `siteVisualEditorTool` 未掛載 | ✅ | `sanity.config.ts` 無引用 |

### 已驗證可用（build / test / 程式整合）

- BFY：`structure.ts` 掛載 **頁面 → 畫布編輯**，讀寫 `page.pageBuilder`
- 左側積木選單可新增 12 種 BFY 專用區塊（Life + section + tagGroup / proofCards / sectionBlock）
- 畫布 renderer 與 `createBlockPreset` 已覆蓋上述類型（見 `buyforyousCanvasBlocks.tsx`）
- Legacy 區塊（sectionHero、orthomol* 等）有中文標籤 + 欄位摘要 fallback
- JK529 Studio 同步支援 BFY schema 與畫布渲染

> **Studio UI 目視**：代理環境無法開啟 Sanity Studio。請您在驗收時約 5 分鐘目視（開既有頁、新增一個 Life 區塊、儲存重開）；若異常只需回報現象，不需自行跑 build／test。

### 已知限制

- `sectionBlock` 群組：畫布只顯示子積木 chip，**無法在畫布內直接新增子積木**（需右側表單）
- Legacy 類型（orthomol*、richTextHTMLCSS、canvasColumns 等）僅通用卡，非完整 WYSIWYG
- 前台 Astro 渲染層尚未與畫布預覽完全共用
- `lifeProposals`（複數）與 `lifeProposal`（JK529 單數）schema 並存，未做資料遷移
- 未驗證 checkout/cart（依指示排除）

---

## 待用戶驗收

> 以下為 **UX／產品決策**，非 bug 排查。代理已確認基本功能可用。

1. **編輯手感**：BFY 12 種專用區塊的畫布預覽是否足夠直覺？是否需要更接近前台的最終樣式？
2. **Legacy 頁面**：開啟含 `sectionHero`、`orthomol*` 等舊區塊的頁面，通用卡是否可接受？是否要加強特定類型的專用渲染？
3. **群組區塊**：`sectionBlock` 是否需要在畫布內直接拖放子積木？（Phase 3 可實作）
4. **積木選單**：是否要把 `lifeProposals`（複數）也加入左側選單？目前僅 registry 相容、選單用 JK529 `lifeProposal`
5. **刪除舊編輯器**：確認無人使用後，是否同意刪除 `site-visual-editor-tool.tsx` 及相關 canvas 舊檔？

---

## 區塊對照表

### 重疊（保留 JK529 命名，BUYFORYOUS 舊資料仍用舊 `_type`）

| BUYFORYOUS | JK529 | 備註 |
|------------|-------|------|
| `sectionHero` | `heroSection` | 欄位結構不同，舊頁仍用 sectionHero |
| `lifeProposals` | `lifeProposal` | 欄位不同（items vs cards） |
| `sectionFaq` | `faqSection` | |
| `sectionTestimonials` | `testimonialSection` | |
| `canvasColumns` | `designBlock` multiColumn | |
| `formBlock` | `quoteFormSection` | |
| `canvasText` | `textBlock` | |
| `richTextHTMLCSS` | `richTextSection` / `customMarkupSection` | |

### 已併入 JK529 schema

| `_type` | 標題 |
|---------|------|
| `lifeDecisionGuide` | 互動決策 |
| `lifeStories` | 故事輪播 |
| `lifeCandidates` | 候選清單 |
| `lifePrinciples` | 原則標籤 |
| `lifeProposals` | 提案卡網格 |
| `sectionFeatureGrid` | 圖卡網格 |
| `sectionStats` | 數據列 |
| `sectionSteps` | 步驟流程 |
| `sectionLeadCapture` | 表單收集 |
| `canvasTagGroup` | 標籤組 |
| `canvasProofCards` | 證言卡 |
| `sectionBlock` | 群組 |

---

## Phase 3（待辦）

| 項目 | 說明 |
|------|------|
| `orthomol*`（6 種） | 奧適寶品牌頁專用畫布渲染 + JK529 schema |
| 前台渲染對齊 | `PageCanvas.astro` ↔ JK529 `PreviewBlocks.astro` 共用層 |
| 資料遷移（可選） | `lifeProposals` → `lifeProposal` 等 |
| 刪除舊編輯器 | `site-visual-editor-tool.tsx`（確認無人使用後） |
| Checkout / Cart | **不在本計畫範圍** |

---

## 舊編輯器（已取代，保留供對照）

- `sanity/components/site-visual-editor-tool.tsx`
- `sanity/components/canvas-frontend-preview.tsx`

**不再掛載**於 `sanity.config.ts`。
