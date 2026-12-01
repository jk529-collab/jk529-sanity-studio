import type {CSSProperties} from 'react'
import {
  getAtPath,
  sanityImageUrl,
  displayText,
  imageDisplayStyleRecord,
  imageHoverClassName,
  type CanvasBlock,
  type EditablePath,
} from '../../lib/canvas-block-model'
import type {InspectorStyles} from './types'

export const IMAGE_ASPECT_OPTIONS = [
  {value: 'auto', title: '原始'},
  {value: '1 / 1', title: '1:1'},
  {value: '4 / 3', title: '4:3'},
  {value: '16 / 9', title: '16:9'},
  {value: '3 / 4', title: '3:4'},
  {value: '21 / 9', title: '21:9'},
] as const

export const IMAGE_HOVER_OPTIONS = [
  {value: 'none', title: '1. 無特效'},
  {value: 'scale', title: '2. 微幅放大 (scale-105)'},
  {value: 'shadow', title: '3. 浮起陰影 (shadow-lg)'},
  {value: 'fade', title: '4. 漸變淡入'},
] as const

export const IMAGE_WIDTH_MIN = 10
export const IMAGE_WIDTH_MAX = 100
export const IMAGE_RADIUS_MIN = 0
export const IMAGE_RADIUS_MAX = 100

type Props = {
  label: string
  block: CanvasBlock
  /** 圖片欄位 path（如 ['image'] 或 ['items', 0, 'avatar']） */
  imagePath: EditablePath
  altPath?: EditablePath
  aspectPath?: EditablePath
  radiusPath?: EditablePath
  widthPath?: EditablePath
  hoverPath?: EditablePath
  styles: InspectorStyles
  uploading: boolean
  onFieldChange: (path: EditablePath, value: unknown, recordHistory?: boolean) => void
  onImageUpload: (path: EditablePath, file: File, fallbackPath?: EditablePath) => void
  onImageClear: (path: EditablePath, fallbackPath?: EditablePath) => void
  fallbackUrlName?: string
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, Math.round(n)))
}

function readWidthPercent(block: CanvasBlock, path: EditablePath): number {
  const raw = getAtPath(block, path)
  const n = typeof raw === 'number' ? raw : Number(raw)
  if (Number.isFinite(n)) return clamp(n, IMAGE_WIDTH_MIN, IMAGE_WIDTH_MAX)
  return IMAGE_WIDTH_MAX
}

function readRadiusPx(block: CanvasBlock, path: EditablePath): number {
  const raw = displayText(getAtPath(block, path), '0')
  if (raw === '999') return IMAGE_RADIUS_MAX
  const n = Number(raw)
  if (Number.isFinite(n)) return clamp(n, IMAGE_RADIUS_MIN, IMAGE_RADIUS_MAX)
  return 0
}

