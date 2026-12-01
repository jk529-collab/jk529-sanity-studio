/** BUYFORYOUS 專用區塊 — 統一版，解決 3 處各寫一次的問題 */

export const BUYFORYOUS_BLOCK_REGISTRY: Record<string, {label: string; icon: string}> = {
  lifeProposals: {label: '提案卡網格', icon: '🍃'},
  lifeProposal: {label: '提案卡網格', icon: '🍃'},
  lifeStories: {label: '故事輪播', icon: '📖'},
  lifeDecisionGuide: {label: '互動決策', icon: '🧭'},
  lifeCandidates: {label: '候選清單', icon: '📋'},
  lifePrinciples: {label: '原則標籤', icon: '🏷'},
  sectionFeatureGrid: {label: '圖卡網格', icon: '⊞'},
  sectionStats: {label: '數據列', icon: '📊'},
  sectionSteps: {label: '步驟流程', icon: '①'},
  sectionLeadCapture: {label: '表單收集', icon: '📥'},
  canvasTagGroup: {label: '標籤組', icon: '🏷'},
  canvasProofCards: {label: '證言卡（舊版）', icon: '💬'},
  canvasText: {label: '文字（舊版）', icon: 'T'},
  richTextHTMLCSS: {label: '傳統編輯器', icon: '✎'},
  canvasColumns: {label: '多重欄位', icon: '|||'},
  canvasButtonGroup: {label: '按鈕組', icon: '▣'},
  sectionBlock: {label: '群組', icon: '▢'},
  sectionHero: {label: '首屏', icon: '✦'},
  sectionFaq: {label: '常見問題', icon: '?'},
  sectionTestimonials: {label: '會員評價／證言', icon: '★'},
  formBlock: {label: '聯絡表單', icon: '✉'},
  inlineImage: {label: '圖片', icon: '🖼'},
  shopHeroCarousel: {label: '商店幻燈片', icon: '🎞'},
  orthomolHero: {label: '奧適寶 大標', icon: '💊'},
  orthomolProduct: {label: '奧適寶 商品', icon: '🧪'},
  orthomolBenefits: {label: '奧適寶 機能', icon: '✓'},
  orthomolStories: {label: '奧適寶 敘事', icon: '📰'},
  orthomolTraits: {label: '奧適寶 特性', icon: '◆'},
  orthomolFaq: {label: '奧適寶 常見問題', icon: '?'},
  productScenes: {label: '應用場景', icon: '🏠'},
  productReviews: {label: '用戶評價', icon: '⭐'},
  productPackPrices: {label: '商品組合價格', icon: '💰'},
  productSpecOptions: {label: '規格', icon: '🧾'},
  productQuantity: {label: '購買數量', icon: '🔢'},
}

