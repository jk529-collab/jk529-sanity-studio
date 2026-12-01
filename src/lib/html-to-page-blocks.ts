import {sanitizeLayoutHtml} from './sanitize-layout-html'
import {extractStylesFromHtml} from './extract-html-styles'
import {htmlToBlocks, type DeserializerRule, type HtmlParser} from '@portabletext/block-tools'
import {compileSchema, defineSchema} from '@portabletext/schema'
import {nanoid} from 'nanoid'

/** 畫布積木。欄位對齊 textBlock / callToActionSection / lifeStories，不另發明容器。 */
export type PageBlock = {
  _key: string
  _type: string
  [key: string]: unknown
}

type PtNode = {
  _type?: string
  _key?: string
  style?: string
  listItem?: string
  children?: Array<{text?: string}>
  [key: string]: unknown
}

const blockContentSchema = compileSchema(
  defineSchema({
    styles: [
      {name: 'normal'},
      {name: 'h1'},
      {name: 'h2'},
      {name: 'h3'},
      {name: 'h4'},
      {name: 'blockquote'},
    ],
    lists: [{name: 'bullet'}, {name: 'number'}],
    decorators: [{name: 'strong'}, {name: 'em'}],
    annotations: [],
  }),
)

const FLOW_TAGS = new Set([
  'p',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'blockquote',
  'ul',
  'ol',
  'li',
  'strong',
  'em',
  'b',
  'i',
  'u',
  's',
  'a',
  'br',
  'span',
  'code',
  'pre',
  'hr',
  'img',
  'figure',
  'figcaption',
  'table',
  'thead',
  'tbody',
  'tr',
  'td',
  'th',
  'html',
  'body',
  'head',
])

const DIRTY_TAGS = new Set([
  'iframe',
  'object',
  'embed',
  'applet',
  'script',
  'noscript',
  'svg',
  'canvas',
  'form',
  'video',
  'audio',
  'math',
  'template',
])

const WRAPPER_TAGS = new Set(['div', 'section', 'article', 'aside', 'main', 'header', 'footer', 'nav'])

/**
 * 內建清洗：在 htmlToBlocks 之前拔掉 script、inline 事件、javascript:。
 * 不依賴 window，Node 與 Studio 都能跑。
 */
export function sanitizeSubmittedHtml(html: string): string {
  return sanitizeLayoutHtml(String(html || ''))
}

function plainText(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

function elementText(element: Element, selector: string): string {
  return plainText(element.querySelector(selector)?.textContent || '')
}

function asRootBlock(block: PageBlock) {
  return {_type: '__block', block}
}

/** Retain layout instead of flattening div/span/classes/CSS into Portable Text. */
function layoutBlock(html: string): PageBlock {
  const {html: markup, css} = extractStylesFromHtml(html)
  return {
    _type: 'richTextHTMLCSS',
    _key: nanoid(12),
    editorMode: 'html',
    htmlContent: markup,
    cssContent: css,
    disableShell: true,
  }
}

function paragraphBlock(text: string): PageBlock {
  const body = plainText(text)
  const blockKey = nanoid(12)
  const spanKey = nanoid(12)
  return {
    _type: 'textBlock',
    _key: nanoid(12),
    textStructure: 'paragraph',
    text: body,
    editorMode: 'text',
    content: [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: spanKey, text: body, marks: []}],
      },
    ],
  }
}

function isCallToAction(element: Element): boolean {
  const marker = element.getAttribute('data-block') || element.getAttribute('data-bfy-block') || ''
  if (marker === 'callToActionSection') return true
  const classes = (element.getAttribute('class') || '').split(/\s+/)
  if (classes.includes('cta-trigger') || classes.includes('call-to-action') || classes.includes('callToActionSection')) {
    return true
  }
  return (element.getAttribute('id') || '') === 'cta-trigger'
}

function isLifeStories(element: Element): boolean {
  const marker = element.getAttribute('data-block') || element.getAttribute('data-bfy-block') || ''
  if (marker === 'lifeStories') return true
  const classes = (element.getAttribute('class') || '').split(/\s+/)
  if (classes.includes('life-stories') || classes.includes('lifeStories')) return true
  return (element.getAttribute('id') || '') === 'life-stories'
}

function hasComponentMarker(element: Element): boolean {
  if (element.hasAttribute('class') || element.hasAttribute('id')) return true
  return [...element.attributes].some((attribute) => attribute.name.startsWith('data-'))
}

function isDirty(element: Element): boolean {
  const tag = element.tagName.toLowerCase()
  if (DIRTY_TAGS.has(tag) || tag.includes('-')) return true
  if (FLOW_TAGS.has(tag)) return false
  if (WRAPPER_TAGS.has(tag) && hasComponentMarker(element)) return true
  return false
}

function fallbackText(element: Element): string {
  const text = plainText(element.textContent || '')
  if (text) return text
  return `（已略過未支援的 ${element.tagName.toLowerCase()}）`
}

