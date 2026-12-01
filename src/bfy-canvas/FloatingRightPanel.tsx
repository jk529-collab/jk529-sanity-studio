/**
 * Structure bfy-canvas editor 右欄：頁面／區塊內容編輯（ops.patch）。
 */
import {type ChangeEvent, useEffect, useRef, useState} from 'react'
import {useClient} from 'sanity'
import type {SeoIssue} from '../lib/canvas-seo'
import {splitPicked, useExtraImagesSink, type PickedImage} from './image-multi-select'
import {SectionShapeControls} from './section-shape-controls'
import {
  defaultHeadingLevel,
  headingLevelLabel,
  headingLevelOptionsFor,
  readHeadingLevel,
  type HeadingLevelValue,
} from '../lib/heading-level'
import {
  MediaLibraryModal,
  StructureImageControl,
  StructurePageContentWidth,
  type StructureImageFields,
} from './StructureInspectorControls'
import {
  patchLabeledItems,
  readCanvasButtonKey,
  readDesignButtonKey,
  type LabeledItem,
} from './button-edit'

export type FloatingInspectorTab = 'page' | 'block'

type ImageValue = {
  _key?: string
  _type?: string
  asset?: {_type?: 'reference'; _ref?: string}
  alt?: string
  url?: string
  src?: string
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

function newGalleryKey() {
  return `gimg_${Math.random().toString(36).slice(2, 8)}`
}

function normalizeGalleryItem(item: ImageValue): ImageValue {
  const nested = item.image && typeof item.image === 'object' ? item.image : undefined
  return {
    ...item,
    _key: item._key || newGalleryKey(),
    _type: item._type || 'galleryImage',
    alt: String(item.alt || nested?.alt || ''),
    url: item.url || nested?.url || item.src,
    asset: item.asset || nested?.asset,
    image:
      nested ||
      (item.asset
        ? {_type: 'image', asset: item.asset, alt: String(item.alt || ''), url: item.url}
        : undefined),
    description: String(item.description || ''),
    imageWidthPercent: Number(item.imageWidthPercent) || 100,
    aspectRatio: item.aspectRatio ? String(item.aspectRatio) : '1 / 1',
    borderRadius: item.borderRadius != null ? item.borderRadius : '0',
    hoverEffect: item.hoverEffect ? String(item.hoverEffect) : 'none',
  }
}

type RowItem = {
  _key?: string
  title?: string
  tag?: string
  description?: string
  desc?: string
  copy?: string
  icon?: string
  humanTag?: string
  actionLabel?: string
  actionUrl?: string
  label?: string
  url?: string
  href?: string
  quote?: string
  body?: string
  sharer?: string
  sharerRole?: string
  alt?: string
  imageAlt?: string
  layout?: string
  layoutVariant?: string
  image?: ImageValue
  [key: string]: unknown
}

export type PanelBlock = {
  _key: string
  _type?: string
  heading?: string
  title?: string
  intro?: string
  summary?: string
  eyebrow?: string
  body?: string
  text?: string
  textStructure?: string
  label?: string
  ctaLabel?: string
  url?: string
  ctaHref?: string
  href?: string
  caption?: string
  description?: string
  image?: ImageValue
  images?: ImageValue[]
  backgroundImage?: ImageValue
  background?: string
  imageSrc?: string
  src?: string
  autoplay?: boolean
  intervalSec?: number
  htmlContent?: string
  cssContent?: string
  editorMode?: string
  disableShell?: boolean
  cards?: RowItem[]
  items?: RowItem[]
  stories?: RowItem[]
  buttons?: RowItem[]
  tags?: string[]
  columnsDesktop?: number
  [key: string]: unknown
}

export type ProductPackFields = {
  _key?: string
  _type?: string
  packId: string
  label: string
  price: number
  media?: ImageValue | null
}

export type ProductCardFields = {
  categoryRefId?: string
  description?: string
  price?: number
  media?: ImageValue | null
  slug?: string
  shopeeUrl?: string
  packs?: ProductPackFields[]
}

export type PostFeaturedImageFields = {
  coverImage?: ImageValue | null
  showCoverInList?: boolean
  showCoverAsBanner?: boolean
}

type PageTabProps = {
  title: string
  /** 標題結構（H1／跳階）問題；有才顯示 */
  seoIssues?: SeoIssue[]
  slug?: string
  documentId?: string
  schemaType?: string
  postFeaturedImage?: PostFeaturedImageFields
  onCommitPostFeaturedImage?: (patch: PostFeaturedImageFields) => void
  productCard?: ProductCardFields
  previewOpening: boolean
  contentWidth?: number | null
  showPageTitle?: boolean
  seoMetaTitle?: string
  seoNoIndex?: boolean
  onCommitSeoNoIndex?: (noIndex: boolean) => void
  onCommitContentWidth?: (next: number | null) => void
  onCommitTitle: (title: string) => void
  onCommitShowPageTitle?: (show: boolean) => void
  showShareBar?: boolean
  onCommitShowShareBar?: (show: boolean) => void
  onCommitSeoMetaTitle?: (metaTitle: string) => void
  onCommitProductCard?: (patch: ProductCardFields) => void
  onOpenPreview: () => void
  onDeletePage?: () => void | Promise<void>
  /** 有值時停用「刪除此頁」並顯示原因。 */
  deleteDisabledReason?: string
  onCreatePage?: () => void
  onSaveDraft?: () => void | Promise<void>
  onPublish?: () => void | Promise<void>
  /** 把本頁所有 sectionBlock 群組解耦成各自積木 */
  onUngroupAll?: () => void
  saveDraftBusy?: boolean
  saveDraftDone?: boolean
  publishBusy?: boolean
  publishDisabled?: boolean
  draftNote?: string
}

export type ActivePropertyFocus = {
  prop: 'backgroundColor' | 'opacity' | 'textColor' | 'borderColor' | string
  label: string
  scope?: 'element' | 'column' | 'section'
  target?: string
}

type BlockContentProps = {
  block: PanelBlock
  selectionTarget?: string
  onPatch: (changes: Partial<PanelBlock>) => void
  /** 右欄調整圖片疊色時通知頂部「恢復預設」按鈕啟動 */
  onActivePropertyFocus?: (focus: ActivePropertyFocus | null) => void
}

type SelectedItemImage = {
  listKey: 'items' | 'stories' | 'cards'
  itemKey: string
  imageKey: 'image' | 'avatar'
  fallbackKey?: 'imageSrc' | 'avatarSrc' | 'url'
  label?: string
  scope: 'item' | 'card' | 'story'
  /** productScenes「更多場景照片」：items[].images[] 的 _key */
  nestedImageKey?: string
}

/** 與畫布 selectElement 相同：有 _key 用 _key，否則 story_0／item_0 */
function rowItemKey(entry: RowItem, index: number, scope: 'item' | 'card' | 'story') {
  if (typeof entry._key === 'string' && entry._key) return entry._key
  return `${scope}_${index}`
}

function findRowItem(
  list: RowItem[],
  itemKey: string,
  scope: 'item' | 'card' | 'story',
): {item: RowItem; index: number} | null {
  const byKey = list.findIndex(
    (entry, index) => entry._key === itemKey || rowItemKey(entry, index, scope) === itemKey,
  )
  if (byKey >= 0) return {item: list[byKey], index: byKey}
  const fallback = itemKey.match(/^(?:story|item|card)_(\d+)$/)
  if (fallback) {
    const index = Number(fallback[1])
    if (Number.isFinite(index) && list[index]) return {item: list[index], index}
  }
  return null
}

function selectedItemImage(block: PanelBlock, target?: string): SelectedItemImage | null {
  // 允許 nested:<積木key>: 前綴（欄內故事）；比對時忽略前綴
  const type = String(block._type || '')
  const extraMatch = /^(?:nested:[^:]+:)?item:([^:]+):extra:([^:]+):image$/.exec(target || '')
  if (extraMatch && type === 'productScenes') {
    const [, itemKey, nestedImageKey] = extraMatch
    return {
      listKey: 'items',
      itemKey,
      imageKey: 'image',
      nestedImageKey,
      label: '更多場景照片',
      scope: 'item',
    }
  }
  const match = /^(?:nested:[^:]+:)?(item|card|story):([^:]+):(image|avatar)$/.exec(target || '')
  if (!match) return null
  const [, scope, itemKey, imageKey] = match
  const selectedImageKey = imageKey === 'avatar' ? 'avatar' : 'image'
  const listKey: SelectedItemImage['listKey'] | null =
    scope === 'story' && type === 'lifeStories'
      ? 'stories'
      : scope === 'card' && type === 'sectionFeatureGrid'
        ? 'cards'
        : scope === 'card' && type === 'canvasProofCards'
          ? 'items'
          : scope === 'item' && type === 'lifeProposal'
            ? 'cards'
            : scope === 'item' &&
                (type === 'canvasProofCards' ||
                  type === 'sectionTestimonials' ||
                  type === 'productScenes' ||
                  type === 'lifeProposals' ||
                  type === 'orthomolStories' ||
                  type === 'orthomolBenefits')
              ? 'items'
              : null
  if (!listKey) return null
  if (selectedImageKey === 'avatar' && type !== 'sectionTestimonials') return null
  if (selectedImageKey === 'image' && type === 'sectionTestimonials') return null
  return {
    listKey,
    itemKey,
    imageKey: selectedImageKey,
    fallbackKey: selectedImageKey === 'avatar' ? 'avatarSrc' : type === 'canvasProofCards' ? 'url' : 'imageSrc',
    label:
      listKey === 'stories'
        ? '故事圖片'
        : listKey === 'cards'
          ? '圖卡圖片'
          : type === 'lifeProposals' || type === 'lifeProposal'
            ? '提案圖片'
            : type === 'productScenes'
              ? '場景照片'
              : type === 'orthomolStories'
                ? '敘事圖片'
                : undefined,
    scope: scope as 'item' | 'card' | 'story',
  }
}

function ImageStyleFields({
  block,
  target,
  onPatch,
}: {
  block: PanelBlock
  target: SelectedItemImage
  onPatch: (changes: Partial<PanelBlock>) => void
}) {
  const list = Array.isArray(block[target.listKey]) ? (block[target.listKey] as RowItem[]) : []
  const found = findRowItem(list, target.itemKey, target.scope)
  const item = found?.item
  const nestedList = target.nestedImageKey && Array.isArray(item?.images) ? (item.images as ImageValue[]) : null
  const nestedImage = nestedList?.find(
    (entry, index) =>
      entry._key === target.nestedImageKey ||
      (!entry._key && `extra_${index}` === target.nestedImageKey),
  )
  const image = (target.nestedImageKey ? nestedImage : item?.[target.imageKey]) as ImageValue | undefined
  const fallbackUrl = target.nestedImageKey ? undefined : item?.[target.fallbackKey || 'imageSrc']
  const imageValue = image
    ? {
        _type: 'image' as const,
        asset: image.asset,
        alt: image.alt,
        url: image.url,
      }
    : typeof fallbackUrl === 'string' && fallbackUrl
      ? {_type: 'image' as const, url: fallbackUrl}
      : undefined

  const patchItem = (patch: StructureImageFields) => {
    const next = list.map((entry, index) => {
      const key = rowItemKey(entry, index, target.scope)
      if (key !== target.itemKey && entry._key !== target.itemKey) return entry
      const {image: nextImage, alt, ...fields} = patch
      if (target.nestedImageKey) {
        const extras = Array.isArray(entry.images) ? ([...entry.images] as ImageValue[]) : []
        const updatedExtras = extras.map((extra, extraIndex) => {
          const extraKey = extra._key || `extra_${extraIndex}`
          if (extraKey !== target.nestedImageKey && extra._key !== target.nestedImageKey) return extra
          const updatedExtra: ImageValue = {
            ...extra,
            ...fields,
            _key: extra._key || target.nestedImageKey,
            _type: extra._type || 'image',
          }
          if ('image' in patch) {
            if (nextImage) {
              updatedExtra.asset = nextImage.asset
              updatedExtra.url = nextImage.url
              if (nextImage.alt != null) updatedExtra.alt = nextImage.alt
            } else {
              updatedExtra.asset = undefined
              updatedExtra.url = undefined
            }
          }
          if (typeof alt === 'string') updatedExtra.alt = alt
          return updatedExtra
        })
        return {...entry, images: updatedExtras, _key: entry._key || target.itemKey}
      }
      const updated: RowItem = {...entry, ...fields, _key: entry._key || target.itemKey}
      if ('image' in patch) updated[target.imageKey] = nextImage ?? undefined
      if (typeof alt === 'string') {
        updated[target.imageKey === 'avatar' ? 'avatarAlt' : 'alt'] = alt
        const currentImage = updated[target.imageKey] as ImageValue | undefined
        if (currentImage && typeof currentImage === 'object') {
          updated[target.imageKey] = {...currentImage, alt}
        }
      }
      if (target.fallbackKey && 'image' in patch) {
        updated[target.fallbackKey] = nextImage?.url
      }
      return updated
    })
    onPatch({[target.listKey]: next} as Partial<PanelBlock>)
  }

  const styleSource = target.nestedImageKey ? nestedImage : item

  // 與圖片積木相同：一律出 StructureImageControl（媒體庫／ALT／大小／比例／圓角／Hover）
  return (
    <StructureImageControl
      label={
        target.label ||
        (target.imageKey === 'avatar' ? '會員頭像' : '卡片圖片')
      }
      value={{
        image: imageValue,
        alt: String(
          (target.nestedImageKey
            ? nestedImage?.alt
            : target.imageKey === 'avatar'
              ? item?.avatarAlt
              : item?.alt) ||
            image?.alt ||
            '',
        ),
        imageWidthPercent: Number(styleSource?.imageWidthPercent) || (target.imageKey === 'avatar' ? 35 : 100),
        imageHeight: Number(styleSource?.imageHeight) || undefined,
        aspectRatio: String(styleSource?.aspectRatio || (target.imageKey === 'avatar' ? '1 / 1' : 'auto')),
        borderRadius:
          styleSource?.borderRadius == null
            ? target.imageKey === 'avatar'
              ? '999'
              : '0'
            : String(styleSource.borderRadius),
        hoverEffect: String(styleSource?.hoverEffect || 'none'),
      }}
      avatarMode={target.imageKey === 'avatar'}
      defaultWidthPercent={target.imageKey === 'avatar' ? 35 : 100}
      onChange={(patch) => patchItem(patch)}
    />
  )
}

function withImageAlt(
  block: PanelBlock,
  patch: Record<string, unknown>,
  imageKey: 'image' | 'backgroundImage',
): Partial<PanelBlock> {
  if (typeof patch.alt !== 'string') return patch as Partial<PanelBlock>
  const current = block[imageKey]
  const nextImage = current
    ? {...current, alt: patch.alt}
    : ({_type: 'image', alt: patch.alt} as ImageValue)
  const {alt: _alt, ...rest} = patch
  if (imageKey === 'backgroundImage') {
    return {...rest, backgroundImage: nextImage} as Partial<PanelBlock>
  }
  return {...rest, image: nextImage, imageAlt: patch.alt, alt: patch.alt} as Partial<PanelBlock>
}

function imageUrl(image?: ImageValue | null) {
  if (!image) return ''
  if (typeof image.url === 'string' && image.url) return image.url
  if (typeof image.src === 'string' && image.src) return image.src
  if (image.image) return imageUrl(image.image)
  const ref = image.asset?._ref
  if (!ref || !ref.startsWith('image-')) return ''
  const parts = ref.slice('image-'.length).split('-')
  const format = parts.pop()
  if (!format || !parts.length) return ''
  return `https://cdn.sanity.io/images/8ijwrpxr/production/${parts.join('-')}.${format}`
}

function GalleryImageFields({
  blockKey,
  images: rawImages,
  autoplay,
  intervalSec,
  lightbox,
  displayStyle,
  onPatch,
}: {
  blockKey: string
  images: ImageValue[]
  autoplay: boolean
  intervalSec: number
  lightbox?: boolean
  displayStyle?: Record<string, unknown>
  onPatch: (changes: Partial<PanelBlock>) => void
}) {
  const client = useClient({apiVersion: '2024-06-01'})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [libraryOpen, setLibraryOpen] = useState(false)
  /** 加入成功的回饋，避免「按了沒反應」的錯覺。 */
  const [addedCount, setAddedCount] = useState(0)
  useEffect(() => {
    if (!addedCount) return
    const timer = window.setTimeout(() => setAddedCount(0), 4000)
    return () => window.clearTimeout(timer)
  }, [addedCount])
  const images = rawImages.map((item) => normalizeGalleryItem(item))
  /** 同一次操作連續改圖（替換第 N 張＋多選追加）時，以最新結果為準，避免互相覆蓋 */
  const latestRef = useRef(images)
  latestRef.current = images

  const commitImages = (nextRaw: ImageValue[]) => {
    const next = nextRaw.map((item) => normalizeGalleryItem(item))
    latestRef.current = next
    const first = next[0]
    onPatch({
      images: next,
      image: first
        ? {
            _type: 'image',
            asset: first.asset || first.image?.asset,
            alt: first.alt || '',
            url: first.url || first.image?.url,
          }
        : undefined,
      imageSrc: first?.url || first?.image?.url,
      galleryRole: 'gallery',
    })
  }

  const patchImage = (index: number, patch: Partial<ImageValue>) => {
    commitImages(latestRef.current.map((item, i) => (i === index ? {...item, ...patch} : item)))
  }

  const appendImages = (added: ImageValue[]) => {
    if (!added.length) return
    setAddedCount(added.length)
    commitImages([
      ...latestRef.current,
      ...added.map((item) =>
        normalizeGalleryItem({
          ...item,
          _key: newGalleryKey(),
          _type: 'galleryImage',
          description: '',
          imageWidthPercent: 100,
          aspectRatio: '1 / 1',
          borderRadius: '0',
          hoverEffect: 'none',
        }),
      ),
    ])
  }

  const onMultiFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || [])
    event.target.value = ''
    if (!files.length) return
    setBusy(true)
    setError('')
    try {
      const uploaded: ImageValue[] = []
      for (const file of files) {
        const asset = await client.assets.upload('image', file, {filename: file.name})
        uploaded.push({
          _type: 'galleryImage',
          asset: {_type: 'reference', _ref: asset._id},
          url: asset.url,
          alt: file.name.replace(/\.[^.]+$/, ''),
          image: {_type: 'image', asset: {_type: 'reference', _ref: asset._id}, url: asset.url},
        })
      }
      appendImages(uploaded)
    } catch (err: any) {
      setError(err?.message || '上傳失敗')
    } finally {
      setBusy(false)
    }
  }

  const alignRaw = String(displayStyle?.textAlign || 'left')
  const align = alignRaw === 'center' || alignRaw === 'right' ? alignRaw : 'left'

  return (
    <div className="editor-group" data-testid="gallery-image-fields">
      <div className="group-label">圖片（{images.length}）· 可增減</div>
      <div className="editor-group" style={{margin: '0 0 8px'}} data-testid="image-align-controls">
        <div className="group-label">對齊</div>
        <div className="align-row">
          {(['left', 'center', 'right'] as const).map((value) => (
            <button
              key={value}
              type="button"
              className={`align-btn ${align === value ? 'active' : ''}`}
              data-testid={`image-align-${value}`}
              onClick={() =>
                onPatch({
                  displayStyle: {...(displayStyle || {}), textAlign: value},
                } as Partial<PanelBlock>)
              }
            >
              {value === 'left' ? '靠左' : value === 'center' ? '置中' : '靠右'}
            </button>
          ))}
        </div>
      </div>
      <label className="editor-group" style={{margin: '0 0 8px'}} data-testid="image-lightbox-toggle">
        <div className="group-label" style={{display: 'flex', alignItems: 'center', gap: 8}}>
          <input
            type="checkbox"
            checked={Boolean(lightbox)}
            onChange={(event) => onPatch({lightbox: event.currentTarget.checked} as Partial<PanelBlock>)}
          />
          <span>圖片燈箱（前台點圖放大）</span>
        </div>
      </label>
      <div className="align-row" style={{marginBottom: 8, flexWrap: 'wrap', gap: 6}}>
        <button type="button" className="align-btn active" disabled={busy} onClick={() => setLibraryOpen(true)}>
          媒體庫多選
        </button>
        <label className={`align-btn ${busy ? '' : 'active'}`} style={{cursor: busy ? 'wait' : 'pointer'}}>
          {busy ? '上傳中…' : '多選上傳'}
          <input type="file" accept="image/*" hidden multiple disabled={busy} onChange={onMultiFiles} />
        </label>
      </div>
      {addedCount ? (
        <p className="floating-panel-note" role="status" data-testid="gallery-added">
          已加入 {addedCount} 張
        </p>
      ) : null}
      {error ? <div className="media-error">{error}</div> : null}
      <label className="editor-group" style={{margin: 0}}>
        <div className="group-label" style={{display: 'flex', alignItems: 'center', gap: 8}}>
          <input
            type="checkbox"
            checked={autoplay}
            data-testid="gallery-autoplay"
            onChange={(event) => onPatch({autoplay: event.currentTarget.checked})}
          />
          <span>自動輪播（幻燈片）</span>
        </div>
      </label>
      {autoplay ? (
        <label className="editor-group" style={{margin: 0}}>
          <div className="group-label">換張秒數</div>
          <input
            className="floating-panel-input"
            type="number"
            min={1}
            max={30}
            step={0.5}
            value={intervalSec}
            data-testid="gallery-interval"
            onChange={(event) => onPatch({intervalSec: Number(event.currentTarget.value) || 4})}
          />
        </label>
      ) : null}
      {images.length === 0 ? (
        <p className="floating-panel-note">尚無圖庫。用上方「媒體庫多選」或「多選上傳」加入。</p>
      ) : (
        images.map((item, index) => {
          const key = String(item._key || `img_${index}`)
          const controlImage =
            item.image ||
            (item.asset
              ? {_type: 'image' as const, asset: item.asset, alt: item.alt, url: item.url}
              : item.url
                ? {_type: 'image' as const, url: item.url, alt: item.alt}
                : undefined)
          return (
            <div
              key={key}
              className="editor-group"
              data-testid={`gallery-row-${key}`}
              style={{border: '1px solid #e5e7eb', borderRadius: 8, padding: 8}}
            >
              <div className="group-label" style={{display: 'flex', justifyContent: 'space-between', gap: 8}}>
                <span>第 {index + 1} 張</span>
                <button
                  type="button"
                  className="align-btn"
                  onClick={() => commitImages(images.filter((_, i) => i !== index))}
                >
                  移除此圖
                </button>
              </div>
              <PanelImageField
                label={`輪播圖 ${index + 1}`}
                image={controlImage}
                onUploaded={(image) =>
                  patchImage(index, {
                    image: {
                      _type: 'image',
                      asset: image.asset,
                      alt: image.alt || item.alt || '',
                      url: image.url,
                    },
                    asset: image.asset,
                    url: image.url,
                    alt: image.alt || item.alt || '',
                  })
                }
                onClear={() =>
                  patchImage(index, {image: undefined, asset: undefined, url: undefined, src: undefined})
                }
                onExtraImages={(extra) =>
                  appendImages(
                    extra.map((picked) => ({
                      _type: 'galleryImage',
                      asset: picked.asset,
                      url: picked.url,
                      alt: picked.alt || '',
                      image: {_type: 'image', asset: picked.asset, url: picked.url},
                    })),
                  )
                }
                fields={{
                  alt: String(item.alt || controlImage?.alt || ''),
                  imageWidthPercent: Number(item.imageWidthPercent) || 100,
                  imageHeight: Number(item.imageHeight) || undefined,
                  aspectRatio: item.aspectRatio ? String(item.aspectRatio) : '1 / 1',
                  borderRadius: item.borderRadius != null ? String(item.borderRadius) : '0',
                  hoverEffect: item.hoverEffect ? String(item.hoverEffect) : 'none',
                }}
                onFieldsChange={(patch) => patchImage(index, patch as Partial<ImageValue>)}
              />
            </div>
          )
        })
      )}
      <MediaLibraryModal
        open={libraryOpen}
        multi
        onClose={() => setLibraryOpen(false)}
        onPick={() => undefined}
        onPickMany={(picked) => appendImages(picked)}
      />
    </div>
  )
}

