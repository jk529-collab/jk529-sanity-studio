import {
  Component,
  Fragment,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ChangeEvent,
  type MouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react'
import {createPortal} from 'react-dom'
import {useClient, useCurrentUser, useDocumentOperation} from 'sanity'
import {loadProductTemplateBlocks} from '../lib/product-template'
import {useRouter} from 'sanity/router'
import type {SanityClient} from '@sanity/client'
import {createPreviewSecret} from '@sanity/preview-url-secret/create-secret'
import {
  urlSearchParamPreviewPathname,
  urlSearchParamPreviewPerspective,
  urlSearchParamPreviewSecret,
} from '@sanity/preview-url-secret/constants'
import type {UserViewComponent} from 'sanity/structure'
import './canvas-layout.css'
import {StructureBoxGeometry, StructureContentWidth, MediaLibraryModal} from './StructureInspectorControls'
import {CanvasImage, mergeGalleryItems} from './canvas-image'
import {ProductPacksEditor, ProductPacksProvider, readPackRows, selectedSpecBlock, SpecBlockOptions, type ProductPackRow} from './product-packs'
import {validatePageSeo} from '../lib/canvas-seo'
import type {CanvasBlock as SeoCanvasBlock} from '../lib/canvas-block-model'
import {ExtraImagesProvider, ImageAnchor, splitPicked, useExtraImagesSink, type PickedImage} from './image-multi-select'
import {PREVIEW_ORIGIN, CANVAS_PREVIEW_SECRET_ID, previewOriginForSite} from './canvas-config'
import {portableTextPlain, stringToPortableBlocks} from '../lib/portable-text-plain'
import {collectCanvasTocHeadings} from '../lib/canvas-toc'
import {BUYFORYOUS_BLOCK_REGISTRY, BUYFORYOUS_PALETTE} from './buyforyousBlockRegistry'
import {TEXT_STRUCTURE_OPTIONS} from './text-structure'
import {
  COLUMN_LAYOUTS,
  COLUMN_MIN_PERCENT,
  columnRatiosToPercents,
  columnRatioLabel,
  ColumnLayoutPicker,
  canvasColumnsFromCount,
  canvasColumnsFromLayout,
} from './column-layout-presets'
export {
  COLUMN_LAYOUTS,
  COLUMN_MIN_PERCENT,
  columnRatiosToPercents,
  columnRatioLabel,
  ColumnLayoutPicker,
  canvasColumnsFromLayout,
  canvasColumnsFromCount,
} from './column-layout-presets'
import {BLOCK_SHADOW_PRESETS, blockShadowVar, effectiveSurfaceStyle, isLegacyAutoSurface, normalizeBlockShadow} from '../lib/block-surface'
import {alignHorizontalMargins} from '../lib/text-appearance'
import {DEFAULT_TEXT_STRUCTURE_SIZES, textStructureDefaultSize} from '../lib/text-structure-sizes'
import {TextStructureSizesProvider, useTextStructureSizes} from './text-structure-sizes-context'
import {useSiteBackgroundVar} from './site-background'
import {useLayoutDefaultsVars} from './layout-defaults-vars'
import {LAYOUT_DEFAULTS, LAYOUT_VAR} from '../lib/layout-defaults'
import {cellSpan, columnsGridInfo, gridTemplateCss, COLUMNS_GRID_LABELS} from '../lib/columns-grid'
import {readShape, shapeReactStyle} from '../lib/shape-block'
import {
  buyforyousBlockSubtitle,
  CanvasDesignButtonGroup,
  extendBuyforyousPreset,
  isBuyforyousDedicatedType,
  renderBuyforyousBlock,
  type BuyforyousCanvasCtx,
} from './buyforyousCanvasBlocks'
// BuyforyousCanvasCtx used by CanvasColumnChildBrick host renderer
import {
  canvasButtonTarget,
  clickBelongsToBrick,
  designButtonTarget,
  readCanvasButtonKey,
  readDesignButtonKey,
  readNestedButtonRef,
} from './button-edit'
import {
  FloatingBlockContentFields,
  FloatingInspectorTabBar,
  FloatingPageTab,
  type ActivePropertyFocus,
  type FloatingInspectorTab,
  type PanelBlock,
  type ProductCardFields,
  type PostFeaturedImageFields,
} from './FloatingRightPanel'
import {AgentGuideCanvas} from './AgentGuideCanvas'
import {isAgentGuideBlock} from '../lib/agent-guide-face'
import {guideOutline, setGuideHeadingLevel} from '../lib/guide-outline'
import {CanvasCodeEditorSplitView, CanvasLiveFrame} from '../components/CanvasCodeEditorSplitView'
import {HtmlToBlocksIntake} from '../components/html-to-blocks-input'
import {canUseHtmlTools} from '../lib/html-tools-access'
import {sanitizeStudioHtml} from '../lib/sanitize-studio-html'
import {isUnserializedPlaceholder, seedCodeFieldsFromBlock} from '../lib/canvas-block-to-html'
import {stripLivePreviewMarkup} from '../lib/live-preview-document'
import {editorHint} from '../lib/product-template'
import {
  BlockToolbarProvider,
  BlockToolbarSlot,
  ContainerPasteButton,
  InsertMarker,
  containerDropProps,
  sameContainer as sameSpotContainer,
  spotBeside,
  type InsertSpot,
  copyBlockToClipboard,
  copyStyleToClipboard,
  cloneWithFreshKeys,
  insertBlockBeside,
  isTypingTarget,
  locateBlock,
  nearestLocatableBlock,
  matchBlockCommand,
  moveBlockBy,
  moveBlockTo,
  patchBlockInTree,
  readBlockClipboard,
  readStyleClipboard,
  removeBlockFromTree,
  sameContent,
  ungroupAllSectionBlocks,
  ungroupSectionBlock,
  type BlockCommandId,
  type BlockToolbarHost,
  type TreeBlock,
  useBlockToolbarHost,
} from './blockToolbar'
import {InlineRichText, restylePortable, structureFromPtStyle, structureToPtStyle, textBlockLinkPatch, textBlockToPortable, textLinkToPortable} from './inline-rich-text'

export type DisplayStyle = {
  textAlign?: 'left' | 'center' | 'right'
  textColor?: string
  backgroundColor?: string
  highlightColor?: string
  padding?: string
  margin?: string
  paddingTop?: string
  paddingRight?: string
  paddingBottom?: string
  paddingLeft?: string
  marginTop?: string
  marginRight?: string
  marginBottom?: string
  marginLeft?: string
  borderRadius?: string
  borderWidth?: string
  borderStyle?: string
  borderColor?: string
  /** 單邊框線（CSS 簡寫，例如 1px solid #d9deea） */
  borderTop?: string
  borderRight?: string
  borderBottom?: string
  borderLeft?: string
  opacity?: string
  fontSize?: string
  fontWeight?: string
  lineHeight?: string
  letterSpacing?: string
  fontStyle?: string
  textDecoration?: string
  /** 寬度（例如按鈕 auto）與超出裁切（hidden 配合圓角） */
  width?: string
  overflow?: string
  /** 'custom'：使用者在右側「背景／框線／陰影」改過（見 sanity/lib/block-surface.ts）。 */
  surface?: string
  /** 陰影預設：none | sm | md | lg */
  boxShadow?: string
  /** 卡片類區塊內部卡片外框：on | off（預設 off） */
  cardFrame?: string
  /** 圖片疊加色與不透明度 */
  overlayColor?: string
  overlayOpacity?: string
}

export type ElementStyleEntry = {_key?: string; target: string; style?: DisplayStyle}

export type ImageValue = {
  _key?: string
  _type?: string
  asset?: {_type?: 'reference'; _ref?: string}
  alt?: string
  url?: string
  description?: string
  caption?: string
  imageWidthPercent?: number
  imageHeight?: number
  aspectRatio?: string
  borderRadius?: string | number
  hoverEffect?: string
  image?: {
    _type?: 'image'
    asset?: {_type?: 'reference'; _ref?: string}
    alt?: string
    url?: string
  }
}

export type HeroButton = {
  _key: string
  label?: string
  url?: string
  href?: string
}

export type LifeCard = {
  _key: string
  title?: string
  tag?: string
  humanTag?: string
  tagTone?: 'warm' | 'calm' | 'focus'
  actionLabel?: string
  actionUrl?: string
  description?: string
  desc?: string
  icon?: string
  image?: ImageValue
  borderRadius?: string | number
  aspectRatio?: string
  imageWidthPercent?: number
  hoverEffect?: string
  href?: string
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
  /** 欄位背景圖（僅該欄）；滿版橫幅交給外層 sectionBlock 群組 */
  backgroundImage?: ImageValue
  /** cover | contain；有背景圖時才在右欄展開 */
  backgroundFit?: string
  /** center | top | bottom | left | right；有背景圖時才展開 */
  backgroundPosition?: string
  /** 單欄最小高度 px；有背景圖未填時前台／畫布預設 280 */
  minHeight?: number
  /** start | center | end；欄內內容垂直對齊 */
  verticalAlign?: string
}

/** 純背景圖無內容時避免高度塌陷 */
const COLUMN_BG_DEFAULT_MIN_HEIGHT = 280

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
  faqs?: Array<{_key?: string; question?: string; answer?: string; category?: string}>
  caption?: string
  description?: string
  body?: string | unknown[]
  text?: string
  textStructure?: 'paragraph' | 'blockquote' | 'quote' | 'importantQuote' | 'list' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'
  headingStructure?: CanvasBlock['textStructure']
  introStructure?: CanvasBlock['textStructure']
  fontSize?: number
  imageWidthPercent?: number
  imageHeight?: number
  borderRadius?: string | number
  aspectRatio?: string
  hoverEffect?: string
  alt?: string
  designKind?: string
  items?: any[]
  columnLayout?: string
  columnRatios?: number[]
  columnCount?: number
  label?: string
  url?: string
  ctaHref?: string
  href?: string
  blank?: boolean
  imageSrc?: string
  src?: string
  overrideSummary?: string
  layout?: string
  cards?: LifeCard[]
  images?: ImageValue[]
  tocItems?: Array<{_key?: string; headingKey: string; url?: string}>
  stories?: Array<Record<string, unknown> & {_key?: string}>
  tags?: Array<Record<string, unknown> & {_key?: string}>
  fields?: Array<Record<string, unknown> & {_key?: string}>
  guideScenes?: Array<Record<string, unknown> & {_key?: string}>
  guideBranches?: Array<Record<string, unknown> & {_key?: string}>
  products?: Array<Record<string, unknown> & {_key?: string}>
  content?: CanvasBlock[]
  left?: CanvasBlock[]
  right?: CanvasBlock[]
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
  appearance?: Record<string, unknown>
  elementStyles?: ElementStyleEntry[]
  background?: string
  backgroundImage?: ImageValue
  /** cover | contain；群組／容器有背景圖時才展開 */
  backgroundFit?: string
  /** 群組等外殼最小高度 px；有背景圖未填時畫布仍有預設撐開 */
  minHeight?: number
  lightbox?: boolean
  image?: ImageValue
  htmlContent?: string
  cssContent?: string
  editorMode?: string
  disableShell?: boolean
  buttonRole?: 'cart' | 'pay' | string
  styleToken?: string
  align?: string
  productSlug?: string
  specs?: Array<{_key?: string} & Record<string, unknown>>
  blocks?: CanvasBlock[]
}

/** section = 整塊外殼；element = 標題／段落／按鈕等獨立目標 */
export type CanvasSelection = {
  blockKey: string
  scope: 'section' | 'element'
  target?: string
  label: string
}

/** 同一份積木目錄的插入位置。主畫布、雙欄左欄、雙欄右欄只差這裡。 */
export type InsertTarget = InsertSpot

/** 主畫布排序與欄內拖曳共用一條軌跡。 */
export type CanvasDrag =
  | {scope: 'root'; from: number}
  | {scope: 'column'; colKey: string; from: number; count: number}

export type PickerColumn = {key: string; at: number}

export type CanvasState = {
  blocks: CanvasBlock[]
  selection: CanvasSelection | null
  fieldName: 'sections' | 'body' | 'content' | 'pageBuilder'
}

export type CanvasBlockPatch = any // Sanity patches carry mixed legacy and Portable Text field shapes.

export type CanvasAction =
  | {type: 'hydrate'; blocks: CanvasBlock[]; fieldName: CanvasState['fieldName']}
  | {type: 'select'; selection: CanvasSelection | null}
  | {type: 'add'; block: CanvasBlock}
  | {type: 'remove'; key: string}
  | {type: 'reorder'; from: number; to: number}
  | {type: 'update'; key: string; changes: CanvasBlockPatch}
  | {type: 'styleSection'; key: string; style: Partial<DisplayStyle>}
  | {type: 'styleElement'; key: string; target: string; style: Partial<DisplayStyle>}
  | {type: 'append'; blocks: CanvasBlock[]}
  | {type: 'insertAt'; at: number; block: CanvasBlock}
  | {type: 'insert'; block: CanvasBlock; target: InsertTarget}
  /** 多選圖片：在 anchorKey 積木正後方（同一容器）依序放入新積木，不改選取 */
  | {type: 'insertBeside'; anchorKey: string; blocks: CanvasBlock[]}
  | {type: 'clear'}
  /** 工具列／復原用：整包換掉積木陣列（樹狀搬移、再製、貼上、undo/redo） */
  | {type: 'replaceBlocks'; blocks: CanvasBlock[]; selectKey?: string | null}

const BLOCK_PALETTE: Array<{type: string; label: string; sub: string; icon: string; badge?: string}> = [
  {type: 'textBlock', label: '文字', sub: '標題層級／段落／清單／引文', icon: '文字'},
  {type: 'imageSection', label: '圖片', sub: '純圖；可多張增減、對齊、燈箱', icon: '🖼'},
  {type: 'productCalloutSection', label: '商品卡', sub: '', icon: '👜'},
  {type: 'callToActionSection', label: '行動號召', sub: '', icon: '📣'},
  ...BUYFORYOUS_PALETTE,
]

export {TEXT_STRUCTURE_OPTIONS}

/**
 * 設計目錄。「多重欄位」建立時改走 canvasColumns（columns[].content），
 * 不再產生空殼 designBlock multiColumn（貼進群組會畫布空白）。
 * LEGACY_DESIGN_KIND_META 仍保留舊文件標籤。
 */
export const DESIGN_CATALOG: Array<{kind: string; label: string; icon: string}> = [
  {kind: 'multiColumn', label: '多重欄位', icon: '|||'},
  {kind: 'accordion', label: '開關式內容', icon: '☰'},
  {kind: 'buttonGroup', label: '按鈕組', icon: '▣'},
  {kind: 'separator', label: '分隔符號', icon: '—'},
  {kind: 'tabs', label: '選項卡', icon: '▤'},
  {kind: 'toc', label: '目錄', icon: '≡'},
]

const LEGACY_DESIGN_KIND_META: Record<string, {label: string; icon: string}> = {
  multiColumn: {label: '多重欄位', icon: '|||'},
  row: {label: '橫列排列', icon: '═'},
  column: {label: '直行排列', icon: '║'},
  gridDisplay: {label: '格狀顯示', icon: '⊞'},
  gridLayout: {label: '格狀版面', icon: '▦'},
}

export {PREVIEW_ORIGIN}

export const COLUMN_CONTENT_OPTIONS: Array<{kind: ColumnContentKind; label: string}> = [
  {kind: 'text', label: '文字'},
  {kind: 'image', label: '圖片'},
]

const FONT_SIZES = [
  '12px',
  '14px',
  '16px',
  '18px',
  '20px',
  '24px',
  '28px',
  '36px',
  '48px',
  '64px',
  '80px',
  '100px',
]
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
  return (
    DESIGN_CATALOG.find((item) => item.kind === kind)?.label ||
    (kind ? LEGACY_DESIGN_KIND_META[kind]?.label : undefined) ||
    kind ||
    '設計元件'
  )
}

export function designIcon(kind?: string) {
  return (
    DESIGN_CATALOG.find((item) => item.kind === kind)?.icon ||
    (kind ? LEGACY_DESIGN_KIND_META[kind]?.icon : undefined) ||
    '◇'
  )
}

export const createKey = () => Math.random().toString(36).slice(2, 8)

export function resolveSectionsField(doc: Record<string, unknown> | undefined): CanvasState['fieldName'] {
  if (doc?.pageBuilder) return 'pageBuilder'
  if (doc?.sections) return 'sections'
  if (doc?.body) return 'body'
  if (doc?.content) return 'content'
  return 'pageBuilder'
}

export function styleTargetKey(target: string) {
  return target
}

export function getElementStyle(block: CanvasBlock | undefined, target: string | undefined): DisplayStyle {
  if (!block || !target) return {}
  return block.elementStyles?.find((entry) => entry.target === target)?.style || {}
}

export function upsertElementStyle(
  entries: ElementStyleEntry[] | undefined,
  target: string,
  stylePatch: Partial<DisplayStyle>,
): ElementStyleEntry[] {
  const list = [...(entries || [])]
  const index = list.findIndex((entry) => entry.target === target)
  if (index >= 0) {
    const nextStyle = {...(list[index].style || {})}
    for (const [key, value] of Object.entries(stylePatch)) {
      if (value === undefined || value === '') {
        delete (nextStyle as Record<string, unknown>)[key]
      } else {
        (nextStyle as Record<string, unknown>)[key] = value
      }
    }
    list[index] = {
      ...list[index],
      style: nextStyle,
    }
    return list
  }
  const cleanPatch: Partial<DisplayStyle> = {}
  for (const [key, value] of Object.entries(stylePatch)) {
    if (value !== undefined && value !== '') {
      (cleanPatch as Record<string, unknown>)[key] = value
    }
  }
  return [...list, {_key: createKey(), target, style: cleanPatch}]
}

export function elementCss(style: DisplayStyle | undefined): CSSProperties {
  if (!style) return {}
  return {
    color: style.textColor,
    backgroundColor: style.backgroundColor,
    borderRadius: style.borderRadius,
    borderWidth: style.borderWidth,
    borderStyle: style.borderStyle as CSSProperties['borderStyle'],
    borderColor: style.borderColor,
    borderTop: style.borderTop,
    borderRight: style.borderRight,
    borderBottom: style.borderBottom,
    borderLeft: style.borderLeft,
    padding: style.padding,
    margin: style.margin,
    paddingTop: style.paddingTop,
    paddingRight: style.paddingRight,
    paddingBottom: style.paddingBottom,
    paddingLeft: style.paddingLeft,
    marginTop: style.marginTop,
    marginRight: style.marginRight,
    marginBottom: style.marginBottom,
    marginLeft: style.marginLeft,
    fontSize: style.fontSize,
    fontWeight: style.fontWeight as CSSProperties['fontWeight'],
    lineHeight: style.lineHeight,
    letterSpacing: style.letterSpacing,
    textAlign: style.textAlign as CSSProperties['textAlign'],
    fontStyle: style.fontStyle as CSSProperties['fontStyle'],
    textDecoration: style.textDecoration as CSSProperties['textDecoration'],
    width: style.width,
    overflow: style.overflow as CSSProperties['overflow'],
    opacity: style.opacity ? String(parseInt(style.opacity, 10) / 100) : undefined,
  }
}

function readTextStructure(block: CanvasBlock): NonNullable<CanvasBlock['textStructure']> {
  if (block.textStructure) return block.textStructure
  const style = Array.isArray(block.content)
    ? (block.content[0] as {style?: string} | undefined)?.style
    : undefined
  const fromStyle = structureFromPtStyle(style)
  if (fromStyle === 'h1' || fromStyle === 'blockquote' || fromStyle === 'quote' || /^h[2-6]$/.test(fromStyle) || fromStyle === 'importantQuote' || fromStyle === 'list' || fromStyle === 'paragraph') {
    return fromStyle as NonNullable<CanvasBlock['textStructure']>
  }
  return 'paragraph'
}

function textStructureChanges(
  block: CanvasBlock,
  textStructure: NonNullable<CanvasBlock['textStructure']>,
): CanvasBlockPatch {
  const content = restylePortable(textBlockToPortable(block), structureToPtStyle(textStructure))
  /** 改結構＝回到該層級的預設字級（全站設定可覆寫）；之後手動調字級仍可覆蓋。 */
  const resetSize = structureSizeReset(block)
  if (block._type === 'canvasText') {
    return {content: content as unknown as CanvasBlock[], textStructure, ...resetSize}
  }
  return {...textBlockLinkPatch(block, content), textStructure, ...resetSize}
}

/** 清掉手動字級（displayStyle.fontSize），讓文字結構的預設字級生效。 */
function structureSizeReset(block: CanvasBlock): CanvasBlockPatch {
  const patch: CanvasBlockPatch = {}
  if (block.displayStyle?.fontSize) {
    const {fontSize: _manual, ...rest} = block.displayStyle
    patch.displayStyle = rest
  }
  const entries = block.elementStyles || []
  if (entries.some((entry) => (entry.target === 'text' || entry.target === 'content') && entry.style?.fontSize)) {
    patch.elementStyles = entries.map((entry) => {
      if ((entry.target !== 'text' && entry.target !== 'content') || !entry.style?.fontSize) return entry
      const {fontSize: _manual, ...rest} = entry.style
      return {...entry, style: rest}
    })
  }
  return patch
}

/** 文字積木在畫布上的實際字級：手動字級 > 結構預設（全站設定）> 不指定（沿用一般字級）。 */
function textBrickFontSize(block: CanvasBlock, sizes = DEFAULT_TEXT_STRUCTURE_SIZES): string | undefined {
  if (block.displayStyle?.fontSize) return block.displayStyle.fontSize
  if (Number(block.fontSize) > 0) return `${Number(block.fontSize)}px`
  const size = textStructureDefaultSize(readTextStructure(block), sizes)
  return size ? `${size}px` : undefined
}

