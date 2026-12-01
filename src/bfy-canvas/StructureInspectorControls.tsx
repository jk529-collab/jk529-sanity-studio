/**
 * Structure 畫布右欄：對齊 site-visual-editor 的 BlockGeometry／ImageControl。
 * - 內外距預設「合併」單滑桿，點「分開調整」才展開四向
 * - 圖片：媒體庫／上傳分開；大小％、比例、形狀、Hover 即時 patch
 */
import {type ChangeEvent, type MouseEvent as ReactMouseEvent, type SyntheticEvent, useEffect, useRef, useState} from 'react'
import {createPortal} from 'react-dom'
import {useClient} from 'sanity'
import {MULTI_SELECT_HINT, multiSelectGesture, splitPicked, useExtraImagesSink, type PickedImage} from './image-multi-select'
import {
  CONTENT_WIDTH_DEFAULT,
  CONTENT_WIDTH_MAX,
  CONTENT_WIDTH_MIN,
  LAYOUT_WIDTH_OPTIONS,
  WIDE_WIDTH_DEFAULT,
  clampWidthPx,
  isLayoutWidthToken,
} from '../lib/text-appearance'
import {
  IMAGE_ASPECT_OPTIONS,
  IMAGE_HOVER_OPTIONS,
  IMAGE_RADIUS_MAX,
  IMAGE_RADIUS_MIN,
  IMAGE_WIDTH_MAX,
  IMAGE_WIDTH_MIN,
} from '../components/canvas-inspector/ImageControl'

export type StructureImageValue = {
  _type?: 'image'
  asset?: {_type?: 'reference'; _ref?: string}
  alt?: string
  url?: string
}

function imageUrl(image?: StructureImageValue | null) {
  if (!image) return ''
  if (typeof image.url === 'string' && image.url) return image.url
  const ref = image.asset?._ref
  if (!ref || !ref.startsWith('image-')) return ''
  const parts = ref.slice('image-'.length).split('-')
  const format = parts.pop()
  if (!format || !parts.length) return ''
  return `https://cdn.sanity.io/images/8ijwrpxr/production/${parts.join('-')}.${format}`
}

/** 由 https? URL 組成圖片值（不經上傳；前台／畫布讀 url 欄即可顯示） */
export function imageFromUrl(raw: string): StructureImageValue | null {
  const trimmed = String(raw || '').trim()
  if (!trimmed) return null
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return null
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
  const leaf = decodeURIComponent(parsed.pathname.split('/').filter(Boolean).pop() || '')
  const alt = leaf.replace(/\.[^.]+$/, '') || ''
  return {_type: 'image', url: parsed.toString(), alt}
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, Math.round(n)))
}

function readPx(raw: unknown, fallback = 0): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw
  const n = parseInt(String(raw ?? ''), 10)
  return Number.isFinite(n) ? n : fallback
}

type BoxStyle = Record<string, string | undefined>

type BoxSpacingProps = {
  style: BoxStyle
  onChange: (patch: BoxStyle) => void
  /** 預設合併；有四向值時自動分開 */
  padFallback?: number
  marFallback?: number
}

const PAD_SIDES = [
  {key: 'paddingTop', label: '上'},
  {key: 'paddingRight', label: '右'},
  {key: 'paddingBottom', label: '下'},
  {key: 'paddingLeft', label: '左'},
] as const

const MAR_SIDES = [
  {key: 'marginTop', label: '上'},
  {key: 'marginRight', label: '右'},
  {key: 'marginBottom', label: '下'},
  {key: 'marginLeft', label: '左'},
] as const

