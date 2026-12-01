/** Sanity Studio 編輯器 UI 文案（集中管理；sanity/components 引用） */

export const STUDIO_EDITOR_COPY = {
  formatTablistLabel: '內容格式',
  previewRichTextTab: '預覽／富文本',
  richTextTab: '富文本',
  htmlSourceTab: 'HTML 原始碼',
  cssTab: 'CSS',
  richTextHint:
    '選字用工具列改顏色（選色卡）、底色、字級。同一列可調容器寬度、行高、區塊背景。',
  layoutPreviewHint:
    '這是 HTML 預覽。點它會跳出說明；要改顏色／字級請回到「富文本」選字。',
  htmlUniversalHint:
    'HTML 原始碼：可自由貼入合法標籤、class 與 inline style（Flex、Grid、多欄、卡片等）；切換回預覽時完整保留，不會被轉成純文字。',
  htmlSecurityNote: '基於安全考量，script、iframe 與事件屬性（onclick 等）會被自動移除。',
  cssHint: 'CSS：只寫本區塊樣式，會套用到「HTML 原始碼」。請用 class 選取，避免影響全站。',
  plainTextTab: '純文本',
  htmlTab: 'HTML',
  plainTextHint: '純文本模式：直接輸入上方大框；需要排版請切換 HTML。',
  htmlPlainHint:
    'HTML 模式：可貼入任意合法排版 HTML；切換回純文本時內容原樣保留（前台經安全消毒後渲染）。',
  plainPlaceholder: '輸入純文字；換行會保留。需要排版請切換「HTML」。',
  htmlPlaceholder:
    '<div style="display:flex;gap:1rem">\n  <div>欄位 A</div>\n  <div>欄位 B</div>\n</div>',
  readOnlyHint:
    '此視圖為唯讀（例如正在看「已發布」版本）。請在文件標題列選擇 編輯 或切換至草稿後再改。',
  previewSummary: '展開前台預覽（近似）',
  htmlTagWarning:
    '目前內容尚無 HTML 標籤，前台會當純文字顯示；要排版請加上 <div>、<p> 等標籤。',
} as const;
