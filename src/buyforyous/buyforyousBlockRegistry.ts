/** BUYFORYOUS 專用區塊：JK529 畫布編輯器的標籤／圖示對照（含既有資料相容）。 */
export const BUYFORYOUS_BLOCK_REGISTRY: Record<string, {label: string; icon: string; sub?: string}> = {
  // Life 專用（JK529 已新增 schema）
  lifeProposals: {label: '提案卡網格', icon: '🍃', sub: 'lifeProposals'},
  lifeStories: {label: '故事輪播', icon: '📖', sub: 'lifeStories'},
  lifeDecisionGuide: {label: '互動決策', icon: '🧭', sub: 'lifeDecisionGuide'},
  lifeCandidates: {label: '候選清單', icon: '📋', sub: 'lifeCandidates'},
  lifePrinciples: {label: '原則標籤', icon: '🏷', sub: 'lifePrinciples'},
  // 通用區塊（BUYFORYOUS schema，JK529 逐步移植）
  sectionFeatureGrid: {label: '圖卡網格', icon: '⊞', sub: 'sectionFeatureGrid'},
  sectionStats: {label: '數據列', icon: '📊', sub: 'sectionStats'},
  sectionSteps: {label: '步驟流程', icon: '①', sub: 'sectionSteps'},
  sectionLeadCapture: {label: '表單收集', icon: '📥', sub: 'sectionLeadCapture'},
  canvasTagGroup: {label: '標籤組', icon: '🏷', sub: 'canvasTagGroup'},
  canvasProofCards: {label: '證言卡', icon: '💬', sub: 'canvasProofCards'},
  canvasText: {label: 'Text', icon: 'T', sub: 'canvasText'},
  richTextHTMLCSS: {label: '傳統編輯器', icon: '✎', sub: 'richTextHTMLCSS'},
  canvasColumns: {label: '欄位', icon: '|||', sub: 'canvasColumns'},
  canvasButtonGroup: {label: '按鈕組', icon: '▣', sub: 'canvasButtonGroup'},
  sectionBlock: {label: '群組', icon: '▢', sub: 'sectionBlock'},
  sectionHero: {label: 'hero', icon: '✦', sub: 'sectionHero'},
  sectionFaq: {label: 'faq', icon: '?', sub: 'sectionFaq'},
  sectionTestimonials: {label: '推薦見證', icon: '★', sub: 'sectionTestimonials'},
  formBlock: {label: '表單行動', icon: '📝', sub: 'formBlock'},
  inlineImage: {label: '圖片', icon: '🖼', sub: 'inlineImage'},
  // Orthomol 品牌（保留編輯既有頁面）
  orthomolHero: {label: 'Orthomol 大標', icon: '💊', sub: 'orthomolHero'},
  orthomolProduct: {label: 'Orthomol 商品', icon: '🧪', sub: 'orthomolProduct'},
  orthomolBenefits: {label: 'Orthomol 機能', icon: '✓', sub: 'orthomolBenefits'},
  orthomolStories: {label: 'Orthomol 敘事', icon: '📰', sub: 'orthomolStories'},
  orthomolTraits: {label: 'Orthomol 特性', icon: '◆', sub: 'orthomolTraits'},
  orthomolFaq: {label: 'Orthomol FAQ', icon: '?', sub: 'orthomolFaq'},
}

/** 可從 JK529 左側積木選單新增的 BUYFORYOUS 專用區塊（已併入 JK529 schema 者）。 */
export const BUYFORYOUS_PALETTE = [
  {type: 'lifeDecisionGuide', label: '互動決策', sub: 'lifeDecisionGuide · Life 專用', icon: '🧭', badge: 'Life'},
  {type: 'lifeStories', label: '故事輪播', sub: 'lifeStories', icon: '📖'},
  {type: 'lifeCandidates', label: '候選清單', sub: 'lifeCandidates', icon: '📋'},
  {type: 'lifePrinciples', label: '原則標籤', sub: 'lifePrinciples', icon: '🏷'},
  {type: 'lifeProposals', label: '提案卡網格', sub: 'lifeProposals · Life', icon: '🍃', badge: 'Life'},
  {type: 'sectionFeatureGrid', label: '圖卡網格', sub: 'sectionFeatureGrid', icon: '⊞'},
  {type: 'sectionStats', label: '數據列', sub: 'sectionStats', icon: '📊'},
  {type: 'sectionSteps', label: '步驟流程', sub: 'sectionSteps', icon: '①'},
  {type: 'sectionLeadCapture', label: '表單收集', sub: 'sectionLeadCapture', icon: '📥'},
  {type: 'canvasTagGroup', label: '標籤組', sub: 'canvasTagGroup', icon: '🏷'},
  {type: 'canvasProofCards', label: '證言卡', sub: 'canvasProofCards', icon: '💬'},
  {type: 'sectionBlock', label: '群組', sub: 'sectionBlock', icon: '▢'},
] as const
