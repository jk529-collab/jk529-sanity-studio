# 畫布 ↔ 預覽對齊（JK529）

## 目標
Studio `bfy-canvas editor` 編輯的內容，在「預覽前台／Preview」應顯示同一套區塊資料與結構。

## 已做
- 預覽 GROQ 加深巢狀 `sectionBlock`／`canvasColumns` 投影
- `PreviewBlocks.astro`：群組／欄位改為**遞迴渲染**子積木
- 補齊 FAQ、表單、證言、HTML／文字、Orthomol／商品類積木的預覽分支
- 預覽頁載入 `canvas-surface.css`（自 Life 複製樣式變數，未改 Life 正式站）

## 互動元件策略
BFY 原件依賴 Life CMS／購物車過重，**改在 JK529 重寫精簡互動**（`src/components/interact/`）：
- `StoryCarousel`：故事自動／手動輪播
- `DecisionGuide`：場景展開＋分支點選
- `ShopHeroCarousel`：幻燈片輪播
- `ProofCarousel`：證言輪播
- `ProductChooser`：規格／組合選擇、數量加減（**預覽互動，不接真實購物車／金流**）

未搬 buyforyous 正式站內容；BFY 原站未改動。