export const BUYFORYOUS_PALETTE = [
  {type: 'sectionBlock', label: '群組', sub: '滿版容器；可放欄位與其他積木', icon: '▢'},
  {type: 'shopHeroCarousel', label: '商店幻燈片', sub: '首屏輪播；背景圖與商品卡可換圖', icon: '🎞'},
  {type: 'sectionFaq', label: '常見問題', sub: '問題／答案可分類；畫布＋右欄可增減', icon: '?'},
  {type: 'lifeDecisionGuide', label: '互動決策', sub: '', icon: '🧭'},
  {type: 'lifeStories', label: '故事輪播', sub: '', icon: '📖'},
  {type: 'lifeCandidates', label: '候選清單', sub: '', icon: '📋'},
  {type: 'lifePrinciples', label: '原則標籤', sub: '', icon: '🏷'},
  {type: 'lifeProposals', label: '提案卡網格', sub: '', icon: '🍃'},
  {type: 'sectionFeatureGrid', label: '圖卡網格', sub: '', icon: '⊞'},
  {type: 'sectionStats', label: '數據列', sub: '', icon: '📊'},
  {type: 'sectionSteps', label: '步驟流程', sub: '', icon: '①'},
  {type: 'sectionLeadCapture', label: '行動卡', sub: '標題＋主／次按鈕連結（非表單）', icon: '📥'},
  {type: 'formBlock', label: '聯絡表單', sub: '可填寫送出；回覆進 Studio「表單回覆」', icon: '✉'},
  {type: 'canvasTagGroup', label: '標籤組', sub: '', icon: '🏷'},
  {type: 'sectionTestimonials', label: '會員評價／證言', sub: '引言卡或證言小卡擇一', icon: '💬'},
  {type: 'orthomolHero', label: '奧適寶 大標', sub: '品牌頁大標與導言', icon: '💊', badge: '奧適寶'},
  {type: 'orthomolProduct', label: '奧適寶 商品', sub: '商品圖庫＋規格選擇', icon: '🧪', badge: '奧適寶'},
  {type: 'orthomolBenefits', label: '奧適寶 機能', sub: '機能條列（可新增多筆）', icon: '✓', badge: '奧適寶'},
  {type: 'orthomolStories', label: '奧適寶 敘事', sub: '圖文敘事（可新增多段）', icon: '📰', badge: '奧適寶'},
  {type: 'orthomolTraits', label: '奧適寶 特性', sub: '特性條列＋側圖（可新增多點）', icon: '◆', badge: '奧適寶'},
  {type: 'orthomolFaq', label: '奧適寶 常見問題', sub: '奧適寶專用 FAQ', icon: '?', badge: '奧適寶'},
  {type: 'productScenes', label: '應用場景', sub: '商品頁，預設放主圖下方', icon: '🏠', badge: '商品'},
  {type: 'productReviews', label: '用戶評價', sub: '只放真實評價', icon: '⭐', badge: '商品'},
  {type: 'productPackPrices', label: '商品組合價格', sub: '自動帶入本商品組合價格，可設成單選規格', icon: '💰', badge: '商品'},
  {type: 'productSpecOptions', label: '規格', sub: '顯示本商品的規格選項（取自包裝規格與售價），可在畫布上直接新增、改名、改價', icon: '🧾', badge: '商品'},
  {type: 'productQuantity', label: '購買數量', sub: '數量加減器，帶入購物車並顯示小計', icon: '🔢', badge: '商品'},
] as const

export const BUYFORYOUS_DEDICATED_TYPES = new Set([
  'lifeDecisionGuide',
  'lifeStories',
  'lifeCandidates',
  'lifePrinciples',
  'lifeProposals',
  'lifeProposal',
  'sectionFeatureGrid',
  'sectionStats',
  'sectionSteps',
  'sectionLeadCapture',
  'formBlock',
  'canvasTagGroup',
  'canvasProofCards',
  'sectionBlock',
  'productScenes',
  'productReviews',
])

export const SELF_PADDED_TYPES = new Set([
  ...BUYFORYOUS_DEDICATED_TYPES,
  'orthomolHero',
  'orthomolProduct',
  'orthomolBenefits',
  'orthomolStories',
  'orthomolTraits',
  'orthomolFaq',
])

export function isBuyforyousDedicatedType(type: string) {
  return BUYFORYOUS_DEDICATED_TYPES.has(type)
}

export function isSelfPaddedType(type: string) {
  return SELF_PADDED_TYPES.has(type)
}

/**
 * 積木浮動工具列（第一階段）— 每種積木在工具列中段要顯示哪些動作。
 * 動作的實作集中在 blockToolbar.tsx 的 BLOCK_TOOLBAR_ACTIONS；這裡只宣告。
 * 沒列到的積木只有左段（圖示／拖曳／上下移）與右段（⋮）。
 */
export type BlockToolbarActionId = 'replaceImage' | 'link' | 'align' | 'textStructure'

export const BLOCK_TOOLBAR_REGISTRY: Record<string, {toolbar: BlockToolbarActionId[]}> = {
  inlineImage: {toolbar: ['replaceImage', 'link', 'align']},
  imageSection: {toolbar: ['replaceImage', 'link', 'align']},
  richTextSection: {toolbar: ['replaceImage', 'align']},
  textBlock: {toolbar: ['align', 'link', 'textStructure']},
  canvasText: {toolbar: ['align', 'link', 'textStructure']},
}

export function blockToolbarActions(type: string): BlockToolbarActionId[] {
  return BLOCK_TOOLBAR_REGISTRY[type]?.toolbar || []
}