function SideBox({
  label,
  unifiedKey,
  sides,
  style,
  onChange,
  fallback,
}: {
  label: string
  unifiedKey: 'padding' | 'margin'
  sides: readonly {key: string; label: string}[]
  style: BoxStyle
  onChange: (patch: BoxStyle) => void
  fallback: number
}) {
  const hasSides = sides.some((s) => style[s.key] != null && String(style[s.key]).trim() !== '')
  const [split, setSplit] = useState(hasSides)
  useEffect(() => {
    if (hasSides) setSplit(true)
  }, [hasSides])

  const unified = readPx(style[unifiedKey], fallback)

  return (
    <div className="editor-group" data-testid={`box-${unifiedKey}`}>
      <div className="align-row" style={{justifyContent: 'space-between', marginBottom: 6}}>
        <div className="group-label" style={{margin: 0}}>
          {label}
          {!split ? `（${unified}px）` : '（分開）'}
        </div>
        <button
          type="button"
          className={`align-btn ${split ? 'active' : ''}`}
          data-testid={`${unifiedKey}-split-toggle`}
          onClick={() => {
            const next = !split
            setSplit(next)
            if (next) {
              const seed = unified
              const patch: BoxStyle = {[unifiedKey]: undefined}
              for (const side of sides) {
                const current = style[side.key]
                patch[side.key] =
                  current != null && String(current).trim() !== '' ? String(current) : `${seed}px`
              }
              onChange(patch)
            } else {
              const patch: BoxStyle = {[unifiedKey]: `${unified}px`}
              for (const side of sides) patch[side.key] = undefined
              onChange(patch)
            }
          }}
        >
          {split ? '🌐 合併調整' : '🌐 分開調整'}
        </button>
      </div>
      {!split ? (
        <input
          type="range"
          min={0}
          max={160}
          value={unified}
          data-testid={`${unifiedKey}-unified-range`}
          onChange={(event) => {
            const patch: BoxStyle = {[unifiedKey]: `${event.target.value}px`}
            for (const side of sides) patch[side.key] = undefined
            onChange(patch)
          }}
        />
      ) : (
        <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8}}>
          {sides.map((side) => {
            const v = readPx(style[side.key], unified)
            return (
              <label key={side.key} className="column-ratio-row" style={{display: 'grid', gap: 4}}>
                <span>
                  {side.label}（{v}px）
                </span>
                <input
                  type="range"
                  min={0}
                  max={160}
                  value={v}
                  onChange={(event) => {
                    const patch: BoxStyle = {
                      [unifiedKey]: undefined,
                      [side.key]: `${event.target.value}px`,
                    }
                    if (style[unifiedKey]) {
                      const seed = readPx(style[unifiedKey], fallback)
                      for (const other of sides) {
                        if (other.key === side.key) continue
                        if (style[other.key] == null || String(style[other.key]).trim() === '') {
                          patch[other.key] = `${seed}px`
                        }
                      }
                    }
                    onChange(patch)
                  }}
                />
              </label>
            )
          })}
        </div>
      )}
    </div>
  )
}