/** 全域圖片管理：上傳／alt／比例／寬度％／圓角 px／Hover */
export function ImageControl({
  label,
  block,
  imagePath,
  altPath,
  aspectPath,
  radiusPath,
  widthPath,
  hoverPath,
  styles,
  uploading,
  onFieldChange,
  onImageUpload,
  onImageClear,
  fallbackUrlName,
}: Props) {
  const parentPath = imagePath.slice(0, -1)
  const fallbackPath = fallbackUrlName
    ? ([...parentPath, fallbackUrlName] as EditablePath)
    : undefined
  const imageValue = getAtPath(block, imagePath)
  const url = sanityImageUrl(imageValue) || (fallbackPath ? displayText(getAtPath(block, fallbackPath)) : '')
  const resolvedAltPath = altPath || ([...parentPath, 'alt'] as EditablePath)
  const resolvedAspectPath = aspectPath || ([...parentPath, 'aspectRatio'] as EditablePath)
  const resolvedRadiusPath = radiusPath || ([...parentPath, 'borderRadius'] as EditablePath)
  const resolvedWidthPath = widthPath || ([...parentPath, 'imageWidthPercent'] as EditablePath)
  const resolvedHoverPath = hoverPath || ([...parentPath, 'hoverEffect'] as EditablePath)
  const alt = displayText(getAtPath(block, resolvedAltPath))
  const aspect = displayText(getAtPath(block, resolvedAspectPath), 'auto')
  const widthPct = readWidthPercent(block, resolvedWidthPath)
  const radiusPx = readRadiusPx(block, resolvedRadiusPath)
  const hover = displayText(getAtPath(block, resolvedHoverPath), 'none') || 'none'
  const radiusRaw = displayText(getAtPath(block, resolvedRadiusPath), '0')
  const isCircle = radiusRaw === '999' || aspect.replace(/\s/g, '') === '1/1'
  const leaf = String(imagePath[imagePath.length - 1] || '')
  const isBackgroundField = /^backgroundImage$/i.test(leaf)
  // Hero 等區塊：背景已空但主圖／imageSrc 仍在 → 畫布圓圖還在，右側「背景」卻顯示空
  const siblingMainUrl = isBackgroundField && parentPath.length === 0
    ? (sanityImageUrl(getAtPath(block, ['image'])) || displayText(getAtPath(block, ['imageSrc'])) || displayText(getAtPath(block, ['src'])))
    : ''

  return (
    <div style={{display: 'grid', gap: 8, padding: 10, border: '1px solid #343842', borderRadius: 8}}>
      <span style={styles.label}>{label}</span>
      {url ? (
        <img
          src={url}
          alt={alt || ''}
          style={{
            display: 'block',
            width: isBackgroundField ? '100%' : `${widthPct}%`,
            maxWidth: '100%',
            height: 'auto',
            objectFit: 'contain',
            borderRadius: isBackgroundField ? 8 : radiusPx,
            aspectRatio: !isBackgroundField && aspect && aspect !== 'auto' ? aspect : undefined,
          }}
        />
      ) : (
        <div style={{...styles.muted, minHeight: 88, display: 'grid', placeItems: 'center', border: '1px dashed #687181', borderRadius: 8}}>
          尚未選擇圖片 — 請上傳
        </div>
      )}
      {!url && siblingMainUrl ? (
        <div style={{...styles.muted, fontSize: 12, lineHeight: 1.45, padding: 8, border: '1px solid #5b4b1e', borderRadius: 6, background: '#2a2410', color: '#f5e6a8'}}>
          畫布上還有「主圖」。背景已清空不會拿掉那張圖。請往下找到「主圖」清除，或點下方按鈕。
          <div style={{marginTop: 8}}>
            <button
              type="button"
              style={styles.smallButton}
              onClick={() => onImageClear(['image'], ['imageSrc'])}
            >
              清除畫布上的主圖
            </button>
          </div>
        </div>
      ) : null}
      <div style={{display: 'flex', gap: 6, flexWrap: 'wrap'}}>
        <label style={styles.primary}>
          {url ? '更換圖片' : '選擇／上傳圖片'}
          <input
            type="file"
            accept="image/*"
            hidden
            disabled={uploading}
            onChange={(event) => {
              const file = event.currentTarget.files?.[0]
              event.currentTarget.value = ''
              if (file) onImageUpload(imagePath, file, fallbackPath)
            }}
          />
        </label>
        {url ? (
          <button type="button" style={styles.smallButton} onClick={() => onImageClear(imagePath, fallbackPath)}>
            清除圖片
          </button>
        ) : null}
      </div>
      <label style={styles.field}>
        <span style={styles.muted}>替代文字 (alt)</span>
        <input
          style={styles.fieldInput}
          value={alt}
          onChange={(event) => onFieldChange(resolvedAltPath, event.currentTarget.value, false)}
          onInput={(event) => onFieldChange(resolvedAltPath, event.currentTarget.value, false)}
          placeholder="描述圖片內容"
        />
      </label>

      {isBackgroundField ? null : (
      <>
      <div style={{...styles.label, marginTop: 6}}>A. 編輯該圖片</div>
      <div>
        <span style={{...styles.muted, fontSize: 11}}>調整大小（{widthPct}%）</span>
        <div style={{display: 'grid', gridTemplateColumns: '1fr 64px', gap: 8, alignItems: 'center', marginTop: 4}}>
          <input
            type="range"
            min={IMAGE_WIDTH_MIN}
            max={IMAGE_WIDTH_MAX}
            value={widthPct}
            onChange={(event) =>
              onFieldChange(resolvedWidthPath, clamp(Number(event.currentTarget.value), IMAGE_WIDTH_MIN, IMAGE_WIDTH_MAX), false)
            }
          />
          <input
            type="number"
            min={IMAGE_WIDTH_MIN}
            max={IMAGE_WIDTH_MAX}
            style={{...styles.fieldInput, padding: '6px 8px'}}
            value={widthPct}
            onChange={(event) => {
              const n = Number(event.currentTarget.value)
              if (!Number.isFinite(n)) return
              onFieldChange(resolvedWidthPath, clamp(n, IMAGE_WIDTH_MIN, IMAGE_WIDTH_MAX), false)
            }}
          />
        </div>
      </div>

      <div>
        <span style={{...styles.muted, fontSize: 11}}>裁切／比例</span>
        <div style={{display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 4}}>
          {IMAGE_ASPECT_OPTIONS.map((item) => (
            <button
              key={item.value}
              type="button"
              style={{...styles.smallButton, ...(aspect === item.value || (isCircle && item.value === '1 / 1') ? styles.primary : {})}}
              onClick={() => onFieldChange(resolvedAspectPath, item.value, false)}
              disabled={isCircle}
            >
              {item.title}
            </button>
          ))}
        </div>
      </div>

      <label style={styles.field}>
        <span style={styles.muted}>圖片形狀</span>
        <select
          style={styles.select}
          value={isCircle ? 'circle' : 'square'}
          onChange={(event) => {
            const shape = event.currentTarget.value
            if (shape === 'circle') {
              onFieldChange(resolvedAspectPath, '1 / 1', false)
              onFieldChange(resolvedRadiusPath, '999', false)
            } else {
              if (aspect === '1 / 1') onFieldChange(resolvedAspectPath, 'auto', false)
              onFieldChange(resolvedRadiusPath, '0', false)
            }
          }}
        >
          <option value="square">方形（預設）</option>
          <option value="circle">圓形（1:1 · 圓角 50%）</option>
        </select>
      </label>

      {!isCircle ? (
        <div>
          <span style={{...styles.muted, fontSize: 11}}>自訂圓角（{radiusPx}px）</span>
          <div style={{display: 'grid', gridTemplateColumns: '1fr 64px', gap: 8, alignItems: 'center', marginTop: 4}}>
            <input
              type="range"
              min={IMAGE_RADIUS_MIN}
              max={IMAGE_RADIUS_MAX}
              value={radiusPx}
              onChange={(event) =>
                onFieldChange(resolvedRadiusPath, String(clamp(Number(event.currentTarget.value), IMAGE_RADIUS_MIN, IMAGE_RADIUS_MAX)), false)
              }
            />
            <input
              type="number"
              min={IMAGE_RADIUS_MIN}
              max={IMAGE_RADIUS_MAX}
              style={{...styles.fieldInput, padding: '6px 8px'}}
              value={radiusPx}
              onChange={(event) => {
                const n = Number(event.currentTarget.value)
                if (!Number.isFinite(n)) return
                onFieldChange(resolvedRadiusPath, String(clamp(n, IMAGE_RADIUS_MIN, IMAGE_RADIUS_MAX)), false)
              }}
            />
          </div>
        </div>
      ) : null}

      <div style={{...styles.label, marginTop: 10}}>B. 圖片展示效果（游標懸停）</div>
      <label style={styles.field}>
        <span style={styles.muted}>Hover 特效</span>
        <select
          style={styles.select}
          value={hover}
          onChange={(event) => onFieldChange(resolvedHoverPath, event.currentTarget.value, false)}
        >
          {IMAGE_HOVER_OPTIONS.map((item) => (
            <option key={item.value} value={item.value}>
              {item.title}
            </option>
          ))}
        </select>
      </label>
      </>
      )}
    </div>
  )
}

/** Preview／CSS：寬度％、圓角、比例、hotspot object-position；與前台共用 */
export function imageDisplayStyle(source: Record<string, unknown> | null | undefined): CSSProperties {
  return imageDisplayStyleRecord(source) as CSSProperties
}

export function imageHoverClass(source: Record<string, unknown> | null | undefined): string {
  return imageHoverClassName(source)
}