function PanelImageField({
  label,
  image,
  onUploaded,
  onClear,
  fields,
  onFieldsChange,
  avatarMode,
  defaultWidthPercent,
  onExtraImages,
  singleOnly,
}: {
  label: string
  image?: ImageValue | null
  onUploaded: (image: ImageValue) => void
  onClear: () => void
  fields?: {
    alt?: string
    imageWidthPercent?: number
    imageHeight?: number
    aspectRatio?: string
    borderRadius?: string | number
    hoverEffect?: string
  }
  onFieldsChange?: (patch: Record<string, unknown>) => void
  avatarMode?: boolean
  defaultWidthPercent?: number
  /** 多選時第 2 張起的去處；未提供時交給所屬積木（ImageAnchor） */
  onExtraImages?: (images: PickedImage[]) => void
  /** 頁面層級欄位（分頁標誌、列表卡片圖…）：不建立新積木，維持單選 */
  singleOnly?: boolean
}) {
  if (onFieldsChange) {
    return (
      <StructureImageControl
        label={label}
        value={{
          image: image
            ? {
                _type: 'image',
                asset: image.asset || image.image?.asset,
                alt: image.alt || image.image?.alt,
                url: image.url || image.image?.url,
              }
            : undefined,
          alt: fields?.alt,
          imageWidthPercent: fields?.imageWidthPercent,
          imageHeight: fields?.imageHeight,
          aspectRatio: fields?.aspectRatio,
          borderRadius: fields?.borderRadius,
          hoverEffect: fields?.hoverEffect,
        }}
        avatarMode={avatarMode}
        onExtraImages={onExtraImages}
        defaultWidthPercent={defaultWidthPercent ?? (avatarMode ? 35 : 100)}
        onChange={(patch: StructureImageFields) => {
          if ('image' in patch) {
            const {image: nextImage, ...rest} = patch
            if (!nextImage) onClear()
            else onUploaded(nextImage)
            if (Object.keys(rest).length) onFieldsChange(rest)
            return
          }
          onFieldsChange(patch)
        }}
      />
    )
  }

  return (
    <PanelImageFieldSimple
      label={label}
      image={image}
      onUploaded={onUploaded}
      onClear={onClear}
      onExtraImages={onExtraImages}
      singleOnly={singleOnly}
    />
  )
}

