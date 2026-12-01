/**
 * 全域圖片多選（bfy-canvas）：所有「加入圖片」的入口共用。
 *
 * - 媒體庫：按住 Ctrl（Mac 為 ⌘）點縮圖可累積多選，Shift 點選可連續選取，按「加入 N 張」一次寫入。
 *   沒按修飾鍵的單擊維持原本行為（單圖欄位直接套用；圖庫欄位切換勾選）。
 * - 從電腦上傳：檔案選擇器一律允許多選（同樣用 Ctrl／⌘／Shift 在系統對話框選多個檔案）。
 *
 * 單圖欄位收到多張時：第 1 張填入該欄位，其餘交給「多出來的圖片」處理器：
 * - 能自己收多張的地方由呼叫端傳 onExtraImages，留在原處：
 *   圖庫列裡的單張欄位 → 追加到同一個圖庫；場景卡片的照片 → 放進同一張卡的「更多照片」。
 * - 其他積木裡的單圖欄位 → 畫布在該積木正後方新增積木：
 *   該積木本身是「圖片」(inlineImage) 時，每張多出的圖各建一顆同款圖片積木；
 *   其他積木（圖文、首屏、商品卡、卡片……）則建一顆小尺寸（寬 40%、4:3）的「圖片／圖庫」積木收納其餘圖片，
 *   不會再長出滿版大圖。
 * - 頁面層級的單圖欄位（分頁標誌、列表卡片縮圖、規格主圖）沒有所屬積木 → 維持單選。
 */
import {createContext, useCallback, useContext, useRef, useState, type ReactNode} from 'react'
import {useClient} from 'sanity'

export type PickedImage = {
  _type: 'image'
  asset?: {_type?: 'reference'; _ref?: string}
  url?: string
  alt?: string
}

type ExtraImagesHandler = (anchorKey: string, images: PickedImage[]) => void

const ExtraImagesCtx = createContext<ExtraImagesHandler | null>(null)
const ImageAnchorCtx = createContext<string | null>(null)

/** 畫布根部提供：把多出來的圖片放到 anchorKey 積木的正後方。 */
export function ExtraImagesProvider({onExtraImages, children}: {onExtraImages: ExtraImagesHandler; children: ReactNode}) {
  return <ExtraImagesCtx.Provider value={onExtraImages}>{children}</ExtraImagesCtx.Provider>
}

/** 標記其內的圖片欄位屬於哪一顆積木（巢狀時以最內層為準）。 */
export function ImageAnchor({blockKey, children}: {blockKey?: string | null; children: ReactNode}) {
  return <ImageAnchorCtx.Provider value={blockKey || null}>{children}</ImageAnchorCtx.Provider>
}

/**
 * 單圖欄位用：回傳「多出來的圖片」要交給誰。
 * override（例如圖庫列）優先；否則依所屬積木交給畫布；兩者皆無時回傳 null（欄位維持單選）。
 */
export function useExtraImagesSink(override?: (images: PickedImage[]) => void): ((images: PickedImage[]) => void) | null {
  const handler = useContext(ExtraImagesCtx)
  const anchor = useContext(ImageAnchorCtx)
  if (override) return override
  if (!handler || !anchor) return null
  return (images) => {
    if (images.length) handler(anchor, images)
  }
}

/** Ctrl（Windows／Linux）或 ⌘（Mac）：切換單張；Shift：連續範圍。 */
export function multiSelectGesture(event: {ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean}): 'toggle' | 'range' | null {
  if (event.shiftKey) return 'range'
  if (event.ctrlKey || event.metaKey) return 'toggle'
  return null
}

export function imageFromUploadedAsset(asset: {_id: string; url?: string}, file: File): PickedImage {
  return {
    _type: 'image',
    asset: {_type: 'reference', _ref: asset._id},
    url: asset.url,
    alt: file.name.replace(/\.[^.]+$/, ''),
  }
}

/** 依序上傳多個檔案（保留使用者選取順序），回傳圖片值。 */
export function useImageUploads() {
  const client = useClient({apiVersion: '2024-06-01'})
  const clientRef = useRef(client)
  clientRef.current = client
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const uploadFiles = useCallback(async (files: File[]): Promise<PickedImage[]> => {
    if (!files.length) return []
    setBusy(true)
    setError('')
    const out: PickedImage[] = []
    try {
      for (const file of files) {
        const asset = await clientRef.current.assets.upload('image', file, {filename: file.name})
        out.push(imageFromUploadedAsset(asset, file))
      }
    } catch (err) {
      setError((err as Error)?.message || '上傳失敗')
    } finally {
      setBusy(false)
    }
    return out
  }, [])
  return {busy, error, setError, uploadFiles}
}

/** 單圖欄位收到多張：第 1 張給欄位，其餘給 sink。 */
export function splitPicked(images: PickedImage[], onFirst: (image: PickedImage) => void, sink: ((images: PickedImage[]) => void) | null) {
  if (!images.length) return
  onFirst(images[0])
  if (images.length > 1 && sink) sink(images.slice(1))
}

export const MULTI_SELECT_HINT = '按住 Ctrl（Mac 為 ⌘）可多選，Shift 可連續選取'
