import {nanoid} from 'nanoid'
import type {PageBlock} from './html-to-page-blocks'
import {LAYOUT_DEFAULTS} from './layout-defaults'
import {cleanLength} from './shape-block'

/**
 * HTML → 原生畫布積木（自動拆分）。
 *
 * 走訪 DOM：
 * - 2 欄以上的排版（CSS grid 欄數、flex 橫排，或同層 2–6 個容器）→ 多重欄位 canvasColumns
 * - h1 一律降為 h2（頁面標題才是唯一 H1）；h2–h6、p、ul/ol、blockquote → 文字 textBlock
 * - 一組按鈕樣式的連結 → 按鈕組 canvasButtonGroup
 * - <img> → 圖片 inlineImage
 * - 純 CSS 插畫／無法對應的片段 → 只把該片段留成小塊 HTML（richTextHTMLCSS）
 * - <style> 裡的簡單樣式（色、字級、字重、行高、字距、內外距、圓角、邊框、背景色、對齊）
 *   換算成積木的 displayStyle／elementStyles；換不了的列在 report.lost。
 *
 * parseHtml 由呼叫端注入（Studio 用 DOMParser，Node 用 JSDOM），本檔不 import DOM 實作。
 */

export type SplitReport = {
  /** 已換成積木樣式的 CSS 屬性 */
  kept: string[]
  /** 沒有對應欄位、沒帶過去的 CSS（屬性：範例選擇器） */
  lost: string[]
  /** 保留成小塊 HTML 的片段說明 */
  htmlPieces: string[]
  /** 其他提醒（例如 h1 已降為 h2、圖片需重新上傳） */
  notes: string[]
}

export type SplitResult = {blocks: PageBlock[]; report: SplitReport}

type Decls = Record<string, string>
type Rule = {selector: string; decls: Decls; order: number; spec: number; pseudo?: string}

const key = () => nanoid(12)

// ───────────────────────────── CSS 解析 ─────────────────────────────

function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '')
}

function splitTopLevel(value: string, separator: string): string[] {
  const out: string[] = []
  let depth = 0
  let quote = ''
  let current = ''
  for (const char of value) {
    if (quote) {
      current += char
      if (char === quote) quote = ''
      continue
    }
    if (char === '"' || char === "'") {
      quote = char
      current += char
      continue
    }
    if (char === '(' || char === '[') depth += 1
    if (char === ')' || char === ']') depth = Math.max(0, depth - 1)
    if (char === separator && depth === 0) {
      out.push(current)
      current = ''
      continue
    }
    current += char
  }
  out.push(current)
  return out
}

function parseDecls(body: string): Decls {
  const decls: Decls = {}
  for (const part of splitTopLevel(body, ';')) {
    const index = part.indexOf(':')
    if (index < 1) continue
    const prop = part.slice(0, index).trim().toLowerCase()
    const value = part
      .slice(index + 1)
      .replace(/!important/gi, '')
      .trim()
    if (prop && value) decls[prop] = value
  }
  return decls
}