/** 右欄頁面：整頁內文寬度。0 代表全寬，null 代表維持前台預設。 */
export function StructurePageContentWidth({
  contentWidth,
  onChange,
}: {
  contentWidth?: number | null
  onChange: (next: number | null) => void
}) {
  const stored = typeof contentWidth === 'number' && Number.isFinite(contentWidth) ? contentWidth : null
  const mode = stored == null ? 'default' : stored <= 0 ? 'full' : 'custom'
  const px = mode === 'custom' ? clampWidthPx(stored, CONTENT_WIDTH_DEFAULT) : CONTENT_WIDTH_DEFAULT
  return (
    <div data-testid="page-content-width">
      <div className="group-label">頁面內容寬度</div>
      <div className="align-row" style={{marginBottom: 8}}>
        {(
          [
            ['default', '預設'],
            ['custom', '指定寬度'],
            ['full', '全寬'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={`align-btn ${mode === value ? 'active' : ''}`}
            data-testid={`page-content-width-${value}`}
            onClick={() => onChange(value === 'default' ? null : value === 'full' ? 0 : px)}
          >
            {label}
          </button>
        ))}
      </div>
      {mode === 'custom' ? (
        <label className="editor-group">
          <div className="group-label">
            寬度（px） <span>{px}</span>
          </div>
          <input
            type="range"
            min={CONTENT_WIDTH_MIN}
            max={CONTENT_WIDTH_MAX}
            data-testid="page-content-width-range"
            value={px}
            onChange={(event) => onChange(Number(event.target.value))}
          />
        </label>
      ) : null}
    </div>
  )
}

/** 右欄區塊：這一段要跟整頁不一樣時才調。 */
export function StructureContentWidth({
  appearance,
  onChange,
}: {
  appearance?: Record<string, unknown>
  onChange: (patch: Record<string, string | number>) => void
}) {
  const layoutWidth = isLayoutWidthToken(appearance?.layoutWidth) ? appearance.layoutWidth : ''
  return (
    <div data-testid="structure-content-width">
      <div className="group-label">個別內容寬度</div>
      <div className="align-row" style={{marginBottom: 8}}>
        <button
          type="button"
          className={`align-btn ${layoutWidth === '' ? 'active' : ''}`}
          data-testid="content-width-mode-inherit"
          onClick={() => onChange({layoutWidth: ''})}
        >
          跟著頁面
        </button>
        {LAYOUT_WIDTH_OPTIONS.map((item) => (
          <button
            key={item.value}
            type="button"
            className={`align-btn ${layoutWidth === item.value ? 'active' : ''}`}
            data-testid={`content-width-mode-${item.value}`}
            onClick={() => {
              const patch: Record<string, string | number> = {layoutWidth: item.value}
              // 僅在該模式需要且文件尚未設定時才帶入預設 px；全寬不灌 content／wide
              if (item.value === 'content' && appearance?.contentWidth == null) {
                patch.contentWidth = CONTENT_WIDTH_DEFAULT
              }
              if (item.value === 'wide' && appearance?.wideWidth == null) {
                patch.wideWidth = WIDE_WIDTH_DEFAULT
              }
              onChange(patch)
            }}
          >
            {item.value === 'content' ? '內容寬' : item.value === 'wide' ? '寬幅' : '全寬'}
          </button>
        ))}
      </div>
      {layoutWidth && layoutWidth !== 'full' ? (
        <label className="editor-group">
          <div className="group-label">
            {layoutWidth === 'wide' ? '寬幅寬度' : '內容寬度'}（px）{' '}
            <span>
              {clampWidthPx(
                layoutWidth === 'wide' ? appearance?.wideWidth : appearance?.contentWidth,
                layoutWidth === 'wide' ? WIDE_WIDTH_DEFAULT : CONTENT_WIDTH_DEFAULT,
              )}
            </span>
          </div>
          <input
            type="range"
            min={CONTENT_WIDTH_MIN}
            max={CONTENT_WIDTH_MAX}
            data-testid="content-width-range"
            value={clampWidthPx(
              layoutWidth === 'wide' ? appearance?.wideWidth : appearance?.contentWidth,
              layoutWidth === 'wide' ? WIDE_WIDTH_DEFAULT : CONTENT_WIDTH_DEFAULT,
            )}
            onChange={(event) =>
              onChange({
                [layoutWidth === 'wide' ? 'wideWidth' : 'contentWidth']: Number(event.target.value),
              })
            }
          />
        </label>
      ) : null}
    </div>
  )
}

/** 區塊幾何：版心寬＋內外距（預設收合合併） */
export function StructureBoxGeometry({
  style,
  onChange,
  appearance,
  onAppearanceChange,
  padFallback = 48,
  marFallback = 0,
  mode = 'both',
}: BoxSpacingProps & {
  appearance?: Record<string, unknown>
  onAppearanceChange?: (key: string, value: string | number) => void
  /** both＝內外距；margin／padding＝只顯示該側（按鈕組整組外距用 margin） */
  mode?: 'both' | 'margin' | 'padding'
}) {
  return (
    <div data-testid="structure-box-geometry">
      {onAppearanceChange ? (
        <StructureContentWidth
          appearance={appearance}
          onChange={(patch) => {
            for (const [key, value] of Object.entries(patch)) onAppearanceChange(key, value)
          }}
        />
      ) : null}

      {mode === 'both' || mode === 'padding' ? (
        <SideBox
          label="內距 Padding"
          unifiedKey="padding"
          sides={PAD_SIDES}
          style={style}
          onChange={onChange}
          fallback={padFallback}
        />
      ) : null}
      {mode === 'both' || mode === 'margin' ? (
        <SideBox
          label={mode === 'margin' ? '整組外距 Margin' : '外距 Margin'}
          unifiedKey="margin"
          sides={MAR_SIDES}
          style={style}
          onChange={onChange}
          fallback={marFallback}
        />
      ) : null}
    </div>
  )
}

type AssetRow = {_id: string; url?: string; originalFilename?: string}

export function MediaLibraryModal({
  open,
  onClose,
  onPick,
  multi = false,
  onPickMany,
  allowUpload = false,
}: {
  open: boolean
  onClose: () => void
  onPick: (image: StructureImageValue) => void
  /** 同一個彈窗也可從電腦上傳（上傳完即選用該圖） */
  allowUpload?: boolean
  /** 圖庫模式：單擊即切換勾選，按「加入」一次寫入 */
  multi?: boolean
  /** 提供時（任何欄位）：按住 Ctrl／⌘ 點選可多選，Shift 可連續選取 */
  onPickMany?: (images: StructureImageValue[]) => void
}) {
  const client = useClient({apiVersion: '2024-06-01'})
  // 只在開啟時讀取一次：client 物件若在重新渲染時換新，不可重設已勾選的圖片（否則「加入」永遠停用）
  const clientRef = useRef(client)
  clientRef.current = client
  const [rows, setRows] = useState<AssetRow[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [urlDraft, setUrlDraft] = useState('')
  const lastIndexRef = useRef<number | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)
  const canMulti = multi || Boolean(onPickMany)

  const applyUrl = () => {
    const image = imageFromUrl(urlDraft)
    if (!image) {
      setError('請貼上有效的 http(s) 圖片網址')
      return
    }
    setError('')
    setUrlDraft('')
    onClose()
    onPick(image)
  }

  const uploadFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const all = Array.from(event.currentTarget.files || [])
    event.currentTarget.value = ''
    // 有多選去處（圖庫等）時可一次上傳多張，否則只取第 1 張
    const files = onPickMany ? all : all.slice(0, 1)
    if (!files.length) return
    setBusy(true)
    setError('')
    const uploaded: StructureImageValue[] = []
    try {
      for (const file of files) {
        const asset = await clientRef.current.assets.upload('image', file, {filename: file.name})
        uploaded.push({
          _type: 'image',
          asset: {_type: 'reference', _ref: asset._id},
          url: asset.url,
          alt: file.name.replace(/\.[^.]+$/, ''),
        })
      }
    } catch (err) {
      setError((err as Error)?.message || '上傳失敗')
    } finally {
      setBusy(false)
    }
    // 中途失敗時，已上傳成功的仍然加入
    if (!uploaded.length) return
    onClose()
    if (onPickMany && (multi || uploaded.length > 1)) onPickMany(uploaded)
    else onPick(uploaded[0])
  }

  useEffect(() => {
    if (!open) return
    let cancelled = false
    setBusy(true)
    setError('')
    setSelected([])
    setUrlDraft('')
    lastIndexRef.current = null
    clientRef.current
      .fetch<AssetRow[]>(
        `*[_type == "sanity.imageAsset"]|order(_updatedAt desc)[0...48]{_id,url,originalFilename}`,
      )
      .then((list) => {
        if (!cancelled) setRows(Array.isArray(list) ? list : [])
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err?.message || '無法讀取媒體庫')
      })
      .finally(() => {
        if (!cancelled) setBusy(false)
      })
    return () => {
      cancelled = true
    }
  }, [open])

  const toImage = (row: AssetRow): StructureImageValue => ({
    _type: 'image',
    asset: {_type: 'reference', _ref: row._id},
    url: row.url,
    alt: row.originalFilename?.replace(/\.[^.]+$/, '') || '',
  })

  const commitMany = () => {
    // 依點選順序加入
    const byId = new Map(rows.map((row) => [row._id, row]))
    const picked = selected.map((id) => byId.get(id)).filter((row): row is AssetRow => Boolean(row)).map(toImage)
    onClose()
    if (!picked.length) return
    if (onPickMany) onPickMany(picked)
    else onPick(picked[0])
  }

  const onTileClick = (event: ReactMouseEvent, row: AssetRow, index: number) => {
    const gesture = canMulti ? multiSelectGesture(event) : null
    if (!multi && !gesture && !selected.length) {
      onPick(toImage(row))
      onClose()
      return
    }
    if (gesture === 'range' && lastIndexRef.current != null) {
      const [from, to] = lastIndexRef.current < index ? [lastIndexRef.current, index] : [index, lastIndexRef.current]
      const ids = rows.slice(from, to + 1).map((item) => item._id)
      setSelected((prev) => [...prev, ...ids.filter((id) => !prev.includes(id))])
    } else {
      setSelected((prev) => (prev.includes(row._id) ? prev.filter((id) => id !== row._id) : [...prev, row._id]))
    }
    lastIndexRef.current = index
  }

  // 開啟時焦點可能仍在畫布圖片上，Esc 要在任何焦點下都能關閉
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  useEffect(() => {
    if (!open) return undefined
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      onCloseRef.current()
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [open])

  if (!open) return null
  // 畫布積木的 mousedown／click 會搶焦點或改選取，彈窗事件一律在此截斷
  const isolate = (event: SyntheticEvent) => event.stopPropagation()
  const modal = (
    <div
      className="media-library-modal"
      data-testid="media-library-modal"
      data-multi={canMulti ? 'true' : 'false'}
      onMouseDown={(event) => {
        event.stopPropagation()
        // Shift／Ctrl 點選時不要反白文字
        if (event.shiftKey || event.ctrlKey || event.metaKey) event.preventDefault()
      }}
      onPointerDown={isolate}
      onKeyDown={(event) => {
        event.stopPropagation()
        if (event.key === 'Enter' && selected.length) commitMany()
      }}
      onClick={(event) => {
        event.stopPropagation()
        onClose()
      }}
    >
      <div className="media-library-dialog" onClick={(event) => event.stopPropagation()}>
        <div className="media-library-head">
          <strong>{canMulti ? '媒體庫（可多選）' : '媒體庫'}</strong>
          <div className="media-library-actions">
            {canMulti && (multi || selected.length) ? (
              <button
                type="button"
                className="align-btn active"
                disabled={!selected.length}
                data-testid="media-library-add-many"
                onClick={(event) => {
                  event.stopPropagation()
                  commitMany()
                }}
              >
                加入 {selected.length || ''} 張
              </button>
            ) : null}
            {allowUpload ? (
              <>
                <button
                  type="button"
                  className="align-btn active"
                  data-testid="media-library-upload"
                  disabled={busy}
                  onClick={() => fileRef.current?.click()}
                >
                  從電腦上傳
                </button>
                <input ref={fileRef} type="file" accept="image/*" hidden multiple={Boolean(onPickMany)} onChange={uploadFile} />
              </>
            ) : null}
            <button type="button" className="align-btn" onClick={onClose}>
              關閉
            </button>
          </div>
        </div>
        {canMulti ? (
          <div className="media-library-hint" data-testid="media-library-hint">
            {multi ? '點選一張或多張圖片，再按「加入」；Shift 可連續選取' : MULTI_SELECT_HINT}
            {selected.length ? `；已選 ${selected.length} 張` : ''}
          </div>
        ) : null}
        <div className="media-library-url" data-testid="media-library-url">
          <input
            type="url"
            className="floating-panel-input"
            data-testid="media-library-url-input"
            placeholder="https://… 圖片網址"
            value={urlDraft}
            onChange={(event) => setUrlDraft(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                applyUrl()
              }
            }}
          />
          <button type="button" className="align-btn active" data-testid="media-library-url-apply" onClick={applyUrl}>
            由 URL 加圖
          </button>
        </div>
        {busy ? <div className="floating-panel-note">載入中…</div> : null}
        {error ? <div className="media-error">{error}</div> : null}
        <div className="media-library-grid">
          {rows.map((row, index) => {
            const order = selected.indexOf(row._id)
            return (
              <button
                key={row._id}
                type="button"
                className={`media-library-tile${order >= 0 ? ' is-selected' : ''}`}
                data-testid="media-library-tile"
                aria-pressed={order >= 0}
                onClick={(event) => onTileClick(event, row, index)}
              >
                {row.url ? (
                  <img src={row.url} alt={row.originalFilename || ''} className="media-library-thumb" />
                ) : (
                  <span className="media-library-name">{row.originalFilename || row._id}</span>
                )}
                {order >= 0 ? <span className="media-library-badge">{order + 1}</span> : null}
              </button>
            )
          })}
        </div>
        {!busy && !rows.length ? <div className="floating-panel-note">媒體庫尚無圖片，請先「上傳」。</div> : null}
      </div>
    </div>
  )
  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal
}

