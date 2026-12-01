import type {CSSProperties} from 'react'

export type CanvasStyle = Record<string, string | undefined>

/** Convert the persisted style contract into browser CSS for every canvas target. */
export function canvasStyleToCss(style?: CanvasStyle): CSSProperties {
  if (!style) return {}

  return {
    color: style.textColor,
    backgroundColor: style.backgroundColor,
    textAlign: style.textAlign as CSSProperties['textAlign'],
    fontSize: style.fontSize,
    fontWeight: style.fontWeight as CSSProperties['fontWeight'],
    lineHeight: style.lineHeight,
    letterSpacing: style.letterSpacing,
    fontStyle: style.fontStyle as CSSProperties['fontStyle'],
    textDecoration: style.textDecoration as CSSProperties['textDecoration'],
    padding: style.padding,
    margin: style.margin,
    border: style.border,
    borderWidth: style.borderWidth,
    borderStyle: style.borderStyle as CSSProperties['borderStyle'],
    borderColor: style.borderColor,
    borderRadius: style.borderRadius,
    opacity: opacityToCss(style.opacity),
  }
}

export function opacityToCss(value?: string): string | undefined {
  if (!value) return undefined
  const normalized = value.trim()
  const parsed = Number(normalized.endsWith('%') ? normalized.slice(0, -1) : normalized)
  if (!Number.isFinite(parsed)) return undefined
  const ratio = normalized.endsWith('%') || parsed > 1 ? parsed / 100 : parsed
  return String(Math.min(1, Math.max(0, ratio)))
}
