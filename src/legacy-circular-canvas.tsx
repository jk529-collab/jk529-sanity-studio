import {
  Component,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ChangeEvent,
  type MouseEvent,
  type ReactNode,
} from 'react'
import {createPortal} from 'react-dom'
import {useClient, useDocumentOperation} from 'sanity'
import type {SanityClient} from '@sanity/client'
import {createPreviewSecret} from '@sanity/preview-url-secret/create-secret'
import {
  urlSearchParamPreviewPathname,
  urlSearchParamPreviewPerspective,
  urlSearchParamPreviewSecret,
} from '@sanity/preview-url-secret/constants'
import type {UserViewComponent} from 'sanity/structure'
import './canvas-layout.css'
import {canvasStyleToCss} from './canvas-style'
import {BUYFORYOUS_BLOCK_REGISTRY, BUYFORYOUS_PALETTE} from './buyforyous/buyforyousBlockRegistry'
import {
  buyforyousBlockSubtitle,
  buyforyousLegacyBlockHint,
  extendBuyforyousPreset,
  isBuyforyousDedicatedType,
  renderBuyforyousBlock,
  type BuyforyousCanvasCtx,
} from './buyforyous/buyforyousCanvasBlocks'

export type DisplayStyle = {
  textAlign?: 'left' | 'center' | 'right'
  textColor?: string
  backgroundColor?: string
  highlightColor?: string
  padding?: string
  margin?: string
  borderRadius?: string
  borderWidth?: string
  borderStyle?: string
  borderColor?: string
  border?: string
  opacity?: string
  fontSize?: string
  fontWeight?: string
  lineHeight?: string
  letterSpacing?: string
  fontStyle?: string
  textDecoration?: string
}

export type ElementStyleEntry = {_key?: string; target: string; style?: DisplayStyle}

export type ImageValue = {
  _type?: 'image'
  asset?: {_type?: 'reference'; _ref?: string}
  alt?: string
  url?: string
}

export type HeroButton = {
  _key: string
  label?: string
  url?: string
}

export type LifeCard = {
  _key: string
  title?: string
  tag?: string
  tagTone?: 'warm' | 'calm' | 'focus'
  actionLabel?: string
  actionUrl?: string
  description?: string
  desc?: string
  icon?: string
  image?: ImageValue
}

export type ColumnContentKind = 'empty' | 'text' | 'image' | 'richText'

export type DesignItem = {
  _key: string
  title?: string
  body?: string
  label?: string
  url?: string
  ratio?: number
  blocks?: CanvasBlock[]
  displayStyle?: DisplayStyle
  contentKind?: ColumnContentKind
  text?: string
  textStructure?: CanvasBlock['textStructure']
  image?: ImageValue
}

export type CanvasBlock = {
  _key: string
  _type: string
  heading?: string
  intro?: string
  summary?: string
  eyebrow?: string
  ctaLabel?: string
  ctaUrl?: string
  buttons?: HeroButton[]
  caption?: string
  body?: string | unknown[]
  text?: string
  textStructure?: 'paragraph' | 'blockquote' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'
  headingStructure?: CanvasBlock['textStructure']
  introStructure?: CanvasBlock['textStructure']
  designKind?: string
  items?: any[]
  columnLayout?: string
  columnRatios?: number[]
  columnCount?: number
  label?: string
  url?: string
  overrideSummary?: string
  layout?: string
  cards?: LifeCard[]
  images?: ImageValue[]
  stories?: Array<Record<string, unknown> & {_key?: string}>
  tags?: Array<Record<string, unknown> & {_key?: string}>
  fields?: Array<Record<string, unknown> & {_key?: string}>
  guideScenes?: Array<Record<string, unknown> & {_key?: string}>
  guideBranches?: Array<Record<string, unknown> & {_key?: string}>
  products?: Array<Record<string, unknown> & {_key?: string}>
  content?: CanvasBlock[]
  studioLabel?: string
  showLabelOnSite?: boolean
  columnsDesktop?: number
  title?: string
  subtitle?: string
  primaryLabel?: string
  secondaryLabel?: string
  actionLabel?: string
  footnote?: string
  columns?: Array<Record<string, unknown>>
  displayStyle?: DisplayStyle
  elementStyles?: ElementStyleEntry[]
  background?: string
  image?: ImageValue
}

/** section = 整塊外殼；element = 標題／段落／按鈕等獨立目標 */
export type CanvasSelection = {
  blockKey: string
  scope: 'section' | 'element'
  target?: string
  label: string
}

export type CanvasState = {
  blocks: CanvasBlock[]
  selection: CanvasSelection | null
  fieldName: 'sections' | 'body' | 'content' | 'pageBuilder'
}

export type CanvasAction =
  | {type: 'hydrate'; blocks: CanvasBlock[]; fieldName: CanvasState['fieldName']}
  | {type: 'select'; selection: CanvasSelection}
  | {type: 'add'; block: CanvasBlock}
  | {type: 'remove'; key: string}
  | {type: 'reorder'; from: number; to: number}
  | {type: 'update'; key: string; changes: Partial<CanvasBlock>}
  | {type: 'styleSection'; key: string; style: Partial<DisplayStyle>}
  | {type: 'styleElement'; key: string; target: string; style: Partial<DisplayStyle>}

const BLOCK_PALETTE: Array<{type: string; label: string; sub: string; icon: string; badge?: string}> = [
  {type: 'textBlock', label: '文字', sub: 'textBlock · 畫布選 H1–H6／引文', icon: '文字'},
  {type: 'heroSection', label: 'HERO', sub: 'heroSection · 可多按鈕', icon: '✦'},
  {type: 'richTextSection', label: '圖文', sub: 'richTextSection', icon: 'T'},
  {type: 'imageSection', label: '圖片／圖庫', sub: 'imageSection', icon: '🖼'},
  {type: 'productCalloutSection', label: '商品卡', sub: 'productCalloutSection', icon: '👜'},
  {type: 'callToActionSection', label: 'CTA', sub: 'callToActionSection', icon: '📣'},
  {type: 'lifeProposal', label: '五大生活提案', sub: 'lifeProposal', icon: '🍃', badge: 'NEW'},
  ...BUYFORYOUS_PALETTE,
]

export const TEXT_STRUCTURE_OPTIONS: Array<{value: NonNullable<CanvasBlock['textStructure']>; label: string}> = [
  {value: 'paragraph', label: '段落 Paragraph'},
  {value: 'blockquote', label: '引文 Blockquote'},
  {value: 'h1', label: '標題 H1'},
  {value: 'h2', label: '標題 H2'},
  {value: 'h3', label: '標題 H3'},
  {value: 'h4', label: '標題 H4'},
  {value: 'h5', label: '標題 H5'},
  {value: 'h6', label: '標題 H6'},
]

export const DESIGN_CATALOG: Array<{kind: string; label: string; icon: string}> = [
  {kind: 'accordion', label: '開關式內容', icon: '☰'},
  {kind: 'buttonGroup', label: '按鈕組', icon: '▣'},
  {kind: 'multiColumn', label: '多重欄位', icon: '|||'},
  {kind: 'row', label: '橫列排列', icon: '═'},
  {kind: 'column', label: '直行排列', icon: '║'},
  {kind: 'gridDisplay', label: '格狀顯示', icon: '⊞'},
  {kind: 'separator', label: '分隔符號', icon: '—'},
  {kind: 'tabs', label: '選項卡', icon: '▤'},
  {kind: 'toc', label: '目錄', icon: '≡'},
  {kind: 'gridLayout', label: '格狀版面', icon: '▦'},
]

export const PREVIEW_ORIGIN = 'https://info.jk529.com.tw'

export const COLUMN_LAYOUTS: Array<{id: string; label: string; ratios: number[]; cols: number[]}> = [
  {id: '100', label: '100', ratios: [1], cols: [100]},
  {id: '50-50', label: '50 / 50', ratios: [1, 1], cols: [50, 50]},
  {id: '33-66', label: '33 / 66', ratios: [1, 2], cols: [33, 66]},
  {id: '66-33', label: '66 / 33', ratios: [2, 1], cols: [66, 33]},
  {id: '33-33-33', label: '33 / 33 / 33', ratios: [1, 1, 1], cols: [33, 33, 33]},
  {id: '25-50-25', label: '25 / 50 / 25', ratios: [1, 2, 1], cols: [25, 50, 25]},
]

export const COLUMN_CONTENT_OPTIONS: Array<{kind: ColumnContentKind; label: string}> = [
  {kind: 'text', label: '文字'},
  {kind: 'image', label: '圖片'},
  {kind: 'richText', label: '圖文'},
]

const FONT_SIZES = ['14px', '16px', '18px', '20px', '24px', '28px', '36px']
const PICKER_SWATCHES = [
  '#000000', '#993300', '#333300', '#003300', '#003366', '#000080', '#333399', '#333333',
  '#800000', '#ff6600', '#808000', '#008000', '#008080', '#0000ff', '#666699', '#808080',
  '#ff0000', '#ff9900', '#99cc00', '#339966', '#33cccc', '#3366ff', '#800080', '#969696',
  '#ff00ff', '#ffcc00', '#ffff00', '#00ff00', '#00ffff', '#00ccff', '#993366', '#c0c0c0',
  '#ff99cc', '#ffcc99', '#ffff99', '#ccffcc', '#ccffff', '#99ccff', '#cc99ff', '#ffffff',
]
const DEFAULT_HERO_BG =
  'https://images.unsplash.com/photo-1505693416386-ac5ceff675f9?q=80&w=1200'

export function designLabel(kind?: string) {
  return DESIGN_CATALOG.find((item) => item.kind === kind)?.label || kind || '設計元件'
}

export function designIcon(kind?: string) {
  return DESIGN_CATALOG.find((item) => item.kind === kind)?.icon || '◇'
}

export const createKey = () => Math.random().toString(36).slice(2, 8)

export function resolveSectionsField(doc: Record<string, unknown> | undefined): CanvasState['fieldName'] {
  if (doc?.pageBuilder) return 'pageBuilder'
  if (doc?.sections) return 'sections'
  if (doc?.body) return 'body'
  if (doc?.content) return 'content'
  return 'sections'
}

export function styleTargetKey(target: string) {
  return target
}

export function getElementStyle(block: CanvasBlock | undefined, target: string | undefined): DisplayStyle {
  if (!block || !target) return {}
  const blockStyle = block.displayStyle || {}
  const elementStyle = block.elementStyles?.find((entry) => entry.target === target)?.style || {}
  return {
    textAlign: elementStyle.textAlign ?? blockStyle.textAlign,
    textColor: elementStyle.textColor ?? blockStyle.textColor,
    fontSize: elementStyle.fontSize ?? blockStyle.fontSize,
    fontWeight: elementStyle.fontWeight ?? blockStyle.fontWeight,
    lineHeight: elementStyle.lineHeight ?? blockStyle.lineHeight,
    letterSpacing: elementStyle.letterSpacing ?? blockStyle.letterSpacing,
    fontStyle: elementStyle.fontStyle ?? blockStyle.fontStyle,
    textDecoration: elementStyle.textDecoration ?? blockStyle.textDecoration,
    backgroundColor: elementStyle.backgroundColor,
    padding: elementStyle.padding,
    margin: elementStyle.margin,
    border: elementStyle.border,
    borderColor: elementStyle.borderColor,
    borderStyle: elementStyle.borderStyle,
    borderWidth: elementStyle.borderWidth,
    borderRadius: elementStyle.borderRadius,
    opacity: elementStyle.opacity,
  }
}

export function upsertElementStyle(
  entries: ElementStyleEntry[] | undefined,
  target: string,
  stylePatch: Partial<DisplayStyle>,
): ElementStyleEntry[] {
  const list = [...(entries || [])]
  const index = list.findIndex((entry) => entry.target === target)
  if (index >= 0) {
    list[index] = {
      ...list[index],
      style: {...list[index].style, ...stylePatch},
    }
    return list
  }
  return [...list, {_key: createKey(), target, style: {...stylePatch}}]
}

export function elementCss(style: DisplayStyle | undefined): CSSProperties {
  return canvasStyleToCss(style)
}

