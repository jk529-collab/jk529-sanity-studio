import createDOMPurify from 'dompurify'
import {JSDOM} from 'jsdom'
import {htmlToPageBlocks, type PageBlock} from './html-to-page-blocks'

const window = new JSDOM('').window
const purify = createDOMPurify(window)

/** Node 入口：先 DOMPurify，再交給共用轉換。Studio 不要 import 這個檔。 */
export function convertHtmlToPageBlocks(html: string): PageBlock[] {
  const clean = purify.sanitize(html, {
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'base', 'meta'],
    FORCE_BODY: true,
    ADD_TAGS: ['style', 'section', 'article'],
    CUSTOM_ELEMENT_HANDLING: {
      tagNameCheck: /-/,
      attributeNameCheck: /^(data-|class$|id$|style$)/,
      allowCustomizedBuiltInElements: false,
    },
    ADD_ATTR: [
      'style',
      'align',
      'valign',
      'width',
      'height',
      'colspan',
      'rowspan',
      'class',
      'id',
      'target',
      'data-block',
      'data-bfy-block',
      'data-heading',
      'data-intro',
      'data-label',
      'data-href',
      'data-eyebrow',
      'data-title',
      'data-quote',
      'data-sharer',
      'data-story',
    ],
  })
  return htmlToPageBlocks(clean, (source) => new JSDOM(source).window.document)
}