function PanelImageFieldSimple({
  label,
  image,
  onUploaded,
  onClear,
  onExtraImages,
  singleOnly,
}: {
  label: string
  image?: ImageValue | null
  onUploaded: (image: ImageValue) => void
  onClear: () => void
  onExtraImages?: (images: PickedImage[]) => void
  singleOnly?: boolean
}) {
  const client = useClient({apiVersion: '2024-06-01'})
  const anchorSink = useExtraImagesSink(onExtraImages)
  const extraSink = singleOnly ? null : anchorSink
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [libraryOpen, setLibraryOpen] = useState(false)
  const src = imageUrl(image)

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || [])
    event.target.value = ''
    if (!files.length) return
    setBusy(true)
    setError('')
    const uploaded: ImageValue[] = []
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
    splitPicked(uploaded as PickedImage[], (first) => onUploaded(first as ImageValue), extraSink)
  }

  return (
    <div className="editor-group" onClick={(event) => event.stopPropagation()}>
      <div className="group-label">{label}</div>
      {src ? (
        <img
          className="structure-image-thumb"
          src={src}
          alt={image?.alt || label}
          style={{maxHeight: 120, width: '100%', objectFit: 'cover', borderRadius: 8}}
        />
      ) : (
        <div className="media-empty" style={{minHeight: 72}}>
          {label} — 尚未選擇
        </div>
      )}
      <div className="align-row" style={{marginTop: 8}}>
        <button type="button" className="align-btn active" onClick={() => setLibraryOpen(true)}>
          媒體庫
        </button>
        <label
          className={`align-btn ${busy ? '' : 'active'}`}
          style={{cursor: busy ? 'wait' : 'pointer', flex: 1, textAlign: 'center'}}
        >
          {busy ? '上傳中…' : '上傳'}
          <input type="file" accept="image/*" hidden multiple={Boolean(extraSink)} disabled={busy} onChange={onFile} />
        </label>
        {image ? (
          <button type="button" className="align-btn" onClick={onClear}>
            清除
          </button>
        ) : null}
      </div>
      {error ? <div className="media-error">{error}</div> : null}
      <MediaLibraryModal
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        onPick={(picked) => {
          onUploaded(picked as ImageValue)
          setLibraryOpen(false)
        }}
        onPickMany={
          extraSink
            ? (picked) => splitPicked(picked as PickedImage[], (first) => onUploaded(first as ImageValue), extraSink)
            : undefined
        }
      />
    </div>
  )
}

function SyncedTextField({
  fieldKey,
  label,
  value,
  multiline,
  onCommit,
}: {
  fieldKey: string
  label: string
  value: string
  multiline?: boolean
  onCommit: (next: string) => void
}) {
  const [draft, setDraft] = useState(value)
  useEffect(() => {
    setDraft(value)
  }, [fieldKey, value])
  return (
    <label className="editor-group">
      <div className="group-label">{label}</div>
      {multiline ? (
        <textarea
          className="floating-panel-input"
          rows={3}
          value={draft}
          onChange={(event) => setDraft(event.currentTarget.value)}
          onBlur={() => {
            if (draft !== value) onCommit(draft)
          }}
        />
      ) : (
        <input
          className="floating-panel-input"
          value={draft}
          onChange={(event) => setDraft(event.currentTarget.value)}
          onBlur={() => {
            if (draft !== value) onCommit(draft)
          }}
        />
      )}
    </label>
  )
}

export function FloatingInspectorTabBar({
  tab,
  onChange,
}: {
  tab: FloatingInspectorTab
  onChange: (next: FloatingInspectorTab) => void
}) {
  return (
    <div className="floating-inspector-tabs" data-testid="floating-inspector-tabs">
      {(
        [
          {id: 'page' as const, label: '頁面'},
          {id: 'block' as const, label: '區塊'},
        ] as const
      ).map((item) => (
        <button
          key={item.id}
          type="button"
          className={`align-btn ${tab === item.id ? 'active' : ''}`}
          data-testid={`floating-tab-${item.id}`}
          onClick={() => onChange(item.id)}
        >
          {item.label}
        </button>
      ))}
    </div>
  )
}