function columnTextBlocks(block: CanvasBlock, columnKey: string): CanvasBlock[] {
  const item = (block.items || []).find((entry) => entry._key === columnKey)
  if (!item) return []
  return resolveColumnBlocks(item).filter((nested) => nested._type === 'textBlock' || nested._type === 'canvasText')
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
        {(TEXT_STRUCTURE_OPTIONS.some((option) => option.value === value)
          ? TEXT_STRUCTURE_OPTIONS
          : [
              {
                value,
                label:
                  value === 'h1'
                    ? 'H1（請改為 H2；頁面標題才是 H1）'
                    : value === 'blockquote'
                      ? '引文'
                      : value,
              },
              ...TEXT_STRUCTURE_OPTIONS,
            ]
        ).map((option) => (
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
        <span className="canvas-immersive-label">bfy-canvas editor · 全螢幕</span>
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
  // 圖庫已被清空：不要再拿殘留的舊主圖補成 1 張（畫布顯示 0、右欄卻顯示 1，再加入會把舊圖一起帶回）
  if (Array.isArray(block.images) && (block as {galleryRole?: unknown}).galleryRole === 'gallery') return []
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

/**
 * 積木外框（opt-in）：背景／框線（開關、粗細、顏色、圓角）／陰影（無小中大）／內部卡片外框。
 * 預設全部關閉＝沿用頁面底色；任何寫入都帶 surface:'custom'，舊版自動白框不再被當成預設。
 */
function BlockSurfaceControls({
  style,
  onChange,
}: {
  style: DisplayStyle
  onChange: (patch: Partial<DisplayStyle>) => void
}) {
  const legacy = isLegacyAutoSurface(style as Record<string, unknown>)
  const effective = effectiveSurfaceStyle(style as Record<string, unknown>) as DisplayStyle
  const write = (patch: Partial<DisplayStyle>) => {
    const reset: Partial<DisplayStyle> = legacy
      ? {backgroundColor: '', borderWidth: '', borderStyle: '', borderColor: '', borderRadius: ''}
      : {}
    onChange({...reset, ...patch, surface: 'custom'})
  }
  const bg = effective.backgroundColor || ''
  const borderWidth = parseInt(effective.borderWidth || '0', 10) || 0
  const borderOn = borderWidth > 0 && (effective.borderStyle || 'solid') !== 'none'
  const radius = parseInt(effective.borderRadius || '0', 10) || 0
  const shadow = normalizeBlockShadow(effective.boxShadow)
  const cardFrame = effective.cardFrame === 'on'
  return (
    <div className="editor-group block-surface-controls" data-testid="block-surface-controls">
      <div className="group-label">背景</div>
      <div className="chip-row">
        <button type="button" className={`chip ${bg ? '' : 'active'}`} data-testid="surface-bg-none" onClick={() => write({backgroundColor: ''})}>
          無（沿用頁面底色）
        </button>
        <button
          type="button"
          className={`chip ${bg ? 'active' : ''}`}
          data-testid="surface-bg-custom"
          onClick={() => write({backgroundColor: bg || '#ffffff'})}
        >
          自訂顏色
        </button>
      </div>
      {bg ? <ColorPickerPanel title="選色器 · 區塊背景" value={bg} onChange={(backgroundColor) => write({backgroundColor})} /> : null}

      <div className="group-label">框線</div>
      <div className="chip-row">
        <button
          type="button"
          className={`chip ${borderOn ? '' : 'active'}`}
          data-testid="surface-border-off"
          onClick={() => write({borderWidth: '', borderStyle: '', borderColor: ''})}
        >
          關閉
        </button>
        <button
          type="button"
          className={`chip ${borderOn ? 'active' : ''}`}
          data-testid="surface-border-on"
          onClick={() =>
            write({borderWidth: borderOn ? `${borderWidth}px` : '1px', borderStyle: 'solid', borderColor: effective.borderColor || '#d6d3cb'})
          }
        >
          開啟
        </button>
      </div>
      {borderOn ? (
        <>
          <label className="surface-row">
            <span>粗細 {borderWidth}px</span>
            <input
              type="range"
              min={1}
              max={8}
              value={borderWidth}
              data-testid="surface-border-width"
              onChange={(event) => write({borderWidth: `${event.target.value}px`, borderStyle: 'solid'})}
            />
          </label>
          <ColorPickerPanel
            title="選色器 · 框線"
            value={effective.borderColor || '#d6d3cb'}
            onChange={(borderColor) => write({borderColor, borderStyle: 'solid'})}
          />
        </>
      ) : null}
      <label className="surface-row">
        <span>圓角 {radius}px</span>
        <input
          type="range"
          min={0}
          max={64}
          value={radius}
          data-testid="radius-range"
          onChange={(event) => write({borderRadius: Number(event.target.value) ? `${event.target.value}px` : ''})}
        />
      </label>

      <div className="group-label">陰影</div>
      <div className="chip-row">
        {BLOCK_SHADOW_PRESETS.map((preset) => (
          <button
            key={preset.value}
            type="button"
            className={`chip ${shadow === preset.value ? 'active' : ''}`}
            data-testid={`surface-shadow-${preset.value}`}
            onClick={() => write({boxShadow: preset.value === 'none' ? '' : preset.value})}
          >
            {preset.title}
          </button>
        ))}
      </div>

      <div className="group-label">內部卡片外框</div>
      <div className="chip-row">
        <button type="button" className={`chip ${cardFrame ? '' : 'active'}`} data-testid="surface-card-off" onClick={() => write({cardFrame: ''})}>
          關閉
        </button>
        <button type="button" className={`chip ${cardFrame ? 'active' : ''}`} data-testid="surface-card-on" onClick={() => write({cardFrame: 'on'})}>
          開啟
        </button>
      </div>
    </div>
  )
}

function ColorPickerPanel({
  value,
  onChange,
  onClear,
  onActive,
  title = '選色器',
}: {
  value?: string
  onChange: (hex: string) => void
  onClear?: () => void
  onActive?: () => void
  title?: string
}) {
  const [expanded, setExpanded] = useState(false)
  const [alpha, setAlpha] = useState(255)
  const hueRef = useRef<HTMLDivElement>(null)
  const svRef = useRef<HTMLDivElement>(null)
  const hex = normalizeHex(value)
  const rgb = hexToRgb(hex)
  const hsv = rgbToHsv(rgb)

  const handleOpen = () => {
    setExpanded(true)
    onActive?.()
  }

  const applyHex = (next: string) => {
    onActive?.()
    onChange(normalizeHex(next, hex))
  }
  const applyRgb = (patch: Partial<Rgb>) => {
    onActive?.()
    onChange(rgbToHex({...rgb, ...patch}))
  }
  const applyHsv = (patch: Partial<Hsv>) => {
    onActive?.()
    onChange(rgbToHex(hsvToRgb({...hsv, ...patch})))
  }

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
      onClick={() => onActive?.()}
    >
      {!expanded ? (
        <button
          type="button"
          className="color-picker-collapsed-trigger"
          data-testid="color-picker-trigger"
          onClick={handleOpen}
        >
          <span className="color-preview-swatch" style={{backgroundColor: value ? hex : 'transparent'}} aria-hidden />
          <span className="color-picker-title">{title}</span>
          <span className="color-picker-expand-hint">▸</span>
        </button>
      ) : (
        <>
          <div className="color-picker-header">
            <span className="color-picker-title">{title}</span>
            <div style={{display: 'flex', alignItems: 'center', gap: 6}}>
              {onClear ? (
                <button
                  type="button"
                  className="color-picker-toggle"
                  title="恢復預設（清除顏色）"
                  onClick={(event) => {
                    event.stopPropagation()
                    onClear()
                  }}
                >
                  清除
                </button>
              ) : null}
              <button
                type="button"
                className="color-picker-toggle"
                data-testid="color-picker-toggle"
                onClick={() => setExpanded(false)}
              >
                {'<< 較少'}
              </button>
            </div>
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

/**
 * ⋮「以 HTML 編輯」不支援的積木與原因（前台不吃這些積木的 HTML，或內容在子積木／結構化資料裡）。
 * 回傳 null 代表可以。
 */
function htmlSourceUnsupported(block: CanvasBlock): string | null {
  const type = String(block._type || '')
  if (type === 'sectionBlock') return '群組的內容在子積木裡，這顆群組不能直接改 HTML'
  if (type === 'canvasColumns' || type === 'canvasHeroSplit') return '多欄／雙欄結構的內容在各欄積木裡，不能直接改 HTML'
  if (CODE_MODE_RETIRED.has(type)) return '這顆積木使用畫布直接編輯'
  if (type.startsWith('orthomol')) {
    return '這顆積木有自己的版面，前台不吃 HTML'
  }
  if (type === 'sectionFaq' || type === 'orthomolFaq' || type === 'canvasFaq') {
    const rows = Array.isArray(block.items) ? block.items : Array.isArray(block.faqs) ? block.faqs : []
    if (rows.length) return '問答是結構化資料（也用來產生 FAQ 結構化資料），請直接在畫布上編輯'
  }
  return null
}

/**
 * 沒有 HTML 序列化器的積木（例如規格、商品資訊類）：拿畫布上目前顯示的樣子當起始 HTML，
 * 去掉編輯用的按鈕／輸入框與 data-* 等編輯屬性，只留 class 與內容屬性。
 */
const SNAPSHOT_KEEP_ATTRS = new Set(['style', 'id', 'class', 'href', 'src', 'alt', 'srcset', 'sizes', 'width', 'height', 'colspan', 'rowspan'])
function snapshotCanvasHtml(section: Element | null | undefined): string {
  if (!section) return ''
  const clone = section.cloneNode(true) as Element
  clone
    .querySelectorAll('.block-toolbar-anchor, .bfy-spec-chip--add, input, textarea, select, script, iframe, [hidden]')
    .forEach((node) => node.remove())
  clone.querySelectorAll('button').forEach((button) => {
    const span = button.ownerDocument.createElement('span')
    if (button.className) span.className = button.className
    while (button.firstChild) span.appendChild(button.firstChild)
    button.replaceWith(span)
  })
  clone.querySelectorAll('*').forEach((node) => {
    for (const attr of Array.from(node.attributes)) {
      if (!SNAPSHOT_KEEP_ATTRS.has(attr.name)) node.removeAttribute(attr.name)
    }
    node.classList.remove('is-selected', 'is-editing')
    for (const name of Array.from(node.classList)) if (name.startsWith('canvas-edit')) node.classList.remove(name)
    if (node.getAttribute('class') === '') node.removeAttribute('class')
  })
  return clone.innerHTML.replace(/>\s*</g, '>\n<').trim()
}

/** 畫布內的 HTML 原始碼編輯框（⋮「以 HTML 編輯」）：直接改這顆積木存的 HTML。 */
function HtmlSourceEditor({
  blockKey,
  html,
  onChange,
  onDone,
}: {
  blockKey: string
  html: string
  onChange: (html: string) => void
  onDone: () => void
}) {
  const [draft, setDraft] = useState(html)
  const focused = useRef(false)
  useEffect(() => {
    if (!focused.current) setDraft(html)
  }, [html])
  const lines = draft.split('\n').length
  return (
    <div className="bfy-html-source" data-testid={`canvas-html-source-${blockKey}`}>
      <div className="bfy-html-source__bar">
        <span className="bfy-html-source__title">HTML</span>
        <span className="bfy-html-source__hint">前台會照這段 HTML 顯示這顆積木。改完按「以視覺編輯」回到畫面。</span>
        <button type="button" className="bfy-html-source__done" data-testid="html-source-done" onClick={onDone}>
          以視覺編輯
        </button>
      </div>
      <textarea
        className="bfy-html-source__code"
        data-testid="html-source-textarea"
        spellCheck={false}
        autoFocus
        rows={Math.min(28, Math.max(6, lines + 1))}
        value={draft}
        onFocus={() => {
          focused.current = true
        }}
        onBlur={() => {
          focused.current = false
        }}
        onChange={(event) => {
          const next = event.currentTarget.value
          setDraft(next)
          onChange(next)
        }}
      />
    </div>
  )
}

/** 右欄切到 HTML／CSS 後，畫布中央改顯示碼預覽（editorMode=text 時仍走結構化） */
function blockUsesHtmlLayout(block: CanvasBlock): boolean {
  if (block._type === 'sectionBlock') return false
  // FAQ 有結構化 items／faqs 時必須走 FaqBrick；殘留 html 只有標題會把問答蓋成空白
  if (
    block._type === 'sectionFaq' ||
    block._type === 'orthomolFaq' ||
    block._type === 'canvasFaq'
  ) {
    const rows = Array.isArray(block.items)
      ? block.items
      : Array.isArray(block.faqs)
        ? block.faqs
        : []
    if (rows.length > 0) return false
  }
  if (CODE_MODE_RETIRED.has(block._type)) return false
  const mode = String(block.editorMode || '')
  // 切到 HTML 模式但 HTML 只是空殼（例如只剩 bfy-html-layout／section-actions 的 ✕），
  // 而積木本身還有結構化內容（如 shopHeroCarousel 的 slides）：照結構化畫，不要把整塊蓋成空條。
  if (htmlIsEmptyShell(String(block.htmlContent || '')) && blockHasStructuredContent(block)) return false
  if (mode === 'html' || mode === 'css') return true
  if (mode === 'text') return false
  return Boolean(String(block.htmlContent || '').trim() || String(block.cssContent || '').trim())
}

/** 完全用畫布直接編輯的積木：不再提供 HTML／CSS 模式（schema 已移除 editorMode／htmlContent／cssContent） */
export const CODE_MODE_RETIRED = new Set(['shopHeroCarousel'])

const CODE_ONLY_FIELDS = new Set(['editorMode', 'htmlContent', 'cssContent', 'displayStyle', 'elementStyles'])

/** HTML 沒有任何可見內容：去掉編輯器殘留的 section-actions 與所有標籤後沒有文字，也沒有媒體 */
function htmlIsEmptyShell(html: string): boolean {
  const raw = html.trim()
  if (!raw || isUnserializedPlaceholder(raw)) return true
  if (/<(img|video|iframe|svg|picture|canvas|input|button|a)\b/i.test(raw)) return false
  const text = raw
    .replace(/<div class="section-actions">[\s\S]*?<\/div>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .trim()
  return !text
}

function blockHasStructuredContent(block: CanvasBlock): boolean {
  return Object.entries(block).some(([key, value]) => {
    if (key.startsWith('_') || CODE_ONLY_FIELDS.has(key)) return false
    if (Array.isArray(value)) return value.length > 0
    if (typeof value === 'string') return value.trim().length > 0
    return value != null && typeof value === 'object'
  })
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
    /** 新積木不帶背景／框線／陰影：沿用頁面底色，外框改由右側面板選擇（opt-in）。 */
    displayStyle: {
      padding: '0px',
      margin: '0px',
      opacity: '100%',
    },
    /** 預設 1140 置中；要滿版／寬幅請在右欄「個別內容寬度」改。 */
    appearance: {
      layoutWidth: 'content',
      contentWidth: 1140,
    },
    elementStyles: [],
  }

  if (type === 'heroSection' || type === 'sectionHero') {
    return {
      ...base,
      heading: '編輯生活的節奏',
      title: '編輯生活的節奏',
      intro: 'JK529 V2 Circular Canvas — 直接在畫布上編輯內容',
      subtitle: 'JK529 V2 Circular Canvas — 直接在畫布上編輯內容',
      summary: 'JK529 V2 Circular Canvas — 直接在畫布上編輯內容',
      buttons: [createHeroButton({label: '探索系列', url: '#'})],
      ctaLabel: '探索系列',
      ctaHref: '#',
      headingStructure: 'h2',
      introStructure: 'paragraph',
      image: undefined,
      background: undefined,
      displayStyle: {
        ...base.displayStyle,
        padding: '0px',
        margin: '0px',
        textColor: '#111827',
      },
      elementStyles: [
        {_key: createKey(), target: 'heading', style: {textColor: '#111827', fontSize: '36px', fontWeight: '800'}},
        {_key: createKey(), target: 'intro', style: {textColor: '#374151', fontSize: '16px'}},
      ],
    }
  }

  if (type === 'lifeProposal') {
    return {
      ...base,
      heading: '五大生活提案',
      intro: '不做大而全的商城，只做朋友會私訊你的那種清單。每個提案都有「人味標籤」，告訴你誰認證的。',
      eyebrow: '五大生活提案｜',
      cards: [
        {
          _key: createKey(),
          title: '餐桌嚴選',
          tag: '紅肉 / 紅酒',
          description: '我家餐桌每週都會出現的澳洲和牛',
          icon: '🥩',
          humanTag: '媽媽認證',
          actionLabel: '媽媽認證',
          href: '#decision',
        },
        {
          _key: createKey(),
          title: '戶外休閒',
          tag: '露營好物',
          description: '上次露營被朋友狂問連結的3樣東西',
          icon: '⛺',
          humanTag: '露營團公認',
          actionLabel: '露營團公認',
          href: '#decision',
        },
        {
          _key: createKey(),
          title: '空間健康',
          tag: '非比收納',
          description: '原木重力夾：便條、毛巾、帽子同一原理，FEBI 整理師私藏',
          icon: '🧹',
          humanTag: '整理師私藏',
          actionLabel: '整理師私藏',
          href: '#decision',
        },
        {
          _key: createKey(),
          title: '環境健康',
          tag: '清潔 / 收納',
          description: '少而精的日常器物，支撐長期使用',
          icon: '🫧',
          humanTag: '朋友回購',
          actionLabel: '朋友回購',
          href: '#decision',
        },
        {
          _key: createKey(),
          title: '身體健康',
          tag: '保健支援',
          description: '德國分子營養學，支援日常所需',
          icon: '🌿',
          humanTag: '全家都吃',
          actionLabel: '全家都吃',
          href: '/shop/orthomol-immun',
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
      url: '#',
      ctaHref: '#',
    }
  }

  if (type === 'imageSection') {
    return {
      ...base,
      caption: '',
      description: '',
      intro: '',
      layout: 'content',
      lightbox: false,
      images: [],
      image: {url: '', alt: ''},
      displayStyle: {
        ...base.displayStyle,
        textAlign: 'center',
      },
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
      text: '',
    }
  }

  if (type === 'inlineButton') {
    return {
      ...base,
      label: '按鈕',
      href: '',
      styleToken: 'brand',
      align: 'start',
    }
  }

  if (type.startsWith('designBlock:')) {
    return createDesignPreset(type.replace('designBlock:', ''))
  }

  if (type === 'designBlock') {
    return createDesignPreset('accordion')
  }

  const buyforyousPreset = extendBuyforyousPreset(type, createKey)
  const block: CanvasBlock = buyforyousPreset
    ? ({
        ...base,
        ...buyforyousPreset,
        appearance: {
          ...(base.appearance || {}),
          ...((buyforyousPreset as {appearance?: Record<string, unknown>}).appearance || {}),
          layoutWidth:
            (buyforyousPreset as {appearance?: {layoutWidth?: string}}).appearance?.layoutWidth ||
            (base.appearance as {layoutWidth?: string})?.layoutWidth ||
            'content',
          contentWidth:
            (buyforyousPreset as {appearance?: {contentWidth?: number}}).appearance?.contentWidth ??
            (base.appearance as {contentWidth?: number})?.contentWidth ??
            1140,
        },
      } as CanvasBlock)
    : {
        ...base,
        heading: BLOCK_PALETTE.find((item) => item.type === type)?.label || type,
        intro: '點擊畫布文字即可直接編輯',
      }
  if (block._type !== type) {
    throw new Error(`createBlockPreset refused to write _type "${String(block._type)}" for "${type}"`)
  }
  return block
}

export function createDesignPreset(kind: string): CanvasBlock {
  // 多重欄位一律走 canvasColumns，欄位內容在 columns[].content（可貼進群組且畫布可渲染）
  if (kind === 'multiColumn') {
    return createBlockPreset('canvasColumns')
  }

  const meta = DESIGN_CATALOG.find((item) => item.kind === kind) || DESIGN_CATALOG[0]
  const base: CanvasBlock = {
    _key: `blk_${createKey()}`,
    _type: 'designBlock',
    designKind: meta.kind,
    heading: meta.label,
    intro: `${meta.label}元件 — 可在畫布直接編輯項目內容`,
    columnCount: meta.kind === 'gridDisplay' || meta.kind === 'gridLayout' ? 3 : 1,
    displayStyle: {
      padding: '0px',
      margin: '0px',
      opacity: '100%',
    },
    appearance: {layoutWidth: 'content', contentWidth: 1140},
    elementStyles: [],
    items: [],
  }

  if (meta.kind === 'separator') {
    return {...base, heading: '分隔符號', intro: '', items: []}
  }

  if (meta.kind === 'buttonGroup') {
    return {
      ...base,
      // 按鈕組只編按鈕，不要預填「按鈕組／元件說明」那種標題文案
      heading: '',
      intro: '',
      items: [
        {_key: createKey(), title: '主要行動', label: '立即開始', url: '#'},
        {_key: createKey(), title: '次要行動', label: '了解更多', url: '#'},
      ],
    }
  }

  if (meta.kind === 'toc') {
    return {...base, items: [], tocItems: []}
  }

  if (meta.kind === 'accordion' || meta.kind === 'tabs') {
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

/** 唯一建立入口。design: 前綴走設計目錄，其餘走內容積木目錄。 */
/** 多出來的圖片收納成圖庫時用的小尺寸：不再是滿版 16:9 的大圖。 */
export const EXTRA_IMAGES_GALLERY_WIDTH = 40
export const EXTRA_IMAGES_GALLERY_ASPECT = '4 / 3'

/**
 * 單圖欄位一次收到多張圖時，第 2 張起的去處（能自己收的欄位不會走到這裡：
 * 圖庫列追加到同一圖庫、場景卡片放進同一張卡的「更多照片」）：
 * - 所屬積木是「圖片」(inlineImage)：每張各複製一顆同款圖片積木（保留尺寸／圓角；縮圖列的縮圖保留分組，主圖則不再當主圖）。
 * - 其他積木：建一顆小尺寸的「圖片／圖庫」積木（寬 40%、4:3）收納其餘圖片，不會長出滿版大圖。
 */
export function blocksForExtraImages(anchor: CanvasBlock | null, images: ImageValue[]): CanvasBlock[] {
  if (!images.length) return []
  if (anchor && anchor._type === 'inlineImage') {
    return images.map((image) => {
      const copy = cloneWithFreshKeys(anchor) as CanvasBlock & Record<string, unknown>
      delete copy.href
      delete copy.link
      if (String(copy.galleryRole || '') !== 'thumb') {
        delete copy.galleryRole
        delete copy.galleryGroup
      }
      return {...copy, image, imageSrc: image.url || '', alt: image.alt || ''} as CanvasBlock
    })
  }
  const gallery = createBlock('imageSection') as CanvasBlock & Record<string, unknown>
  return [
    {
      ...gallery,
      images: images.map((image) => ({
        _key: createKey(),
        _type: 'galleryImage',
        asset: image.asset,
        url: image.url,
        alt: image.alt || '',
        image,
        description: '',
        imageWidthPercent: EXTRA_IMAGES_GALLERY_WIDTH,
        aspectRatio: EXTRA_IMAGES_GALLERY_ASPECT,
      })),
      image: images[0],
      galleryRole: 'gallery',
      imageWidthPercent: EXTRA_IMAGES_GALLERY_WIDTH,
      aspectRatio: EXTRA_IMAGES_GALLERY_ASPECT,
    } as CanvasBlock,
  ]
}

export function createBlock(blockType: string): CanvasBlock {
  if (blockType.startsWith('design:')) return createDesignPreset(blockType.slice('design:'.length))
  return createBlockPreset(blockType)
}

function findInteractiveSpec(
  blocks: CanvasBlock[] | undefined,
  specKey: string,
): {blockKey: string; specs: Array<{_key?: string}>} | null {
  if (!blocks) return null
  for (const block of blocks) {
    if (block._type === 'interactiveSpecBlock' && Array.isArray(block.specs)) {
      const specs = block.specs as Array<{_key?: string}>
      if (specs.some((item) => item?._key === specKey) && block._key) return {blockKey: block._key, specs}
    }
    const nested =
      findInteractiveSpec(block.content, specKey) ||
      findInteractiveSpec(Array.isArray(block.left) ? block.left : undefined, specKey) ||
      findInteractiveSpec(Array.isArray(block.right) ? block.right : undefined, specKey)
    if (nested) return nested
    if (Array.isArray(block.items)) {
      for (const item of block.items) {
        const child = item as CanvasBlock
        const hit = findInteractiveSpec(Array.isArray(child?.blocks) ? (child.blocks as CanvasBlock[]) : undefined, specKey)
        if (hit) return hit
      }
    }
  }
  return null
}

function withoutBlockKey(blocks: CanvasBlock[], key: string): CanvasBlock[] {
  const next: CanvasBlock[] = []
  for (const block of blocks) {
    if (block._key === key) continue
    next.push({
      ...block,
      content: Array.isArray(block.content) ? withoutBlockKey(block.content, key) : block.content,
      left: Array.isArray(block.left) ? withoutBlockKey(block.left, key) : block.left,
      right: Array.isArray(block.right) ? withoutBlockKey(block.right, key) : block.right,
      items: Array.isArray(block.items)
        ? block.items.map((item) => {
            const child = item as CanvasBlock
            if (!child || !Array.isArray(child.blocks)) return item
            return {...child, blocks: withoutBlockKey(child.blocks as CanvasBlock[], key)}
          })
        : block.items,
    })
  }
  return next
}

function findCanvasBlock(blocks: CanvasBlock[] | undefined, key: string | undefined): CanvasBlock | undefined {
  if (!blocks || !key) return undefined
  for (const block of blocks) {
    if (block._key === key) return block
    const nested = findCanvasBlock(block.content, key) || findCanvasBlock(block.left, key) || findCanvasBlock(block.right, key)
    if (nested) return nested
    for (const column of block.columns || []) {
      const col = column as CanvasBlock
      if (col._key === key) return col
      const inside = findCanvasBlock(col.content as CanvasBlock[] | undefined, key)
      if (inside) return inside
    }
    if (Array.isArray(block.items)) {
      for (const item of block.items) {
        const child = item as CanvasBlock
        const inside = findCanvasBlock(Array.isArray(child?.blocks) ? (child.blocks as CanvasBlock[]) : undefined, key)
        if (inside) return inside
      }
    }
  }
  return undefined
}

function mapCanvasBlock(blocks: CanvasBlock[], key: string, visit: (block: CanvasBlock) => CanvasBlock): CanvasBlock[] {
  return blocks.map((block) => {
    if (block._key === key) return visit(block)
    return {
      ...block,
      content: Array.isArray(block.content) ? mapCanvasBlock(block.content, key, visit) : block.content,
      left: Array.isArray(block.left) ? mapCanvasBlock(block.left, key, visit) : block.left,
      right: Array.isArray(block.right) ? mapCanvasBlock(block.right, key, visit) : block.right,
      columns: Array.isArray(block.columns)
        ? block.columns.map((column) => {
            const col = column as CanvasBlock
            if (col._key === key) return visit(col)
            return {
              ...col,
              content: Array.isArray(col.content) ? mapCanvasBlock(col.content as CanvasBlock[], key, visit) : col.content,
            }
          })
        : block.columns,
      items: Array.isArray(block.items)
        ? block.items.map((item) => {
            const child = item as CanvasBlock
            if (!child || !Array.isArray(child.blocks)) return item
            return {...child, blocks: mapCanvasBlock(child.blocks as CanvasBlock[], key, visit)}
          })
        : block.items,
    }
  })
}

function mergeDisplayStyle(
  current: DisplayStyle | undefined,
  patch: Partial<DisplayStyle>,
): DisplayStyle {
  const displayStyle: DisplayStyle = {}
  for (const [key, value] of Object.entries({...(current || {}), ...patch})) {
    if (typeof value === 'string' && value !== '') (displayStyle as Record<string, string>)[key] = value
  }
  return displayStyle
}

function spliceAt<T>(list: T[], index: number, item: T): T[] {
  const next = list.slice()
  const at = Math.max(0, Math.min(index, next.length))
  next.splice(at, 0, item)
  return next
}

/**
 * 剪貼簿／貼上：確保 canvasColumns 的 columns[].content 完整保留。
 * 少數舊資料把欄內積木誤放在 blocks，這裡一併歸正。
 * 已有欄內容卻缺 columnLayout 時補 'custom'，避免畫布誤顯示「選分欄」空殼。
 */
export function preserveCanvasColumnsContent(block: CanvasBlock): CanvasBlock {
  if (block._type !== 'canvasColumns' || !Array.isArray(block.columns)) return block
  const columns = block.columns.map((column) => {
    const col = column as CanvasBlock & {blocks?: CanvasBlock[]}
    const content = Array.isArray(col.content)
      ? (col.content as CanvasBlock[])
      : Array.isArray(col.blocks)
        ? col.blocks
        : []
    return {...col, content, _type: col._type || 'canvasColumn'}
  })
  const hasColumns = columns.length > 0
  return {
    ...block,
    columns,
    columnCount: Number(block.columnCount) || columns.length,
    ...(hasColumns && !block.columnLayout ? {columnLayout: 'custom'} : null),
  }
}

/** 遞迴修復樹內 canvasColumns（含群組 sectionBlock.content[] 子層）。 */
export function ensureCanvasColumnsInTree(blocks: CanvasBlock[]): CanvasBlock[] {
  return blocks.map((block) => {
    let next = block._type === 'canvasColumns' ? preserveCanvasColumnsContent(block) : block
    if (Array.isArray(next.content) && next.content.length) {
      next = {...next, content: ensureCanvasColumnsInTree(next.content as CanvasBlock[])}
    }
    if (Array.isArray(next.columns) && next._type === 'canvasColumns') {
      next = {
        ...next,
        columns: (next.columns as CanvasBlock[]).map((col) => ({
          ...col,
          content: Array.isArray(col.content)
            ? ensureCanvasColumnsInTree(col.content as CanvasBlock[])
            : col.content,
        })),
      }
    }
    if (Array.isArray(next.left)) next = {...next, left: ensureCanvasColumnsInTree(next.left as CanvasBlock[])}
    if (Array.isArray(next.right)) next = {...next, right: ensureCanvasColumnsInTree(next.right as CanvasBlock[])}
    return next
  })
}

/** 唯一插入入口。只改插入路徑，不另做積木。 */
export function insertBlock(blocks: CanvasBlock[], block: CanvasBlock, target: InsertTarget): CanvasBlock[] {
  const incoming = preserveCanvasColumnsContent(block)
  if (target.place === 'root') return spliceAt(blocks, target.index, incoming)
  if (target.place === 'column') {
    return mapCanvasBlock(blocks, target.columnKey, (column) => ({
      ...column,
      content: spliceAt(Array.isArray(column.content) ? column.content : [], target.index, incoming),
    }))
  }
  if (target.place === 'field') {
    return mapCanvasBlock(blocks, target.blockKey, (owner) => {
      const current = (owner as Record<string, unknown>)[target.field]
      return {
        ...owner,
        [target.field]: spliceAt(Array.isArray(current) ? (current as CanvasBlock[]) : [], target.index, incoming),
      }
    })
  }
  return mapCanvasBlock(blocks, target.blockKey, (parent) => ({
    ...parent,
    items: (parent.items || []).map((entry) => {
      if (entry._key !== target.columnKey) return entry
      const current = Array.isArray(entry.blocks)
        ? entry.blocks
        : Array.isArray((entry as CanvasBlock).content)
          ? ((entry as CanvasBlock).content as CanvasBlock[])
          : []
      /** 舊版單一內容欄（文字／圖文／圖片）先展開成積木再插入，避免原內容被蓋掉 */
      const base = current.length || entry.contentKind === 'empty' || !entry.contentKind ? current : resolveColumnBlocks(entry as DesignItem)
      return {...entry, blocks: spliceAt(base, target.index, incoming), contentKind: undefined}
    }),
  }))
}

/** 元件內另有同名的 insertBlock（插入選單用）；工具列的貼上／拖放走這個別名 */
const insertBlockAt = insertBlock

export function canvasReducer(state: CanvasState, action: CanvasAction): CanvasState {
  switch (action.type) {
    case 'hydrate': {
      const blocks = action.blocks
      /** 使用者點空白處取消選取後，存檔回寫不要又自動選回第一塊 */
      const keepNone = !state.selection && state.blocks.length > 0
      const selection = keepNone
        ? null
        : state.selection && findCanvasBlock(blocks, state.selection.blockKey)
          ? state.selection
          : blocks[0]
            ? {blockKey: blocks[0]._key, scope: 'section' as const, label: blockLabel(blocks[0]._type, blocks[0])}
            : null
      return {blocks, selection, fieldName: action.fieldName}
    }
    case 'select':
      return {...state, selection: action.selection}
    case 'replaceBlocks': {
      const blocks = action.blocks
      const keep = (key?: string | null) => (key ? findCanvasBlock(blocks, key) : undefined)
      const picked = keep(action.selectKey)
      if (picked && action.selectKey) {
        const located = locateBlock(blocks as TreeBlock[], action.selectKey)
        const topLevel = blocks.some((block) => block._key === action.selectKey)
        return {
          ...state,
          blocks,
          selection:
            topLevel || !located
              ? {blockKey: action.selectKey, scope: 'section', label: blockLabel(picked._type, picked)}
              : located.container.kind === 'designColumn'
                ? {
                    blockKey: located.container.ownerKey,
                    scope: 'element',
                    target: `nested:${action.selectKey}:${picked._type === 'textBlock' ? 'text' : 'image'}`,
                    label: blockLabel(picked._type, picked),
                  }
                : {blockKey: action.selectKey, scope: 'section', label: blockLabel(picked._type, picked)},
        }
      }
      const selection = !state.selection
        ? null
        : keep(state.selection.blockKey)
          ? state.selection
          : blocks[0]
            ? {blockKey: blocks[0]._key, scope: 'section' as const, label: blockLabel(blocks[0]._type, blocks[0])}
            : null
      return {...state, blocks, selection}
    }
    case 'append': {
      if (!action.blocks.length) return state
      const first = action.blocks[0]
      return {
        ...state,
        blocks: [...state.blocks, ...action.blocks],
        selection: {
          blockKey: first._key,
          scope: 'section',
          label: blockLabel(first._type, first),
        },
      }
    }
    case 'insertAt': {
      const at = Math.max(0, Math.min(action.at, state.blocks.length))
      const blocks = [...state.blocks.slice(0, at), action.block, ...state.blocks.slice(at)]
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
    case 'insertBeside': {
      const tree = state.blocks as unknown as TreeBlock[]
      const anchor = nearestLocatableBlock(tree, action.anchorKey)
      if (!anchor || !action.blocks.length) return state
      let next = tree
      for (const block of [...action.blocks].reverse()) {
        next = insertBlockBeside(next, anchor, block as unknown as TreeBlock, 1)
      }
      return next === tree ? state : {...state, blocks: next as unknown as CanvasBlock[]}
    }
    case 'insert': {
      return {
        ...state,
        blocks: insertBlock(state.blocks, action.block, action.target),
        selection: {
          blockKey: action.block._key,
          scope: 'section',
          label: blockLabel(action.block._type, action.block),
        },
      }
    }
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
      const blocks = withoutBlockKey(state.blocks, action.key)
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
        blocks: mapCanvasBlock(state.blocks, action.key, (block) => ({...block, ...action.changes}) as CanvasBlock),
      }
    case 'styleSection':
      return {
        ...state,
        blocks: mapCanvasBlock(state.blocks, action.key, (block) => ({
          ...block,
          displayStyle: mergeDisplayStyle(block.displayStyle, action.style),
        })),
      }
    case 'styleElement':
      // 必須走 mapCanvasBlock：多重欄位／群組內的子積木也要能寫自己的 elementStyles
      //（前台 PageCanvasLeaf 讀的是子積木本身，不是外層 nested: 前綴）
      return {
        ...state,
        blocks: mapCanvasBlock(state.blocks, action.key, (block) => ({
          ...block,
          elementStyles: upsertElementStyle(block.elementStyles, action.target, action.style),
        })),
      }
    case 'clear':
      return {...state, blocks: [], selection: null}
    default:
      return state
  }
}

export function blockLabel(type: string, block?: CanvasBlock) {
  if (block?._type === 'guideRegion') return String(block.studioLabel || '指南版面')
  if (isAgentGuideBlock(block)) return '指南版面'
  if (type === 'designBlock') return designLabel(block?.designKind)
  if (type === 'textBlock') {
    const structure = TEXT_STRUCTURE_OPTIONS.find((item) => item.value === block?.textStructure)
    const short =
      structure?.value === 'paragraph'
        ? '段落'
        : structure?.value === 'list'
          ? '清單'
          : structure?.value === 'quote' || structure?.value === 'blockquote'
            ? '引文'
            : structure?.value?.toUpperCase() || '段落'
    return `文字-${short}`
  }
  if (type === 'callToActionSection') return '行動號召'
  const buyforyous = BUYFORYOUS_BLOCK_REGISTRY[type]
  if (buyforyous) {
    const sub = buyforyousBlockSubtitle(type, block)
    return sub ? `${buyforyous.label} · ${sub}` : buyforyous.label
  }
  return BLOCK_PALETTE.find((item) => item.type === type)?.label || type
}

/** 區塊目錄樹節點：群組／多欄要展開子積木，不能只顯示「群組 · N 子積木」一層 */
type TocNode = {
  key: string
  block: CanvasBlock
  depth: number
  indexLabel: string
  /** 根層才可拖曳重排 */
  rootIndex?: number
}

/** Portable Text 內文節點（_type: block／span）不是畫布積木，不進區塊目錄。 */
function isPortableTextLeaf(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false
  const type = String((value as {_type?: unknown})._type || '')
  return type === 'block' || type === 'span'
}

/** 目錄只列可選取的畫布積木；文字積木的 content 是 PT，不要當子積木展開。 */
function tocChildBlocks(block: CanvasBlock): CanvasBlock[] {
  const type = String(block._type || '')
  // 文字／富文字：content 是 Portable Text，展開只會冒出幽靈「block」列
  if (
    type === 'textBlock' ||
    type === 'canvasText' ||
    type === 'canvasProse' ||
    type === 'richTextHTMLCSS' ||
    type === 'sectionRichText' ||
    type === 'richTextSection'
  ) {
    return []
  }
  if (!Array.isArray(block.content)) return []
  return (block.content as CanvasBlock[]).filter((child) => child?._key && !isPortableTextLeaf(child))
}

function collectTocNodes(blocks: CanvasBlock[], depth = 0, prefix = ''): TocNode[] {
  const out: TocNode[] = []
  blocks.forEach((block, index) => {
    if (!block?._key || isPortableTextLeaf(block)) return
    const n = index + 1
    const indexLabel = prefix ? `${prefix}.${n}` : String(n).padStart(2, '0')
    out.push({
      key: block._key,
      block,
      depth,
      indexLabel,
      rootIndex: depth === 0 ? index : undefined,
    })
    const childPrefix = prefix ? `${prefix}.${n}` : String(n)
    const nested = tocChildBlocks(block)
    if (nested.length) {
      out.push(...collectTocNodes(nested, depth + 1, childPrefix))
    }
    if (Array.isArray(block.left) && block.left.length) {
      out.push(...collectTocNodes(block.left as CanvasBlock[], depth + 1, `${childPrefix}L`))
    }
    if (Array.isArray(block.right) && block.right.length) {
      out.push(...collectTocNodes(block.right as CanvasBlock[], depth + 1, `${childPrefix}R`))
    }
    if (Array.isArray(block.columns)) {
      ;(block.columns as CanvasBlock[]).forEach((column, columnIndex) => {
        if (!column) return
        const colPrefix = `${childPrefix}.${columnIndex + 1}`
        const colContent = Array.isArray(column.content)
          ? (column.content as CanvasBlock[]).filter((child) => child?._key && !isPortableTextLeaf(child))
          : []
        if (colContent.length) out.push(...collectTocNodes(colContent, depth + 1, colPrefix))
      })
    }
    if (block.designKind === 'multiColumn' && Array.isArray(block.items)) {
      block.items.forEach((item, columnIndex) => {
        const colBlocks = Array.isArray(item.blocks) ? (item.blocks as CanvasBlock[]) : []
        const colPrefix = `${childPrefix}.${columnIndex + 1}`
        if (colBlocks.length) out.push(...collectTocNodes(colBlocks, depth + 1, colPrefix))
      })
    }
  })
  return out
}

export function blockIcon(type: string, block?: CanvasBlock) {
  if (type === 'designBlock') return designIcon(block?.designKind)
  const buyforyous = BUYFORYOUS_BLOCK_REGISTRY[type]
  if (buyforyous) return buyforyous.icon
  return BLOCK_PALETTE.find((item) => item.type === type)?.icon || '◇'
}

function normalizeBlocks(raw: unknown): CanvasBlock[] {
  if (!Array.isArray(raw)) return []
  const mapped = raw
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
        content: Array.isArray(block.content) ? block.content : block.content,
        columns: Array.isArray(block.columns) ? block.columns : block.columns,
      }
    })
  return ensureCanvasColumnsInTree(mapped as CanvasBlock[])
}

export function safeBlocksSignature(value: unknown): string {
  try {
    return JSON.stringify(value ?? [])
  } catch {
    return '[]'
  }
}

/** 在積木樹裡找多欄積木的某一欄：回傳它是第幾欄、欄內有幾顆積木 */
export function findColumnInTree(tree: TreeBlock[], columnKey: string): {position: number; count: number} | null {
  for (const block of tree) {
    if (!block || typeof block !== 'object') continue
    if (Array.isArray(block.columns)) {
      const columns = block.columns as TreeBlock[]
      const position = columns.findIndex((col) => col && col._key === columnKey)
      if (position >= 0) {
        const content = columns[position].content
        return {position, count: Array.isArray(content) ? content.length : 0}
      }
      for (const col of columns) {
        const hit = col && Array.isArray(col.content) ? findColumnInTree(col.content as TreeBlock[], columnKey) : null
        if (hit) return hit
      }
    }
    for (const field of ['content', 'left', 'right'] as const) {
      const child = block[field]
      if (!Array.isArray(child)) continue
      const hit = findColumnInTree(child as TreeBlock[], columnKey)
      if (hit) return hit
    }
  }
  return null
}

/** 設計版多欄（designKind multiColumn 的 items）裡的一欄 */
export function findDesignColumnInTree(
  tree: TreeBlock[],
  columnKey: string,
): {position: number; count: number; ownerKey: string} | null {
  const walk = (value: unknown): {position: number; count: number; ownerKey: string} | null => {
    if (Array.isArray(value)) {
      for (const item of value) {
        const hit = walk(item)
        if (hit) return hit
      }
      return null
    }
    if (!value || typeof value !== 'object') return null
    const record = value as Record<string, unknown>
    if (record.designKind === 'multiColumn' && Array.isArray(record.items) && typeof record._key === 'string') {
      const items = record.items as Array<Record<string, unknown>>
      const position = items.findIndex((item) => item && item._key === columnKey)
      if (position >= 0) {
        const blocks = items[position].blocks
        return {position, count: Array.isArray(blocks) ? blocks.length : 0, ownerKey: record._key}
      }
    }
    for (const [field, child] of Object.entries(record)) {
      if (field === 'children' || field === 'markDefs' || !Array.isArray(child)) continue
      const hit = walk(child)
      if (hit) return hit
    }
    return null
  }
  return walk(tree)
}

/** Only scroll the center canvas pane — never window/Sanity ancestors (avoids studio black screen). */
export function scrollBlockIntoCenter(container: HTMLElement | null, blockKey: string, retries = 8) {
  if (!container) return
  const section = container.querySelector(`[data-testid="canvas-section-${blockKey}"]`) as HTMLElement | null
  /** 欄內／容器內的積木沒有 canvas-section；用選取後出現的工具列定位到它所在的欄內格 */
  const toolbar = section ? null : (container.querySelector(`[data-block-key="${blockKey}"]`) as HTMLElement | null)
  const target = section || ((toolbar?.closest('.bfy-col-child, .canvas-block-slot') as HTMLElement | null) ?? toolbar)
  if (!target) {
    /** 欄內新積木的工具列在下一輪才掛上：稍等再找 */
    if (retries > 0) window.setTimeout(() => scrollBlockIntoCenter(container, blockKey, retries - 1), 80)
    return
  }
  target.classList.add('is-just-added')
  window.setTimeout(() => target.classList.remove('is-just-added'), 1600)
  const cRect = container.getBoundingClientRect()
  const tRect = target.getBoundingClientRect()
  const offset = tRect.top - cRect.top - cRect.height / 2 + tRect.height / 2
  container.scrollTo({top: Math.max(0, container.scrollTop + offset), behavior: 'smooth'})
}

function boxSidesCss(
  style: DisplayStyle | undefined,
  kind: 'padding' | 'margin',
  fallback?: string,
): CSSProperties {
  if (!style) return fallback ? {[kind]: fallback} : {}
  const top = style[`${kind}Top` as keyof DisplayStyle] as string | undefined
  const right = style[`${kind}Right` as keyof DisplayStyle] as string | undefined
  const bottom = style[`${kind}Bottom` as keyof DisplayStyle] as string | undefined
  const left = style[`${kind}Left` as keyof DisplayStyle] as string | undefined
  if (top || right || bottom || left) {
    return {
      [`${kind}Top`]: top || '0px',
      [`${kind}Right`]: right || '0px',
      [`${kind}Bottom`]: bottom || '0px',
      [`${kind}Left`]: left || '0px',
    } as CSSProperties
  }
  const shorthand = style[kind]
  if (shorthand) return {[kind]: shorthand}
  if (fallback) return {[kind]: fallback}
  return {}
}

/** 外殼容器：右欄不顯示文字字級／字重／行高／字距，也不顯示圖片 ALT／寬度％ */
function isShellContainerBlock(block: CanvasBlock | undefined | null): boolean {
  if (!block) return false
  const type = block._type
  if (
    type === 'sectionBlock' ||
    type === 'canvasColumns' ||
    type === 'canvasHeroSplit' ||
    type === 'sectionTwoColumn' ||
    type === 'sectionGridLayout' ||
    type === 'heroSection' ||
    type === 'sectionHero'
  ) {
    return true
  }
  if (type === 'designBlock' && block.designKind === 'multiColumn') return true
  return false
}

const SECTION_BG_DEFAULT_MIN_HEIGHT = 280

const SECTION_FRAME_INSET = `max(${LAYOUT_VAR.gutter}, calc((100% - ${LAYOUT_VAR.contentWidth}) / 2))`

/** 多重欄位「排列方式」：橫向並排（預設）／格狀（橫列＋直列）＋每格跨欄／跨列 */
function CanvasColumnsGridControls({
  block,
  columns,
  onChange,
  createKey: makeKey,
}: {
  block: CanvasBlock
  columns: Array<Record<string, unknown>>
  onChange: (changes: Record<string, unknown>) => void
  createKey: () => string
}) {
  const info = columnsGridInfo(block as Record<string, unknown>, columns.length)
  const G = COLUMNS_GRID_LABELS
  const setCells = (count: number) => {
    const next = columns.slice(0, count)
    while (next.length < count) next.push({_key: makeKey(), _type: 'canvasColumn', content: []})
    return next
  }
  return (
    <div className="editor-group" data-testid="canvas-columns-layout-mode">
      <div className="group-label">{G.layoutMode}</div>
      <select
        className="floating-panel-input"
        data-testid="canvas-columns-layout-mode-select"
        value={info.grid ? 'grid' : 'row'}
        onChange={(event) => {
          const grid = event.currentTarget.value === 'grid'
          onChange(
            grid
              ? {layoutMode: 'grid', gridColumns: info.cols, ...(info.rows ? {gridRows: info.rows} : {})}
              : {layoutMode: 'row'},
          )
        }}
      >
        <option value="row">{G.row}</option>
        <option value="grid">{G.grid}</option>
      </select>
      {info.grid ? (
        <>
          <label className="column-ratio-row">
            <span>{G.gridColumns}</span>
            <input
              className="floating-panel-input"
              type="number"
              min={1}
              max={12}
              value={info.cols}
              data-testid="canvas-columns-grid-cols"
              onChange={(event) => {
                const cols = Math.max(1, Math.min(12, Number(event.currentTarget.value) || 1))
                const rows = info.rows || Math.ceil(columns.length / cols)
                onChange({gridColumns: cols, columns: setCells(Math.max(columns.length, Math.min(24, cols * Math.max(rows, 1))))})
              }}
            />
          </label>
          <label className="column-ratio-row">
            <span>{G.gridRows}</span>
            <input
              className="floating-panel-input"
              type="number"
              min={1}
              max={24}
              value={info.rows || ''}
              placeholder="自動"
              data-testid="canvas-columns-grid-rows"
              onChange={(event) => {
                const raw = event.currentTarget.value
                if (!raw) return onChange({gridRows: null})
                const rows = Math.max(1, Math.min(24, Number(raw) || 1))
                onChange({gridRows: rows, columns: setCells(Math.max(columns.length, Math.min(24, info.cols * rows)))})
              }}
            />
          </label>
          {columns.map((col, index) => (
            <div key={String(col._key || index)} className="column-ratio-row" data-testid={`canvas-grid-cell-${index}`}>
              <span>格 {index + 1}</span>
              <label>
                {G.colSpan}
                <input
                  className="floating-panel-input"
                  type="number"
                  min={1}
                  max={info.cols}
                  value={Number(col.colSpan) || 1}
                  onChange={(event) => {
                    const colSpan = Math.max(1, Math.min(info.cols, Number(event.currentTarget.value) || 1))
                    onChange({columns: columns.map((c, i) => (i === index ? {...c, colSpan} : c))})
                  }}
                />
              </label>
              <label>
                {G.rowSpan}
                <input
                  className="floating-panel-input"
                  type="number"
                  min={1}
                  max={24}
                  value={Number(col.rowSpan) || 1}
                  onChange={(event) => {
                    const rowSpan = Math.max(1, Math.min(24, Number(event.currentTarget.value) || 1))
                    onChange({columns: columns.map((c, i) => (i === index ? {...c, rowSpan} : c))})
                  }}
                />
              </label>
            </div>
          ))}
        </>
      ) : null}
    </div>
  )
}

export function sectionPaperStyle(block: CanvasBlock): CSSProperties {
  const style = effectiveSurfaceStyle((block.displayStyle || {}) as Record<string, unknown>) as DisplayStyle
  const shadow = blockShadowVar(style.boxShadow)
  const bgUrl = imageUrl(
    block.backgroundImage || (block.background ? {url: String(block.background)} : undefined),
  )
  const sectionEmpty =
    block._type === 'sectionBlock' && (!Array.isArray(block.content) || block.content.length === 0)
  const fit = block.backgroundFit === 'contain' ? 'contain' : 'cover'
  const manualMin = Number(block.minHeight)
  const resolvedMinHeight =
    Number.isFinite(manualMin) && manualMin > 0
      ? manualMin
      : bgUrl
        ? sectionEmpty
          ? SECTION_BG_DEFAULT_MIN_HEIGHT
          : Math.min(SECTION_BG_DEFAULT_MIN_HEIGHT, 160)
        : sectionEmpty
          ? 112
          : undefined
  /** 群組沒設左右內距 → 和前台一樣用統一預設內容框（內容寬＋兩側留白，layout-defaults.ts） */
  const ownInset = [style.paddingLeft, style.paddingRight, (style as {padding?: string}).padding].some(
    (v) => Boolean(v) && !/^0(px|rem|em|%)?$/.test(String(v).trim()),
  )
  const frameInset =
    block._type === 'sectionBlock' && !ownInset && !block.appearance
      ? {paddingLeft: SECTION_FRAME_INSET, paddingRight: SECTION_FRAME_INSET}
      : {}
  return {
    ...(shadow ? ({'--block-shadow': shadow, boxShadow: shadow} as CSSProperties) : {}),
    backgroundColor: style.backgroundColor,
    ...boxSidesCss(style, 'padding'),
    ...frameInset,
    ...boxSidesCss(style, 'margin'),
    borderRadius: style.borderRadius,
    opacity: style.opacity ? String(parseInt(style.opacity, 10) / 100) : undefined,
    color: style.textColor || undefined,
    fontSize: block._type === 'sectionBlock' ? undefined : style.fontSize,
    fontWeight: style.fontWeight as CSSProperties['fontWeight'],
    lineHeight: style.lineHeight,
    letterSpacing: style.letterSpacing,
    textAlign: style.textAlign as CSSProperties['textAlign'],
    fontStyle: style.fontStyle as CSSProperties['fontStyle'],
    textDecoration: style.textDecoration as CSSProperties['textDecoration'],
    borderWidth: style.borderWidth,
    borderStyle: style.borderStyle as CSSProperties['borderStyle'],
    borderColor: style.borderColor,
    borderTop: style.borderTop,
    borderRight: style.borderRight,
    borderBottom: style.borderBottom,
    borderLeft: style.borderLeft,
    ...(resolvedMinHeight != null ? {minHeight: resolvedMinHeight} : null),
    ...(bgUrl
      ? {
          backgroundImage: `url(${bgUrl})`,
          backgroundSize: fit,
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
          position: 'relative' as const,
        }
      : null),
  }
}
function columnResolvedMinHeight(
  backgroundImage: ImageValue | undefined,
  minHeight: unknown,
): number | undefined {
  const raw = Number(minHeight)
  if (Number.isFinite(raw) && raw > 0) return raw
  if (imageUrl(backgroundImage)) return COLUMN_BG_DEFAULT_MIN_HEIGHT
  return undefined
}

function columnJustifyContent(verticalAlign?: string): CSSProperties['justifyContent'] {
  if (verticalAlign === 'center') return 'center'
  if (verticalAlign === 'end') return 'flex-end'
  return 'flex-start'
}

function columnCellStyle(
  rawStyle?: DisplayStyle,
  backgroundImage?: ImageValue,
  opts?: {
    shellBg?: boolean
    backgroundFit?: string
    backgroundPosition?: string
    minHeight?: number | string
    verticalAlign?: string
  },
): CSSProperties {
  const style = rawStyle
    ? (effectiveSurfaceStyle(rawStyle as Record<string, unknown>) as DisplayStyle)
    : undefined
  const opacity = style?.opacity ? String(parseInt(style.opacity, 10) / 100) : undefined
  const bgUrl = imageUrl(backgroundImage)
  /** 有整組主背景時，欄位預設透明才能透出；僅在欄位自己有底色／底圖時才蓋上去 */
  const backgroundColor =
    style?.backgroundColor ||
    (bgUrl ? undefined : opts?.shellBg ? 'transparent' : undefined)
  const fit = opts?.backgroundFit === 'contain' ? 'contain' : 'cover'
  const position = String(opts?.backgroundPosition || 'center').trim() || 'center'
  const minHeight = columnResolvedMinHeight(backgroundImage, opts?.minHeight)
  return {
    backgroundColor,
    ...(bgUrl
      ? {
          backgroundImage: `url(${bgUrl})`,
          backgroundSize: fit,
          backgroundPosition: position,
          backgroundRepeat: 'no-repeat',
        }
      : null),
    ...(minHeight != null ? {minHeight} : null),
    display: 'flex',
    flexDirection: 'column',
    justifyContent: columnJustifyContent(opts?.verticalAlign),
    color: style?.textColor,
    fontSize: style?.fontSize,
    fontWeight: style?.fontWeight as CSSProperties['fontWeight'],
    lineHeight: style?.lineHeight,
    letterSpacing: style?.letterSpacing,
    textAlign: style?.textAlign as CSSProperties['textAlign'],
    fontStyle: style?.fontStyle as CSSProperties['fontStyle'],
    textDecoration: style?.textDecoration as CSSProperties['textDecoration'],
    ...boxSidesCss(style, 'padding'),
    ...boxSidesCss(style, 'margin'),
    borderRadius: style?.borderRadius,
    borderWidth: style?.borderWidth,
    borderStyle: style?.borderStyle as CSSProperties['borderStyle'],
    borderColor: style?.borderColor,
    borderTop: style?.borderTop,
    borderRight: style?.borderRight,
    borderBottom: style?.borderBottom,
    borderLeft: style?.borderLeft,
    overflow: style?.overflow as CSSProperties['overflow'],
    ...(blockShadowVar(style?.boxShadow) ? {boxShadow: blockShadowVar(style?.boxShadow)} : null),
    opacity,
  }
}

/**
 * 畫布宿主：canvasColumns（含群組子層）。
 * 有欄內容即渲染；單欄用 backgroundImage；不把外框當滿版橫幅。
 */
export function CanvasColumnsStudioHost({
  block,
  selection,
  onSelectShell,
  onSelectColumn,
  onPatch,
  onOpenPicker,
  createKey,
  renderColumnChild,
}: {
  block: CanvasBlock
  selection: CanvasState['selection']
  onSelectShell: () => void
  onSelectColumn: (columnKey: string) => void
  onPatch: (changes: CanvasBlockPatch) => void
  onUpdateColumn: (columnKey: string, changes: Partial<DesignItem>) => void
  onOpenPicker: (target: InsertSpot) => void
  createKey: () => string
  renderColumnChild: (nested: CanvasBlock, columnKey: string) => ReactNode
}) {
  const toolbarHost = useBlockToolbarHost()
  const gridRef = useRef<HTMLDivElement | null>(null)
  const [livePercents, setLivePercents] = useState<number[] | null>(null)
  type HostColumn = CanvasBlock & {
    widthPercent?: number
    backgroundImage?: ImageValue
    backgroundFit?: string
    content?: CanvasBlock[]
  }
  const columns: HostColumn[] = Array.isArray(block.columns) ? (block.columns as HostColumn[]) : []
  const layoutId = String(block.columnLayout || '')
  /** 欄距：積木有設定就用積木的值，沒設定用統一預設（--bfy-column-gap，全站設定「版面預設值」） */
  const rawColumnGap = (block as {columnGap?: number | null}).columnGap
  const hasOwnColumnGap = rawColumnGap !== null && rawColumnGap !== undefined && Number.isFinite(Number(rawColumnGap))
  const gapPx = hasOwnColumnGap ? Number(rawColumnGap) : LAYOUT_DEFAULTS.columnGap
  /** 格狀（橫列＋直列）：與前台共用 sanity/lib/columns-grid.ts；格狀預設撐滿整格（同 CSS grid） */
  const columnsGrid = columnsGridInfo(block as Record<string, unknown>, columns.length)
  const align = String((block as {columnAlign?: string}).columnAlign || (columnsGrid.grid ? 'stretch' : 'start'))
  const savedPercents = (() => {
    const raw = columns.map((col) => Number(col.widthPercent))
    if (raw.length && raw.every((n) => Number.isFinite(n) && n > 0)) {
      const sum = raw.reduce((a, b) => a + b, 0)
      if (sum > 0) return raw.map((n) => (n / sum) * 100)
    }
    const n = Math.max(1, columns.length)
    return Array.from({length: n}, () => 100 / n)
  })()
  const percents = livePercents || savedPercents

  const startResize = (event: ReactPointerEvent<HTMLSpanElement>, index: number) => {
    event.preventDefault()
    event.stopPropagation()
    const grid = gridRef.current
    if (!grid || columns.length < 2) return
    const gap = Number.parseFloat(getComputedStyle(grid).columnGap || '0') || 0
    const usable = grid.getBoundingClientRect().width - gap * Math.max(0, columns.length - 1)
    if (usable <= 0) return
    const start = [...savedPercents]
    const startX = event.clientX
    const handle = event.currentTarget
    handle.setPointerCapture(event.pointerId)
    let latest = start
    const pairTotal = start[index] + start[index + 1]
    const onMove = (moveEvent: PointerEvent) => {
      const delta = ((moveEvent.clientX - startX) / usable) * 100
      const left = Math.min(pairTotal - COLUMN_MIN_PERCENT, Math.max(COLUMN_MIN_PERCENT, start[index] + delta))
      const next = [...start]
      next[index] = Math.round(left * 10) / 10
      next[index + 1] = Math.round((pairTotal - left) * 10) / 10
      latest = next
      setLivePercents(next)
    }
    const onUp = () => {
      handle.removeEventListener('pointermove', onMove)
      handle.removeEventListener('pointerup', onUp)
      handle.removeEventListener('pointercancel', onUp)
      setLivePercents(null)
      if (latest === start) return
      const nextColumns = columns.map((col, i) => ({
        ...col,
        widthPercent: latest[i] ?? col.widthPercent,
      }))
      onPatch({
        columns: nextColumns,
        columnLayout: 'custom',
        columnCount: nextColumns.length,
      } as CanvasBlockPatch)
    }
    handle.addEventListener('pointermove', onMove)
    handle.addEventListener('pointerup', onUp)
    handle.addEventListener('pointercancel', onUp)
  }

  if (!layoutId && columns.length === 0) {
    return (
      <div
        className="bfy-brick-row bfy-brick-row--pick"
        data-testid={`canvas-columns-host-pick-${block._key}`}
        onClick={(event) => {
          event.stopPropagation()
          onSelectShell()
        }}
      >
        <ColumnLayoutPicker
          onSelect={(id) => onPatch(canvasColumnsFromLayout(id, createKey) as CanvasBlockPatch)}
          onSkip={() => onPatch(canvasColumnsFromLayout('100', createKey) as CanvasBlockPatch)}
        />
      </div>
    )
  }

  const shellSelected =
    selection?.blockKey === block._key &&
    (!selection?.target || !String(selection.target).startsWith('column:'))

  const selectThisColumn = (columnKey: string, event: {stopPropagation: () => void}) => {
    event.stopPropagation()
    onSelectColumn(columnKey)
  }

  return (
    <div
      className={`bfy-columns-shell${shellSelected ? ' is-selected' : ''}`}
      data-testid={`canvas-columns-host-${block._key}`}
      onClick={(event) => {
        /** 僅外殼／工具列／欄間縫選整組；欄內空白由各欄自己 stopPropagation */
        if (event.target === event.currentTarget) {
          event.stopPropagation()
          onSelectShell()
        }
      }}
    >
      <div
        className="multi-column-toolbar"
        onClick={(event) => {
          event.stopPropagation()
          onSelectShell()
        }}
      >
        <span className="multi-column-title" data-testid={`column-ratio-label-${block._key}`}>
          {columnRatioLabel(percents, layoutId || 'custom', Boolean(livePercents))}
        </span>
      </div>
      <div
        ref={gridRef}
        className={`bfy-brick-row${livePercents ? ' is-resizing' : ''}`}
        style={{
          display: 'grid',
          ...(columnsGrid.grid
            ? gridTemplateCss(columnsGrid)
            : {gridTemplateColumns: percents.map((p) => `minmax(0, ${p}%)`).join(' ')}),
          gap: hasOwnColumnGap ? `${gapPx}px` : LAYOUT_VAR.columnGap,
          alignItems: align === 'center' || align === 'end' || align === 'stretch' ? align : 'start',
        }}
        onClick={(event) => {
          /** 點到欄間縫（grid 本身）→ 選外框 */
          if (event.target === event.currentTarget) {
            event.stopPropagation()
            onSelectShell()
          }
        }}
      >
        {columns.map((col, columnIndex) => {
          const nodes = Array.isArray(col.content) ? (col.content as CanvasBlock[]) : []
          const colSelected =
            selection?.blockKey === block._key && selection?.target === columnShellTarget(col._key)
          const colStyle: CSSProperties = {
            ...columnCellStyle(col.displayStyle, col.backgroundImage as ImageValue | undefined, {
              backgroundFit: String((col as {backgroundFit?: string}).backgroundFit || 'cover'),
              backgroundPosition: String(
                (col as {backgroundPosition?: string}).backgroundPosition || 'center',
              ),
              minHeight: (col as {minHeight?: number}).minHeight,
              verticalAlign: String((col as {verticalAlign?: string}).verticalAlign || 'start'),
            }),
            position: 'relative',
            ...cellSpan(col as Record<string, unknown>, columnsGrid),
            /** 欄自己有框線／圓角（例如 HTML 轉積木的卡片）：編輯虛線改用 outline，不蓋掉卡片外框 */
            ...(col.displayStyle?.borderWidth ||
            col.displayStyle?.borderRadius ||
            col.displayStyle?.borderTop ||
            col.displayStyle?.borderRight ||
            col.displayStyle?.borderBottom ||
            col.displayStyle?.borderLeft
              ? {outline: colSelected ? '2px solid #2563eb' : '1px dashed #94a3b8', outlineOffset: 3}
              : {border: colSelected ? '2px solid #2563eb' : '1px dashed #94a3b8', borderRadius: 8}),
            ...(Number.isFinite(Number((block as {stackGap?: unknown}).stackGap)) &&
            (block as {stackGap?: unknown}).stackGap !== null &&
            (block as {stackGap?: unknown}).stackGap !== undefined &&
            (block as {stackGap?: unknown}).stackGap !== ''
              ? {rowGap: `${Number((block as {stackGap?: unknown}).stackGap)}px`}
              : {}),
            boxSizing: 'border-box',
          }
          return (
            <div
              key={col._key}
              className={`bfy-brick-col${colSelected ? ' is-selected' : ''}`}
              data-testid={`canvas-column-cell-${col._key}`}
              style={colStyle}
              {...containerDropProps(toolbarHost, () => ({
                place: 'column',
                columnKey: col._key,
                index: nodes.length,
              }))}
              onClick={(event) => {
                const node = event.target as HTMLElement | null
                if (node?.closest('button, a, input, textarea, select')) return
                /** 點到欄內子積木本體時不搶成「單欄」；空白／欄殼才選單欄 */
                if (node?.closest('.bfy-col-child .bfy-brick-hit, .bfy-col-child .bfy-wrap, .bfy-col-child [contenteditable="true"]')) {
                  return
                }
                selectThisColumn(col._key, event)
              }}
            >
              {columnIndex < columns.length - 1 ? (
                <span
                  role="separator"
                  aria-orientation="vertical"
                  aria-label="拖曳調整欄寬"
                  title="拖曳調整欄寬"
                  className="multi-column-resizer"
                  data-testid={`column-resizer-${block._key}-${columnIndex}`}
                  style={{right: `-${gapPx}px`, width: `${gapPx}px`}}
                  onPointerDown={(event) => startResize(event, columnIndex)}
                  onClick={(event) => event.stopPropagation()}
                />
              ) : null}
              {nodes.map((nested, nestedIndex) => (
                <div
                  key={nested._key}
                  className="bfy-col-child"
                  style={(() => {
                    /** 欄內自由定位的群組（色塊／徽章）：位置／尺寸放在包裝上，以欄為定位基準（同前台） */
                    const s = nested._type === 'sectionBlock' ? readShape((nested as {shape?: unknown}).shape) : null
                    return s?.position === 'free' ? (shapeReactStyle(s) as CSSProperties) : undefined
                  })()}
                >
                  <InsertMarker spot={{place: 'column', columnKey: col._key, index: nestedIndex}} />
                  <BlockToolbarSlot blockKey={nested._key} />
                  <ImageAnchor blockKey={nested._key}>{renderColumnChild(nested, col._key)}</ImageAnchor>
                </div>
              ))}
              <InsertMarker spot={{place: 'column', columnKey: col._key, index: nodes.length}} />
              <div
                className="bfy-col-plus"
                data-testid={`canvas-column-blank-${col._key}`}
                onClick={(event) => {
                  /** 空欄大片空白／＋列：點空白＝選單欄；點按鈕本身另處理 */
                  if ((event.target as HTMLElement | null)?.closest('button')) return
                  selectThisColumn(col._key, event)
                }}
              >
                <button
                  type="button"
                  className="column-empty-add"
                  title="在此欄加入積木"
                  onClick={(event) => {
                    event.stopPropagation()
                    onOpenPicker({place: 'column', columnKey: col._key, index: nodes.length})
                  }}
                >
                  +
                </button>
                <ContainerPasteButton
                  spot={{place: 'column', columnKey: col._key, index: nodes.length}}
                  testId={`col-host-paste-${col._key}`}
                />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function CanvasColumnChildBrick({
  owner,
  columnKey,
  nested,
  selection,
  onSelectBlock,
  onPatchNested,
  createKey,
  openBlockPicker,
  picked,
  onPickGallery,
  columnDrag,
  onColumnDrag,
  EditableText,
  ImageUploader,
  GalleryUploader,
  elementCss,
  getElementStyle,
  blockLabel,
  renderHostBlock,
}: {
  owner: CanvasBlock
  columnKey: string
  nested: CanvasBlock
  selection: CanvasState['selection']
  onSelectBlock: (blockKey: string, label: string, target?: string) => void
  onPatchNested: (nestedKey: string, changes: CanvasBlockPatch) => void
  createKey: () => string
  openBlockPicker: (target: InsertSpot) => void
  picked: Record<string, string>
  onPickGallery: (group: string, src: string) => void
  columnDrag: {colKey: string; from: number; count: number} | null
  onColumnDrag: (next: {colKey: string; from: number; count: number} | null) => void
  EditableText: BuyforyousCanvasCtx['EditableText']
  ImageUploader: BuyforyousCanvasCtx['ImageUploader']
  GalleryUploader: BuyforyousCanvasCtx['GalleryUploader']
  elementCss: BuyforyousCanvasCtx['elementCss']
  getElementStyle: (block: CanvasBlock, target: string) => Record<string, unknown>
  blockLabel: (type: string, block?: CanvasBlock) => string
  renderHostBlock: BuyforyousCanvasCtx['renderHostBlock']
}) {
  /** 欄內 HTML 片段（例如 HTML 轉積木留下的 CSS 圖）：畫布直接預覽外觀，不再只顯示隱藏的標籤 */
  if (
    nested._type === 'richTextHTMLCSS' &&
    String(nested.editorMode || 'html') !== 'css' &&
    String(nested.htmlContent || '').trim()
  ) {
    return (
      <div className="bfy-html-layout" data-testid={`canvas-col-html-${nested._key}`}>
        <CanvasLiveFrame html={String(nested.htmlContent || '')} css={String(nested.cssContent || '')} />
      </div>
    )
  }
  return (
    renderBuyforyousBlock(nested._type, {
      block: nested as unknown as BuyforyousCanvasCtx['block'],
      selection,
      EditableText,
      ImageUploader,
      GalleryUploader,
      elementCss,
      nested: true,
      getElementStyle: (target) => getElementStyle(nested, target),
      isSelected: (target) => selection?.blockKey === nested._key && selection.target === target,
      selectElement: (target, label) => onSelectBlock(nested._key, label, target),
      selectBlock: (key, label, target) => onSelectBlock(key, label, target),
      update: (changes) => onPatchNested(nested._key, changes as CanvasBlockPatch),
      updateByKey: (key, changes) => {
        if (key === nested._key) {
          onPatchNested(nested._key, changes as CanvasBlockPatch)
          return
        }
        const [next] = mapCanvasBlock([nested], key, (block) => ({...block, ...(changes as CanvasBlockPatch)}))
        if (!next) return
        const deep: CanvasBlockPatch = {}
        if (Array.isArray(nested.content)) deep.content = next.content
        if (Array.isArray(nested.columns)) deep.columns = next.columns
        if (Array.isArray(nested.left)) deep.left = next.left
        if (Array.isArray(nested.right)) deep.right = next.right
        if (Object.keys(deep).length) onPatchNested(nested._key, deep)
      },
      createKey,
      blockLabel: (type, b) => blockLabel(type, b as CanvasBlock | undefined),
      openBlockPicker,
      picked,
      onPickGallery,
      columnDrag,
      onColumnDrag,
      renderHostBlock,
    } satisfies BuyforyousCanvasCtx) || (
      <div className="bfy-nested-chip">
        <span>{blockLabel(nested._type, nested)}</span>
      </div>
    )
  )
}

/** 字距滑桿 0–20 → 0–0.20em。舊版誤寫成 0–2em，讀回時超過 0.25 的當錯誤刻度收斂。 */
function letterSpacingSliderValue(raw?: string): number {
  const n = parseFloat(raw || '0')
  if (!Number.isFinite(n) || n <= 0) return 0
  const em = Math.min(0.2, n > 0.25 ? n / 10 : n)
  return Math.round(em * 100)
}

function letterSpacingFromSlider(value: number): string {
  return `${(Math.max(0, Math.min(20, value)) / 100).toFixed(2)}em`
}

function isButtonGroupBlock(block: CanvasBlock | undefined | null): boolean {
  if (!block) return false
  return (
    (block._type === 'designBlock' && block.designKind === 'buttonGroup') ||
    block._type === 'canvasButtonGroup'
  )
}

function buttonGroupJustify(textAlign?: string): CSSProperties['justifyContent'] {
  if (textAlign === 'center') return 'center'
  if (textAlign === 'right') return 'flex-end'
  return 'flex-start'
}

/** 整組外距／排列寫在 displayStyle，直接套到按鈕組外殼（不是單顆按鈕）。 */
function buttonGroupShellStyle(displayStyle?: DisplayStyle): CSSProperties {
  const style = displayStyle || {}
  return {
    ...boxSidesCss(style, 'margin'),
    justifyContent: buttonGroupJustify(style.textAlign),
  }
}

/** 選「整組」時的右欄：只調整組外距與排列；單顆框線另點按鈕。 */
function ButtonGroupSectionPanel({
  block,
  style,
  onChange,
  onSelectButton,
}: {
  block: CanvasBlock
  style: DisplayStyle
  onChange: (patch: Partial<DisplayStyle>) => void
  onSelectButton: (itemKey: string, label: string) => void
}) {
  const designItems =
    block._type === 'designBlock' && block.designKind === 'buttonGroup'
      ? (block.items || []).map((item, index) => ({
          key: String(item._key || `btn_${index}`),
          label: String(item.label || item.title || `按鈕 ${index + 1}`),
          kind: 'design' as const,
        }))
      : []
  const canvasItems =
    block._type === 'canvasButtonGroup'
      ? (block.buttons || []).map((item, index) => ({
          key: String(item._key || `btn_${index}`),
          label: String(item.label || `按鈕 ${index + 1}`),
          kind: 'canvas' as const,
        }))
      : []
  const buttons = designItems.length ? designItems : canvasItems
  const align = style.textAlign === 'center' || style.textAlign === 'right' ? style.textAlign : 'left'
  const marginOnlyStyle = {
    margin: style.margin,
    marginTop: style.marginTop,
    marginRight: style.marginRight,
    marginBottom: style.marginBottom,
    marginLeft: style.marginLeft,
  } as Record<string, string | undefined>

  return (
    <div className="editor-group" data-testid="button-group-section-panel">
      <p className="floating-panel-note" style={{marginTop: 0}} data-testid="button-group-selection-hint">
        目前選取：按鈕組整組。下方「外距」是整組與上下積木的距離，不是單顆按鈕的內外距。
      </p>
      <div className="group-label">選取單顆按鈕（改框線／填色）</div>
      <div className="chip-row" style={{flexWrap: 'wrap'}}>
        {buttons.length === 0 ? <span className="floating-panel-note">尚無按鈕</span> : null}
        {buttons.map((button) => (
          <button
            key={button.key}
            type="button"
            className="chip"
            data-testid={`button-group-pick-${button.key}`}
            onClick={() =>
              onSelectButton(
                button.kind === 'design' ? designButtonTarget(button.key) : canvasButtonTarget(button.key),
                button.label,
              )
            }
          >
            {button.label}
          </button>
        ))}
      </div>
      <div className="group-label">按鈕排列</div>
      <div className="align-row">
        {(
          [
            {value: 'left', label: '靠左'},
            {value: 'center', label: '置中'},
            {value: 'right', label: '靠右'},
          ] as const
        ).map((item) => (
          <button
            key={item.value}
            type="button"
            className={`align-btn ${align === item.value ? 'active' : ''}`}
            data-testid={`button-group-align-${item.value}`}
            onClick={() => onChange({textAlign: item.value})}
          >
            {item.label}
          </button>
        ))}
      </div>
      <StructureBoxGeometry
        style={marginOnlyStyle}
        onChange={(patch) => onChange(patch as Partial<DisplayStyle>)}
        padFallback={0}
        marFallback={0}
        mode="margin"
      />
    </div>
  )
}

function TextStyleControls({
  style,
  onChange,
  onActiveField,
  showFontSize = true,
}: {
  style: DisplayStyle
  onChange: (patch: Partial<DisplayStyle>) => void
  onActiveField?: (prop: keyof DisplayStyle, label: string) => void
  showFontSize?: boolean
}) {
  return (
    <>
      <ColorPickerPanel
        title="選色器 · 文字"
        value={style.textColor}
        onChange={(textColor) => onChange({textColor})}
        onClear={() => onChange({textColor: ''})}
        onActive={() => onActiveField?.('textColor', '文字色')}
      />
      {showFontSize ? (
      <div className="editor-group">
        <div className="group-label">
          字級 <span>{style.fontSize || '繼承'}</span>
        </div>
        <input
          type="range"
          min={1}
          max={100}
          value={parseInt(style.fontSize || '16', 10) || 16}
          data-testid="font-size-range"
          onChange={(event) => onChange({fontSize: `${event.target.value}px`})}
        />
        <div className="chip-row">
          {FONT_SIZES.map((size) => (
            <button
              key={size}
              type="button"
              className={`chip ${style.fontSize === size ? 'active' : ''}`}
              data-testid={`font-size-${size}`}
              onClick={() => onChange({fontSize: size})}
            >
              {size}
            </button>
          ))}
        </div>
      </div>
      ) : null}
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
              className={`align-btn ${style.fontWeight === item.value ? 'active' : ''}`}
              data-testid={`font-weight-${item.value}`}
              onClick={() => onChange({fontWeight: item.value})}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <div className="editor-group">
        <div className="group-label">
          行高 <span>{style.lineHeight || '1.6'}</span>
        </div>
        <input
          type="range"
          min={12}
          max={20}
          step={1}
          value={Math.min(20, Math.max(12, Math.round(parseFloat(style.lineHeight || '1.6') * 10) || 16))}
          data-testid="line-height-range"
          onChange={(event) => onChange({lineHeight: String(Number(event.target.value) / 10)})}
        />
      </div>
      <div className="editor-group">
        <div className="group-label">
          字距 <span>{style.letterSpacing || '0'}</span>
        </div>
        <input
          type="range"
          min={0}
          max={20}
          value={letterSpacingSliderValue(style.letterSpacing)}
          data-testid="letter-spacing-range"
          onChange={(event) => onChange({letterSpacing: letterSpacingFromSlider(Number(event.target.value))})}
        />
      </div>
      <div className="editor-group">
        <div className="group-label">斜體／裝飾</div>
        <div className="align-row">
          {[
            {label: '一般', fontStyle: 'normal'},
            {label: '斜體', fontStyle: 'italic'},
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              className={`align-btn ${style.fontStyle === item.fontStyle ? 'active' : ''}`}
              onClick={() => onChange({fontStyle: item.fontStyle})}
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
              className={`align-btn ${(style.textDecoration || 'none') === item.value ? 'active' : ''}`}
              onClick={() => onChange({textDecoration: item.value})}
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
              className={`align-btn ${style.textAlign === align ? 'active' : ''}`}
              onClick={() => onChange({textAlign: align})}
            >
              {align}
            </button>
          ))}
        </div>
      </div>
    </>
  )
}

function imageUrl(image?: ImageValue, fallback = '') {
  if (!image) return fallback
  if (typeof image.url === 'string' && image.url) return image.url
  if (typeof (image as {src?: string}).src === 'string' && (image as {src?: string}).src) {
    return String((image as {src?: string}).src)
  }
  if (image.image) return imageUrl(image.image as ImageValue, fallback)
  const ref = image.asset?._ref
  if (!ref || !ref.startsWith('image-')) return fallback
  const parts = ref.slice('image-'.length).split('-')
  const format = parts.pop()
  if (!format || !parts.length) return fallback
  return `https://cdn.sanity.io/images/8ijwrpxr/production/${parts.join('-')}.${format}`
}

function applyDomStyle(el: HTMLElement, style?: CSSProperties) {
  el.removeAttribute('style')
  if (!style) return
  Object.assign(el.style, style)
}

/** 點到畫布空白（紙張外、積木之間）才算取消選取；積木、按鈕、輸入框、選單都不算 */
export function isBlankCanvasClick(target: EventTarget | null): boolean {
  const node = target instanceof Element ? target : null
  if (!node) return false
  if (window.getSelection && String(window.getSelection() || '').trim()) return false
  return !node.closest(
    [
      '.circular-section',
      '[data-block-key]',
      '.page-title-row',
      '.canvas-favicon-card',
      '.canvas-code-stage',
      '.canvas-empty-state',
      '.block-insert-marker',
      '[role="menu"]',
      '[role="dialog"]',
      'button, a, input, textarea, select, label, [contenteditable="true"]',
    ].join(', '),
  )
}

function blurCanvasEditors() {
  const active = window.document.activeElement
  if (active instanceof HTMLElement) active.blur()
  window.getSelection()?.removeAllRanges()
}

function coerceEditableString(value: unknown): string {
  const plain = portableTextPlain(value).trim()
  if (plain) return plain
  if (typeof value === 'string') return value
  if (value == null) return ''
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return ''
}

function ContentEditableField({
  value,
  className,
  style,
  selected,
  placeholder,
  testId,
  tag = 'div',
  onSelect,
  onCommit,
}: {
  value: string
  className?: string
  style?: CSSProperties
  selected?: boolean
  placeholder?: string
  testId?: string
  tag?: 'div' | 'p' | 'span' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'blockquote'
  onSelect?: () => void
  onCommit: (next: string) => void
}) {
  const stringValue = coerceEditableString(value)
  const hostRef = useRef<HTMLDivElement>(null)
  const editorRef = useRef<HTMLElement | null>(null)
  const lastValueRef = useRef(stringValue)
  const onCommitRef = useRef(onCommit)
  const onSelectRef = useRef(onSelect)
  onCommitRef.current = onCommit
  onSelectRef.current = onSelect

  useLayoutEffect(() => {
    const host = hostRef.current
    if (!host) return
    const el = window.document.createElement(tag || 'div')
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
  }, [tag])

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
    lastValueRef.current = stringValue
    if (!el || window.document.activeElement === el) return
    if (el.textContent !== stringValue) el.textContent = stringValue
  }, [stringValue])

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

export function EditableText({
  value,
  className,
  style,
  selected,
  as,
  placeholder,
  onSelect,
  onCommit,
}: {
  value: string
  className?: string
  style?: CSSProperties
  selected?: boolean
  as?: 'div' | 'p' | 'span' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'blockquote'
  placeholder?: string
  onSelect: () => void
  onCommit: (next: string) => void
}) {
  return (
    <ContentEditableField
      tag={as}
      className={className}
      style={style}
      selected={selected}
      value={value}
      placeholder={placeholder}
      onSelect={onSelect}
      onCommit={onCommit}
    />
  )
}

export function resolveCanvasPreviewPath(
  doc: Record<string, unknown> | undefined,
  schemaType: string,
): {path: string; site?: string | null} | {error: string} {
  const rawSlug = typeof doc?.slug === 'string' ? doc.slug : (doc?.slug as {current?: string} | undefined)?.current
  const slug = typeof rawSlug === 'string' ? rawSlug.trim() : ''
  const channel =
    typeof doc?.siteChannel === 'string'
      ? doc.siteChannel
      : typeof doc?.site === 'string'
        ? doc.site
        : 'info'
  if (schemaType === 'sitePage') {
    return {
      path: !slug || slug === '/' ? '/preview' : `/preview/page/${encodeURIComponent(slug)}`,
      site: channel,
    }
  }
  if (schemaType === 'post') {
    if (!slug) return {error: '文章需要 slug 才能預覽前台'}
    return {path: `/blog/${encodeURIComponent(slug)}`, site: channel}
  }
  if (schemaType === 'article') {
    if (!slug) return {error: '文章需要 slug 才能預覽前台'}
    return {path: `/preview/article/${encodeURIComponent(slug)}`, site: channel}
  }
  if (schemaType === 'product') {
    const cardSlug =
      (doc?.listCardSection as {slug?: {current?: string}} | undefined)?.slug?.current || slug
    if (!cardSlug) return {error: '商品需要 slug 才能預覽前台'}
    return {path: `/shop/${encodeURIComponent(cardSlug)}`, site: channel}
  }
  if (schemaType === 'caseStudy') {
    if (!slug) return {error: '案例需要 slug 才能預覽前台'}
    return {path: `/preview/case/${encodeURIComponent(slug)}`, site: channel}
  }
  if (schemaType === 'page') {
    if (!slug) return {error: '頁面需要 slug 才能預覽前台'}
    const path = slug === 'home' ? '/' : `/${encodeURIComponent(slug)}`
    return {path, site: channel}
  }
  return {error: '此文件類型無法預覽前台'}
}

export async function buildCanvasPreviewEnableUrl(
  client: SanityClient | {fetch?: unknown},
  previewPath: string,
  studioUrl: string,
  site?: string | null,
): Promise<string> {
  const {secret} = await createPreviewSecret(client as any, CANVAS_PREVIEW_SECRET_ID, studioUrl)
  const origin = previewOriginForSite(site)
  const url = new URL(`${origin}/api/draft-mode/enable`)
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
        text: item.text || '',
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

/** 多重欄位的標題／說明若是空白或舊版預設英文提示，畫布與網站都不顯示。 */
export function isColumnLayoutPrompt(block: CanvasBlock) {
  if (block.designKind !== 'multiColumn') return false
  const heading = String(block.heading || '').trim()
  const intro = String(block.intro || '').trim()
  return (heading === '' || heading === 'Columns') && (intro === '' || intro.startsWith('Divide into columns'))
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

/** 調整第 index 欄為 target%，其餘欄依原比例分攤剩餘寬度。 */
export function redistributeColumnPercents(ratios: number[], index: number, target: number): number[] {
  const percents = columnRatiosToPercents(ratios)
  const count = percents.length
  if (count < 2) return percents
  const clamped = Math.min(100 - COLUMN_MIN_PERCENT * (count - 1), Math.max(COLUMN_MIN_PERCENT, target))
  const others = percents.map((pct, i) => (i === index ? 0 : pct))
  const otherTotal = others.reduce((total, pct) => total + pct, 0) || 1
  const remaining = 100 - clamped
  const next = percents.map((pct, i) => (i === index ? clamped : Math.max(COLUMN_MIN_PERCENT, (remaining * pct) / otherTotal)))
  return columnRatiosToPercents(next)
}

/** 新增一欄時沿用現有欄寬的平均值，預設版型（1fr）仍為 1。 */
export function appendedColumnRatio(ratios: number[]) {
  if (!ratios.length) return 1
  const avg = ratios.reduce((total, ratio) => total + (ratio || 1), 0) / ratios.length
  return Math.round(avg * 10) / 10
}

export function columnGridTemplate(ratios?: number[]) {
  const list = ratios && ratios.length > 0 ? ratios : [1]
  return list.map((ratio) => `minmax(0, ${ratio > 0 ? ratio : 1}fr)`).join(' ')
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

type ColumnCanvasHandlers = {
  parentBlock: CanvasBlock
  selection: CanvasSelection | null
  onSelectElement: (target: string, label: string) => void
  /** 直接選取欄內積木（含可選 element target）。樣式必須寫在子積木本身，前台才讀得到。 */
  onSelectBlock?: (blockKey: string, label: string, target?: string) => void
  onSelectColumn: (columnKey: string) => void
  onUpdateColumn: (columnKey: string, changes: Partial<DesignItem>) => void
  onUpdateNestedBlock: (columnKey: string, nestedKey: string, changes: CanvasBlockPatch) => void
  onRemoveNestedBlock: (columnKey: string, nestedKey: string) => void
  renderEmbeddedMultiColumn: (nestedBlock: CanvasBlock) => ReactNode
  onOpenPicker: (target: InsertTarget) => void
  picked: Record<string, string>
  onPickGallery: (group: string, src: string) => void
  columnDrag: {colKey: string; from: number; count: number} | null
  onColumnDrag: (next: {colKey: string; from: number; count: number} | null) => void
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
  const {parentBlock, selection, onSelectElement, onSelectBlock, onUpdateNestedBlock, onRemoveNestedBlock, renderEmbeddedMultiColumn} =
    handlers
  const patch = (changes: CanvasBlockPatch) => onUpdateNestedBlock(columnKey, nested._key, changes)
  const structureSizes = useTextStructureSizes()
  /** 選取綁在子積木本身（blockKey === nested._key）；舊 nested: 前綴仍當選取高亮後備 */
  const selectNested = (label: string, target?: string) => {
    if (onSelectBlock) onSelectBlock(nested._key, label, target)
    else if (target) onSelectElement(`nested:${nested._key}:${target}`, label)
    else onSelectElement(`nested:${nested._key}`, label)
  }
  const brickClass = (extra = '') =>
    `column-nested-card${extra ? ` ${extra}` : ''}${
      selection?.blockKey === nested._key || selection?.target?.startsWith(`nested:${nested._key}`)
        ? ' is-brick-selected'
        : ''
    }`

  if (blockUsesHtmlLayout(nested)) {
    return (
      <div className={brickClass()} data-testid={`column-nested-${nested._key}`}>
        <CanvasLiveFrame
          html={String(nested.htmlContent || '')}
          css={String(nested.cssContent || '')}
          onHtmlChange={(htmlContent) => patch({htmlContent, editorMode: 'html'})}
        />
      </div>
    )
  }

  if (nested._type === 'textBlock') {
    return (
      <div className={brickClass()} data-testid={`column-nested-${nested._key}`}>
        <button
          type="button"
          className="column-nested-remove"
          onClick={() => onRemoveNestedBlock(columnKey, nested._key)}
        >
          −
        </button>
        <TextStructureBar
          id={`nested-structure-${nested._key}`}
          label="文字結構"
          testId={`nested-structure-${nested._key}`}
          value={readTextStructure(nested)}
          onChange={(textStructure) => patch(textStructureChanges(nested, textStructure))}
        />
        <InlineRichText
          value={textBlockToPortable(nested)}
          placeholder={editorHint(nested) || undefined}
          style={{
            ...elementCss(getElementStyle(nested, 'text')),
            fontSize:
              nested.displayStyle?.fontSize ||
              elementCss(getElementStyle(nested, 'text')).fontSize ||
              textBrickFontSize(nested, structureSizes),
          }}
          onActivate={() => selectNested('欄位文字', 'text')}
          onChange={(content) => patch(textBlockLinkPatch(nested, content))}
        />
      </div>
    )
  }

  if (nested._type === 'richTextSection') {
    const shell = nested.displayStyle ? (effectiveSurfaceStyle(nested.displayStyle as Record<string, unknown>) as DisplayStyle) : undefined
    return (
      <div className={brickClass()} data-testid={`column-nested-${nested._key}`}>
        <button type="button" className="column-nested-remove" onClick={() => onRemoveNestedBlock(columnKey, nested._key)}>−</button>
        <div
          className="column-nested-rich"
          style={{
            ...columnCellStyle(shell),
            borderWidth: shell?.borderWidth,
            borderStyle: (shell?.borderStyle as CSSProperties['borderStyle']) || undefined,
            borderColor: shell?.borderColor,
          }}
        >
          <EditableText
            className="generic-heading"
            value={nested.heading || ''}
            style={elementCss(getElementStyle(nested, 'heading'))}
            selected={selection?.blockKey === nested._key && selection.target === 'heading'}
            onSelect={() => selectNested('標題', 'heading')}
            onCommit={(heading) => patch({heading})}
          />
          <ImageUploader
            label="上傳圖文配圖"
            image={nested.image}
            aspectRatio="auto"
            onUploaded={(image) => patch({image})}
            onSelect={() => selectNested('圖片', 'image')}
          />
          <EditableText
            className="generic-intro"
            value={nested.intro || plainBodyFromBlocks(nested.body)}
            style={elementCss(getElementStyle(nested, 'intro'))}
            selected={selection?.blockKey === nested._key && selection.target === 'intro'}
            onSelect={() => selectNested('欄位圖文', 'intro')}
            onCommit={(intro) => patch({intro, body: bodyBlocksFromPlain(intro)})}
          />
        </div>
      </div>
    )
  }

  if (nested._type === 'imageSection') {
    return (
      <div className={brickClass()} data-testid={`column-nested-${nested._key}`}>
        <button type="button" className="column-nested-remove" onClick={() => onRemoveNestedBlock(columnKey, nested._key)}>−</button>
        <GalleryUploader
          label="多選上傳圖庫"
          images={resolveGalleryImages(nested)}
          onSelect={() => selectNested('圖片／圖庫', 'image')}
          onChange={(images) => {
            patch({
              images: mergeGalleryItems(resolveGalleryImages(nested), images, createKey),
              // 圖庫清空時一併清掉舊的單張主圖，否則右欄／前台會把它當成剩下的一張
              image: images.length ? images[0] || nested.image : undefined,
              galleryRole: 'gallery',
            })
          }}
        />
        <EditableText
          className="generic-heading"
          value={nested.caption || nested.heading || ''}
          style={elementCss(getElementStyle(nested, 'caption'))}
          selected={selection?.blockKey === nested._key && selection.target === 'caption'}
          onSelect={() => selectNested('圖片說明', 'caption')}
          onCommit={(caption) => patch({caption})}
        />
        <EditableText
          className="generic-intro"
          value={nested.intro || ''}
          style={elementCss(getElementStyle(nested, 'intro'))}
          selected={selection?.blockKey === nested._key && selection.target === 'intro'}
          onSelect={() => selectNested('段落', 'intro')}
          onCommit={(intro) => patch({intro})}
        />
      </div>
    )
  }

  if (nested._type === 'heroSection' || nested._type === 'sectionHero') {
    const heading =
      nested._type === 'sectionHero' ? coerceEditableString(nested.title || nested.heading) : nested.heading || ''
    const intro =
      nested._type === 'sectionHero'
        ? coerceEditableString(nested.subtitle || nested.intro || nested.summary)
        : nested.intro || nested.summary || ''
    return (
      <div className={brickClass('column-nested-hero')} data-testid={`column-nested-${nested._key}`}>
        <button type="button" className="column-nested-remove" onClick={() => onRemoveNestedBlock(columnKey, nested._key)}>−</button>
        <ImageUploader
          label="上傳首屏圖片"
          image={nested.image}
          onUploaded={(image) => patch({image, background: image.url})}
          onSelect={() => selectNested('首屏圖片', 'image')}
        />
        <EditableText
          className="hero-title"
          value={heading}
          style={elementCss(getElementStyle(nested, 'heading'))}
          selected={selection?.blockKey === nested._key && selection.target === 'heading'}
          onSelect={() => selectNested('首屏標題', 'heading')}
          onCommit={(next) =>
            patch(
              nested._type === 'sectionHero'
                ? {title: stringToPortableBlocks(next), heading: next}
                : {heading: next},
            )
          }
        />
        <EditableText
          className="generic-intro"
          value={intro}
          style={elementCss(getElementStyle(nested, 'intro'))}
          selected={selection?.blockKey === nested._key && selection.target === 'intro'}
          onSelect={() => selectNested('首屏段落', 'intro')}
          onCommit={(next) =>
            patch(
              nested._type === 'sectionHero'
                ? {subtitle: stringToPortableBlocks(next), intro: next, summary: next}
                : {intro: next, summary: next},
            )
          }
        />
        <div className="hero-buttons">
          {resolveHeroButtons(nested).map((btn) => {
            const target = `button:${btn._key}:label`
            return (
              <EditableText
                key={btn._key}
                className="hero-cta"
                value={btn.label || '按鈕'}
                style={elementCss(getElementStyle(nested, target))}
                selected={selection?.blockKey === nested._key && selection.target === target}
                onSelect={() => selectNested('按鈕', target)}
                onCommit={(label) =>
                  patch({
                    buttons: resolveHeroButtons(nested).map((entry) =>
                      entry._key === btn._key ? {...entry, label} : entry,
                    ),
                  })
                }
              />
            )
          })}
        </div>
      </div>
    )
  }

  if (nested._type === 'callToActionSection' || nested._type === 'productCalloutSection') {
    return (
      <div className={brickClass()} data-testid={`column-nested-${nested._key}`}>
        <button type="button" className="column-nested-remove" onClick={() => onRemoveNestedBlock(columnKey, nested._key)}>−</button>
        {nested._type === 'productCalloutSection' ? (
          <ImageUploader
            label="上傳商品圖"
            image={nested.image}
            onUploaded={(image) => patch({image})}
            onSelect={() => selectNested('商品圖', 'image')}
          />
        ) : null}
        <EditableText
          className="generic-heading"
          value={nested.heading || ''}
          style={elementCss(getElementStyle(nested, 'heading'))}
          selected={selection?.blockKey === nested._key && selection.target === 'heading'}
          onSelect={() => selectNested('標題', 'heading')}
          onCommit={(heading) => patch({heading})}
        />
        <EditableText
          className="generic-intro"
          value={nested.intro || nested.overrideSummary || nested.summary || ''}
          style={elementCss(getElementStyle(nested, 'intro'))}
          selected={selection?.blockKey === nested._key && selection.target === 'intro'}
          onSelect={() => selectNested('說明', 'intro')}
          onCommit={(intro) => patch({intro, summary: intro, overrideSummary: intro})}
        />
        <EditableText
          className="hero-cta"
          value={nested.label || nested.ctaLabel || '按鈕'}
          style={elementCss(getElementStyle(nested, 'cta'))}
          selected={selection?.blockKey === nested._key && selection.target === 'cta'}
          onSelect={() => selectNested('按鈕', 'cta')}
          onCommit={(label) => patch({label, ctaLabel: label})}
        />
      </div>
    )
  }

  if (nested._type === 'designBlock' && nested.designKind === 'multiColumn') {
    return (
      <div className={brickClass('column-nested-multicol')} data-testid={`column-nested-${nested._key}`}>
        <button type="button" className="column-nested-remove" onClick={() => onRemoveNestedBlock(columnKey, nested._key)}>−</button>
        {renderEmbeddedMultiColumn(nested)}
      </div>
    )
  }

  if (nested._type === 'canvasText' || (nested._type === 'designBlock' && nested.designKind === 'textLink')) {
    const value = nested._type === 'canvasText' ? nested.content : textLinkToPortable(nested)
    return (
      <div className={brickClass()} data-testid={`column-nested-${nested._key}`}>
        <button type="button" className="column-nested-remove" onClick={() => onRemoveNestedBlock(columnKey, nested._key)}>−</button>
        <TextStructureBar
          id={`nested-structure-${nested._key}`}
          label="文字結構"
          testId={`nested-structure-${nested._key}`}
          value={readTextStructure(nested)}
          onChange={(textStructure) => patch(textStructureChanges(nested, textStructure))}
        />
        <InlineRichText
          value={value}
          style={elementCss(getElementStyle(nested, 'content'))}
          onActivate={() => selectNested('文字', 'content')}
          onChange={(content) =>
            patch({
              _type: 'canvasText',
              content: content as unknown as CanvasBlock[],
              designKind: undefined,
              items: undefined,
              heading: '',
              intro: '',
            })
          }
        />
      </div>
    )
  }

  if (nested._type === 'designBlock' && nested.designKind === 'buttonGroup') {
    const items = nested.items || []
    return (
      <div className={brickClass()} data-testid={`column-nested-${nested._key}`}>
        <button type="button" className="column-nested-remove" onClick={() => onRemoveNestedBlock(columnKey, nested._key)}>
          −
        </button>
        <CanvasDesignButtonGroup
          items={items}
          isGroupSelected={selection?.blockKey === nested._key && selection.scope === 'section'}
          isSelected={(itemKey) =>
            selection?.blockKey === nested._key && selection.target === designButtonTarget(itemKey)
          }
          EditableText={EditableText}
          createKey={createKey}
          onSelectGroup={() => selectNested('按鈕組（整組）')}
          onSelect={(itemKey) => selectNested('按鈕', designButtonTarget(itemKey))}
          onItems={(next) => patch({items: next})}
          styleFor={(itemKey) => elementCss(getElementStyle(nested, designButtonTarget(itemKey)))}
          groupStyle={buttonGroupShellStyle(nested.displayStyle)}
        />
      </div>
    )
  }

  if (nested._type === 'canvasButtonGroup') {
    const buttons = nested.buttons || []
    return (
      <div className={brickClass()} data-testid={`column-nested-${nested._key}`}>
        <button type="button" className="column-nested-remove" onClick={() => onRemoveNestedBlock(columnKey, nested._key)}>−</button>
        <div
          className={`design-button-group${selection?.blockKey === nested._key && selection.scope === 'section' ? ' is-selected' : ''}`}
          data-testid={`column-canvas-buttons-${nested._key}`}
          style={buttonGroupShellStyle(nested.displayStyle)}
          onClick={(event) => {
            event.stopPropagation()
            if ((event.target as HTMLElement | null)?.closest('[contenteditable="true"], button, a')) return
            selectNested('按鈕組（整組）')
          }}
        >
          {buttons.map((button, index) => {
            const key = String(button._key || `btn_${index}`)
            const target = `button:${key}:label`
            return (
              <div
                key={key}
                className="design-button-chip-row"
                data-button-key={key}
                data-button-kind="canvas"
                onClick={(event) => {
                  event.stopPropagation()
                  const node = event.target as HTMLElement | null
                  if (node?.closest('[contenteditable="true"], button, a')) return
                  selectNested('按鈕', target)
                }}
              >
                <EditableText
                  className="design-button-chip"
                  value={button.label || '按鈕'}
                  style={elementCss(getElementStyle(nested, target))}
                  selected={selection?.blockKey === nested._key && selection.target === target}
                  onSelect={() => selectNested('按鈕', target)}
                  onCommit={(label) =>
                    patch({buttons: buttons.map((entry) => (entry._key === key ? {...entry, label} : entry))})
                  }
                />
              </div>
            )
          })}
          <button
            type="button"
            className="array-field-bar"
            data-testid={`add-canvas-btn-${nested._key}`}
            onClick={(event) => {
              event.stopPropagation()
              patch({
                buttons: [
                  ...buttons,
                  {_key: createKey(), label: '新按鈕', href: '#', variant: 'solid'},
                ],
              })
            }}
          >
            + 新增按鈕
          </button>
        </div>
      </div>
    )
  }

  if (nested._type === 'sectionFaq' || nested._type === 'orthomolFaq') {
    const listKey = nested._type === 'orthomolFaq' ? 'faqs' : 'items'
    const rows = (nested._type === 'orthomolFaq' ? nested.faqs : nested.items) || []
    const writeRows = (next: typeof rows) => patch(nested._type === 'orthomolFaq' ? {faqs: next} : {items: next})
    return (
      <div className={brickClass()} data-testid={`column-nested-${nested._key}`}>
        <button type="button" className="column-nested-remove" onClick={() => onRemoveNestedBlock(columnKey, nested._key)}>−</button>
        <EditableText
          className="bfy-faq-heading"
          as="h2"
          value={editorHint(nested) ? nested.heading || '' : nested.heading || '常見問題'}
          placeholder={editorHint(nested) || undefined}
          style={elementCss(getElementStyle(parentBlock, `nested:${nested._key}:heading`))}
          selected={selection?.blockKey === parentBlock._key && selection.target === `nested:${nested._key}:heading`}
          onSelect={() => onSelectElement(`nested:${nested._key}:heading`, 'FAQ 標題')}
          onCommit={(heading) => patch({heading})}
        />
        {rows.length === 0 ? <p className="bfy-empty-hint">尚無問答。用下方「新增問答」加入問題與回答。</p> : null}
        <div className="bfy-faq-list">
          {rows.map((item, index) => {
            const key = String(item._key || `faq_${index}`)
            const questionTarget = `nested:${nested._key}:${listKey}:${key}:question`
            const answerTarget = `nested:${nested._key}:${listKey}:${key}:answer`
            return (
              <article key={key} className="bfy-faq-item">
                <EditableText
                  className="bfy-faq-q"
                  as="h3"
                  value={editorHint(item) ? item.question || '' : item.question || '新問題'}
                  placeholder={editorHint(item) || undefined}
                  style={elementCss(getElementStyle(parentBlock, questionTarget))}
                  selected={selection?.blockKey === parentBlock._key && selection.target === questionTarget}
                  onSelect={() => onSelectElement(questionTarget, '問題')}
                  onCommit={(question) => writeRows(rows.map((entry) => (entry._key === key ? {...entry, question} : entry)))}
                />
                <EditableText
                  className="bfy-faq-a"
                  as="p"
                  value={editorHint(item, true) ? item.answer || '' : item.answer || '請寫回答'}
                  placeholder={editorHint(item, true) || undefined}
                  style={elementCss(getElementStyle(parentBlock, answerTarget))}
                  selected={selection?.blockKey === parentBlock._key && selection.target === answerTarget}
                  onSelect={() => onSelectElement(answerTarget, '回答')}
                  onCommit={(answer) => writeRows(rows.map((entry) => (entry._key === key ? {...entry, answer} : entry)))}
                />
              </article>
            )
          })}
        </div>
        <button
          type="button"
          className="bfy-faq-add"
          onClick={(event) => {
            event.stopPropagation()
            writeRows([
              ...rows,
              {_key: createKey(), _type: 'faqItem', question: '新問題', answer: '請寫回答', category: ''},
            ])
          }}
        >
          + 新增問答
        </button>
      </div>
    )
  }

  if (nested._type === 'designBlock' && nested.designKind === 'separator') {
    return (
      <div className={brickClass()} data-testid={`column-nested-${nested._key}`}>
        <button type="button" className="column-nested-remove" onClick={() => onRemoveNestedBlock(columnKey, nested._key)}>−</button>
        <hr className="design-separator" />
      </div>
    )
  }

  if (nested._type === 'designBlock') {
    const items = nested.items || []
    return (
      <div className={brickClass()} data-testid={`column-nested-${nested._key}`}>
        <button type="button" className="column-nested-remove" onClick={() => onRemoveNestedBlock(columnKey, nested._key)}>−</button>
        <div className="design-block-head">
          <span className="design-block-icon">{designIcon(nested.designKind)}</span>
          <EditableText
            className="generic-heading"
            value={nested.heading || designLabel(nested.designKind)}
            style={elementCss(getElementStyle(parentBlock, `nested:${nested._key}:heading`))}
            selected={selection?.blockKey === parentBlock._key && selection.target === `nested:${nested._key}:heading`}
            onSelect={() => onSelectElement(`nested:${nested._key}:heading`, '設計標題')}
            onCommit={(heading) => patch({heading})}
          />
        </div>
        {items.map((item) => (
          <div key={item._key} className="design-item">
            <EditableText
              className="generic-heading"
              value={item.title || ''}
              style={elementCss(getElementStyle(parentBlock, `nested:${nested._key}:item:${item._key}:title`))}
              selected={
                selection?.blockKey === parentBlock._key &&
                selection.target === `nested:${nested._key}:item:${item._key}:title`
              }
              onSelect={() => onSelectElement(`nested:${nested._key}:item:${item._key}:title`, '項目標題')}
              onCommit={(title) =>
                patch({items: items.map((entry) => (entry._key === item._key ? {...entry, title} : entry))})
              }
            />
            <EditableText
              className="generic-intro"
              value={item.body || ''}
              style={elementCss(getElementStyle(parentBlock, `nested:${nested._key}:item:${item._key}:body`))}
              selected={
                selection?.blockKey === parentBlock._key &&
                selection.target === `nested:${nested._key}:item:${item._key}:body`
              }
              onSelect={() => onSelectElement(`nested:${nested._key}:item:${item._key}:body`, '項目內容')}
              onCommit={(body) =>
                patch({items: items.map((entry) => (entry._key === item._key ? {...entry, body} : entry))})
              }
            />
          </div>
        ))}
      </div>
    )
  }

  if (isBuyforyousDedicatedType(nested._type)) {
    return (
      <div className={brickClass()} data-testid={`column-nested-${nested._key}`}>
        <button type="button" className="column-nested-remove" onClick={() => onRemoveNestedBlock(columnKey, nested._key)}>−</button>
        {renderBuyforyousBlock(nested._type, {
          block: nested as unknown as BuyforyousCanvasCtx['block'],
          selection,
          EditableText,
          ImageUploader: ImageUploader as unknown as BuyforyousCanvasCtx['ImageUploader'],
          GalleryUploader: GalleryUploader as unknown as BuyforyousCanvasCtx['GalleryUploader'],
          elementCss,
          // 樣式寫在子積木本身（與前台 PageCanvasLeaf 一致），不要再掛外層 nested: 前綴
          getElementStyle: (target) => getElementStyle(nested, target),
          isSelected: (target) => selection?.blockKey === nested._key && selection.target === target,
          selectElement: (target, label) => selectNested(label, target),
          selectBlock: (key, label, target) => {
            if (onSelectBlock) {
              onSelectBlock(key, label || blockLabel(nested._type, nested), target)
              return
            }
            if (target) onSelectElement(`nested:${key}:${target}`, label || blockLabel(nested._type, nested))
            else onSelectElement(`nested:${key}`, label || blockLabel(nested._type, nested))
          },
          update: (changes) => patch(changes as CanvasBlockPatch),
          updateByKey: (key, changes) => {
            if (key === nested._key) {
              patch(changes as CanvasBlockPatch)
              return
            }
            // 欄內積木裡再巢狀的積木（例如雙欄內的圖庫）也要能寫回
            const [next] = mapCanvasBlock([nested], key, (block) => ({...block, ...(changes as CanvasBlockPatch)}))
            if (!next) return
            const deep: CanvasBlockPatch = {}
            if (Array.isArray(nested.content)) deep.content = next.content
            if (Array.isArray(nested.columns)) deep.columns = next.columns
            if (Array.isArray(nested.left)) deep.left = next.left
            if (Array.isArray(nested.right)) deep.right = next.right
            if (Object.keys(deep).length) patch(deep)
          },
          createKey,
          blockLabel: (type, block) => blockLabel(type, block as CanvasBlock | undefined),
          openBlockPicker: handlers.onOpenPicker,
          picked: handlers.picked,
          onPickGallery: handlers.onPickGallery,
          columnDrag: handlers.columnDrag,
          onColumnDrag: handlers.onColumnDrag,
        })}
      </div>
    )
  }

  return (
    <div className={brickClass()} data-testid={`column-nested-${nested._key}`}>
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
  pickerAt,
  onPickerAt,
}: {
  item: DesignItem
  handlers: ColumnCanvasHandlers
  pickerAt: number | null
  onPickerAt: (at: number | null) => void
}) {
  const blocks = resolveColumnBlocks(item)
  const spotAt = (index: number): InsertSpot => ({
    place: 'designColumn',
    blockKey: handlers.parentBlock._key,
    columnKey: item._key,
    index,
  })

  return (
    <div className="column-nested-blocks" data-testid={`column-nested-${item._key}`}>
      <InsertMarker spot={spotAt(0)} />
      {blocks.map((nested, index) => (
        <ColumnNestedSlot key={nested._key} blockKey={nested._key}>
          <BlockToolbarSlot blockKey={nested._key} />
          <ImageAnchor blockKey={nested._key}>
            <ColumnNestedBlockCard nested={nested} columnKey={item._key} handlers={handlers} />
          </ImageAnchor>
          <InsertMarker spot={spotAt(index + 1)} />
          <button
            type="button"
            className={`canvas-insert-add${pickerAt === index + 1 ? ' is-armed' : ''}`}
            data-testid={`column-insert-${item._key}-${index + 1}`}
            title="在這顆積木下方加入"
            onClick={(event) => {
              event.stopPropagation()
              onPickerAt(index + 1)
              handlers.onOpenPicker({
                place: 'designColumn',
                blockKey: handlers.parentBlock._key,
                columnKey: item._key,
                index: index + 1,
              })
            }}
          >
            +
          </button>
        </ColumnNestedSlot>
      ))}
    </div>
  )
}

/** 多重欄位內的積木槽：接受工具列拖曳 handle 的放下（同欄內搬移）。 */
function ColumnNestedSlot({blockKey, children}: {blockKey: string; children: ReactNode}) {
  const host = useBlockToolbarHost()
  return (
    <div
      className="column-nested-slot"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        if (host?.dropOn(blockKey)) {
          event.preventDefault()
          event.stopPropagation()
        }
      }}
    >
      {children}
    </div>
  )
}

function MultiColumnBlock({
  block,
  selection,
  onSelectElement,
  onSelectBlock,
  onSelectColumn,
  onApplyLayout,
  onUpdateColumn,
  onAddColumn,
  onRemoveColumn,
  onUpdateNestedBlock,
  onRemoveNestedBlock,
  renderEmbeddedMultiColumn,
  embed,
  onOpenPicker,
  pickerColumn,
  onPickerColumn,
  picked,
  onPickGallery,
  columnDrag,
  onColumnDrag,
  onUpdateRatios,
}: {
  block: CanvasBlock
  selection: CanvasSelection | null
  onSelectElement: (target: string, label: string) => void
  onSelectBlock?: (blockKey: string, label: string, target?: string) => void
  onSelectColumn: (columnKey: string) => void
  onApplyLayout: (layoutId: string) => void
  onUpdateRatios?: (ratios: number[]) => void
  onUpdateColumn: (itemKey: string, changes: Partial<DesignItem>) => void
  onAddColumn: () => void
  onRemoveColumn: (itemKey: string) => void
  onUpdateNestedBlock: (columnKey: string, nestedKey: string, changes: CanvasBlockPatch) => void
  onRemoveNestedBlock: (columnKey: string, nestedKey: string) => void
  renderEmbeddedMultiColumn: (nestedBlock: CanvasBlock) => ReactNode
  embed?: {patchSelf: (patch: CanvasBlockPatch) => void}
  onOpenPicker: (target: InsertTarget) => void
  pickerColumn: PickerColumn | null
  onPickerColumn: (next: PickerColumn | null | ((current: PickerColumn | null) => PickerColumn | null)) => void
  picked: Record<string, string>
  onPickGallery: (group: string, src: string) => void
  columnDrag: {colKey: string; from: number; count: number} | null
  onColumnDrag: (next: {colKey: string; from: number; count: number} | null) => void
}) {
  const toolbarHost = useBlockToolbarHost()
  const savedRatios = block.columnRatios?.length
    ? block.columnRatios
    : (block.items || []).map((item) => item.ratio || 1)
  const gridRef = useRef<HTMLDivElement | null>(null)
  const [liveRatios, setLiveRatios] = useState<number[] | null>(null)
  const ratios = liveRatios || savedRatios
  const ratioLabel = columnRatioLabel(ratios, block.columnLayout, Boolean(liveRatios))

  const patchSelf = embed?.patchSelf
  const commitRatios = (next: number[]) => {
    const items = (block.items || []).map((entry, index) => ({...entry, ratio: next[index] || 1}))
    if (patchSelf) patchSelf({columnRatios: next, items, columnLayout: 'custom'})
    else onUpdateRatios?.(next)
  }
  const startResize = (event: ReactPointerEvent<HTMLSpanElement>, index: number) => {
    event.preventDefault()
    event.stopPropagation()
    const grid = gridRef.current
    if (!grid) return
    const count = (block.items || []).length
    const gap = Number.parseFloat(getComputedStyle(grid).columnGap || '0') || 0
    const usable = grid.getBoundingClientRect().width - gap * Math.max(0, count - 1)
    if (usable <= 0) return
    const start = columnRatiosToPercents(savedRatios.slice(0, count).concat(Array(Math.max(0, count - savedRatios.length)).fill(1)))
    const startX = event.clientX
    const handle = event.currentTarget
    handle.setPointerCapture(event.pointerId)
    let latest = start
    const pairTotal = start[index] + start[index + 1]
    const onMove = (moveEvent: PointerEvent) => {
      const delta = ((moveEvent.clientX - startX) / usable) * 100
      const left = Math.min(pairTotal - COLUMN_MIN_PERCENT, Math.max(COLUMN_MIN_PERCENT, start[index] + delta))
      const next = [...start]
      next[index] = Math.round(left * 10) / 10
      next[index + 1] = Math.round((pairTotal - left) * 10) / 10
      latest = next
      setLiveRatios(next)
    }
    const onUp = () => {
      handle.removeEventListener('pointermove', onMove)
      handle.removeEventListener('pointerup', onUp)
      handle.removeEventListener('pointercancel', onUp)
      setLiveRatios(null)
      if (latest !== start) commitRatios(columnRatiosToPercents(latest))
    }
    handle.addEventListener('pointermove', onMove)
    handle.addEventListener('pointerup', onUp)
    handle.addEventListener('pointercancel', onUp)
  }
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
      const current = block.columnRatios || (block.items || []).map((item) => item.ratio || 1)
      const added = appendedColumnRatio(current)
      const ratiosNext = [...current, added]
      patchSelf({
        items: [...(block.items || []), createEmptyColumn(added)],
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
    onSelectElement: (target, label) => {
      onPickerColumn(null)
      onSelectElement(target, label)
    },
    onSelectBlock: onSelectBlock
      ? (blockKey, label, target) => {
          onPickerColumn(null)
          onSelectBlock(blockKey, label, target)
        }
      : undefined,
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
    onOpenPicker,
    picked,
    onPickGallery,
    columnDrag,
    onColumnDrag,
  }

  const shellBg = imageUrl(block.backgroundImage || (block.background ? {url: String(block.background)} : undefined))

  return (
    <div
      className={`multi-column-block${shellBg ? ' has-shell-bg' : ''}`}
      data-testid="multi-column-block"
      style={
        shellBg
          ? {
              backgroundImage: `url(${shellBg})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              backgroundRepeat: 'no-repeat',
            }
          : undefined
      }
    >
      {!embed && (
        <div className="multi-column-toolbar" onClick={(event) => event.stopPropagation()}>
          <span className="multi-column-title" data-testid={`column-ratio-label-${block._key}`}>{ratioLabel}</span>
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
      {embed ? <span className="multi-column-title is-embedded" data-testid={`column-ratio-label-${block._key}`}>{ratioLabel}</span> : null}
      <div
        ref={gridRef}
        className={`multi-column-grid${liveRatios ? ' is-resizing' : ''}`}
        style={{gridTemplateColumns: columnGridTemplate(ratios)}}
      >
        {(block.items || []).map((item, columnIndex) => {
          const shellTarget = columnShellTarget(item._key)
          const isColumnSelected = embed
            ? selection?.target === columnShellTarget(item._key, block._key)
            : selection?.blockKey === block._key && selection.target === shellTarget
          const blocks = resolveColumnBlocks(item)
          const isEmpty = blocks.length === 0
          const columnSpot = (index: number): InsertSpot => ({place: 'designColumn', blockKey: block._key, columnKey: item._key, index})

          return (
            <div
              key={item._key}
              className={`multi-column-cell ${isColumnSelected ? 'is-selected' : ''}`}
              data-testid={`column-cell-${item._key}`}
              style={columnCellStyle(item.displayStyle, item.backgroundImage, {shellBg: Boolean(shellBg)})}
              {...containerDropProps(toolbarHost, () => columnSpot(blocks.length))}
              onClick={(event) => {
                event.stopPropagation()
                const node = event.target as HTMLElement | null
                if (node?.closest('button, a, input, textarea, select, .canvas-insert-add')) {
                  return
                }
                if (node?.closest('[contenteditable="true"]')) {
                  onPickerColumn(null)
                  return
                }
                const card = node?.closest('[data-testid^="column-nested-"]')
                const nestedKey = card?.getAttribute('data-testid')?.slice('column-nested-'.length) || ''
                const buttonKey = node?.closest('[data-button-key]')?.getAttribute('data-button-key') || ''
                if (nestedKey && buttonKey) {
                  const kind = node?.closest('[data-button-kind="canvas"]') ? 'canvas' : 'design'
                  const target =
                    kind === 'canvas'
                      ? `nested:${nestedKey}:button:${buttonKey}:label`
                      : `nested:${nestedKey}:${designButtonTarget(buttonKey)}`
                  onSelectElement(target, '按鈕')
                  onPickerColumn(null)
                  return
                }
                if (nestedKey) {
                  onSelectElement(`nested:${nestedKey}`, '積木')
                  onPickerColumn(null)
                  return
                }
                onSelectColumn(item._key)
                onPickerColumn((current) => (current?.key === item._key ? null : current))
              }}
            >
              {columnIndex < (block.items || []).length - 1 ? (
                <span
                  role="separator"
                  aria-orientation="vertical"
                  aria-label="拖曳調整欄寬"
                  title="拖曳調整欄寬"
                  className="multi-column-resizer"
                  data-testid={`column-resizer-${block._key}-${columnIndex}`}
                  onPointerDown={(event) => startResize(event, columnIndex)}
                  onClick={(event) => event.stopPropagation()}
                />
              ) : null}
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
                <div className="column-empty-actions">
                  <InsertMarker spot={columnSpot(0)} />
                  <button
                    type="button"
                    className="canvas-insert-add"
                    data-testid={`column-empty-add-${item._key}`}
                    title="在此欄加入積木"
                    onClick={(event) => {
                      event.stopPropagation()
                      onPickerColumn({key: item._key, at: 0})
                      onOpenPicker({
                        place: 'designColumn',
                        blockKey: block._key,
                        columnKey: item._key,
                        index: 0,
                      })
                    }}
                  >
                    +
                  </button>
                  <ContainerPasteButton spot={columnSpot(0)} testId={`column-empty-paste-${item._key}`} />
                </div>
              ) : (
                <ColumnNestedBlocks
                  item={item}
                  handlers={columnHandlers}
                  pickerAt={pickerColumn && pickerColumn.key === item._key ? pickerColumn.at : null}
                  onPickerAt={(at) => onPickerColumn(at == null ? null : {key: item._key, at})}
                />
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function ImageUploader({
  label,
  image,
  onUploaded,
  multiple,
  onUploadedMany,
  borderRadius,
  aspectRatio,
  imageWidthPercent,
  hoverEffect,
  frame,
  onSelect,
  onClear,
  onExtraImages,
  compact,
}: {
  label: string
  image?: ImageValue
  onUploaded: (next: ImageValue) => void
  /** 沒有預覽大框，只有一顆「＋ 加入」小方塊，例如場景卡片的「加入更多照片」 */
  compact?: boolean
  multiple?: boolean
  onUploadedMany?: (next: ImageValue[]) => void
  borderRadius?: string | number
  aspectRatio?: string
  imageWidthPercent?: number
  hoverEffect?: string
  frame?: 'contain'
  onSelect?: () => void
  onClear?: () => void
  /** 多選時第 2 張起的去處；未提供時交給所屬積木（ImageAnchor），都沒有則維持單選 */
  onExtraImages?: (next: ImageValue[]) => void
}) {
  const anchorSink = useExtraImagesSink(onExtraImages as ((images: PickedImage[]) => void) | undefined)
  /** 圖庫型（multiple + onUploadedMany）全部給 onUploadedMany；單圖型第 1 張給欄位、其餘給 sink */
  const deliverMany: ((next: ImageValue[]) => void) | null =
    multiple && onUploadedMany
      ? onUploadedMany
      : anchorSink
        ? (next) => splitPicked(next as PickedImage[], (first) => onUploaded(first as ImageValue), anchorSink)
        : null
  const toValue = (picked: {asset?: ImageValue['asset']; url?: string; alt?: string}): ImageValue => ({
    _type: 'image',
    asset: picked.asset,
    url: picked.url,
    alt: picked.alt || label,
  })
  const pickMany = deliverMany ? (picked: Array<{asset?: ImageValue['asset']; url?: string; alt?: string}>) => deliverMany(picked.map(toValue)) : undefined
  const src = compact ? '' : imageUrl(image)
  const isCircle = String(borderRadius ?? '') === '999'
  const widthPct =
    typeof imageWidthPercent === 'number' && Number.isFinite(imageWidthPercent)
      ? Math.min(100, Math.max(10, imageWidthPercent))
      : 100
  /** 只帶使用者設定的尺寸；其餘外觀在 canvas-layout.css 的 .media-preview */
  const sizing: CSSProperties | undefined =
    frame === 'contain'
      ? undefined
      : {
          width: `${widthPct}%`,
          ...(isCircle || aspectRatio === 'auto'
            ? {}
            : {aspectRatio: aspectRatio && aspectRatio !== 'auto' ? aspectRatio : '4 / 3'}),
          ...(isCircle ? {} : Number(borderRadius) ? {borderRadius: Number(borderRadius)} : {}),
        }
  const previewClass = [
    'media-preview',
    `img-hover-${hoverEffect || 'none'}`,
    isCircle ? 'is-circle' : '',
    aspectRatio === 'auto' ? 'is-natural' : '',
    frame === 'contain' ? 'is-contain' : '',
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <CanvasImage
      label={label.replace(/^上傳/, '')}
      src={src}
      alt={image?.alt || label}
      className={`media-slot${compact ? ' media-slot--compact' : ''}`}
      imgClassName={previewClass}
      imgSizing={sizing}
      multi={Boolean(multiple && onUploadedMany)}
      onActivate={onSelect}
      onPick={(picked) => onUploaded(toValue(picked))}
      onPickMany={pickMany}
      testId={compact ? 'image-uploader-add' : 'image-uploader'}
      empty={compact ? `＋ ${label}` : undefined}
    >
      {src && onClear ? (
        <button
          type="button"
          className="bfy-cimg__remove"
          data-canvas-image-skip=""
          data-testid="image-uploader-clear"
          aria-label={`移除${label.replace(/^上傳/, '')}`}
          title="移除這張圖"
          onClick={(event) => {
            event.stopPropagation()
            onClear()
          }}
        >
          ×
        </button>
      ) : null}
    </CanvasImage>
  )
}

/** 圖庫：縮圖點一下＝換這張、× 移除、＋ 加入（媒體庫可多選／一次上傳多張），與商店輪播同一套 CanvasImage */
export function GalleryUploader({
  label,
  images,
  onChange,
  onSelect,
  showGrid = true,
}: {
  label: string
  images: ImageValue[]
  onChange: (next: ImageValue[]) => void
  onSelect?: () => void
  showGrid?: boolean
}) {
  /** 連續操作（刪一張再馬上加）時以最新清單為準，避免用到舊的 props */
  const latestRef = useRef(images)
  latestRef.current = images
  const [added, setAdded] = useState(0)
  useEffect(() => {
    if (!added) return
    const timer = window.setTimeout(() => setAdded(0), 4000)
    return () => window.clearTimeout(timer)
  }, [added])
  const toItem = (item: {asset?: ImageValue['asset']; url?: string; alt?: string}): ImageValue => ({
    _type: 'galleryImage',
    asset: item.asset,
    url: item.url,
    alt: item.alt || '',
    image: {_type: 'image', asset: item.asset, url: item.url, alt: item.alt || ''},
  })
  const commit = (next: ImageValue[]) => {
    latestRef.current = next
    onChange(next)
  }
  const append = (picked: Array<{asset?: ImageValue['asset']; url?: string; alt?: string}>) => {
    if (!picked.length) return
    setAdded(picked.length)
    commit([...latestRef.current, ...picked.map(toItem)])
    onSelect?.()
  }
  const replaceAt = (index: number, picked: {asset?: ImageValue['asset']; url?: string; alt?: string}) => {
    commit(
      latestRef.current.map((item, i) =>
        i === index
          ? {...item, ...toItem({...picked, alt: item.alt || picked.alt})}
          : item,
      ),
    )
  }
  return (
    <div className="gallery-uploader" data-testid="gallery-uploader" onClick={(event) => event.stopPropagation()}>
      <div className={`gallery-grid${showGrid ? '' : ' gallery-grid--add-only'}`}>
        {showGrid
          ? images.map((item, index) => (
              <CanvasImage
                key={item._key || `img-${index}`}
                label={`第 ${index + 1} 張`}
                src={imageUrl(item)}
                alt={item.alt || label}
                className="gallery-item"
                imgClassName="gallery-thumb"
                testId="gallery-item"
                extras="none"
                onActivate={onSelect}
                onPick={(picked) => replaceAt(index, picked)}
              >
                <button
                  type="button"
                  className="bfy-cimg__remove"
                  data-canvas-image-skip=""
                  data-testid="gallery-remove"
                  aria-label="移除此圖"
                  title="移除此圖"
                  onClick={(event) => {
                    event.stopPropagation()
                    commit(latestRef.current.filter((_, i) => i !== index))
                  }}
                >
                  ×
                </button>
              </CanvasImage>
            ))
          : null}
        <CanvasImage
          label="圖片"
          className="gallery-add"
          testId="gallery-add"
          multi
          empty={images.length ? '＋ 圖片' : `＋ 加入圖片（可多選）`}
          onActivate={onSelect}
          onPick={(picked) => append([picked])}
          onPickMany={append}
        />
      </div>
      {added ? (
        <div className="media-added" role="status" data-testid="gallery-added">
          已加入 {added} 張
        </div>
      ) : null}
    </div>
  )
}

function safeImageHref(value: string) {
  const href = value.trim()
  return /^(https?:\/\/|mailto:|tel:|\/|#)/i.test(href) ? href : ''
}

function ImageHrefField({
  value,
  blank,
  onCommit,
}: {
  value: string
  blank: boolean
  onCommit: (href: string, blank: boolean) => void
}) {
  const [draft, setDraft] = useState(value)
  const [openBlank, setOpenBlank] = useState(blank)
  const [prev, setPrev] = useState(`${value}\0${blank}`)
  const [error, setError] = useState('')
  const sync = `${value}\0${blank}`
  if (sync !== prev) {
    setPrev(sync)
    setDraft(value)
    setOpenBlank(blank)
  }
  const commit = (nextBlank = openBlank) => {
    const next = draft.trim()
    if (!next) {
      onCommit('', nextBlank)
      return
    }
    if (!safeImageHref(next)) {
      setError('請用 http、https、mailto、tel 或 / 開頭')
      return
    }
    onCommit(next, nextBlank)
  }
  return (
    <div className="editor-group" data-testid="image-href-field">
      <div className="group-label">圖片連結</div>
      <input
        className="floating-panel-input"
        value={draft}
        placeholder="https:// 或 /路徑"
        onChange={(event) => {
          setDraft(event.currentTarget.value)
          setError('')
        }}
        onBlur={() => commit()}
        onKeyDown={(event) => {
          if (event.key === 'Enter') (event.currentTarget as HTMLInputElement).blur()
        }}
      />
      <label className="align-row" style={{marginTop: 8, gap: 8}}>
        <input
          type="checkbox"
          data-testid="image-href-blank"
          checked={openBlank}
          onChange={(event) => {
            const next = event.currentTarget.checked
            setOpenBlank(next)
            const href = draft.trim()
            if (!href || safeImageHref(href)) onCommit(href, next)
          }}
        />
        <span>開新視窗</span>
      </label>
      {error ? <div className="media-error">{error}</div> : null}
    </div>
  )
}

function locateColumnNested(
  block: CanvasBlock | undefined,
  nestedKey: string,
): {columnKey: string; nested: CanvasBlock} | null {
  if (!block) return null
  if (Array.isArray(block.items)) {
    for (const item of block.items as DesignItem[]) {
      for (const nested of resolveColumnBlocks(item)) {
        if (nested._key === nestedKey) return {columnKey: item._key, nested}
        const deeper = locateColumnNested(nested, nestedKey)
        if (deeper) return deeper
      }
    }
  }
  // canvasColumns：欄位在 columns[].content，不是 items
  if (Array.isArray(block.columns)) {
    for (const column of block.columns) {
      const col = column as CanvasBlock
      const content = Array.isArray(col.content) ? (col.content as CanvasBlock[]) : []
      for (const nested of content) {
        if (nested._key === nestedKey) return {columnKey: String(col._key || ''), nested}
        const deeper = locateColumnNested(nested, nestedKey)
        if (deeper) return deeper
      }
    }
  }
  for (const field of [block.content, block.left, block.right] as Array<CanvasBlock[] | undefined>) {
    if (!Array.isArray(field)) continue
    for (const nested of field) {
      if (nested._key === nestedKey) return {columnKey: '', nested}
      const deeper = locateColumnNested(nested, nestedKey)
      if (deeper) return deeper
    }
  }
  return null
}

const ITEM_IMAGE_OWNER_TYPES = new Set([
  'lifeStories',
  'lifeProposals',
  'lifeProposal',
  'sectionFeatureGrid',
  'canvasProofCards',
  'sectionTestimonials',
  'productScenes',
])

function blockOwnsItemImageTarget(block: CanvasBlock, target: string): boolean {
  const match = /^(item|card|story):([^:]+):(image|avatar)$/.exec(target)
  if (!match || !ITEM_IMAGE_OWNER_TYPES.has(String(block._type || ''))) return false
  const [, scope, itemKey] = match
  const type = String(block._type || '')
  const listKey =
    scope === 'story'
      ? 'stories'
      : type === 'sectionFeatureGrid' || type === 'lifeProposal'
        ? 'cards'
        : 'items'
  const list = Array.isArray((block as Record<string, unknown>)[listKey])
    ? ((block as Record<string, unknown>)[listKey] as Array<{_key?: string}>)
    : []
  return list.some((entry, index) => entry._key === itemKey || `${scope}_${index}` === itemKey)
}

function findItemImageOwner(list: CanvasBlock[] | undefined, target: string): CanvasBlock | undefined {
  if (!list) return undefined
  for (const child of list) {
    if (blockOwnsItemImageTarget(child, target)) return child
    const hit =
      findItemImageOwner(child.content, target) ||
      findItemImageOwner(child.left, target) ||
      findItemImageOwner(child.right, target)
    if (hit) return hit
    if (Array.isArray(child.columns)) {
      for (const column of child.columns) {
        const nested = findItemImageOwner((column as CanvasBlock).content as CanvasBlock[] | undefined, target)
        if (nested) return nested
      }
    }
    if (Array.isArray(child.items)) {
      for (const item of child.items) {
        const blocks = Array.isArray((item as {blocks?: CanvasBlock[]}).blocks)
          ? (item as {blocks: CanvasBlock[]}).blocks
          : []
        const nested = findItemImageOwner(blocks, target)
        if (nested) return nested
      }
    }
  }
  return undefined
}

/** 點故事／卡片圖：解析「該圖所屬積木」＋去掉 nested: 前綴的 target，供右欄 StructureImageControl 連動 */
function resolveItemImageEdit(
  selectedBlock: CanvasBlock | undefined,
  blocks: CanvasBlock[],
  selectionTarget?: string,
): {block: CanvasBlock; target: string; patchKey: string} | null {
  const raw = String(selectionTarget || '')
  const nestedMatch = /^nested:([^:]+):((?:item|card|story):[^:]+:(?:image|avatar))$/.exec(raw)
  if (nestedMatch) {
    const nestedKey = nestedMatch[1]
    const stripped = nestedMatch[2]
    const located = locateColumnNested(selectedBlock, nestedKey)
    const nested = located?.nested || findCanvasBlock(blocks, nestedKey)
    if (!nested) return null
    return {block: nested, target: stripped, patchKey: nested._key}
  }
  const plainMatch = /^((?:item|card|story):[^:]+:(?:image|avatar))$/.exec(raw)
  if (!plainMatch || !selectedBlock) return null
  const stripped = plainMatch[1]
  // 選取已落在故事輪播本身（獨立或群組內選對）
  if (blockOwnsItemImageTarget(selectedBlock, stripped)) {
    return {block: selectedBlock, target: stripped, patchKey: selectedBlock._key}
  }
  // 群組殼舊選取：blockKey 仍是 sectionBlock，target 卻是 story:…:image → 在 content／全樹找擁有者
  const owner =
    findItemImageOwner(selectedBlock.content, stripped) ||
    findItemImageOwner(selectedBlock.left, stripped) ||
    findItemImageOwner(selectedBlock.right, stripped) ||
    findItemImageOwner(blocks, stripped)
  if (owner) return {block: owner, target: stripped, patchKey: owner._key}
  return null
}

/** 畫布外層：提供全站「文字結構字級」給所有文字積木。 */
export const CanvasEditor: UserViewComponent = (props) => (
  <TextStructureSizesProvider>
    <CanvasEditorInner {...props} />
  </TextStructureSizesProvider>
)

const CanvasEditorInner: UserViewComponent = ({document, documentId, schemaType}) => {
  const allowHtmlTools = canUseHtmlTools(useCurrentUser())
  const structureSizes = useTextStructureSizes()
  const client = useClient({apiVersion: '2024-06-01'})
  const router = useRouter()
  const ops = useDocumentOperation(documentId.replace(/^drafts\./, ''), schemaType.name)
  const displayed = (document.displayed || {}) as Record<string, unknown>
  const listCard = (displayed.listCardSection || {}) as {
    title?: string
    description?: string
    price?: number
    media?: {_type?: 'image'; asset?: {_type?: 'reference'; _ref?: string}; url?: string}
    slug?: {current?: string}
  }
  const docTitle =
    typeof displayed.title === 'string' && displayed.title
      ? displayed.title
      : typeof listCard.title === 'string'
        ? listCard.title
        : ''
  const docSlug =
    displayed.slug && typeof displayed.slug === 'object' && displayed.slug !== null
      ? String((displayed.slug as {current?: string}).current || '')
      : typeof displayed.slug === 'string'
        ? displayed.slug
        : String(listCard.slug?.current || '')
  const fieldName = resolveSectionsField(displayed)
  /** 商店頁（slug=shop）：標題列上方多一格眉標 */
  const isShopPage = schemaType.name === 'page' && docSlug === 'shop'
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
  const [insertTarget, setInsertTarget] = useState<InsertTarget | null>(null)
  /** 上次選取或加入過積木的欄（多欄商品版面）；沒選取時左欄「＋」加在這欄 */
  const [lastColumnKey, setLastColumnKey] = useState<string | null>(null)
  const [canvasInsertAt, setCanvasInsertAt] = useState<number | null>(null)
  const [immersive, setImmersive] = useState(false)
  const [allPicked, setAllPicked] = useState(false)
  const allPickedRef = useRef(false)
  const canvasKeyRef = useRef<(event: KeyboardEvent) => void>(() => {})
  /** 畫布復原／重做：commit 前的積木陣列快照（上限 50） */
  const historyRef = useRef<{past: CanvasBlock[][]; future: CanvasBlock[][]; at: number; last: number}>({
    past: [],
    future: [],
    at: 0,
    last: 0,
  })
  const recordHistory = (blocks: CanvasBlock[], coalesce = false) => {
    const history = historyRef.current
    if (history.past[history.past.length - 1] === blocks) return
    const now = Date.now()
    /** 連續打字（deferCommit）在 1.2 秒內合併成一步；不影響 Ctrl+Z 何時可按 */
    if (coalesce && history.past.length && now - history.at < 1200) {
      history.at = now
      return
    }
    history.future = []
    history.past.push(blocks)
    if (history.past.length > 50) history.past.shift()
    history.at = coalesce ? now : 0
  }
  /** 工具列拖曳 handle 正在拖的積木 key */
  const treeDragRef = useRef<string | null>(null)
  const markAllPicked = (next: boolean) => {
    allPickedRef.current = next
    setAllPicked(next)
  }
  const [previewOpening, setPreviewOpening] = useState(false)
  const [activePropertyFocus, setActivePropertyFocus] = useState<ActivePropertyFocus | null>(null)

  /** 切換積木時清空；同積木內改點「圖片疊色」則啟動恢復按鈕 */
  useEffect(() => {
    setActivePropertyFocus(null)
  }, [state.selection?.blockKey])
  useEffect(() => {
    const target = state.selection?.target
    if (target === 'image-media' || target === 'hero-media') {
      setActivePropertyFocus({
        prop: 'backgroundColor',
        label: '圖片疊色',
        scope: 'element',
        target,
      })
      return
    }
    setActivePropertyFocus((prev) =>
      prev && (prev.label === '圖片疊色' || prev.label === '圖片疊加色') ? null : prev,
    )
  }, [state.selection?.target, state.selection?.blockKey])
  const [leftOpen, setLeftOpen] = useState(true)
  const [editorOpen, setEditorOpen] = useState(true)
  const [inspectorTab, setInspectorTab] = useState<FloatingInspectorTab>(
    schemaType.name === 'product' || schemaType.name === 'siteSettings' ? 'page' : 'block',
  )
  const [codeEditKey, setCodeEditKey] = useState<string | null>(null)
  const [pickerColumn, setPickerColumn] = useState<PickerColumn | null>(null)
  const [picked, setPicked] = useState<Record<string, string>>({})
  const [dragFrom, setDragFrom] = useState<CanvasDrag | null>(null)
  const [saveDraftBusy, setSaveDraftBusy] = useState(false)
  const [saveDraftDone, setSaveDraftDone] = useState(false)
  const saveDraftTimer = useRef<number | null>(null)
  const [publishBusy, setPublishBusy] = useState(false)
  const [pageActionNote, setPageActionNote] = useState('')
  const columnDrag = dragFrom?.scope === 'column' ? {colKey: dragFrom.colKey, from: dragFrom.from, count: dragFrom.count} : null
  const pickGallery = (group: string, src: string) => setPicked((current) => ({...current, [group]: src}))
  const setColumnDrag = (next: {colKey: string; from: number; count: number} | null) =>
    setDragFrom(next ? {scope: 'column', ...next} : null)
  const workspaceRef = useRef<HTMLDivElement | null>(null)
  useSiteBackgroundVar(workspaceRef)
  useLayoutDefaultsVars(workspaceRef)
  const centerRef = useRef<HTMLElement | null>(null)
  const pendingScrollKeyRef = useRef<string | null>(null)
  const heldPreviewHtml = useRef(new Map<string, string>())
  /** ⋮「以 HTML 編輯」：目前在畫布上顯示 HTML 原始碼的積木，與切換前的狀態（沒改就還原） */
  const [htmlSourceKey, setHtmlSourceKey] = useState<string | null>(null)
  const htmlSourceOrigin = useRef<{key: string; seeded: string; mode?: string; html?: unknown} | null>(null)
  const blocksRef = useRef<CanvasBlock[]>([])
  const previewCommitTimer = useRef<number | null>(null)
  const previewWindowRef = useRef<Window | null>(null)
  blocksRef.current = state.blocks

  useEffect(() => {
    setState((prev) => {
      const merged = incoming.map((block) => {
        const held = heldPreviewHtml.current.get(block._key)
        if (held == null) return block
        if (String(block.htmlContent || '') === held) {
          heldPreviewHtml.current.delete(block._key)
          return block
        }
        return {...block, htmlContent: held, editorMode: 'html' as const}
      })
      const next = canvasReducer(prev, {type: 'hydrate', blocks: merged, fieldName})
      blocksRef.current = next.blocks
      return next
    })
  }, [incoming, fieldName])

  // 每次選取（含重新選取同一個積木，例如媒體庫多選加入後）都切回右欄「區塊」分頁；
  // 只在 select 時換新 selection 物件，存檔回寫（hydrate）不會觸發
  useEffect(() => {
    if (state.selection?.blockKey) setInspectorTab('block')
  }, [state.selection])

  useEffect(() => {
    const picked = state.selection
    if (!picked?.blockKey) return
    const tree = asTree(state.blocks)
    const shell = parseColumnShellTarget(picked.target)
    if (shell && (findColumnInTree(tree, shell.columnKey) || findDesignColumnInTree(tree, shell.columnKey))) {
      setLastColumnKey(shell.columnKey)
      return
    }
    const nested = /^nested:([^:]+)/.exec(picked.target || '')?.[1]
    const key = nested && locateBlock(tree, nested) ? nested : picked.blockKey
    if (findColumnInTree(tree, key)) {
      setLastColumnKey(key)
      return
    }
    const located = locateBlock(tree, key)
    if (located?.container.kind === 'column' || located?.container.kind === 'designColumn') {
      setLastColumnKey(located.container.columnKey)
    } else if (located?.container.kind === 'root') setLastColumnKey(null)
  }, [state.selection])

  useEffect(() => {
    const key = pendingScrollKeyRef.current
    if (!key) return
    pendingScrollKeyRef.current = null
    let done = false
    const frame = window.requestAnimationFrame(() => {
      done = true
      scrollBlockIntoCenter(centerRef.current, key)
    })
    return () => {
      window.cancelAnimationFrame(frame)
      /** 存檔回寫緊接著又觸發一次：沒捲到就留給下一次，不要整個丟掉 */
      if (!done && !pendingScrollKeyRef.current) pendingScrollKeyRef.current = key
    }
  }, [state.blocks, state.selection?.blockKey])

  const selectedBlock = state.selection
    ? findCanvasBlock(state.blocks, state.selection.blockKey) || state.blocks[0]
    : undefined
  const canvasTocHeadings = useMemo(() => collectCanvasTocHeadings(state.blocks), [state.blocks])
  /** 標題結構檢查（原「網站視覺編輯器」發布前把關，移到畫布「頁面」分頁即時顯示） */
  const seoIssues = useMemo(
    () => validatePageSeo(String(docTitle || ''), state.blocks as unknown as SeoCanvasBlock[]),
    [docTitle, state.blocks],
  )
  const selectedCanvasColumns = selectedBlock?._type === 'canvasColumns' && Array.isArray(selectedBlock.columns)
    ? (selectedBlock.columns as Array<Record<string, unknown>>)
    : []
  const selectedDesignRatios = selectedBlock?.designKind === 'multiColumn'
    ? (selectedBlock.columnRatios?.length
        ? selectedBlock.columnRatios
        : (selectedBlock.items || []).map((item) => item.ratio || 1))
    : []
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
      : (selectedBlock?.items || []).find((entry) => entry._key === selectedColumnTarget.columnKey) ||
        ((selectedBlock?.columns || []) as DesignItem[]).find(
          (entry) => entry._key === selectedColumnTarget.columnKey,
        )
    : undefined
  const activeElementStyle = getElementStyle(selectedBlock, selection?.target)
  const activeColumnStyle = selectedColumnItem?.displayStyle || {}
  const structureTargets = (() => {
    if (!selectedBlock) return [] as Array<{key: string; columnKey: string; block: CanvasBlock}>
    const found: Array<{key: string; columnKey: string; block: CanvasBlock}> = []
    const pushColumn = (columnKey: string) => {
      for (const nested of columnTextBlocks(selectedBlock, columnKey)) {
        if (!found.some((item) => item.key === nested._key)) {
          found.push({key: nested._key, columnKey, block: nested})
        }
      }
    }
    if (selectedColumnTarget?.columnKey && !selectedColumnTarget.nestedBlockKey) {
      pushColumn(selectedColumnTarget.columnKey)
    }
    const nestedText = selection?.target?.match(/^nested:([^:]+):(text|content)$/)
    if (nestedText) {
      const key = nestedText[1]
      for (const item of selectedBlock.items || []) {
        const nested = resolveColumnBlocks(item).find((entry) => entry._key === key)
        if (
          nested &&
          (nested._type === 'textBlock' || nested._type === 'canvasText') &&
          !found.some((row) => row.key === key)
        ) {
          found.push({key, columnKey: item._key, block: nested})
        }
      }
    }
    if (selectedBlock._type === 'textBlock') {
      found.push({key: selectedBlock._key, columnKey: '', block: selectedBlock})
    }
    if (selectedBlock._type === 'canvasText' && selection?.target === 'content') {
      found.push({key: selectedBlock._key, columnKey: '', block: selectedBlock})
    }
    return found
  })()
  const textBrickBox = selectedBlock?._type === 'textBlock' || selectedBlock?._type === 'canvasText'
  /**
   * 雙欄／設計元件裡的文字積木被選取時，選取的是外層積木的元素（nested:<key>:text）。
   * 這時內距／外距／字級要寫回那個文字積木自己的 displayStyle（前台只讀這裡），
   * 而不是外層的 elementStyles，否則右欄沒有內距／外距控制項、前台也不會生效。
   */
  const nestedTextKey = isElementScope && !textBrickBox ? selection?.target?.match(/^nested:([^:]+):(text|content)$/)?.[1] : undefined
  const nestedTextBrick = nestedTextKey ? structureTargets.find((target) => target.key === nestedTextKey)?.block : undefined
  const textBrick: CanvasBlock | undefined = textBrickBox ? selectedBlock : nestedTextBrick
  const textBrickManualSize = textBrick?.displayStyle?.fontSize || ''
  const textBrickAutoSize = textBrick && !textBrickManualSize ? textBrickFontSize(textBrick, structureSizes) : undefined
  const isMediaOverlayTarget =
    selection?.target === 'hero-media' || selection?.target === 'image-media'
  const nestedImageKey = selection?.target?.match(/^nested:([^:]+):image$/)?.[1]
  const nestedImage = nestedImageKey ? locateColumnNested(selectedBlock, nestedImageKey) : null
  /** 點故事／卡片圖 → 右欄綁該積木（含欄內 nested: 與全樹 findCanvasBlock 後備） */
  const itemImageEdit = resolveItemImageEdit(selectedBlock, state.blocks, selection?.target)
  const nestedItemImage = itemImageEdit
    ? {columnKey: '', nested: itemImageEdit.block}
    : null
  const nestedItemImageTarget = itemImageEdit?.target
  const isStoryOrItemImageTarget = Boolean(itemImageEdit)
  const isImageBlock =
    selectedBlock?._type === 'imageSection' ||
    selectedBlock?._type === 'inlineImage' ||
    selectedBlock?._type === 'richTextSection' ||
    selectedBlock?._type === 'productCalloutSection'
  const isImagePick = Boolean(
    nestedImage ||
      nestedItemImage ||
      selection?.target === 'image' ||
      isMediaOverlayTarget ||
      isStoryOrItemImageTarget ||
      (!isElementScope && isImageBlock && selection?.blockKey === selectedBlock?._key),
  )
  const imageHrefValue = nestedImage
    ? String(nestedImage.nested.href || '')
    : String(selectedBlock?.href || '')
  const imageBlankValue = nestedImage ? Boolean(nestedImage.nested.blank) : Boolean(selectedBlock?.blank)
  const nestedButtonRef = readNestedButtonRef(selection?.target)
  const nestedButtonLocated = nestedButtonRef ? locateColumnNested(selectedBlock, nestedButtonRef.nestedKey) : null
  const nestedButtonUrl = (() => {
    if (!nestedButtonRef || !nestedButtonLocated) return ''
    if (nestedButtonRef.kind === 'design') {
      const item = (nestedButtonLocated.nested.items || []).find((entry) => entry._key === nestedButtonRef.itemKey)
      return String(item?.url || item?.href || '')
    }
    const button = (nestedButtonLocated.nested.buttons || []).find((entry) => entry._key === nestedButtonRef.itemKey)
    return String(button?.href || button?.url || '')
  })()
  const commitNestedButtonUrl = (next: string) => {
    if (!nestedButtonRef || !nestedButtonLocated || !selectedBlock) return
    if (nestedButtonRef.kind === 'design') {
      const items = (nestedButtonLocated.nested.items || []).map((item) =>
        item._key === nestedButtonRef.itemKey ? {...item, url: next} : item,
      )
      patchColumnNestedBlock(selectedBlock._key, nestedButtonLocated.columnKey, nestedButtonLocated.nested._key, {items})
      return
    }
    const buttons = (nestedButtonLocated.nested.buttons || []).map((item) =>
      item._key === nestedButtonRef.itemKey ? {...item, href: next, url: next} : item,
    )
    patchColumnNestedBlock(selectedBlock._key, nestedButtonLocated.columnKey, nestedButtonLocated.nested._key, {buttons})
  }
  const activeEditingStyle = isColumnShell
    ? activeColumnStyle
    : isElementScope
      ? activeElementStyle
      : selectedBlock?.displayStyle || {}

  const commitBlocks = (next: CanvasBlock[]) => {
    // Walk nested columns/groups as well as root blocks. Keep layout markup, not scripts.
    const cleanHtml = (value: unknown): unknown => {
      if (Array.isArray(value)) return value.map(cleanHtml)
      if (!value || typeof value !== 'object') return value
      return Object.fromEntries(Object.entries(value).map(([key, child]) => [
        key,
        key === 'htmlContent' && typeof child === 'string'
          ? sanitizeStudioHtml(stripLivePreviewMarkup(child))
          : cleanHtml(child),
      ]))
    }
    const clean = (cleanHtml(next) as CanvasBlock[]).map((block) => {
      const current = block
      if (current._type === 'sectionBlock' && isUnserializedPlaceholder(String(current.htmlContent || ''))) {
        const {editorMode: _mode, htmlContent: _html, cssContent: _css, ...rest} = current
        return rest
      }
      return current
    })
    try {
      ops.patch?.execute?.([{set: {[fieldName]: clean}}])
      const preview = previewWindowRef.current
      if (preview && !preview.closed) preview.postMessage({source: 'bfy-canvas-commit'}, '*')
      try {
        new BroadcastChannel('bfy-canvas-commit').postMessage({source: 'bfy-canvas-commit'})
      } catch {
        /* older browsers still get postMessage + revision poll */
      }
    } catch (error) {
      console.error('Canvas patch failed', error)
    }
  }

  const commitContentWidth = (contentWidth: number | null) => {
    try {
      if (contentWidth == null) ops.patch?.execute?.([{unset: ['contentWidth']}])
      else ops.patch?.execute?.([{set: {contentWidth}}])
    } catch (error) {
      console.error('Content width patch failed', error)
    }
  }

  const commitTitle = (title: string) => {
    try {
      const next: Record<string, unknown> = {title}
      if (schemaType.name === 'product') next['listCardSection.title'] = title
      ops.patch?.execute?.([{set: next}])
    } catch (error) {
      console.error('Title patch failed', error)
    }
  }

  /** 商店頁眉標：畫布標題上方直接改；清空＝刪掉欄位，前台不顯示 */
  const commitShopEyebrow = (shopEyebrow: string) => {
    try {
      const trimmed = shopEyebrow.trim()
      if (!trimmed) ops.patch?.execute?.([{unset: ['shopEyebrow']}])
      else ops.patch?.execute?.([{set: {shopEyebrow: trimmed}}])
    } catch (error) {
      console.error('Shop eyebrow patch failed', error)
    }
  }

  const commitShowShareBar = (showShareBar: boolean) => {
    try {
      ops.patch?.execute?.([{set: {showShareBar}}])
    } catch (error) {
      console.error('Show share bar patch failed', error)
    }
  }

  const commitShowPageTitle = (showPageTitle: boolean) => {
    try {
      ops.patch?.execute?.([{set: {showPageTitle}}])
    } catch (error) {
      console.error('Show page title patch failed', error)
    }
  }

  const commitSeoMetaTitle = (metaTitle: string) => {
    try {
      const trimmed = metaTitle.trim()
      if (!trimmed) ops.patch?.execute?.([{unset: ['seo.metaTitle']}])
      else ops.patch?.execute?.([{set: {'seo.metaTitle': trimmed}}])
    } catch (error) {
      console.error('SEO meta title patch failed', error)
    }
  }

  const commitSeoNoIndex = (noIndex: boolean) => {
    try {
      ops.patch?.execute?.([{set: {'seo.noIndex': noIndex}}])
    } catch (error) {
      console.error('SEO noIndex patch failed', error)
    }
  }

  const commitPostFeaturedImage = (patch: PostFeaturedImageFields) => {
    if (schemaType.name !== 'post') return
    try {
      const next: Record<string, unknown> = {}
      if (patch.coverImage?.asset?._ref) {
        next.coverImage = {
          _type: 'image',
          asset: {_type: 'reference', _ref: patch.coverImage.asset._ref},
        }
      }
      if (typeof patch.showCoverInList === 'boolean') next.showCoverInList = patch.showCoverInList
      if (typeof patch.showCoverAsBanner === 'boolean') next.showCoverAsBanner = patch.showCoverAsBanner
      const patches = [
        ...(Object.keys(next).length ? [{set: next}] : []),
        ...(patch.coverImage === null ? [{unset: ['coverImage']}] : []),
      ]
      if (patches.length) ops.patch?.execute?.(patches)
    } catch (error) {
      console.error('Post featured image patch failed', error)
    }
  }

  const commitProductCard = (patch: ProductCardFields) => {
    try {
      const next: Record<string, unknown> = {}
      if (patch.categoryRefId) {
        next.categoryRef = {_type: 'reference', _ref: patch.categoryRefId}
      }
      if (patch.description != null) next['listCardSection.description'] = patch.description
      if (patch.price != null) next['listCardSection.price'] = patch.price
      if (patch.shopeeUrl != null && patch.shopeeUrl.trim()) next.shopeeUrl = patch.shopeeUrl.trim()
      if (patch.packs) next.packs = patch.packs
      if (patch.media) next['listCardSection.media'] = patch.media
      if (patch.media === null) next['listCardSection.media'] = undefined
      if (patch.slug != null) {
        const current = patch.slug
          .trim()
          .toLowerCase()
          .replace(/\s+/g, '-')
          .replace(/[^a-z0-9-]/g, '')
          .replace(/-+/g, '-')
          .replace(/^-|-$/g, '')
        next.slug = {_type: 'slug', current}
        next['listCardSection.slug'] = {_type: 'slug', current}
      }
      const unset = [
        ...(patch.media === null ? ['listCardSection.media'] : []),
        ...(patch.shopeeUrl != null && !patch.shopeeUrl.trim() ? ['shopeeUrl'] : []),
      ]
      const patches = [
        ...(Object.keys(next).length ? [{set: next}] : []),
        ...(unset.length ? [{unset}] : []),
      ]
      if (patches.length) ops.patch?.execute?.(patches)
    } catch (error) {
      console.error('Product card patch failed', error)
    }
  }

  /** 規格（包裝規格與售價）唯一資料來源：整份陣列寫回，保留每筆規格的所有欄位。 */
  const productPacks = useMemo(() => readPackRows(displayed.packs), [displayed.packs])
  const commitProductPacks = (next: ProductPackRow[]) => {
    try {
      ops.patch?.execute?.([{set: {packs: next}}])
    } catch (error) {
      console.error('Product packs patch failed', error)
    }
  }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => canvasKeyRef.current(event)
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    if (!immersive) return
    const previousOverflow = window.document.body.style.overflow
    window.document.body.style.overflow = 'hidden'
    const onKeyDown = (event: KeyboardEvent) => {
      /** 第一次 Esc 先交給畫布取消選取／離開編輯；沒有東西可取消時才離開全螢幕 */
      if (event.key === 'Escape' && !event.defaultPrevented) setImmersive(false)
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
      const url = await buildCanvasPreviewEnableUrl(
        client,
        previewPathResult.path,
        studioUrl,
        'site' in previewPathResult ? previewPathResult.site : null,
      )
      previewWindowRef.current = window.open(url, 'bfy-canvas-preview')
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

  const flushPreviewCommit = () => {
    if (previewCommitTimer.current) {
      window.clearTimeout(previewCommitTimer.current)
      previewCommitTimer.current = null
    }
    commitBlocks(blocksRef.current)
  }

  const dispatch = (action: CanvasAction, options?: {deferCommit?: boolean; skipHistory?: boolean}) => {
    setState((prev) => {
      const reduced = canvasReducer(prev, action)
      /** 群組內／根層 canvasColumns：有欄無 columnLayout 時補 custom，避免畫布空白 */
      const blocks =
        action.type === 'select' ? reduced.blocks : ensureCanvasColumnsInTree(reduced.blocks)
      const next = blocks === reduced.blocks ? reduced : {...reduced, blocks}
      blocksRef.current = next.blocks
      if (
        !options?.skipHistory &&
        action.type !== 'select' &&
        action.type !== 'hydrate' &&
        next.blocks !== prev.blocks &&
        /** 編輯器失焦時回寫相同內容不算一步，否則 Ctrl+Z 要按兩次 */
        !sameContent(next.blocks, prev.blocks)
      ) {
        recordHistory(prev.blocks, Boolean(options?.deferCommit))
      }
      if (
        !options?.deferCommit &&
        (action.type === 'add' ||
          action.type === 'insert' ||
          action.type === 'insertBeside' ||
          action.type === 'replaceBlocks' ||
          action.type === 'remove' ||
          action.type === 'reorder' ||
          action.type === 'update' ||
          action.type === 'styleSection' ||
          action.type === 'styleElement' ||
          action.type === 'append' ||
          action.type === 'insertAt' ||
          action.type === 'clear')
      ) {
        commitBlocks(next.blocks)
      }
      if (options?.deferCommit) {
        if (previewCommitTimer.current) window.clearTimeout(previewCommitTimer.current)
        previewCommitTimer.current = window.setTimeout(() => {
          previewCommitTimer.current = null
          commitBlocks(blocksRef.current)
        }, 800)
      }
      if (action.type === 'add' || action.type === 'insertAt' || action.type === 'insert') {
        pendingScrollKeyRef.current = action.block._key
      }
      if (action.type === 'append') {
        pendingScrollKeyRef.current = action.blocks[0]?._key || null
      }
      if (action.type === 'reorder') {
        const moved = next.blocks[action.to]
        if (moved) pendingScrollKeyRef.current = moved._key
      }
      return next
    })
  }

  const openHtmlEditor = (block: CanvasBlock) => {
    if (!allowHtmlTools || CODE_MODE_RETIRED.has(block._type)) return
    const seed = seedCodeFieldsFromBlock(block)
    if (isUnserializedPlaceholder(seed.htmlContent) && block._type !== 'sectionBlock') {
      const section = centerRef.current?.querySelector(`[data-testid="canvas-section-${block._key}"], [data-testid="column-nested-${block._key}"]`)
      const snapshot = snapshotCanvasHtml(section)
      if (snapshot) seed.htmlContent = snapshot
    }
    if (block._type === 'sectionBlock' && isUnserializedPlaceholder(seed.htmlContent)) {
      setPageActionNote('這個群組的內容在子積木。空白 HTML 不會拿來蓋掉前台。')
      return
    }
    const changes: CanvasBlockPatch = {editorMode: 'html'}
    if (seed.seededHtml) changes.htmlContent = seed.htmlContent
    if (seed.seededCss) changes.cssContent = seed.cssContent
    dispatch({type: 'update', key: block._key, changes})
    setCodeEditKey(block._key)
    setInspectorTab('block')
    setEditorOpen(true)
  }

  const closeHtmlSource = (key: string) => {
    flushPreviewCommit()
    const origin = htmlSourceOrigin.current
    htmlSourceOrigin.current = null
    setHtmlSourceKey(null)
    const block = blocksRef.current.find((item) => item._key === key)
    /** 只是打開看、沒有改：回到原本的視覺版面，不留下 HTML 模式 */
    if (block && origin?.key === key && origin.mode !== 'html' && String(block.htmlContent || '') === origin.seeded) {
      heldPreviewHtml.current.delete(key)
      dispatch({
        type: 'update',
        key,
        changes: {editorMode: origin.mode, htmlContent: origin.html} as CanvasBlockPatch,
      })
    }
  }

  const toggleHtmlSource = (block: CanvasBlock) => {
    if (!allowHtmlTools) return
    if (htmlSourceKey === block._key) {
      closeHtmlSource(block._key)
      return
    }
    if (htmlSourceKey) closeHtmlSource(htmlSourceKey)
    const reason = htmlSourceUnsupported(block)
    if (reason) {
      setPageActionNote(reason)
      return
    }
    blurCanvasEditors()
    const seed = seedCodeFieldsFromBlock(block)
    if (isUnserializedPlaceholder(seed.htmlContent)) {
      const shot = snapshotCanvasHtml(centerRef.current?.querySelector(`[data-testid="canvas-section-${block._key}"]`))
      if (shot) seed.htmlContent = shot
    }
    htmlSourceOrigin.current = {
      key: block._key,
      seeded: seed.htmlContent,
      mode: block.editorMode ? String(block.editorMode) : undefined,
      html: block.htmlContent,
    }
    const changes: CanvasBlockPatch = {editorMode: 'html', htmlContent: seed.htmlContent}
    dispatch({type: 'update', key: block._key, changes})
    setHtmlSourceKey(block._key)
  }

  /** FAQ：回到畫布時若仍有結構化問答，解除 html 模式，避免只剩標題殼 */
  const releaseFaqHtmlShell = (block: CanvasBlock) => {
    const isFaq =
      block._type === 'sectionFaq' || block._type === 'orthomolFaq' || block._type === 'canvasFaq'
    if (!isFaq) return
    const rows = Array.isArray(block.items)
      ? block.items
      : Array.isArray(block.faqs)
        ? block.faqs
        : []
    if (!rows.length) return
    dispatch({
      type: 'update',
      key: block._key,
      changes: {editorMode: 'text'} as CanvasBlockPatch,
    })
  }

  const closeHtmlEditor = (block: CanvasBlock) => {
    flushPreviewCommit()
    const htmlContent = stripLivePreviewMarkup(String(block.htmlContent || ''))
    if (htmlContent !== String(block.htmlContent || '')) {
      dispatch({type: 'update', key: block._key, changes: {htmlContent}})
    }
    releaseFaqHtmlShell(block)
    setCodeEditKey(null)
    dispatch({
      type: 'select',
      selection: {blockKey: block._key, scope: 'section', label: blockLabel(block._type, block)},
    })
    pendingScrollKeyRef.current = block._key
  }

  const scrollTocRowIntoView = (blockKey: string) => {
    window.requestAnimationFrame(() => {
      // 此元件 prop 名為 document（Sanity 文件），不可直接用 document.querySelector
      const row = window.document.querySelector(`[data-testid="paper-row-${blockKey}"]`) as HTMLElement | null
      row?.scrollIntoView({block: 'nearest', inline: 'nearest'})
    })
  }

  const selectSection = (block: CanvasBlock) => {
    dispatch({
      type: 'select',
      selection: {blockKey: block._key, scope: 'section', label: blockLabel(block._type, block)},
    })
    scrollTocRowIntoView(block._key)
  }

  const selectElement = (block: CanvasBlock, target: string, label: string) => {
    dispatch({
      type: 'select',
      selection: {blockKey: block._key, scope: 'element', target, label},
    })
    scrollTocRowIntoView(block._key)
  }

  /** 選取任一層的積木（多重欄位／群組內子積木）。有 target 時進 element，樣式寫回該積木本身。 */
  const selectDeepBlock = (blockKey: string, label: string, target?: string) => {
    dispatch({
      type: 'select',
      selection: target
        ? {blockKey, scope: 'element', target, label}
        : {blockKey, scope: 'section', label},
    })
    scrollTocRowIntoView(blockKey)
  }

  const applyAppearance = (patch: Record<string, string | number>) => {
    if (!selectedBlock) return
    /** 版面寬寫回「目前選中的那顆積木」（含子積木／圖文），不要寫到無關外層 */
    const targetKey =
      itemImageEdit?.patchKey ||
      nestedImage?.nested?._key ||
      selectedBlock._key
    const targetBlock =
      targetKey === selectedBlock._key
        ? selectedBlock
        : (() => {
            let found: CanvasBlock | null = null
            mapCanvasBlock([selectedBlock], targetKey, (block) => {
              found = block
              return block
            })
            return found
          })()
    const currentAppearance =
      (targetBlock && targetBlock.appearance && typeof targetBlock.appearance === 'object'
        ? targetBlock.appearance
        : selectedBlock.appearance && typeof selectedBlock.appearance === 'object'
          ? selectedBlock.appearance
          : {}) || {}
    const next: Record<string, unknown> = {...currentAppearance, ...patch}
    if (patch.layoutWidth === '') {
      delete next.layoutWidth
      delete next.contentWidth
      delete next.wideWidth
      delete next.maxWidth
      dispatch({
        type: 'update',
        key: targetKey,
        changes: {appearance: next},
      })
      return
    }
    if (next.layoutWidth === 'full') {
      next.maxWidth = 'full'
      delete next.contentWidth
      delete next.wideWidth
    } else {
      const px = Number(next.layoutWidth === 'wide' ? next.wideWidth : next.contentWidth)
      if (Number.isFinite(px)) {
        next.maxWidth = px >= 1200 ? 'full' : px >= 1000 ? 'large' : px >= 800 ? 'medium' : 'narrow'
      }
    }
    dispatch({
      type: 'update',
      key: targetKey,
      changes: {appearance: next},
    })
  }

  const applyStyle = (style: Partial<DisplayStyle> & Record<string, string | undefined>) => {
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
                ? {...entry, displayStyle: mergeDisplayStyle(entry.displayStyle, style)}
                : entry,
            )
            return {...nested, items: nestedItems}
          }),
        }))
        dispatch({type: 'update', key: selectedBlock._key, changes: {items}})
        return
      }
      const item =
        (selectedBlock.items || []).find((entry) => entry._key === columnTarget.columnKey) ||
        ((selectedBlock.columns || []) as DesignItem[]).find((entry) => entry._key === columnTarget.columnKey)
      updateColumn(selectedBlock._key, columnTarget.columnKey, {
        displayStyle: mergeDisplayStyle(item?.displayStyle, style),
      })
      return
    }
    if (selection.scope === 'element' && selection.target) {
      dispatch({type: 'styleElement', key: selectedBlock._key, target: selection.target, style})
      return
    }
    dispatch({type: 'styleSection', key: selectedBlock._key, style})
  }

  const resetCurrentActiveProperty = () => {
    if (!activePropertyFocus || !selectedBlock) return
    const {prop} = activePropertyFocus
    if (
      isMediaOverlayTarget ||
      activePropertyFocus.label === '圖片疊色' ||
      activePropertyFocus.label === '圖片疊加色'
    ) {
      applyStyle({backgroundColor: 'transparent', opacity: '0'})
      return
    }
    if (activePropertyFocus.scope === 'column' && selection?.target) {
      const columnTarget = parseColumnShellTarget(selection.target)
      if (columnTarget) {
        if (columnTarget.nestedBlockKey) {
          const items = (selectedBlock.items || []).map((outer) => ({
            ...outer,
            blocks: resolveColumnBlocks(outer).map((nested) => {
              if (nested._key !== columnTarget.nestedBlockKey) return nested
              const nestedItems = (nested.items || []).map((entry) => {
                if (entry._key !== columnTarget.columnKey) return entry
                const nextStyle = {...(entry.displayStyle || {})}
                delete (nextStyle as Record<string, unknown>)[prop]
                return {...entry, displayStyle: nextStyle}
              })
              return {...nested, items: nestedItems}
            }),
          }))
          dispatch({type: 'update', key: selectedBlock._key, changes: {items}})
          return
        }
        const item =
          (selectedBlock.items || []).find((entry) => entry._key === columnTarget.columnKey) ||
          ((selectedBlock.columns || []) as DesignItem[]).find(
            (entry) => entry._key === columnTarget.columnKey,
          )
        if (item) {
          const nextStyle = {...(item.displayStyle || {})}
          delete (nextStyle as Record<string, unknown>)[prop]
          updateColumn(selectedBlock._key, columnTarget.columnKey, {displayStyle: nextStyle})
        }
        return
      }
    }
    if (isElementScope && selection?.target) {
      dispatch({
        type: 'styleElement',
        key: selectedBlock._key,
        target: selection.target,
        style: {[prop]: undefined} as Partial<DisplayStyle>,
      })
      return
    }
    const nextStyle = {...(selectedBlock.displayStyle || {})}
    delete (nextStyle as Record<string, unknown>)[prop]
    dispatch({type: 'update', key: selectedBlock._key, changes: {displayStyle: nextStyle}})
  }

  const commitImageHref = (href: string, blank: boolean) => {
    if (!selectedBlock) return
    if (nestedImageKey) {
      const walk = (items: DesignItem[]): DesignItem[] =>
        items.map((entry) => ({
          ...entry,
          blocks: resolveColumnBlocks(entry).map((nested) => {
            if (nested._key === nestedImageKey) return {...nested, href, blank}
            if (nested.items?.length) return {...nested, items: walk(nested.items as DesignItem[])}
            return nested
          }),
        }))
      dispatch({type: 'update', key: selectedBlock._key, changes: {items: walk(selectedBlock.items || [])}})
      return
    }
    dispatch({type: 'update', key: selectedBlock._key, changes: {href, blank}})
  }

  const faviconValue = (displayed.favicon || null) as ImageValue | null
  const commitFavicon = (image: ImageValue | null) => {
    try {
      if (!image) {
        ops.patch?.execute?.([{unset: ['favicon']}])
        return
      }
      ops.patch?.execute?.([
        {
          set: {
            favicon: {
              _type: 'image',
              asset: {_type: 'reference', _ref: image.asset?._ref},
            },
          },
        },
      ])
    } catch (error) {
      console.error('Favicon patch failed', error)
    }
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
    const block = findCanvasBlock(state.blocks, blockKey)
    if (!block) return
    if (block._type === 'canvasColumns' && Array.isArray(block.columns)) {
      const columns = (block.columns as DesignItem[]).map((entry) =>
        entry._key === itemKey ? {...entry, ...changes} : entry,
      )
      dispatch({type: 'update', key: blockKey, changes: {columns} as CanvasBlockPatch})
      return
    }
    const items = (block.items || []).map((entry) =>
      entry._key === itemKey ? {...entry, ...changes} : entry,
    )
    dispatch({type: 'update', key: blockKey, changes: {items}})
  }

  const addColumn = (blockKey: string) => {
    const block = state.blocks.find((item) => item._key === blockKey)
    if (!block) return
    const current = block.columnRatios || (block.items || []).map((item) => item.ratio || 1)
    const added = appendedColumnRatio(current)
    const ratios = [...current, added]
    const items = [...(block.items || []), createEmptyColumn(added)]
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

  const updateCanvasColumnWidth = (blockKey: string, index: number, requested: number) => {
    const block = state.blocks.find((item) => item._key === blockKey)
    if (!block || block._type !== 'canvasColumns' || !Array.isArray(block.columns)) return
    const columns = block.columns as Array<Record<string, unknown>>
    if (columns.length < 2 || index < 0 || index >= columns.length) return
    const original = columns.map((column) => {
      const width = Number(column.widthPercent)
      return Number.isFinite(width) && width > 0 ? width : 100 / columns.length
    })
    const minimum = 10
    const target = Math.min(100 - minimum * (columns.length - 1), Math.max(minimum, requested))
    const otherIndices = columns.map((_, i) => i).filter((i) => i !== index)
    const otherTotal = otherIndices.reduce((sum, i) => sum + original[i], 0) || otherIndices.length
    let consumed = 0
    const next = columns.map((column, i) => {
      if (i === index) return {...column, widthPercent: target}
      const otherPosition = otherIndices.indexOf(i)
      const width = otherPosition === otherIndices.length - 1
        ? 100 - target - consumed
        : Math.round(((100 - target) * original[i] / otherTotal) * 10) / 10
      consumed += width
      return {...column, widthPercent: width}
    })
    dispatch({type: 'update', key: blockKey, changes: {columns: next}})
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
    patch: CanvasBlockPatch,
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
    patch: CanvasBlockPatch,
  ) => {
    const block = findCanvasBlock(blocksRef.current, blockKey)
    if (!block) return
    if (block._type === 'canvasColumns' && Array.isArray(block.columns)) {
      const columns = (block.columns as CanvasBlock[]).map((col) => {
        if (col._key !== columnKey) return col
        const content = (Array.isArray(col.content) ? (col.content as CanvasBlock[]) : []).map((nested) =>
          nested._key === nestedKey ? {...nested, ...patch} : nested,
        )
        return {...col, content}
      })
      dispatch({type: 'update', key: blockKey, changes: {columns} as CanvasBlockPatch})
      return
    }
    const items = (block.items || []).map((entry) => {
      if (entry._key !== columnKey) return entry
      const blocks = resolveColumnBlocks(entry).map((nested) =>
        nested._key === nestedKey ? {...nested, ...patch} : nested,
      )
      return {...entry, blocks, contentKind: undefined}
    })
    dispatch({type: 'update', key: blockKey, changes: {items}})
  }

  const selectParentSection = (block: CanvasBlock) => {
    dispatch({
      type: 'select',
      selection: {blockKey: block._key, scope: 'section', label: blockLabel(block._type, block)},
    })
  }

  const removeColumnNestedBlock = (blockKey: string, columnKey: string, nestedKey: string) => {
    blurCanvasEditors()
    window.setTimeout(() => {
      const block = findCanvasBlock(blocksRef.current, blockKey)
      if (!block) return
      if (block._type === 'canvasColumns' && Array.isArray(block.columns)) {
        const columns = (block.columns as CanvasBlock[]).map((col) => {
          if (col._key !== columnKey) return col
          const content = (Array.isArray(col.content) ? (col.content as CanvasBlock[]) : []).filter(
            (nested) => nested._key !== nestedKey,
          )
          return {...col, content}
        })
        dispatch({type: 'update', key: blockKey, changes: {columns} as CanvasBlockPatch})
        return
      }
      const items = (block.items || []).map((entry) => {
        if (entry._key !== columnKey) return entry
        const blocks = resolveColumnBlocks(entry).filter((nested) => nested._key !== nestedKey)
        return {...entry, blocks: blocks.length ? blocks : undefined, contentKind: blocks.length ? undefined : ('empty' as ColumnContentKind)}
      })
      dispatch({type: 'update', key: blockKey, changes: {items}})
    }, 0)
  }

  /* ---------------- 積木浮動工具列（第一階段） ---------------- */
  const asTree = (blocks: CanvasBlock[]) => blocks as unknown as TreeBlock[]
  const fromTree = (blocks: TreeBlock[]) => blocks as unknown as CanvasBlock[]
  const applyTree = (next: CanvasBlock[], selectKey?: string | null) => {
    if (next === blocksRef.current) return
    dispatch({type: 'replaceBlocks', blocks: next, selectKey})
  }
  const toolbarKey = (() => {
    const picked = state.selection
    if (!picked) return null
    const nested = /^nested:([^:]+)/.exec(picked.target || '')?.[1]
    if (nested && locateBlock(asTree(state.blocks), nested)) return nested
    return nearestLocatableBlock(asTree(state.blocks), picked.blockKey)
  })()

  const undoCanvas = () => {
    const history = historyRef.current
    const previous = history.past.pop()
    if (!previous) {
      setPageActionNote('沒有可復原的步驟。')
      return
    }
    history.future.push(blocksRef.current)
    history.at = 0
    blurCanvasEditors()
    dispatch({type: 'replaceBlocks', blocks: previous}, {skipHistory: true})
    setPageActionNote(`已復原（尚可復原 ${history.past.length} 步）`)
  }
  const redoCanvas = () => {
    const history = historyRef.current
    const upcoming = history.future.pop()
    if (!upcoming) {
      setPageActionNote('沒有可重做的步驟。')
      return
    }
    history.past.push(blocksRef.current)
    history.at = 0
    blurCanvasEditors()
    dispatch({type: 'replaceBlocks', blocks: upcoming}, {skipHistory: true})
    setPageActionNote(`已重做（尚可重做 ${history.future.length} 步）`)
  }

  const insertTargetBeside = (key: string, offset: 0 | 1): InsertTarget | null => {
    const located = locateBlock(asTree(blocksRef.current), key)
    return located ? spotBeside(located, offset) : null
  }

  /** 目前選取的是「欄」本身（多重欄位的欄外框、雙欄結構的欄）時，回傳該欄的欄底位置與擁有它的積木 key。 */
  const selectedContainer = (): {spot: InsertTarget; ownerKey: string | null} | null => {
    const picked = state.selection
    if (!picked) return null
    const blocks = blocksRef.current
    const shell = parseColumnShellTarget(picked.target)
    if (shell) {
      const ownerKey = shell.nestedBlockKey || picked.blockKey
      const owner = findCanvasBlock(blocks, ownerKey)
      const item = (owner?.items || []).find((entry) => entry._key === shell.columnKey)
      if (!owner || !item) return null
      return {
        spot: {place: 'designColumn', blockKey: ownerKey, columnKey: shell.columnKey, index: resolveColumnBlocks(item).length},
        ownerKey: nearestLocatableBlock(asTree(blocks), ownerKey),
      }
    }
    if (picked.target) return null
    const tree = asTree(blocks)
    if (locateBlock(tree, picked.blockKey)) return null
    const column = findCanvasBlock(blocks, picked.blockKey)
    if (!column || !Array.isArray(column.content) && column._type !== 'canvasColumn') return null
    return {
      spot: {place: 'column', columnKey: column._key, index: Array.isArray(column.content) ? column.content.length : 0},
      ownerKey: nearestLocatableBlock(tree, picked.blockKey),
    }
  }

  const pasteInto = (spot: InsertTarget) => {
    const clip = readBlockClipboard()
    if (!clip) return
    blurCanvasEditors()
    // 貼入群組／欄位時保留 canvasColumns.columns[].content（勿被空殼覆蓋）
    const pasted = preserveCanvasColumnsContent(clip as unknown as CanvasBlock)
    applyTree(insertBlockAt(blocksRef.current, pasted, spot), pasted._key)
    pendingScrollKeyRef.current = pasted._key
    setInsertTarget(null)
    setCanvasInsertAt(null)
  }

  const runBlockCommand = (id: BlockCommandId, key: string) => {
    const blocks = blocksRef.current
    const located = locateBlock(asTree(blocks), key)
    if (id === 'undo') return undoCanvas()
    if (id === 'redo') return redoCanvas()
    if (!located) return
    const block = located.siblings[located.index]
    switch (id) {
      case 'copy':
        copyBlockToClipboard(block)
        setPageActionNote(`已複製「${blockLabel(block._type, block as unknown as CanvasBlock)}」，可在任一頁貼上（Ctrl+V）。`)
        return
      case 'cut': {
        copyBlockToClipboard(block)
        blurCanvasEditors()
        const neighbor = located.siblings[located.index + 1] || located.siblings[located.index - 1]
        applyTree(fromTree(removeBlockFromTree(asTree(blocks), key)), neighbor?._key)
        return
      }
      case 'paste': {
        /** 選的是欄本身（含空欄）：貼進該欄最下面；否則貼在選取積木的後方 */
        const column = selectedContainer()
        if (column && key === toolbarKey) {
          pasteInto(column.spot)
          return
        }
        const clip = readBlockClipboard()
        if (!clip) return
        const pasted = preserveCanvasColumnsContent(clip as unknown as CanvasBlock)
        applyTree(fromTree(insertBlockBeside(asTree(blocks), key, pasted as unknown as TreeBlock, 1)), pasted._key)
        pendingScrollKeyRef.current = pasted._key
        return
      }
      case 'duplicate': {
        const copy = cloneWithFreshKeys(block)
        applyTree(fromTree(insertBlockBeside(asTree(blocks), key, copy, 1)), copy._key)
        return
      }
      case 'insertBefore':
      case 'insertAfter': {
        const target = insertTargetBeside(key, id === 'insertBefore' ? 0 : 1)
        if (target) openBlockPicker(target)
        return
      }
      case 'copyStyle':
        copyStyleToClipboard(block)
        setPageActionNote('已複製樣式（外觀／底色／框線／陰影／內外距／元素樣式）。')
        return
      case 'pasteStyle': {
        const style = readStyleClipboard()
        if (!style) return
        applyTree(fromTree(patchBlockInTree(asTree(blocks), key, style)))
        return
      }
      case 'editHtml':
        if (located.container.kind !== 'root' || block._type === 'canvasProse' || block._type === 'richTextHTMLCSS' || isAgentGuideBlock(block)) {
          if (!allowHtmlTools || htmlSourceUnsupported(block as unknown as CanvasBlock)) return
          selectSection(block as unknown as CanvasBlock)
          openHtmlEditor(block as unknown as CanvasBlock)
        } else {
          toggleHtmlSource(block as unknown as CanvasBlock)
        }
        return
      case 'ungroup': {
        if (block._type !== 'sectionBlock') {
          setPageActionNote('只有「群組」積木可以解散。')
          return
        }
        blurCanvasEditors()
        const result = ungroupSectionBlock(asTree(blocks), key)
        applyTree(fromTree(result.blocks), result.selectKey)
        setPageActionNote('已解散群組，子積木升為各自獨立積木。')
        return
      }
      case 'remove': {
        blurCanvasEditors()
        const neighbor = located.siblings[located.index + 1] || located.siblings[located.index - 1]
        const owner = located.container.kind === 'root' || located.container.kind === 'column' ? undefined : located.container.ownerKey
        applyTree(fromTree(removeBlockFromTree(asTree(blocks), key)), neighbor?._key || owner)
        return
      }
    }
  }

  const ungroupAllOnPage = () => {
    const before = blocksRef.current
    const next = fromTree(ungroupAllSectionBlocks(asTree(before)))
    const changed =
      next.length !== before.length || next.some((block, index) => block._key !== before[index]?._key)
    if (!changed) {
      setPageActionNote('這一頁沒有可解散的群組。')
      return
    }
    blurCanvasEditors()
    applyTree(next, next[0]?._key || null)
    setPageActionNote('已解散群組，內容解耦成各自積木。')
  }

  const toolbarHost: BlockToolbarHost = {
    activeKey: toolbarKey,
    blocks: asTree(state.blocks),
    icon: (block) => blockIcon(block._type, block as unknown as CanvasBlock),
    label: (block) => blockLabel(block._type, block as unknown as CanvasBlock),
    run: runBlockCommand,
    htmlEditState: (key) => {
      if (!allowHtmlTools) return {available: false, reason: '請先登入 Studio', editing: false}
      const located = locateBlock(asTree(blocksRef.current), key)
      if (!located) return {available: false, editing: false}
      const reason = htmlSourceUnsupported(located.siblings[located.index] as unknown as CanvasBlock)
      return {available: !reason, reason: reason || undefined, editing: htmlSourceKey === key || codeEditKey === key}
    },
    move: (key, delta) => {
      applyTree(fromTree(moveBlockBy(asTree(blocksRef.current), key, delta)))
      pendingScrollKeyRef.current = key
    },
    patch: (key, changes) => {
      /** 先讓正在編輯的文字失焦回寫，避免舊內容在之後失焦時蓋掉工具列的修改 */
      blurCanvasEditors()
      applyTree(fromTree(patchBlockInTree(asTree(blocksRef.current), key, changes)))
    },
    structurePatch: (block, structure) =>
      textStructureChanges(block as unknown as CanvasBlock, structure as NonNullable<CanvasBlock['textStructure']>) as Record<
        string,
        unknown
      >,
    dragStart: (key) => {
      treeDragRef.current = key
    },
    dropOn: (targetKey) => {
      const dragged = treeDragRef.current
      treeDragRef.current = null
      if (!dragged || dragged === targetKey) return false
      const next = fromTree(moveBlockTo(asTree(blocksRef.current), dragged, targetKey))
      if (next === blocksRef.current) return false
      setColumnDrag(null)
      applyTree(next, dragged)
      return true
    },
    dragEnd: () => {
      /** drop 會先於 dragend 觸發；稍後再清，避免取消拖曳後殘留 */
      window.setTimeout(() => {
        treeDragRef.current = null
      }, 0)
    },
    isDragging: () => Boolean(treeDragRef.current),
    dropInto: (spot) => {
      const dragged = treeDragRef.current
      treeDragRef.current = null
      if (!dragged) return false
      const tree = asTree(blocksRef.current)
      const located = locateBlock(tree, dragged)
      if (!located) return false
      const item = located.siblings[located.index] as unknown as CanvasBlock
      const ownerKey = spot.place === 'root' ? null : spot.place === 'column' ? spot.columnKey : spot.blockKey
      /** 不能放進自己裡面 */
      if (ownerKey && (ownerKey === dragged || JSON.stringify(item).includes(`"_key":"${ownerKey}"`))) return false
      const sameList = sameSpotContainer(spotBeside(located, 0), spot)
      const index = sameList && located.index < spot.index ? spot.index - 1 : spot.index
      const removed = fromTree(removeBlockFromTree(tree, dragged))
      setColumnDrag(null)
      applyTree(insertBlockAt(removed, item, {...spot, index}), dragged)
      return true
    },
    pasteInto,
    armed: insertTarget,
    ImageUploader: ImageUploader as unknown as BlockToolbarHost['ImageUploader'],
  }

  /**
   * 右欄（或左欄）一被點到／拿到焦點，就結束畫布上的行內編輯：
   * 失焦畫布的可編輯區並清掉畫布裡的反白，鍵盤輸入只會進到右欄欄位，不會跑進標題。
   */
  const releaseCanvasEditing = () => {
    const center = centerRef.current
    if (!center) return
    const active = window.document.activeElement
    if (active instanceof HTMLElement && active !== center && center.contains(active) && isTypingTarget(active)) {
      active.blur()
    }
    const text = window.getSelection()
    if (text && text.rangeCount > 0 && text.anchorNode && center.contains(text.anchorNode)) text.removeAllRanges()
  }

  const deselectCanvas = () => {
    markAllPicked(false)
    const active = window.document.activeElement
    if (active instanceof HTMLElement && centerRef.current?.contains(active) && active !== centerRef.current) {
      blurCanvasEditors()
      centerRef.current?.focus({preventScroll: true})
    }
    if (state.selection) dispatch({type: 'select', selection: null})
  }

  canvasKeyRef.current = (event: KeyboardEvent) => {
    const workspace = workspaceRef.current
    const node = event.target instanceof HTMLElement ? event.target : null
    const active = window.document.activeElement
    /** 點完浮動選單後選單卸載、焦點回到 body：仍視為在畫布上操作 */
    const idleFocus = !active || active === window.document.body
    const inside =
      Boolean(node && workspace?.contains(node)) ||
      Boolean(workspace?.contains(active)) ||
      (idleFocus && Boolean(toolbarKey) && Boolean(matchBlockCommand(event))) ||
      /** 離開行內編輯後焦點落在 body：Esc 仍要先取消選取，而不是直接離開全螢幕 */
      (idleFocus && event.key === 'Escape' && Boolean(state.selection || allPickedRef.current))
    if (!inside) return
    /** 焦點在任何輸入框／可編輯區（含右欄）都算在打字：快捷鍵一律交給該欄位 */
    const typing =
      Boolean(node?.closest('input, textarea, select, [contenteditable="true"]')) ||
      isTypingTarget(node) ||
      isTypingTarget(active)
    if (event.key === 'Escape' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      if (event.defaultPrevented) return
      if (node?.closest('[role="menu"], [role="dialog"], .block-more-menu')) return
      if (typing) {
        event.preventDefault()
        const center = centerRef.current
        const inCanvas = Boolean(center && active instanceof HTMLElement && center.contains(active))
        blurCanvasEditors()
        /** 焦點留在畫布上，下一個 Esc 才能接著取消選取 */
        if (inCanvas) center?.focus({preventScroll: true})
        return
      }
      if (state.selection || allPickedRef.current) {
        event.preventDefault()
        deselectCanvas()
      }
      return
    }
    const command = matchBlockCommand(event)
    /** Ctrl+Z／重做：不限時效、輸入框內也可觸發畫布步驟復原 */
    if (command && (command.id === 'undo' || command.id === 'redo')) {
      event.preventDefault()
      event.stopPropagation()
      runBlockCommand(command.id, toolbarKey || '')
      return
    }
    if (command && !isTypingTarget(node) && !isTypingTarget(window.document.activeElement)) {
      if (command.id === 'copy' || command.id === 'cut') {
        /** 畫布上有反白文字時，讓瀏覽器照常複製文字 */
        const text = window.getSelection()
        if (text && !text.isCollapsed && String(text).trim()) return
      }
      if (!toolbarKey) return
      event.preventDefault()
      runBlockCommand(command.id, toolbarKey)
      return
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') {
      /** 全選積木只在焦點在畫布本身時；輸入框裡的 Ctrl+A 只選該欄文字 */
      if (typing) return
      const center = centerRef.current
      const onCanvas = Boolean(center && (center.contains(node) || center.contains(active)))
      if (!onCanvas) return
      event.preventDefault()
      markAllPicked(true)
      return
    }
    if (event.key !== 'Backspace' && event.key !== 'Delete') return
    if (typing || event.ctrlKey || event.metaKey || event.altKey) return
    if (allPickedRef.current) {
      event.preventDefault()
      markAllPicked(false)
      dispatch({type: 'clear'})
      return
    }
    const picked = state.selection
    const block = picked ? findCanvasBlock(state.blocks, picked.blockKey) : undefined
    if (!picked || !block) {
      event.preventDefault()
      return
    }
    const target = picked.target || ''
    if (parseColumnShellTarget(target)) {
      event.preventDefault()
      return
    }

    const specKey = /^nested:([^:]+)/.exec(target)?.[1]
    if (specKey) {
      const hit = findInteractiveSpec(state.blocks, specKey)
      if (hit) {
        event.preventDefault()
        const specs = [...hit.specs]
        const index = specs.findIndex((item) => item?._key === specKey)
        if (index >= 0) specs.splice(index, 1)
        if (!specs.length) removeBlock(hit.blockKey)
        else {
          dispatch({type: 'update', key: hit.blockKey, changes: {specs}})
          dispatch({
            type: 'select',
            selection: {blockKey: hit.blockKey, scope: 'section', label: blockLabel('interactiveSpecBlock')},
          })
        }
        return
      }
    }

    const nestedButton = readNestedButtonRef(target)
    if (nestedButton) {
      const located = locateColumnNested(block, nestedButton.nestedKey)
      if (!located) return
      event.preventDefault()
      if (nestedButton.kind === 'design') {
        const items = (located.nested.items || []).filter((item) => item._key !== nestedButton.itemKey)
        if (!items.length) removeColumnNestedBlock(block._key, located.columnKey, located.nested._key)
        else patchColumnNestedBlock(block._key, located.columnKey, located.nested._key, {items})
      } else {
        const buttons = (located.nested.buttons || []).filter((item) => item._key !== nestedButton.itemKey)
        if (!buttons.length) removeColumnNestedBlock(block._key, located.columnKey, located.nested._key)
        else patchColumnNestedBlock(block._key, located.columnKey, located.nested._key, {buttons})
      }
      selectParentSection(block)
      return
    }

    const nestedKey = /^nested:([^:]+)/.exec(target)?.[1]
    if (nestedKey) {
      const located = locateColumnNested(block, nestedKey)
      if (!located) return
      event.preventDefault()
      removeColumnNestedBlock(block._key, located.columnKey, nestedKey)
      selectParentSection(block)
      return
    }

    const designKey = readDesignButtonKey(target)
    if (designKey && block.designKind === 'buttonGroup') {
      event.preventDefault()
      const items = (block.items || []).filter((item) => item._key !== designKey)
      if (!items.length) removeBlock(block._key)
      else {
        dispatch({type: 'update', key: block._key, changes: {items}})
        selectParentSection(block)
      }
      return
    }

    const canvasKey = readCanvasButtonKey(target)
    if (canvasKey && block._type === 'canvasButtonGroup') {
      event.preventDefault()
      const buttons = (block.buttons || []).filter((item) => item._key !== canvasKey)
      if (!buttons.length) removeBlock(block._key)
      else {
        dispatch({type: 'update', key: block._key, changes: {buttons}})
        selectParentSection(block)
      }
      return
    }

    if (block._type === 'inlineButton' || picked.scope === 'section' || picked.scope === 'element') {
      event.preventDefault()
      removeBlock(block._key)
    }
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
      onSelectBlock={(blockKey, label, target) => selectDeepBlock(blockKey, label, target)}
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
      onOpenPicker={openBlockPicker}
      pickerColumn={pickerColumn}
      onPickerColumn={setPickerColumn}
      picked={picked}
      onPickGallery={pickGallery}
      columnDrag={columnDrag}
      onColumnDrag={setColumnDrag}
    />
  )

  /** 群組內舊版「多重欄位」(designBlock multiColumn)：renderBuyforyousBlock 不會畫，必須走宿主 MultiColumnBlock */
  const renderHostBlock = (hostBlock: { _key: string; _type: string; designKind?: string; [field: string]: unknown }) => {
    /** 群組子層 canvasColumns：改走宿主，確保欄內積木與單欄背景可見可點 */
    if (hostBlock._type === 'canvasColumns') {
      const block = preserveCanvasColumnsContent(hostBlock as unknown as CanvasBlock)
      return (
        <CanvasColumnsStudioHost
          block={block}
          selection={selection}
          onSelectShell={() => selectDeepBlock(block._key, '多重欄位')}
          onSelectColumn={(columnKey) => selectColumnShell(block, columnKey)}
          onPatch={(changes) => dispatch({type: 'update', key: block._key, changes})}
          onUpdateColumn={(columnKey, changes) => updateColumn(block._key, columnKey, changes)}
          onOpenPicker={openBlockPicker}
          createKey={createKey}
          renderColumnChild={(nested, columnKey) => (
            <CanvasColumnChildBrick
              owner={block}
              columnKey={columnKey}
              nested={nested}
              selection={selection}
              onSelectBlock={selectDeepBlock}
              onPatchNested={(nestedKey, changes) =>
                patchColumnNestedBlock(block._key, columnKey, nestedKey, changes)
              }
              createKey={createKey}
              openBlockPicker={openBlockPicker}
              picked={picked}
              onPickGallery={pickGallery}
              columnDrag={columnDrag}
              onColumnDrag={setColumnDrag}
              EditableText={EditableText}
              ImageUploader={ImageUploader as unknown as BuyforyousCanvasCtx['ImageUploader']}
              GalleryUploader={GalleryUploader as unknown as BuyforyousCanvasCtx['GalleryUploader']}
              elementCss={elementCss}
              getElementStyle={getElementStyle}
              blockLabel={blockLabel}
              renderHostBlock={renderHostBlock}
            />
          )}
        />
      )
    }
    if (hostBlock._type !== 'designBlock' || hostBlock.designKind !== 'multiColumn') return null
    const block = hostBlock as unknown as CanvasBlock
    return (
      <MultiColumnBlock
        block={block}
        selection={selection}
        onSelectElement={(target, label) => selectElement(block, target, label)}
        onSelectBlock={(blockKey, label, target) => selectDeepBlock(blockKey, label, target)}
        onSelectColumn={(columnKey) => selectColumnShell(block, columnKey)}
        onApplyLayout={(layoutId) => applyColumnLayout(block._key, layoutId)}
        onUpdateRatios={(ratios) => updateColumnRatios(block._key, ratios)}
        onUpdateColumn={(itemKey, changes) => updateColumn(block._key, itemKey, changes)}
        onAddColumn={() => addColumn(block._key)}
        onRemoveColumn={(itemKey) => removeColumn(block._key, itemKey)}
        onUpdateNestedBlock={(columnKey, nestedKey, changes) =>
          patchColumnNestedBlock(block._key, columnKey, nestedKey, changes)
        }
        onRemoveNestedBlock={(columnKey, nestedKey) =>
          removeColumnNestedBlock(block._key, columnKey, nestedKey)
        }
        renderEmbeddedMultiColumn={(nestedBlock) => renderEmbeddedMultiColumn(block, nestedBlock)}
        onOpenPicker={openBlockPicker}
        pickerColumn={pickerColumn}
        onPickerColumn={setPickerColumn}
        picked={picked}
        onPickGallery={pickGallery}
        columnDrag={columnDrag}
        onColumnDrag={setColumnDrag}
      />
    )
  }

  const updateRichIntro = (block: CanvasBlock, intro: string) => {
    dispatch({
      type: 'update',
      key: block._key,
      changes: {intro, body: bodyBlocksFromPlain(intro)},
    })
  }

  const openBlockPicker = (target: InsertTarget) => {
    setInsertTarget(target)
    setLeftOpen(true)
    setBlocksMenuOpen(true)
    setDesignMenuOpen(true)
    setCanvasInsertAt(target.place === 'root' ? target.index : null)
  }

  const insertBlock = (block: CanvasBlock, target: InsertTarget) => {
    dispatch({type: 'insert', block, target})
    setInsertTarget(null)
    setCanvasInsertAt(null)
  }

  /** 單圖欄位多選時，第 2 張起放到所屬積木正後方（見 image-multi-select.tsx） */
  const placeExtraImages = (anchorKey: string, images: PickedImage[]) => {
    const tree = asTree(blocksRef.current)
    const owner = nearestLocatableBlock(tree, anchorKey)
    const located = owner ? locateBlock(tree, owner) : null
    if (!owner || !located) return
    const anchor = located.siblings[located.index] as unknown as CanvasBlock
    const blocks = blocksForExtraImages(anchor, images as ImageValue[])
    if (!blocks.length) return
    dispatch({type: 'insertBeside', anchorKey: owner, blocks})
    setExtraImagesNote(
      anchor._type === 'inlineImage'
        ? `另外 ${images.length} 張已各自放到下方新的圖片積木`
        : `另外 ${images.length} 張已放到下方小尺寸的「圖片／圖庫」積木（可在右欄調整大小）`,
    )
  }
  const [extraImagesNote, setExtraImagesNote] = useState('')
  useEffect(() => {
    if (!extraImagesNote) return
    const timer = window.setTimeout(() => setExtraImagesNote(''), 5000)
    return () => window.clearTimeout(timer)
  }, [extraImagesNote])

  /**
   * 左欄「＋」沒有指定位置時加在哪：
   * 1. 有選取 → 選取積木的正後方（欄內積木就放在同一欄，不再掉到頁面最底）；選到欄 → 該欄最後。
   * 2. 沒選取 → 上次用過的欄（雙欄商品版面常用），否則頁面最後。
   * 目前目標一律顯示在左欄上方，加完捲到新積木並閃一下。
   */
  const columnSpot = (tree: TreeBlock[], columnKey: string): InsertTarget | null => {
    const hit = findColumnInTree(tree, columnKey)
    if (hit) return {place: 'column', columnKey, index: hit.count}
    const design = findDesignColumnInTree(tree, columnKey)
    return design ? {place: 'designColumn', blockKey: design.ownerKey, columnKey, index: design.count} : null
  }
  const spotAfter = (tree: TreeBlock[], key: string | null | undefined): InsertTarget | null => {
    if (!key) return null
    const located = locateBlock(tree, key)
    if (located) {
      const index = located.index + 1
      const c = located.container
      if (c.kind === 'root') return {place: 'root', index}
      if (c.kind === 'column') return {place: 'column', columnKey: c.columnKey, index}
      if (c.kind === 'designColumn') return {place: 'designColumn', blockKey: c.ownerKey, columnKey: c.columnKey, index}
      if (c.field === 'content' || c.field === 'left' || c.field === 'right') {
        return {place: 'field', blockKey: c.ownerKey, field: c.field, index}
      }
      return null
    }
    return columnSpot(tree, key)
  }
  /** 選取指到哪：選到欄（欄外殼）→ 那一欄；選到欄內積木（nested:KEY）→ 那顆積木；否則選取的積木本身 */
  const selectionAnchor = (tree: TreeBlock[]): {column?: string; block?: string} | null => {
    const picked = state.selection
    if (!picked) return null
    const shell = parseColumnShellTarget(picked.target)
    if (shell && (findColumnInTree(tree, shell.columnKey) || findDesignColumnInTree(tree, shell.columnKey))) {
      return {column: shell.columnKey}
    }
    /** 直接選到欄（點欄的空白處）→ 加在該欄最下方 */
    if (findColumnInTree(tree, picked.blockKey) || findDesignColumnInTree(tree, picked.blockKey)) {
      return {column: picked.blockKey}
    }
    const nested = /^nested:([^:]+)/.exec(picked.target || '')?.[1]
    if (nested && locateBlock(tree, nested)) return {block: nested}
    return {block: nearestLocatableBlock(tree, picked.blockKey) || picked.blockKey}
  }
  const armedTarget = (): InsertTarget => {
    if (insertTarget) return insertTarget
    const tree = asTree(blocksRef.current)
    const anchor = selectionAnchor(tree)
    const fromSelection = anchor?.column ? columnSpot(tree, anchor.column) : spotAfter(tree, anchor?.block)
    if (fromSelection) return fromSelection
    const fromLastColumn = !anchor && lastColumnKey ? columnSpot(tree, lastColumnKey) : null
    if (fromLastColumn) return fromLastColumn
    return {place: 'root', index: blocksRef.current.length}
  }
  return (
    <CanvasErrorBoundary>
    <BlockToolbarProvider value={toolbarHost}>
    <ProductPacksProvider
      available={schemaType.name === 'product'}
      packs={productPacks}
      commit={commitProductPacks}
    >
    <ExtraImagesProvider onExtraImages={placeExtraImages}>
    <div
      className={`circular-workspace ${immersive ? 'is-immersive' : ''}`}
      data-testid="circular-workspace"
      ref={workspaceRef}
    >
      {extraImagesNote ? (
        <div className="canvas-extra-images-note" role="status" data-testid="extra-images-note">
          {extraImagesNote}
        </div>
      ) : null}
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
        <aside className={`circular-blocks ${leftOpen ? '' : 'is-collapsed'}`} data-testid="circular-left">
          <div className="circular-blocks-toolbar">
            <button
              type="button"
              className="canvas-rail-toggle"
              data-testid="circular-left-toggle"
              aria-label={leftOpen ? '收合左欄' : '打開左欄'}
              title={leftOpen ? '收合左欄' : '打開左欄'}
              onClick={() => setLeftOpen((open) => !open)}
            >
              {leftOpen ? '‹' : '›'}
            </button>
          </div>
          {leftOpen ? (
          <>
          {insertTarget ? (
            <p className="palette-insert-target" data-testid="insert-target">
              {insertTarget.place === 'root' ? '下一顆加在主畫布' : insertTarget.place === 'field' ? '下一顆加在此區' : '下一顆加在此欄'}
            </p>
          ) : lastColumnKey && !state.selection?.blockKey ? (
            <p className="palette-insert-target is-auto" data-testid="insert-target-auto">
              <button
                type="button"
                className="palette-insert-target__reset"
                data-testid="insert-target-reset"
                onClick={() => setLastColumnKey(null)}
              >
                改加到頁面最下方
              </button>
            </p>
          ) : null}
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
                      {meta.sub ? <div className="block-sub">{meta.sub}</div> : null}
                    </div>
                    <button
                      type="button"
                      className="block-add"
                      title={`新增 ${meta.label}`}
                      data-testid={`add-${meta.type}`}
                      onClick={() => insertBlock(createBlock(meta.type), armedTarget())}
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
                      insertBlock(createBlock(`design:${item.kind}`), armedTarget())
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
            <div className="paper-head">區塊目錄 ({state.blocks.length})</div>
            {collectTocNodes(state.blocks).map((node) => {
              const {block, depth, indexLabel, rootIndex} = node
              const outline = depth === 0 && isAgentGuideBlock(block) ? guideOutline(String(block.htmlContent || '')) : []
              const selected = block._key === selectedBlock?._key
              const isRoot = typeof rootIndex === 'number'
              const label = blockLabel(block._type, block)
              return (
              <div key={`${node.key}-${depth}-${indexLabel}`}>
              <div
                className={`paper-row${selected ? ' selected' : ''}${isRoot && dragFrom?.scope === 'root' && dragFrom.from === rootIndex ? ' is-dragging' : ''}${depth ? ' is-nested' : ''}`}
                data-depth={Math.min(depth, 6)}
                data-testid={`paper-row-${block._key}`}
                draggable={isRoot}
                onDragStart={() => {
                  if (!isRoot) return
                  setDragFrom({scope: 'root', from: rootIndex})
                }}
                onDragOver={(event) => {
                  if (!isRoot) return
                  event.preventDefault()
                }}
                onDrop={() => {
                  if (!isRoot || dragFrom?.scope !== 'root') return
                  dispatch({type: 'reorder', from: dragFrom.from, to: rootIndex})
                  setDragFrom(null)
                }}
                onDragEnd={() => setDragFrom(null)}
                onClick={() => {
                  try {
                    selectDeepBlock(block._key, label)
                    pendingScrollKeyRef.current = block._key
                    scrollBlockIntoCenter(centerRef.current, block._key)
                  } catch (error) {
                    console.error('TOC select failed', block._type, error)
                  }
                }}
              >
                <span className="toc-handle" title={isRoot ? '拖曳移動' : ''} aria-hidden>
                  {isRoot ? '⋮⋮' : '·'}
                </span>
                <span className="toc-index">{indexLabel}</span>
                <span className="toc-label">{label}</span>
                {(block.appearance as {placement?: string} | undefined)?.placement === 'mediaAside' ? (
                  <span className="toc-place" title="商品頁左欄主圖下方">主圖下方</span>
                ) : null}
                <button
                  type="button"
                  className="toc-remove"
                  title="刪除此積木"
                  data-testid={`toc-remove-${block._key}`}
                  onClick={(event) => {
                    event.stopPropagation()
                    runBlockCommand('remove', block._key)
                  }}
                >
                  ×
                </button>
              </div>
              {outline.map((item) => (
                <button
                  key={`${item.level}-${item.id}-${item.label}`}
                  type="button"
                  className="toc-guide-row"
                  data-testid={`guide-outline-${item.id || item.label}`}
                  onClick={() => {
                    if (!item.id) return
                    selectElement(block, `bfy:${item.id}`, item.label)
                  }}
                  data-active={
                    selection?.blockKey === block._key && selection?.target === `bfy:${item.id}` ? 'true' : 'false'
                  }
                >
                  <span>{item.level.toUpperCase()}</span>
                  <span className="toc-label">{item.label}</span>
                </button>
              ))}
              </div>
              )
            })}
          </div>
          <HtmlToBlocksIntake
            onAppend={(blocks) => {
              if (allowHtmlTools) dispatch({type: 'append', blocks: blocks as CanvasBlock[]})
            }}
          />
          </div>
          </>
          ) : null}
        </aside>

        <main
          className={`circular-center${allPicked ? ' is-all-picked' : ''}`}
          data-testid="circular-center"
          tabIndex={-1}
          ref={centerRef}
          onMouseDown={(event) => {
            const node = event.target as HTMLElement | null
            if (node?.closest('input, textarea, select, [contenteditable="true"]')) {
              markAllPicked(false)
              return
            }
            markAllPicked(false)
            centerRef.current?.focus({preventScroll: true})
          }}
          onClick={(event) => {
            if (isBlankCanvasClick(event.target)) deselectCanvas()
          }}
        >
          <div className="canvas-stage">
          {allowHtmlTools && codeEditKey && selectedBlock?._key === codeEditKey ? (
            <section className="canvas-code-stage" data-testid="canvas-code-stage">
              <div className="canvas-code-stage__bar">
                <strong>即時預覽 · {blockLabel(selectedBlock._type, selectedBlock)}</strong>
                <button
                  type="button"
                  data-testid="close-html-css"
                  onClick={() => closeHtmlEditor(selectedBlock)}
                  style={{border: '1px solid #4b5160', background: '#252730', color: '#eef0f4', borderRadius: 6, padding: '6px 10px', cursor: 'pointer', fontWeight: 700}}
                >
                  回到畫布
                </button>
              </div>
              <p className="canvas-code-stage__note">
                左欄改 HTML／CSS，右欄即時預覽。這仍是同一個區塊；儲存時移除 script、iframe 與事件處理器。
              </p>
              <CanvasCodeEditorSplitView
                htmlCode={String(selectedBlock.htmlContent || '')}
                customCss={String(selectedBlock.cssContent || '')}
                onHtmlChange={(html) => {
                  heldPreviewHtml.current.set(selectedBlock._key, html)
                  dispatch(
                    {type: 'update', key: selectedBlock._key, changes: {htmlContent: html, editorMode: 'html'}},
                    {deferCommit: true},
                  )
                }}
                onCssChange={(css) =>
                  dispatch({type: 'update', key: selectedBlock._key, changes: {cssContent: css, editorMode: 'html'}})
                }
                tone="studio"
                allowJavascript={false}
              />
            </section>
          ) : (
          <div className="circular-paper" data-sanity={`path:${fieldName}`}>
            <div className="page-title-row" data-testid="page-title-row">
              {isShopPage ? (
                <ContentEditableField
                  className="page-eyebrow-field"
                  placeholder="＋ 眉標（選填，留空前台不顯示）"
                  testId="shop-eyebrow-field"
                  value={typeof displayed.shopEyebrow === 'string' ? displayed.shopEyebrow : ''}
                  onCommit={commitShopEyebrow}
                />
              ) : null}
              <PageTitleField value={docTitle} onCommit={commitTitle} />
              {isShopPage ? (
                <p className="page-title-hint" data-testid="shop-title-hint">
                  商店頁標題與眉標：在這裡改，前台 /shop 與商品頁會照這裡顯示。
                </p>
              ) : null}
            </div>
            {schemaType.name === 'siteSettings' ? (
              <div className="canvas-favicon-card" data-testid="site-favicon-card">
                <div className="group-label">瀏覽器分頁標誌</div>
                <ImageUploader
                  label="上傳分頁標誌"
                  image={faviconValue || undefined}
                  frame="contain"
                  onUploaded={commitFavicon}
                />
              </div>
            ) : null}
            {schemaType.name === 'siteSettings' ? null : state.blocks.length === 0 ? (
              <div className="canvas-empty-state" data-testid="canvas-empty">
                <button
                  type="button"
                  className="canvas-empty-add"
                  data-testid="canvas-empty-add"
                  title="新增第一個區塊"
                  onClick={() => openBlockPicker({place: 'root', index: 0})}
                >
                  +
                </button>
              </div>
            ) : (
              state.blocks.map((block, index) => {
                const isSel = block._key === selectedBlock?._key
                const paperStyle = sectionPaperStyle(block)
                return (
                  <Fragment key={block._key}>
                  {index === 0 ? <InsertMarker spot={{place: 'root', index: 0}} /> : null}
                  <section
                    className={`circular-section ${isSel ? 'is-selected' : ''}`}
                    style={paperStyle}
                    data-testid={`canvas-section-${block._key}`}
                    data-sanity-path={`${fieldName}[_key=="${block._key}"]`}
                    onClick={(event) => {
                      // 畫布內禁止錨點／外連導航，避免 Studio 被帶離文件 pane
                      const anchor = (event.target as HTMLElement | null)?.closest?.('a')
                      if (anchor) {
                        event.preventDefault()
                        event.stopPropagation()
                      }
                      if (clickBelongsToBrick(event.target)) return
                      try {
                        selectSection(block)
                      } catch (error) {
                        console.error('Select section failed', error)
                      }
                    }}
                    onMouseDown={(event) => {
                      if ((event.target as HTMLElement | null)?.closest?.('a')) {
                        event.preventDefault()
                      }
                    }}
                    onDragOver={(event) => {
                      if (treeDragRef.current) event.preventDefault()
                    }}
                    onDrop={(event) => {
                      if (!treeDragRef.current) return
                      event.preventDefault()
                      event.stopPropagation()
                      toolbarHost.dropOn(block._key)
                    }}
                  >
                    <BlockToolbarSlot blockKey={block._key} />
                    <ImageAnchor blockKey={block._key}>
                    {isAgentGuideBlock(block) ? (
                      <AgentGuideCanvas
                        block={block}
                        selectedTarget={
                          selection?.blockKey === block._key ? selection.target : undefined
                        }
                        onSelect={(target, label) => selectElement(block, target, label)}
                        onSelectSection={() => selectSection(block)}
                        onChange={(changes) =>
                          dispatch({type: 'update', key: block._key, changes: changes as CanvasBlockPatch})
                        }
                      />
                    ) : allowHtmlTools && htmlSourceKey === block._key ? (
                      <HtmlSourceEditor
                        blockKey={block._key}
                        html={String(block.htmlContent || '')}
                        onDone={() => closeHtmlSource(block._key)}
                        onChange={(htmlContent) => {
                          heldPreviewHtml.current.set(block._key, htmlContent)
                          dispatch(
                            {type: 'update', key: block._key, changes: {htmlContent, editorMode: 'html'}},
                            {deferCommit: true},
                          )
                        }}
                      />
                    ) : blockUsesHtmlLayout(block) ? (
                      <div className="bfy-html-layout" data-testid={`canvas-html-${block._key}`}>
                        <CanvasLiveFrame
                          html={String(block.htmlContent || '')}
                          css={String(block.cssContent || '')}
                          onHtmlChange={(htmlContent) => {
                            heldPreviewHtml.current.set(block._key, htmlContent)
                            dispatch(
                              {
                                type: 'update',
                                key: block._key,
                                changes: {htmlContent, editorMode: 'html'},
                              },
                              {deferCommit: true},
                            )
                          }}
                        />
                      </div>
                    ) : block._type === 'heroSection' || block._type === 'sectionHero' ? (
                      <div
                        className={`hero-block ${
                          imageUrl(block.image, block.background || '') ? 'has-media' : 'is-plain'
                        }`}
                        style={
                          imageUrl(block.image, block.background || '')
                            ? {
                                backgroundImage: `url(${imageUrl(block.image, block.background || '')})`,
                              }
                            : {
                                /** 無背景圖時沿用頁面底色；只有明確設定的背景色才上色。 */
                                backgroundColor: effectiveSurfaceStyle((block.displayStyle || {}) as Record<string, unknown>).backgroundColor as string | undefined,
                                color: block.displayStyle?.textColor || '#111827',
                              }
                        }
                      >
                        <CanvasImage
                          variant="background"
                          className={`hero-media-overlay ${
                            selection?.blockKey === block._key && selection.target === 'hero-media'
                              ? 'is-selected'
                              : ''
                          }`}
                          label="首屏背景圖"
                          empty="＋ 首屏背景圖"
                          extras="none"
                          testId={`hero-media-overlay-${block._key}`}
                          onActivate={() => selectElement(block, 'hero-media', '主視覺疊色')}
                          onPick={(picked) =>
                            dispatch({
                              type: 'update',
                              key: block._key,
                              changes: {
                                image: {_type: 'image', asset: picked.asset, url: picked.url, alt: picked.alt || ''},
                                background: picked.url,
                              },
                            })
                          }
                        >
                          <span className="hero-media-overlay__tint" style={elementCss(getElementStyle(block, 'hero-media'))} />
                        </CanvasImage>
                        <div className="hero-overlay">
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
                            value={
                              block._type === 'sectionHero'
                                ? coerceEditableString(block.title || block.heading)
                                : block.heading || ''
                            }
                            style={elementCss(getElementStyle(block, 'heading'))}
                            selected={selection?.blockKey === block._key && selection.target === 'heading'}
                            onSelect={() => selectElement(block, 'heading', '標題')}
                            onCommit={(heading) =>
                              dispatch({
                                type: 'update',
                                key: block._key,
                                changes:
                                  block._type === 'sectionHero'
                                    ? {title: stringToPortableBlocks(heading), heading}
                                    : {heading},
                              })
                            }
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
                            value={
                              block._type === 'sectionHero'
                                ? coerceEditableString(block.subtitle || block.intro || block.summary)
                                : block.intro || block.summary || ''
                            }
                            style={elementCss(getElementStyle(block, 'intro'))}
                            selected={selection?.blockKey === block._key && selection.target === 'intro'}
                            onSelect={() => selectElement(block, 'intro', '段落')}
                            onCommit={(intro) =>
                              dispatch({
                                type: 'update',
                                key: block._key,
                                changes:
                                  block._type === 'sectionHero'
                                    ? {subtitle: stringToPortableBlocks(intro), intro, summary: intro}
                                    : {intro, summary: intro},
                              })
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
                                  borderRadius={card.borderRadius}
                                  aspectRatio={card.aspectRatio}
                                  imageWidthPercent={
                                    typeof card.imageWidthPercent === 'number'
                                      ? card.imageWidthPercent
                                      : undefined
                                  }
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
                          borderRadius={block.borderRadius}
                          aspectRatio={block.aspectRatio ? String(block.aspectRatio) : undefined}
                          imageWidthPercent={
                            typeof block.imageWidthPercent === 'number' ? block.imageWidthPercent : undefined
                          }
                          hoverEffect={block.hoverEffect ? String(block.hoverEffect) : undefined}
                          onUploaded={(image) => dispatch({type: 'update', key: block._key, changes: {image}})}
                          onSelect={() => selectElement(block, 'image', '圖片')}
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
                      <div
                        className={`generic-wrap image-brick-wrap${
                          block.displayStyle?.textAlign === 'center'
                            ? ' is-align-center'
                            : block.displayStyle?.textAlign === 'right'
                              ? ' is-align-right'
                              : ' is-align-left'
                        }`}
                      >
                        <div className="image-media-wrap">
                          <CanvasImage
                            label="圖片"
                            src={imageUrl(block.image)}
                            alt={block.alt || '圖片'}
                            className="image-media-pick"
                            imgClassName={`canvas-sized-image img-hover-${String(block.hoverEffect || 'none')}`}
                            imgSizing={{
                                width: `${Number(block.imageWidthPercent) || 100}%`,
                                height: Number(block.imageHeight) > 0 ? `${Number(block.imageHeight)}px` : 'auto',
                                borderRadius:
                                  String(block.borderRadius || '0') === '999'
                                    ? '9999px'
                                    : `${parseInt(String(block.borderRadius || '0'), 10) || 0}px`,
                                aspectRatio:
                                  block.aspectRatio && String(block.aspectRatio) !== 'auto'
                                    ? String(block.aspectRatio)
                                    : undefined,
                                ...alignHorizontalMargins(block.displayStyle?.textAlign),
                              }}
                            empty="＋ 圖片"
                            extras="none"
                            testId={`canvas-image-${block._key}`}
                            onActivate={() => selectElement(block, 'image-media', '圖片疊色')}
                            onPick={(picked) => {
                              const prev = resolveGalleryImages(block)
                              const image = {_type: 'image', asset: picked.asset, url: picked.url, alt: picked.alt || block.alt || ''}
                              dispatch({
                                type: 'update',
                                key: block._key,
                                changes: prev.length
                                  ? {
                                      image,
                                      images: mergeGalleryItems(
                                        prev,
                                        prev.map((item, index) =>
                                          index === 0
                                            ? {...item, asset: picked.asset, url: picked.url, image: {_type: 'image' as const, asset: picked.asset, url: picked.url, alt: item.alt || ''}}
                                            : item,
                                        ),
                                        createKey,
                                      ),
                                    }
                                  : {image},
                              })
                            }}
                          />
                          <GalleryUploader
                            label="多選上傳圖庫"
                            images={resolveGalleryImages(block)}
                            onSelect={() => selectElement(block, 'image', '圖片')}
                            onChange={(images) =>
                              dispatch({
                                type: 'update',
                                key: block._key,
                                changes: {
                                  images: mergeGalleryItems(resolveGalleryImages(block), images, createKey),
                                  image: images.length ? images[0] || block.image : undefined,
                                  galleryRole: 'gallery',
                                },
                              })
                            }
                          />
                          <span
                            className={`image-media-overlay ${
                              selection?.blockKey === block._key && selection.target === 'image-media'
                                ? 'is-selected'
                                : ''
                            }`}
                            style={elementCss(getElementStyle(block, 'image-media'))}
                            data-testid={`image-media-overlay-${block._key}`}
                            aria-hidden="true"
                          />
                        </div>
                        {block.lightbox ? (
                          <p className="image-brick-lightbox-hint" data-testid={`image-lightbox-hint-${block._key}`}>
                            燈箱已開：前台點圖可放大
                          </p>
                        ) : null}
                      </div>
                    ) : block._type === 'productCalloutSection' ? (
                      <div className="generic-wrap product-wrap">
                        <ImageUploader
                          label="上傳商品圖"
                          image={block.image}
                          borderRadius={block.borderRadius}
                          aspectRatio={block.aspectRatio ? String(block.aspectRatio) : undefined}
                          imageWidthPercent={
                            typeof block.imageWidthPercent === 'number' ? block.imageWidthPercent : undefined
                          }
                          hoverEffect={block.hoverEffect ? String(block.hoverEffect) : undefined}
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
                      <div
                        className="generic-wrap"
                        data-testid={`cta-wrap-${block._key}`}
                        onClick={(event) => {
                          event.preventDefault()
                          event.stopPropagation()
                          try {
                            selectSection(block)
                          } catch (error) {
                            console.error('CTA select failed', error)
                          }
                        }}
                      >
                        <EditableText
                          className="generic-heading"
                          value={block.heading || ''}
                          style={elementCss(getElementStyle(block, 'heading'))}
                          selected={selection?.blockKey === block._key && selection.target === 'heading'}
                          onSelect={() => {
                            try {
                              selectElement(block, 'heading', '標題')
                            } catch (error) {
                              console.error('CTA heading select failed', error)
                            }
                          }}
                          onCommit={(heading) => dispatch({type: 'update', key: block._key, changes: {heading}})}
                        />
                        <EditableText
                          className="generic-intro"
                          value={block.intro || (typeof block.body === 'string' ? block.body : '') || ''}
                          style={elementCss(getElementStyle(block, 'intro'))}
                          selected={selection?.blockKey === block._key && selection.target === 'intro'}
                          onSelect={() => {
                            try {
                              selectElement(block, 'intro', '段落')
                            } catch (error) {
                              console.error('CTA intro select failed', error)
                            }
                          }}
                          onCommit={(intro) =>
                            dispatch({type: 'update', key: block._key, changes: {intro, summary: intro}})
                          }
                        />
                        <EditableText
                          className="hero-cta"
                          value={block.label || block.ctaLabel || '免費諮詢'}
                          style={elementCss(getElementStyle(block, 'cta'))}
                          selected={selection?.blockKey === block._key && selection.target === 'cta'}
                          onSelect={() => {
                            try {
                              selectElement(block, 'cta', '按鈕文字')
                            } catch (error) {
                              console.error('CTA button select failed', error)
                            }
                          }}
                          onCommit={(label) =>
                            dispatch({type: 'update', key: block._key, changes: {label, ctaLabel: label}})
                          }
                        />
                      </div>
                    ) : block._type === 'canvasText' ? (
                      <div className="text-block-wrap" data-testid="canvas-text-block">
                        <InlineRichText
                          value={block.content}
                          style={elementCss(getElementStyle(block, 'content'))}
                          onActivate={() => selectElement(block, 'content', '文字')}
                          onChange={(content) =>
                            dispatch({
                              type: 'update',
                              key: block._key,
                              changes: {content: content as unknown as CanvasBlock[]},
                            })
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
                            onChange={(event) => {
                              const textStructure = event.target.value as NonNullable<CanvasBlock['textStructure']>
                              dispatch({
                                type: 'update',
                                key: block._key,
                                changes: textStructureChanges(block, textStructure),
                              })
                            }}
                          >
                            {TEXT_STRUCTURE_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <InlineRichText
                          value={textBlockToPortable(block)}
                          placeholder={editorHint(block) || undefined}
                          style={{
                            ...elementCss(getElementStyle(block, 'text')),
                            fontSize:
                              block.displayStyle?.fontSize ||
                              elementCss(getElementStyle(block, 'text')).fontSize ||
                              textBrickFontSize(block, structureSizes),
                          }}
                          onActivate={() => selectElement(block, 'text', '文字內容')}
                          onChange={(content) =>
                            dispatch({
                              type: 'update',
                              key: block._key,
                              changes: textBlockLinkPatch(block, content),
                            })
                          }
                        />
                      </div>
                    ) : block._type === 'designBlock' ? (
                      <div className={`design-block-wrap kind-${block.designKind || 'accordion'}`} data-testid="design-block">
                        {block.designKind !== 'textLink' &&
                        block.designKind !== 'buttonGroup' &&
                        !isColumnLayoutPrompt(block) ? (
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
                        ) : null}
                        {block.designKind !== 'separator' && block.designKind !== 'textLink' && block.designKind !== 'buttonGroup' && !isColumnLayoutPrompt(block) && (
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
                            onSelectBlock={(blockKey, label, target) => selectDeepBlock(blockKey, label, target)}
                            onSelectColumn={(columnKey) => selectColumnShell(block, columnKey)}
                            onApplyLayout={(layoutId) => applyColumnLayout(block._key, layoutId)}
                            onUpdateRatios={(ratios) => updateColumnRatios(block._key, ratios)}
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
                            onOpenPicker={openBlockPicker}
                            pickerColumn={pickerColumn}
                            onPickerColumn={setPickerColumn}
                            picked={picked}
                            onPickGallery={pickGallery}
                            columnDrag={columnDrag}
                            onColumnDrag={setColumnDrag}
                          />
                        ) : block.designKind === 'textLink' ? (
                          <InlineRichText
                            value={textLinkToPortable(block)}
                            style={elementCss(getElementStyle(block, 'content'))}
                            onActivate={() => selectElement(block, 'content', '文字')}
                            onChange={(content) =>
                              dispatch({
                                type: 'update',
                                key: block._key,
                                changes: {
                                  _type: 'canvasText',
                                  content: content as unknown as CanvasBlock[],
                                  designKind: undefined,
                                  items: undefined,
                                },
                              })
                            }
                          />
                        ) : block.designKind === 'buttonGroup' ? (
                          <CanvasDesignButtonGroup
                            items={block.items || []}
                            isGroupSelected={selection?.blockKey === block._key && selection.scope === 'section'}
                            isSelected={(itemKey) =>
                              selection?.blockKey === block._key && selection.target === designButtonTarget(itemKey)
                            }
                            EditableText={EditableText}
                            createKey={createKey}
                            onSelectGroup={() =>
                              dispatch({
                                type: 'select',
                                selection: {blockKey: block._key, scope: 'section', label: '按鈕組（整組）'},
                              })
                            }
                            onSelect={(itemKey) => selectElement(block, designButtonTarget(itemKey), '按鈕')}
                            onItems={(items) => dispatch({type: 'update', key: block._key, changes: {items}})}
                            styleFor={(itemKey) => elementCss(getElementStyle(block, designButtonTarget(itemKey)))}
                            groupStyle={buttonGroupShellStyle(block.displayStyle)}
                          />
                        ) : block.designKind === 'toc' ? (
                          <div className="design-toc-editor">
                            {canvasTocHeadings.length ? (
                              canvasTocHeadings.map((heading) => {
                                const override = block.tocItems?.find((item) => item.headingKey === heading.key)
                                return (
                                  <label className="design-toc-editor__row" key={heading.key}>
                                    <span className="design-toc-editor__title">
                                      H{heading.level} · {heading.label}
                                    </span>
                                    <input
                                      type="text"
                                      className="design-toc-editor__link"
                                      aria-label={`目錄連結：${heading.label}`}
                                      data-testid={`toc-link-${heading.key}`}
                                      placeholder={`#${heading.id}`}
                                      value={override?.url ?? `#${heading.id}`}
                                      onClick={(event) => event.stopPropagation()}
                                      onChange={(event) => {
                                        const tocItems = block.tocItems || []
                                        const next = tocItems.some((item) => item.headingKey === heading.key)
                                          ? tocItems.map((item) =>
                                              item.headingKey === heading.key
                                                ? {...item, url: event.target.value}
                                                : item,
                                            )
                                          : [
                                              ...tocItems,
                                              {
                                                _key: createKey(),
                                                headingKey: heading.key,
                                                url: event.target.value,
                                              },
                                            ]
                                        dispatch({
                                          type: 'update',
                                          key: block._key,
                                          changes: {tocItems: next},
                                        })
                                      }}
                                    />
                                  </label>
                                )
                              })
                            ) : (
                              <p className="design-toc-editor__empty">
                                尚無可加入目錄的標題。請先新增 H1–H6 文字或有標題的內容積木。
                              </p>
                            )}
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
                    ) : block._type === 'canvasColumns' ? (
                      <CanvasColumnsStudioHost
                        block={preserveCanvasColumnsContent(block)}
                        selection={selection}
                        onSelectShell={() => selectDeepBlock(block._key, '多重欄位')}
                        onSelectColumn={(columnKey) => selectColumnShell(block, columnKey)}
                        onPatch={(changes) => dispatch({type: 'update', key: block._key, changes})}
                        onUpdateColumn={(columnKey, changes) => updateColumn(block._key, columnKey, changes)}
                        onOpenPicker={openBlockPicker}
                        createKey={createKey}
                        renderColumnChild={(nested, columnKey) => (
                          <CanvasColumnChildBrick
                            owner={block}
                            columnKey={columnKey}
                            nested={nested}
                            selection={selection}
                            onSelectBlock={selectDeepBlock}
                            onPatchNested={(nestedKey, changes) =>
                              patchColumnNestedBlock(block._key, columnKey, nestedKey, changes)
                            }
                            createKey={createKey}
                            openBlockPicker={openBlockPicker}
                            picked={picked}
                            onPickGallery={pickGallery}
                            columnDrag={columnDrag}
                            onColumnDrag={setColumnDrag}
                            EditableText={EditableText}
                            ImageUploader={ImageUploader as unknown as BuyforyousCanvasCtx['ImageUploader']}
                            GalleryUploader={GalleryUploader as unknown as BuyforyousCanvasCtx['GalleryUploader']}
                            elementCss={elementCss}
                            getElementStyle={getElementStyle}
                            blockLabel={blockLabel}
                            renderHostBlock={renderHostBlock}
                          />
                        )}
                      />
                    ) : isBuyforyousDedicatedType(block._type) ? (
                      renderBuyforyousBlock(block._type, {
                        block: block as unknown as BuyforyousCanvasCtx['block'],
                        selection,
                        EditableText,
                        ImageUploader: ImageUploader as BuyforyousCanvasCtx['ImageUploader'],
                        GalleryUploader: GalleryUploader as BuyforyousCanvasCtx['GalleryUploader'],
                        elementCss,
                        getElementStyle: (target) => getElementStyle(block, target),
                        isSelected: (target) =>
                          selection?.blockKey === block._key && selection.target === target,
                        selectElement: (target, label) => selectElement(block, target, label),
                        selectBlock: (key, label, target) =>
                          dispatch({
                            type: 'select',
                            selection: target
                              ? {blockKey: key, scope: 'element', target, label}
                              : {blockKey: key, scope: 'section', label},
                          }),
                        update: (changes) =>
                          dispatch({type: 'update', key: block._key, changes: changes as CanvasBlockPatch}),
                        updateByKey: (key, changes) =>
                          dispatch({type: 'update', key, changes: changes as CanvasBlockPatch}),
                        createKey,
                        blockLabel: (type, b) => blockLabel(type, b as CanvasBlock | undefined),
                        openBlockPicker,
                        picked,
                        onPickGallery: pickGallery,
                        columnDrag,
                        onColumnDrag: setColumnDrag,
                        renderHostBlock,
                      } satisfies BuyforyousCanvasCtx)
                    ) : BUYFORYOUS_BLOCK_REGISTRY[block._type] ? (
                      <div className="generic-wrap bfy-legacy-wrap">
                        <EditableText
                          className="generic-heading"
                          value={coerceEditableString(
                            block.heading || block.caption || block.title || blockLabel(block._type, block),
                          )}
                          style={elementCss(getElementStyle(block, 'heading'))}
                          selected={selection?.blockKey === block._key && selection.target === 'heading'}
                          onSelect={() => selectElement(block, 'heading', '標題')}
                          onCommit={(heading) =>
                            dispatch({
                              type: 'update',
                              key: block._key,
                              changes:
                                block._type === 'sectionHero'
                                  ? {title: stringToPortableBlocks(heading), heading}
                                  : {heading, title: heading},
                            })
                          }
                        />
                        <EditableText
                          className="generic-intro"
                          value={coerceEditableString(
                            block.intro || block.summary || block.subtitle || block.caption || '',
                          )}
                          style={elementCss(getElementStyle(block, 'intro'))}
                          selected={selection?.blockKey === block._key && selection.target === 'intro'}
                          onSelect={() => selectElement(block, 'intro', '段落')}
                          onCommit={(intro) =>
                            dispatch({
                              type: 'update',
                              key: block._key,
                              changes:
                                block._type === 'sectionHero'
                                  ? {subtitle: stringToPortableBlocks(intro), intro, summary: intro}
                                  : {intro, subtitle: intro},
                            })
                          }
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

                    </ImageAnchor>
                  </section>
                  <InsertMarker spot={{place: 'root', index: index + 1}} />
                  <div className="canvas-insert-row">
                      <button
                        type="button"
                        className={`canvas-insert-add${canvasInsertAt === index + 1 ? ' is-armed' : ''}`}
                        data-testid={`canvas-insert-${index + 1}`}
                        title="在這顆積木下方加入"
                        onClick={(event) => {
                          event.stopPropagation()
                          openBlockPicker({place: 'root', index: index + 1})
                        }}
                      >
                        +
                      </button>
                  </div>
                  </Fragment>
                )
              })
            )}
          </div>
          )}
          </div>
        </main>

        <aside
          className={`floating-editor ${editorOpen ? '' : 'is-collapsed'}`}
          data-testid="circular-right"
          onMouseDownCapture={releaseCanvasEditing}
          onFocusCapture={releaseCanvasEditing}
        >
          <div className="floating-editor-toolbar">
            <button
              type="button"
              className="canvas-rail-toggle"
              data-testid="circular-right-toggle"
              aria-label={editorOpen ? '收合右欄' : '打開右欄'}
              title={editorOpen ? '收合右欄' : '打開右欄'}
              onClick={() => setEditorOpen((open) => !open)}
            >
              {editorOpen ? '›' : '‹'}
            </button>
          </div>
          <button
            type="button"
            className="floating-head"
            data-testid="floating-editor-toggle"
            onClick={() => setEditorOpen((open) => !open)}
          >
            <span>bfy-canvas editor</span>
          </button>

          {editorOpen ? (
            <div className="floating-editor-body">
              <FloatingInspectorTabBar tab={inspectorTab} onChange={setInspectorTab} />

              {inspectorTab === 'page' ? (
                <FloatingPageTab
                  title={docTitle}
                  seoIssues={seoIssues}
                  slug={docSlug}
                  documentId={documentId}
                  schemaType={schemaType.name}
                  showPageTitle={displayed.showPageTitle !== false}
                  seoMetaTitle={
                    displayed.seo && typeof displayed.seo === 'object'
                      ? String((displayed.seo as {metaTitle?: unknown}).metaTitle || '')
                      : ''
                  }
                  productCard={{
                    categoryRefId:
                      displayed.categoryRef &&
                      typeof displayed.categoryRef === 'object' &&
                      typeof (displayed.categoryRef as {_ref?: unknown})._ref === 'string'
                        ? String((displayed.categoryRef as {_ref: string})._ref)
                        : '',
                    description: String(listCard.description || ''),
                    price: Number(listCard.price) || 0,
                    media: listCard.media || null,
                    slug: docSlug,
                    shopeeUrl: typeof displayed.shopeeUrl === 'string' ? displayed.shopeeUrl : '',
                    packs: Array.isArray(displayed.packs)
                      ? (displayed.packs as Array<Record<string, unknown>>)
                          .map((pack) => ({
                            ...pack,
                            _key: typeof pack._key === 'string' ? pack._key : undefined,
                            _type: typeof pack._type === 'string' ? pack._type : 'productPack',
                            packId: String(pack.packId || ''),
                            label: String(pack.label || ''),
                            price: Number(pack.price) || 0,
                            media:
                              pack.media && typeof pack.media === 'object'
                                ? (pack.media as {_type?: 'image'; asset?: {_type?: 'reference'; _ref?: string}; url?: string})
                                : null,
                          }))
                          .filter((pack) => pack.packId)
                      : [],
                  }}
                  postFeaturedImage={{
                    coverImage: (displayed.coverImage || null) as PostFeaturedImageFields['coverImage'],
                    showCoverInList: displayed.showCoverInList !== false,
                    showCoverAsBanner: displayed.showCoverAsBanner !== false,
                  }}
                  onCommitPostFeaturedImage={commitPostFeaturedImage}
                  onCommitProductCard={commitProductCard}
                  previewOpening={previewOpening}
                  saveDraftBusy={saveDraftBusy}
                  saveDraftDone={saveDraftDone}
                  publishBusy={publishBusy}
                  publishDisabled={Boolean(ops.publish?.disabled)}
                  draftNote={pageActionNote || undefined}
                  onUngroupAll={ungroupAllOnPage}
                  contentWidth={typeof displayed.contentWidth === 'number' ? displayed.contentWidth : null}
                  onCommitContentWidth={commitContentWidth}
                  onCommitTitle={commitTitle}
                  onCommitShowPageTitle={commitShowPageTitle}
                  showShareBar={displayed.showShareBar !== false}
                  onCommitShowShareBar={commitShowShareBar}
                  onCommitSeoMetaTitle={commitSeoMetaTitle}
                  seoNoIndex={
                    displayed.seo && typeof displayed.seo === 'object'
                      ? (displayed.seo as {noIndex?: unknown}).noIndex === true
                      : false
                  }
                  onCommitSeoNoIndex={commitSeoNoIndex}
                  onOpenPreview={() => void openPreview()}
                  onSaveDraft={async () => {
                    setSaveDraftBusy(true)
                    setSaveDraftDone(false)
                    setPageActionNote('')
                    try {
                      flushPreviewCommit()
                      setSaveDraftDone(true)
                      setPageActionNote('草稿已儲存。可用「預覽前台」')
                      if (saveDraftTimer.current) window.clearTimeout(saveDraftTimer.current)
                      saveDraftTimer.current = window.setTimeout(() => {
                        saveDraftTimer.current = null
                        setSaveDraftDone(false)
                      }, 2500)
                    } catch (error) {
                      console.error('Save draft failed', error)
                      setPageActionNote('儲存草稿失敗，請稍後再試。')
                    } finally {
                      setSaveDraftBusy(false)
                    }
                  }}
                  onPublish={async () => {
                    const ok = window.confirm(
                      `確定發佈「${docTitle || docSlug || documentId}」到正式站？發佈後前台訪客即可看到目前草稿內容。`,
                    )
                    if (!ok) return
                    setPublishBusy(true)
                    setPageActionNote('')
                    try {
                      flushPreviewCommit()
                      await new Promise<void>((resolve, reject) => {
                        try {
                          ops.publish?.execute?.()
                          resolve()
                        } catch (error) {
                          reject(error)
                        }
                      })
                      setPageActionNote('已送出發佈。正式站稍待 CDN／快取更新即可看到。')
                    } catch (error) {
                      console.error('Publish failed', error)
                      setPageActionNote('發佈失敗。若按鈕反灰，請先確認文件無驗證錯誤。')
                    } finally {
                      setPublishBusy(false)
                    }
                  }}
                  onCreatePage={async () => {
                    const targetType =
                      schemaType.name === 'product' ? 'product' : schemaType.name === 'post' ? 'post' : 'page'
                    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
                    const newId = `${targetType}-${suffix}`
                    const draftId = `drafts.${newId}`
                    const title =
                      targetType === 'product' ? '新商品草稿' : targetType === 'post' ? '新文章草稿' : '新頁面草稿'
                    const slugPrefix =
                      targetType === 'product' ? 'new-product' : targetType === 'post' ? 'new-post' : 'new-page'
                    const categoryRef =
                      targetType === 'product'
                        ? (displayed.categoryRef as {_ref?: unknown} | undefined)?._ref
                        : undefined
                    const newDocument: {
                      _id: string
                      _type: 'product' | 'post' | 'page'
                      title: string
                      slug: {_type: 'slug'; current: string}
                      pageBuilder: CanvasBlock[]
                      categoryRef?: {_type: 'reference'; _ref: string}
                      site?: string
                      publishedAt?: string
                    } = {
                      _id: draftId,
                      _type: targetType,
                      title,
                      slug: {_type: 'slug', current: `${slugPrefix}-${suffix}`},
                      pageBuilder: [],
                    }
                    if (targetType === 'product') {
                      newDocument.pageBuilder = (await loadProductTemplateBlocks(client).catch(() => [])) as CanvasBlock[]
                    }
                    if (typeof categoryRef === 'string' && categoryRef) {
                      newDocument.categoryRef = {_type: 'reference', _ref: categoryRef}
                    }
                    if (targetType === 'product') newDocument.site = 'life'
                    else if (targetType === 'page') {
                      newDocument.site = typeof displayed.site === 'string' ? displayed.site : 'life'
                    } else newDocument.publishedAt = new Date().toISOString()

                    try {
                      await client.create(newDocument)
                      const intentPath = router.resolveIntentLink('edit', {id: newId, type: targetType})
                      router.navigateUrl({path: intentPath})
                    } catch (error) {
                      console.error(`Create ${targetType} draft failed`, error)
                      window.alert(
                        `新增${targetType === 'product' ? '商品' : targetType === 'post' ? '文章' : '頁面'}失敗：${
                          error instanceof Error ? error.message : String(error)
                        }`,
                      )
                    }
                  }}
                  deleteDisabledReason={
                    ops.delete?.disabled
                      ? ops.delete.disabled === 'NOTHING_TO_DELETE'
                        ? '這份文件尚未儲存，沒有可刪除的內容'
                        : `目前無法刪除（${String(ops.delete.disabled)}），請稍候文件載入完成再試`
                      : undefined
                  }
                  onDeletePage={async () => {
                    if (ops.delete?.disabled) return
                    const kind =
                      schemaType.name === 'product' ? '商品' : schemaType.name === 'post' ? '文章' : '頁面'
                    const dest =
                      schemaType.name === 'product'
                        ? '/structure/products;product-categories'
                        : schemaType.name === 'post'
                          ? '/structure/posts'
                          : '/structure/pages'
                    const ok = window.confirm(
                      `確定刪除${kind}「${docTitle || docSlug || documentId}」？此操作會移除文件（可從 Sanity 歷史救回）。`,
                    )
                    if (!ok) return
                    const publishedId = documentId.replace(/^drafts\./, '')
                    try {
                      await client
                        .transaction()
                        .delete(`drafts.${publishedId}`)
                        .delete(publishedId)
                        .commit({visibility: 'sync'})
                      window.location.assign(`${window.location.origin}${dest}`)
                    } catch (error) {
                      console.error('Delete page failed', error)
                      window.alert(
                        `刪除失敗：${error instanceof Error ? error.message : String(error)}\n文件仍在，請改從發布按鈕旁的「⋯」選單刪除。`,
                      )
                    }
                  }}
                />
              ) : selectedBlock && selection ? (
                <>
              <div className="floating-selected" data-testid="floating-selected">
                <div className="sel-icon">{blockIcon(selectedBlock._type, selectedBlock)}</div>
                <div style={{minWidth: 0, flex: 1}}>
                  <div className="sel-label">
                    {isElementScope ? selection.label : blockLabel(selectedBlock._type, selectedBlock)}
                  </div>
                </div>
                <div className="sel-actions">
                  <button
                    type="button"
                    className={`align-btn dynamic-reset-btn ${activePropertyFocus ? 'has-active' : ''}`}
                    data-testid="dynamic-reset-property-btn"
                    disabled={!activePropertyFocus}
                    title={
                      activePropertyFocus
                        ? `清空「${activePropertyFocus.label}」（設為預設值），不影響其他樣式`
                        : '請先在下方點開欲調整的樣式（例如點開選色器）'
                    }
                    onClick={resetCurrentActiveProperty}
                  >
                    {activePropertyFocus ? `↺ 恢復預設（${activePropertyFocus.label}）` : '恢復預設值'}
                  </button>
                </div>
              </div>

              {!allowHtmlTools || CODE_MODE_RETIRED.has(selectedBlock._type) || isStoryOrItemImageTarget ? null : (
                <button
                  type="button"
                  className="align-btn active open-html-css"
                  data-testid="open-html-css"
                  onClick={() => openHtmlEditor(selectedBlock)}
                >
                  {codeEditKey === selectedBlock._key ? '正在編輯 HTML／CSS' : 'HTML／CSS'}
                </button>
              )}
              {isAgentGuideBlock(selectedBlock) && selection?.target?.startsWith('bfy:') ? (
                <label className="scope-hint" style={{display: 'grid', gap: 6, marginTop: 8}}>
                  文字結構
                  <select
                    value={
                      guideOutline(String(selectedBlock.htmlContent || '')).find(
                        (item) => `bfy:${item.id}` === selection.target,
                      )?.level || 'h2'
                    }
                    onChange={(event) => {
                      const level = event.target.value as 'h1' | 'h2' | 'h3' | 'h4'
                      const id = selection.target?.replace(/^bfy:/, '') || ''
                      dispatch({
                        type: 'update',
                        key: selectedBlock._key,
                        changes: {
                          htmlContent: setGuideHeadingLevel(String(selectedBlock.htmlContent || ''), id, level),
                        },
                      })
                    }}
                  >
                    <option value="h1">H1 主標</option>
                    <option value="h2">H2 區標</option>
                    <option value="h3">H3 章名</option>
                    <option value="h4">H4 小標</option>
                  </select>
                </label>
              ) : null}

              {(() => {
                const spec = selectedSpecBlock(selectedBlock as unknown as Record<string, unknown>, selection.target)
                if (!spec) return null
                return (
                  <>
                    {spec._type === 'productSpecOptions' ? (
                      <SpecBlockOptions
                        block={spec}
                        onChange={(changes) =>
                          dispatch({type: 'update', key: String(spec._key || ''), changes: changes as CanvasBlockPatch})
                        }
                      />
                    ) : null}
                    <ProductPacksEditor />
                  </>
                )
              })()}
              <ImageAnchor
                blockKey={
                  nestedImage?.nested?._key || itemImageEdit?.patchKey || selectedBlock._key
                }
              >
              <FloatingBlockContentFields
                block={
                  (nestedImage?.nested || itemImageEdit?.block || selectedBlock) as PanelBlock
                }
                selectionTarget={itemImageEdit?.target || selection.target}
                onActivePropertyFocus={setActivePropertyFocus}
                onPatch={(changes) => {
                  // 舊選取 nested:<key>:image：寫回欄內子積木
                  if (nestedImage?.nested) {
                    patchColumnNestedBlock(
                      selectedBlock._key,
                      nestedImage.columnKey,
                      nestedImage.nested._key,
                      changes as CanvasBlockPatch,
                    )
                    return
                  }
                  // 故事／卡片圖／已選中的子積木：mapCanvasBlock 會找到欄內／群組內 key
                  if (itemImageEdit) {
                    dispatch({
                      type: 'update',
                      key: itemImageEdit.patchKey,
                      changes: changes as CanvasBlockPatch,
                    })
                    return
                  }
                  dispatch({type: 'update', key: selectedBlock._key, changes: changes as CanvasBlockPatch})
                }}
              />
              </ImageAnchor>
              {isStoryOrItemImageTarget ||
              selectedBlock._type === 'sectionBlock' ||
              selectedBlock._type === 'canvasColumns' ||
              isColumnShell ? null : (
              <StructureContentWidth
                appearance={
                  (itemImageEdit?.block || nestedImage?.nested || selectedBlock).appearance as
                    | Record<string, unknown>
                    | undefined
                }
                onChange={applyAppearance}
              />
              )}
              {schemaType.name === 'product' ? (
                <div data-testid="structure-placement">
                  <div className="group-label">版面位置</div>
                  <div className="align-row" style={{marginBottom: 8}}>
                    {[
                      {value: 'main', label: '右欄主內容'},
                      {value: 'mediaAside', label: '主圖下方'},
                    ].map((item) => {
                      const current =
                        (selectedBlock.appearance as {placement?: string} | undefined)?.placement === 'mediaAside'
                          ? 'mediaAside'
                          : 'main'
                      return (
                        <button
                          key={item.value}
                          type="button"
                          className={`align-btn ${current === item.value ? 'active' : ''}`}
                          data-testid={`placement-${item.value}`}
                          onClick={() => applyAppearance({placement: item.value})}
                        >
                          {item.label}
                        </button>
                      )
                    })}
                  </div>
                </div>
              ) : null}

              {isImagePick && !isStoryOrItemImageTarget ? (
                <ImageHrefField value={imageHrefValue} blank={imageBlankValue} onCommit={commitImageHref} />
              ) : null}

              {nestedButtonLocated ? (
                <label className="editor-group" data-testid="nested-button-link">
                  <div className="group-label">按鈕連結</div>
                  <input
                    className="floating-panel-input"
                    value={nestedButtonUrl}
                    placeholder="https:// 或 /路徑"
                    data-testid="nested-button-link-input"
                    onChange={(event) => commitNestedButtonUrl(event.currentTarget.value)}
                  />
                </label>
              ) : null}

              {structureTargets.length ? (
                <div className="editor-group" data-testid="text-structure-panel">
                  <div className="group-label">文字結構</div>
                  {structureTargets.map((target) => (
                    <TextStructureBar
                      key={target.key}
                      id={`panel-structure-${target.key}`}
                      label={structureTargets.length > 1 ? '這段文字' : '層級'}
                      testId={`panel-structure-${target.key}`}
                      value={readTextStructure(target.block)}
                      onChange={(next) => {
                        const changes = textStructureChanges(target.block, next)
                        if (!target.columnKey || !selectedBlock) {
                          dispatch({type: 'update', key: target.key, changes})
                          return
                        }
                        patchColumnNestedBlock(selectedBlock._key, target.columnKey, target.key, changes)
                      }}
                    />
                  ))}
                </div>
              ) : null}

              {isColumnShell ? (
                <>
                  <ColorPickerPanel
                    title="選色器 · 單欄背景底色"
                    value={activeColumnStyle.backgroundColor}
                    onChange={(backgroundColor) => applyStyle({backgroundColor})}
                    onClear={() => applyStyle({backgroundColor: ''})}
                    onActive={() =>
                      setActivePropertyFocus({
                        prop: 'backgroundColor',
                        label: '單欄背景底色',
                        scope: 'column',
                        target: selection?.target,
                      })
                    }
                  />
                  <div className="editor-group" data-testid="column-background-image">
                    <div className="group-label">單欄背景圖</div>
                    <p className="floating-panel-note" style={{marginTop: 0}}>
                      只套用這一欄。滿版橫幅請設在外層「群組」。
                    </p>
                    <ImageUploader
                      label="＋ 單欄背景圖"
                      image={selectedColumnItem?.backgroundImage}
                      onUploaded={(image) => {
                        if (!selectedBlock || !selectedColumnTarget) return
                        if (selectedColumnTarget.nestedBlockKey) {
                          const items = (selectedBlock.items || []).map((outer) => ({
                            ...outer,
                            blocks: resolveColumnBlocks(outer).map((nested) => {
                              if (nested._key !== selectedColumnTarget.nestedBlockKey) return nested
                              const nestedItems = (nested.items || []).map((entry) =>
                                entry._key === selectedColumnTarget.columnKey
                                  ? {...entry, backgroundImage: image}
                                  : entry,
                              )
                              return {...nested, items: nestedItems}
                            }),
                          }))
                          dispatch({type: 'update', key: selectedBlock._key, changes: {items}})
                          return
                        }
                        updateColumn(selectedBlock._key, selectedColumnTarget.columnKey, {backgroundImage: image})
                      }}
                      onClear={() => {
                        if (!selectedBlock || !selectedColumnTarget) return
                        if (selectedColumnTarget.nestedBlockKey) {
                          const items = (selectedBlock.items || []).map((outer) => ({
                            ...outer,
                            blocks: resolveColumnBlocks(outer).map((nested) => {
                              if (nested._key !== selectedColumnTarget.nestedBlockKey) return nested
                              const nestedItems = (nested.items || []).map((entry) =>
                                entry._key === selectedColumnTarget.columnKey
                                  ? {...entry, backgroundImage: undefined}
                                  : entry,
                              )
                              return {...nested, items: nestedItems}
                            }),
                          }))
                          dispatch({type: 'update', key: selectedBlock._key, changes: {items}})
                          return
                        }
                        updateColumn(selectedBlock._key, selectedColumnTarget.columnKey, {
                          backgroundImage: undefined,
                        })
                      }}
                      onSelect={() => undefined}
                    />
                  </div>
                  {imageUrl(selectedColumnItem?.backgroundImage) ? (
                    <>
                      <div className="editor-group" data-testid="column-overlay">
                        <div className="group-label">單欄圖片疊加色</div>
                        <ColorPickerPanel
                          title="選色器 · 單欄疊加色"
                          value={activeColumnStyle.overlayColor || ''}
                          onChange={(color) => applyStyle({overlayColor: color} as Partial<DisplayStyle>)}
                          onClear={() =>
                            applyStyle({overlayColor: '', overlayOpacity: ''} as Partial<DisplayStyle>)
                          }
                          onActive={() =>
                            setActivePropertyFocus({
                              prop: 'overlayColor',
                              label: '單欄疊加色',
                              scope: 'column',
                              target: selection?.target,
                            })
                          }
                        />
                        {activeColumnStyle.overlayColor ? (
                          <div style={{marginTop: 8}}>
                            <OpacityControl
                              value={activeColumnStyle.overlayOpacity || '50%'}
                              onChange={(opacity) =>
                                applyStyle({overlayOpacity: opacity} as Partial<DisplayStyle>)
                              }
                            />
                          </div>
                        ) : null}
                      </div>
                      <label className="editor-group" data-testid="column-bg-fit">
                        <div className="group-label">背景圖顯示模式</div>
                        <select
                          className="floating-panel-input"
                          value={String(
                            (selectedColumnItem as {backgroundFit?: string} | undefined)?.backgroundFit ||
                              'cover',
                          )}
                          onChange={(event) => {
                            if (!selectedBlock || !selectedColumnTarget) return
                            updateColumn(selectedBlock._key, selectedColumnTarget.columnKey, {
                              backgroundFit: event.currentTarget.value,
                            } as Partial<DesignItem>)
                          }}
                        >
                          <option value="cover">覆蓋填滿 (cover)</option>
                          <option value="contain">完整顯示 (contain)</option>
                        </select>
                      </label>
                      <label className="editor-group" data-testid="column-bg-position">
                        <div className="group-label">背景圖對齊焦點</div>
                        <select
                          className="floating-panel-input"
                          value={String(
                            (selectedColumnItem as {backgroundPosition?: string} | undefined)
                              ?.backgroundPosition || 'center',
                          )}
                          onChange={(event) => {
                            if (!selectedBlock || !selectedColumnTarget) return
                            updateColumn(selectedBlock._key, selectedColumnTarget.columnKey, {
                              backgroundPosition: event.currentTarget.value,
                            } as Partial<DesignItem>)
                          }}
                        >
                          <option value="center">置中</option>
                          <option value="top">靠上</option>
                          <option value="bottom">靠下</option>
                          <option value="left">靠左</option>
                          <option value="right">靠右</option>
                        </select>
                      </label>
                      <label className="editor-group" data-testid="column-min-height">
                        <div className="group-label">
                          單欄最小高度{' '}
                          <span>
                            {Number.isFinite(Number(selectedColumnItem?.minHeight)) &&
                            Number(selectedColumnItem?.minHeight) > 0
                              ? `${Number(selectedColumnItem?.minHeight)}px`
                              : `預設 ${COLUMN_BG_DEFAULT_MIN_HEIGHT}px`}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={80}
                          max={800}
                          step={10}
                          value={
                            Number.isFinite(Number(selectedColumnItem?.minHeight)) &&
                            Number(selectedColumnItem?.minHeight) > 0
                              ? Number(selectedColumnItem?.minHeight)
                              : COLUMN_BG_DEFAULT_MIN_HEIGHT
                          }
                          onChange={(event) => {
                            if (!selectedBlock || !selectedColumnTarget) return
                            updateColumn(selectedBlock._key, selectedColumnTarget.columnKey, {
                              minHeight: Number(event.currentTarget.value),
                            } as Partial<DesignItem>)
                          }}
                        />
                        <input
                          className="floating-panel-input"
                          type="number"
                          min={0}
                          max={1600}
                          placeholder={String(COLUMN_BG_DEFAULT_MIN_HEIGHT)}
                          value={
                            Number.isFinite(Number(selectedColumnItem?.minHeight)) &&
                            Number(selectedColumnItem?.minHeight) > 0
                              ? Number(selectedColumnItem?.minHeight)
                              : ''
                          }
                          onChange={(event) => {
                            if (!selectedBlock || !selectedColumnTarget) return
                            const next = Number(event.currentTarget.value)
                            updateColumn(selectedBlock._key, selectedColumnTarget.columnKey, {
                              minHeight: Number.isFinite(next) && next > 0 ? next : undefined,
                            } as Partial<DesignItem>)
                          }}
                        />
                      </label>
                    </>
                  ) : null}
                  <StructureBoxGeometry
                    style={(activeColumnStyle || {}) as Record<string, string | undefined>}
                    onChange={(patch) => applyStyle(patch as Partial<DisplayStyle>)}
                    padFallback={12}
                    marFallback={0}
                    mode="both"
                  />
                  <label className="editor-group" data-testid="column-vertical-align">
                    <div className="group-label">單欄內容垂直對齊</div>
                    <select
                      className="floating-panel-input"
                      value={String(
                        (selectedColumnItem as {verticalAlign?: string} | undefined)?.verticalAlign ||
                          'start',
                      )}
                      onChange={(event) => {
                        if (!selectedBlock || !selectedColumnTarget) return
                        updateColumn(selectedBlock._key, selectedColumnTarget.columnKey, {
                          verticalAlign: event.currentTarget.value,
                        } as Partial<DesignItem>)
                      }}
                    >
                      <option value="start">靠上</option>
                      <option value="center">置中</option>
                      <option value="end">靠下</option>
                    </select>
                  </label>
                </>
              ) : isElementScope &&
                (Boolean(nestedImage) || Boolean(nestedItemImage) || isStoryOrItemImageTarget || selection?.target === 'image') ? null : isElementScope ? (
                <>
                  {isMediaOverlayTarget ? (
                    <ColorPickerPanel
                      title="選色器 · 圖片疊色"
                      value={activeElementStyle.backgroundColor}
                      onChange={(backgroundColor) => {
                        setActivePropertyFocus({
                          prop: 'backgroundColor',
                          label: '圖片疊色',
                          scope: 'element',
                          target: selection?.target,
                        })
                        applyStyle({backgroundColor})
                      }}
                      onClear={() => applyStyle({backgroundColor: 'transparent', opacity: '0'})}
                      onActive={() =>
                        setActivePropertyFocus({
                          prop: 'backgroundColor',
                          label: '圖片疊色',
                          scope: 'element',
                          target: selection?.target,
                        })
                      }
                    />
                  ) : (
                    <>
                  {textBrick ||
                  Boolean(readDesignButtonKey(selection?.target)) ||
                  Boolean(readCanvasButtonKey(selection?.target)) ||
                  Boolean(nestedButtonRef) ? (
                    <StructureBoxGeometry
                      style={((textBrick ? textBrick.displayStyle : activeElementStyle) || {}) as Record<string, string | undefined>}
                      onChange={(patch) => {
                        if (textBrick) {
                          dispatch({
                            type: 'styleSection',
                            key: textBrick._key,
                            style: patch as Partial<DisplayStyle>,
                          })
                          return
                        }
                        applyStyle(patch as Partial<DisplayStyle> & Record<string, string | undefined>)
                      }}
                      padFallback={textBrick ? 0 : 10}
                      marFallback={0}
                    />
                  ) : null}
                  {readDesignButtonKey(selection?.target) ||
                  readCanvasButtonKey(selection?.target) ||
                  nestedButtonRef ? (
                    <>
                      <div className="editor-group" data-testid="design-button-border">
                        <div className="group-label">按鈕框線</div>
                        <div className="chip-row">
                          <button
                            type="button"
                            className={`chip ${
                              (parseInt(activeElementStyle.borderWidth || '0', 10) || 0) > 0 ? '' : 'active'
                            }`}
                            data-testid="design-button-border-off"
                            onClick={() => applyStyle({borderWidth: '', borderStyle: '', borderColor: ''})}
                          >
                            關閉
                          </button>
                          <button
                            type="button"
                            className={`chip ${
                              (parseInt(activeElementStyle.borderWidth || '0', 10) || 0) > 0 ? 'active' : ''
                            }`}
                            data-testid="design-button-border-on"
                            onClick={() =>
                              applyStyle({
                                borderWidth:
                                  (parseInt(activeElementStyle.borderWidth || '0', 10) || 0) > 0
                                    ? activeElementStyle.borderWidth
                                    : '1px',
                                borderStyle: 'solid',
                                borderColor: activeElementStyle.borderColor || '#1a3c34',
                              })
                            }
                          >
                            開啟
                          </button>
                        </div>
                        {(parseInt(activeElementStyle.borderWidth || '0', 10) || 0) > 0 ? (
                          <>
                            <label className="surface-row">
                              <span>粗細 {parseInt(activeElementStyle.borderWidth || '1', 10) || 1}px</span>
                              <input
                                type="range"
                                min={1}
                                max={8}
                                value={parseInt(activeElementStyle.borderWidth || '1', 10) || 1}
                                data-testid="design-button-border-width"
                                onChange={(event) =>
                                  applyStyle({borderWidth: `${event.target.value}px`, borderStyle: 'solid'})
                                }
                              />
                            </label>
                            <ColorPickerPanel
                              title="選色器 · 按鈕框線"
                              value={activeElementStyle.borderColor}
                              onChange={(borderColor) => applyStyle({borderColor, borderStyle: 'solid'})}
                              onClear={() => applyStyle({borderColor: ''})}
                              onActive={() => setActivePropertyFocus({prop: 'borderColor', label: '按鈕框線色', scope: 'element', target: selection?.target})}
                            />
                          </>
                        ) : null}
                      </div>
                      <label className="editor-group" data-testid="design-button-radius">
                        <div className="group-label">
                          按鈕圓角 <span>{activeElementStyle.borderRadius || '999px'}</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={999}
                          value={Math.min(999, Math.max(0, parseInt(activeElementStyle.borderRadius || '999', 10) || 0))}
                          data-testid="design-button-radius-range"
                          onChange={(event) => applyStyle({borderRadius: `${event.target.value}px`})}
                        />
                      </label>
                    </>
                  ) : null}
                  <ColorPickerPanel
                    title="選色器 · 文字"
                    value={activeElementStyle.textColor}
                    onChange={(textColor) => applyStyle({textColor})}
                    onClear={() => applyStyle({textColor: ''})}
                    onActive={() => setActivePropertyFocus({prop: 'textColor', label: '文字色', scope: 'element', target: selection?.target})}
                  />

                  {textBrick ? (
                    <BlockSurfaceControls
                      style={textBrick.displayStyle || {}}
                      onChange={(patch) => dispatch({type: 'styleSection', key: textBrick._key, style: patch})}
                    />
                  ) : (
                    <ColorPickerPanel
                      title="選色器 · 背景"
                      value={activeElementStyle.backgroundColor}
                      onChange={(backgroundColor) => applyStyle({backgroundColor})}
                      onClear={() => applyStyle({backgroundColor: ''})}
                      onActive={() => setActivePropertyFocus({prop: 'backgroundColor', label: '背景色', scope: 'element', target: selection?.target})}
                    />
                  )}

                  <div className="editor-group">
                    <div className="group-label">
                      字級{' '}
                      <span data-testid="font-size-value">
                        {textBrick
                          ? textBrickManualSize || (textBrickAutoSize ? `${textBrickAutoSize}（結構預設）` : '預設')
                          : activeElementStyle.fontSize || '繼承'}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={100}
                      value={parseInt((textBrick ? textBrickManualSize || textBrickAutoSize : activeElementStyle.fontSize) || '16', 10) || 16}
                      data-testid="font-size-range"
                      onChange={(event) => {
                        const fontSize = `${event.target.value}px`
                        if (textBrick) {
                          dispatch({type: 'styleSection', key: textBrick._key, style: {fontSize}})
                          return
                        }
                        applyStyle({fontSize})
                      }}
                    />
                    <div className="chip-row">
                      {FONT_SIZES.map((size) => (
                        <button
                          key={size}
                          type="button"
                          className={`chip ${(textBrick ? textBrickManualSize || textBrickAutoSize : activeElementStyle.fontSize) === size ? 'active' : ''}`}
                          data-testid={`font-size-${size}`}
                          onClick={() => {
                            if (textBrick) {
                              dispatch({type: 'styleSection', key: textBrick._key, style: {fontSize: size}})
                              return
                            }
                            applyStyle({fontSize: size})
                          }}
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
                      max={20}
                      step={1}
                      value={Math.min(20, Math.max(12, Math.round(parseFloat(activeElementStyle.lineHeight || '1.6') * 10) || 16))}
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
                      value={letterSpacingSliderValue(activeElementStyle.letterSpacing)}
                      data-testid="letter-spacing-range"
                      onChange={(event) =>
                        applyStyle({letterSpacing: letterSpacingFromSlider(Number(event.target.value))})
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
              ) : isButtonGroupBlock(selectedBlock) ? (
                <ButtonGroupSectionPanel
                  block={selectedBlock}
                  style={selectedBlock.displayStyle || {}}
                  onChange={applyStyle}
                  onSelectButton={(target, label) => selectElement(selectedBlock, target, label)}
                />
              ) : selectedBlock._type === 'sectionBlock' ? (
                <>
                  <div className="editor-group" data-testid="section-block-layout-width">
                    <div className="group-label">區塊寬度</div>
                    <div className="align-row">
                      {[
                        {value: 'full', label: '滿版 (Full Width)'},
                        {value: 'content', label: '限制寬度 (Boxed)'},
                      ].map((item) => {
                        const cur =
                          (selectedBlock.appearance as {layoutWidth?: string} | undefined)?.layoutWidth === 'content'
                            ? 'content'
                            : 'full'
                        return (
                          <button
                            key={item.value}
                            type="button"
                            className={`align-btn ${cur === item.value ? 'active' : ''}`}
                            onClick={() => applyAppearance({layoutWidth: item.value})}
                          >
                            {item.label}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                  <div className="editor-group" data-testid="section-block-background-image">
                    <div className="group-label">背景圖片（群組滿版橫幅）</div>
                    <p className="floating-panel-note" style={{marginTop: 0}}>
                      鋪在群組外殼後方；子積木疊在上面。不需調圖片 ALT／寬度％。
                    </p>
                    <ImageUploader
                      label="＋ 選擇背景圖片"
                      image={
                        (selectedBlock.backgroundImage ||
                          (selectedBlock.background ? {url: String(selectedBlock.background)} : undefined)) as
                          | ImageValue
                          | undefined
                      }
                      onUploaded={(image) =>
                        dispatch({
                          type: 'update',
                          key: selectedBlock._key,
                          changes: {backgroundImage: image, background: image.url} as CanvasBlockPatch,
                        })
                      }
                      onClear={() =>
                        dispatch({
                          type: 'update',
                          key: selectedBlock._key,
                          changes: {backgroundImage: undefined, background: undefined} as CanvasBlockPatch,
                        })
                      }
                      onSelect={() => undefined}
                    />
                  </div>
                  {imageUrl(selectedBlock.backgroundImage) ||
                  (typeof selectedBlock.background === 'string' && selectedBlock.background) ? (
                    <>
                      <div className="editor-group" data-testid="section-block-overlay">
                        <div className="group-label">圖片疊加色</div>
                        <ColorPickerPanel
                          title="選色器 · 圖片疊加色"
                          value={selectedBlock.displayStyle?.overlayColor || ''}
                          onChange={(color) => {
                            setActivePropertyFocus({
                              prop: 'overlayColor',
                              label: '圖片疊加色',
                              scope: 'section',
                            })
                            applyStyle({overlayColor: color} as Partial<DisplayStyle>)
                          }}
                          onClear={() =>
                            applyStyle({
                              overlayColor: '',
                              overlayOpacity: '',
                            } as Partial<DisplayStyle>)
                          }
                          onActive={() =>
                            setActivePropertyFocus({
                              prop: 'overlayColor',
                              label: '圖片疊加色',
                              scope: 'section',
                            })
                          }
                        />
                        {selectedBlock.displayStyle?.overlayColor ? (
                          <div style={{marginTop: 8}}>
                            <OpacityControl
                              value={selectedBlock.displayStyle?.overlayOpacity || '50%'}
                              onChange={(opacity) =>
                                applyStyle({overlayOpacity: opacity} as Partial<DisplayStyle>)
                              }
                            />
                          </div>
                        ) : null}
                      </div>
                      <label className="editor-group" data-testid="section-block-bg-fit">
                        <div className="group-label">背景圖顯示模式</div>
                        <select
                          className="floating-panel-input"
                          value={String(selectedBlock.backgroundFit || 'cover')}
                          onChange={(event) =>
                            dispatch({
                              type: 'update',
                              key: selectedBlock._key,
                              changes: {backgroundFit: event.currentTarget.value} as CanvasBlockPatch,
                            })
                          }
                        >
                          <option value="cover">覆蓋填滿 (cover)</option>
                          <option value="contain">完整顯示 (contain)</option>
                        </select>
                      </label>
                    </>
                  ) : null}
                  <div className="editor-group" data-testid="section-block-bg-color">
                    <div className="group-label">背景底色</div>
                    <ColorPickerPanel
                      title="選色器 · 群組背景底色"
                      value={selectedBlock.displayStyle?.backgroundColor || ''}
                      onChange={(backgroundColor) => applyStyle({backgroundColor, surface: 'custom'})}
                      onClear={() => applyStyle({backgroundColor: '', surface: 'custom'})}
                      onActive={() =>
                        setActivePropertyFocus({prop: 'backgroundColor', label: '背景底色', scope: 'section'})
                      }
                    />
                  </div>
                  <label className="editor-group" data-testid="section-block-min-height">
                    <div className="group-label">
                      群組最小高度{' '}
                      <span>
                        {Number.isFinite(Number(selectedBlock.minHeight)) && Number(selectedBlock.minHeight) > 0
                          ? `${Number(selectedBlock.minHeight)}px`
                          : imageUrl(selectedBlock.backgroundImage) ||
                              (typeof selectedBlock.background === 'string' && selectedBlock.background)
                            ? `預設 ${SECTION_BG_DEFAULT_MIN_HEIGHT}px`
                            : '自然高度'}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={80}
                      max={800}
                      step={10}
                      value={
                        Number.isFinite(Number(selectedBlock.minHeight)) && Number(selectedBlock.minHeight) > 0
                          ? Number(selectedBlock.minHeight)
                          : SECTION_BG_DEFAULT_MIN_HEIGHT
                      }
                      onChange={(event) =>
                        dispatch({
                          type: 'update',
                          key: selectedBlock._key,
                          changes: {minHeight: Number(event.currentTarget.value)} as CanvasBlockPatch,
                        })
                      }
                    />
                    <input
                      className="floating-panel-input"
                      type="number"
                      min={0}
                      max={1600}
                      placeholder={String(SECTION_BG_DEFAULT_MIN_HEIGHT)}
                      value={
                        Number.isFinite(Number(selectedBlock.minHeight)) && Number(selectedBlock.minHeight) > 0
                          ? Number(selectedBlock.minHeight)
                          : ''
                      }
                      onChange={(event) => {
                        const next = Number(event.currentTarget.value)
                        dispatch({
                          type: 'update',
                          key: selectedBlock._key,
                          changes: {
                            minHeight: Number.isFinite(next) && next > 0 ? next : undefined,
                          } as CanvasBlockPatch,
                        })
                      }}
                    />
                  </label>
                  <StructureBoxGeometry
                    style={(selectedBlock.displayStyle || {}) as Record<string, string | undefined>}
                    onChange={(patch) => applyStyle(patch as Partial<DisplayStyle>)}
                    padFallback={48}
                    marFallback={0}
                    mode="both"
                  />
                </>
              ) : selectedBlock._type === 'canvasColumns' ? (
                <>
                  <CanvasColumnsGridControls
                    block={selectedBlock}
                    columns={selectedCanvasColumns as Array<Record<string, unknown>>}
                    onChange={(changes) =>
                      dispatch({type: 'update', key: selectedBlock._key, changes: changes as CanvasBlockPatch})
                    }
                    createKey={createKey}
                  />
                  <label className="editor-group" data-testid="canvas-columns-count-style">
                    <div className="group-label">欄數</div>
                    <input
                      className="floating-panel-input"
                      type="number"
                      min={1}
                      max={6}
                      value={selectedCanvasColumns.length || Number(selectedBlock.columnCount) || ''}
                      data-testid="columns-count-style-input"
                      onChange={(event) => {
                        const next = Number(event.currentTarget.value)
                        if (!Number.isFinite(next) || next < 1) return
                        dispatch({
                          type: 'update',
                          key: selectedBlock._key,
                          changes: canvasColumnsFromCount(
                            next,
                            createKey,
                            selectedCanvasColumns,
                          ) as CanvasBlockPatch,
                        })
                      }}
                    />
                  </label>
                  {selectedCanvasColumns.length > 1 ? (
                    <div className="editor-group" data-testid="canvas-column-width-controls">
                      <div className="group-label">欄位比例</div>
                      {selectedCanvasColumns.map((column, index) => (
                        <label key={String(column._key || index)} className="column-ratio-row">
                          <span>欄 {index + 1}</span>
                          <input
                            type="range"
                            min={10}
                            max={100 - 10 * (selectedCanvasColumns.length - 1)}
                            value={Math.round(Number(column.widthPercent) || 100 / selectedCanvasColumns.length)}
                            data-testid={`canvas-column-width-${index}`}
                            onChange={(event) =>
                              updateCanvasColumnWidth(
                                selectedBlock._key,
                                index,
                                Number(event.currentTarget.value),
                              )
                            }
                          />
                          <span>
                            {Math.round(Number(column.widthPercent) || 100 / selectedCanvasColumns.length)}%
                          </span>
                        </label>
                      ))}
                    </div>
                  ) : null}
                  <label className="editor-group" data-testid="canvas-columns-gap">
                    <div className="group-label">
                      欄間距 Gap{' '}
                      <span>
                        {Number.isFinite(Number((selectedBlock as {columnGap?: number | null}).columnGap)) &&
                        (selectedBlock as {columnGap?: number | null}).columnGap != null
                          ? `${Number((selectedBlock as {columnGap?: number}).columnGap)}px`
                          : `${LAYOUT_DEFAULTS.columnGap}px（預設）`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={64}
                      value={
                        (selectedBlock as {columnGap?: number | null}).columnGap != null &&
                        Number.isFinite(Number((selectedBlock as {columnGap?: number}).columnGap))
                          ? Number((selectedBlock as {columnGap?: number}).columnGap)
                          : LAYOUT_DEFAULTS.columnGap
                      }
                      onChange={(event) =>
                        dispatch({
                          type: 'update',
                          key: selectedBlock._key,
                          changes: {columnGap: Number(event.currentTarget.value)} as CanvasBlockPatch,
                        })
                      }
                    />
                  </label>
                  <label className="editor-group" data-testid="canvas-columns-align">
                    <div className="group-label">垂直對齊</div>
                    <select
                      className="floating-panel-input"
                      value={String((selectedBlock as {columnAlign?: string}).columnAlign || 'start')}
                      onChange={(event) =>
                        dispatch({
                          type: 'update',
                          key: selectedBlock._key,
                          changes: {columnAlign: event.currentTarget.value} as CanvasBlockPatch,
                        })
                      }
                    >
                      <option value="start">頂部</option>
                      <option value="center">置中</option>
                      <option value="end">底部</option>
                      <option value="stretch">拉伸</option>
                    </select>
                  </label>
                  <StructureBoxGeometry
                    style={(selectedBlock.displayStyle || {}) as Record<string, string | undefined>}
                    onChange={(patch) => applyStyle(patch as Partial<DisplayStyle>)}
                    padFallback={0}
                    marFallback={0}
                    mode="both"
                  />
                </>
              ) : (
                <>
                  <BlockSurfaceControls
                    style={selectedBlock.displayStyle || {}}
                    onChange={(patch) => applyStyle(patch as Partial<DisplayStyle>)}
                  />
                  {selectedDesignRatios.length > 0 ? (
                    <div className="editor-group" data-testid="column-ratio-controls">
                      <div className="group-label">欄位寬度</div>
                      {columnRatiosToPercents(selectedDesignRatios).map((pct, index, all) => (
                        <label key={`ratio-${index}`} className="column-ratio-row">
                          <span>欄 {index + 1}</span>
                          <input
                            type="range"
                            min={COLUMN_MIN_PERCENT}
                            max={100 - COLUMN_MIN_PERCENT * (all.length - 1)}
                            step={1}
                            value={Math.round(pct)}
                            disabled={all.length < 2}
                            data-testid={`column-ratio-${index}`}
                            onChange={(event) =>
                              updateColumnRatios(
                                selectedBlock._key,
                                redistributeColumnPercents(
                                  selectedDesignRatios,
                                  index,
                                  Number(event.target.value),
                                ),
                              )
                            }
                          />
                          <span>{Math.round(pct)}%</span>
                        </label>
                      ))}
                    </div>
                  ) : null}
                  {isShellContainerBlock(selectedBlock) ? (
                    <p className="floating-panel-note" data-testid="shell-container-style-hint">
                      外殼容器不提供文字字級／字重／行高／字距；請點選內部文字或圖片積木再調。
                    </p>
                  ) : (
                    <TextStyleControls
                      style={selectedBlock.displayStyle || {}}
                      onChange={applyStyle}
                      onActiveField={(prop, label) =>
                        setActivePropertyFocus({prop, label, scope: 'section'})
                      }
                    />
                  )}
                  {(imageUrl(selectedBlock.backgroundImage) ||
                    (typeof selectedBlock.background === 'string' && selectedBlock.background)) &&
                  isShellContainerBlock(selectedBlock) ? (
                    <div className="editor-group" data-testid="shell-container-overlay">
                      <div className="group-label">圖片疊加色</div>
                      <ColorPickerPanel
                        title="選色器 · 圖片疊加色"
                        value={selectedBlock.displayStyle?.overlayColor || ''}
                        onChange={(color) => applyStyle({overlayColor: color} as Partial<DisplayStyle>)}
                        onClear={() =>
                          applyStyle({overlayColor: '', overlayOpacity: ''} as Partial<DisplayStyle>)
                        }
                        onActive={() =>
                          setActivePropertyFocus({
                            prop: 'overlayColor',
                            label: '圖片疊加色',
                            scope: 'section',
                          })
                        }
                      />
                      {selectedBlock.displayStyle?.overlayColor ? (
                        <div style={{marginTop: 8}}>
                          <OpacityControl
                            value={selectedBlock.displayStyle?.overlayOpacity || '50%'}
                            onChange={(opacity) =>
                              applyStyle({overlayOpacity: opacity} as Partial<DisplayStyle>)
                            }
                          />
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                  <StructureBoxGeometry
                    style={(selectedBlock.displayStyle || {}) as Record<string, string | undefined>}
                    onChange={(patch) => applyStyle(patch as Partial<DisplayStyle>)}
                    padFallback={48}
                    marFallback={0}
                  />
                </>
              )}

              {isStoryOrItemImageTarget ||
              isColumnShell ||
              isShellContainerBlock(selectedBlock) ||
              selectedBlock._type === 'sectionBlock' ||
              selectedBlock._type === 'canvasColumns' ? null : (
                <OpacityControl
                  value={activeEditingStyle.opacity}
                  onChange={(opacity) => {
                    if (isMediaOverlayTarget) {
                      setActivePropertyFocus({
                        prop: 'opacity',
                        label: '圖片疊色',
                        scope: 'element',
                        target: selection?.target,
                      })
                    }
                    applyStyle({opacity})
                  }}
                />
              )}

                </>
              ) : (
                <div className="empty-paper">請在畫布點選標題、段落或區塊</div>
              )}
            </div>
          ) : null}
        </aside>
      </div>
    </div>
    </ExtraImagesProvider>
    </ProductPacksProvider>
    </BlockToolbarProvider>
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