function TextStructureBar({
  id,
  label,
  value,
  testId,
  onChange,
}: {
  id: string
  label: string
  value: NonNullable<CanvasBlock['textStructure']>
  testId?: string
  onChange: (next: NonNullable<CanvasBlock['textStructure']>) => void
}) {
  return (
    <div className="text-structure-bar" onClick={(event) => event.stopPropagation()}>
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        className="text-structure-select"
        data-testid={testId}
        value={value}
        onChange={(event) =>
          onChange(event.target.value as NonNullable<CanvasBlock['textStructure']>)
        }
      >
        {TEXT_STRUCTURE_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  )
}

function OpacityControl({
  value,
  onChange,
}: {
  value?: string
  onChange: (opacity: string) => void
}) {
  const current = value || '100%'
  return (
    <div className="editor-group" data-testid="opacity-control">
      <div className="group-label">
        OPACITY <span>{current}</span>
      </div>
      <input
        type="range"
        min={0}
        max={100}
        value={parseInt(current, 10)}
        data-testid="opacity-range"
        onChange={(event) => onChange(`${event.target.value}%`)}
      />
    </div>
  )
}

function CanvasImmersiveChrome({
  onPreview,
  onExit,
  previewTitle,
  previewOpening,
}: {
  onPreview: () => void | Promise<void>
  onExit: () => void
  previewTitle?: string
  previewOpening?: boolean
}) {
  if (typeof document === 'undefined') return null

  return createPortal(
    <div className="canvas-immersive-portal" data-testid="canvas-immersive-chrome">
      <div className="canvas-immersive-portal-inner">
        <span className="canvas-immersive-label">JK529 畫布 · 全螢幕</span>
        <div className="canvas-immersive-actions">
          <button
            type="button"
            className="canvas-chrome-btn is-preview-primary"
            data-testid="canvas-preview-immersive"
            disabled={previewOpening}
            title={previewTitle || '在新分頁預覽正式站草稿'}
            onClick={() => void onPreview()}
          >
            {previewOpening ? '↗ 預覽中…' : '↗ 預覽前台'}
          </button>
          <button
            type="button"
            className="canvas-chrome-btn is-exit"
            data-testid="canvas-fullscreen-exit"
            onClick={onExit}
          >
            ✕ 退出全螢幕
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

export function resolveHeroButtons(block: CanvasBlock): HeroButton[] {
  if (Array.isArray(block.buttons) && block.buttons.length > 0) {
    return block.buttons.map((btn, index) => ({
      ...btn,
      _key: btn._key || `hero_btn_${index}`,
    }))
  }
  if (block.ctaLabel) {
    return [{_key: 'legacy_cta', label: block.ctaLabel, url: block.ctaUrl}]
  }
  return []
}

export function resolveGalleryImages(block: CanvasBlock): ImageValue[] {
  if (Array.isArray(block.images) && block.images.length > 0) return block.images
  if (block.image?.url || block.image?.asset?._ref) return [block.image]
  return []
}

export function createLifeCard(partial?: Partial<LifeCard>): LifeCard {
  return {
    _key: createKey(),
    title: '新提案',
    tag: '提案',
    icon: '🍃',
    description: '點此編輯提案說明。',
    actionLabel: '看看這個提案',
    ...partial,
  }
}

export function createHeroButton(partial?: Partial<HeroButton>): HeroButton {
  return {_key: createKey(), label: '探索系列', url: '', ...partial}
}

export type Rgb = {r: number; g: number; b: number}
export type Hsv = {h: number; s: number; v: number}

export function normalizeHex(input?: string, fallback = '#111827'): string {
  if (!input) return fallback
  const raw = input.trim()
  if (/^#[0-9A-Fa-f]{6}$/.test(raw)) return raw.toLowerCase()
  if (/^#[0-9A-Fa-f]{3}$/.test(raw)) {
    return `#${raw[1]}${raw[1]}${raw[2]}${raw[2]}${raw[3]}${raw[3]}`.toLowerCase()
  }
  return fallback
}

export function hexToRgb(hex: string): Rgb {
  const value = normalizeHex(hex)
  return {
    r: parseInt(value.slice(1, 3), 16),
    g: parseInt(value.slice(3, 5), 16),
    b: parseInt(value.slice(5, 7), 16),
  }
}

export function rgbToHex({r, g, b}: Rgb): string {
  const clamp = (channel: number) => Math.max(0, Math.min(255, Math.round(channel)))
  return `#${[clamp(r), clamp(g), clamp(b)].map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

export function rgbToHsv({r, g, b}: Rgb): Hsv {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const delta = max - min
  let h = 0
  if (delta !== 0) {
    if (max === rn) h = ((gn - bn) / delta) % 6
    else if (max === gn) h = (bn - rn) / delta + 2
    else h = (rn - gn) / delta + 4
    h *= 60
    if (h < 0) h += 360
  }
  const s = max === 0 ? 0 : (delta / max) * 100
  return {h: Math.round(h), s: Math.round(s), v: Math.round(max * 100)}
}

export function hsvToRgb({h, s, v}: Hsv): Rgb {
  const sn = Math.max(0, Math.min(100, s)) / 100
  const vn = Math.max(0, Math.min(100, v)) / 100
  const c = vn * sn
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = vn - c
  let rp = 0
  let gp = 0
  let bp = 0
  if (h < 60) [rp, gp, bp] = [c, x, 0]
  else if (h < 120) [rp, gp, bp] = [x, c, 0]
  else if (h < 180) [rp, gp, bp] = [0, c, x]
  else if (h < 240) [rp, gp, bp] = [0, x, c]
  else if (h < 300) [rp, gp, bp] = [x, 0, c]
  else [rp, gp, bp] = [c, 0, x]
  return {
    r: Math.round((rp + m) * 255),
    g: Math.round((gp + m) * 255),
    b: Math.round((bp + m) * 255),
  }
}

function usePointerDrag(onMove: (clientX: number, clientY: number) => void) {
  return (event: MouseEvent<HTMLElement>) => {
    event.preventDefault()
    event.stopPropagation()
    const move = (ev: globalThis.MouseEvent) => onMove(ev.clientX, ev.clientY)
    const up = () => {
      window.removeEventListener('mousemove', move)
      window.removeEventListener('mouseup', up)
    }
    onMove(event.clientX, event.clientY)
    window.addEventListener('mousemove', move)
    window.addEventListener('mouseup', up)
  }
}

function ColorPickerPanel({
  value,
  onChange,
  title = '選色器',
}: {
  value?: string
  onChange: (hex: string) => void
  title?: string
}) {
  const [expanded, setExpanded] = useState(false)
  const [alpha, setAlpha] = useState(255)
  const hueRef = useRef<HTMLDivElement>(null)
  const svRef = useRef<HTMLDivElement>(null)
  const hex = normalizeHex(value)
  const rgb = hexToRgb(hex)
  const hsv = rgbToHsv(rgb)

  const applyHex = (next: string) => onChange(normalizeHex(next, hex))
  const applyRgb = (patch: Partial<Rgb>) => onChange(rgbToHex({...rgb, ...patch}))
  const applyHsv = (patch: Partial<Hsv>) => onChange(rgbToHex(hsvToRgb({...hsv, ...patch})))

  const pickHueAt = (clientX: number, clientY: number) => {
    const element = hueRef.current
    if (!element) return
    const rect = element.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    const angle = Math.atan2(clientY - cy, clientX - cx)
    const h = Math.round(((angle * 180) / Math.PI + 360) % 360)
    applyHsv({h})
  }

  const pickSvAt = (clientX: number, clientY: number) => {
    const element = svRef.current
    if (!element) return
    const rect = element.getBoundingClientRect()
    const s = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100))
    const v = Math.max(0, Math.min(100, (1 - (clientY - rect.top) / rect.height) * 100))
    applyHsv({s: Math.round(s), v: Math.round(v)})
  }

  const onHueDrag = usePointerDrag(pickHueAt)
  const onSvDrag = usePointerDrag(pickSvAt)

  return (
    <div
      className={`color-picker-panel ${expanded ? 'is-expanded' : 'is-collapsed'}`}
      data-testid="color-picker-panel"
    >
      {!expanded ? (
        <button
          type="button"
          className="color-picker-collapsed-trigger"
          data-testid="color-picker-trigger"
          onClick={() => setExpanded(true)}
        >
          <span className="color-preview-swatch" style={{backgroundColor: hex}} aria-hidden />
          <span className="color-picker-title">{title}</span>
          <span className="color-picker-expand-hint">▸</span>
        </button>
      ) : (
        <>
          <div className="color-picker-header">
            <span className="color-picker-title">{title}</span>
            <button
              type="button"
              className="color-picker-toggle"
              data-testid="color-picker-toggle"
              onClick={() => setExpanded(false)}
            >
              {'<< 較少'}
            </button>
          </div>

          <div className="color-picker-preview-row">
            <div className="color-preview-stack" aria-hidden>
              <div className="color-preview-front" style={{backgroundColor: hex}} />
              <div className="color-preview-back" />
            </div>
            <label className="color-hex-field">
              <span>Hex</span>
              <input
                className="color-hex-input"
                data-testid="color-hex-input"
                value={hex.replace('#', '').toUpperCase()}
                onChange={(event) => applyHex(`#${event.target.value}`)}
              />
            </label>
          </div>

          <div className="color-picker-advanced">
            <div className="color-picker-visual">
              <div
                ref={hueRef}
                className="color-hue-wheel"
                data-testid="color-hue-wheel"
                onMouseDown={onHueDrag}
                role="presentation"
              >
                <div
                  className="color-hue-marker"
                  style={{transform: `rotate(${hsv.h}deg) translateY(-46px)`}}
                />
              </div>
              <div
                ref={svRef}
                className="color-sv-square"
                data-testid="color-sv-square"
                style={{backgroundColor: `hsl(${hsv.h}, 100%, 50%)`}}
                onMouseDown={onSvDrag}
                role="presentation"
              >
                <div
                  className="color-sv-marker"
                  style={{left: `${hsv.s}%`, top: `${100 - hsv.v}%`}}
                />
              </div>
              <div className="color-swatch-grid">
                {PICKER_SWATCHES.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    className={`color-swatch-btn ${hex === swatch ? 'active' : ''}`}
                    style={{backgroundColor: swatch, border: swatch === '#ffffff' ? '1px solid #cbd5e1' : undefined}}
                    onClick={() => applyHex(swatch)}
                  />
                ))}
              </div>
            </div>
            <div className="color-picker-controls">
              {(['r', 'g', 'b'] as const).map((channel) => (
                <label key={channel} className="color-channel-row">
                  <span>{channel.toUpperCase()}</span>
                  <input
                    type="range"
                    min={0}
                    max={255}
                    value={rgb[channel]}
                    onChange={(event) => applyRgb({[channel]: Number(event.target.value)})}
                  />
                  <input
                    type="number"
                    min={0}
                    max={255}
                    value={rgb[channel]}
                    onChange={(event) => applyRgb({[channel]: Number(event.target.value)})}
                  />
                </label>
              ))}
              {(['h', 's', 'v'] as const).map((channel) => (
                <label key={`hsv-${channel}`} className="color-channel-row">
                  <span>{channel.toUpperCase()}</span>
                  <input
                    type="range"
                    min={0}
                    max={channel === 'h' ? 360 : 100}
                    value={hsv[channel]}
                    onChange={(event) => applyHsv({[channel]: Number(event.target.value)})}
                  />
                  <input
                    type="number"
                    min={0}
                    max={channel === 'h' ? 360 : 100}
                    value={hsv[channel]}
                    onChange={(event) => applyHsv({[channel]: Number(event.target.value)})}
                  />
                </label>
              ))}
              <label className="color-channel-row">
                <span>A</span>
                <input
                  type="range"
                  min={0}
                  max={255}
                  value={alpha}
                  onChange={(event) => setAlpha(Number(event.target.value))}
                />
                <input
                  type="number"
                  min={0}
                  max={255}
                  value={alpha}
                  onChange={(event) => setAlpha(Number(event.target.value))}
                />
              </label>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

function plainBodyFromBlocks(body: unknown): string {
  if (typeof body === 'string') return body
  if (!Array.isArray(body)) return ''
  return body
    .map((block: any) => {
      if (block?._type !== 'block') return ''
      return (block.children || []).map((child: any) => child?.text || '').join('')
    })
    .filter(Boolean)
    .join('\n')
}

function bodyBlocksFromPlain(text: string) {
  return [
    {
      _type: 'block',
      _key: createKey(),
      style: 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: createKey(), text, marks: []}],
    },
  ]
}

export function createBlockPreset(type: string): CanvasBlock {
  const base: CanvasBlock = {
    _key: `blk_${createKey()}`,
    _type: type,
    displayStyle: {
      backgroundColor: '#ffffff',
      padding: type === 'heroSection' ? '0px' : '48px',
      borderRadius: type === 'heroSection' ? '32px' : type === 'lifeProposal' ? '24px' : '16px',
      opacity: '100%',
      borderWidth: type === 'heroSection' ? '0px' : '1px',
      borderStyle: 'solid',
      borderColor: '#e5e7eb',
    },
    elementStyles: [],
  }

  if (type === 'heroSection') {
    return {
      ...base,
      heading: '編輯生活的節奏',
      intro: 'JK529 V2 Circular Canvas — 直接在畫布上編輯內容',
      summary: 'JK529 V2 Circular Canvas — 直接在畫布上編輯內容',
      buttons: [createHeroButton({label: '探索系列', url: 'https://info.jk529.com.tw'})],
      headingStructure: 'h1',
      introStructure: 'paragraph',
      image: {url: DEFAULT_HERO_BG, alt: 'HERO 主視覺'},
      background: DEFAULT_HERO_BG,
    }
  }

  if (type === 'lifeProposal') {
    return {
      ...base,
      heading: '五大生活提案',
      intro: '為忙碌日常，挑出真正貼合的選擇',
      cards: [
        {
          _key: createKey(),
          title: '早晨的餘裕',
          tag: '提案 01',
          description: '留一點時間給自己，再開始一天。',
          icon: '🍃',
        },
        {
          _key: createKey(),
          title: '夜間修復',
          tag: '提案 02',
          description: '收斂節奏，為明天蓄力。',
          icon: '🌙',
        },
      ],
    }
  }

  if (type === 'richTextSection') {
    const intro = '在這裡編寫圖文段落。點選標題或段落後，右側只會改該目標的字級、顏色、行高與粗體。'
    return {
      ...base,
      heading: '素材與日常對話',
      intro,
      body: bodyBlocksFromPlain(intro),
      image: {url: '', alt: '圖文配圖'},
    }
  }

  if (type === 'callToActionSection') {
    return {
      ...base,
      heading: '立即諮詢方案',
      intro: '留下需求，我們協助你規劃下一步。',
      summary: '留下需求，我們協助你規劃下一步。',
      label: '免費諮詢',
      ctaLabel: '免費諮詢',
      url: 'https://info.jk529.com.tw',
    }
  }

  if (type === 'imageSection') {
    return {
      ...base,
      caption: '光影紀錄',
      intro: '上傳圖片後可在畫布預覽，並編輯說明文字。',
      layout: 'content',
      images: [],
      image: {url: '', alt: '圖庫圖片'},
    }
  }

  if (type === 'productCalloutSection') {
    return {
      ...base,
      heading: '精選商品',
      overrideSummary: '從材質到細節，挑選適合日常的作品。',
      label: '查看商品',
      image: {url: '', alt: '商品圖'},
    }
  }

  if (type === 'textBlock') {
    return {
      ...base,
      textStructure: 'paragraph',
      text: '點此編輯文字。可在畫布上方下拉選擇段落或 H1–H6。',
      displayStyle: {...base.displayStyle, padding: '24px'},
    }
  }

  if (type.startsWith('designBlock:')) {
    return createDesignPreset(type.replace('designBlock:', ''))
  }

  if (type === 'designBlock') {
    return createDesignPreset('accordion')
  }

  const buyforyousPreset = extendBuyforyousPreset(type, createKey)
  if (buyforyousPreset) {
    return {...base, ...buyforyousPreset} as CanvasBlock
  }

  return {...base, heading: BLOCK_PALETTE.find((item) => item.type === type)?.label || type, intro: '點擊畫布文字即可直接編輯'}
}

export function createDesignPreset(kind: string): CanvasBlock {
  const meta = DESIGN_CATALOG.find((item) => item.kind === kind) || DESIGN_CATALOG[0]
  const base: CanvasBlock = {
    _key: `blk_${createKey()}`,
    _type: 'designBlock',
    designKind: meta.kind,
    heading: meta.label,
    intro: `${meta.label}元件 — 可在畫布直接編輯項目內容`,
    columnCount: meta.kind === 'multiColumn' || meta.kind === 'gridDisplay' || meta.kind === 'gridLayout' ? 3 : 1,
    displayStyle: {
      backgroundColor: '#ffffff',
      padding: '24px',
      borderRadius: '16px',
      opacity: '100%',
      borderWidth: '1px',
      borderStyle: 'solid',
      borderColor: '#e5e7eb',
    },
    elementStyles: [],
    items: [],
  }

  if (meta.kind === 'separator') {
    return {...base, heading: '分隔符號', intro: '', items: []}
  }

  if (meta.kind === 'multiColumn') {
    return {
      ...base,
      heading: 'Columns',
      intro: 'Divide into columns. Select a layout:',
      items: [],
      columnLayout: undefined,
      columnRatios: undefined,
      columnCount: 0,
    }
  }

  if (meta.kind === 'buttonGroup') {
    return {
      ...base,
      items: [
        {_key: createKey(), title: '主要行動', label: '立即開始', url: '#'},
        {_key: createKey(), title: '次要行動', label: '了解更多', url: '#'},
      ],
    }
  }

  if (meta.kind === 'accordion' || meta.kind === 'tabs' || meta.kind === 'toc') {
    return {
      ...base,
      items: [
        {_key: createKey(), title: '項目一', body: '可展開或切換的內容說明。'},
        {_key: createKey(), title: '項目二', body: '第二段內容，點選後可在畫布編輯。'},
        {_key: createKey(), title: '項目三', body: '第三段內容。'},
      ],
    }
  }

  return {
    ...base,
    items: [
      {_key: createKey(), title: '欄位 A', body: '內容區塊 A'},
      {_key: createKey(), title: '欄位 B', body: '內容區塊 B'},
      {_key: createKey(), title: '欄位 C', body: '內容區塊 C'},
    ],
  }
}

export function canvasReducer(state: CanvasState, action: CanvasAction): CanvasState {
  switch (action.type) {
    case 'hydrate': {
      const blocks = action.blocks
      const selection =
        state.selection && blocks.some((block) => block._key === state.selection?.blockKey)
          ? state.selection
          : blocks[0]
            ? {blockKey: blocks[0]._key, scope: 'section' as const, label: blockLabel(blocks[0]._type, blocks[0])}
            : null
      return {blocks, selection, fieldName: action.fieldName}
    }
    case 'select':
      return {...state, selection: action.selection}
    case 'add': {
      const selectedIndex = state.blocks.findIndex((block) => block._key === state.selection?.blockKey)
      const insertAt = selectedIndex >= 0 ? selectedIndex + 1 : 0
      const blocks = [
        ...state.blocks.slice(0, insertAt),
        action.block,
        ...state.blocks.slice(insertAt),
      ]
      return {
        ...state,
        blocks,
        selection: {
          blockKey: action.block._key,
          scope: 'section',
          label: blockLabel(action.block._type, action.block),
        },
      }
    }
    case 'remove': {
      const blocks = state.blocks.filter((block) => block._key !== action.key)
      const selection =
        state.selection?.blockKey === action.key
          ? blocks[0]
            ? {blockKey: blocks[0]._key, scope: 'section' as const, label: blockLabel(blocks[0]._type, blocks[0])}
            : null
          : state.selection
      return {...state, blocks, selection}
    }
    case 'reorder': {
      if (
        action.from < 0 ||
        action.to < 0 ||
        action.from >= state.blocks.length ||
        action.to >= state.blocks.length ||
        action.from === action.to
      ) {
        return state
      }
      const blocks = [...state.blocks]
      const [moved] = blocks.splice(action.from, 1)
      blocks.splice(action.to, 0, moved)
      return {
        ...state,
        blocks,
        selection: {
          blockKey: moved._key,
          scope: 'section',
          label: blockLabel(moved._type, moved),
        },
      }
    }
    case 'update':
      return {
        ...state,
        blocks: state.blocks.map((block) =>
          block._key === action.key ? ({...block, ...action.changes} as CanvasBlock) : block,
        ),
      }
    case 'styleSection':
      return {
        ...state,
        blocks: state.blocks.map((block) =>
          block._key === action.key
            ? {...block, displayStyle: {...block.displayStyle, ...action.style}}
            : block,
        ),
      }
    case 'styleElement':
      return {
        ...state,
        blocks: state.blocks.map((block) =>
          block._key === action.key
            ? {
                ...block,
                elementStyles: upsertElementStyle(block.elementStyles, action.target, action.style),
              }
            : block,
        ),
      }
    default:
      return state
  }
}

export function blockLabel(type: string, block?: CanvasBlock) {
  if (type === 'designBlock') return designLabel(block?.designKind)
  if (type === 'textBlock') {
    const structure = TEXT_STRUCTURE_OPTIONS.find((item) => item.value === block?.textStructure)
    return structure ? `文字 · ${structure.label}` : '文字'
  }
  const buyforyous = BUYFORYOUS_BLOCK_REGISTRY[type]
  if (buyforyous) {
    const sub = buyforyousBlockSubtitle(type, block)
    return sub ? `${buyforyous.label} · ${sub}` : buyforyous.label
  }
  return BLOCK_PALETTE.find((item) => item.type === type)?.label || type
}

export function blockIcon(type: string, block?: CanvasBlock) {
  if (type === 'designBlock') return designIcon(block?.designKind)
  const buyforyous = BUYFORYOUS_BLOCK_REGISTRY[type]
  if (buyforyous) return buyforyous.icon
  return BLOCK_PALETTE.find((item) => item.type === type)?.icon || '◇'
}

function normalizeBlocks(raw: unknown): CanvasBlock[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((item): item is Record<string, unknown> => !!item && typeof item === 'object')
    .map((item, index) => {
      const block = item as CanvasBlock
      const intro =
        block.intro ||
        block.summary ||
        block.overrideSummary ||
        (typeof block.body === 'string' ? block.body : plainBodyFromBlocks(block.body))
      return {
        ...block,
        _key: typeof item._key === 'string' && item._key ? item._key : `blk_stable_${index}`,
        _type: typeof item._type === 'string' ? item._type : 'richTextSection',
        intro,
        elementStyles: Array.isArray(block.elementStyles) ? block.elementStyles : [],
        images: Array.isArray(block.images) ? block.images : undefined,
        buttons: Array.isArray(block.buttons)
          ? block.buttons.map((btn, btnIndex) => ({
              ...btn,
              _key: btn._key || `btn_${index}_${btnIndex}`,
            }))
          : undefined,
        cards: Array.isArray(block.cards)
          ? block.cards.map((card, cardIndex) => ({
              ...card,
              _key: card._key || `card_${index}_${cardIndex}`,
            }))
          : block.cards,
        items: Array.isArray(block.items)
          ? block.items.map((entry, itemIndex) => {
              // lifePrinciples stores plain strings — do not object-spread them
              if (typeof entry === 'string') return entry
              if (!entry || typeof entry !== 'object') return entry
              return {
                ...entry,
                _key: (entry as {_key?: string})._key || `item_${index}_${itemIndex}`,
              }
            })
          : block.items,
        stories: Array.isArray(block.stories)
          ? block.stories.map((story, storyIndex) => ({
              ...story,
              _key: story._key || `story_${index}_${storyIndex}`,
              _type: (story as {_type?: string})._type || 'lifeStoryItem',
            }))
          : block.stories,
        guideScenes: Array.isArray(block.guideScenes)
          ? block.guideScenes.map((scene, sceneIndex) => ({
              ...scene,
              _key: scene._key || `scene_${index}_${sceneIndex}`,
              _type: (scene as {_type?: string})._type || 'guideScene',
            }))
          : block.guideScenes,
        guideBranches: Array.isArray(block.guideBranches)
          ? block.guideBranches.map((branch, branchIndex) => ({
              ...branch,
              _key: branch._key || `branch_${index}_${branchIndex}`,
              _type: (branch as {_type?: string})._type || 'guideBranch',
            }))
          : block.guideBranches,
        columnRatios: Array.isArray(block.columnRatios) ? block.columnRatios : undefined,
      }
    })
}

export function safeBlocksSignature(value: unknown): string {
  try {
    return JSON.stringify(value ?? [])
  } catch {
    return '[]'
  }
}

/** Only scroll the center canvas pane — never window/Sanity ancestors (avoids studio black screen). */
export function scrollBlockIntoCenter(container: HTMLElement | null, blockKey: string) {
  if (!container) return
  const target = container.querySelector(`[data-testid="canvas-section-${blockKey}"]`) as HTMLElement | null
  if (!target) return
  const cRect = container.getBoundingClientRect()
  const tRect = target.getBoundingClientRect()
  const offset = tRect.top - cRect.top - cRect.height / 2 + tRect.height / 2
  container.scrollTo({top: Math.max(0, container.scrollTop + offset), behavior: 'smooth'})
}

function sectionPaperStyle(block: CanvasBlock): CSSProperties {
  const style = block.displayStyle || {}
  return {
    ...canvasStyleToCss(style),
    backgroundColor: style.backgroundColor || '#ffffff',
    padding: block._type === 'heroSection' ? undefined : style.padding || '48px',
    margin: style.margin || undefined,
    borderRadius: style.borderRadius || '16px',
    opacity: canvasStyleToCss(style).opacity ?? '1',
    borderWidth: style.borderWidth || (style.border ? undefined : block._type === 'heroSection' ? '0' : '1px'),
    borderStyle: (style.borderStyle as CSSProperties['borderStyle']) || (style.border ? undefined : 'solid'),
    borderColor: style.borderColor || (style.border ? undefined : '#e5e7eb'),
  }
}

function columnCellStyle(style?: DisplayStyle): CSSProperties {
  return canvasStyleToCss(style)
}

function imageUrl(image?: ImageValue, fallback = '') {
  return image?.url || fallback
}

function applyDomStyle(el: HTMLElement, style?: CSSProperties) {
  el.removeAttribute('style')
  if (!style) return
  Object.assign(el.style, style)
}

function blurCanvasEditors() {
  const active = window.document.activeElement
  if (active instanceof HTMLElement) active.blur()
  window.getSelection()?.removeAllRanges()
}

function ContentEditableField({
  value,
  className,
  style,
  selected,
  placeholder,
  testId,
  onSelect,
  onCommit,
}: {
  value: string
  className?: string
  style?: CSSProperties
  selected?: boolean
  placeholder?: string
  testId?: string
  onSelect?: () => void
  onCommit: (next: string) => void
}) {
  const hostRef = useRef<HTMLDivElement>(null)
  const editorRef = useRef<HTMLDivElement | null>(null)
  const lastValueRef = useRef(value)
  const onCommitRef = useRef(onCommit)
  const onSelectRef = useRef(onSelect)
  onCommitRef.current = onCommit
  onSelectRef.current = onSelect

  useLayoutEffect(() => {
    const host = hostRef.current
    if (!host) return
    const el = window.document.createElement('div')
    el.contentEditable = 'true'
    el.setAttribute('data-canvas-editable', 'true')
    el.spellcheck = false
    const onClick = (event: Event) => {
      event.stopPropagation()
      onSelectRef.current?.()
    }
    const onFocus = () => onSelectRef.current?.()
    const onBlur = () => {
      if (!el.isConnected) return
      const next = (el.innerText || '').trim()
      if (next !== (lastValueRef.current || '').trim()) {
        lastValueRef.current = next
        onCommitRef.current(next)
      }
    }
    el.addEventListener('click', onClick)
    el.addEventListener('focus', onFocus)
    el.addEventListener('blur', onBlur)
    host.appendChild(el)
    editorRef.current = el
    return () => {
      el.removeEventListener('click', onClick)
      el.removeEventListener('focus', onFocus)
      el.removeEventListener('blur', onBlur)
      editorRef.current = null
      if (el.isConnected) el.remove()
    }
  }, [])

  useLayoutEffect(() => {
    const el = editorRef.current
    if (!el) return
    el.className = className || ''
    el.setAttribute('data-element-selected', selected ? 'true' : 'false')
    if (placeholder) el.setAttribute('data-placeholder', placeholder)
    else el.removeAttribute('data-placeholder')
    applyDomStyle(el, style)
  }, [className, placeholder, selected, style])

  useLayoutEffect(() => {
    const el = editorRef.current
    lastValueRef.current = value
    if (!el || window.document.activeElement === el) return
    const next = value || ''
    if (el.textContent !== next) el.textContent = next
  }, [value])

  return (
    <div
      ref={hostRef}
      className={`canvas-editable-host ${selected ? 'is-element-selected' : ''}`.trim()}
      data-testid={testId}
      data-placeholder={placeholder}
      data-canvas-editable="host"
    />
  )
}

class CanvasErrorBoundary extends Component<{children: ReactNode}, {failed: boolean}> {
  state = {failed: false}

  static getDerivedStateFromError() {
    return {failed: true}
  }

  render() {
    if (this.state.failed) {
      return (
        <div className="canvas-error-recover" data-testid="canvas-error-recover">
          <p>畫布已重新整理，請再試一次。</p>
          <button type="button" onClick={() => this.setState({failed: false})}>
            重新載入畫布
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

function PageTitleField({value, onCommit}: {value: string; onCommit: (next: string) => void}) {
  return (
    <ContentEditableField
      className="page-title-field"
      placeholder="頁面標題"
      testId="page-title-field"
      value={value}
      onCommit={onCommit}
    />
  )
}

function EditableText({
  value,
  className,
  style,
  selected,
  onSelect,
  onCommit,
}: {
  value: string
  className?: string
  style?: CSSProperties
  selected?: boolean
  onSelect: () => void
  onCommit: (next: string) => void
}) {
  return (
    <ContentEditableField
      className={className}
      style={style}
      selected={selected}
      value={value}
      onSelect={onSelect}
      onCommit={onCommit}
    />
  )
}

export function resolveCanvasPreviewPath(
  doc: Record<string, unknown> | undefined,
  schemaType: string,
): {path: string} | {error: string} {
  const slug = (doc?.slug as {current?: string} | undefined)?.current
  if (schemaType === 'sitePage') {
    return {path: !slug || slug === '/' ? '/preview' : `/preview/page/${encodeURIComponent(slug)}`}
  }
  if (schemaType === 'article') {
    if (!slug) return {error: '文章需要 slug 才能預覽前台'}
    return {path: `/preview/article/${encodeURIComponent(slug)}`}
  }
  if (schemaType === 'product') {
    if (!slug) return {error: '商品需要 slug 才能預覽前台'}
    return {path: `/preview/product/${encodeURIComponent(slug)}`}
  }
  if (schemaType === 'caseStudy') {
    if (!slug) return {error: '案例需要 slug 才能預覽前台'}
    return {path: `/preview/case/${encodeURIComponent(slug)}`}
  }
  if (schemaType === 'page') {
    if (!slug) return {error: '頁面需要 slug 才能預覽前台'}
    const path = slug === 'home' ? '/' : `/${encodeURIComponent(slug)}`
    return {path}
  }
  return {error: '此文件類型無法預覽前台'}
}

export async function buildCanvasPreviewEnableUrl(
  client: SanityClient,
  previewPath: string,
  studioUrl: string,
): Promise<string> {
  const {secret} = await createPreviewSecret(client, 'jk529-canvas-preview', studioUrl)
  const url = new URL(`${PREVIEW_ORIGIN}/api/draft-mode/enable`)
  url.searchParams.set(urlSearchParamPreviewSecret, secret)
  url.searchParams.set(urlSearchParamPreviewPerspective, 'drafts')
  url.searchParams.set(urlSearchParamPreviewPathname, previewPath)
  return url.toString()
}

/** @deprecated Use resolveCanvasPreviewPath + buildCanvasPreviewEnableUrl */
export function resolveCanvasPreviewUrl(
  doc: Record<string, unknown> | undefined,
  schemaType: string,
): {url: string} | {error: string} {
  const pathResult = resolveCanvasPreviewPath(doc, schemaType)
  if ('error' in pathResult) return pathResult
  return {url: `${PREVIEW_ORIGIN}/api/draft-mode/enable?redirect=${encodeURIComponent(pathResult.path)}`}
}

export function createEmptyColumn(ratio = 1): DesignItem {
  return {_key: createKey(), ratio, blocks: []}
}

export function resolveColumnBlocks(item: DesignItem): CanvasBlock[] {
  if (Array.isArray(item.blocks)) return item.blocks
  if (item.contentKind === 'text') {
    return [
      {
        ...createBlockPreset('textBlock'),
        text: item.text || '點此編輯文字',
        textStructure: item.textStructure || 'paragraph',
      },
    ]
  }
  if (item.contentKind === 'richText') {
    return [
      {
        ...createBlockPreset('richTextSection'),
        intro: item.text || '點此編輯圖文段落',
        image: item.image || {url: '', alt: '圖文配圖'},
      },
    ]
  }
  if (item.contentKind === 'image') {
    return [
      {
        ...createBlockPreset('imageSection'),
        images: item.image ? [item.image] : [],
        image: item.image,
      },
    ]
  }
  return []
}

export function parseColumnShellTarget(target?: string): {columnKey: string; nestedBlockKey?: string} | null {
  const nested = target?.match(/^nested-column:([^:]+):([^:]+):shell$/)
  if (nested) return {nestedBlockKey: nested[1], columnKey: nested[2]}
  const simple = target?.match(/^column:([^:]+):shell$/)
  if (simple) return {columnKey: simple[1]}
  return null
}

export function columnShellTarget(columnKey: string, nestedBlockKey?: string) {
  return nestedBlockKey
    ? `nested-column:${nestedBlockKey}:${columnKey}:shell`
    : `column:${columnKey}:shell`
}

export function applyColumnLayoutPreset(layoutId: string) {
  const layout = COLUMN_LAYOUTS.find((item) => item.id === layoutId) || COLUMN_LAYOUTS[0]
  return {
    columnLayout: layout.id,
    columnRatios: [...layout.ratios],
    columnCount: layout.ratios.length,
    items: layout.ratios.map((ratio) => createEmptyColumn(ratio)),
  }
}

export function columnGridTemplate(ratios?: number[]) {
  const list = ratios && ratios.length > 0 ? ratios : [1]
  return list.map((ratio) => `${Math.max(1, ratio)}fr`).join(' ')
}

function ArrayFieldBar({
  label,
  onAdd,
  testId,
}: {
  label: string
  onAdd: () => void
  testId?: string
}) {
  return (
    <div className="array-field-bar" onClick={(event) => event.stopPropagation()}>
      <span className="array-field-label">{label}</span>
      <button type="button" className="array-add-btn" data-testid={testId} title={label} onClick={onAdd}>
        +
      </button>
    </div>
  )
}

function ArrayRemoveBtn({onRemove, testId}: {onRemove: () => void; testId?: string}) {
  return (
    <button
      type="button"
      className="array-remove-btn"
      data-testid={testId}
      title="移除此項"
      onClick={(event) => {
        event.stopPropagation()
        onRemove()
      }}
    >
      −
    </button>
  )
}

function ColumnLayoutPicker({
  onSelect,
  onSkip,
}: {
  onSelect: (layoutId: string) => void
  onSkip: () => void
}) {
  return (
    <div className="column-layout-picker" data-testid="column-layout-picker">
      <div className="column-layout-head">
        <span className="column-layout-icon">|||</span>
        <strong>Columns</strong>
      </div>
      <p className="column-layout-copy">Divide into columns. Select a layout:</p>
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
                <span key={`${layout.id}-${index}`} className="column-layout-bar" style={{flex: width}} />
              ))}
            </div>
            <span className="column-layout-label">{layout.label}</span>
          </button>
        ))}
      </div>
      <button type="button" className="column-layout-skip" data-testid="column-layout-skip" onClick={onSkip}>
        Skip
      </button>
    </div>
  )
}