export function FloatingPageTab({
  title,
  seoIssues = [],
  slug,
  documentId,
  schemaType,
  productCard,
  postFeaturedImage,
  onCommitPostFeaturedImage,
  previewOpening,
  contentWidth,
  showPageTitle = true,
  seoMetaTitle = '',
  seoNoIndex = false,
  onCommitSeoNoIndex,
  onCommitContentWidth,
  onCommitTitle,
  onCommitShowPageTitle,
  showShareBar = true,
  onCommitShowShareBar,
  onCommitSeoMetaTitle,
  onCommitProductCard,
  onOpenPreview,
  onDeletePage,
  deleteDisabledReason,
  onCreatePage,
  onSaveDraft,
  onPublish,
  onUngroupAll,
  saveDraftBusy,
  saveDraftDone,
  publishBusy,
  publishDisabled,
  draftNote,
}: PageTabProps) {
  const isProduct = schemaType === 'product'
  const client = useClient({apiVersion: '2024-06-01'})
  const [productCategories, setProductCategories] = useState<
    Array<{title: string; slug: string; id: string}>
  >([])
  const [productCategoriesError, setProductCategoriesError] = useState('')

  useEffect(() => {
    if (!isProduct) return
    let cancelled = false
    setProductCategoriesError('')
    client
      .fetch<Array<{title?: string; slug?: string; id?: string}>>(
        `*[_type == "productCategory" && !(_id in path("drafts.**")) && (site == "life" || !defined(site))]|order(coalesce(sortOrder, 100) asc){title,"slug":slug.current,"id":_id}`,
      )
      .then((rows) => {
        if (cancelled) return
        setProductCategories(
          (rows || [])
            .filter((row) => row?.slug)
            .map((row) => ({
              title: row.title || row.slug || row.id || '',
              slug: row.slug || '',
              id: row.id || '',
            })),
        )
      })
      .catch((error: unknown) => {
        if (cancelled) return
        console.error('Load product categories failed', error)
        setProductCategoriesError(
            `載入商品分類失敗：${error instanceof Error ? error.message : String(error)}`,
        )
      })
    return () => {
      cancelled = true
    }
  }, [client, isProduct])

  return (
    <div className="floating-tab-panel" data-testid="floating-tab-page">
      {seoIssues.length ? (
        <div className="floating-seo-warning" role="alert" data-testid="page-seo-warning">
          {seoIssues.map((issue) => (
            <p key={issue.code}>⚠ {issue.message}</p>
          ))}
        </div>
      ) : null}
      <SyncedTextField
        fieldKey="page-title"
        label="頁面標題"
        value={title}
        onCommit={onCommitTitle}
      />
      {onCommitShowPageTitle ? (
        <label className="align-row" style={{marginBottom: 10, gap: 8}}>
          <input
            type="checkbox"
            checked={showPageTitle !== false}
            onChange={(event) => onCommitShowPageTitle(event.currentTarget.checked)}
          />
          <span>前台顯示頁面標題</span>
        </label>
      ) : null}
      {schemaType === 'post' && onCommitPostFeaturedImage ? (
        <div className="editor-group" data-testid="post-featured-image">
          <PanelImageField
            label="特色圖片"
            image={postFeaturedImage?.coverImage}
            singleOnly
            onUploaded={(coverImage) => onCommitPostFeaturedImage({coverImage})}
            onClear={() => onCommitPostFeaturedImage({coverImage: null})}
          />
          <p className="floating-panel-note">同一張圖片可用於列表縮圖與文章內橫幅；未設定圖片時不顯示。</p>
          <label className="align-row" style={{marginTop: 8, gap: 8}}>
            <input
              type="checkbox"
              data-testid="post-show-cover-in-list"
              checked={postFeaturedImage?.showCoverInList !== false}
              onChange={(event) => onCommitPostFeaturedImage({showCoverInList: event.currentTarget.checked})}
            />
            <span>列表顯示縮圖</span>
          </label>
          <label className="align-row" style={{marginTop: 8, gap: 8}}>
            <input
              type="checkbox"
              data-testid="post-show-cover-as-banner"
              checked={postFeaturedImage?.showCoverAsBanner !== false}
              onChange={(event) => onCommitPostFeaturedImage({showCoverAsBanner: event.currentTarget.checked})}
            />
            <span>文章內顯示橫幅</span>
          </label>
        </div>
      ) : null}
      {isProduct && onCommitShowShareBar ? (
        <label className="align-row" style={{marginBottom: 10, gap: 8}} data-testid="page-show-share-bar">
          <input
            type="checkbox"
            checked={showShareBar !== false}
            onChange={(event) => onCommitShowShareBar(event.currentTarget.checked)}
          />
          <span>前台顯示分享列（社群／複製連結）</span>
        </label>
      ) : null}
      {onCommitSeoMetaTitle ? (
        <SyncedTextField
          fieldKey="seo-meta-title"
          label="搜尋結果標題（SEO）"
          value={seoMetaTitle}
          onCommit={onCommitSeoMetaTitle}
        />
      ) : null}
      {onCommitSeoNoIndex ? (
        <label className="align-row" data-testid="seo-no-index">
          <input
            type="checkbox"
            checked={seoNoIndex === true}
            onChange={(event) => onCommitSeoNoIndex(event.currentTarget.checked)}
          />
          <span>不列入搜尋引擎（網站地圖排除 + noindex）</span>
        </label>
      ) : null}
      {onCommitContentWidth ? (
        <StructurePageContentWidth contentWidth={contentWidth} onChange={onCommitContentWidth} />
      ) : null}
      {isProduct && onCommitProductCard ? (
        <>
          <SyncedTextField
            fieldKey="product-slug"
            label="網址路徑 (Slug／加入購物車與頁面跳轉)"
            value={productCard?.slug ?? slug ?? ''}
            onCommit={(next) => onCommitProductCard({slug: next})}
          />
          <SyncedTextField
            fieldKey="product-shopee-url"
            label="🛒 蝦皮商品連結（留空則顯示 LINE 詢問）"
            value={productCard?.shopeeUrl ?? ''}
            onCommit={(next) => onCommitProductCard({shopeeUrl: next})}
          />
          <div className="editor-group">
            <div className="group-label">選擇分類</div>
            {productCategoriesError ? (
              <p role="alert" style={{margin: '4px 0 8px', color: '#b91c1c', fontSize: 12}}>
                {productCategoriesError}
              </p>
            ) : productCategories.length ? (
              productCategories.map((item) => (
                <label key={item.id} className="align-row" style={{marginTop: 6, gap: 8}}>
                  <input
                    type="radio"
                    name={`product-category-${documentId || 'new'}`}
                    checked={productCard?.categoryRefId === item.id}
                    onChange={() => onCommitProductCard({categoryRefId: item.id})}
                  />
                  <span>{item.title}</span>
                </label>
              ))
            ) : (
              <p style={{margin: '4px 0 8px', fontSize: 12, opacity: 0.75}}>目前沒有可用的商品分類。</p>
            )}
          </div>
          <div className="editor-group">
            <div className="group-label">商品展示頁卡片（版型固定）</div>
          </div>
          <SyncedTextField
            fieldKey="product-spec"
            label="規格／描述快查"
            value={productCard?.description || ''}
            onCommit={(description) => onCommitProductCard({description})}
          />
          <SyncedTextField
            fieldKey="product-price"
            label="價錢 (NT$)"
            value={productCard?.price == null ? '' : String(productCard.price)}
            onCommit={(next) => {
              const n = Number(next)
              onCommitProductCard({price: Number.isFinite(n) ? n : 0})
            }}
          />
          {productCard?.packs?.length ? (
            <div className="editor-group">
              <div className="group-label">包裝規格與售價</div>
              {productCard.packs.map((pack, index) => (
                <div key={pack.packId || index}>
                  <SyncedTextField
                    fieldKey={`pack-label-${pack.packId || index}`}
                    label={`${pack.packId} 規格`}
                    value={pack.label}
                    onCommit={(label) =>
                      onCommitProductCard({
                        packs: productCard.packs?.map((item, itemIndex) =>
                          itemIndex === index ? {...item, label} : item,
                        ),
                      })
                    }
                  />
                  <SyncedTextField
                    fieldKey={`pack-price-${pack.packId || index}`}
                    label={`${pack.packId} 售價 (NT$)`}
                    value={pack.price == null ? '' : String(pack.price)}
                    onCommit={(next) => {
                      const n = Number(next)
                      onCommitProductCard({
                        packs: productCard.packs?.map((item, itemIndex) =>
                          itemIndex === index ? {...item, price: Number.isFinite(n) ? n : 0} : item,
                        ),
                      })
                    }}
                  />
                  <PanelImageField
                    label={index === 0 ? `${pack.label || pack.packId} 規格主圖（商品頁預設顯示）` : `${pack.label || pack.packId} 規格主圖（選此規格時顯示，空白則用卡片圖）`}
                    image={pack.media}
                    onUploaded={(media) =>
                      onCommitProductCard({
                        packs: productCard.packs?.map((item, itemIndex) =>
                          itemIndex === index ? {...item, media} : item,
                        ),
                      })
                    }
                    onClear={() =>
                      onCommitProductCard({
                        packs: productCard.packs?.map((item, itemIndex) =>
                          itemIndex === index ? {...item, media: null} : item,
                        ),
                      })
                    }
                  />
                </div>
              ))}
            </div>
          ) : null}
          <PanelImageField
            label="列表卡片縮圖（/shop 卡片；無規格圖時作商品頁預設主圖）"
            image={productCard?.media}
            onUploaded={(media) => onCommitProductCard({media})}
            onClear={() => onCommitProductCard({media: null})}
          />
        </>
      ) : (
        <div className="editor-group">
          <div className="group-label">Slug</div>
          <code className="floating-panel-slug">{slug || '（尚未設定）'}</code>
        </div>
      )}
      {onUngroupAll ? (
        <button
          type="button"
          className="align-btn"
          style={{width: '100%', marginTop: 8}}
          data-testid="page-ungroup-all"
          onClick={onUngroupAll}
        >
          解散本頁全部群組（解耦成各自積木）
        </button>
      ) : null}
      {draftNote ? <div className="floating-panel-note">{draftNote}</div> : null}
      <div className="align-row" style={{marginTop: 10, gap: 8, flexWrap: 'wrap'}}>
        {onSaveDraft ? (
          <button
            type="button"
            className={`align-btn ${saveDraftDone ? 'is-saved' : ''}`}
            style={{flex: '1 1 140px'}}
            data-testid="page-save-draft"
            disabled={Boolean(saveDraftBusy)}
            onClick={() => void onSaveDraft()}
          >
            {saveDraftBusy ? '儲存中…' : saveDraftDone ? '已儲存草稿' : '儲存草稿'}
          </button>
        ) : null}
        {onPublish ? (
          <button
            type="button"
            className="align-btn active"
            style={{flex: '1 1 140px', background: '#1a3c34', color: '#fff', borderColor: '#1a3c34'}}
            data-testid="page-publish"
            disabled={Boolean(publishBusy || publishDisabled)}
            onClick={() => void onPublish()}
          >
            {publishBusy ? '發佈中…' : '發佈'}
          </button>
        ) : null}
      </div>
      <button
        type="button"
        className="align-btn active"
        style={{width: '100%', marginTop: 8}}
        disabled={previewOpening}
        onClick={onOpenPreview}
      >
        {previewOpening ? '準備預覽…' : '新分頁開啟草稿前台'}
      </button>
      {onCreatePage ? (
        <button type="button" className="align-btn" style={{width: '100%', marginTop: 8}} onClick={onCreatePage}>
          {schemaType === 'product' ? '＋ 新增商品' : schemaType === 'post' ? '＋ 新增文章' : '＋ 新增頁面'}
        </button>
      ) : null}
      {onDeletePage ? (
        <button
          type="button"
          className="align-btn"
          style={{width: '100%', marginTop: 8, color: '#b91c1c', opacity: deleteDisabledReason ? 0.5 : 1}}
          onClick={() => void onDeletePage()}
          disabled={Boolean(deleteDisabledReason)}
          title={deleteDisabledReason}
        >
          刪除此頁（需確認，可從歷史救回）
        </button>
      ) : null}
      {onDeletePage && deleteDisabledReason ? (
        <div style={{fontSize: 12, color: '#6b7280', marginTop: 4}}>{deleteDisabledReason}</div>
      ) : null}
    </div>
  )
}

