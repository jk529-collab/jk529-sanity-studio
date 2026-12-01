import DOMPurify from 'dompurify'
import {sanitizeLayoutHtml} from './sanitize-layout-html'

/** Keep UI markup/CSS; never store executable HTML from the code editor/intake. */
export function sanitizeStudioHtml(html: string): string {
  const purifier = typeof DOMPurify.sanitize === 'function' ? DOMPurify : DOMPurify(window)
  return String(purifier.sanitize(sanitizeLayoutHtml(html), {
    FORCE_BODY: true,
    ADD_TAGS: ['style', 'section', 'article'],
    ADD_ATTR: ['class', 'style', 'id', 'target', 'align', 'valign', 'width', 'height', 'colspan', 'rowspan'],
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'base', 'meta'],
    CUSTOM_ELEMENT_HANDLING: {
      tagNameCheck: /-/,
      attributeNameCheck: /^(data-|class$|id$|style$)/,
      allowCustomizedBuiltInElements: false,
    },
  }))
}