export type StructureImageFields = {
  image?: StructureImageValue | null
  alt?: string
  imageWidthPercent?: number
  imageHeight?: number
  aspectRatio?: string
  borderRadius?: string | number
  hoverEffect?: string
}

type StructureImageControlProps = {
  label: string
  value: StructureImageFields
  onChange: (patch: StructureImageFields) => void
  /** 證言頭像：預設較小寬度％（相對卡片） */
  defaultWidthPercent?: number
  avatarMode?: boolean
  /** 多選時第 2 張起的去處（例如圖庫列 → 追加到同一圖庫）；未提供則交給所屬積木 */
  onExtraImages?: (images: PickedImage[]) => void
}

/** 完整圖片控制（媒體庫／上傳分開＋大小／比例／形狀／Hover） */
export function StructureImageControl({
  label,
  value,
  onChange,
  defaultWidthPercent = 100,
  avatarMode = false,
  onExtraImages,
}: StructureImageControlProps) {
  const client = useClient({apiVersion: '2024-06-01'})
  const extraSink = useExtraImagesSink(onExtraImages)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [libraryOpen, setLibraryOpen] = useState(false)
  const [urlDraft, setUrlDraft] = useState('')
  const src = imageUrl(value.image)
  const widthPct = clamp(
    Number(value.imageWidthPercent) || defaultWidthPercent,
    IMAGE_WIDTH_MIN,
    IMAGE_WIDTH_MAX,
  )
  const aspect = String(value.aspectRatio || (avatarMode ? '1 / 1' : 'auto'))
  const radiusRaw = String(value.borderRadius ?? (avatarMode ? '999' : '0'))
  // 只有明確選「圓形」（borderRadius=999）才算圓；勿把一般 1:1 裁切誤判成圓形
  const isCircle = radiusRaw === '999'
  const radiusPx =
    radiusRaw === '999' ? IMAGE_RADIUS_MAX : clamp(Number(radiusRaw) || 0, IMAGE_RADIUS_MIN, IMAGE_RADIUS_MAX)
  const hover = String(value.hoverEffect || 'none')

  /** 換圖只寫 image／alt；寬度％、圓角、比例若使用者已調過才保留，未設定不拿預設值灌進文件 */
  const applyImage = (image: StructureImageValue) => {
    const patch: StructureImageFields = {
      image,
      alt: value.alt || image.alt || '',
    }
    if (value.imageWidthPercent != null && Number.isFinite(Number(value.imageWidthPercent))) {
      patch.imageWidthPercent = Number(value.imageWidthPercent)
    }
    if (value.borderRadius != null && String(value.borderRadius) !== '') {
      patch.borderRadius = value.borderRadius
    }
    if (value.aspectRatio != null && String(value.aspectRatio) !== '') {
      patch.aspectRatio = value.aspectRatio
    }
    if (value.hoverEffect != null && String(value.hoverEffect) !== '') {
      patch.hoverEffect = value.hoverEffect
    }
    if (value.imageHeight != null && Number.isFinite(Number(value.imageHeight))) {
      patch.imageHeight = Number(value.imageHeight)
    }
    onChange(patch)
  }

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || [])
    event.target.value = ''
    if (!files.length) return
    setBusy(true)
    setError('')
    const uploaded: StructureImageValue[] = []
    try {
      for (const file of extraSink ? files : files.slice(0, 1)) {
        const asset = await client.assets.upload('image', file, {filename: file.name})
        uploaded.push({
          _type: 'image',
          asset: {_type: 'reference', _ref: asset._id},
          url: asset.url,
          alt: file.name.replace(/\.[^.]+$/, ''),
        })
      }
    } catch (err: any) {
      setError(err?.message || '上傳失敗')
    } finally {
      setBusy(false)
    }
    splitPicked(uploaded as PickedImage[], (image) => applyImage(image as StructureImageValue), extraSink)
  }

  return (
    <div className="editor-group structure-image-control" data-testid="structure-image-control" onClick={(e) => e.stopPropagation()}>
      <div className="group-label">{label}</div>
      {src ? (
        <img
          className="structure-image-thumb"
          src={src}
          alt={value.alt || label}
          style={{
            display: 'block',
            width: `${widthPct}%`,
            maxWidth: '100%',
            height: 'auto',
            objectFit: 'cover',
            borderRadius: isCircle ? 9999 : radiusPx,
            aspectRatio: aspect && aspect !== 'auto' ? aspect : undefined,
            marginBottom: 8,
          }}
        />
      ) : (
        <div className="media-empty" style={{minHeight: 72}}>
          尚未選擇圖片 — 請上傳
        </div>
      )}
      <div className="align-row" style={{marginTop: 8, flexWrap: 'wrap'}}>
        <button type="button" className="align-btn active" disabled={busy} onClick={() => setLibraryOpen(true)}>
          媒體庫
        </button>
        <label className={`align-btn ${busy ? '' : 'active'}`} style={{cursor: busy ? 'wait' : 'pointer'}}>
          {busy ? '上傳中…' : '上傳'}
          <input type="file" accept="image/*" hidden multiple={Boolean(extraSink)} disabled={busy} onChange={onFile} />
        </label>
        {src ? (
          <button
            type="button"
            className="align-btn"
            onClick={() => onChange({image: undefined, alt: value.alt})}
          >
            清除
          </button>
        ) : null}
      </div>
      <div className="media-library-url" data-testid="structure-image-url" style={{marginTop: 8}}>
        <input
          type="url"
          className="floating-panel-input"
          data-testid="structure-image-url-input"
          placeholder="https://… 圖片網址"
          value={urlDraft}
          disabled={busy}
          onChange={(event) => setUrlDraft(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return
            event.preventDefault()
            const image = imageFromUrl(urlDraft)
            if (!image) {
              setError('請貼上有效的 http(s) 圖片網址')
              return
            }
            setError('')
            setUrlDraft('')
            applyImage(image)
          }}
        />
        <button
          type="button"
          className="align-btn active"
          data-testid="structure-image-url-apply"
          disabled={busy}
          onClick={() => {
            const image = imageFromUrl(urlDraft)
            if (!image) {
              setError('請貼上有效的 http(s) 圖片網址')
              return
            }
            setError('')
            setUrlDraft('')
            applyImage(image)
          }}
        >
          由 URL 加圖
        </button>
      </div>
      {error ? <div className="media-error">{error}</div> : null}

      <label className="editor-group">
        <div className="group-label">圖片 ALT</div>
        <input
          type="text"
          className="floating-panel-input"
          data-testid="structure-image-alt"
          value={String(value.alt || value.image?.alt || '')}
          placeholder="描述這張圖片"
          onChange={(event) => {
            const alt = event.currentTarget.value
            onChange({
              alt,
              ...(value.image ? {image: {...value.image, alt}} : {}),
            })
          }}
        />
      </label>

      <div className="group-label" style={{marginTop: 8}}>
        A. 編輯該圖片
      </div>
      <label className="editor-group">
        <div className="group-label">
          調整大小（{widthPct}%）
        </div>
        <div style={{display: 'grid', gridTemplateColumns: '1fr 64px', gap: 8, alignItems: 'center'}}>
          <input
            type="range"
            min={IMAGE_WIDTH_MIN}
            max={IMAGE_WIDTH_MAX}
            value={widthPct}
            data-testid="structure-image-width"
            onChange={(event) =>
              onChange({imageWidthPercent: clamp(Number(event.target.value), IMAGE_WIDTH_MIN, IMAGE_WIDTH_MAX)})
            }
          />
          <input
            type="number"
            className="floating-panel-input"
            min={IMAGE_WIDTH_MIN}
            max={IMAGE_WIDTH_MAX}
            value={widthPct}
            onChange={(event) => {
              const n = Number(event.currentTarget.value)
              if (!Number.isFinite(n)) return
              onChange({imageWidthPercent: clamp(n, IMAGE_WIDTH_MIN, IMAGE_WIDTH_MAX)})
            }}
          />
        </div>
      </label>

      <div className="editor-group">
        <div className="group-label">裁切／比例</div>
        <div className="align-row" style={{flexWrap: 'wrap'}}>
          {IMAGE_ASPECT_OPTIONS.map((item) => (
            <button
              key={item.value}
              type="button"
              className={`align-btn ${aspect === item.value ? 'active' : ''}`}
              disabled={isCircle}
              onClick={() => onChange({aspectRatio: item.value})}
            >
              {item.title}
            </button>
          ))}
        </div>
      </div>

      <label className="editor-group">
        <div className="group-label">圖片形狀</div>
        <select
          className="floating-panel-input"
          value={isCircle ? 'circle' : 'square'}
          onChange={(event) => {
            if (event.currentTarget.value === 'circle') {
              onChange({aspectRatio: '1 / 1', borderRadius: '999'})
            } else {
              onChange({
                aspectRatio: aspect === '1 / 1' ? 'auto' : aspect,
                borderRadius: '0',
              })
            }
          }}
        >
          <option value="square">方形（預設）</option>
          <option value="circle">圓形（1:1 · 圓角 50%）</option>
        </select>
      </label>

      {!isCircle ? (
        <label className="editor-group">
          <div className="group-label">自訂圓角（{radiusPx}px）</div>
          <div style={{display: 'grid', gridTemplateColumns: '1fr 64px', gap: 8, alignItems: 'center'}}>
            <input
              type="range"
              min={IMAGE_RADIUS_MIN}
              max={IMAGE_RADIUS_MAX}
              value={radiusPx}
              onChange={(event) =>
                onChange({
                  borderRadius: String(clamp(Number(event.target.value), IMAGE_RADIUS_MIN, IMAGE_RADIUS_MAX)),
                })
              }
            />
            <input
              type="number"
              className="floating-panel-input"
              min={IMAGE_RADIUS_MIN}
              max={IMAGE_RADIUS_MAX}
              value={radiusPx}
              onChange={(event) => {
                const n = Number(event.currentTarget.value)
                if (!Number.isFinite(n)) return
                onChange({borderRadius: String(clamp(n, IMAGE_RADIUS_MIN, IMAGE_RADIUS_MAX))})
              }}
            />
          </div>
        </label>
      ) : null}

      <label className="editor-group">
        <div className="group-label">B. 圖片展示效果（游標懸停）</div>
        <select
          className="floating-panel-input"
          value={hover}
          onChange={(event) => onChange({hoverEffect: event.currentTarget.value})}
        >
          {IMAGE_HOVER_OPTIONS.map((item) => (
            <option key={item.value} value={item.value}>
              {item.title}
            </option>
          ))}
        </select>
      </label>


      <MediaLibraryModal
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        onPick={(image) => onChange({image, alt: image.alt || value.alt})}
        onPickMany={
          extraSink
            ? (images) => splitPicked(images as PickedImage[], (image) => onChange({image: image as StructureImageValue, alt: image.alt || value.alt}), extraSink)
            : undefined
        }
      />
    </div>
  )
}
