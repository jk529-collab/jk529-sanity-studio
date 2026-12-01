/**
 * 多重欄位（canvasColumns／舊 designBlock multiColumn）共用的版型選單與欄寬工具。
 */
import type {CSSProperties, ReactNode} from 'react'

export const COLUMN_LAYOUTS: Array<{id: string; label: string; ratios: number[]; cols: number[]}> = [
  {id: '100', label: '100', ratios: [1], cols: [100]},
  {id: '50-50', label: '50 / 50', ratios: [1, 1], cols: [50, 50]},
  {id: '33-66', label: '33 / 66', ratios: [1, 2], cols: [33, 66]},
  {id: '66-33', label: '66 / 33', ratios: [2, 1], cols: [66, 33]},
  {id: '33-33-33', label: '33 / 33 / 33', ratios: [1, 1, 1], cols: [33, 33, 33]},
  {id: '25-50-25', label: '25 / 50 / 25', ratios: [1, 2, 1], cols: [25, 50, 25]},
  {id: '25-25-25-25', label: '25 / 25 / 25 / 25', ratios: [1, 1, 1, 1], cols: [25, 25, 25, 25]},
]

/** 欄寬最小百分比：拖曳或右欄調整時任一欄都不會窄於此值。 */
export const COLUMN_MIN_PERCENT = 10

/** 把欄寬比（fr 或百分比皆可）換算成總和 100 的百分比，保留一位小數。 */
export function columnRatiosToPercents(ratios: number[]): number[] {
  const list = ratios.map((ratio) => (Number.isFinite(ratio) && ratio > 0 ? ratio : 1))
  const sum = list.reduce((total, ratio) => total + ratio, 0) || 1
  let consumed = 0
  return list.map((ratio, index) => {
    if (index === list.length - 1) return Math.round((100 - consumed) * 10) / 10
    const pct = Math.round((ratio / sum) * 1000) / 10
    consumed += pct
    return pct
  })
}

/** 畫布上方的比例標籤：未調整過的預設版型沿用版型名稱，拖曳後顯示實際百分比。 */
export function columnRatioLabel(ratios: number[], layoutId?: string, dragging?: boolean) {
  const preset = COLUMN_LAYOUTS.find((item) => item.id === layoutId)
  if (preset && !dragging) return preset.label
  return columnRatiosToPercents(ratios)
    .map((pct) => Math.round(pct))
    .join(' / ')
}

export type CanvasColumnSeed = {
  _key: string
  _type: 'canvasColumn'
  widthPercent: number
  content: []
}

/** 依版型產生空欄（無預設子積木）。 */
export function canvasColumnsFromLayout(
  layoutId: string,
  createKey: () => string,
): {
  columnLayout: string
  columnCount: number
  columns: CanvasColumnSeed[]
} {
  const layout = COLUMN_LAYOUTS.find((item) => item.id === layoutId) || COLUMN_LAYOUTS[0]
  const percents = layout.cols.length
    ? layout.cols.map((n) => Number(n))
    : columnRatiosToPercents(layout.ratios)
  return {
    columnLayout: layout.id,
    columnCount: percents.length,
    columns: percents.map((widthPercent) => ({
      _key: createKey(),
      _type: 'canvasColumn' as const,
      widthPercent,
      content: [],
    })),
  }
}

const EQUAL_LAYOUT_BY_COUNT: Record<number, string> = {
  1: '100',
  2: '50-50',
  3: '33-33-33',
  4: '25-25-25-25',
}

/** 右欄數字框：N＝N 欄等寬；盡量保留既有欄內積木。 */
export function canvasColumnsFromCount(
  count: number,
  createKey: () => string,
  existing?: Array<Record<string, unknown> & {_key?: string; content?: unknown[]}>,
): {
  columnLayout: string
  columnCount: number
  columns: Array<Record<string, unknown> & {_key: string; _type: 'canvasColumn'; widthPercent: number; content: unknown[]}>
} {
  const n = Math.min(6, Math.max(1, Math.round(Number(count)) || 1))
  const layoutId = EQUAL_LAYOUT_BY_COUNT[n] || `equal-${n}`
  const width = Math.round((100 / n) * 10) / 10
  const prev = Array.isArray(existing) ? existing : []
  return {
    columnLayout: layoutId,
    columnCount: n,
    columns: Array.from({length: n}, (_, i) => {
      const old = prev[i]
      return {
        ...(old || {}),
        _key: String(old?._key || createKey()),
        _type: 'canvasColumn' as const,
        widthPercent: width,
        content: Array.isArray(old?.content) ? old.content : [],
      }
    }),
  }
}

export function ColumnLayoutPicker({
  onSelect,
  onSkip,
}: {
  onSelect: (layoutId: string) => void
  onSkip: () => void
}): ReactNode {
  return (
    <div className="column-layout-picker" data-testid="column-layout-picker">
      <div className="column-layout-grid">
        {COLUMN_LAYOUTS.map((layout) => (
          <button
            key={layout.id}
            type="button"
            className="column-layout-option"
            data-testid={`column-layout-${layout.id}`}
            onClick={() => onSelect(layout.id)}
          >
            <div className="column-layout-preview">
              {layout.cols.map((width, index) => (
                <span key={`${layout.id}-${index}`} className="column-layout-bar" style={{flex: width} as CSSProperties} />
              ))}
            </div>
            <span className="column-layout-label">{layout.label}</span>
          </button>
        ))}
      </div>
      <button type="button" className="column-layout-skip" data-testid="column-layout-skip" onClick={onSkip}>
        略過
      </button>
    </div>
  )
}
