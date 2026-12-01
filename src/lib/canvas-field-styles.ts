import {stegaClean} from '@sanity/client/stega'
import {displayStyleInline} from './display-style-css'
import type {CSSProperties} from 'react'
import type {CanvasBlock, EditablePath} from './canvas-block-model'
import {
  CONTENT_WIDTH_DEFAULT,
  WIDE_WIDTH_DEFAULT,
  clampWidthPx,
  isLayoutWidthToken,
} from './text-appearance'

export type FieldTag = 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'p' | 'span' | 'blockquote' | 'figcaption' | 'label' | 'small' | 'strong' | 'em'

export type FieldStyle = {
  tag?: FieldTag
  textColor?: string
  /** 支援數字字串（如 "24"）或舊 token S/M/L/XL */
  fontSize?: string
  lineHeight?: string
}

export const HEADING_TAG_OPTIONS = [
  {value: 'h2', title: 'H2'},
  {value: 'h3', title: 'H3'},
  {value: 'h4', title: 'H4'},
  {value: 'h5', title: 'H5'},
  {value: 'h6', title: 'H6'},
] as const

/** @deprecated 改用數字／滑桿 12–120；保留僅供舊資料相容 */
export const FIELD_FONT_SIZES = ['S', 'M', 'L', 'XL'] as const
export const FIELD_LINE_HEIGHTS = [
  {value: '1.25', title: '緊'},
  {value: '1.6', title: '標準'},
  {value: '1.85', title: '寬'},
] as const

export const FONT_SIZE_MIN = 12
export const FONT_SIZE_MAX = 120
export const FONT_SIZE_DEFAULT = 17

const SIZE_PX: Record<string, string> = {S: '14px', M: '17px', L: '22px', XL: '28px'}
const SIZE_NUM: Record<string, number> = {S: 14, M: 17, L: 22, XL: 28}

/** 解析字級為 px 數字（12–120）；無法解析則回傳 null */
export function parseFontSizePx(raw: string | undefined | null): number | null {
  if (raw == null || raw === '') return null
  const token = SIZE_NUM[raw]
  if (token != null) return token
  const match = /^(\d+(?:\.\d+)?)\s*px$/i.exec(String(raw).trim())
  if (match) {
    const n = Number(match[1])
    return Number.isFinite(n) ? Math.round(n) : null
  }
  const n = Number(String(raw).trim())
  return Number.isFinite(n) ? Math.round(n) : null
}

export function clampFontSizePx(n: number): number {
  return Math.min(FONT_SIZE_MAX, Math.max(FONT_SIZE_MIN, Math.round(n)))
}

export function fieldPathKey(path: EditablePath): string {
  return path.map(String).join('.')
}

export function readFieldStyle(block: CanvasBlock, path: EditablePath): FieldStyle {
  const key = fieldPathKey(path)
  const styles = block.fieldStyles && typeof block.fieldStyles === 'object' ? (block.fieldStyles as Record<string, FieldStyle>) : {}
  return styles[key] || {}
}

export function writeFieldStyle(
  block: CanvasBlock,
  path: EditablePath,
  patch: Partial<{[K in keyof FieldStyle]: FieldStyle[K] | undefined | null | ''}>,
): CanvasBlock {
  const key = fieldPathKey(path)
  const current: FieldStyle = {...readFieldStyle(block, path)}
  for (const [rawKey, rawValue] of Object.entries(patch) as Array<[keyof FieldStyle, FieldStyle[keyof FieldStyle] | undefined | null | '']>) {
    if (rawValue === undefined || rawValue === null || rawValue === '') {
      delete current[rawKey]
    } else {
      ;(current as Record<string, unknown>)[rawKey] = rawValue
    }
  }
  const prev =
    block.fieldStyles && typeof block.fieldStyles === 'object'
      ? ({...(block.fieldStyles as Record<string, FieldStyle>)} as Record<string, FieldStyle>)
      : ({} as Record<string, FieldStyle>)
  if (Object.keys(current).length === 0) {
    delete prev[key]
  } else {
    prev[key] = current
  }
  return {
    ...block,
    fieldStyles: prev,
  }
}

