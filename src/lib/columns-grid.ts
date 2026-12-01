/**
 * 多重欄位（canvasColumns）的「格狀（橫列＋直列）」排列 — 前台與 Studio 畫布共用。
 * layoutMode 沒設定或是 'row' ＝ 原本的橫向並排（欄寬％）；'grid' ＝ 欄數 × 列數的格子，每格可跨欄／跨列。
 */

export type ColumnsGridInfo = {grid: boolean; cols: number; rows: number}

export const COLUMNS_GRID_LABELS = {
  layoutMode: '排列方式',
  row: '橫向並排（預設）',
  grid: '格狀（橫列＋直列）',
  gridColumns: '格狀欄數',
  gridRows: '格狀列數',
  colSpan: '跨欄數',
  rowSpan: '跨列數',
} as const

const clean = (v: unknown) => String(v ?? '').replace(/[\u200B-\u200D\uFEFF]/g, '').trim()
const int = (v: unknown, min: number, max: number): number | undefined => {
  const n = Number(clean(v))
  return Number.isFinite(n) && clean(v) !== '' ? Math.max(min, Math.min(max, Math.round(n))) : undefined
}

export function columnsGridInfo(block: Record<string, unknown> | null | undefined, cellCount = 0): ColumnsGridInfo {
  const grid = clean(block?.layoutMode) === 'grid'
  const cols = int(block?.gridColumns, 1, 12) ?? Math.max(1, Math.min(cellCount || 2, 4))
  const rows = int(block?.gridRows, 1, 24) ?? 0
  return {grid, cols, rows}
}

export function gridTemplateCss(info: ColumnsGridInfo): {gridTemplateColumns: string; gridTemplateRows?: string} {
  return {
    gridTemplateColumns: `repeat(${info.cols}, minmax(0, 1fr))`,
    ...(info.rows ? {gridTemplateRows: `repeat(${info.rows}, auto)`} : {}),
  }
}

export function cellSpan(column: Record<string, unknown> | null | undefined, info: ColumnsGridInfo): {gridColumn?: string; gridRow?: string} {
  if (!info.grid) return {}
  const c = int(column?.colSpan, 1, info.cols)
  const r = int(column?.rowSpan, 1, 24)
  return {
    ...(c && c > 1 ? {gridColumn: `span ${c}`} : {}),
    ...(r && r > 1 ? {gridRow: `span ${r}`} : {}),
  }
}