function specificity(selector: string): number {
  const ids = (selector.match(/#[\w-]+/g) || []).length
  const classes = (selector.match(/\.[\w-]+|\[[^\]]+\]|:(?!:)[\w-]+/g) || []).length
  const tags = (selector.replace(/#[\w-]+|\.[\w-]+|\[[^\]]+\]|::?[\w-]+(\([^)]*\))?/g, ' ').match(/[a-z][\w-]*/gi) || []).length
  return ids * 100 + classes * 10 + tags
}

type ParsedCss = {rules: Rule[]; pseudo: Rule[]; keyframes: string[]; lostAt: string[]}

export function parseCss(source: string): ParsedCss {
  const css = stripComments(source)
  const rules: Rule[] = []
  const pseudo: Rule[] = []
  const keyframes: string[] = []
  const lostAt: string[] = []
  let order = 0
  let index = 0
  while (index < css.length) {
    const open = css.indexOf('{', index)
    if (open < 0) break
    const prelude = css.slice(index, open).trim()
    // 找對應的 }
    let depth = 1
    let cursor = open + 1
    while (cursor < css.length && depth > 0) {
      if (css[cursor] === '{') depth += 1
      else if (css[cursor] === '}') depth -= 1
      cursor += 1
    }
    const body = css.slice(open + 1, cursor - 1)
    index = cursor
    if (!prelude) continue
    if (prelude.startsWith('@')) {
      if (/^@(-webkit-)?keyframes/i.test(prelude)) keyframes.push(`${prelude}{${body}}`)
      else lostAt.push(prelude.replace(/\s+/g, ' '))
      continue
    }
    const decls = parseDecls(body)
    for (const raw of splitTopLevel(prelude, ',')) {
      const selector = raw.trim()
      if (!selector) continue
      const pseudoMatch = /::?(before|after)\s*$/i.exec(selector)
      order += 1
      if (pseudoMatch) {
        const base = selector.slice(0, pseudoMatch.index).trim() || '*'
        pseudo.push({selector: base, decls, order, spec: specificity(selector), pseudo: pseudoMatch[1].toLowerCase()})
        continue
      }
      // :hover / :focus / :active 等互動狀態：積木沒有對應欄位
      if (/:(hover|focus|active|visited|focus-visible|focus-within|checked|disabled)/i.test(selector)) {
        lostAt.push(selector)
        continue
      }
      rules.push({selector, decls, order, spec: specificity(selector)})
    }
  }
  return {rules, pseudo, keyframes, lostAt}
}

function safeMatches(element: Element, selector: string): boolean {
  try {
    return element.matches(selector)
  } catch {
    return false
  }
}

function parseInlineStyle(element: Element): Decls {
  return parseDecls(element.getAttribute('style') || '')
}

const INHERITED = ['color', 'font-size', 'font-weight', 'line-height', 'letter-spacing', 'text-align', 'font-style', 'text-transform']

class StyleEngine {
  private own = new Map<Element, Decls>()
  private varsCache = new Map<Element, Record<string, string>>()
  constructor(private css: ParsedCss) {}

  ownDecls(element: Element): Decls {
    const cached = this.own.get(element)
    if (cached) return cached
    const matched = this.css.rules
      .filter((rule) => safeMatches(element, rule.selector))
      .sort((a, b) => a.spec - b.spec || a.order - b.order)
    const decls: Decls = {}
    for (const rule of matched) Object.assign(decls, rule.decls)
    Object.assign(decls, parseInlineStyle(element))
    this.own.set(element, decls)
    return decls
  }

  vars(element: Element | null): Record<string, string> {
    if (!element) return {}
    const cached = this.varsCache.get(element)
    if (cached) return cached
    const inherited = {...this.vars(element.parentElement)}
    for (const [prop, value] of Object.entries(this.ownDecls(element))) {
      if (prop.startsWith('--')) inherited[prop] = value
    }
    this.varsCache.set(element, inherited)
    return inherited
  }

  resolve(element: Element, value: string): string {
    const vars = this.vars(element)
    let next = value
    for (let round = 0; round < 6 && /var\(/.test(next); round += 1) {
      next = next.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*((?:[^()]|\([^()]*\))*))?\)/g, (_all, name: string, fallback?: string) =>
        vars[name] !== undefined ? vars[name] : (fallback || '').trim(),
      )
    }
    return next.trim()
  }

  /** 元素本身的樣式（var() 已代入，不含繼承） */
  decls(element: Element): Decls {
    const out: Decls = {}
    for (const [prop, value] of Object.entries(this.ownDecls(element))) {
      if (prop.startsWith('--')) continue
      const resolved = this.resolve(element, value)
      if (resolved) out[prop] = resolved
    }
    return out
  }

  /** 元素本身＋祖先繼承下來的文字樣式（只看貼上的片段與 :root/body） */
  withInherited(element: Element): Decls {
    const own = this.decls(element)
    const out: Decls = {...own}
    for (const prop of INHERITED) {
      if (out[prop]) continue
      let parent = element.parentElement
      while (parent) {
        const value = this.decls(parent)[prop]
        if (value) {
          out[prop] = value
          break
        }
        parent = parent.parentElement
      }
    }
    return out
  }

  pseudoFor(element: Element): Rule[] {
    return this.css.pseudo.filter((rule) => safeMatches(element, rule.selector))
  }
}

// ───────────────────────────── 樣式對應 ─────────────────────────────

type DisplayStyle = Record<string, string>

const MAPPED_PROPS = new Set([
  'color',
  'font-size',
  'font-weight',
  'line-height',
  'letter-spacing',
  'font-style',
  'text-decoration',
  'text-align',
  'background-color',
  'background',
  'padding',
  'padding-top',
  'padding-right',
  'padding-bottom',
  'padding-left',
  'margin',
  'margin-top',
  'margin-right',
  'margin-bottom',
  'margin-left',
  'border',
  'border-width',
  'border-style',
  'border-color',
  'border-radius',
  'border-top',
  'border-right',
  'border-bottom',
  'border-left',
  'opacity',
  'box-shadow',
  'overflow',
  'max-width',
  'text-transform',
  'aspect-ratio',
  'object-fit',
  // 版面：已換成欄位結構本身
  'display',
  'grid-template-columns',
  'gap',
  'column-gap',
  'grid-gap',
  'align-items',
  'justify-content',
  'flex-direction',
  'flex-wrap',
  'flex',
  // 格狀（橫列＋直列）：欄數 × 列數、跨欄／跨列
  'grid-column',
  'grid-row',
  'grid-template-rows',
])

/** 轉成「群組色塊」時由「色塊與定位」接手的屬性（不算沒帶過去） */
const SHAPE_PROPS = new Set(['position', 'top', 'right', 'bottom', 'left', 'width', 'height', 'min-height', 'z-index', 'transform', 'place-content', 'place-items', 'content'])
const SHAPE_TEXT_KEYS = new Set(['textColor', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'fontStyle', 'textDecoration', 'textAlign'])
const SHAPE_BLOCK_TAGS = new Set(['img', 'svg', 'canvas', 'video', 'iframe', 'picture', 'object', 'embed', 'input', 'select', 'textarea', 'button', 'a', 'table', 'ul', 'ol'])

const IGNORED_PROPS = new Set(['font-family', 'box-sizing', 'cursor', 'transition', '-webkit-font-smoothing', 'text-rendering', 'list-style', 'text-decoration-line', 'row-gap'])

function isColorToken(value: string): boolean {
  const v = value.trim()
  if (!v) return false
  if (/^(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\(.*\)$/i.test(v)) return true
  if (/\s/.test(v)) return false
  return /^(#[0-9a-f]{3,8}|[a-z]+)$/i.test(v) && !/^(none|inherit|initial|unset|auto|currentcolor|transparent)$/i.test(v)
}

function backgroundColorOf(decls: Decls): string | undefined {
  const bgc = decls['background-color']
  if (bgc && (isColorToken(bgc) || /^transparent$/i.test(bgc.trim()))) return bgc
  const bg = decls.background
  if (bg && !/url\(|gradient\(/i.test(bg)) {
    const tokens = splitTopLevel(bg, ' ').map((t) => t.trim()).filter(Boolean)
    const color = tokens.find(isColorToken)
    if (color) return color
  }
  return undefined
}

function emToRem(value: string): string {
  return value.replace(/(\d*\.?\d+)em\b/g, '$1rem')
}

function opacityPercent(value: string): string | undefined {
  const n = Number(value)
  if (!Number.isFinite(n)) return undefined
  return String(Math.round((n <= 1 ? n * 100 : n)))
}

function parseBorder(value: string): Partial<DisplayStyle> {
  const out: DisplayStyle = {}
  for (const token of splitTopLevel(value, ' ').map((t) => t.trim()).filter(Boolean)) {
    if (/^(none|solid|dashed|dotted|double|groove|ridge|inset|outset)$/i.test(token)) out.borderStyle = token
    else if (/^\d*\.?\d+(px|rem|em)?$/.test(token) || /^(thin|medium|thick)$/.test(token)) out.borderWidth = emToRem(token)
    else out.borderColor = token
  }
  return out
}

/** 文字類（會同時寫進 displayStyle 與 elementStyles 的 text） */
function typographyStyle(decls: Decls): DisplayStyle {
  const out: DisplayStyle = {}
  if (decls.color && isColorToken(decls.color)) out.textColor = decls.color
  if (decls['font-size']) out.fontSize = emToRem(decls['font-size'])
  if (decls['font-weight']) out.fontWeight = decls['font-weight']
  if (decls['line-height']) out.lineHeight = decls['line-height']
  if (decls['letter-spacing']) out.letterSpacing = decls['letter-spacing']
  if (decls['font-style']) out.fontStyle = decls['font-style']
  if (decls['text-decoration']) out.textDecoration = decls['text-decoration']
  return out
}

/** 內外距：只有簡寫 → 保留簡寫；有單邊 → 展開成四邊（前台遇到任一單邊就不讀簡寫） */
function boxSides(decls: Decls, prop: 'padding' | 'margin'): DisplayStyle {
  const sides = ['top', 'right', 'bottom', 'left'] as const
  const hasSide = sides.some((side) => decls[`${prop}-${side}`])
  const shorthand = decls[prop]
  if (!hasSide) return shorthand ? {[prop]: shorthand} : {}
  const parts = shorthand ? splitTopLevel(shorthand, ' ').map((t) => t.trim()).filter(Boolean) : []
  const [t = '0', r = t, b = t, l = r] = parts
  const base = {top: t, right: r, bottom: b, left: l}
  const out: DisplayStyle = {}
  for (const side of sides) {
    const value = decls[`${prop}-${side}`] || base[side]
    out[`${prop}${side[0].toUpperCase()}${side.slice(1)}`] = value
  }
  return out
}

/** 外框類：背景、內外距、圓角、邊框、對齊、透明度 */
function boxStyle(decls: Decls): DisplayStyle {
  const out: DisplayStyle = {}
  const bg = backgroundColorOf(decls)
  if (bg && !/^transparent$/i.test(bg)) out.backgroundColor = bg
  Object.assign(out, boxSides(decls, 'padding'), boxSides(decls, 'margin'))
  if (decls['border-radius']) out.borderRadius = emToRem(decls['border-radius'])
  if (decls.border) Object.assign(out, parseBorder(decls.border))
  if (decls['border-width']) out.borderWidth = emToRem(decls['border-width'])
  if (decls['border-style']) out.borderStyle = decls['border-style']
  if (decls['border-color']) out.borderColor = decls['border-color']
  // 單邊框線（例如 border-left 強調線、border-top 分隔線）：存成 CSS 簡寫，右側可改
  for (const side of SIDES) {
    const value = (decls[`border-${side}`] || '').trim()
    if (value && !/^(none|0(px)?)(\s|$)/i.test(value)) out[`border${cap(side)}`] = value
  }
  if (decls['text-align']) out.textAlign = decls['text-align'] === 'start' ? 'left' : decls['text-align'] === 'end' ? 'right' : decls['text-align']
  if (decls.opacity) {
    const pct = opacityPercent(decls.opacity)
    if (pct) out.opacity = pct
  }
  if (decls['box-shadow'] && decls['box-shadow'] !== 'none') out.boxShadow = shadowPreset(decls['box-shadow'])
  if (decls.overflow === 'hidden' || decls.overflow === 'clip') out.overflow = 'hidden'
  // 刻意設定的外框：避免白底＋#e5e7eb 框線被當成舊版自動外框而清掉（見 block-surface.ts）
  if (out.backgroundColor || out.borderWidth || out.borderColor || SIDES.some((s) => out[`border${cap(s)}`])) out.surface = 'custom'
  return out
}

/** box-shadow → 小／中／大（依模糊半徑） */
function shadowPreset(value: string): string {
  const lengths = (value.match(/-?\d*\.?\d+px/g) || []).map((v) => Math.abs(Number.parseFloat(v)))
  const blur = lengths[2] ?? lengths[1] ?? 0
  return blur <= 6 ? 'sm' : blur <= 32 ? 'md' : 'lg'
}

function nonEmpty<T extends object>(value: T): T | undefined {
  return Object.keys(value).length ? value : undefined
}

/** 拆出來的積木一律填滿所在的群組／欄（右側「版寬」可改） */
const FULL_WIDTH = () => ({layoutWidth: 'full'})

type Side = 'top' | 'right' | 'bottom' | 'left'
const SIDES: Side[] = ['top', 'right', 'bottom', 'left']
const cap = (side: Side) => `${side[0].toUpperCase()}${side.slice(1)}`

/** padding／margin 簡寫＋單邊 → 四邊字串（沒寫就回 undefined） */
function expandSides(decls: Decls, prop: 'padding' | 'margin'): Record<Side, string> | undefined {
  const hasSide = SIDES.some((side) => decls[`${prop}-${side}`])
  const shorthand = decls[prop]
  if (!hasSide && !shorthand) return undefined
  const parts = shorthand ? splitTopLevel(shorthand, ' ').map((t) => t.trim()).filter(Boolean) : []
  const [t = '0', r = t, b = t, l = r] = parts
  const base: Record<Side, string> = {top: t, right: r, bottom: b, left: l}
  const out = {} as Record<Side, string>
  for (const side of SIDES) out[side] = decls[`${prop}-${side}`] || base[side]
  return out
}

function isZeroLength(value: string | undefined): boolean {
  return !value || /^0(px|rem|em|%)?$/.test(value.trim())
}

/** 長度相加：都是 px 直接加，否則用 calc() */
function addLength(a: string | undefined, b: string | undefined): string {
  if (isZeroLength(a)) return b || '0px'
  if (isZeroLength(b)) return a || '0px'
  const pa = /^(-?\d*\.?\d+)px$/.exec(String(a).trim())
  const pb = /^(-?\d*\.?\d+)px$/.exec(String(b).trim())
  if (pa && pb) return `${Math.round((Number(pa[1]) + Number(pb[1])) * 100) / 100}px`
  return `calc(${a} + ${b})`
}

/**
 * 內容寬度：max-width: 1120px、width: min(1120px, calc(100% - 40px))、width: calc(100% - 40px)、
 * width: 1120px + margin auto → 最大寬度與左右留白（留白＝扣掉的寬度一半）
 */
function contentWidthOf(decls: Decls): {max?: number; gutter?: number} {
  const out: {max?: number; gutter?: number} = {}
  const mw = pxNumber(decls['max-width'])
  if (mw) out.max = mw
  const width = String(decls.width || '').replace(/\s+/g, ' ').trim()
  const minFn = /^min\((.+)\)$/i.exec(width)
  const parts = minFn ? splitTopLevel(minFn[1], ',').map((p) => p.trim()) : [width]
  for (const part of parts) {
    const px = pxNumber(part)
    if (px && (minFn || /auto/.test(decls.margin || '') || decls['margin-left'] === 'auto')) {
      out.max = out.max ? Math.min(out.max, px) : px
      continue
    }
    const gap = /^(?:calc\()?\s*100% - (\d*\.?\d+)px\s*\)?$/.exec(part)
    if (gap) out.gutter = Number(gap[1]) / 2
  }
  return out
}

function pxNumber(value: string | undefined): number | undefined {
  const raw = String(value || '').trim()
  const px = /^(\d*\.?\d+)px$/.exec(raw)
  if (px) return Number(px[1])
  const rem = /^(\d*\.?\d+)r?em$/.exec(raw)
  if (rem) return Number(rem[1]) * 16
  return undefined
}

/** 在積木 displayStyle 的某一邊加上長度（先把簡寫展開，前台遇到單邊就不讀簡寫） */
function addSide(block: PageBlock, prop: 'padding' | 'margin', side: Side, value: string) {
  if (isZeroLength(value)) return
  const ds = {...((block.displayStyle as DisplayStyle | undefined) || {})}
  const sideKeys = SIDES.map((s) => `${prop}${cap(s)}`)
  if (!sideKeys.some((k) => ds[k])) {
    const parts = ds[prop] ? splitTopLevel(ds[prop], ' ').map((t) => t.trim()).filter(Boolean) : []
    const [t = '0px', r = t, b = t, l = r] = parts
    const base: Record<Side, string> = {top: t, right: r, bottom: b, left: l}
    for (const s of SIDES) ds[`${prop}${cap(s)}`] = base[s]
  }
  delete ds[prop]
  const k = `${prop}${cap(side)}`
  ds[k] = addLength(ds[k], value)
  block.displayStyle = ds
}

function hasVisibleBorder(decls: Decls): boolean {
  const border = decls.border || ''
  if (border && !/^(none|0(px)?)(\s|$)/i.test(border.trim())) return true
  if (SIDES.some((side) => {
    const value = (decls[`border-${side}`] || '').trim()
    return value && !/^(none|0(px)?)(\s|$)/i.test(value)
  })) return true
  return Boolean(decls['border-width'] && !isZeroLength(decls['border-width']))
}

/** 有自己的底色／框線／陰影 → 是一張「卡片」 */
function hasCardBox(decls: Decls): boolean {
  const bg = backgroundColorOf(decls)
  return Boolean((bg && !/^transparent$/i.test(bg)) || hasVisibleBorder(decls) || (decls['box-shadow'] && decls['box-shadow'] !== 'none'))
}

// ───────────────────────────── DOM 輔助 ─────────────────────────────

const SKIP_TAGS = new Set(['style', 'script', 'noscript', 'template', 'meta', 'link', 'title', 'head', 'base'])
const HEADING = /^h[1-6]$/
const TEXT_TAGS = new Set(['p', 'blockquote', 'pre', 'address'])
const LIST_TAGS = new Set(['ul', 'ol'])
const INLINE_TAGS = new Set(['strong', 'b', 'em', 'i', 'u', 's', 'span', 'small', 'mark', 'code', 'label', 'sup', 'sub', 'abbr', 'time', 'cite', 'q', 'del', 'ins', 'kbd'])
const CONTAINER_TAGS = new Set(['div', 'section', 'article', 'aside', 'main', 'header', 'footer', 'nav', 'figure', 'hgroup', 'body', 'center', 'form', 'fieldset', 'details', 'summary', 'li', 'dl', 'dd', 'dt'])
const SECTION_TAGS = new Set(['section', 'article', 'header', 'footer', 'main', 'nav', 'aside'])
const EMBED_TAGS = new Set(['svg', 'canvas', 'video', 'audio', 'iframe', 'object', 'embed', 'picture', 'table', 'math'])

function tag(element: Element): string {
  return element.tagName.toLowerCase()
}

function elementChildren(element: Element): Element[] {
  return [...element.children].filter((child) => !SKIP_TAGS.has(tag(child)))
}

function hasOwnText(element: Element): boolean {
  return [...element.childNodes].some((node) => node.nodeType === 3 && (node.textContent || '').trim())
}

function plainText(element: Element): string {
  return (element.textContent || '').replace(/\s+/g, ' ').trim()
}

/** 文字內容；<br> 變換行，其餘空白收合 */
function textWithBreaks(node: Node): string {
  let out = ''
  node.childNodes.forEach((child) => {
    if (child.nodeType === 3) out += (child.textContent || '').replace(/\s+/g, ' ')
    else if (child.nodeType === 1) {
      const name = tag(child as Element)
      if (name === 'br') out += '\n'
      else if (!SKIP_TAGS.has(name)) out += textWithBreaks(child)
    }
  })
  return out
}

function lines(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
}

function describe(element: Element): string {
  const cls = (element.getAttribute('class') || '').trim().split(/\s+/).filter(Boolean)
  return `${tag(element)}${cls.length ? `.${cls.join('.')}` : ''}`
}

function classList(element: Element): string[] {
  return (element.getAttribute('class') || '').split(/\s+/).filter(Boolean)
}

// ───────────────────────────── 轉換器 ─────────────────────────────

type Ctx = {inColumns: boolean; inSection: boolean}

class Splitter {
  report: SplitReport = {kept: [], lost: [], htmlPieces: [], notes: []}
  private kept = new Set<string>()
  private lost = new Map<string, string>()
  private pieceSeq = 0
  private pieceId = nanoid(6).replace(/[^a-z0-9]/gi, 'x')
  private demotedH1 = false
  /** 已由群組（sectionBlock）吸收內距／最大寬度的元素 */
  private consumed = new Set<Element>()
  /** 最外層頁面包裝的底色：沒有自己底色的群組沿用它 */
  private pageBg: string | undefined

  constructor(private styles: StyleEngine, private css: ParsedCss) {}

  private track(element: Element, decls: Decls) {
    for (const prop of Object.keys(decls)) {
      if (MAPPED_PROPS.has(prop) || (this.shapeEls.has(element) && SHAPE_PROPS.has(prop))) this.kept.add(prop)
      else if (!IGNORED_PROPS.has(prop) && !this.lost.has(prop)) this.lost.set(prop, describe(element))
    }
  }

  finish(): SplitReport {
    this.report.kept = [...this.kept].sort()
    this.report.lost = [...this.lost.entries()].map(([prop, where]) => `${prop}（${where}）`)
    const atRules = [...new Set(this.css.lostAt)]
    if (atRules.length) this.report.lost.push(...atRules.map((rule) => `${rule}（RWD／互動狀態規則，積木沒有對應欄位）`))
    if (this.demotedH1) this.report.notes.push('原始 h1 已降為 h2：頁面標題才是唯一 H1。')
    return this.report
  }

  // ── 積木建立 ──

  private textBrick(element: Element, structure: string, text: string, styleSource: Element = element): PageBlock | null {
    const rows = lines(text)
    if (!rows.length) return null
    const decls = this.styles.withInherited(styleSource)
    this.track(styleSource, this.styles.decls(styleSource))
    const typo = typographyStyle(decls)
    if (!typo.fontWeight && (tag(styleSource) === 'strong' || tag(styleSource) === 'b')) typo.fontWeight = '700'
    const box = boxStyle(this.styles.decls(styleSource))
    if (!box.textAlign && decls['text-align']) box.textAlign = decls['text-align']
    const display = nonEmpty({...box, ...typo})
    let transformed = rows
    const transform = decls['text-transform']
    if (transform === 'uppercase') transformed = rows.map((row) => row.toUpperCase())
    // 只存純文字 text（畫布與前台都讀它）；不另存 Portable Text，前台才不會套站內段落的預設外距與限寬
    const block: PageBlock = {
      _type: 'textBlock',
      _key: key(),
      textStructure: structure,
      text: transformed.join('\n'),
      editorMode: 'text',
      appearance: FULL_WIDTH(),
    }
    if (display) block.displayStyle = display
    // 文字元素本身外距歸零：間距只留在積木外殼，避免站內 h2／p 預設外距疊上去
    block.elementStyles = [{_key: key(), _type: 'elementStyleEntry', target: 'text', style: {...typo, margin: '0'}}]
    return block
  }

  private headingStructure(element: Element): string {
    const level = Number(tag(element).slice(1))
    if (level === 1) {
      this.demotedH1 = true
      return 'h2'
    }
    return `h${level}`
  }

  private isButtonLike(anchor: Element): boolean {
    if (!['a', 'button'].includes(tag(anchor))) return false
    if (tag(anchor) === 'button') return true
    if (classList(anchor).some((name) => /btn|button|cta/i.test(name))) return true
    const decls = this.styles.decls(anchor)
    const bg = backgroundColorOf(decls)
    return Boolean((bg && !/transparent/i.test(bg)) || ((decls.padding || decls['padding-top']) && (decls.border || decls['border-width'])))
  }

  private isButtonGroup(element: Element): boolean {
    if (hasOwnText(element)) return false
    const kids = elementChildren(element)
    if (!kids.length || kids.length > 6) return false
    if (!kids.every((kid) => ['a', 'button'].includes(tag(kid)))) return false
    return kids.length >= 2 || kids.some((kid) => this.isButtonLike(kid))
  }

  private buttonVariant(button: Element, index: number): 'solid' | 'line' {
    if (classList(button).some((name) => /alt|secondary|outline|ghost|line|light/i.test(name))) return 'line'
    const decls = this.styles.decls(button)
    const bg = backgroundColorOf(decls)
    if ((!bg || /transparent/i.test(bg)) && (decls.border || decls['border-width'])) return 'line'
    void index
    return 'solid'
  }

  private buttonGroup(element: Element, buttons: Element[]): PageBlock {
    const groupDecls = this.styles.decls(element)
    this.track(element, groupDecls)
    const elementStyles: Array<Record<string, unknown>> = []
    const items = buttons.map((button, index) => {
      const buttonKey = key()
      const decls = this.styles.withInherited(button)
      this.track(button, this.styles.decls(button))
      const own = this.styles.decls(button)
      const {marginTop: _mt, marginRight: _mr, marginBottom: _mb, marginLeft: _ml, margin: _m, textAlign: _ta, ...box} = boxStyle(own)
      const style = nonEmpty({...box, ...typographyStyle(decls), width: 'auto'})
      if (style) elementStyles.push({_key: key(), _type: 'elementStyleEntry', target: `button:${buttonKey}:label`, style})
      return {
        _key: buttonKey,
        _type: 'canvasButton',
        label: lines(textWithBreaks(button)).join(' ') || '按鈕',
        href: button.getAttribute('href') || '#',
        variant: this.buttonVariant(button, index),
      }
    })
    const display: DisplayStyle = {}
    const box = boxStyle(groupDecls)
    for (const prop of ['margin', 'marginTop', 'marginRight', 'marginBottom', 'marginLeft']) if (box[prop]) display[prop] = box[prop]
    const justify = groupDecls['justify-content']
    if (justify === 'center') display.textAlign = 'center'
    else if (justify === 'flex-end' || justify === 'end' || justify === 'right') display.textAlign = 'right'
    const block: PageBlock = {_type: 'canvasButtonGroup', _key: key(), buttons: items, appearance: FULL_WIDTH()}
    if (Object.keys(display).length) block.displayStyle = display
    if (elementStyles.length) block.elementStyles = elementStyles
    return block
  }

  private imageBrick(img: Element, caption = ''): PageBlock {
    const src = (img.getAttribute('src') || '').trim()
    const usable = /^(https?:)?\/\//i.test(src) || src.startsWith('/')
    const decls = this.styles.decls(img)
    this.track(img, decls)
    const block: PageBlock = {
      _type: 'inlineImage',
      _key: key(),
      imageSrc: usable ? src : '',
      alt: img.getAttribute('alt') || '',
      imageWidthPercent: 100,
      aspectRatio: 'auto',
    }
    if (caption) block.caption = caption
    const radius = /^(\d+(?:\.\d+)?)px$/.exec(decls['border-radius'] || '')
    if (radius) block.borderRadius = String(Math.round(Number(radius[1])))
    const width = /^(\d+(?:\.\d+)?)%$/.exec(decls.width || decls['max-width'] || '')
    if (width) block.imageWidthPercent = Math.max(10, Math.min(100, Math.round(Number(width[1]))))
    if (decls['aspect-ratio']) {
      const ratio = decls['aspect-ratio'].replace(/\s*\/\s*/, ' / ')
      if (['1 / 1', '4 / 3', '16 / 9', '3 / 4', '21 / 9'].includes(ratio)) block.aspectRatio = ratio
    }
    if (!usable) this.report.notes.push(`圖片 ${src ? src.slice(0, 40) : '(無 src)'} 不是公開網址（例如 base64 或相對路徑），已建立空的圖片積木，請在畫布上傳。`)
    return block
  }

  /** 只有這一小塊留成 HTML：把樣式內嵌成 style=""，偽元素另寫 CSS，不依賴原本的祖先 class。 */
  private htmlPiece(element: Element, reason: string): PageBlock {
    const clone = element.cloneNode(true) as Element
    const originals = [element, ...element.querySelectorAll('*')]
    const copies = [clone, ...clone.querySelectorAll('*')]
    const cssParts: string[] = []
    let usesAnimation = false
    originals.forEach((original, index) => {
      const copy = copies[index]
      if (!copy) return
      const decls = index === 0 ? this.styles.withInherited(original) : this.styles.decls(original)
      if (index === 0 && !decls.width) {
        decls.width = '100%'
        decls['box-sizing'] = decls['box-sizing'] || 'border-box'
      }
      const inline = Object.entries(decls)
        .map(([prop, value]) => `${prop}:${value}`)
        .join(';')
      if (Object.keys(decls).some((prop) => prop.startsWith('animation'))) usesAnimation = true
      if (inline) copy.setAttribute('style', inline)
      copy.removeAttribute('class')
      const pseudo = this.styles.pseudoFor(original)
      if (pseudo.length) {
        this.pieceSeq += 1
        const id = `${this.pieceId}-${this.pieceSeq}`
        copy.setAttribute('data-h2b', id)
        for (const rule of pseudo.sort((a, b) => a.spec - b.spec || a.order - b.order)) {
          const body = Object.entries(rule.decls)
            .filter(([prop]) => !prop.startsWith('--'))
            .map(([prop, value]) => `${prop}:${this.styles.resolve(original, value)}`)
            .join(';')
          if (body) cssParts.push(`[data-h2b="${id}"]::${rule.pseudo}{${body}}`)
        }
      }
    })
    if (usesAnimation) cssParts.push(...this.css.keyframes)
    this.report.htmlPieces.push(`${describe(element)}：${reason}`)
    return {
      _type: 'richTextHTMLCSS',
      _key: key(),
      editorMode: 'html',
      htmlContent: clone.outerHTML,
      cssContent: cssParts.join('\n'),
      disableShell: true,
      appearance: FULL_WIDTH(),
    }
  }

  // ── CSS 插畫 → 群組色塊 ──

  private shapeEls = new Set<Element>()
  private shapeCount = 0

  private shapeDeclsOk(d: Decls): boolean {
    if (/url\(|gradient\(/i.test(`${d.background || ''} ${d['background-image'] || ''}`)) return false
    if (d['clip-path'] || d.mask || d['mask-image'] || d.animation || d['animation-name'] || d.inset) return false
    if (d.filter && d.filter !== 'none') return false
    if (d.position && !['relative', 'absolute', 'static'].includes(d.position)) return false
    if (d.transform && d.transform !== 'none' && !/^rotate\(\s*-?\d*\.?\d+deg\s*\)$/.test(d.transform)) return false
    for (const prop of ['top', 'right', 'bottom', 'left', 'width', 'height'] as const) {
      if (d[prop] && d[prop] !== 'auto' && !cleanLength(d[prop])) return false
    }
    return true
  }

  private pseudoDecls(element: Element, which: 'before' | 'after'): Decls | null {
    const rules = this.styles.pseudoFor(element).filter((rule) => rule.pseudo === which).sort((a, b) => a.spec - b.spec || a.order - b.order)
    if (!rules.length) return null
    const out: Decls = {}
    for (const rule of rules) {
      for (const [prop, value] of Object.entries(rule.decls)) if (!prop.startsWith('--')) out[prop] = this.styles.resolve(element, value)
    }
    return out
  }

  /** 整個插畫都只用到色塊能表達的樣式（沒有圖片、漸層、遮罩、動畫；文字只在最內層） */
  private canShape(element: Element, depth = 0): boolean {
    if (depth > 6 || SHAPE_BLOCK_TAGS.has(tag(element))) return false
    if (!this.shapeDeclsOk(this.styles.decls(element))) return false
    for (const which of ['before', 'after'] as const) {
      const d = this.pseudoDecls(element, which)
      if (!d) continue
      if (!/^(""|'')$/.test((d.content || '').trim())) return false
      if (!this.shapeDeclsOk(d)) return false
    }
    const kids = elementChildren(element)
    if (hasOwnText(element)) return kids.every((kid) => tag(kid) === 'br')
    return kids.every((kid) => this.canShape(kid, depth + 1))
  }

  private shapeBlock(label: string, decls: Decls, children: PageBlock[]): PageBlock {
    this.shapeCount += 1
    const {surface: _surface, ...display} = boxStyle(decls)
    const shape: Record<string, unknown> = {}
    if (decls.position === 'absolute') {
      shape.position = 'free'
      for (const side of SIDES) {
        const len = cleanLength(decls[side])
        if (len) shape[side] = len
      }
    }
    for (const prop of ['width', 'height'] as const) {
      const len = cleanLength(decls[prop])
      if (len) shape[prop] = len
    }
    const z = Number(decls['z-index'])
    if (decls['z-index'] && Number.isFinite(z)) shape.zIndex = Math.round(z)
    const rotate = /^rotate\(\s*(-?\d*\.?\d+)deg\s*\)$/.exec(decls.transform || '')
    if (rotate && Number(rotate[1])) shape.rotate = Number(rotate[1])
    const centerWords = `${decls['align-items'] || ''} ${decls['justify-content'] || ''} ${decls['place-content'] || ''} ${decls['place-items'] || ''}`
    if (/flex|grid/.test(decls.display || '') && /center/.test(centerWords)) shape.centerContent = true
    const block: PageBlock = {
      _type: 'sectionBlock',
      _key: key(),
      studioLabel: `HTML 色塊：${label}`,
      showLabelOnSite: false,
      backgroundToken: 'transparent',
      paddingToken: 'none',
      content: children,
    }
    if (Object.keys(display).length) block.displayStyle = {...display, ...(display.backgroundColor || SIDES.some((s) => display[`border${cap(s)}`]) ? {surface: 'custom'} : {})}
    const minH = pxNumber(decls['min-height'])
    if (minH) block.minHeight = Math.round(minH)
    if (Object.keys(shape).length) block.shape = shape
    return block
  }

  private shapeFromElement(element: Element): PageBlock {
    const decls = this.styles.decls(element)
    this.shapeEls.add(element)
    this.track(element, decls)
    this.consumed.add(element)
    let children: PageBlock[] = []
    if (hasOwnText(element)) {
      const text = this.textBrick(element, 'paragraph', textWithBreaks(element))
      if (text) {
        // 文字只留字型；底色、圓角、尺寸都在外層色塊上
        const display = (text.displayStyle || {}) as Record<string, string>
        const kept = Object.fromEntries(Object.entries(display).filter(([k]) => SHAPE_TEXT_KEYS.has(k)))
        if (Object.keys(kept).length) text.displayStyle = kept
        else delete text.displayStyle
        delete text.appearance
        children = [text]
      }
    } else {
      const kids = elementChildren(element)
      const tracks = /grid/.test(decls.display || '') ? this.parseTracks(decls['grid-template-columns'] || '') : []
      if (tracks.length >= 2 && kids.length > 1) {
        // 插畫裡的格子（例如收納盒 3 欄）→「格狀（橫列＋直列）」多重欄位，每格放一個色塊
        const gapToken = splitTopLevel(decls['column-gap'] || decls.gap || decls['grid-gap'] || '', ' ')[0] || ''
        const gap = pxNumber(gapToken.trim())
        const rowGapToken = splitTopLevel(decls['row-gap'] || decls.gap || decls['grid-gap'] || '', ' ')[0] || ''
        const rowGap = pxNumber(rowGapToken.trim())
        const grid: PageBlock = {
          _type: 'canvasColumns',
          _key: key(),
          columnLayout: 'grid',
          columnCount: tracks.length,
          layoutMode: 'grid',
          gridColumns: tracks.length,
          mediaSide: 'left',
          stackGap: 0,
          columns: kids.map((kid) => ({
            _key: key(),
            _type: 'canvasColumn',
            widthPercent: Math.round((100 / tracks.length) * 10) / 10,
            content: [this.shapeFromElement(kid)],
          })),
        }
        if (gap !== undefined) grid.columnGap = Math.round(gap)
        if (rowGap !== undefined && rowGap !== gap) this.report.notes.push(`${describe(element)}：上下格距 ${rowGap}px 與左右格距不同，積木用同一個格距 ${gap ?? 0}px`)
        children = [grid]
      } else {
        children = kids.map((kid) => this.shapeFromElement(kid))
      }
    }
    const label = classList(element)[0] || tag(element)
    const before = this.pseudoDecls(element, 'before')
    const after = this.pseudoDecls(element, 'after')
    if (before) children.unshift(this.shapeBlock(`${label}::before`, before, []))
    if (after) children.push(this.shapeBlock(`${label}::after`, after, []))
    return this.shapeBlock(label, decls, children)
  }

  private isDecorative(element: Element): boolean {
    if (element.querySelector('img')) return false
    const role = element.getAttribute('role') || ''
    if (role === 'img' || role === 'presentation' || element.getAttribute('aria-hidden') === 'true') return true
    const descendants = [...element.querySelectorAll('*')]
    if (descendants.length < 2) return false
    const empty = descendants.filter((node) => !plainText(node) && !['br', 'img'].includes(tag(node))).length
    return empty / descendants.length >= 0.5 && plainText(element).length < 40
  }

  // ── 欄位偵測 ──

  private parseTracks(value: string): number[] {
    let template = value.trim()
    template = template.replace(/repeat\(\s*(\d+)\s*,\s*((?:[^()]|\([^()]*\))+)\)/g, (_all, count: string, track: string) =>
      Array.from({length: Number(count)}, () => track.trim()).join(' '),
    )
    if (/repeat\(/.test(template)) return []
    const tracks = splitTopLevel(template, ' ').map((t) => t.trim()).filter(Boolean)
    const weights = tracks.map((track) => {
      const minmax = /^minmax\(\s*[^,]+,\s*(.+)\)$/.exec(track)
      const t = minmax ? minmax[1].trim() : track
      const fr = /^(\d*\.?\d+)fr$/.exec(t)
      if (fr) return {kind: 'fr', n: Number(fr[1])}
      const pct = /^(\d*\.?\d+)%$/.exec(t)
      if (pct) return {kind: 'pct', n: Number(pct[1])}
      const px = /^(\d*\.?\d+)px$/.exec(t)
      if (px) return {kind: 'px', n: Number(px[1])}
      const rem = /^(\d*\.?\d+)r?em$/.exec(t)
      if (rem) return {kind: 'px', n: Number(rem[1]) * 16}
      return {kind: 'fr', n: 1}
    })
    if (weights.some((w) => w.kind === 'px') && weights.some((w) => w.kind === 'fr')) {
      // 固定寬＋彈性：以 1fr ≈ 剩餘空間（假設 1140px 內容寬）估算
      const fixed = weights.filter((w) => w.kind === 'px').reduce((s, w) => s + w.n, 0)
      const frs = weights.filter((w) => w.kind === 'fr').reduce((s, w) => s + w.n, 0) || 1
      const per = Math.max(1140 - fixed, 200) / frs
      return weights.map((w) => (w.kind === 'fr' ? w.n * per : w.n))
    }
    return weights.map((w) => w.n)
  }

  private detectColumns(element: Element): {weights: number[]; perRow: number; gap?: number; align?: string} | null {
    const kids = elementChildren(element)
    if (kids.length < 2) return null
    if (hasOwnText(element)) return null
    const decls = this.styles.decls(element)
    const display = decls.display || ''
    const gapRaw = decls['column-gap'] || decls.gap || decls['grid-gap'] || ''
    const gapToken = splitTopLevel(gapRaw, ' ').map((t) => t.trim()).filter(Boolean).pop() || ''
    const gapPx = /^(\d*\.?\d+)px$/.exec(gapToken)
    const gapRem = /^(\d*\.?\d+)r?em$/.exec(gapToken)
    const gap = gapPx ? Number(gapPx[1]) : gapRem ? Math.round(Number(gapRem[1]) * 16) : undefined
    const alignRaw = decls['align-items'] || ''
    const align = alignRaw === 'center' ? 'center' : alignRaw === 'end' || alignRaw === 'flex-end' ? 'end' : alignRaw === 'stretch' ? 'stretch' : undefined
    if (/grid/.test(display)) {
      const tracks = this.parseTracks(decls['grid-template-columns'] || '')
      if (tracks.length < 2) return null
      const perRow = Math.min(tracks.length, 6)
      return {weights: tracks.slice(0, perRow), perRow, gap, align}
    }
    if (/flex/.test(display)) {
      if (/column/.test(decls['flex-direction'] || '')) return null
      if (kids.every((kid) => INLINE_TAGS.has(tag(kid)) || tag(kid) === 'a')) return null
      const perRow = Math.min(kids.length, 6)
      const weights = kids.slice(0, perRow).map((kid) => {
        const kd = this.styles.decls(kid)
        const flex = Number(String(kd.flex || '').split(/\s+/)[0])
        const width = /^(\d*\.?\d+)%$/.exec(kd.width || kd['flex-basis'] || '')
        if (width) return Number(width[1])
        if (Number.isFinite(flex) && flex > 0) return flex
        return 1
      })
      return {weights, perRow, gap, align}
    }
    if (display) return null // 明確寫了 block 等：不當欄位
    // 貼上的 HTML 有 CSS，卻沒替這層寫 grid／flex → 瀏覽器照 block 上下堆疊，不能猜成並排欄
    if (this.css.rules.length) return null
    // 沒有 CSS 時的保守推測：2–6 個同層容器、各自有內容
    if (kids.length > 6) return null
    if (!kids.every((kid) => CONTAINER_TAGS.has(tag(kid)) && tag(kid) !== 'li')) return null
    // 區段級標籤（section／article／header…）是上下堆疊，不是並排欄
    if (kids.some((kid) => SECTION_TAGS.has(tag(kid)))) return null
    // 子容器本身又是多欄 → 外層是堆疊的區段包裝，不再並排
    if (kids.some((kid) => elementChildren(kid).filter((g) => CONTAINER_TAGS.has(tag(g))).length >= 2 && !this.isDecorative(kid))) return null
    if (!kids.every((kid) => plainText(kid) || kid.querySelector('img') || this.isDecorative(kid))) return null
    return {weights: kids.map(() => 1), perRow: kids.length, gap, align}
  }

  private percents(weights: number[]): number[] {
    const sum = weights.reduce((a, b) => a + b, 0) || 1
    let used = 0
    return weights.map((w, index) => {
      if (index === weights.length - 1) return Math.round((100 - used) * 10) / 10
      const pct = Math.round((w / sum) * 1000) / 10
      used += pct
      return pct
    })
  }

  private layoutId(percents: number[]): {id: string; widths: number[]} {
    const presets: Array<[string, number[]]> = [
      ['50-50', [50, 50]],
      ['33-66', [33, 66]],
      ['66-33', [66, 33]],
      ['33-33-33', [33, 33, 33]],
      ['25-50-25', [25, 50, 25]],
      ['25-25-25-25', [25, 25, 25, 25]],
    ]
    for (const [id, cols] of presets) {
      if (cols.length === percents.length && cols.every((c, i) => Math.abs(c - percents[i]) <= 1.5)) return {id, widths: cols}
    }
    return {id: 'custom', widths: percents}
  }

  private columnsBlocks(element: Element, info: {weights: number[]; perRow: number; gap?: number; align?: string}): PageBlock[] {
    const kids = elementChildren(element)
    const decls = this.styles.decls(element)
    this.track(element, decls)
    const rows: Element[][] = []
    /**
     * CSS grid 等寬欄、超過一列或有跨欄／跨列 → 一個「格狀（橫列＋直列）」多重欄位（列距也保留）；
     * 其他情況照舊一列一個多重欄位。
     */
    const spanOf = (value: string | undefined) => Number(/span\s+(\d+)/.exec(value || '')?.[1] || 0)
    const equalTracks = info.weights.every((w) => Math.abs(w - info.weights[0]) < 0.01)
    const anySpan = kids.some((kid) => {
      const kd = this.styles.decls(kid)
      return spanOf(kd['grid-column']) > 1 || spanOf(kd['grid-row']) > 1
    })
    const asGrid = /grid/.test(decls.display || '') && equalTracks && kids.length <= 24 && (kids.length > info.perRow || anySpan)
    if (asGrid) rows.push(kids)
    else for (let i = 0; i < kids.length; i += info.perRow) rows.push(kids.slice(i, i + info.perRow))
    // 群組已經吃掉這層的內距／最大寬度時，多重欄位外框不再重複套
    const consumed = this.consumed.has(element)
    const {backgroundColor: _bg, ...shellAll} = boxStyle(decls)
    const shellBox: DisplayStyle = consumed
      ? Object.fromEntries(Object.entries(shellAll).filter(([k]) => !/^(padding|margin)/.test(k)))
      : shellAll
    return rows.map((row) => {
      const layout = asGrid
        ? {id: 'grid', widths: row.map(() => Math.round((100 / info.perRow) * 10) / 10)}
        : this.layoutId(this.percents(info.weights.slice(0, row.length)))
      const columns = row.map((kid, index) => {
        const kidDecls = this.styles.decls(kid)
        const unwrapped = this.unwrapsAsColumn(kid)
        const colStyle: DisplayStyle = unwrapped ? boxStyle(kidDecls) : {}
        const content = this.columnContent(kid)
        const column: Record<string, unknown> = {
          _key: key(),
          _type: 'canvasColumn',
          widthPercent: layout.widths[index],
          content,
        }
        // flex 兩端對齊時，最後一個是連結／行內字 → 靠右（例如頁尾右側的聯絡連結）
        if (
          index === row.length - 1 &&
          row.length > 1 &&
          /space-between|flex-end|end/.test(decls['justify-content'] || '') &&
          (tag(kid) === 'a' || INLINE_TAGS.has(tag(kid))) &&
          !colStyle.textAlign
        ) {
          colStyle.textAlign = 'right'
        }
        if (Object.keys(colStyle).length) column.displayStyle = colStyle
        if (asGrid) {
          const cs = Math.min(spanOf(kidDecls['grid-column']), info.perRow)
          const rs = spanOf(kidDecls['grid-row'])
          if (cs > 1) column.colSpan = cs
          if (rs > 1) column.rowSpan = rs
        }
        const va = kidDecls['align-self'] || ''
        if (va === 'center') column.verticalAlign = 'center'
        return column
      })
      const block: PageBlock = {
        _type: 'canvasColumns',
        _key: key(),
        columnLayout: layout.id,
        columnCount: asGrid ? info.perRow : columns.length,
        mediaSide: 'left',
        appearance: FULL_WIDTH(),
        columns,
      }
      // 欄內上下間距交給各積木外距（原始 HTML 的間距）
      block.stackGap = 0
      if (info.gap !== undefined) block.columnGap = info.gap
      if (info.align) block.columnAlign = info.align
      if (asGrid) {
        block.layoutMode = 'grid'
        block.gridColumns = info.perRow
      }
      if (Object.keys(shellBox).length) block.displayStyle = shellBox
      return block
    })
  }

  /** 這個子元素是單純的容器：它的外框樣式給「欄」，子節點變成欄內積木 */
  private unwrapsAsColumn(kid: Element): boolean {
    const name = tag(kid)
    return CONTAINER_TAGS.has(name) && !this.isDecorative(kid) && !this.isButtonGroup(kid) && !(name === 'figure' && kid.querySelector('img'))
  }

  private columnContent(kid: Element): PageBlock[] {
    if (this.unwrapsAsColumn(kid)) {
      this.track(kid, this.styles.decls(kid))
      const nested = this.detectColumns(kid)
      if (nested) return this.columnsBlocks(kid, nested)
      return this.children(kid, {inColumns: true, inSection: true})
    }
    return this.element(kid, {inColumns: true, inSection: true})
  }

  // ── 走訪 ──

  /** 一個容器裡的子節點：連續的行內文字合成一段，區塊元素各自轉換。 */
  children(parent: Element, ctx: Ctx): PageBlock[] {
    const out: PageBlock[] = []
    const kids = elementChildren(parent)
    const allInline =
      kids.length >= 2 &&
      !hasOwnText(parent) &&
      kids.every((kid) => (INLINE_TAGS.has(tag(kid)) || (tag(kid) === 'a' && !this.isButtonLike(kid))) && plainText(kid))
    if (allInline) {
      // 例如 <strong>標題</strong><span>說明</span>：各自一個文字積木
      for (const kid of kids) {
        const brick = this.textBrick(kid, 'paragraph', textWithBreaks(kid))
        if (brick) out.push(brick)
      }
      return out
    }
    let run: Node[] = []
    const flush = () => {
      if (!run.length) return
      const text = run.map((node) => (node.nodeType === 1 ? textWithBreaks(node) : (node.textContent || '').replace(/\s+/g, ' '))).join('')
      const brick = this.textBrick(parent, 'paragraph', text, parent)
      if (brick) out.push(brick)
      run = []
    }
    parent.childNodes.forEach((node) => {
      if (node.nodeType === 3) {
        if ((node.textContent || '').trim()) run.push(node)
        else if (run.length) run.push(node)
        return
      }
      if (node.nodeType !== 1) return
      const element = node as Element
      const name = tag(element)
      if (SKIP_TAGS.has(name)) return
      const display = this.styles.decls(element).display || ''
      const inline = (INLINE_TAGS.has(name) || name === 'br' || (name === 'a' && !this.isButtonLike(element))) && !/block|flex|grid/.test(display)
      if (inline) {
        run.push(element)
        return
      }
      flush()
      out.push(...this.element(element, ctx))
    })
    flush()
    return out
  }

  element(element: Element, ctx: Ctx): PageBlock[] {
    const name = tag(element)
    if (SKIP_TAGS.has(name) || name === 'br') return []
    if (name === 'hr') {
      this.report.notes.push('<hr> 分隔線沒有轉成積木（可在畫布另加分隔）。')
      return []
    }
    if (HEADING.test(name)) {
      const brick = this.textBrick(element, this.headingStructure(element), textWithBreaks(element))
      return brick ? [brick] : []
    }
    if (name === 'img') return [this.imageBrick(element)]
    if (LIST_TAGS.has(name)) {
      const items = [...element.querySelectorAll(':scope > li')].map((li) => lines(textWithBreaks(li)).join(' ')).filter(Boolean)
      const brick = this.textBrick(element, 'list', items.join('\n'))
      return brick ? [brick] : []
    }
    if (TEXT_TAGS.has(name)) {
      const kids = elementChildren(element)
      // <p><a class="btn">…</a><a>…</a></p> → 按鈕組；<p><img></p> → 圖片
      if (this.isButtonGroup(element)) return [this.buttonGroup(element, kids)]
      if (!plainText(element) && kids.length === 1 && tag(kids[0]) === 'img') return [this.imageBrick(kids[0])]
      if (element.querySelector('a')) this.report.notes.push(`「${plainText(element).slice(0, 20)}…」段落內的超連結只保留文字（文字積木不帶行內連結）。`)
      const brick = this.textBrick(element, name === 'blockquote' ? 'quote' : 'paragraph', textWithBreaks(element))
      return brick ? [brick] : []
    }
    if (name === 'a' || name === 'button') {
      if (this.isButtonLike(element)) return [this.buttonGroup(element, [element])]
      const brick = this.textBrick(element, 'paragraph', textWithBreaks(element))
      return brick ? [brick] : []
    }
    if (INLINE_TAGS.has(name)) {
      const brick = this.textBrick(element, 'paragraph', textWithBreaks(element))
      return brick ? [brick] : []
    }
    if (EMBED_TAGS.has(name)) {
      if (name === 'picture') {
        const img = element.querySelector('img')
        if (img) return [this.imageBrick(img)]
      }
      return [this.htmlPiece(element, `${name} 沒有對應的原生積木`)]
    }
    if (name === 'figure') {
      const img = element.querySelector('img')
      if (img) return [this.imageBrick(img, plainText(element.querySelector('figcaption') || element.ownerDocument.createElement('i')))]
    }
    // 容器
    if (this.isDecorative(element)) {
      // 純 CSS 插畫（色塊、框線、圓角、絕對定位、旋轉）→ 群組色塊（「色塊與定位」），做不到才留成 HTML 小塊
      if (this.canShape(element)) {
        const before = this.shapeCount
        const block = this.shapeFromElement(element)
        this.report.notes.push(`${describe(element)}：CSS 插畫已轉成 ${this.shapeCount - before} 個群組色塊（右側「色塊與定位」可改位置與尺寸）`)
        return [block]
      }
      return [this.htmlPiece(element, '純 CSS 插畫／裝飾，有漸層、背景圖或其他做不到的效果，沒有對應的原生積木')]
    }
    if (this.isButtonGroup(element)) return [this.buttonGroup(element, elementChildren(element))]
    const decls = this.styles.decls(element)
    this.track(element, decls)
    const top = !ctx.inSection && !ctx.inColumns
    if (top && this.isPageWrapper(element)) {
      // 整頁包裝（底下是好幾個區段）：自己不變群組，底色交給沒有底色的區段沿用
      const bg = backgroundColorOf(decls)
      const previous = this.pageBg
      if (bg && !/^transparent$/i.test(bg)) this.pageBg = bg
      const out = this.children(element, ctx)
      this.pageBg = previous
      return out
    }
    if (top && this.isSectionLike(element, decls)) return [this.sectionFromElement(element)]
    const columns = this.detectColumns(element)
    let inner = columns ? this.columnsBlocks(element, columns) : this.children(element, ctx)
    if (!columns && !top && inner.length && hasCardBox(decls)) return [this.cardBlock(element, decls, inner)]
    if (!columns && !top) inner = this.applyInset(inner, decls)
    return inner
  }

  // ── 區段／卡片 ──

  /** 底下有 2 個以上區段（section／有底色的區塊）的外層包裝 */
  private isPageWrapper(element: Element): boolean {
    if (hasOwnText(element)) return false
    const kids = elementChildren(element)
    if (kids.length === 1 && CONTAINER_TAGS.has(tag(kids[0]))) return this.isPageWrapper(kids[0])
    // 自己就是並排欄（grid／flex）→ 是一列卡片，不是整頁包裝
    if (this.detectColumns(element)) return false
    const sections = kids.filter((kid) => {
      if (!CONTAINER_TAGS.has(tag(kid))) return false
      if (SECTION_TAGS.has(tag(kid))) return true
      const kd = this.styles.decls(kid)
      const bg = backgroundColorOf(kd)
      // 有圓角／框線／陰影的是卡片，不算區段
      if (kd['border-radius'] || hasVisibleBorder(kd) || (kd['box-shadow'] && kd['box-shadow'] !== 'none')) return false
      return Boolean(bg && !/^transparent$/i.test(bg))
    })
    return sections.length >= 2
  }

  private isSectionLike(element: Element, decls: Decls): boolean {
    if (!plainText(element) && !element.querySelector('img')) return false
    if (SECTION_TAGS.has(tag(element))) return true
    const bg = backgroundColorOf(decls)
    if (bg && !/^transparent$/i.test(bg)) return true
    const cw = contentWidthOf(decls)
    return Boolean(expandSides(decls, 'padding') || cw.max || cw.gutter)
  }

  /** 頁面最外層的區段 → 群組：底色滿版、內距與內容最大寬度換成群組外殼的內距 */
  private sectionFromElement(element: Element): PageBlock {
    const chain = [element]
    let inner = element
    for (;;) {
      if (hasOwnText(inner)) break
      const kids = elementChildren(inner)
      if (kids.length !== 1) break
      const only = kids[0]
      if (!CONTAINER_TAGS.has(tag(only)) || this.isDecorative(only) || this.isButtonGroup(only)) break
      const od = this.styles.decls(only)
      // 區段裡唯一的一張卡片（有圓角／框線／陰影）要留成卡片，不併進群組外殼
      if (hasCardBox(od) && (od['border-radius'] || hasVisibleBorder(od) || (od['box-shadow'] && od['box-shadow'] !== 'none'))) break
      inner = only
      chain.push(only)
    }
    let bg: string | undefined
    let maxWidth: number | undefined
    let gutter = 0
    const pad: Record<Side, string> = {top: '0px', right: '0px', bottom: '0px', left: '0px'}
    for (const node of chain) {
      const d = this.styles.decls(node)
      this.track(node, d)
      const nodeBg = backgroundColorOf(d)
      if (!bg && nodeBg && !/^transparent$/i.test(nodeBg)) bg = nodeBg
      const sides = expandSides(d, 'padding')
      if (sides) for (const side of SIDES) pad[side] = addLength(pad[side], sides[side])
      const cw = contentWidthOf(d)
      if (cw.max) maxWidth = maxWidth ? Math.min(maxWidth, cw.max) : cw.max
      if (cw.gutter) gutter += cw.gutter
      this.consumed.add(node)
    }
    bg = bg || this.pageBg
    const ctx: Ctx = {inColumns: false, inSection: true}
    const columns = this.detectColumns(inner)
    const content = columns ? this.columnsBlocks(inner, columns) : this.children(inner, ctx)
    /**
     * 統一預設值（layout-defaults.ts）：HTML 的內容寬與預設內容寬差不多（±40px）、左右留白不超過預設，
     * 就不寫左右內距，讓群組裡的積木用全站「內容框」（和頁首對齊、全站設定可改）。差很多才寫成群組自己的值。
     */
    const sidePad = {left: addLength(pad.left, gutter ? `${gutter}px` : '0px'), right: addLength(pad.right, gutter ? `${gutter}px` : '0px')}
    const usesDefaultFrame =
      Boolean(maxWidth || gutter) &&
      isZeroLength(pad.left) &&
      isZeroLength(pad.right) &&
      (!maxWidth || Math.abs(maxWidth - LAYOUT_DEFAULTS.contentWidth) <= 40) &&
      gutter <= LAYOUT_DEFAULTS.gutter
    const inset = (side: 'left' | 'right') => (maxWidth ? `max(${sidePad[side]}, calc((100% - ${maxWidth}px) / 2))` : sidePad[side])
    const display: DisplayStyle = usesDefaultFrame
      ? {paddingTop: pad.top, paddingBottom: pad.bottom}
      : {paddingTop: pad.top, paddingRight: inset('right'), paddingBottom: pad.bottom, paddingLeft: inset('left')}
    if (usesDefaultFrame) for (const child of content) dropDefaultWidth(child)
    const color = this.styles.withInherited(inner).color
    if (color && isColorToken(color)) display.textColor = color
    // 底色本來就滿版；用統一內容框時不寫版寬（寫「填滿」會讓裡面的積木也跟著滿版）
    const appearance: Record<string, unknown> | undefined = usesDefaultFrame ? undefined : {layoutWidth: 'full'}
    // 底色放 displayStyle（畫布與前台都讀，右側「背景」可改）；surface=custom 表示是刻意設定
    if (bg) {
      display.backgroundColor = bg
      display.surface = 'custom'
    }
    const id = (element.getAttribute('id') || '').replace(/[^\w-]/g, '')
    const heading = inner.querySelector('h1, h2, h3')
    const headingText = heading ? plainText(heading).slice(0, 20) : ''
    const label = headingText || classList(element).find((c) => !/wrap|container|inner/i.test(c)) || id || tag(element)
    const block: PageBlock = {
      _type: 'sectionBlock',
      _key: key(),
      studioLabel: `HTML：${label}`,
      showLabelOnSite: false,
      backgroundToken: 'white',
      paddingToken: 'none',
      ...(appearance ? {appearance} : {}),
      displayStyle: display,
      content,
    }
    if (id) block.sectionId = id
    return block
  }

  /** 區段／欄裡有底色、框線或陰影的容器 → 單欄的多重欄位，外框樣式放在「欄」上（右側可改） */
  private cardBlock(element: Element, decls: Decls, inner: PageBlock[]): PageBlock {
    const {margin, marginTop, marginRight, marginBottom, marginLeft, ...colStyle} = boxStyle(decls)
    const shell = nonEmpty(Object.fromEntries(Object.entries({margin, marginTop, marginRight, marginBottom, marginLeft}).filter(([, v]) => v)) as DisplayStyle)
    const block: PageBlock = {
      _type: 'canvasColumns',
      _key: key(),
      columnLayout: '100',
      columnCount: 1,
      mediaSide: 'left',
      appearance: FULL_WIDTH(),
      stackGap: 0,
      columns: [{_key: key(), _type: 'canvasColumn', widthPercent: 100, content: inner, ...(Object.keys(colStyle).length ? {displayStyle: colStyle} : {})}],
    }
    // 固定高度的框（例如商品圖底框 height: 260px）→ 欄的最小高度；flex／grid 置中 → 欄內垂直置中
    const height = pxNumber(decls['min-height']) || pxNumber(decls.height)
    const column = (block.columns as Array<Record<string, unknown>>)[0]
    if (height) column.minHeight = Math.round(height)
    if (/flex|grid/.test(decls.display || '') && /center/.test(`${decls['align-items'] || ''} ${decls['place-items'] || ''} ${decls['place-content'] || ''}`)) {
      column.verticalAlign = 'center'
    }
    if (shell) block.displayStyle = shell
    void element
    return block
  }

  /** 只有內距、沒有外框的包裝（例如卡片內文區）：內距分給裡面的積木 */
  private applyInset(blocks: PageBlock[], decls: Decls): PageBlock[] {
    const sides = expandSides(decls, 'padding')
    if (!sides || !blocks.length) return blocks
    for (const block of blocks) {
      addSide(block, 'padding', 'left', sides.left)
      addSide(block, 'padding', 'right', sides.right)
    }
    addSide(blocks[0], 'margin', 'top', sides.top)
    addSide(blocks[blocks.length - 1], 'margin', 'bottom', sides.bottom)
    return blocks
  }
}

/** 轉換器版本：顯示在轉換結果裡，用來確認 Studio 跑的是最新程式（舊分頁要重新整理）。 */
export const HTML_SPLIT_VERSION = 'v4 2026-11-26'

/** 積木的版寬是「填滿」且沒有其他外觀設定 → 拿掉，讓它用統一預設（群組內＝內容框、欄內＝欄寬） */
function dropDefaultWidth(block: PageBlock): void {
  const appearance = block.appearance as Record<string, unknown> | undefined
  if (appearance && Object.keys(appearance).length === 1 && appearance.layoutWidth === 'full') delete block.appearance
  // 左右外距 0 會蓋掉內容框的置中（margin-inline:auto）→ 只留上下外距
  const display = block.displayStyle as Record<string, string> | undefined
  if (!display) return
  if (display.margin) {
    const [t = '0', r = t, b = t, l = r] = splitTopLevel(display.margin, ' ').map((v) => v.trim()).filter(Boolean)
    if (isZeroLength(r) && isZeroLength(l)) {
      delete display.margin
      if (!display.marginTop) display.marginTop = t
      if (!display.marginBottom) display.marginBottom = b
    }
  }
  for (const side of ['marginLeft', 'marginRight'] as const) {
    if (display[side] !== undefined && isZeroLength(display[side])) delete display[side]
  }
  if (!Object.keys(display).length) delete block.displayStyle
}

/** 欄裡的積木預設就填滿欄寬，不必寫「填滿」 */
function dropColumnChildWidths(list: PageBlock[]): void {
  for (const block of list) {
    if (Array.isArray(block.columns)) {
      for (const col of block.columns as Array<{content?: PageBlock[]}>) {
        for (const child of col.content || []) dropDefaultWidth(child)
        dropColumnChildWidths(col.content || [])
      }
    }
    if (Array.isArray(block.content)) dropColumnChildWidths(block.content as PageBlock[])
  }
}

/** 主要入口：自動拆成原生積木。 */
export function splitHtmlToBricks(html: string, parseHtml: (source: string) => Document): SplitResult {
  const doc = parseHtml(String(html || ''))
  const cssText = [...doc.querySelectorAll('style')].map((node) => node.textContent || '').join('\n')
  const css = parseCss(cssText)
  const engine = new StyleEngine(css)
  const splitter = new Splitter(engine, css)
  const body = doc.body || doc.documentElement
  const blocks = splitter.children(body, {inColumns: false, inSection: false})
  dropColumnChildWidths(blocks)
  const report = splitter.finish()
  if (/<style\b/i.test(String(html || '')) && !css.rules.length) {
    report.notes.push('貼上的 HTML 有 <style>，但沒有讀到任何 CSS 規則，所以外觀沒有帶過去。請確認貼上的是完整原始碼。')
  }
  return {blocks, report}
}

/** 給 UI 的一段中文摘要 */
export function summarizeSplitReport(blocks: PageBlock[], report: SplitReport): string {
  const counts = new Map<string, number>()
  const walk = (list: PageBlock[]) => {
    for (const block of list) {
      counts.set(block._type, (counts.get(block._type) || 0) + 1)
      if (Array.isArray(block.columns)) for (const col of block.columns as Array<{content?: PageBlock[]}>) walk(col.content || [])
      if (block._type === 'sectionBlock' && Array.isArray(block.content)) walk(block.content as PageBlock[])
    }
  }
  walk(blocks)
  const label: Record<string, string> = {
    sectionBlock: '群組',
    canvasColumns: '多重欄位',
    textBlock: '文字',
    canvasButtonGroup: '按鈕組',
    inlineImage: '圖片',
    richTextHTMLCSS: 'HTML 小塊',
  }
  const parts = [...counts.entries()].map(([type, n]) => `${label[type] || type} ${n}`)
  const lines = [`拆成：${parts.join('、')}（轉換器 ${HTML_SPLIT_VERSION}）`]
  if (report.htmlPieces.length) lines.push(`保留為 HTML 小塊：${report.htmlPieces.join('；')}`)
  if (report.lost.length) lines.push(`沒帶過去的樣式：${report.lost.slice(0, 12).join('、')}${report.lost.length > 12 ? ` 等 ${report.lost.length} 項` : ''}`)
  if (report.notes.length) lines.push(...[...new Set(report.notes)])
  return lines.join('\n')
}
