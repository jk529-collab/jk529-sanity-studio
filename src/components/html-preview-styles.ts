/** Studio 預覽沙箱 class（自訂 CSS 必須只作用於此容器內） */
export const HTML_PREVIEW_WRAPPER_CLASS = 'html-preview-wrapper'

/** 舊別名：避免既有樣式／腳本斷線 */
export const HTML_PREVIEW_WRAPPER_CLASS_LEGACY = 'b4y-html-preview'

export const HTML_PREVIEW_STYLE = `
.${HTML_PREVIEW_WRAPPER_CLASS},
.${HTML_PREVIEW_WRAPPER_CLASS_LEGACY} {
  font-size: 14px;
  line-height: 1.65;
  color: #334155;
}
.${HTML_PREVIEW_WRAPPER_CLASS} a,
.${HTML_PREVIEW_WRAPPER_CLASS_LEGACY} a {
  color: #0d9488;
  text-decoration: underline;
  text-underline-offset: 2px;
}
.${HTML_PREVIEW_WRAPPER_CLASS} a:hover,
.${HTML_PREVIEW_WRAPPER_CLASS_LEGACY} a:hover {
  color: #0f766e;
}
.${HTML_PREVIEW_WRAPPER_CLASS} a.brand-link,
.${HTML_PREVIEW_WRAPPER_CLASS_LEGACY} a.brand-link {
  color: #0891b2;
  font-weight: 600;
}
.${HTML_PREVIEW_WRAPPER_CLASS} a.link-accent,
.${HTML_PREVIEW_WRAPPER_CLASS_LEGACY} a.link-accent {
  color: #059669;
  font-weight: 600;
}
.${HTML_PREVIEW_WRAPPER_CLASS} strong,
.${HTML_PREVIEW_WRAPPER_CLASS_LEGACY} strong {
  font-weight: 700;
  color: #0f172a;
}
.${HTML_PREVIEW_WRAPPER_CLASS} p,
.${HTML_PREVIEW_WRAPPER_CLASS_LEGACY} p {
  margin: 0.5em 0;
}
.${HTML_PREVIEW_WRAPPER_CLASS} img,
.${HTML_PREVIEW_WRAPPER_CLASS_LEGACY} img {
  max-width: 100%;
  height: auto;
}
`
