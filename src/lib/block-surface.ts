/**
 * 積木外框（背景／框線／陰影）預設規則。
 * 預設：積木不帶背景、框線、陰影，直接沿用頁面底色。只有在右側面板明確設定時才顯示。
 *
 * 舊版畫布新增積木時會自動寫入「白底＋1px #e5e7eb 框線」；那不是使用者的選擇，
 * 因此只要 surface 不是 'custom' 且外框值剛好等於這組自動預設，就視為未設定。
 */
export const BLOCK_SHADOW_PRESETS = [
  {value: 'none', title: '無'},
  {value: 'sm', title: '小'},
  {value: 'md', title: '中'},
  {value: 'lg', title: '大'},
] as const
export type BlockShadowPreset = (typeof BLOCK_SHADOW_PRESETS)[number]['value']

export function normalizeBlockShadow(value: unknown): BlockShadowPreset {
  return value === 'sm' || value === 'md' || value === 'lg' ? value : 'none'
}

const clean = (value: unknown) => (typeof value === 'string' ? value.replace(/[\u200B-\u200D\uFEFF]/g, '').trim().toLowerCase() : '')

/** 舊版自動寫入的白底＋淺灰框線組合（且使用者從未在新外框控制項中改過）。 */
export function isLegacyAutoSurface(style: Record<string, unknown> | null | undefined): boolean {
  if (!style || typeof style !== 'object') return false
  if (clean(style.surface) === 'custom') return false
  const bg = clean(style.backgroundColor)
  const width = clean(style.borderWidth)
  const color = clean(style.borderColor)
  const kind = clean(style.borderStyle)
  return (bg === '#ffffff' || bg === '#fff') && (width === '1px' || width === '0px') && (color === '#e5e7eb' || (width === '0px' && !color)) && (kind === 'solid' || kind === '')
}

/** 回傳去除舊版自動外框後的樣式（不修改原物件）。 */
export function effectiveSurfaceStyle<T extends Record<string, unknown>>(style: T): T {
  if (!isLegacyAutoSurface(style)) return style
  const next: Record<string, unknown> = {...style}
  delete next.backgroundColor
  delete next.borderWidth
  delete next.borderStyle
  delete next.borderColor
  delete next.borderRadius
  return next as T
}

/** 陰影預設對應的 CSS 變數值（實際陰影由全站 CSS 的 --bfy-shadow-sm/md/lg 定義）。 */
export function blockShadowVar(value: unknown): string | undefined {
  const preset = normalizeBlockShadow(value)
  return preset === 'none' ? undefined : `var(--bfy-shadow-${preset})`
}
