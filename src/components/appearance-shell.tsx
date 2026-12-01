import type {CSSProperties, ReactNode} from 'react'
import type {CanvasBlock} from '../lib/canvas-block-model'
import {blockShellStyle} from '../lib/canvas-field-styles'

type Appearance = {
  backgroundColor?: string
  padding?: number | string
  margin?: number | string
  overlayColor?: string
  overlayOpacity?: number
}

type Props = {
  appearance?: Appearance | null
  className?: string
  style?: CSSProperties
  children: ReactNode
  /** 無 appearance 時也可當一般 relative 容器 */
  forceRelative?: boolean
}

function readOverlay(appearance?: Appearance | null) {
  if (!appearance) return null
  const color = typeof appearance.overlayColor === 'string' && appearance.overlayColor
    ? appearance.overlayColor
    : null
  const raw = appearance.overlayOpacity
  const opacity = typeof raw === 'number' ? raw : Number(raw)
  const hasOpacity = Number.isFinite(opacity) && opacity < 100
  if (!color && !hasOpacity) return null
  return {
    color: color || '#000000',
    opacity: Number.isFinite(opacity) ? Math.min(100, Math.max(0, opacity)) / 100 : 1,
  }
}

/** 背景幾何 + 顏色遮罩（pointer-events: none，不擋點擊） */
export function AppearanceShell({appearance, className, style, children, forceRelative = true}: Props) {
  const shell = appearance ? blockShellStyle({appearance} as CanvasBlock) : {}
  const overlay = readOverlay(appearance)
  return (
    <div
      className={className}
      style={{
        ...(forceRelative || overlay ? {position: 'relative'} : null),
        ...shell,
        ...style,
      }}
    >
      {overlay ? (
        <div
          aria-hidden
          data-canvas-overlay="true"
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: overlay.color,
            opacity: overlay.opacity,
            pointerEvents: 'none',
            zIndex: 1,
          }}
        />
      ) : null}
      <div style={overlay ? {position: 'relative', zIndex: 2} : undefined}>{children}</div>
    </div>
  )
}