function readDisplayFontPx(block: PanelBlock): number | undefined {
  const displayStyle = block.displayStyle
  if (!displayStyle || typeof displayStyle !== 'object') return undefined
  const n = parseInt(String((displayStyle as {fontSize?: unknown}).fontSize ?? ''), 10)
  if (Number.isFinite(n) && n > 0) return n
  return undefined
}

function readTextFontPx(block: PanelBlock): number {
  const fromDisplay = readDisplayFontPx(block)
  if (fromDisplay) return fromDisplay
  if (typeof block.fontSize === 'number' && Number.isFinite(block.fontSize) && block.fontSize > 0) return block.fontSize
  const n = Number(block.fontSize)
  if (Number.isFinite(n) && n > 0) return n
  return 16
}

function patchTextFontSize(block: PanelBlock, px: number): Partial<PanelBlock> {
  const displayStyle = block.displayStyle && typeof block.displayStyle === 'object'
    ? (block.displayStyle as Record<string, unknown>)
    : {}
  return {
    displayStyle: {...displayStyle, fontSize: `${px}px`},
  }
}

function ButtonTextLinkFields({
  labelValue,
  linkValue,
  linkLabel,
  onLabel,
  onLink,
}: {
  labelValue: string
  linkValue: string
  linkLabel: string
  onLabel: (next: string) => void
  onLink: (next: string) => void
}) {
  return (
    <>
      <label className="editor-group">
        <div className="group-label">按鈕文字</div>
        <input className="floating-panel-input" value={labelValue} data-testid="button-label-field" onChange={(event) => onLabel(event.currentTarget.value)} />
      </label>
      <label className="editor-group">
        <div className="group-label">{linkLabel}</div>
        <input className="floating-panel-input" value={linkValue} data-testid="button-link-field" onChange={(event) => onLink(event.currentTarget.value)} />
      </label>
    </>
  )
}

type FaqRow = {_key?: string; _type?: string; question?: string; answer?: string; category?: string}

function faqListKey(type: string): 'items' | 'faqs' {
  return type === 'orthomolFaq' ? 'faqs' : 'items'
}

function readFaqRows(block: PanelBlock, type: string): FaqRow[] {
  const key = faqListKey(type)
  const raw = block[key]
  if (!Array.isArray(raw)) return []
  return raw.filter((item): item is FaqRow => typeof item === 'object' && item !== null)
}

function readFaqItemTarget(selectionTarget?: string): {key: string; field: 'question' | 'answer'} | null {
  const match = String(selectionTarget || '').match(/^item:([^:]+):(question|answer)$/)
  if (!match) return null
  return {key: match[1], field: match[2] as 'question' | 'answer'}
}

function FaqContentFields({
  block,
  type,
  selectionTarget,
  onPatch,
}: {
  block: PanelBlock
  type: string
  selectionTarget?: string
  onPatch: (patch: Partial<PanelBlock>) => void
}) {
  const listKey = faqListKey(type)
  const rows = readFaqRows(block, type)
  const focus = readFaqItemTarget(selectionTarget)
  const patchRows = (next: FaqRow[]) => onPatch({[listKey]: next} as Partial<PanelBlock>)

  return (
    <div className="floating-tab-panel" data-testid="floating-block-content-faq">
      <label className="editor-group">
        <div className="group-label">FAQ 標題</div>
        <input
          className="floating-panel-input"
          value={String(block.heading || '')}
          placeholder="常見問題"
          data-testid="faq-heading-field"
          onChange={(event) => onPatch({heading: event.currentTarget.value})}
        />
      </label>
      <div className="editor-group">
        <div className="group-label">問答（{rows.length}）</div>
        {rows.length === 0 ? (
          <p className="floating-panel-note">尚無問答。按下方新增後即可在此改問題與回答。</p>
        ) : null}
        {rows.map((item, index) => {
          const key = String(item._key || `faq_${index}`)
          const active =
            focus?.key === key ? focus.field : null
          return (
            <div
              key={key}
              className="editor-group"
              data-testid={`faq-row-${key}`}
              style={
                active
                  ? {outline: '1px solid #3b82f6', borderRadius: 8, padding: 8}
                  : undefined
              }
            >
              <label className="editor-group" style={{margin: 0}}>
                <div className="group-label">問題 {index + 1}</div>
                <textarea
                  className="floating-panel-input"
                  rows={2}
                  value={String(item.question || '')}
                  data-testid={`faq-question-${key}`}
                  onChange={(event) =>
                    patchRows(
                      rows.map((row, rowIndex) =>
                        String(row._key || `faq_${rowIndex}`) === key
                          ? {...row, question: event.currentTarget.value}
                          : row,
                      ),
                    )
                  }
                />
              </label>
              <label className="editor-group" style={{margin: 0}}>
                <div className="group-label">回答</div>
                <textarea
                  className="floating-panel-input"
                  rows={4}
                  value={String(item.answer || '')}
                  data-testid={`faq-answer-${key}`}
                  onChange={(event) =>
                    patchRows(
                      rows.map((row, rowIndex) =>
                        String(row._key || `faq_${rowIndex}`) === key
                          ? {...row, answer: event.currentTarget.value}
                          : row,
                      ),
                    )
                  }
                />
              </label>
              <button
                type="button"
                className="align-btn"
                data-testid={`faq-remove-${key}`}
                onClick={() =>
                  patchRows(rows.filter((row, rowIndex) => String(row._key || `faq_${rowIndex}`) !== key))
                }
              >
                刪除此則
              </button>
            </div>
          )
        })}
        <button
          type="button"
          className="align-btn active"
          data-testid="faq-add-row"
          style={{width: '100%'}}
          onClick={() =>
            patchRows([
              ...rows,
              {
                _key: Math.random().toString(36).slice(2, 8),
                _type: 'faqItem',
                question: '新問題',
                answer: '請寫回答',
                category: '',
              },
            ])
          }
        >
          ＋ 新增問答
        </button>
      </div>
    </div>
  )
}

export type StoryProductRef = {_type: 'reference'; _ref: string}

type StoryProductOption = {id: string; title: string; slug: string}

export function readStoryProductRef(value: unknown): string {
  if (!value || typeof value !== 'object') return ''
  const ref = (value as {_ref?: unknown})._ref
  return typeof ref === 'string' ? ref.replace(/^drafts\./, '') : ''
}

export function patchStoryLink<T extends {_key?: string}>(
  stories: T[] | undefined,
  key: string,
  patch: {customUrl?: string; product?: StoryProductRef | null},
): T[] {
  return (stories || []).map((item, index) => {
    const itemKey = String(item._key || `story_${index}`)
    if (itemKey !== key) return item
    const next: Record<string, unknown> = {...item}
    if (Object.prototype.hasOwnProperty.call(patch, 'customUrl')) {
      const url = String(patch.customUrl || '').trim()
      if (url) next.customUrl = url
      else delete next.customUrl
    }
    if (Object.prototype.hasOwnProperty.call(patch, 'product')) {
      if (patch.product?._ref) next.product = patch.product
      else delete next.product
    }
    return next as T
  })
}

const storyProductListeners = new Set<() => void>()
let storyProductState: {products: StoryProductOption[]; error: string; loaded: boolean} = {
  products: [],
  error: '',
  loaded: false,
}
let storyProductFlight: Promise<void> | null = null

function publishStoryProducts(next: {products: StoryProductOption[]; error: string; loaded: boolean}) {
  storyProductState = next
  storyProductListeners.forEach((listener) => listener())
}

function useStoryProducts() {
  const client = useClient({apiVersion: '2024-06-01'})
  const [state, setState] = useState(storyProductState)
  useEffect(() => {
    const listener = () => setState(storyProductState)
    storyProductListeners.add(listener)
    if (!storyProductState.loaded && !storyProductFlight) {
      storyProductFlight = client
        .fetch<Array<{id?: string; title?: string; slug?: string}>>(
          `*[_type == "product" && !(_id in path("drafts.**"))] | order(title asc) {"id": _id, title, "slug": slug.current}`,
        )
        .then((rows) => {
          publishStoryProducts({
            products: (rows || [])
              .map((row) => ({
                id: String(row.id || '').replace(/^drafts\./, ''),
                title: String(row.title || '').trim(),
                slug: String(row.slug || '').trim(),
              }))
              .filter((row) => row.id),
            error: '',
            loaded: true,
          })
        })
        .catch(() => {
          storyProductFlight = null
          publishStoryProducts({
            products: [],
            error: '商品列表載入失敗，可先填自訂網址。',
            loaded: true,
          })
        })
    }
    return () => {
      storyProductListeners.delete(listener)
    }
  }, [client])
  return state
}

export function StoryLinkFields({
  fieldKey,
  customUrl,
  productRef,
  onCustomUrl,
  onProductRef,
}: {
  fieldKey: string
  customUrl: string
  productRef: string
  onCustomUrl: (value: string) => void
  onProductRef: (ref: string) => void
}) {
  const {products, error, loaded} = useStoryProducts()
  const known = products.some((item) => item.id === productRef)
  return (
    <div data-testid={`story-link-fields-${fieldKey}`} onMouseDown={(event) => event.stopPropagation()} onClick={(event) => event.stopPropagation()}>
      <label className="editor-group">
        <div className="group-label">自訂網址</div>
        <input
          className="floating-panel-input"
          value={customUrl}
          placeholder="/shop/商品路徑 或 https://"
          data-testid={`story-custom-url-${fieldKey}`}
          onChange={(event) => onCustomUrl(event.currentTarget.value)}
        />
        <button
          type="button"
          className="align-btn"
          data-testid={`story-reset-url-${fieldKey}`}
          onClick={() => onCustomUrl('')}
        >
          重設 URL
        </button>
      </label>
      <label className="editor-group">
        <div className="group-label">關聯商品</div>
        <select
          className="floating-panel-input"
          value={productRef}
          data-testid={`story-product-ref-${fieldKey}`}
          onChange={(event) => onProductRef(event.currentTarget.value)}
        >
          <option value="">不關聯商品</option>
          {productRef && !known ? (
            <option value={productRef}>{loaded ? '已選商品（列表中找不到）' : '已選商品'}</option>
          ) : null}
          {products.map((item) => (
            <option key={item.id} value={item.id}>
              {item.title || item.slug || item.id}
              {item.slug ? ` · /shop/${item.slug}` : ''}
            </option>
          ))}
        </select>
        {error ? <p className="floating-panel-note">{error}</p> : null}
      </label>
    </div>
  )
}