export function isHeadingFieldName(name: string): boolean {
  return (
    /^(heading|title|pageTitle|heroPanelTitle|subheading|question)$/i.test(name) ||
    name.endsWith('Title') ||
    (name === 'label' && false)
  )
}

export function defaultHeadingTag(path: EditablePath, fallback: FieldTag = 'h2'): FieldTag {
  const last = String(path[path.length - 1] || '')
  if (last === 'eyebrow' || last === 'intro' || last === 'subtitle' || last === 'body' || last === 'quote' || last === 'caption') return 'p'
  if (last === 'question') return 'h3'
  if (isHeadingFieldName(last)) {
    if (last === 'subheading') return 'h3'
    if (path.includes('items') || path.includes('cards') || path.includes('stories')) return 'h3'
    return fallback
  }
  return fallback
}

export function resolveFieldTag(block: CanvasBlock, path: EditablePath, defaultTag: FieldTag): FieldTag {
  const stored = readFieldStyle(block, path).tag
  if (stored) return stored
  if (/^h[2-6]$/.test(defaultTag)) return defaultTag as FieldTag
  if (isHeadingFieldName(String(path[path.length - 1] || ''))) return defaultHeadingTag(path)
  return defaultTag
}

export function fieldStyleCss(block: CanvasBlock, path: EditablePath, base?: CSSProperties): CSSProperties {
  const fs = readFieldStyle(block, path)
  const next: CSSProperties = {...base}
  if (fs.textColor) next.color = fs.textColor
  if (fs.fontSize) {
    const px = parseFontSizePx(fs.fontSize)
    next.fontSize = px != null ? `${px}px` : SIZE_PX[fs.fontSize] || fs.fontSize
  }
  if (fs.lineHeight) next.lineHeight = fs.lineHeight
  return next
}

/** Resolve the style saved for a JK529 canvas element target. */
export function elementStyleInline(block: CanvasBlock, target: string): string {
  const aliases: Record<string, string[]> = {
    heading: ['title'],
    title: ['heading'],
    intro: ['summary', 'subtitle'],
    subtitle: ['intro', 'summary'],
    cta: ['ctaLabel', 'label'],
    ctaLabel: ['cta', 'label'],
    text: ['content'],
    content: ['text'],
  }
  const candidates = new Set([target, ...(aliases[target] || [])])
  const entries = Array.isArray(block.elementStyles) ? block.elementStyles : []
  const entry = entries.find(
    (item: {target?: unknown}) =>
      typeof item?.target === 'string' && candidates.has(stegaClean(item.target)),
  ) as {style?: Record<string, unknown>} | undefined
  return entry?.style ? displayStyleInline(entry.style) : ''
}

function elementStyleForPath(block: CanvasBlock, path: EditablePath): string {
  const field = String(path[0] ?? '')
  const index = Number(path[1])
  const property = path.slice(2).map(String).join(':')
  const record = block as unknown as Record<string, unknown>
  const sourceField = ['faqs', 'steps'].includes(field) || (field === 'cards' && !Array.isArray(record.cards)) ? 'items' : field
  const rows = record[sourceField]
  if (!Number.isInteger(index) || !Array.isArray(rows) || !property) return ''
  const row = rows[index] as {_key?: unknown} | undefined
  if (!row || typeof row._key !== 'string') return ''
  const key = row._key
  const prefix = field === 'stories' ? 'story' : field === 'cards' ? 'card' : field === 'buttons' ? 'button' : 'item'
  return elementStyleInline(block, `${prefix}:${key}:${property}`)
}