function ColumnBlockPicker({
  onPickBlock,
  onPickDesign,
}: {
  onPickBlock: (type: string) => void
  onPickDesign: (kind: string) => void
}) {
  return (
    <div className="column-block-picker" data-testid="column-block-picker">
      <div className="column-block-picker-head">插入功能（全積木目錄）</div>
      {BLOCK_PALETTE.map((meta) => (
        <button
          key={meta.type}
          type="button"
          className="column-block-picker-item"
          data-testid={`column-add-${meta.type}`}
          onClick={() => onPickBlock(meta.type)}
        >
          <span>{meta.icon}</span>
          <span>{meta.label}</span>
          <span className="design-menu-add">+</span>
        </button>
      ))}
      {DESIGN_CATALOG.map((item) => (
        <button
          key={item.kind}
          type="button"
          className="column-block-picker-item"
          data-testid={`column-add-design-${item.kind}`}
          onClick={() => onPickDesign(item.kind)}
        >
          <span>{item.icon}</span>
          <span>{item.label}</span>
          <span className="design-menu-add">+</span>
        </button>
      ))}
    </div>
  )
}

type ColumnCanvasHandlers = {
  parentBlock: CanvasBlock
  selection: CanvasSelection | null
  onSelectElement: (target: string, label: string) => void
  onSelectColumn: (columnKey: string) => void
  onUpdateColumn: (columnKey: string, changes: Partial<DesignItem>) => void
  onUpdateNestedBlock: (columnKey: string, nestedKey: string, changes: Partial<CanvasBlock>) => void
  onRemoveNestedBlock: (columnKey: string, nestedKey: string) => void
  renderEmbeddedMultiColumn: (nestedBlock: CanvasBlock) => ReactNode
}

