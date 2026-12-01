/**
 * 群組（sectionBlock）的「色塊與定位」設定 — 前台 PageCanvasLeaf 與 Studio 畫布共用。
 * 讓群組可以當色塊／徽章／插畫零件：外框、底色、圓角沿用「區塊外殼樣式」（displayStyle），
 * 這裡只負責尺寸、自由定位（上右下左）、圖層、旋轉與內容置中。
 */

export type ShapePosition = 'flow' | 'free'

export type ShapeSettings = {
  position: ShapePosition
  top?: string
  right?: string
  bottom?: string
  left?: string
  width?: string
  height?: string
  zIndex?: number
  rotate?: number
  centerContent?: boolean
}

export const SHAPE_FIELD_LABELS = {
  shape: '色塊與定位',
  position: '擺放方式',
  flow: '跟著排列（預設）',
  free: '自由定位（疊在所在群組／欄上）',
  top: '距上',
  right: '距右',
  bottom: '距下',
  left: '距左',
  width: '寬',
  height: '高',
  zIndex: '圖層順序（z-index）',
  rotate: '旋轉（度）',
  centerContent: '內容置中（上下左右）',
  lengthHint: '例如 10%、12px；留空＝不設定',
} as const

const LENGTH = /^-?(\d+(\.\d+)?|\.\d+)(px|%|rem|em|vw|vh)$|^0$/

/** 只接受單一長度（10%、12px、0），其他值（calc、文字）一律忽略，避免注入任意 CSS */
export function cleanLength(value: unknown): string | undefined {
  const raw = String(value ?? '').replace(/[\u200B-\u200D\uFEFF]/g, '').trim()
  return LENGTH.test(raw) ? raw : undefined
}

function num(value: unknown): number | undefined {
  const raw = String(value ?? '').replace(/[\u200B-\u200D\uFEFF]/g, '').trim()
  if (!raw) return undefined
  const n = Number(raw)
  return Number.isFinite(n) ? n : undefined
}

export function readShape(value: unknown): ShapeSettings | null {
  if (!value || typeof value !== 'object') return null
  const v = value as Record<string, unknown>
  const position: ShapePosition = String(v.position ?? '').replace(/[\u200B-\u200D\uFEFF]/g, '').trim() === 'free' ? 'free' : 'flow'
  const out: ShapeSettings = {position}
  for (const key of ['top', 'right', 'bottom', 'left', 'width', 'height'] as const) {
    const len = cleanLength(v[key])
    if (len) out[key] = len
  }
  const z = num(v.zIndex)
  if (z !== undefined) out.zIndex = Math.round(Math.max(-10, Math.min(100, z)))
  const r = num(v.rotate)
  if (r !== undefined && r !== 0) out.rotate = Math.max(-360, Math.min(360, r))
  if (v.centerContent === true) out.centerContent = true
  const hasAny = out.position === 'free' || Object.keys(out).length > 1
  return hasAny ? out : null
}

/** CSS 宣告（kebab-case），前台行內樣式用 */
export function shapeCssEntries(shape: ShapeSettings | null): Array<[string, string]> {
  if (!shape) return []
  const out: Array<[string, string]> = []
  if (shape.position === 'free') {
    out.push(['position', 'absolute'], ['margin', '0'])
    for (const side of ['top', 'right', 'bottom', 'left'] as const) if (shape[side]) out.push([side, shape[side] as string])
  }
  if (shape.width) out.push(['width', shape.width], ['max-width', 'none'])
  if (shape.height) out.push(['height', shape.height], ['min-height', '0'])
  if (shape.zIndex !== undefined) out.push(['z-index', String(shape.zIndex)])
  if (shape.rotate) out.push(['transform', `rotate(${shape.rotate}deg)`])
  return out
}

export function shapeInlineCss(shape: ShapeSettings | null): string {
  return shapeCssEntries(shape).map(([k, v]) => `${k}:${v}`).join(';')
}

/** React style 物件（camelCase），Studio 畫布用 */
export function shapeReactStyle(shape: ShapeSettings | null): Record<string, string | number> {
  const out: Record<string, string | number> = {}
  for (const [k, v] of shapeCssEntries(shape)) out[k.replace(/-([a-z])/g, (_m, c: string) => c.toUpperCase())] = v
  return out
}