function StoryBlockLinkFields({
  block,
  onPatch,
}: {
  block: PanelBlock
  onPatch: (patch: Partial<PanelBlock>) => void
}) {
  const stories = Array.isArray(block.stories) ? block.stories : []
  return (
    <div className="floating-tab-panel" data-testid="floating-block-content-stories">
      {stories.length === 0 ? <p className="floating-panel-note">尚無故事。請在畫布故事卡按「新增故事」。</p> : null}
      {stories.map((story, index) => {
        const key = String(story._key || `story_${index}`)
        return (
          <div key={key} className="editor-group" data-testid={`story-link-${key}`}>
            <div className="group-label">{String(story.title || `故事 ${index + 1}`)}</div>
            <StoryLinkFields
              fieldKey={key}
              customUrl={String(story.customUrl || '')}
              productRef={readStoryProductRef(story.product)}
              onCustomUrl={(customUrl) => onPatch({stories: patchStoryLink(stories, key, {customUrl})})}
              onProductRef={(ref) =>
                onPatch({
                  stories: patchStoryLink(stories, key, {
                    product: ref ? {_type: 'reference', _ref: ref} : null,
                  }),
                })
              }
            />
          </div>
        )
      })}
    </div>
  )
}

/** 未設定時實際輸出的層級（給「預設」選項看）；無法單一判斷時回傳空字串。 */
/**
 * 標題層級（比照文字積木的文字結構）：第一項是「預設層級 Hn」（留空），其後為段落、
 * 比預設低的層級（不提供 H1、不列預設層級本身）與清單／引文／重要引文。外觀維持原本層級。
 */
export function HeadingLevelField({block, onPatch}: BlockContentProps) {
  const type = String(block._type || '')
  const defaultLevel = defaultHeadingLevel(block)
  const stored = readHeadingLevel(block.headingLevel)
  const value = stored === 'none' ? 'paragraph' : stored || ''
  const options = headingLevelOptionsFor(type, defaultLevel)
  // 舊資料若存了選單外的值（例如 H1 或與預設相同的層級），仍顯示出來，避免畫面誤判為預設。
  const legacy = value && !options.some((option) => option.value === value) ? value : ''
  return (
    <div className="floating-tab-panel" data-testid="floating-heading-level">
      <label className="editor-group">
        <div className="group-label">標題層級</div>
        <select
          className="floating-panel-input"
          value={value}
          data-testid="floating-heading-level-select"
          onChange={(event) => onPatch({headingLevel: event.currentTarget.value || undefined})}
        >
          <option value="">{`預設層級 H${defaultLevel}`}</option>
          {legacy ? <option value={legacy}>{headingLevelLabel(legacy as HeadingLevelValue)}</option> : null}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.title}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}

/**
 * 右欄內容欄位。不再顯示「標題層級（預設層級 Hn）」選單：積木內文字的層級統一用畫布上的
 * 「文字結構」設定。已存的 headingLevel 仍照常輸出（前台讀取不變）。
 */
type FormFieldRow = {
  _key?: string
  label?: string
  name?: string
  fieldType?: string
  required?: boolean
  placeholder?: string
}

function LeadCaptureContentFields({
  block,
  onPatch,
}: {
  block: PanelBlock
  onPatch: (changes: Partial<PanelBlock>) => void
}) {
  const clearable = (value: unknown) => String(value ?? '')
  return (
    <div className="floating-tab-panel" data-testid="floating-block-content-lead">
      <label className="editor-group">
        <div className="group-label">標題</div>
        <input
          className="floating-panel-input"
          value={clearable(block.title || block.heading)}
          data-testid="lead-title"
          onChange={(event) => onPatch({title: event.currentTarget.value, heading: event.currentTarget.value})}
        />
      </label>
      <label className="editor-group">
        <div className="group-label">副標／優惠說明</div>
        <textarea
          className="floating-panel-input"
          rows={3}
          value={clearable(block.subtitle || block.intro)}
          data-testid="lead-subtitle"
          onChange={(event) => onPatch({subtitle: event.currentTarget.value, intro: event.currentTarget.value})}
        />
      </label>
      <ButtonTextLinkFields
        labelValue={clearable(block.primaryLabel)}
        linkValue={clearable(block.primaryHref)}
        linkLabel="主按鈕連結"
        onLabel={(primaryLabel) => onPatch({primaryLabel})}
        onLink={(primaryHref) => onPatch({primaryHref})}
      />
      <label className="editor-group">
        <div className="group-label">次按鈕文字（選填）</div>
        <input
          className="floating-panel-input"
          value={clearable(block.secondaryLabel)}
          data-testid="lead-secondary-label"
          onChange={(event) => onPatch({secondaryLabel: event.currentTarget.value})}
        />
      </label>
      <label className="editor-group">
        <div className="group-label">次按鈕連結（選填）</div>
        <input
          className="floating-panel-input"
          value={clearable(block.secondaryHref)}
          data-testid="lead-secondary-href"
          onChange={(event) => onPatch({secondaryHref: event.currentTarget.value})}
        />
      </label>
      <label className="editor-group">
        <div className="group-label">底部備註</div>
        <input
          className="floating-panel-input"
          value={clearable(block.footnote)}
          data-testid="lead-footnote"
          onChange={(event) => onPatch({footnote: event.currentTarget.value})}
        />
      </label>
    </div>
  )
}

/** 畫布選「單一欄」時：selectionTarget = column:<key>:shell */
function readCanvasColumnShellKey(selectionTarget?: string): string | null {
  const nested = String(selectionTarget || '').match(/^nested-column:[^:]+:([^:]+):shell$/)
  if (nested?.[1]) return nested[1]
  const simple = String(selectionTarget || '').match(/^column:([^:]+):shell$/)
  return simple?.[1] || null
}

function CanvasColumnShellContentFields({
  block,
  columnKey,
}: {
  block: PanelBlock
  columnKey: string
  onPatch: (changes: Partial<PanelBlock>) => void
}) {
  const columns = Array.isArray(block.columns) ? (block.columns as Array<Record<string, unknown>>) : []
  const column = columns.find((entry) => String(entry._key || '') === columnKey)
  const hasBg = Boolean(column?.backgroundImage)
  const minHeight = Number(column?.minHeight)
  return (
    <div className="floating-tab-panel" data-testid="floating-block-content-column-shell">
      <p className="floating-panel-note" data-testid="canvas-column-shell-role-hint">
        單一欄：下方樣式區可調底色、背景圖、內距與垂直對齊
        {hasBg
          ? `；已有背景圖時可調疊加色、顯示模式、焦點與最小高度（目前 ${
              Number.isFinite(minHeight) && minHeight > 0 ? `${minHeight}px` : '預設 280px'
            }，避免純圖塌陷）`
          : '。尚未上傳背景圖時，高度隨內容自然撐開'}
        。滿版橫幅請設在外層「群組」。
      </p>
    </div>
  )
}

function CanvasColumnsContentFields({
  block,
}: {
  block: PanelBlock
  onPatch: (changes: Partial<PanelBlock>) => void
  createKey?: () => string
}) {
  const columnCount = Math.max(
    0,
    Number(block.columnCount) || (Array.isArray(block.columns) ? block.columns.length : 0) || 0,
  )
  return (
    <div className="floating-tab-panel" data-testid="floating-block-content-columns">
      <p className="floating-panel-note" data-testid="canvas-columns-role-hint">
        多重欄位只負責分欄排版（目前 {columnCount || '—'} 欄）。點畫布「單一欄」空白處可上傳該欄背景圖；滿版橫幅請用外層「群組」。欄數／比例／間距請用下方樣式區（勿重複輸入）。
      </p>
    </div>
  )
}

function FormBlockContentFields({
  block,
  onPatch,
}: {
  block: PanelBlock
  onPatch: (changes: Partial<PanelBlock>) => void
}) {
  const fields = (Array.isArray(block.fields) ? block.fields : []) as FormFieldRow[]
  const patchField = (key: string, patch: Partial<FormFieldRow>) => {
    onPatch({
      fields: fields.map((field, index) => {
        const fieldKey = String(field._key || `field_${index}`)
        if (fieldKey !== key && field._key !== key) return field
        return {...field, ...patch, _key: field._key || key}
      }),
    })
  }
  const clearable = (value: unknown) => String(value ?? '')
  return (
    <div className="floating-tab-panel" data-testid="floating-block-content-form">
      <label className="editor-group">
        <div className="group-label">送出按鈕文字</div>
        <input
          className="floating-panel-input"
          value={clearable(block.actionLabel)}
          placeholder="可清空"
          data-testid="form-action-label"
          onChange={(event) => onPatch({actionLabel: event.currentTarget.value})}
        />
      </label>
      <label className="editor-group">
        <div className="group-label">送出成功訊息</div>
        <input
          className="floating-panel-input"
          value={clearable(block.successMessage)}
          placeholder="可清空"
          data-testid="form-success-message"
          onChange={(event) => onPatch({successMessage: event.currentTarget.value})}
        />
      </label>
      <label className="editor-group">
        <div className="group-label">送出失敗訊息</div>
        <input
          className="floating-panel-input"
          value={clearable(block.errorMessage)}
          placeholder="可清空"
          data-testid="form-error-message"
          onChange={(event) => onPatch({errorMessage: event.currentTarget.value})}
        />
      </label>
      <label className="editor-group">
        <div className="group-label">註腳</div>
        <input
          className="floating-panel-input"
          value={clearable(block.footnote)}
          placeholder="可清空"
          data-testid="form-footnote"
          onChange={(event) => onPatch({footnote: event.currentTarget.value})}
        />
      </label>
      <div className="editor-group">
        <div className="group-label">表單欄位</div>
        {fields.map((field, index) => {
          const key = String(field._key || `field_${index}`)
          return (
            <div key={key} className="editor-group" data-testid={`form-field-${key}`}>
              <div className="group-label">欄位 {index + 1}</div>
              <label className="editor-group">
                <div className="group-label">標籤</div>
                <input
                  className="floating-panel-input"
                  value={clearable(field.label)}
                  onChange={(event) => patchField(key, {label: event.currentTarget.value})}
                />
              </label>
              <label className="editor-group">
                <div className="group-label">欄位 name</div>
                <input
                  className="floating-panel-input"
                  value={clearable(field.name)}
                  onChange={(event) => patchField(key, {name: event.currentTarget.value})}
                />
              </label>
              <label className="editor-group">
                <div className="group-label">欄位類型</div>
                <select
                  className="floating-panel-input"
                  value={String(field.fieldType || 'text')}
                  onChange={(event) => patchField(key, {fieldType: event.currentTarget.value})}
                >
                  <option value="text">單行文字</option>
                  <option value="email">Email</option>
                  <option value="tel">電話</option>
                  <option value="textarea">多行文字</option>
                </select>
              </label>
              <label className="editor-group">
                <div className="group-label">必填</div>
                <select
                  className="floating-panel-input"
                  value={field.required ? 'true' : 'false'}
                  onChange={(event) => patchField(key, {required: event.currentTarget.value === 'true'})}
                >
                  <option value="false">否</option>
                  <option value="true">是</option>
                </select>
              </label>
              <label className="editor-group">
                <div className="group-label">提示文字</div>
                <input
                  className="floating-panel-input"
                  value={clearable(field.placeholder)}
                  placeholder="可清空"
                  onChange={(event) => patchField(key, {placeholder: event.currentTarget.value})}
                />
              </label>
              <button
                type="button"
                className="floating-panel-btn"
                onClick={() => onPatch({fields: fields.filter((entry, i) => String(entry._key || `field_${i}`) !== key)})}
              >
                移除此欄位
              </button>
            </div>
          )
        })}
        <button
          type="button"
          className="floating-panel-btn"
          data-testid="form-field-add"
          onClick={() =>
            onPatch({
              fields: [
                ...fields,
                {
                  _key: `field_${Math.random().toString(36).slice(2, 8)}`,
                  label: '',
                  name: `field_${Date.now().toString(36)}`,
                  fieldType: 'text',
                  required: false,
                  placeholder: '',
                },
              ],
            })
          }
        >
          新增欄位
        </button>
      </div>
    </div>
  )
}