function ColumnNestedBlockCard({
  nested,
  columnKey,
  handlers,
}: {
  nested: CanvasBlock
  columnKey: string
  handlers: ColumnCanvasHandlers
}) {
  const {parentBlock, selection, onSelectElement, onUpdateNestedBlock, onRemoveNestedBlock, renderEmbeddedMultiColumn} =
    handlers
  const patch = (changes: Partial<CanvasBlock>) => onUpdateNestedBlock(columnKey, nested._key, changes)

  if (nested._type === 'textBlock') {
    return (
      <div className="column-nested-card" data-testid={`column-nested-${nested._key}`}>
        <button
          type="button"
          className="column-nested-remove"
          onClick={() => onRemoveNestedBlock(columnKey, nested._key)}
        >
          −
        </button>
        <EditableText
          className={`text-block-content is-${nested.textStructure || 'paragraph'}`}
          value={nested.text || ''}
          style={elementCss(getElementStyle(parentBlock, `nested:${nested._key}:text`))}
          selected={selection?.blockKey === parentBlock._key && selection.target === `nested:${nested._key}:text`}
          onSelect={() => onSelectElement(`nested:${nested._key}:text`, '欄位文字')}
          onCommit={(text) => patch({text})}
        />
      </div>
    )
  }

  if (nested._type === 'richTextSection') {
    return (
      <div className="column-nested-card" data-testid={`column-nested-${nested._key}`}>
        <button type="button" className="column-nested-remove" onClick={() => onRemoveNestedBlock(columnKey, nested._key)}>−</button>
        <ImageUploader label="上傳圖文配圖" image={nested.image} onUploaded={(image) => patch({image})} />
        <EditableText
          className="generic-intro"
          value={nested.intro || plainBodyFromBlocks(nested.body)}
          style={elementCss(getElementStyle(parentBlock, `nested:${nested._key}:intro`))}
          selected={selection?.blockKey === parentBlock._key && selection.target === `nested:${nested._key}:intro`}
          onSelect={() => onSelectElement(`nested:${nested._key}:intro`, '欄位圖文')}
          onCommit={(intro) => patch({intro, body: bodyBlocksFromPlain(intro)})}
        />
      </div>
    )
  }

  if (nested._type === 'imageSection') {
    return (
      <div className="column-nested-card" data-testid={`column-nested-${nested._key}`}>
        <button type="button" className="column-nested-remove" onClick={() => onRemoveNestedBlock(columnKey, nested._key)}>−</button>
        <GalleryUploader
          label="多選上傳圖庫"
          images={resolveGalleryImages(nested)}
          onChange={(images) => patch({images, image: images[0] || nested.image})}
        />
      </div>
    )
  }

  if (nested._type === 'heroSection') {
    return (
      <div className="column-nested-card column-nested-hero" data-testid={`column-nested-${nested._key}`}>
        <button type="button" className="column-nested-remove" onClick={() => onRemoveNestedBlock(columnKey, nested._key)}>−</button>
        <EditableText
          className="hero-title"
          value={nested.heading || ''}
          style={elementCss(getElementStyle(parentBlock, `nested:${nested._key}:heading`))}
          selected={selection?.blockKey === parentBlock._key && selection.target === `nested:${nested._key}:heading`}
          onSelect={() => onSelectElement(`nested:${nested._key}:heading`, 'HERO 標題')}
          onCommit={(heading) => patch({heading})}
        />
      </div>
    )
  }

  if (nested._type === 'callToActionSection' || nested._type === 'productCalloutSection') {
    return (
      <div className="column-nested-card" data-testid={`column-nested-${nested._key}`}>
        <button type="button" className="column-nested-remove" onClick={() => onRemoveNestedBlock(columnKey, nested._key)}>−</button>
        <EditableText
          className="generic-heading"
          value={nested.heading || ''}
          style={elementCss(getElementStyle(parentBlock, `nested:${nested._key}:heading`))}
          selected={selection?.blockKey === parentBlock._key && selection.target === `nested:${nested._key}:heading`}
          onSelect={() => onSelectElement(`nested:${nested._key}:heading`, '標題')}
          onCommit={(heading) => patch({heading})}
        />
      </div>
    )
  }

  if (nested._type === 'designBlock' && nested.designKind === 'multiColumn') {
    return (
      <div className="column-nested-card column-nested-multicol" data-testid={`column-nested-${nested._key}`}>
        <button type="button" className="column-nested-remove" onClick={() => onRemoveNestedBlock(columnKey, nested._key)}>−</button>
        {renderEmbeddedMultiColumn(nested)}
      </div>
    )
  }

  if (nested._type === 'designBlock' && nested.designKind === 'separator') {
    return (
      <div className="column-nested-card" data-testid={`column-nested-${nested._key}`}>
        <button type="button" className="column-nested-remove" onClick={() => onRemoveNestedBlock(columnKey, nested._key)}>−</button>
        <hr className="design-separator" />
      </div>
    )
  }

  return (
    <div className="column-nested-card" data-testid={`column-nested-${nested._key}`}>
      <button type="button" className="column-nested-remove" onClick={() => onRemoveNestedBlock(columnKey, nested._key)}>−</button>
      <EditableText
        className="generic-heading"
        value={nested.heading || blockLabel(nested._type, nested)}
        style={elementCss(getElementStyle(parentBlock, `nested:${nested._key}:heading`))}
        selected={selection?.blockKey === parentBlock._key && selection.target === `nested:${nested._key}:heading`}
        onSelect={() => onSelectElement(`nested:${nested._key}:heading`, '標題')}
        onCommit={(heading) => patch({heading})}
      />
    </div>
  )
}

function ColumnNestedBlocks({
  item,
  handlers,
}: {
  item: DesignItem
  handlers: ColumnCanvasHandlers
}) {
  const [pickerOpen, setPickerOpen] = useState(false)
  const blocks = resolveColumnBlocks(item)

  const insertBlock = (next: CanvasBlock) => {
    handlers.onUpdateColumn(item._key, {blocks: [...blocks, next], contentKind: undefined})
    setPickerOpen(false)
  }

  return (
    <div className="column-nested-blocks" data-testid={`column-nested-${item._key}`}>
      {blocks.map((nested) => (
        <ColumnNestedBlockCard key={nested._key} nested={nested} columnKey={item._key} handlers={handlers} />
      ))}
      {pickerOpen ? (
        <ColumnBlockPicker
          onPickBlock={(type) => insertBlock(createBlockPreset(type))}
          onPickDesign={(kind) => insertBlock(createDesignPreset(kind))}
        />
      ) : (
        <button
          type="button"
          className="column-nested-add"
          data-testid={`column-nested-add-${item._key}`}
          title="在此欄位加入功能"
          onClick={(event) => {
            event.stopPropagation()
            setPickerOpen(true)
          }}
        >
          +
        </button>
      )}
    </div>
  )
}

