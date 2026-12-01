import {stegaClean} from '@sanity/client/stega'
import {portableTextPlain} from './portable-text-plain'

export type Span = {
  _key?: string
  _type?: string
  text?: string
  marks?: string[]
}

export type TextBlock = {
  _key?: string
  _type?: string
  style?: string
  listItem?: string
  children?: Span[]
  markDefs?: unknown[]
}

export type CanvasBlock = Record<string, any> & {
  _key?: string
  _type?: string
}

export type EditablePath = (string | number)[]

export function keyFor(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export function displayText(value: unknown, fallback = ''): string {
  const plain = portableTextPlain(value)
  if (plain.trim()) return plain
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  if (Array.isArray(value)) {
    const text = value.map((item) => displayText(item)).filter(Boolean).join(' ')
    return text || fallback
  }
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>
    for (const key of ['current', 'text', 'label', 'title', 'value', 'heading']) {
      const text = displayText(record[key])
      if (text) return text
    }
    if (Array.isArray(record.children)) return displayText(record.children, fallback)
  }
  return fallback
}

type SanityCrop = {top?: number; bottom?: number; left?: number; right?: number}
type SanityHotspot = {x?: number; y?: number; height?: number; width?: number}

const SANITY_IMAGE_CDN = 'https://cdn.sanity.io/images/8ijwrpxr/production'

function parseImageAssetRef(ref: string): {fileId: string; width: number; height: number; format: string} | null {
  if (!ref.startsWith('image-')) return null
  const body = ref.slice('image-'.length)
  const lastDash = body.lastIndexOf('-')
  if (lastDash <= 0) return null
  const format = body.slice(lastDash + 1)
  const rest = body.slice(0, lastDash)
  const dimMatch = rest.match(/-(\d+)x(\d+)$/)
  if (!dimMatch) return null
  const width = Number(dimMatch[1])
  const height = Number(dimMatch[2])
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) return null
  const fileId = rest.slice(0, -dimMatch[0].length)
  if (!fileId || !format) return null
  return {fileId, width, height, format}
}

function appendQuery(url: string, params: string[]): string {
  if (!params.length) return url
  return `${url}${url.includes('?') ? '&' : '?'}${params.join('&')}`
}

/** Apply Sanity crop insets as CDN `rect`, and hotspot as focal-point when present. */
function withCropHotspotParams(
  baseUrl: string,
  record: Record<string, any>,
  dims?: {width: number; height: number} | null,
): string {
  const crop = record.crop as SanityCrop | undefined
  const hotspot = record.hotspot as SanityHotspot | undefined
  const params: string[] = []

  if (crop && dims) {
    const left = Math.max(0, Math.round((Number(crop.left) || 0) * dims.width))
    const top = Math.max(0, Math.round((Number(crop.top) || 0) * dims.height))
    const right = Math.max(0, Math.round((Number(crop.right) || 0) * dims.width))
    const bottom = Math.max(0, Math.round((Number(crop.bottom) || 0) * dims.height))
    const w = Math.max(1, dims.width - left - right)
    const h = Math.max(1, dims.height - top - bottom)
    if (left > 0 || top > 0 || right > 0 || bottom > 0) {
      params.push(`rect=${left},${top},${w},${h}`)
    }
  }

  if (hotspot && typeof hotspot.x === 'number' && typeof hotspot.y === 'number') {
    params.push(`fp-x=${hotspot.x}`, `fp-y=${hotspot.y}`)
  }

  return appendQuery(baseUrl, params)
}

/**
 * Resolve a Sanity image value to a CDN URL.
 * Prefer image objects (keeps crop/hotspot) over flattened `imageUrl` strings.
 */