/** Astro／字串 style 用：把 fieldStyles 轉成 inline CSS */
export function fieldStyleInline(block: CanvasBlock, path: EditablePath): string {
  const css = fieldStyleCss(block, path)
  const parts: string[] = []
  if (css.color) parts.push(`color:${css.color}`)
  if (css.fontSize) parts.push(`font-size:${css.fontSize}`)
  if (css.lineHeight) parts.push(`line-height:${css.lineHeight}`)

  // JK529 writes selected-element styles to elementStyles; older preview paths
  // looked only at fieldStyles. Resolve both stores so existing edit targets render.
  const target = fieldPathKey(path)
  const inline = [elementStyleInline(block, target), elementStyleForPath(block, path)].filter(Boolean).join(';')
  if (inline) parts.push(inline)
  return parts.join(';')
}
function boxPx(value: unknown): string | undefined {
  if (value == null || value === '') return undefined
  if (typeof value === 'number' && Number.isFinite(value)) return `${value}px`
  const raw = String(value).trim()
  if (!raw) return undefined
  if (/^\d+(\.\d+)?$/.test(raw)) return `${raw}px`
  return raw
}

/**
 * 區塊殼層樣式。
 * 防呆：優先獨立四向 paddingTop/…／marginTop/…；僅在獨立變數不存在時 fallback 全向 padding／margin。
 */
export function blockShellStyle(block: CanvasBlock): CSSProperties {
  const appearance = (block.appearance || {}) as Record<string, unknown>
  const next: CSSProperties = {}
  if (typeof appearance.backgroundColor === 'string' && appearance.backgroundColor) {
    next.background = appearance.backgroundColor
  }

  const padTop = boxPx(appearance.paddingTop)
  const padRight = boxPx(appearance.paddingRight)
  const padBottom = boxPx(appearance.paddingBottom)
  const padLeft = boxPx(appearance.paddingLeft)
  const hasPadSides = padTop != null || padRight != null || padBottom != null || padLeft != null
  if (hasPadSides) {
    if (padTop != null) next.paddingTop = padTop
    if (padRight != null) next.paddingRight = padRight
    if (padBottom != null) next.paddingBottom = padBottom
    if (padLeft != null) next.paddingLeft = padLeft
  } else {
    const pad = boxPx(appearance.padding)
    if (pad != null) next.padding = pad
  }

  const marTop = boxPx(appearance.marginTop)
  const marRight = boxPx(appearance.marginRight)
  const marBottom = boxPx(appearance.marginBottom)
  const marLeft = boxPx(appearance.marginLeft)
  const hasMarSides = marTop != null || marRight != null || marBottom != null || marLeft != null
  if (hasMarSides) {
    if (marTop != null) next.marginTop = marTop
    if (marRight != null) next.marginRight = marRight
    if (marBottom != null) next.marginBottom = marBottom
    if (marLeft != null) next.marginLeft = marLeft
  } else {
    const mar = boxPx(appearance.margin)
    if (mar != null) next.margin = mar
  }

  const contentWidthPx = clampWidthPx(appearance.contentWidth, CONTENT_WIDTH_DEFAULT)
  const wideWidthPx = clampWidthPx(appearance.wideWidth, WIDE_WIDTH_DEFAULT)
  const layoutWidth = isLayoutWidthToken(appearance.layoutWidth) ? appearance.layoutWidth : null
  const hasCustomLayout =
    appearance.contentWidth != null || appearance.wideWidth != null || layoutWidth != null
  if (hasCustomLayout) {
    const layoutPx =
      layoutWidth === 'full' ? '100%' : layoutWidth === 'wide' ? `${wideWidthPx}px` : `${contentWidthPx}px`
    ;(next as Record<string, string>)['--content-width'] = `${contentWidthPx}px`
    ;(next as Record<string, string>)['--wide-width'] = `${wideWidthPx}px`
    ;(next as Record<string, string>)['--layout-width'] = layoutPx
    if (layoutWidth === 'full') {
      next.width = '100%'
      next.maxWidth = '100%'
    } else {
      // 用實際 px，讓右側調寬可超過畫布欄位；外層 overflow-x:auto 可橫向捲看
      next.width = layoutPx
      next.maxWidth = layoutPx
      next.marginInline = 'auto'
    }
  }

  return next
}

export function heroOverlayOpacity(block: CanvasBlock): number {
  const raw = block.appearance?.overlayOpacity
  const num = typeof raw === 'number' ? raw : Number(raw)
  if (Number.isFinite(num)) return Math.min(100, Math.max(0, num))
  return 100
}
