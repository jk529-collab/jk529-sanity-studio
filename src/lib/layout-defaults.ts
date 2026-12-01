/**
 * 版面與積木容器的「統一預設值」— 全站唯一來源。
 *
 * 優先序（由高到低）：
 *   1. 積木自己的設定（右側面板／HTML 轉積木寫入的值，輸出成行內樣式）
 *   2. 全站設定「版面預設值」（siteSettings.layoutDefaults；內容寬度沿用 siteSettings.contentWidth）
 *   3. 這裡的 LAYOUT_DEFAULTS
 *
 * 前台（FontLinks → :root）與 Studio 畫布（工作區根節點）都輸出同一組 CSS 變數，
 * 渲染器只寫 var(--bfy-…)；積木沒設定就吃變數，有設定就以行內值為主。
 */
import {CONTENT_WIDTH_DEFAULT} from './text-appearance'

export type LayoutDefaults = {
  /** 內容最大寬度（px）＝全站設定「內容寬度（px）」 */
  contentWidth: number
  /** 內容左右留白（px）：頁首與內容共用，桌機 */
  gutter: number
  /** 內容左右留白（px）：手機（≤ 800px） */
  gutterMobile: number
  /** 多重欄位：欄與欄的間距（px） */
  columnGap: number
  /** 欄內／群組內積木上下間距（px） */
  stackGap: number
  /** 欄內積木左右間距（例如並排的按鈕，px） */
  inlineGap: number
  /** 群組上下內距（px）：小／中／大 */
  sectionPadSm: number
  sectionPadMd: number
  sectionPadLg: number
}

export const LAYOUT_DEFAULTS: Readonly<LayoutDefaults> = Object.freeze({
  contentWidth: CONTENT_WIDTH_DEFAULT,
  gutter: 32,
  gutterMobile: 16,
  columnGap: 24,
  stackGap: 12,
  inlineGap: 8,
  sectionPadSm: 24,
  sectionPadMd: 40,
  sectionPadLg: 64,
})

/** 可在全站設定修改的欄位（schema 與正規化共用） */
export const LAYOUT_DEFAULT_FIELDS: ReadonlyArray<{key: Exclude<keyof LayoutDefaults, 'contentWidth'>; title: string; min: number; max: number}> = [
  {key: 'gutter', title: '內容左右留白（px，桌機）', min: 0, max: 200},
  {key: 'gutterMobile', title: '內容左右留白（px，手機）', min: 0, max: 80},
  {key: 'columnGap', title: '多重欄位欄距（px）', min: 0, max: 200},
  {key: 'stackGap', title: '積木上下間距（px）', min: 0, max: 200},
  {key: 'inlineGap', title: '積木左右間距（px）', min: 0, max: 100},
  {key: 'sectionPadSm', title: '群組上下內距「小」（px）', min: 0, max: 400},
  {key: 'sectionPadMd', title: '群組上下內距「中」（px）', min: 0, max: 400},
  {key: 'sectionPadLg', title: '群組上下內距「大」（px）', min: 0, max: 400},
]

const CSS_VAR: Record<keyof LayoutDefaults, string> = {
  contentWidth: '--page-content-width',
  gutter: '--bfy-gutter-desktop',
  gutterMobile: '--bfy-gutter-mobile',
  columnGap: '--bfy-column-gap',
  stackGap: '--bfy-stack-gap',
  inlineGap: '--bfy-inline-gap',
  sectionPadSm: '--bfy-section-pad-sm',
  sectionPadMd: '--bfy-section-pad-md',
  sectionPadLg: '--bfy-section-pad-lg',
}

/** 渲染器用的變數參照（帶後備值，沒有注入變數時仍是同一組預設） */
export const LAYOUT_VAR = {
  gutter: `var(--bfy-gutter, ${LAYOUT_DEFAULTS.gutter}px)`,
  columnGap: `var(--bfy-column-gap, ${LAYOUT_DEFAULTS.columnGap}px)`,
  stackGap: `var(--bfy-stack-gap, ${LAYOUT_DEFAULTS.stackGap}px)`,
  inlineGap: `var(--bfy-inline-gap, ${LAYOUT_DEFAULTS.inlineGap}px)`,
  contentWidth: `var(--page-content-width, ${LAYOUT_DEFAULTS.contentWidth}px)`,
} as const

/**
 * 內容框寬度：置中、扣掉左右留白、不超過內容寬度。
 * 頁首（SiteChrome）與所有積木的預設寬度都用這一條，所以左右邊界一致。
 */
export const CONTENT_FRAME_WIDTH = `min(calc(100% - 2 * ${LAYOUT_VAR.gutter}), var(--layout-width, var(--max-width, ${LAYOUT_VAR.contentWidth})))`
export const CONTENT_FRAME_MAX = `var(--layout-width, var(--max-width, ${LAYOUT_VAR.contentWidth}))`

function num(value: unknown): number | undefined {
  const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : Number.NaN
  return Number.isFinite(n) ? n : undefined
}

/** 全站設定 → 完整預設值（未填的欄位用 LAYOUT_DEFAULTS） */
export function resolveLayoutDefaults(settings: unknown, contentWidth?: unknown): LayoutDefaults {
  const out: LayoutDefaults = {...LAYOUT_DEFAULTS}
  const source = settings && typeof settings === 'object' ? (settings as Record<string, unknown>) : {}
  for (const field of LAYOUT_DEFAULT_FIELDS) {
    const n = num(source[field.key])
    if (n !== undefined) out[field.key] = Math.min(field.max, Math.max(field.min, Math.round(n)))
  }
  const width = num(contentWidth)
  if (width !== undefined && width > 0) out.contentWidth = Math.round(width)
  return out
}

/**
 * CSS 變數宣告（給 :root 或畫布根節點）。內容寬度由 SiteChrome 依「頁面覆寫 ?? 全站」另外輸出，
 * 這裡預設不輸出 --page-content-width，避免蓋掉頁面覆寫。
 */
export function layoutDefaultsCssVars(defaults: LayoutDefaults, options: {includeContentWidth?: boolean} = {}): string {
  return layoutDefaultsEntries(defaults, options).map(([k, v]) => `${k}:${v}`).join(';')
}

export function layoutDefaultsEntries(defaults: LayoutDefaults, options: {includeContentWidth?: boolean} = {}): Array<[string, string]> {
  const entries: Array<[string, string]> = []
  for (const key of Object.keys(CSS_VAR) as Array<keyof LayoutDefaults>) {
    if (key === 'contentWidth' && !options.includeContentWidth) continue
    entries.push([CSS_VAR[key], `${defaults[key]}px`])
  }
  // 目前生效的 --bfy-gutter 由 CSS 決定：桌機用 --bfy-gutter-desktop，≤ 800px 用 --bfy-gutter-mobile（canvas-surface.css）
  return entries
}

/** 轉換器用：值跟預設相同（容許誤差）就不必寫進積木 */
export function sameAsDefault(key: keyof LayoutDefaults, value: number | undefined, tolerance = 0): boolean {
  return value !== undefined && Math.abs(value - LAYOUT_DEFAULTS[key]) <= tolerance
}