export function sanityImageUrl(value: unknown): string {
  if (typeof value === 'string' && /^https?:\/\//i.test(value.trim())) return value.trim()
  if (!value || typeof value !== 'object') return ''
  const record = value as Record<string, any>

  // Image object with asset ref — apply crop/hotspot before falling back to flat URLs
  const ref =
    typeof record.asset?._ref === 'string'
      ? record.asset._ref
      : typeof record.asset?._id === 'string'
        ? record.asset._id
        : ''
  if (ref.startsWith('image-')) {
    const parsed = parseImageAssetRef(ref)
    if (parsed) {
      const base = `${SANITY_IMAGE_CDN}/${parsed.fileId}-${parsed.width}x${parsed.height}.${parsed.format}`
      return withCropHotspotParams(base, record, parsed)
    }
    const parts = ref.slice('image-'.length).split('-')
    const format = parts.pop()
    if (format && parts.length) {
      const base = `${SANITY_IMAGE_CDN}/${parts.join('-')}.${format}`
      return withCropHotspotParams(base, record, null)
    }
  }

  // Dereferenced asset url on the image object (still apply crop if dims known)
  if (typeof record.asset?.url === 'string' && /^https?:\/\//i.test(record.asset.url)) {
    const fromId = typeof record.asset._id === 'string' ? parseImageAssetRef(record.asset._id) : null
    return withCropHotspotParams(record.asset.url.trim(), record, fromId)
  }

  const nested = record.image || record.avatar || record.backgroundImage
  if (nested && nested !== value) {
    const nestedUrl = sanityImageUrl(nested)
    if (nestedUrl) return nestedUrl
  }

  // Flattened convenience URLs last — they cannot carry crop/hotspot
  const direct = [record.imageUrl, record.imageSrc, record.src, record.url, record.avatarSrc, record.avatarUrl, record.backgroundUrl]
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .find((item) => /^https?:\/\//i.test(item))
  return direct || ''
}

const IMAGE_WIDTH_MIN = 10
const IMAGE_WIDTH_MAX = 100

function clampPercent(n: number): number {
  return Math.min(IMAGE_WIDTH_MAX, Math.max(IMAGE_WIDTH_MIN, Math.round(n)))
}

function hotspotObjectPosition(imageField: unknown): string | undefined {
  if (!imageField || typeof imageField !== 'object') return undefined
  const hotspot = (imageField as Record<string, any>).hotspot as SanityHotspot | undefined
  if (!hotspot || typeof hotspot.x !== 'number' || typeof hotspot.y !== 'number') return undefined
  return `${Math.round(hotspot.x * 1000) / 10}% ${Math.round(hotspot.y * 1000) / 10}%`
}

/**
 * Display styles matching Studio canvas `imageDisplayStyle`:
 * width %, aspectRatio, borderRadius, object-fit, object-position (hotspot).
 */
export function imageDisplayStyleRecord(
  source: Record<string, unknown> | null | undefined,
): Record<string, string | number> {
  if (!source) {
    return {maxWidth: '100%', height: 'auto', objectFit: 'contain', display: 'block'}
  }
  const aspect = stegaClean(typeof source.aspectRatio === 'string' ? source.aspectRatio : '').trim()
  const radiusRaw = source.borderRadius
  const radius = radiusRaw == null || radiusRaw === '' ? '' : stegaClean(String(radiusRaw)).trim()
  const widthRaw = source.imageWidthPercent
  const widthN = typeof widthRaw === 'number' ? widthRaw : Number(widthRaw)
  const widthPct = Number.isFinite(widthN) ? clampPercent(widthN) : IMAGE_WIDTH_MAX
  const heightRaw = source.imageHeight
  const heightN = typeof heightRaw === 'number' ? heightRaw : Number(heightRaw)
  const safeHeight = Number.isFinite(heightN) && heightN > 0 && heightN <= 720 ? heightN : 0
  const imageField = source.image || source.avatar || source.backgroundImage || source
  const objectPosition = hotspotObjectPosition(imageField)
  const displayStyle =
    source.displayStyle && typeof source.displayStyle === 'object'
      ? (source.displayStyle as {textAlign?: unknown})
      : undefined
  const textAlign = stegaClean(
    String(displayStyle?.textAlign ?? source.textAlign ?? source.align ?? 'left'),
  )
    .trim()
    .toLowerCase()
  const alignMargins =
    textAlign === 'center'
      ? {marginLeft: 'auto', marginRight: 'auto'}
      : textAlign === 'right' || textAlign === 'end'
        ? {marginLeft: 'auto', marginRight: '0'}
        : {marginLeft: '0', marginRight: 'auto'}

  const next: Record<string, string | number> = {
    display: 'block',
    width: `${widthPct}%`,
    maxWidth: '100%',
    height: safeHeight ? `${safeHeight}px` : 'auto',
    objectFit: aspect && aspect !== 'auto' ? 'cover' : 'contain',
    ...alignMargins,
  }
  if (aspect && aspect !== 'auto') next.aspectRatio = aspect
  if (radius === '999') {
    next.borderRadius = 9999
    next.aspectRatio = '1 / 1'
    next.objectFit = 'cover'
  } else if (radius && Number.isFinite(Number(radius))) {
    next.borderRadius = Number(radius)
  }
  if (objectPosition && next.objectFit === 'cover') next.objectPosition = objectPosition
  return next
}

/** Inline CSS string for Astro / non-React renderers. */
export function imageDisplayStyleInline(source: Record<string, unknown> | null | undefined): string {
  const style = imageDisplayStyleRecord(source)
  return Object.entries(style)
    .map(([key, value]) => {
      const cssKey = key.replace(/[A-Z]/g, (ch) => `-${ch.toLowerCase()}`)
      return `${cssKey}:${typeof value === 'number' ? `${value}${key === 'borderRadius' || key === 'opacity' ? 'px' : ''}` : value}`
    })
    .join(';')
}

export function imageHoverClassName(source: Record<string, unknown> | null | undefined): string {
  const effect = stegaClean(typeof source?.hoverEffect === 'string' ? source.hoverEffect : 'none').trim()
  if (effect === 'scale') return 'canvas-image--hover-scale'
  if (effect === 'shadow') return 'canvas-image--hover-shadow'
  if (effect === 'fade') return 'canvas-image--hover-fade'
  return ''
}

export function toTextBlocks(block: CanvasBlock): TextBlock[] {
  const content = Array.isArray(block.content) ? (block.content as TextBlock[]) : []
  if (content.length) return content
  return [{
    _key: keyFor('block'),
    _type: 'block',
    style: 'normal',
    children: [{_key: keyFor('span'), _type: 'span', text: '', marks: []}],
    markDefs: [],
  }]
}

export function setAtPath(value: unknown, path: EditablePath, nextValue: unknown): unknown {
  if (!path.length) return nextValue
  const [head, ...rest] = path
  const copy: any = Array.isArray(value) ? [...value] : {...(value as Record<string, unknown> || {})}
  copy[head] = rest.length ? setAtPath(copy[head], rest, nextValue) : nextValue
  return copy
}

export function getAtPath(value: unknown, path: EditablePath): unknown {
  return path.reduce<unknown>((current, key) => {
    if (current == null || typeof current !== 'object') return undefined
    return (current as Record<string, unknown>)[String(key)]
  }, value)
}

export const FRIENDLY_LABELS: Record<string, string> = {
  sectionBlock: '區段',
  sectionHero: '首屏',
  canvasColumns: '多欄',
  canvasHeroSplit: '雙欄首屏',
  canvasText: '文字內容',
  canvasTagGroup: '標籤組',
  canvasButtonGroup: '按鈕組',
  canvasProofCards: '證明卡',
  inlineImage: '圖片',
  inlineButton: '按鈕',
  interactiveSpecBlock: 'interactiveSpecBlock',
  lifeProposal: '五大生活提案',
  lifeProposals: '生活提案',
  lifeStories: '生活故事',
  lifeDecisionGuide: '決策指南',
  lifeCandidates: '候選方案',
  lifePrinciples: '原則標籤',
  shopHeroCarousel: '商店幻燈片',
  orthomolHero: '品牌首屏',
  orthomolProduct: '商品規格',
  orthomolBenefits: '機能重點',
  orthomolStories: '圖文敘事',
  orthomolTraits: '產品特性',
  orthomolFaq: '常見問題',
  sectionFaq: '常見問題',
  sectionFeatureGrid: '特色格狀',
  sectionStats: '數據統計',
  sectionSteps: '步驟流程',
  sectionLeadCapture: '表單收集',
  sectionTestimonials: '推薦見證',
  formBlock: '聯絡表單',
  canvasProse: '文字內容',
  richTextHTMLCSS: '文字內容',
  sectionRichText: '文字內容',
  callToActionSection: '行動號召',
  imageSection: '圖片',
  heroSection: '英雄',
  richTextSection: '圖文',
  productCalloutSection: '商品卡',
  designBlock: '設計元件',
  textBlock: '文字內容',
  sectionCodeBlock: '自訂內容',
  sectionTwoColumn: '雙欄版面',
  sectionGridLayout: '格狀版面',
}

export function friendlyType(block: CanvasBlock) {
  return FRIENDLY_LABELS[String(block._type || '')] || '內容區塊'
}

export function styleLabel(value?: string) {
  if (!value || value === 'normal') return '段落'
  if (value === 'blockquote') return '引文'
  if (/^h[1-6]$/.test(value)) return value.toUpperCase()
  return value
}

export const TEXT_STYLES = [
  {value: 'normal', label: '段落'},
  {value: 'h2', label: 'H2'},
  {value: 'h3', label: 'H3'},
  {value: 'h4', label: 'H4'},
  {value: 'h5', label: 'H5'},
  {value: 'h6', label: 'H6'},
  {value: 'blockquote', label: '引文'},
]

export const CANVAS_HEADING_TAGS = TEXT_STYLES.filter((item) => /^h[2-6]$/.test(item.value))

export const ACTION_KIND_OPTIONS = [
  {value: 'internal', title: '站內連結'},
  {value: 'external', title: '外部連結'},
  {value: 'order-with-sku', title: '下單（帶入 SKU）'},
  {value: 'copy-page', title: '複製本頁連結'},
  {value: 'page-anchor', title: '捲到錨點'},
]

export const ACTION_VARIANT_OPTIONS = [
  {value: 'primary', title: '主按鈕'},
  {value: 'secondary', title: '描邊'},
  {value: 'text-link', title: '文字'},
]