export function FloatingBlockContentFields(props: BlockContentProps) {
  return <FloatingBlockContentFieldsInner {...props} />
}

type ShopHeroImageTarget =
  | {kind: 'background'; slideKey: string}
  | {kind: 'product'; slideKey: string; productKey: string}

function readShopHeroImageTarget(type: string, target?: string): ShopHeroImageTarget | null {
  if (type !== 'shopHeroCarousel') return null
  const bg = /^slide:([^:]+):backgroundImage$/.exec(target || '')
  if (bg) return {kind: 'background', slideKey: bg[1]}
  const product = /^slide:([^:]+):product:([^:]+):image$/.exec(target || '')
  if (product) return {kind: 'product', slideKey: product[1], productKey: product[2]}
  return null
}

function ShopHeroImageFields({
  block,
  target,
  onPatch,
}: {
  block: PanelBlock
  target: ShopHeroImageTarget
  onPatch: (changes: Partial<PanelBlock>) => void
}) {
  const slides = (Array.isArray(block.slides) ? block.slides : []) as Array<Record<string, unknown> & {_key?: string}>
  const slide = slides.find((entry) => String(entry._key || '') === target.slideKey)
  const products = (Array.isArray(slide?.products) ? slide?.products : []) as Array<
    Record<string, unknown> & {_key?: string}
  >
  const product =
    target.kind === 'product' ? products.find((entry) => String(entry._key || '') === target.productKey) : null
  const image = (target.kind === 'background' ? slide?.backgroundImage : product?.image) as ImageValue | undefined
  const label = target.kind === 'background' ? '幻燈片背景圖' : '商品卡圖片'
  const patchImage = (nextImage: ImageValue | undefined) => {
    onPatch({
      slides: slides.map((entry) => {
        if (String(entry._key || '') !== target.slideKey) return entry
        if (target.kind === 'background') return {...entry, backgroundImage: nextImage}
        const list = (Array.isArray(entry.products) ? entry.products : []) as Array<
          Record<string, unknown> & {_key?: string}
        >
        return {
          ...entry,
          products: list.map((row) =>
            String(row._key || '') === target.productKey ? {...row, image: nextImage} : row,
          ),
        }
      }),
    } as Partial<PanelBlock>)
  }
  return (
    <div className="floating-tab-panel" data-testid="floating-block-content-shop-hero-image">
      <StructureImageControl
        label={label}
        value={{
          image: image
            ? {_type: 'image', asset: image.asset, alt: image.alt, url: image.url}
            : undefined,
          alt: String(image?.alt || ''),
          imageWidthPercent: Number(image?.imageWidthPercent) || 100,
          aspectRatio: String(image?.aspectRatio || 'auto'),
          borderRadius: image?.borderRadius == null ? '0' : String(image.borderRadius),
          hoverEffect: String(image?.hoverEffect || 'none'),
        }}
        defaultWidthPercent={100}
        onChange={(patch) => {
          if ('image' in patch) {
            const next = patch.image
              ? ({
                  ...(image || {}),
                  ...patch.image,
                  _type: 'image',
                  alt: typeof patch.alt === 'string' ? patch.alt : patch.image.alt || image?.alt,
                } as ImageValue)
              : undefined
            patchImage(next)
            return
          }
          if (!image) return
          const next = {...image} as ImageValue
          if (typeof patch.alt === 'string') next.alt = patch.alt
          if (patch.imageWidthPercent != null) next.imageWidthPercent = patch.imageWidthPercent
          if (patch.aspectRatio != null) next.aspectRatio = String(patch.aspectRatio)
          if (patch.borderRadius != null) next.borderRadius = String(patch.borderRadius)
          if (patch.hoverEffect != null) next.hoverEffect = String(patch.hoverEffect)
          patchImage(next)
        }}
      />
    </div>
  )
}

