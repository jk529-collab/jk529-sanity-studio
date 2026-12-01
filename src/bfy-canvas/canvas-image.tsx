/**
 * 畫布圖片的唯一點選換圖實作（所有積木共用，含商店輪播）。
 *
 * 規則（改這裡＝全站畫布一起改）：
 * - 圖片本身就是按鈕：游標為手指（CSS `.bfy-cimg`），單擊開媒體庫（可從電腦上傳）
 * - 媒體庫以 portal 掛在 body，不受積木 overflow／z-index 影響
 * - 選好後寫回同一個欄位，畫布立即更新
 * - 背景型（`variant="background"`）放在最底層；文字等內容在上層，點文字不會換圖
 * - 不額外長出「上傳／媒體庫」按鈕列
 */
import {useCallback, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode} from 'react'
import {MediaLibraryModal, type StructureImageValue} from './StructureInspectorControls'
import {splitPicked, useExtraImagesSink, type PickedImage} from './image-multi-select'
import './canvas-image.css'

export type CanvasPickedImage = StructureImageValue

type PickRequest = {
  multi?: boolean
  onPick: (image: CanvasPickedImage) => void
  onPickMany?: (images: CanvasPickedImage[]) => void
}

/** 共用媒體庫開關：回傳 open() 與要放進畫面的 picker 節點 */
export function useCanvasImagePicker() {
  const [request, setRequest] = useState<PickRequest | null>(null)
  const requestRef = useRef<PickRequest | null>(null)
  requestRef.current = request
  const open = useCallback((next: PickRequest) => setRequest(next), [])
  const close = useCallback(() => setRequest(null), [])
  const picker = (
    <MediaLibraryModal
      open={Boolean(request)}
      allowUpload
      multi={Boolean(request?.multi)}
      onClose={close}
      onPick={(image) => requestRef.current?.onPick(image)}
      onPickMany={request?.onPickMany ? (images) => requestRef.current?.onPickMany?.(images) : undefined}
    />
  )
  return {open, close, isOpen: Boolean(request), picker}
}

export type CanvasImageProps = {
  /** 目前圖片網址；空字串＝顯示「＋ 圖片」佔位 */
  src?: string
  alt?: string
  /** 給螢幕閱讀器／提示用，例如「場景照片」 */
  label: string
  onPick: (image: CanvasPickedImage) => void
  /** 提供時：媒體庫可 Ctrl／Shift 多選，或電腦一次上傳多張 */
  onPickMany?: (images: CanvasPickedImage[]) => void
  /**
   * 沒給 onPickMany 時：放在 ImageAnchor（所屬積木）內就自動支援多選，
   * 第 1 張換這格、其餘接在積木後面；'none' 則固定單選（例如圖庫裡換某一張）
   */
  extras?: 'anchor' | 'none'
  /** 媒體庫一開就是勾選模式（圖庫追加） */
  multi?: boolean
  /** 點下去時順便選取所屬積木／元素（右欄切換） */
  onActivate?: () => void
  /** 回傳 false 時不開媒體庫（例如輪播剛拖曳換張） */
  canOpen?: () => boolean
  variant?: 'inline' | 'background'
  className?: string
  imgClassName?: string
  /** 佔位內容；未提供時顯示「＋ {label}」 */
  empty?: ReactNode
  /** 疊在圖片上的額外節點（例如 × 移除鈕） */
  children?: ReactNode
  testId?: string
  draggable?: boolean
  /** 只放使用者在右欄設定的尺寸（寬度％、比例、圓角）；固定外觀一律寫在 CSS */
  imgSizing?: CSSProperties
}

export function CanvasImage({
  src,
  alt,
  label,
  onPick,
  onPickMany,
  extras = 'anchor',
  multi,
  onActivate,
  canOpen,
  variant = 'inline',
  className,
  imgClassName,
  empty,
  children,
  testId,
  draggable,
  imgSizing,
}: CanvasImageProps) {
  const {open, picker} = useCanvasImagePicker()
  const anchorSink = useExtraImagesSink()
  const pickMany =
    onPickMany ??
    (extras === 'anchor' && anchorSink
      ? (images: CanvasPickedImage[]) =>
          splitPicked(images as PickedImage[], (first) => onPick(first), anchorSink)
      : undefined)
  const launch = () => {
    if (canOpen && !canOpen()) return
    onActivate?.()
    open({multi, onPick, onPickMany: pickMany})
  }
  const onClick = (event: MouseEvent<HTMLDivElement>) => {
    // 子節點自己的按鈕（× 移除等）不換圖
    if ((event.target as HTMLElement).closest('[data-canvas-image-skip]')) return
    event.stopPropagation()
    launch()
  }
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    event.stopPropagation()
    launch()
  }
  const classes = ['bfy-cimg', `bfy-cimg--${variant}`, src ? 'has-image' : 'is-empty', className].filter(Boolean).join(' ')
  return (
    <div
      className={classes}
      data-canvas-image=""
      data-testid={testId || 'canvas-image'}
      role="button"
      tabIndex={0}
      title={src ? `點一下更換${label}` : `點一下加入${label}`}
      aria-label={src ? `更換${label}` : `加入${label}`}
      onClick={onClick}
      onKeyDown={onKeyDown}
    >
      {src ? (
        <img className={['bfy-cimg__img', imgClassName].filter(Boolean).join(' ')} src={src} alt={alt || ''} draggable={draggable} style={imgSizing} />
      ) : (
        <span className="bfy-cimg__empty">{empty ?? `＋ ${label}`}</span>
      )}
      {children}
      {picker}
    </div>
  )
}

/**
 * 圖庫清單寫回前的合併：用 _key（不是位置）對回舊資料，
 * 刪掉中間一張後再加圖，說明文字／alt 不會跑到別張上；新圖給新 _key。
 */
export function mergeGalleryItems<T extends {_key?: string; description?: string}>(
  prev: T[],
  next: T[],
  createKey: () => string,
): Array<T & {_key: string; description: string}> {
  const byKey = new Map(prev.filter((item) => item._key).map((item) => [item._key as string, item]))
  const used = new Set<string>()
  return next.map((item) => {
    const defined = Object.fromEntries(Object.entries(item).filter(([, value]) => value !== undefined)) as T
    const old = item._key ? byKey.get(item._key) : undefined
    let key = item._key && !used.has(item._key) ? item._key : createKey()
    while (used.has(key)) key = createKey()
    used.add(key)
    const merged = {...(old || {}), ...defined, _key: key} as T & {_key: string; description: string}
    merged.description = typeof merged.description === 'string' ? merged.description : ''
    return merged
  })
}
