import {stegaClean} from '@sanity/client/stega';
import {blockShadowVar, effectiveSurfaceStyle} from './block-surface';
/**
 * Map canvas `displayStyle` (Studio shell) onto frontend inline CSS.
 * Field names match site-visual-editor / jk529 displayStyle exactly.
 */
export function displayStyleInline(value: unknown): string {
  if (!value || typeof value !== 'object') return ''
  /** 舊版自動白底框線視為未設定 → 積木沿用頁面底色（見 block-surface.ts）。 */
  const style = effectiveSurfaceStyle(value as Record<string, unknown>)
  const parts: string[] = []

  const push = (cssKey: string, raw: unknown) => {
    if (raw == null || raw === '') return
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      parts.push(`${cssKey}:${raw}px`)
      return
    }
    if (typeof raw === 'string') {
      const cleaned = stegaClean(raw).trim()
      if (cleaned) parts.push(`${cssKey}:${cleaned}`)
    }
  }

  push('--block-bg', style.backgroundColor)
  push('background-color', style.backgroundColor)
  push('--block-color', style.textColor)
  push('color', style.textColor)
  push('border-radius', style.borderRadius)
  push('border-width', style.borderWidth)
  push('border-style', style.borderStyle)
  push('border-color', style.borderColor)
  push('border-top', style.borderTop)
  push('border-right', style.borderRight)
  push('border-bottom', style.borderBottom)
  push('border-left', style.borderLeft)
  /** 陰影只輸出 CSS 變數；實際 box-shadow 由全站 CSS（site-fonts.css）依變數套用。 */
  push('--block-shadow', blockShadowVar(style.boxShadow))
  /** 內部卡片外框（opt-in）：只輸出 CSS 變數，卡片樣式由 CSS 讀取，預設透明無框。 */
  if (typeof style.cardFrame === 'string' && stegaClean(style.cardFrame) === 'on') {
    parts.push('--bfy-card-bg:var(--bfy-card-bg-on)', '--bfy-card-border:var(--bfy-card-border-on)', '--bfy-card-shadow:var(--bfy-card-shadow-on)')
  }
  push('opacity', style.opacity ? String(Number.parseInt(String(style.opacity), 10) / 100) : undefined)
  push('text-align', style.textAlign)
  push('--block-size', style.fontSize)
  push('font-size', style.fontSize)
  push('font-weight', style.fontWeight)
  push('--line-height', style.lineHeight)
  push('line-height', style.lineHeight)
  push('letter-spacing', style.letterSpacing)
  push('font-style', style.fontStyle)
  push('text-decoration', style.textDecoration)
  /** HTML 轉積木帶進來的寬度（例如按鈕 auto）與裁切（卡片圓角裁圖） */
  push('width', style.width)
  push('overflow', style.overflow)

  const padTop = style.paddingTop
  const padRight = style.paddingRight
  const padBottom = style.paddingBottom
  const padLeft = style.paddingLeft
  if (padTop || padRight || padBottom || padLeft) {
    push('padding-top', padTop || '0px')
    push('padding-right', padRight || '0px')
    push('padding-bottom', padBottom || '0px')
    push('padding-left', padLeft || '0px')
  } else {
    push('padding', style.padding)
  }

  const marTop = style.marginTop
  const marRight = style.marginRight
  const marBottom = style.marginBottom
  const marLeft = style.marginLeft
  if (marTop || marRight || marBottom || marLeft) {
    // 只輸出有設定的邊：沒設定的邊用預設（例如內容框置中的 margin-inline:auto），和 Studio 畫布一致
    push('margin-top', marTop)
    push('margin-right', marRight)
    push('margin-bottom', marBottom)
    push('margin-left', marLeft)
  } else {
    push('margin', style.margin)
  }

  return parts.join(';')
}

export function mergeInlineStyles(...chunks: Array<string | undefined | null>): string | undefined {
  const joined = chunks.map((item) => (item || '').trim()).filter(Boolean).join(';')
  return joined || undefined
}

/** Convert generated inline declarations for React components that receive styles as data. */
export function inlineCssToStyleObject(css: string | undefined): Record<string, string> {
  if (!css) return {}
  const result: Record<string, string> = {}
  for (const declaration of css.split(';')) {
    const separator = declaration.indexOf(':')
    if (separator < 1) continue
    const property = declaration.slice(0, separator).trim()
    const value = declaration.slice(separator + 1).trim()
    if (!property || !value) continue
    const key = property.startsWith('--') ? property : property.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())
    result[key] = value
  }
  return result
}