function FloatingBlockContentFieldsInner({
  block,
  selectionTarget,
  onPatch,
  onActivePropertyFocus,
}: BlockContentProps) {
  const type = String(block._type || '')
  useEffect(() => {
    if (selectionTarget === 'image-media' || selectionTarget === 'hero-media') {
      onActivePropertyFocus?.({
        prop: 'backgroundColor',
        label: '圖片疊色',
        scope: 'element',
        target: selectionTarget,
      })
    }
  }, [selectionTarget, block._key, onActivePropertyFocus])
  const shopHeroImage = readShopHeroImageTarget(type, selectionTarget)
  if (shopHeroImage) {
    return <ShopHeroImageFields block={block} target={shopHeroImage} onPatch={onPatch} />
  }
  const selectedImage = selectedItemImage(block, selectionTarget)
  if (selectedImage) {
    return (
      <div className="floating-tab-panel" data-testid="floating-block-content-image">
        <ImageStyleFields block={block} target={selectedImage} onPatch={onPatch} />
      </div>
    )
  }
  if (type === 'formBlock') {
    return <FormBlockContentFields block={block} onPatch={onPatch} />
  }
  if (type === 'sectionLeadCapture') {
    return <LeadCaptureContentFields block={block} onPatch={onPatch} />
  }
  if (type === 'canvasColumns') {
    const columnShellKey = readCanvasColumnShellKey(selectionTarget)
    if (columnShellKey) {
      return (
        <CanvasColumnShellContentFields block={block} columnKey={columnShellKey} onPatch={onPatch} />
      )
    }
    return <CanvasColumnsContentFields block={block} onPatch={onPatch} />
  }
  if (type === 'sectionFaq' || type === 'orthomolFaq' || type === 'canvasFaq') {
    return (
      <FaqContentFields
        block={block}
        type={type}
        selectionTarget={selectionTarget}
        onPatch={onPatch}
      />
    )
  }
  if (type === 'lifeStories') {
    return <StoryBlockLinkFields block={block} onPatch={onPatch} />
  }
  const designButtonKey = type === 'designBlock' && block.designKind === 'buttonGroup' ? readDesignButtonKey(selectionTarget) : null
  const canvasButtonKey = type === 'canvasButtonGroup' ? readCanvasButtonKey(selectionTarget) : null
  if (designButtonKey) {
    const items = (Array.isArray(block.items) ? block.items : []) as LabeledItem[]
    const item = items.find((entry) => entry._key === designButtonKey)
    return (
      <div className="floating-tab-panel" data-testid="floating-block-content">
        <ButtonTextLinkFields
          labelValue={String(item?.label || item?.title || '')}
          linkValue={String(item?.url || '')}
          linkLabel="連結"
          onLabel={(label) => onPatch({items: patchLabeledItems(items, designButtonKey, {label, title: label})})}
          onLink={(url) => onPatch({items: patchLabeledItems(items, designButtonKey, {url})})}
        />
      </div>
    )
  }
  if (canvasButtonKey) {
    const buttons = (Array.isArray(block.buttons) ? block.buttons : []) as LabeledItem[]
    const button = buttons.find((entry) => entry._key === canvasButtonKey)
    return (
      <div className="floating-tab-panel" data-testid="floating-block-content">
        <ButtonTextLinkFields
          labelValue={String(button?.label || '')}
          linkValue={String(button?.href || button?.url || '')}
          linkLabel="連結"
          onLabel={(label) => onPatch({buttons: patchLabeledItems(buttons, canvasButtonKey, {label})})}
          onLink={(href) => onPatch({buttons: patchLabeledItems(buttons, canvasButtonKey, {href})})}
        />
      </div>
    )
  }
  if (type === 'designBlock' && block.designKind === 'buttonGroup') {
    const items = (Array.isArray(block.items) ? block.items : []) as LabeledItem[]
    return (
      <div className="floating-tab-panel" data-testid="floating-block-content-button-group">
        <p className="floating-panel-note">編輯各顆文案與連結；框線／填色請點畫布上的單顆按鈕，再到「樣式」。</p>
        {items.map((item, index) => {
          const key = String(item._key || `btn_${index}`)
          return (
            <div key={key} className="editor-group" data-testid={`button-group-content-${key}`}>
              <div className="group-label">按鈕 {index + 1}</div>
              <ButtonTextLinkFields
                labelValue={String(item.label || item.title || '')}
                linkValue={String(item.url || '')}
                linkLabel="連結"
                onLabel={(label) => onPatch({items: patchLabeledItems(items, key, {label, title: label})})}
                onLink={(url) => onPatch({items: patchLabeledItems(items, key, {url})})}
              />
            </div>
          )
        })}
      </div>
    )
  }
  if (type === 'canvasButtonGroup') {
    const buttons = (Array.isArray(block.buttons) ? block.buttons : []) as LabeledItem[]
    return (
      <div className="floating-tab-panel" data-testid="floating-block-content-button-group">
        <p className="floating-panel-note">編輯各顆文案與連結；框線／填色請點畫布上的單顆按鈕，再到「樣式」。</p>
        {buttons.map((button, index) => {
          const key = String(button._key || `btn_${index}`)
          return (
            <div key={key} className="editor-group" data-testid={`button-group-content-${key}`}>
              <div className="group-label">按鈕 {index + 1}</div>
              <ButtonTextLinkFields
                labelValue={String(button.label || '')}
                linkValue={String(button.href || button.url || '')}
                linkLabel="連結"
                onLabel={(label) => onPatch({buttons: patchLabeledItems(buttons, key, {label})})}
                onLink={(href) => onPatch({buttons: patchLabeledItems(buttons, key, {href})})}
              />
            </div>
          )
        })}
      </div>
    )
  }
  if (type === 'inlineButton') {
    return (
      <div className="floating-tab-panel" data-testid="floating-block-content">
        <ButtonTextLinkFields
          labelValue={String(block.label || '')}
          linkValue={String(block.href || '')}
          linkLabel="連結"
          onLabel={(label) => onPatch({label})}
          onLink={(href) => onPatch({href})}
        />
      </div>
    )
  }
  const textFontPx = readTextFontPx(block)
  const isShellContainer =
    type === 'sectionBlock' ||
    type === 'canvasColumns' ||
    type === 'canvasHeroSplit' ||
    type === 'sectionTwoColumn' ||
    type === 'sectionGridLayout' ||
    type === 'heroSection' ||
    type === 'sectionHero' ||
    (type === 'designBlock' && String(block.designKind || '') === 'multiColumn')
  /** 群組背景只留樣式區一處（下方「背景圖片」）；這裡不再重複，避免兩套上傳＋比例／寬度誤導 */
  const showBg =
    type === 'heroSection' ||
    type === 'sectionHero' ||
    (type === 'designBlock' && String(block.designKind || '') === 'multiColumn') ||
    (type !== 'sectionBlock' &&
      type !== 'canvasColumns' &&
      (Boolean(block.backgroundImage) || Boolean(block.background)))
  const bgValue = block.backgroundImage || (block.background ? {url: String(block.background)} : undefined)
  const hasBgImage = Boolean(imageUrl(bgValue as ImageValue | undefined) || (typeof block.background === 'string' && block.background))
  const leafImage = block.image as ImageValue | undefined
  const hasLeafImage = Boolean(imageUrl(leafImage))

  if (type === 'sectionBlock') {
    return (
      <div className="floating-tab-panel" data-testid="floating-block-content-section">
        <p className="floating-panel-note" data-testid="section-group-how-to-add">
          群組＝整段外殼與滿版橫幅。區塊寬度、背景圖／底色、最小高度、內外距請用下方樣式區；子積木請在畫布按「＋ 加入積木」。
          群組也能放進別的群組或欄裡當色塊／徽章：框線、底色、圓角在下方樣式區，尺寸與位置用「色塊與定位」。
        </p>
        <SectionShapeControls key={String(block._key)} block={block as Record<string, unknown>} onPatch={onPatch} />
      </div>
    )
  }

  if (type === 'canvasHeroSplit' || type === 'sectionTwoColumn' || type === 'sectionGridLayout') {
    return (
      <div className="floating-tab-panel" data-testid="floating-block-content-shell-container">
        <p className="floating-panel-note">
          外殼容器只調版面與背景；文字字級／圖片 ALT 請點選內部積木。有背景圖時下方樣式區才展開疊加色與顯示模式。
        </p>
      </div>
    )
  }

  return (
    <div className="floating-tab-panel" data-testid="floating-block-content">
      {type === 'textBlock' && !isShellContainer ? (
        <label className="editor-group">
          <div className="group-label">
            字級 <span>{textFontPx}px</span>
          </div>
          <input
            type="range"
            min={1}
            max={100}
            value={textFontPx}
            data-testid="text-font-size-range"
            onChange={(event) => onPatch(patchTextFontSize(block, Number(event.currentTarget.value)))}
          />
        </label>
      ) : null}
      {type === 'canvasProofCards' || type === 'sectionTestimonials' ? (
        <>
          {type === 'sectionTestimonials' ? (
            <label className="editor-group">
              <div className="group-label">卡片樣式</div>
              <select
                className="floating-panel-input"
                value={String(block.cardStyle || 'quote')}
                onChange={(event) => onPatch({cardStyle: event.currentTarget.value})}
              >
                <option value="quote">引言卡（會員評價）</option>
                <option value="compact">證言小卡</option>
              </select>
            </label>
          ) : null}
          <label className="editor-group">
            <div className="group-label">展示方式</div>
            <select
              className="floating-panel-input"
              value={String(block.displayMode || (type === 'sectionTestimonials' ? 'carousel' : 'grid'))}
              onChange={(event) => onPatch({displayMode: event.currentTarget.value})}
            >
              {type === 'sectionTestimonials' ? (
                <>
                  <option value="carousel">輪播</option>
                  <option value="grid">卡片並排</option>
                </>
              ) : (
                <>
                  <option value="grid">卡片並排</option>
                  <option value="carousel">輪播</option>
                </>
              )}
            </select>
          </label>
          {type === 'canvasProofCards' ? (
            <label className="editor-group">
              <div className="group-label">桌面欄數</div>
              <select
                className="floating-panel-input"
                data-testid="proof-columns-desktop"
                value={String(Math.min(4, Math.max(1, Number(block.columnsDesktop) || 3)))}
                onChange={(event) => {
                  const cols = Number(event.currentTarget.value)
                  if (Number.isFinite(cols)) onPatch({columnsDesktop: Math.min(4, Math.max(1, cols))})
                }}
              >
                <option value="1">1 欄</option>
                <option value="2">2 欄</option>
                <option value="3">3 欄</option>
                <option value="4">4 欄</option>
              </select>
            </label>
          ) : null}
          {String(block.displayMode || (type === 'sectionTestimonials' ? 'carousel' : 'grid')) === 'carousel' ? (
            <>
              <label className="editor-group">
                <div className="group-label">自動播放</div>
                <select
                  className="floating-panel-input"
                  value={block.autoplay === false ? 'false' : 'true'}
                  onChange={(event) => onPatch({autoplay: event.currentTarget.value === 'true'})}
                >
                  <option value="true">開啟</option>
                  <option value="false">關閉</option>
                </select>
              </label>
              {block.autoplay !== false ? (
                <label className="editor-group">
                  <div className="group-label">輪播間隔（秒）</div>
                  <input
                    type="number"
                    className="floating-panel-input"
                    min={2}
                    max={15}
                    value={Number(block.intervalSec) || (type === 'sectionTestimonials' ? 5 : 4)}
                    onChange={(event) => {
                      const seconds = Number(event.currentTarget.value)
                      if (Number.isFinite(seconds)) onPatch({intervalSec: Math.max(2, Math.min(15, seconds))})
                    }}
                  />
                </label>
              ) : null}
            </>
          ) : null}
        </>
      ) : null}
      {type === 'imageSection' ? (
        <GalleryImageFields
          blockKey={String(block._key || 'x')}
          images={
            Array.isArray(block.images) && block.images.length
              ? (block.images as ImageValue[])
              : Array.isArray(block.images) && block.galleryRole === 'gallery'
                ? [] // 圖庫已清空：不拿殘留的舊主圖補成 1 張
                : block.image
                ? [normalizeGalleryItem({...(block.image as ImageValue), description: String(block.description || '')})]
                : []
          }
          autoplay={block.autoplay !== false}
          intervalSec={Number(block.intervalSec) || 4}
          lightbox={Boolean(block.lightbox)}
          displayStyle={
            block.displayStyle && typeof block.displayStyle === 'object'
              ? (block.displayStyle as Record<string, unknown>)
              : undefined
          }
          onPatch={onPatch}
        />
      ) : null}
      {type === 'designBlock' && String(block.designKind || '') === 'multiColumn' ? (
        <p className="floating-panel-note" data-testid="multicolumn-bg-hint">
          下方「背景圖」套用整個多重欄位（蓋住左右欄後方）。若只要單欄背景，請點選該欄空白處再上傳。
        </p>
      ) : null}
      {type === 'inlineImage' || type === 'richTextSection' || type === 'productCalloutSection' ? (
        hasLeafImage ? (
          <PanelImageField
            label="主圖"
            image={block.image}
            onUploaded={(image) => onPatch({image, imageSrc: image.url, src: image.url})}
            onClear={() => onPatch({image: undefined, imageSrc: undefined, src: undefined})}
            fields={{
              alt: String(block.alt || block.imageAlt || block.image?.alt || ''),
              imageWidthPercent: Number.isFinite(Number(block.imageWidthPercent))
                ? Number(block.imageWidthPercent)
                : undefined,
              imageHeight: Number.isFinite(Number(block.imageHeight)) ? Number(block.imageHeight) : undefined,
              aspectRatio: block.aspectRatio ? String(block.aspectRatio) : undefined,
              borderRadius: block.borderRadius != null ? String(block.borderRadius) : undefined,
              hoverEffect: block.hoverEffect ? String(block.hoverEffect) : undefined,
            }}
            onFieldsChange={(patch) => onPatch(withImageAlt(block, patch, 'image'))}
          />
        ) : (
          <PanelImageField
            label="主圖"
            image={block.image}
            onUploaded={(image) => onPatch({image, imageSrc: image.url, src: image.url})}
            onClear={() => onPatch({image: undefined, imageSrc: undefined, src: undefined})}
            singleOnly
          />
        )
      ) : null}
      {showBg ? (
        isShellContainer || !hasBgImage ? (
          <PanelImageField
            label="背景圖"
            image={bgValue as ImageValue | undefined}
            onUploaded={(image) => onPatch({backgroundImage: image, background: image.url})}
            onClear={() => onPatch({backgroundImage: undefined, background: undefined})}
            singleOnly
          />
        ) : (
          <PanelImageField
            label="背景圖"
            image={bgValue as ImageValue | undefined}
            onUploaded={(image) => onPatch({backgroundImage: image, background: image.url})}
            onClear={() => onPatch({backgroundImage: undefined, background: undefined})}
            fields={{
              alt: String(block.backgroundImage?.alt || ''),
              imageWidthPercent: Number(block.imageWidthPercent) || undefined,
              aspectRatio: block.aspectRatio ? String(block.aspectRatio) : undefined,
              borderRadius: block.borderRadius != null ? String(block.borderRadius) : undefined,
            }}
            onFieldsChange={(patch) => onPatch(withImageAlt(block, patch, 'backgroundImage'))}
          />
        )
      ) : null}
    </div>
  )
}