function MultiColumnBlock({
  block,
  selection,
  onSelectElement,
  onSelectColumn,
  onApplyLayout,
  onUpdateColumn,
  onAddColumn,
  onRemoveColumn,
  onUpdateNestedBlock,
  onRemoveNestedBlock,
  renderEmbeddedMultiColumn,
  embed,
}: {
  block: CanvasBlock
  selection: CanvasSelection | null
  onSelectElement: (target: string, label: string) => void
  onSelectColumn: (columnKey: string) => void
  onApplyLayout: (layoutId: string) => void
  onUpdateColumn: (itemKey: string, changes: Partial<DesignItem>) => void
  onAddColumn: () => void
  onRemoveColumn: (itemKey: string) => void
  onUpdateNestedBlock: (columnKey: string, nestedKey: string, changes: Partial<CanvasBlock>) => void
  onRemoveNestedBlock: (columnKey: string, nestedKey: string) => void
  renderEmbeddedMultiColumn: (nestedBlock: CanvasBlock) => ReactNode
  embed?: {patchSelf: (patch: Partial<CanvasBlock>) => void}
}) {
  const [pickerColumnKey, setPickerColumnKey] = useState<string | null>(null)
  const ratios = block.columnRatios?.length
    ? block.columnRatios
    : (block.items || []).map((item) => item.ratio || 1)

  const patchSelf = embed?.patchSelf
  const applyLayout = (layoutId: string) => {
    const preset = applyColumnLayoutPreset(layoutId)
    if (patchSelf) patchSelf(preset)
    else onApplyLayout(layoutId)
  }
  const updateColumn = (itemKey: string, changes: Partial<DesignItem>) => {
    if (patchSelf) {
      const items = (block.items || []).map((entry) =>
        entry._key === itemKey ? {...entry, ...changes} : entry,
      )
      patchSelf({items})
      return
    }
    onUpdateColumn(itemKey, changes)
  }
  const addColumn = () => {
    if (patchSelf) {
      const ratiosNext = [...(block.columnRatios || (block.items || []).map((item) => item.ratio || 1)), 1]
      patchSelf({
        items: [...(block.items || []), createEmptyColumn(1)],
        columnRatios: ratiosNext,
        columnCount: ratiosNext.length,
        columnLayout: 'custom',
      })
      return
    }
    onAddColumn()
  }
  const removeColumn = (itemKey: string) => {
    if (patchSelf) {
      if ((block.items || []).length <= 1) return
      const items = (block.items || []).filter((entry) => entry._key !== itemKey)
      const ratiosNext = items.map((entry) => entry.ratio || 1)
      patchSelf({items, columnRatios: ratiosNext, columnCount: ratiosNext.length, columnLayout: 'custom'})
      return
    }
    onRemoveColumn(itemKey)
  }

  if (!block.columnLayout) {
    return <ColumnLayoutPicker onSelect={applyLayout} onSkip={() => applyLayout('100')} />
  }

  const columnHandlers: ColumnCanvasHandlers = {
    parentBlock: block,
    selection,
    onSelectElement,
    onSelectColumn,
    onUpdateColumn: updateColumn,
    onUpdateNestedBlock: (colKey, nestedKey, changes) => {
      const items = (block.items || []).map((entry) => {
        if (entry._key !== colKey) return entry
        const nextBlocks = resolveColumnBlocks(entry).map((nested) =>
          nested._key === nestedKey ? {...nested, ...changes} : nested,
        )
        return {...entry, blocks: nextBlocks, contentKind: undefined}
      })
      if (patchSelf) patchSelf({items})
      else onUpdateNestedBlock(colKey, nestedKey, changes)
    },
    onRemoveNestedBlock: (colKey, nestedKey) => {
      const items = (block.items || []).map((entry) => {
        if (entry._key !== colKey) return entry
        const nextBlocks = resolveColumnBlocks(entry).filter((nested) => nested._key !== nestedKey)
        return {
          ...entry,
          blocks: nextBlocks.length ? nextBlocks : undefined,
          contentKind: nextBlocks.length ? undefined : ('empty' as ColumnContentKind),
        }
      })
      if (patchSelf) patchSelf({items})
      else onRemoveNestedBlock(colKey, nestedKey)
    },
    renderEmbeddedMultiColumn,
  }

  return (
    <div className="multi-column-block" data-testid="multi-column-block">
      {!embed && (
        <div className="multi-column-toolbar" onClick={(event) => event.stopPropagation()}>
          <span className="multi-column-title">Columns · {block.columnLayout}</span>
          <button
            type="button"
            className="column-group-add"
            data-testid={`add-column-${block._key}`}
            title="新增欄位"
            onClick={addColumn}
          >
            +
          </button>
        </div>
      )}
      <div className="multi-column-grid" style={{gridTemplateColumns: columnGridTemplate(ratios)}}>
        {(block.items || []).map((item) => {
          const shellTarget = columnShellTarget(item._key)
          const isColumnSelected = embed
            ? selection?.target === columnShellTarget(item._key, block._key)
            : selection?.blockKey === block._key && selection.target === shellTarget
          const blocks = resolveColumnBlocks(item)
          const isEmpty = blocks.length === 0

          return (
            <div
              key={item._key}
              className={`multi-column-cell ${isColumnSelected ? 'is-selected' : ''}`}
              data-testid={`column-cell-${item._key}`}
              style={columnCellStyle(item.displayStyle)}
              onClick={(event) => {
                event.stopPropagation()
                onSelectColumn(item._key)
              }}
            >
              {(block.items || []).length > 1 && (
                <button
                  type="button"
                  className="column-cell-remove"
                  title="移除此欄"
                  onClick={(event) => {
                    event.stopPropagation()
                    removeColumn(item._key)
                  }}
                >
                  −
                </button>
              )}
              {isEmpty ? (
                pickerColumnKey === item._key ? (
                  <ColumnBlockPicker
                    onPickBlock={(type) => {
                      updateColumn(item._key, {
                        blocks: [createBlockPreset(type)],
                        contentKind: undefined,
                      })
                      setPickerColumnKey(null)
                    }}
                    onPickDesign={(kind) => {
                      updateColumn(item._key, {
                        blocks: [createDesignPreset(kind)],
                        contentKind: undefined,
                      })
                      setPickerColumnKey(null)
                    }}
                  />
                ) : (
                  <button
                    type="button"
                    className="column-empty-add"
                    data-testid={`column-empty-add-${item._key}`}
                    onClick={(event) => {
                      event.stopPropagation()
                      setPickerColumnKey(item._key)
                    }}
                  >
                    +
                  </button>
                )
              ) : (
                <ColumnNestedBlocks item={item} handlers={columnHandlers} />
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function ImageUploader({
  label,
  image,
  onUploaded,
  multiple,
  onUploadedMany,
}: {
  label: string
  image?: ImageValue
  onUploaded: (next: ImageValue) => void
  multiple?: boolean
  onUploadedMany?: (next: ImageValue[]) => void
}) {
  const client = useClient({apiVersion: '2024-06-01'})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const uploadFile = async (file: File): Promise<ImageValue> => {
    const asset = await client.assets.upload('image', file, {filename: file.name})
    return {
      _type: 'image',
      asset: {_type: 'reference', _ref: asset._id},
      url: asset.url,
      alt: file.name.replace(/\.[^.]+$/, ''),
    }
  }

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || [])
    if (!files.length) return
    setBusy(true)
    setError('')
    try {
      if (multiple && onUploadedMany) {
        const uploaded: ImageValue[] = []
        for (const file of files) {
          uploaded.push(await uploadFile(file))
        }
        onUploadedMany(uploaded)
      } else {
        onUploaded(await uploadFile(files[0]))
      }
    } catch (err: any) {
      setError(err?.message || '上傳失敗')
    } finally {
      setBusy(false)
      event.target.value = ''
    }
  }

  return (
    <div className="media-slot" onClick={(event) => event.stopPropagation()}>
      {imageUrl(image) ? (
        <img className="media-preview" src={imageUrl(image)} alt={image?.alt || label} />
      ) : (
        <div className="media-empty">{label}</div>
      )}
      <label className={`media-upload ${busy ? 'is-busy' : ''}`}>
        {busy ? '上傳中…' : multiple ? '多選上傳' : imageUrl(image) ? '更換圖片' : '上傳圖片'}
        <input type="file" accept="image/*" hidden multiple={multiple} onChange={onFile} disabled={busy} />
      </label>
      {error ? <div className="media-error">{error}</div> : null}
    </div>
  )
}

function GalleryUploader({
  label,
  images,
  onChange,
}: {
  label: string
  images: ImageValue[]
  onChange: (next: ImageValue[]) => void
}) {
  const client = useClient({apiVersion: '2024-06-01'})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const onFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || [])
    if (!files.length) return
    setBusy(true)
    setError('')
    try {
      const uploaded: ImageValue[] = []
      for (const file of files) {
        const asset = await client.assets.upload('image', file, {filename: file.name})
        uploaded.push({
          _type: 'image',
          asset: {_type: 'reference', _ref: asset._id},
          url: asset.url,
          alt: file.name.replace(/\.[^.]+$/, ''),
        })
      }
      onChange([...images, ...uploaded])
    } catch (err: any) {
      setError(err?.message || '上傳失敗')
    } finally {
      setBusy(false)
      event.target.value = ''
    }
  }

  return (
    <div className="gallery-uploader" onClick={(event) => event.stopPropagation()}>
      {images.length > 0 ? (
        <div className="gallery-grid">
          {images.map((image, index) => (
            <div key={image.asset?._ref || image.url || index} className="gallery-item">
              <img className="gallery-thumb" src={imageUrl(image)} alt={image.alt || label} />
              <button
                type="button"
                className="gallery-remove"
                title="移除此圖"
                onClick={() => onChange(images.filter((_, i) => i !== index))}
              >
                −
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="media-empty">{label}</div>
      )}
      <label className={`media-upload gallery-upload ${busy ? 'is-busy' : ''}`}>
        {busy ? '上傳中…' : images.length ? '追加多選上傳' : '多選上傳圖庫'}
        <input type="file" accept="image/*" hidden multiple onChange={onFiles} disabled={busy} />
      </label>
      {error ? <div className="media-error">{error}</div> : null}
    </div>
  )
}

export const CanvasEditor: UserViewComponent = ({document, documentId, schemaType}) => {
  const client = useClient({apiVersion: '2024-06-01'})
  const ops = useDocumentOperation(documentId.replace(/^drafts\./, ''), schemaType.name)
  const displayed = (document.displayed || {}) as Record<string, unknown>
  const docTitle = typeof displayed.title === 'string' ? displayed.title : ''
  const fieldName = resolveSectionsField(displayed)
  const previewPathResult = useMemo(
    () => resolveCanvasPreviewPath(displayed, schemaType.name),
    [displayed, schemaType.name],
  )
  const rawField = displayed[fieldName]
  const incomingSignature = useMemo(() => safeBlocksSignature(rawField), [rawField])
  const incoming = useMemo(() => {
    try {
      return normalizeBlocks(JSON.parse(incomingSignature))
    } catch {
      return []
    }
  }, [incomingSignature])

  const [state, setState] = useState<CanvasState>(() =>
    canvasReducer(
      {blocks: [], selection: null, fieldName},
      {type: 'hydrate', blocks: incoming, fieldName},
    ),
  )
  const [blocksMenuOpen, setBlocksMenuOpen] = useState(true)
  const [designMenuOpen, setDesignMenuOpen] = useState(false)
  const [emptyPickerOpen, setEmptyPickerOpen] = useState(false)
  const [immersive, setImmersive] = useState(false)
  const [previewOpening, setPreviewOpening] = useState(false)
  const [editorOpen, setEditorOpen] = useState(true)
  const [dragFrom, setDragFrom] = useState<number | null>(null)
  const workspaceRef = useRef<HTMLDivElement | null>(null)
  const centerRef = useRef<HTMLElement | null>(null)
  const pendingScrollKeyRef = useRef<string | null>(null)

  useEffect(() => {
    setState((prev) => canvasReducer(prev, {type: 'hydrate', blocks: incoming, fieldName}))
  }, [incoming, fieldName])

  useEffect(() => {
    const key = pendingScrollKeyRef.current
    if (!key) return
    pendingScrollKeyRef.current = null
    const frame = window.requestAnimationFrame(() => {
      scrollBlockIntoCenter(centerRef.current, key)
    })
    return () => window.cancelAnimationFrame(frame)
  }, [state.blocks, state.selection?.blockKey])

  const selectedBlock =
    state.blocks.find((block) => block._key === state.selection?.blockKey) || state.blocks[0]
  const selection = state.selection
  const isElementScope = selection?.scope === 'element' && !!selection.target
  const selectedColumnTarget = parseColumnShellTarget(selection?.target)
  const isColumnShell = !!selectedColumnTarget && isElementScope
  const selectedColumnItem = selectedColumnTarget
    ? selectedColumnTarget.nestedBlockKey
      ? (() => {
          for (const outer of selectedBlock?.items || []) {
            const nested = resolveColumnBlocks(outer).find(
              (entry) => entry._key === selectedColumnTarget.nestedBlockKey,
            )
            const column = nested?.items?.find((entry) => entry._key === selectedColumnTarget.columnKey)
            if (column) return column
          }
          return undefined
        })()
      : (selectedBlock?.items || []).find((entry) => entry._key === selectedColumnTarget.columnKey)
    : undefined
  const activeElementStyle = getElementStyle(selectedBlock, selection?.target)
  const activeColumnStyle = selectedColumnItem?.displayStyle || {}
  const isMediaOverlayTarget =
    selection?.target === 'hero-media' || selection?.target === 'image-media'
  const activeEditingStyle = isColumnShell
    ? activeColumnStyle
    : isElementScope
      ? activeElementStyle
      : selectedBlock?.displayStyle || {}

  const commitBlocks = (next: CanvasBlock[]) => {
    try {
      ops.patch?.execute?.([{set: {[fieldName]: next}}])
    } catch (error) {
      console.error('Canvas patch failed', error)
    }
  }

  const commitTitle = (title: string) => {
    try {
      ops.patch?.execute?.([{set: {title}}])
    } catch (error) {
      console.error('Title patch failed', error)
    }
  }

  useEffect(() => {
    if (!immersive) return
    const previousOverflow = window.document.body.style.overflow
    window.document.body.style.overflow = 'hidden'
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setImmersive(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [immersive])

  const toggleImmersive = () => {
    setImmersive((value) => !value)
  }

  const openPreview = async () => {
    if ('error' in previewPathResult) {
      window.alert(previewPathResult.error)
      return
    }
    setPreviewOpening(true)
    try {
      const studioUrl = window.location.origin
      const url = await buildCanvasPreviewEnableUrl(client, previewPathResult.path, studioUrl)
      window.open(url, '_blank', 'noopener,noreferrer')
    } catch (error) {
      console.error('Preview URL failed', error)
      window.alert('無法建立預覽連結，請確認已登入 Studio 後再試。')
    } finally {
      setPreviewOpening(false)
    }
  }

  const removeBlock = (key: string) => {
    blurCanvasEditors()
    window.setTimeout(() => {
      blurCanvasEditors()
      dispatch({type: 'remove', key})
    }, 0)
  }

  const dispatch = (action: CanvasAction) => {
    setState((prev) => {
      const next = canvasReducer(prev, action)
      if (
        action.type === 'add' ||
        action.type === 'remove' ||
        action.type === 'reorder' ||
        action.type === 'update' ||
        action.type === 'styleSection' ||
        action.type === 'styleElement'
      ) {
        commitBlocks(next.blocks)
      }
      if (action.type === 'add') {
        pendingScrollKeyRef.current = action.block._key
      }
      if (action.type === 'reorder') {
        const moved = next.blocks[action.to]
        if (moved) pendingScrollKeyRef.current = moved._key
      }
      return next
    })
  }

  const selectSection = (block: CanvasBlock) =>
    dispatch({
      type: 'select',
      selection: {blockKey: block._key, scope: 'section', label: blockLabel(block._type, block)},
    })

  const selectElement = (block: CanvasBlock, target: string, label: string) =>
    dispatch({
      type: 'select',
      selection: {blockKey: block._key, scope: 'element', target, label},
    })

  const applyStyle = (style: Partial<DisplayStyle>) => {
    if (!selectedBlock || !selection) return
    const columnTarget = parseColumnShellTarget(selection.target)
    if (columnTarget && selection.scope === 'element') {
      if (columnTarget.nestedBlockKey) {
        const items = (selectedBlock.items || []).map((outer) => ({
          ...outer,
          blocks: resolveColumnBlocks(outer).map((nested) => {
            if (nested._key !== columnTarget.nestedBlockKey) return nested
            const nestedItems = (nested.items || []).map((entry) =>
              entry._key === columnTarget.columnKey
                ? {...entry, displayStyle: {...entry.displayStyle, ...style}}
                : entry,
            )
            return {...nested, items: nestedItems}
          }),
        }))
        dispatch({type: 'update', key: selectedBlock._key, changes: {items}})
        return
      }
      const item = (selectedBlock.items || []).find((entry) => entry._key === columnTarget.columnKey)
      updateColumn(selectedBlock._key, columnTarget.columnKey, {
        displayStyle: {...item?.displayStyle, ...style},
      })
      return
    }
    if (selection.scope === 'element' && selection.target) {
      dispatch({type: 'styleElement', key: selectedBlock._key, target: selection.target, style})
      return
    }
    dispatch({type: 'styleSection', key: selectedBlock._key, style})
  }

  const updateCard = (blockKey: string, cardKey: string, changes: Partial<LifeCard>) => {
    const block = state.blocks.find((item) => item._key === blockKey)
    if (!block) return
    const cards = (block.cards || []).map((card) => (card._key === cardKey ? {...card, ...changes} : card))
    dispatch({type: 'update', key: blockKey, changes: {cards}})
  }

  const addLifeCard = (blockKey: string) => {
    const block = state.blocks.find((item) => item._key === blockKey)
    if (!block) return
    dispatch({
      type: 'update',
      key: blockKey,
      changes: {cards: [...(block.cards || []), createLifeCard()]},
    })
  }

  const removeLifeCard = (blockKey: string, cardKey: string) => {
    const block = state.blocks.find((item) => item._key === blockKey)
    if (!block) return
    dispatch({
      type: 'update',
      key: blockKey,
      changes: {cards: (block.cards || []).filter((card) => card._key !== cardKey)},
    })
  }

  const updateHeroButton = (blockKey: string, btnKey: string, changes: Partial<HeroButton>) => {
    const block = state.blocks.find((item) => item._key === blockKey)
    if (!block) return
    const buttons = resolveHeroButtons(block).map((btn) =>
      btn._key === btnKey ? {...btn, ...changes} : btn,
    )
    dispatch({type: 'update', key: blockKey, changes: {buttons, ctaLabel: undefined, ctaUrl: undefined}})
  }

  const addHeroButton = (blockKey: string) => {
    const block = state.blocks.find((item) => item._key === blockKey)
    if (!block) return
    const buttons = [...resolveHeroButtons(block), createHeroButton({label: '新按鈕'})]
    dispatch({type: 'update', key: blockKey, changes: {buttons, ctaLabel: undefined, ctaUrl: undefined}})
  }

  const removeHeroButton = (blockKey: string, btnKey: string) => {
    const block = state.blocks.find((item) => item._key === blockKey)
    if (!block) return
    const buttons = resolveHeroButtons(block).filter((btn) => btn._key !== btnKey)
    dispatch({type: 'update', key: blockKey, changes: {buttons}})
  }

  const addDesignItem = (blockKey: string) => {
    const block = state.blocks.find((item) => item._key === blockKey)
    if (!block) return
    dispatch({
      type: 'update',
      key: blockKey,
      changes: {
        items: [
          ...(block.items || []),
          {_key: createKey(), title: '新項目', body: '點此編輯內容。'},
        ],
      },
    })
  }

  const removeDesignItem = (blockKey: string, itemKey: string) => {
    const block = state.blocks.find((item) => item._key === blockKey)
    if (!block) return
    dispatch({
      type: 'update',
      key: blockKey,
      changes: {items: (block.items || []).filter((entry) => entry._key !== itemKey)},
    })
  }

  const applyColumnLayout = (blockKey: string, layoutId: string) => {
    dispatch({type: 'update', key: blockKey, changes: applyColumnLayoutPreset(layoutId)})
  }

  const updateColumn = (blockKey: string, itemKey: string, changes: Partial<DesignItem>) => {
    const block = state.blocks.find((item) => item._key === blockKey)
    if (!block) return
    const items = (block.items || []).map((entry) =>
      entry._key === itemKey ? {...entry, ...changes} : entry,
    )
    dispatch({type: 'update', key: blockKey, changes: {items}})
  }

  const addColumn = (blockKey: string) => {
    const block = state.blocks.find((item) => item._key === blockKey)
    if (!block) return
    const ratios = [...(block.columnRatios || (block.items || []).map((item) => item.ratio || 1)), 1]
    const items = [...(block.items || []), createEmptyColumn(1)]
    dispatch({
      type: 'update',
      key: blockKey,
      changes: {items, columnRatios: ratios, columnCount: ratios.length, columnLayout: 'custom'},
    })
  }

  const removeColumn = (blockKey: string, itemKey: string) => {
    const block = state.blocks.find((item) => item._key === blockKey)
    if (!block || (block.items || []).length <= 1) return
    const items = (block.items || []).filter((entry) => entry._key !== itemKey)
    const ratios = items.map((entry) => entry.ratio || 1)
    dispatch({
      type: 'update',
      key: blockKey,
      changes: {items, columnRatios: ratios, columnCount: ratios.length, columnLayout: 'custom'},
    })
  }

  const updateColumnRatios = (blockKey: string, ratios: number[]) => {
    const block = state.blocks.find((item) => item._key === blockKey)
    if (!block) return
    const items = (block.items || []).map((entry, index) => ({...entry, ratio: ratios[index] || 1}))
    dispatch({
      type: 'update',
      key: blockKey,
      changes: {columnRatios: ratios, items, columnLayout: 'custom'},
    })
  }

  const patchNestedBlockInOwner = (
    ownerBlockKey: string,
    targetBlockKey: string,
    patch: Partial<CanvasBlock>,
  ) => {
    const block = state.blocks.find((item) => item._key === ownerBlockKey)
    if (!block) return

    const patchInColumnItems = (items: DesignItem[]): DesignItem[] =>
      items.map((entry) => ({
        ...entry,
        blocks: resolveColumnBlocks(entry).map((nested) => {
          if (nested._key === targetBlockKey) return {...nested, ...patch}
          if (nested._type === 'designBlock' && nested.designKind === 'multiColumn' && nested.items) {
            return {...nested, items: patchInColumnItems(nested.items)}
          }
          return nested
        }),
      }))

    dispatch({
      type: 'update',
      key: ownerBlockKey,
      changes: {items: patchInColumnItems(block.items || [])},
    })
  }

  const patchColumnNestedBlock = (
    blockKey: string,
    columnKey: string,
    nestedKey: string,
    patch: Partial<CanvasBlock>,
  ) => {
    const block = state.blocks.find((item) => item._key === blockKey)
    if (!block) return
    const items = (block.items || []).map((entry) => {
      if (entry._key !== columnKey) return entry
      const blocks = resolveColumnBlocks(entry).map((nested) =>
        nested._key === nestedKey ? {...nested, ...patch} : nested,
      )
      return {...entry, blocks, contentKind: undefined}
    })
    dispatch({type: 'update', key: blockKey, changes: {items}})
  }

  const removeColumnNestedBlock = (blockKey: string, columnKey: string, nestedKey: string) => {
    blurCanvasEditors()
    window.setTimeout(() => {
      const block = state.blocks.find((item) => item._key === blockKey)
      if (!block) return
      const items = (block.items || []).map((entry) => {
        if (entry._key !== columnKey) return entry
        const blocks = resolveColumnBlocks(entry).filter((nested) => nested._key !== nestedKey)
        return {...entry, blocks: blocks.length ? blocks : undefined, contentKind: blocks.length ? undefined : ('empty' as ColumnContentKind)}
      })
      dispatch({type: 'update', key: blockKey, changes: {items}})
    }, 0)
  }

  const selectColumnShell = (block: CanvasBlock, columnKey: string) =>
    dispatch({
      type: 'select',
      selection: {
        blockKey: block._key,
        scope: 'element',
        target: columnShellTarget(columnKey),
        label: '欄位',
      },
    })

  const renderEmbeddedMultiColumn = (ownerBlock: CanvasBlock, nestedBlock: CanvasBlock) => (
    <MultiColumnBlock
      block={nestedBlock}
      selection={selection}
      onSelectElement={(target, label) => selectElement(ownerBlock, target, label)}
      onSelectColumn={(nestedColumnKey) =>
        dispatch({
          type: 'select',
          selection: {
            blockKey: ownerBlock._key,
            scope: 'element',
            target: columnShellTarget(nestedColumnKey, nestedBlock._key),
            label: '欄位',
          },
        })
      }
      onApplyLayout={() => undefined}
      onUpdateColumn={() => undefined}
      onAddColumn={() => undefined}
      onRemoveColumn={() => undefined}
      onUpdateNestedBlock={() => undefined}
      onRemoveNestedBlock={() => undefined}
      renderEmbeddedMultiColumn={(deeperBlock) => renderEmbeddedMultiColumn(ownerBlock, deeperBlock)}
      embed={{
        patchSelf: (patch) => patchNestedBlockInOwner(ownerBlock._key, nestedBlock._key, patch),
      }}
    />
  )

  const updateRichIntro = (block: CanvasBlock, intro: string) => {
    dispatch({
      type: 'update',
      key: block._key,
      changes: {intro, body: bodyBlocksFromPlain(intro)},
    })
  }

  const addBlock = (block: CanvasBlock) => {
    setEmptyPickerOpen(false)
    dispatch({type: 'add', block})
  }

  return (
    <CanvasErrorBoundary>
    <div
      className={`circular-workspace ${immersive ? 'is-immersive' : ''}`}
      data-testid="circular-workspace"
      ref={workspaceRef}
    >
      <div className="canvas-chrome" data-testid="canvas-chrome">
        <button
          type="button"
          className="canvas-chrome-btn"
          data-testid="canvas-preview"
          disabled={previewOpening}
          title={'error' in previewPathResult ? previewPathResult.error : '在新分頁預覽正式站草稿'}
          onClick={() => void openPreview()}
        >
          {previewOpening ? '↗ 預覽中…' : '↗ 預覽前台'}
        </button>
        <button
          type="button"
          className="canvas-chrome-btn"
          data-testid="canvas-fullscreen"
          onClick={toggleImmersive}
        >
          ⛶ 全螢幕
        </button>
      </div>

      {immersive ? (
        <CanvasImmersiveChrome
          onPreview={openPreview}
          onExit={() => setImmersive(false)}
          previewOpening={previewOpening}
          previewTitle={'error' in previewPathResult ? previewPathResult.error : undefined}
        />
      ) : null}

      <div className="circular-main">
        <aside className="circular-blocks" data-testid="circular-left">
          <div className="circular-blocks-menus">
          <div className="palette-menu" data-testid="blocks-menu">
            <button
              type="button"
              className={`palette-menu-trigger ${blocksMenuOpen ? 'is-open' : ''}`}
              data-testid="blocks-menu-trigger"
              onClick={() => setBlocksMenuOpen((open) => !open)}
            >
              <span className="palette-menu-title">
                <span className="palette-tab">積木</span>
                內容區塊子選單
              </span>
              <span>{blocksMenuOpen ? '▴' : '▾'}</span>
            </button>
            {blocksMenuOpen && (
              <div className="palette-menu-list" data-testid="blocks-menu-list">
                {BLOCK_PALETTE.map((meta) => (
                  <div
                    key={meta.type}
                    className={`block-item ${selectedBlock?._type === meta.type ? 'active' : ''}`}
                    data-block-type={meta.type}
                  >
                    <div className="block-icon">{meta.icon}</div>
                    <div className="block-meta">
                      <div className="block-label">
                        {meta.label}
                        {meta.badge ? ` · ${meta.badge}` : ''}
                      </div>
                      <div className="block-sub">{meta.sub}</div>
                    </div>
                    <button
                      type="button"
                      className="block-add"
                      title={`新增 ${meta.label}`}
                      data-testid={`add-${meta.type}`}
                      onClick={() => addBlock(createBlockPreset(meta.type))}
                    >
                      +
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="design-menu" data-testid="design-menu">
            <button
              type="button"
              className={`design-menu-trigger ${designMenuOpen ? 'is-open' : ''}`}
              data-testid="design-menu-trigger"
              onClick={() => setDesignMenuOpen((open) => !open)}
            >
              <span className="design-menu-title">
                <span className="design-tab">設計</span>
                下拉選單目錄
              </span>
              <span>{designMenuOpen ? '▴' : '▾'}</span>
            </button>
            {designMenuOpen && (
              <div className="design-menu-list" data-testid="design-menu-list">
                {DESIGN_CATALOG.map((item) => (
                  <button
                    key={item.kind}
                    type="button"
                    className="design-menu-item"
                    data-testid={`add-design-${item.kind}`}
                    onClick={() => {
                      addBlock(createDesignPreset(item.kind))
                      setDesignMenuOpen(false)
                    }}
                  >
                    <span className="design-menu-icon" aria-hidden>
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                    <span className="design-menu-add">+</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          </div>

          <div className="circular-blocks-scroll">
          <div className="paper-sections toc-panel" data-testid="paper-sections">
            <div className="paper-head">論文章節／區塊目錄 ({state.blocks.length}) · 拖曳排序</div>
            {state.blocks.map((block, index) => (
              <div
                key={block._key}
                className={`paper-row ${block._key === selectedBlock?._key ? 'selected' : ''} ${dragFrom === index ? 'is-dragging' : ''}`}
                data-testid={`paper-row-${block._key}`}
                draggable
                onDragStart={() => setDragFrom(index)}
                onDragOver={(event) => event.preventDefault()}
                onDrop={() => {
                  if (dragFrom === null) return
                  dispatch({type: 'reorder', from: dragFrom, to: index})
                  setDragFrom(null)
                }}
                onDragEnd={() => setDragFrom(null)}
                onClick={() => {
                  selectSection(block)
                  pendingScrollKeyRef.current = block._key
                  scrollBlockIntoCenter(centerRef.current, block._key)
                }}
              >
                <span className="toc-handle" title="拖曳移動" aria-hidden>
                  ⋮⋮
                </span>
                <span>{String(index + 1).padStart(2, '0')}</span>
                <span className="toc-label">{blockLabel(block._type, block)}</span>
                <span className="key">{block._key}</span>
              </div>
            ))}
          </div>
          </div>
        </aside>

        <main className="circular-center" data-testid="circular-center" ref={centerRef}>
          <div className="canvas-stage">
          <div className="circular-paper" data-sanity={`path:${fieldName}`}>
            <div className="page-title-row" data-testid="page-title-row">
              <PageTitleField value={docTitle} onCommit={commitTitle} />
            </div>
            {state.blocks.length === 0 ? (
              <div className="canvas-empty-state" data-testid="canvas-empty">
                <button
                  type="button"
                  className="canvas-empty-add"
                  data-testid="canvas-empty-add"
                  title="新增第一個區塊"
                  onClick={() => setEmptyPickerOpen((open) => !open)}
                >
                  +
                </button>
                {emptyPickerOpen && (
                  <div className="canvas-empty-picker" data-testid="canvas-empty-picker">
                    <div className="canvas-empty-picker-head">選擇要插入的積木</div>
                    {BLOCK_PALETTE.map((meta) => (
                      <button
                        key={meta.type}
                        type="button"
                        className="canvas-empty-picker-item"
                        data-testid={`empty-add-${meta.type}`}
                        onClick={() => addBlock(createBlockPreset(meta.type))}
                      >
                        <span>{meta.icon}</span>
                        <span>{meta.label}</span>
                        <span className="design-menu-add">+</span>
                      </button>
                    ))}
                    {DESIGN_CATALOG.map((item) => (
                      <button
                        key={item.kind}
                        type="button"
                        className="canvas-empty-picker-item"
                        data-testid={`empty-add-design-${item.kind}`}
                        onClick={() => addBlock(createDesignPreset(item.kind))}
                      >
                        <span>{item.icon}</span>
                        <span>{item.label}</span>
                        <span className="design-menu-add">+</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              state.blocks.map((block) => {
                const isSel = block._key === selectedBlock?._key
                const paperStyle = sectionPaperStyle(block)
                return (
                  <section
                    key={block._key}
                    className={`circular-section ${isSel ? 'is-selected' : ''}`}
                    style={paperStyle}
                    data-testid={`canvas-section-${block._key}`}
                    data-sanity={`path=${fieldName}[_key=="${block._key}"].${block._type}`}
                    onClick={() => selectSection(block)}
                  >
                    {isSel && (
                      <div className="section-label">
                        {block._type} · {block._key}
                        {isElementScope && selection?.blockKey === block._key
                          ? ` → ${selection.label}`
                          : ''}
                      </div>
                    )}

                    {block._type === 'heroSection' ? (
                      <div
                        className="hero-block"
                        style={{
                          backgroundImage: `url(${imageUrl(block.image, block.background || DEFAULT_HERO_BG)})`,
                        }}
                      >
                        <button
                          type="button"
                          className={`hero-media-overlay ${
                            selection?.blockKey === block._key && selection.target === 'hero-media'
                              ? 'is-selected'
                              : ''
                          }`}
                          style={elementCss(getElementStyle(block, 'hero-media'))}
                          data-testid={`hero-media-overlay-${block._key}`}
                          title="點選調整主視覺疊色／不透明度"
                          onClick={(event) => {
                            event.stopPropagation()
                            selectElement(block, 'hero-media', '主視覺疊色')
                          }}
                        />
                        <div className="hero-overlay">
                          <div className="hero-media-tools">
                            <ImageUploader
                              label="上傳首屏圖片"
                              image={block.image}
                              onUploaded={(image) =>
                                dispatch({
                                  type: 'update',
                                  key: block._key,
                                  changes: {image, background: image.url},
                                })
                              }
                            />
                          </div>
                          <TextStructureBar
                            id={`hero-heading-structure-${block._key}`}
                            label="標題結構"
                            testId={`hero-heading-structure-${block._key}`}
                            value={block.headingStructure || 'h1'}
                            onChange={(headingStructure) =>
                              dispatch({type: 'update', key: block._key, changes: {headingStructure}})
                            }
                          />
                          <EditableText
                            className={`text-block-content is-${block.headingStructure || 'h1'}`}
                            value={block.heading || ''}
                            style={elementCss(getElementStyle(block, 'heading'))}
                            selected={selection?.blockKey === block._key && selection.target === 'heading'}
                            onSelect={() => selectElement(block, 'heading', '標題')}
                            onCommit={(heading) => dispatch({type: 'update', key: block._key, changes: {heading}})}
                          />
                          <TextStructureBar
                            id={`hero-intro-structure-${block._key}`}
                            label="段落結構"
                            testId={`hero-intro-structure-${block._key}`}
                            value={block.introStructure || 'paragraph'}
                            onChange={(introStructure) =>
                              dispatch({type: 'update', key: block._key, changes: {introStructure}})
                            }
                          />
                          <EditableText
                            className={`text-block-content is-${block.introStructure || 'paragraph'}`}
                            value={block.intro || block.summary || ''}
                            style={elementCss(getElementStyle(block, 'intro'))}
                            selected={selection?.blockKey === block._key && selection.target === 'intro'}
                            onSelect={() => selectElement(block, 'intro', '段落')}
                            onCommit={(intro) =>
                              dispatch({type: 'update', key: block._key, changes: {intro, summary: intro}})
                            }
                          />
                          <div className="hero-buttons" onClick={(event) => event.stopPropagation()}>
                            {resolveHeroButtons(block).map((btn) => {
                              const btnTarget = `button:${btn._key}:label`
                              return (
                                <div key={btn._key} className="hero-button-row">
                                  <EditableText
                                    className="hero-cta"
                                    value={btn.label || '探索系列'}
                                    style={elementCss(getElementStyle(block, btnTarget))}
                                    selected={selection?.blockKey === block._key && selection.target === btnTarget}
                                    onSelect={() => selectElement(block, btnTarget, '按鈕文字')}
                                    onCommit={(label) => updateHeroButton(block._key, btn._key, {label})}
                                  />
                                  <ArrayRemoveBtn
                                    testId={`remove-hero-btn-${btn._key}`}
                                    onRemove={() => removeHeroButton(block._key, btn._key)}
                                  />
                                </div>
                              )
                            })}
                            <button
                              type="button"
                              className="hero-add-btn"
                              data-testid={`add-hero-btn-${block._key}`}
                              title="新增按鈕"
                              onClick={() => addHeroButton(block._key)}
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : block._type === 'lifeProposal' ? (
                      <div className="life-wrap">
                        <div className="new-block-tag">NEW BLOCK — 五大生活提案</div>
                        <EditableText
                          className="life-title"
                          value={block.heading || ''}
                          style={elementCss(getElementStyle(block, 'heading'))}
                          selected={selection?.blockKey === block._key && selection.target === 'heading'}
                          onSelect={() => selectElement(block, 'heading', '標題')}
                          onCommit={(heading) => dispatch({type: 'update', key: block._key, changes: {heading}})}
                        />
                        <EditableText
                          className="life-intro"
                          value={block.intro || ''}
                          style={elementCss(getElementStyle(block, 'intro'))}
                          selected={selection?.blockKey === block._key && selection.target === 'intro'}
                          onSelect={() => selectElement(block, 'intro', '段落')}
                          onCommit={(intro) => dispatch({type: 'update', key: block._key, changes: {intro}})}
                        />
                        <div className="life-grid-v2">
                          {(block.cards || []).map((card) => {
                            const titleTarget = `card:${card._key}:title`
                            const descTarget = `card:${card._key}:description`
                            const tagTarget = `card:${card._key}:tag`
                            return (
                              <div key={card._key} className="life-card-v2" data-testid={`life-card-${card._key}`}>
                                <div className="card-top">
                                  <div className="card-icon">{card.icon || '🍃'}</div>
                                  <EditableText
                                    className="card-tag"
                                    value={card.tag || ''}
                                    style={elementCss(getElementStyle(block, tagTarget))}
                                    selected={selection?.blockKey === block._key && selection.target === tagTarget}
                                    onSelect={() => selectElement(block, tagTarget, `卡片標籤`)}
                                    onCommit={(tag) => updateCard(block._key, card._key, {tag})}
                                  />
                                  <ArrayRemoveBtn
                                    testId={`remove-life-card-${card._key}`}
                                    onRemove={() => removeLifeCard(block._key, card._key)}
                                  />
                                </div>
                                <ImageUploader
                                  label="上傳提案圖"
                                  image={card.image}
                                  onUploaded={(image) => updateCard(block._key, card._key, {image})}
                                />
                                <div className="card-title-row">
                                  <EditableText
                                    className="card-title"
                                    value={card.title || ''}
                                    style={elementCss(getElementStyle(block, titleTarget))}
                                    selected={selection?.blockKey === block._key && selection.target === titleTarget}
                                    onSelect={() => selectElement(block, titleTarget, '卡片標題')}
                                    onCommit={(title) => updateCard(block._key, card._key, {title})}
                                  />
                                </div>
                                <EditableText
                                  className="card-desc"
                                  value={card.description || card.desc || ''}
                                  style={elementCss(getElementStyle(block, descTarget))}
                                  selected={selection?.blockKey === block._key && selection.target === descTarget}
                                  onSelect={() => selectElement(block, descTarget, '卡片段落')}
                                  onCommit={(description) =>
                                    updateCard(block._key, card._key, {description, desc: description})
                                  }
                                />
                                <div className="card-more">— {card.actionLabel || '看看這個提案'}</div>
                              </div>
                            )
                          })}
                        </div>
                        <ArrayFieldBar
                          label="新增提案卡片"
                          testId={`add-life-card-${block._key}`}
                          onAdd={() => addLifeCard(block._key)}
                        />
                      </div>
                    ) : block._type === 'richTextSection' ? (
                      <div className="generic-wrap richtext-wrap">
                        <EditableText
                          className="generic-heading"
                          value={block.heading || ''}
                          style={elementCss(getElementStyle(block, 'heading'))}
                          selected={selection?.blockKey === block._key && selection.target === 'heading'}
                          onSelect={() => selectElement(block, 'heading', '標題')}
                          onCommit={(heading) => dispatch({type: 'update', key: block._key, changes: {heading}})}
                        />
                        <ImageUploader
                          label="上傳圖文配圖"
                          image={block.image}
                          onUploaded={(image) => dispatch({type: 'update', key: block._key, changes: {image}})}
                        />
                        <EditableText
                          className="generic-intro"
                          value={block.intro || plainBodyFromBlocks(block.body)}
                          style={elementCss(getElementStyle(block, 'intro'))}
                          selected={selection?.blockKey === block._key && selection.target === 'intro'}
                          onSelect={() => selectElement(block, 'intro', '段落')}
                          onCommit={(intro) => updateRichIntro(block, intro)}
                        />
                      </div>
                    ) : block._type === 'imageSection' ? (
                      <div className="generic-wrap">
                        <div className="image-media-wrap">
                          <GalleryUploader
                            label="多選上傳圖庫"
                            images={resolveGalleryImages(block)}
                            onChange={(images) =>
                              dispatch({
                                type: 'update',
                                key: block._key,
                                changes: {images, image: images[0] || block.image},
                              })
                            }
                          />
                          <button
                            type="button"
                            className={`image-media-overlay ${
                              selection?.blockKey === block._key && selection.target === 'image-media'
                                ? 'is-selected'
                                : ''
                            }`}
                            style={elementCss(getElementStyle(block, 'image-media'))}
                            data-testid={`image-media-overlay-${block._key}`}
                            title="點選調整圖片疊色／不透明度"
                            onClick={(event) => {
                              event.stopPropagation()
                              selectElement(block, 'image-media', '圖片疊色')
                            }}
                          />
                        </div>
                        <EditableText
                          className="generic-heading"
                          value={block.caption || block.heading || ''}
                          style={elementCss(getElementStyle(block, 'caption'))}
                          selected={selection?.blockKey === block._key && selection.target === 'caption'}
                          onSelect={() => selectElement(block, 'caption', '圖片說明')}
                          onCommit={(caption) => dispatch({type: 'update', key: block._key, changes: {caption}})}
                        />
                        <EditableText
                          className="generic-intro"
                          value={block.intro || ''}
                          style={elementCss(getElementStyle(block, 'intro'))}
                          selected={selection?.blockKey === block._key && selection.target === 'intro'}
                          onSelect={() => selectElement(block, 'intro', '段落')}
                          onCommit={(intro) => dispatch({type: 'update', key: block._key, changes: {intro}})}
                        />
                      </div>
                    ) : block._type === 'productCalloutSection' ? (
                      <div className="generic-wrap product-wrap">
                        <ImageUploader
                          label="上傳商品圖"
                          image={block.image}
                          onUploaded={(image) => dispatch({type: 'update', key: block._key, changes: {image}})}
                        />
                        <EditableText
                          className="generic-heading"
                          value={block.heading || ''}
                          style={elementCss(getElementStyle(block, 'heading'))}
                          selected={selection?.blockKey === block._key && selection.target === 'heading'}
                          onSelect={() => selectElement(block, 'heading', '商品標題')}
                          onCommit={(heading) => dispatch({type: 'update', key: block._key, changes: {heading}})}
                        />
                        <EditableText
                          className="generic-intro"
                          value={block.overrideSummary || block.intro || ''}
                          style={elementCss(getElementStyle(block, 'intro'))}
                          selected={selection?.blockKey === block._key && selection.target === 'intro'}
                          onSelect={() => selectElement(block, 'intro', '商品說明')}
                          onCommit={(overrideSummary) =>
                            dispatch({
                              type: 'update',
                              key: block._key,
                              changes: {overrideSummary, intro: overrideSummary},
                            })
                          }
                        />
                        <EditableText
                          className="hero-cta"
                          value={block.label || '查看商品'}
                          style={elementCss(getElementStyle(block, 'cta'))}
                          selected={selection?.blockKey === block._key && selection.target === 'cta'}
                          onSelect={() => selectElement(block, 'cta', '行動文字')}
                          onCommit={(label) => dispatch({type: 'update', key: block._key, changes: {label}})}
                        />
                      </div>
                    ) : block._type === 'callToActionSection' ? (
                      <div className="generic-wrap">
                        <EditableText
                          className="generic-heading"
                          value={block.heading || ''}
                          style={elementCss(getElementStyle(block, 'heading'))}
                          selected={selection?.blockKey === block._key && selection.target === 'heading'}
                          onSelect={() => selectElement(block, 'heading', '標題')}
                          onCommit={(heading) => dispatch({type: 'update', key: block._key, changes: {heading}})}
                        />
                        <EditableText
                          className="generic-intro"
                          value={block.intro || (typeof block.body === 'string' ? block.body : '') || ''}
                          style={elementCss(getElementStyle(block, 'intro'))}
                          selected={selection?.blockKey === block._key && selection.target === 'intro'}
                          onSelect={() => selectElement(block, 'intro', '段落')}
                          onCommit={(intro) =>
                            dispatch({type: 'update', key: block._key, changes: {intro, body: intro as any}})
                          }
                        />
                        <EditableText
                          className="hero-cta"
                          value={block.label || block.ctaLabel || '免費諮詢'}
                          style={elementCss(getElementStyle(block, 'cta'))}
                          selected={selection?.blockKey === block._key && selection.target === 'cta'}
                          onSelect={() => selectElement(block, 'cta', '按鈕文字')}
                          onCommit={(label) =>
                            dispatch({type: 'update', key: block._key, changes: {label, ctaLabel: label}})
                          }
                        />
                      </div>
                    ) : block._type === 'textBlock' ? (
                      <div className="text-block-wrap" data-testid="text-block">
                        <div className="text-structure-bar" onClick={(event) => event.stopPropagation()}>
                          <label htmlFor={`text-structure-${block._key}`}>文字結構</label>
                          <select
                            id={`text-structure-${block._key}`}
                            className="text-structure-select"
                            data-testid={`text-structure-${block._key}`}
                            value={block.textStructure || 'paragraph'}
                            onChange={(event) =>
                              dispatch({
                                type: 'update',
                                key: block._key,
                                changes: {
                                  textStructure: event.target.value as CanvasBlock['textStructure'],
                                },
                              })
                            }
                          >
                            {TEXT_STRUCTURE_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <EditableText
                          className={`text-block-content is-${block.textStructure || 'paragraph'}`}
                          value={block.text || ''}
                          style={elementCss(getElementStyle(block, 'text'))}
                          selected={selection?.blockKey === block._key && selection.target === 'text'}
                          onSelect={() => selectElement(block, 'text', '文字內容')}
                          onCommit={(text) => dispatch({type: 'update', key: block._key, changes: {text}})}
                        />
                      </div>
                    ) : block._type === 'designBlock' ? (
                      <div className={`design-block-wrap kind-${block.designKind || 'accordion'}`} data-testid="design-block">
                        <div className="design-block-head">
                          <span className="design-block-icon">{designIcon(block.designKind)}</span>
                          <EditableText
                            className="generic-heading"
                            value={block.heading || designLabel(block.designKind)}
                            style={elementCss(getElementStyle(block, 'heading'))}
                            selected={selection?.blockKey === block._key && selection.target === 'heading'}
                            onSelect={() => selectElement(block, 'heading', '設計標題')}
                            onCommit={(heading) => dispatch({type: 'update', key: block._key, changes: {heading}})}
                          />
                        </div>
                        {block.designKind !== 'separator' && (
                          <EditableText
                            className="generic-intro"
                            value={block.intro || ''}
                            style={elementCss(getElementStyle(block, 'intro'))}
                            selected={selection?.blockKey === block._key && selection.target === 'intro'}
                            onSelect={() => selectElement(block, 'intro', '設計說明')}
                            onCommit={(intro) => dispatch({type: 'update', key: block._key, changes: {intro}})}
                          />
                        )}
                        {block.designKind === 'separator' ? (
                          <hr className="design-separator" />
                        ) : block.designKind === 'multiColumn' ? (
                          <MultiColumnBlock
                            block={block}
                            selection={selection}
                            onSelectElement={(target, label) => selectElement(block, target, label)}
                            onSelectColumn={(columnKey) => selectColumnShell(block, columnKey)}
                            onApplyLayout={(layoutId) => applyColumnLayout(block._key, layoutId)}
                            onUpdateColumn={(itemKey, changes) => updateColumn(block._key, itemKey, changes)}
                            onAddColumn={() => addColumn(block._key)}
                            onRemoveColumn={(itemKey) => removeColumn(block._key, itemKey)}
                            onUpdateNestedBlock={(columnKey, nestedKey, changes) =>
                              patchColumnNestedBlock(block._key, columnKey, nestedKey, changes)
                            }
                            onRemoveNestedBlock={(columnKey, nestedKey) =>
                              removeColumnNestedBlock(block._key, columnKey, nestedKey)
                            }
                            renderEmbeddedMultiColumn={(nestedBlock) =>
                              renderEmbeddedMultiColumn(block, nestedBlock)
                            }
                          />
                        ) : block.designKind === 'buttonGroup' ? (
                          <div className="design-button-group">
                            {(block.items || []).map((item) => (
                              <div key={item._key} className="design-button-chip-row">
                                <div className="design-button-chip">{item.label || item.title || '按鈕'}</div>
                                <ArrayRemoveBtn
                                  testId={`remove-design-btn-${item._key}`}
                                  onRemove={() => removeDesignItem(block._key, item._key)}
                                />
                              </div>
                            ))}
                            <ArrayFieldBar
                              label="新增按鈕"
                              testId={`add-design-btn-${block._key}`}
                              onAdd={() =>
                                dispatch({
                                  type: 'update',
                                  key: block._key,
                                  changes: {
                                    items: [
                                      ...(block.items || []),
                                      {_key: createKey(), title: '新按鈕', label: '新按鈕', url: '#'},
                                    ],
                                  },
                                })
                              }
                            />
                          </div>
                        ) : (
                          <div
                            className={`design-items kind-${block.designKind || 'row'}`}
                            style={
                              block.designKind === 'multiColumn' ||
                              block.designKind === 'gridDisplay' ||
                              block.designKind === 'gridLayout'
                                ? {gridTemplateColumns: `repeat(${block.columnCount || 3}, 1fr)`}
                                : undefined
                            }
                          >
                            {(block.items || []).map((item) => {
                              const titleTarget = `item:${item._key}:title`
                              const bodyTarget = `item:${item._key}:body`
                              return (
                                <div key={item._key} className="design-item-card">
                                  <div className="design-item-head">
                                    <ArrayRemoveBtn
                                      testId={`remove-design-item-${item._key}`}
                                      onRemove={() => removeDesignItem(block._key, item._key)}
                                    />
                                  </div>
                                  <EditableText
                                    className="card-title"
                                    value={item.title || ''}
                                    style={elementCss(getElementStyle(block, titleTarget))}
                                    selected={selection?.blockKey === block._key && selection.target === titleTarget}
                                    onSelect={() => selectElement(block, titleTarget, '項目標題')}
                                    onCommit={(title) => {
                                      const items = (block.items || []).map((entry) =>
                                        entry._key === item._key ? {...entry, title} : entry,
                                      )
                                      dispatch({type: 'update', key: block._key, changes: {items}})
                                    }}
                                  />
                                  <EditableText
                                    className="card-desc"
                                    value={item.body || ''}
                                    style={elementCss(getElementStyle(block, bodyTarget))}
                                    selected={selection?.blockKey === block._key && selection.target === bodyTarget}
                                    onSelect={() => selectElement(block, bodyTarget, '項目內容')}
                                    onCommit={(body) => {
                                      const items = (block.items || []).map((entry) =>
                                        entry._key === item._key ? {...entry, body} : entry,
                                      )
                                      dispatch({type: 'update', key: block._key, changes: {items}})
                                    }}
                                  />
                                </div>
                              )
                            })}
                            <ArrayFieldBar
                              label="新增項目"
                              testId={`add-design-item-${block._key}`}
                              onAdd={() => addDesignItem(block._key)}
                            />
                          </div>
                        )}
                      </div>
                    ) : isBuyforyousDedicatedType(block._type) ? (
                      renderBuyforyousBlock(block._type, {
                        block: block as unknown as BuyforyousCanvasCtx['block'],
                        selection,
                        EditableText,
                        elementCss,
                        getElementStyle: (target) => getElementStyle(block, target),
                        isSelected: (target) =>
                          selection?.blockKey === block._key && selection.target === target,
                        selectElement: (target, label) => selectElement(block, target, label),
                        update: (changes) =>
                          dispatch({type: 'update', key: block._key, changes: changes as Partial<CanvasBlock>}),
                        createKey,
                        blockLabel: (type, b) => blockLabel(type, b as CanvasBlock | undefined),
                      } satisfies BuyforyousCanvasCtx)
                    ) : BUYFORYOUS_BLOCK_REGISTRY[block._type] ? (
                      <div className="generic-wrap bfy-legacy-wrap">
                        <div className="bfy-type-chip">
                          {blockIcon(block._type, block)} {blockLabel(block._type, block)}
                        </div>
                        <p className="bfy-legacy-hint">{buyforyousLegacyBlockHint(block)}</p>
                        <EditableText
                          className="generic-heading"
                          value={block.heading || block.caption || block.title || blockLabel(block._type, block)}
                          style={elementCss(getElementStyle(block, 'heading'))}
                          selected={selection?.blockKey === block._key && selection.target === 'heading'}
                          onSelect={() => selectElement(block, 'heading', '標題')}
                          onCommit={(heading) => dispatch({type: 'update', key: block._key, changes: {heading, title: heading}})}
                        />
                        <EditableText
                          className="generic-intro"
                          value={block.intro || block.summary || block.subtitle || block.caption || ''}
                          style={elementCss(getElementStyle(block, 'intro'))}
                          selected={selection?.blockKey === block._key && selection.target === 'intro'}
                          onSelect={() => selectElement(block, 'intro', '段落')}
                          onCommit={(intro) => dispatch({type: 'update', key: block._key, changes: {intro, subtitle: intro}})}
                        />
                      </div>
                    ) : (
                      <div className="generic-wrap">
                        <EditableText
                          className="generic-heading"
                          value={block.heading || block.caption || blockLabel(block._type, block)}
                          style={elementCss(getElementStyle(block, 'heading'))}
                          selected={selection?.blockKey === block._key && selection.target === 'heading'}
                          onSelect={() => selectElement(block, 'heading', '標題')}
                          onCommit={(heading) => dispatch({type: 'update', key: block._key, changes: {heading}})}
                        />
                        <EditableText
                          className="generic-intro"
                          value={block.intro || block.summary || block.caption || ''}
                          style={elementCss(getElementStyle(block, 'intro'))}
                          selected={selection?.blockKey === block._key && selection.target === 'intro'}
                          onSelect={() => selectElement(block, 'intro', '段落')}
                          onCommit={(intro) => dispatch({type: 'update', key: block._key, changes: {intro}})}
                        />
                      </div>
                    )}

                    {isSel && (
                      <div className="section-actions">
                        <button
                          type="button"
                          title="刪除區塊"
                          data-testid={`remove-${block._key}`}
                          onMouseDown={(event) => {
                            event.preventDefault()
                            event.stopPropagation()
                            blurCanvasEditors()
                          }}
                          onClick={(event) => {
                            event.stopPropagation()
                            removeBlock(block._key)
                          }}
                        >
                          ✕
                        </button>
                      </div>
                    )}
                  </section>
                )
              })
            )}
          </div>
          </div>
        </main>

        <aside className={`floating-editor ${editorOpen ? '' : 'is-collapsed'}`} data-testid="circular-right">
          <button
            type="button"
            className="floating-head"
            data-testid="floating-editor-toggle"
            onClick={() => setEditorOpen((open) => !open)}
          >
            <span>{editorOpen ? '▾' : '▸'} FLOATING EDITOR</span>
          </button>

          {editorOpen && selectedBlock && selection ? (
            <div className="floating-editor-body">
              <div className="floating-selected" data-testid="floating-selected">
                <div className="sel-icon">{blockIcon(selectedBlock._type, selectedBlock)}</div>
                <div>
                  <div className="sel-label">
                    {isElementScope ? selection.label : blockLabel(selectedBlock._type, selectedBlock)}
                  </div>
                  <div className="sel-key">
                    {isElementScope
                      ? `target == "${selection.target}"`
                      : `_key == "${selectedBlock._key}" · 區塊外殼`}
                  </div>
                </div>
              </div>

              <div className="scope-hint" data-testid="scope-hint">
                {isColumnShell
                  ? '目前編輯：欄位外殼（背景／內距／外距／不透明度）。'
                  : isMediaOverlayTarget
                    ? '目前編輯：圖片疊色層（疊加色／不透明度）。'
                    : isElementScope
                      ? '目前編輯：元素樣式（文字色／背景色／字級／不透明度等）。'
                      : '目前編輯：區塊外殼（背景／欄位比例／內距／外距／圓角／不透明度）。'}
              </div>

              {isColumnShell ? (
                <>
                  <ColorPickerPanel
                    title="選色器 · 欄位背景"
                    value={activeColumnStyle.backgroundColor || '#fafafa'}
                    onChange={(backgroundColor) => applyStyle({backgroundColor})}
                  />

                  <div className="editor-group">
                    <div className="group-label">
                      PADDING <span>{activeColumnStyle.padding || '12px'}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={120}
                      value={parseInt(activeColumnStyle.padding || '12', 10)}
                      data-testid="column-padding-range"
                      onChange={(event) => applyStyle({padding: `${event.target.value}px`})}
                    />
                  </div>

                  <div className="editor-group">
                    <div className="group-label">
                      MARGIN <span>{activeColumnStyle.margin || '0px'}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={120}
                      value={parseInt(activeColumnStyle.margin || '0', 10)}
                      data-testid="column-margin-range"
                      onChange={(event) => applyStyle({margin: `${event.target.value}px`})}
                    />
                  </div>
                </>
              ) : isElementScope ? (
                <>
                  {isMediaOverlayTarget ? (
                    <ColorPickerPanel
                      title="選色器 · 疊加色"
                      value={activeElementStyle.backgroundColor || '#111827'}
                      onChange={(backgroundColor) => applyStyle({backgroundColor})}
                    />
                  ) : (
                    <>
                  <ColorPickerPanel
                    title="選色器 · 文字"
                    value={activeElementStyle.textColor || '#111827'}
                    onChange={(textColor) => applyStyle({textColor})}
                  />

                  <ColorPickerPanel
                    title="選色器 · 背景"
                    value={activeElementStyle.backgroundColor || '#ffffff'}
                    onChange={(backgroundColor) => applyStyle({backgroundColor})}
                  />

                  <div className="editor-group">
                    <div className="group-label">
                      字級 <span>{activeElementStyle.fontSize || '繼承'}</span>
                    </div>
                    <div className="chip-row">
                      {FONT_SIZES.map((size) => (
                        <button
                          key={size}
                          type="button"
                          className={`chip ${activeElementStyle.fontSize === size ? 'active' : ''}`}
                          data-testid={`font-size-${size}`}
                          onClick={() => applyStyle({fontSize: size})}
                        >
                          {size}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="editor-group">
                    <div className="group-label">粗體</div>
                    <div className="align-row">
                      {[
                        {label: '一般', value: '400'},
                        {label: '半粗', value: '600'},
                        {label: '粗體', value: '700'},
                      ].map((item) => (
                        <button
                          key={item.value}
                          type="button"
                          className={`align-btn ${activeElementStyle.fontWeight === item.value ? 'active' : ''}`}
                          data-testid={`font-weight-${item.value}`}
                          onClick={() => applyStyle({fontWeight: item.value})}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="editor-group">
                    <div className="group-label">
                      行高 <span>{activeElementStyle.lineHeight || '1.6'}</span>
                    </div>
                    <input
                      type="range"
                      min={12}
                      max={28}
                      step={1}
                      value={Math.round(parseFloat(activeElementStyle.lineHeight || '1.6') * 10)}
                      data-testid="line-height-range"
                      onChange={(event) =>
                        applyStyle({lineHeight: String(Number(event.target.value) / 10)})
                      }
                    />
                  </div>

                  <div className="editor-group">
                    <div className="group-label">
                      字距 <span>{activeElementStyle.letterSpacing || '0'}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={20}
                      value={parseFloat(activeElementStyle.letterSpacing || '0') * 10 || 0}
                      data-testid="letter-spacing-range"
                      onChange={(event) =>
                        applyStyle({letterSpacing: `${Number(event.target.value) / 10}em`})
                      }
                    />
                  </div>

                  <div className="editor-group">
                    <div className="group-label">斜體／裝飾</div>
                    <div className="align-row">
                      {[
                        {label: '一般', fontStyle: 'normal', textDecoration: activeElementStyle.textDecoration},
                        {label: '斜體', fontStyle: 'italic', textDecoration: activeElementStyle.textDecoration},
                      ].map((item) => (
                        <button
                          key={item.label}
                          type="button"
                          className={`align-btn ${activeElementStyle.fontStyle === item.fontStyle ? 'active' : ''}`}
                          data-testid={`font-style-${item.fontStyle}`}
                          onClick={() => applyStyle({fontStyle: item.fontStyle})}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                    <div className="align-row" style={{marginTop: 8}}>
                      {[
                        {label: '無', value: 'none'},
                        {label: '底線', value: 'underline'},
                        {label: '刪除線', value: 'line-through'},
                      ].map((item) => (
                        <button
                          key={item.value}
                          type="button"
                          className={`align-btn ${(activeElementStyle.textDecoration || 'none') === item.value ? 'active' : ''}`}
                          data-testid={`text-decoration-${item.value}`}
                          onClick={() => applyStyle({textDecoration: item.value})}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="editor-group">
                    <div className="group-label">對齊</div>
                    <div className="align-row">
                      {(['left', 'center', 'right'] as const).map((align) => (
                        <button
                          key={align}
                          type="button"
                          className={`align-btn ${activeElementStyle.textAlign === align ? 'active' : ''}`}
                          data-testid={`align-${align}`}
                          onClick={() => applyStyle({textAlign: align})}
                        >
                          {align}
                        </button>
                      ))}
                    </div>
                  </div>
                    </>
                  )}
                </>
              ) : (
                <>
                  <ColorPickerPanel
                    title="選色器 · 區塊背景"
                    value={selectedBlock.displayStyle?.backgroundColor || '#ffffff'}
                    onChange={(backgroundColor) => applyStyle({backgroundColor})}
                  />

                  <ColorPickerPanel
                    title="選色器 · 區塊文字色"
                    value={selectedBlock.displayStyle?.textColor || '#111827'}
                    onChange={(textColor) => applyStyle({textColor})}
                  />

                  <div className="editor-group" data-testid="section-font-size-control">
                    <div className="group-label">
                      全區字級 <span>{selectedBlock.displayStyle?.fontSize || '依積木預設'}</span>
                    </div>
                    <div className="chip-row">
                      {FONT_SIZES.map((size) => (
                        <button
                          key={size}
                          type="button"
                          className={`chip ${selectedBlock.displayStyle?.fontSize === size ? 'active' : ''}`}
                          data-testid={`section-font-size-${size}`}
                          onClick={() => applyStyle({fontSize: size})}
                        >
                          {size}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="editor-group" data-testid="section-typography-control">
                    <div className="group-label">全區文字樣式</div>
                    <div className="align-row">
                      {[
                        {label: '一般', value: '400'},
                        {label: '半粗', value: '600'},
                        {label: '粗體', value: '700'},
                      ].map((item) => (
                        <button
                          key={item.value}
                          type="button"
                          className={`align-btn ${selectedBlock.displayStyle?.fontWeight === item.value ? 'active' : ''}`}
                          data-testid={`section-font-weight-${item.value}`}
                          onClick={() => applyStyle({fontWeight: item.value})}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                    <div className="align-row" style={{marginTop: 8}}>
                      {(['left', 'center', 'right'] as const).map((align) => (
                        <button
                          key={align}
                          type="button"
                          className={`align-btn ${selectedBlock.displayStyle?.textAlign === align ? 'active' : ''}`}
                          data-testid={`section-align-${align}`}
                          onClick={() => applyStyle({textAlign: align})}
                        >
                          {align}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="editor-group">
                    <div className="group-label">
                      全區行高 <span>{selectedBlock.displayStyle?.lineHeight || '1.6'}</span>
                    </div>
                    <input
                      type="range"
                      min={12}
                      max={28}
                      step={1}
                      value={Math.round(parseFloat(selectedBlock.displayStyle?.lineHeight || '1.6') * 10)}
                      data-testid="section-line-height-range"
                      onChange={(event) => applyStyle({lineHeight: String(Number(event.target.value) / 10)})}
                    />
                  </div>

                  <div className="editor-group">
                    <div className="group-label">
                      全區字距 <span>{selectedBlock.displayStyle?.letterSpacing || '0'}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={20}
                      value={parseFloat(selectedBlock.displayStyle?.letterSpacing || '0') * 10 || 0}
                      data-testid="section-letter-spacing-range"
                      onChange={(event) => applyStyle({letterSpacing: `${Number(event.target.value) / 10}em`})}
                    />
                  </div>

                  <div className="editor-group">
                    <div className="group-label">全區斜體／裝飾</div>
                    <div className="align-row">
                      {[
                        {label: '一般', value: 'normal'},
                        {label: '斜體', value: 'italic'},
                      ].map((item) => (
                        <button
                          key={item.value}
                          type="button"
                          className={`align-btn ${(selectedBlock.displayStyle?.fontStyle || 'normal') === item.value ? 'active' : ''}`}
                          onClick={() => applyStyle({fontStyle: item.value})}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                    <div className="align-row" style={{marginTop: 8}}>
                      {[
                        {label: '無', value: 'none'},
                        {label: '底線', value: 'underline'},
                        {label: '刪除線', value: 'line-through'},
                      ].map((item) => (
                        <button
                          key={item.value}
                          type="button"
                          className={`align-btn ${(selectedBlock.displayStyle?.textDecoration || 'none') === item.value ? 'active' : ''}`}
                          onClick={() => applyStyle({textDecoration: item.value})}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {selectedBlock.designKind === 'multiColumn' &&
                  (selectedBlock.columnRatios || []).length > 0 ? (
                    <div className="editor-group" data-testid="column-ratio-controls">
                      <div className="group-label">欄位比例</div>
                      {(selectedBlock.columnRatios || []).map((ratio, index) => (
                        <label key={`ratio-${index}`} className="column-ratio-row">
                          <span>欄 {index + 1}</span>
                          <input
                            type="range"
                            min={1}
                            max={4}
                            value={ratio}
                            data-testid={`column-ratio-${index}`}
                            onChange={(event) => {
                              const next = [...(selectedBlock.columnRatios || [])]
                              next[index] = Number(event.target.value)
                              updateColumnRatios(selectedBlock._key, next)
                            }}
                          />
                          <span>{ratio}fr</span>
                        </label>
                      ))}
                    </div>
                  ) : null}

                  <div className="editor-group">
                    <div className="group-label">
                      PADDING <span>{selectedBlock.displayStyle?.padding || '48px'}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={120}
                      value={parseInt(selectedBlock.displayStyle?.padding || '48', 10)}
                      data-testid="padding-range"
                      onChange={(event) => applyStyle({padding: `${event.target.value}px`})}
                    />
                  </div>

                  <div className="editor-group">
                    <div className="group-label">
                      MARGIN <span>{selectedBlock.displayStyle?.margin || '0px'}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={120}
                      value={parseInt(selectedBlock.displayStyle?.margin || '0', 10)}
                      data-testid="margin-range"
                      onChange={(event) => applyStyle({margin: `${event.target.value}px`})}
                    />
                  </div>

                  <div className="editor-group">
                    <div className="group-label">
                      RADIUS <span>{selectedBlock.displayStyle?.borderRadius || '16px'}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={64}
                      value={parseInt(selectedBlock.displayStyle?.borderRadius || '16', 10)}
                      data-testid="radius-range"
                      onChange={(event) => applyStyle({borderRadius: `${event.target.value}px`})}
                    />
                  </div>
                </>
              )}

              <OpacityControl
                value={activeEditingStyle.opacity}
                onChange={(opacity) => applyStyle({opacity})}
              />

              <div className="data-path" data-testid="data-path">
                <div className="path-title">DATA-SANITY PATH</div>
                <code>
                  {isElementScope
                    ? `path=${fieldName}[_key=="${selectedBlock._key}"].elementStyles[target=="${selection.target}"]`
                    : `path=${fieldName}[_key=="${selectedBlock._key}"].${selectedBlock._type}`}
                </code>
                <div className="path-sub">
                  {isColumnShell
                    ? '欄位外殼：背景／內距／外距／不透明度'
                    : isMediaOverlayTarget
                      ? '圖片疊色：疊加色／不透明度'
                      : isElementScope
                        ? '元素樣式：文字色／背景色／字級／不透明度等'
                        : '區塊外殼：背景／欄位比例／內距／外距／圓角／不透明度'}
                </div>
              </div>
            </div>
          ) : editorOpen ? (
            <div className="floating-editor-body">
              <div className="empty-paper">請在畫布點選標題、段落或區塊</div>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
    </CanvasErrorBoundary>
  )
}

export const ContentCanvas = CanvasEditor

export const SeoChecklist: UserViewComponent = ({document}) => {
  const doc = (document.displayed || {}) as {title?: string}
  return <div style={{padding: 24}}>SEO 檢查 — 標題: {doc.title || '（未命名）'}</div>
}

export const createSectionPreset = createBlockPreset
export const validateImageUpload = (file?: {type?: string; size?: number}) => {
  if (!file) return {ok: false, reason: '缺少檔案'}
  if (file.type && !file.type.startsWith('image/')) return {ok: false, reason: '僅允許圖片'}
  if (typeof file.size === 'number' && file.size > 8 * 1024 * 1024) return {ok: false, reason: '檔案過大'}
  return {ok: true}
}