function toCallToAction(element: Element): PageBlock {
  const anchor = element.querySelector('a')
  const label = element.getAttribute('data-label') || plainText(anchor?.textContent || '')
  const href = element.getAttribute('data-href') || anchor?.getAttribute('href') || ''
  return {
    _type: 'callToActionSection',
    _key: nanoid(12),
    heading: element.getAttribute('data-heading') || elementText(element, 'h1, h2, h3, h4'),
    intro: element.getAttribute('data-intro') || elementText(element, 'p'),
    label,
    ctaLabel: label,
    url: href,
    ctaHref: href,
    href,
  }
}

function toLifeStories(element: Element): PageBlock {
  const cards = [...element.querySelectorAll('article, li, [data-story]')]
  const stories = cards.map((card) => ({
    _type: 'lifeStoryItem',
    _key: nanoid(12),
    title: card.getAttribute('data-title') || plainText(card.querySelector('h3, h4')?.textContent || ''),
    quote: card.getAttribute('data-quote') || plainText(card.querySelector('blockquote, p')?.textContent || ''),
    sharer: card.getAttribute('data-sharer') || plainText(card.querySelector('[data-sharer]')?.textContent || ''),
  }))
  return {
    _type: 'lifeStories',
    _key: nanoid(12),
    eyebrow: element.getAttribute('data-eyebrow') || elementText(element, '.eyebrow'),
    heading: element.getAttribute('data-heading') || elementText(element, 'h2, h1'),
    sectionId: 'stories',
    stories,
  }
}

/** 先認功能積木，認不得的髒標籤降級成 textBlock，其餘交給 htmlToBlocks 的標題／段落規則。 */
export const pageBlockDeserializeRule: DeserializerRule = {
  deserialize(node) {
    if (node.nodeType !== 1) return undefined
    const element = node as Element
    try {
      if (isCallToAction(element)) return asRootBlock(toCallToAction(element))
      if (isLifeStories(element)) return asRootBlock(toLifeStories(element))
      if (WRAPPER_TAGS.has(element.tagName.toLowerCase())) return asRootBlock(layoutBlock(element.outerHTML))
      if (isDirty(element)) return asRootBlock(paragraphBlock(fallbackText(element)))
      return undefined
    } catch {
      return asRootBlock(paragraphBlock(fallbackText(element)))
    }
  },
}

function structureFromPortable(block: PtNode): string {
  if (block.listItem) return 'list'
  const style = block.style || 'normal'
  if (style === 'h1' || style === 'h2' || style === 'h3' || style === 'h4') return style
  if (style === 'blockquote') return 'blockquote'
  return 'paragraph'
}

function portablePlain(block: PtNode): string {
  return plainText((block.children || []).map((child) => child.text || '').join(''))
}

function liftNode(node: PtNode): PageBlock | null {
  const type = node._type || ''
  if (type === 'textBlock' || type === 'richTextHTMLCSS' || type === 'callToActionSection' || type === 'lifeStories') {
    return node as PageBlock
  }
  if (type === 'block') {
    const text = portablePlain(node)
    if (!text) return null
    return {
      _type: 'textBlock',
      _key: nanoid(12),
      textStructure: structureFromPortable(node),
      text,
      editorMode: 'text',
      content: [node],
    }
  }
  const text = plainText(JSON.stringify(node).replace(/<[^>]+>/g, ''))
  if (!text) return null
  return paragraphBlock(text)
}

/** 陣列裡每一個物件都要有 _key，否則畫布拖曳排序會壞。 */
export function stampBlockKeys<T>(value: T, inArray = false): T {
  if (Array.isArray(value)) return value.map((item) => stampBlockKeys(item, true)) as T
  if (!value || typeof value !== 'object') return value
  const source = value as Record<string, unknown>
  const next: Record<string, unknown> = {...source}
  if ((inArray || typeof next._type === 'string') && typeof next._key !== 'string') next._key = nanoid(12)
  for (const [key, child] of Object.entries(next)) {
    if (key.startsWith('_')) continue
    next[key] = stampBlockKeys(child, false)
  }
  return next as T
}

function fallbackDocument(html: string): PageBlock[] {
  const text = plainText(html.replace(/<[^>]+>/g, ' '))
  if (!text) return []
  return stampBlockKeys([paragraphBlock(text)])
}

/**
 * HTML → pageBuilder 積木陣列。
 * parseHtml 由呼叫端注入：Studio 用 DOMParser，Node 用 JSDOM。不要在這裡 import jsdom。
 */
export function htmlToPageBlocks(html: string, parseHtml: HtmlParser): PageBlock[] {
  const clean = sanitizeSubmittedHtml(html)
  if (!plainText(clean.replace(/<[^>]+>/g, ' ')) && !/<(?:img|picture|video|hr)\b/i.test(clean)) return []
  // A styled prototype is one HTML/CSS block: preserving its hierarchy is intentional.
  if (/<style\b|\sstyle\s*=/i.test(clean)) return stampBlockKeys([layoutBlock(clean)])
  try {
    const parsed = htmlToBlocks(clean, blockContentSchema as never, {
      parseHtml,
      keyGenerator: () => nanoid(12),
      rules: [pageBlockDeserializeRule],
    }) as PtNode[]
    const blocks = parsed.map(liftNode).filter((block): block is PageBlock => Boolean(block))
    const stamped = stampBlockKeys(blocks).filter((block) => block._type && block._key)
    if (stamped.length) return stamped
    return fallbackDocument(clean)
  } catch {
    return fallbackDocument(clean)
  }
}
