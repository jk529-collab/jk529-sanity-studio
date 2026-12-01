import {BlockToolbarSlot, ContainerPasteButton, InsertMarker, containerDropProps, useBlockToolbarHost} from './blockToolbar'
import {ImageAnchor} from './image-multi-select'
import {CanvasImage, mergeGalleryItems, type CanvasPickedImage} from './canvas-image'
import {ProductPacksPreview, ProductSpecChips} from './product-packs'
import {stegaClean} from '@sanity/client/stega'
import {blockShadowVar, effectiveSurfaceStyle} from '../lib/block-surface'
import {alignHorizontalMargins, appearanceLayoutBoxStyle} from '../lib/text-appearance'
import {textStructureDefaultSize} from '../lib/text-structure-sizes'
import {useTextStructureSizes} from './text-structure-sizes-context'
import {useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode} from 'react'
import {useClient} from 'sanity'
import {imageDisplayStyleRecord, imageHoverClassName, sanityImageUrl} from '../lib/canvas-block-model'
import {renderOrthomolCanvasBlock} from './orthomolCanvasBlocks'
import {ShopHeroCanvasCarousel} from './shop-hero-canvas-carousel'
import {portableTextPlain, stringToPortableBlocks} from '../lib/portable-text-plain'
import {BUYFORYOUS_BLOCK_REGISTRY} from './buyforyousBlockRegistry'
import {designButtonTarget, patchLabeledItems, type LabeledItem} from './button-edit'
import {patchStoryLink, readStoryProductRef, StoryLinkFields} from './FloatingRightPanel'
import {InteractiveSpecEditor} from './interactive-spec-editor'
import {LineIconPicker} from './line-icon-picker'
import {LINE_ICON_EMOJI} from '../lib/line-icons'
import {InlineRichText, textBlockLinkPatch, textBlockToPortable} from './inline-rich-text'
import {textTag} from './text-structure'
import {editorHint} from '../lib/product-template'
import {interactiveSpecFields} from '../lib/interactive-spec-skeleton'
import {readShape, shapeReactStyle} from '../lib/shape-block'
import {
  COLUMN_MIN_PERCENT,
  ColumnLayoutPicker,
  canvasColumnsFromLayout,
  columnRatioLabel,
} from './column-layout-presets'

/** Minimal block shape for BUYFORYOUS canvas helpers (compatible with CanvasBlock). */
export type BfyBlock = {
  _key: string
  _type: string
  heading?: string
  intro?: string
  eyebrow?: string
  title?: string
  subtitle?: string
  caption?: string
  summary?: string
  studioLabel?: string
  showLabelOnSite?: boolean
  columnsDesktop?: number
  primaryLabel?: string
  secondaryLabel?: string
  actionLabel?: string
  footnote?: string
  items?: unknown[]
  cards?: Array<Record<string, unknown> & {_key?: string}>
  stories?: Array<Record<string, unknown> & {_key?: string}>
  tags?: Array<Record<string, unknown> & {_key?: string}>
  fields?: Array<Record<string, unknown> & {_key?: string}>
  guideScenes?: Array<Record<string, unknown> & {_key?: string}>
  guideBranches?: Array<Record<string, unknown> & {_key?: string}>
  products?: Array<Record<string, unknown> & {_key?: string}>
  content?: BfyBlock[]
  columns?: Array<Record<string, unknown>>
  elementStyles?: Array<{target: string; style?: Record<string, unknown>}>
  displayStyle?: Record<string, unknown>
  [key: string]: unknown
}

export const BUYFORYOUS_DEDICATED_TYPES = new Set([
  'lifeDecisionGuide',
  'lifeStories',
  'lifeCandidates',
  'lifePrinciples',
  'lifeProposals',
  'lifeProposal',
  'shopHeroCarousel',
  'sectionFeatureGrid',
  'sectionStats',
  'sectionSteps',
  'sectionLeadCapture',
  'formBlock',
  'canvasTagGroup',
  'canvasProofCards',
  'productScenes',
  'productReviews',
  'productPackPrices',
  'productSpecOptions',
  'productQuantity',
  'canvasHeroSplit',
  'canvasProse',
  'canvasButtonGroup',
  'sectionTestimonials',
  'sectionBlock',
  'orthomolHero',
  'orthomolProduct',
  'orthomolBenefits',
  'orthomolStories',
  'orthomolTraits',
  'orthomolFaq',
  'sectionFaq',
  'canvasText',
  'canvasColumns',
  'inlineImage',
  'interactiveSpecBlock',
  'inlineButton',
])

export function isBuyforyousDedicatedType(type: string) {
  return BUYFORYOUS_DEDICATED_TYPES.has(type)
}

function len(value: unknown): number {
  return Array.isArray(value) ? value.length : 0
}

function text(value: unknown, fallback = ''): string {
  const plain = portableTextPlain(value).trim()
  if (plain) return plain
  if (typeof value === 'string') return value
  if (value && typeof value === 'object' && 'text' in value && typeof (value as {text?: string}).text === 'string') {
    return (value as {text: string}).text
  }
  return fallback
}

function rowItems(block: BfyBlock): Array<Record<string, unknown> & {_key?: string}> {
  if (!Array.isArray(block.items)) return []
  return block.items.filter(
    (item): item is Record<string, unknown> & {_key?: string} =>
      typeof item === 'object' && item !== null,
  )
}

function stringItems(block: BfyBlock): string[] {
  if (!Array.isArray(block.items)) return []
  return block.items.map((item) => (typeof item === 'string' ? item : text(item)))
}

function keyed(items: Array<Record<string, unknown> & {_key?: string}> | undefined, index: number): string {
  return String(items?.[index]?._key || `item_${index}`)
}

/** Sanity named array members need `_type` or the form may strip them on hydrate. */
function typedItem(
  typeName: string,
  createKey: () => string,
  fields: Record<string, unknown>,
): Record<string, unknown> & {_key: string; _type: string} {
  return {_type: typeName, _key: createKey(), ...fields}
}

function EmptyHint({message}: {message: string}) {
  return <p className="bfy-empty-hint">{message}</p>
}

export function buyforyousBlockSubtitle(type: string, block?: BfyBlock): string | null {
  if (!block) return null
  switch (type) {
    case 'lifeDecisionGuide':
      return `${len(block.guideScenes)} 場景 · ${len(block.guideBranches)} 分支`
    case 'lifeStories':
      return `${len(block.stories)} 則故事`
    case 'shopHeroCarousel':
      return `${len(block.slides)} 張`
    case 'lifeCandidates':
    case 'lifeProposals':
      return `${len(rowItems(block))} 項`
    case 'lifeProposal':
      return `${len(block.cards)} 項`
    case 'lifePrinciples':
      return `${stringItems(block).length} 則`
    case 'sectionFeatureGrid':
      return `${len(block.cards)} 張圖卡`
    case 'sectionStats':
    case 'sectionSteps':
      return `${len(rowItems(block))} 項`
    case 'sectionLeadCapture':
      return text(block.primaryLabel || block.title, '行動卡')
    case 'formBlock':
      return `${len(block.fields)} 欄位`
    case 'canvasTagGroup':
      return `${len(block.tags)} 標籤`
    case 'canvasProofCards':
      return `${rowItems(block).length} 張證言`
    case 'productScenes':
      return `${rowItems(block).length} 個場景`
    case 'productReviews':
      return `${rowItems(block).length} 則評價`
    case 'productPackPrices':
      return block.selectable === true ? '可選擇規格・自動帶入組合價格' : '自動帶入組合價格'
    case 'productSpecOptions':
      return block.selectable === false ? '規格清單・取自包裝規格與售價' : '可選擇規格・取自包裝規格與售價'
    case 'productQuantity':
      return '數量加減器'
    case 'sectionBlock':
      return `${len(block.content)} 子積木`
    case 'canvasColumns':
      return `${len(block.columns)} 欄`
    case 'canvasText': {
      const plain = portableTextPlain(block.content).replace(/\s+/g, ' ').trim()
      return plain ? plain.slice(0, 36) : `${len(block.content)} 段`
    }
    case 'canvasButtonGroup':
      return `${len(block.buttons)} 顆按鈕`
    case 'sectionHero':
      return text(block.title || block.heading, 'HERO')
    case 'richTextHTMLCSS':
      return String(block.editorMode || '富文本')
    default:
      return null
  }
}

export function extendBuyforyousPreset(type: string, createKey: () => string): Partial<BfyBlock> | null {
  switch (type) {
    case 'canvasColumns':
      // 空殼：畫布先選分欄版型；欄內不預塞購物車／ATM 等子積木
      return {
        _type: 'canvasColumns',
        columnCount: 0,
        mediaSide: 'left',
        columns: [],
      }
    case 'interactiveSpecBlock':
      return interactiveSpecFields(createKey)
    case 'lifeDecisionGuide':
      return {
        eyebrow: '選品決策',
        heading: '找到適合你的生活節奏',
        intro: '依場景與需求，一步步縮小選擇範圍。',
        sectionId: 'decision',
        guideScenes: [
          typedItem('guideScene', createKey, {
            id: 'morning',
            label: '早晨匆忙',
            summary: '時間少、需要快速補給',
            emoji: '🌅',
            question: '你最需要什麼？',
          }),
          typedItem('guideScene', createKey, {
            id: 'night',
            label: '夜間修復',
            summary: '想放鬆、補充日常',
            emoji: '🌙',
            question: '今晚想改善什麼？',
          }),
        ],
        guideBranches: [
          typedItem('guideBranch', createKey, {
            sceneId: 'morning',
            id: 'portable',
            label: '便攜補充',
            summary: '隨身帶著走',
            productId: 'product-1',
          }),
          typedItem('guideBranch', createKey, {
            sceneId: 'night',
            id: 'restore',
            label: '舒緩修復',
            summary: '睡前儀式感',
            productId: 'product-1',
          }),
        ],
        products: [
          typedItem('guideProduct', createKey, {
            id: 'product-1',
            name: '日常機能提案',
            en: 'Daily',
            tag: '保健',
            humanTag: '先看場景',
            desc: '對齊節奏後再決定規格。',
          }),
        ],
      }
    case 'shopHeroCarousel':
      return {
        topBar: '台灣境內出貨',
        ctaLabel: '立即選購 →',
        intervalSec: 5.5,
        slides: [
          typedItem('shopHeroSlide', createKey, {
            badge: '新幻燈片',
            eyebrow: 'EYEBROW',
            title: '在此輸入\n輪播標題',
            subtitle: '在此輸入副標。',
            tintOpacity: 40,
            href: '#gourmet',
            products: [
              typedItem('shopHeroProduct', createKey, {
                name: '商品名稱',
                price: '$0',
                spec: '規格',
                tag: '標籤',
                href: '#gourmet',
              }),
            ],
          }),
        ],
      }
    case 'lifeStories':
      return {
        eyebrow: '真實分享',
        heading: '他們怎麼選',
        sectionId: 'stories',
        stories: [
          typedItem('lifeStoryItem', createKey, {
            tag: '日常',
            title: '忙碌媽媽的一週',
            quote: '終於找到不用思考就能堅持的選擇。',
            sharer: 'Linda',
            sharerRole: '兩寶媽',
            avatar: 'L',
          }),
          typedItem('lifeStoryItem', createKey, {
            tag: '家庭',
            title: '從「想買齊」到「先用對」',
            quote: '先選場景再看規格，購物車終於安靜了。',
            sharer: '阿惠',
            sharerRole: '雙薪家庭',
            avatar: '惠',
          }),
        ],
      }
    case 'lifeCandidates':
      return {
        eyebrow: '候選池',
        heading: '正在測試的選項',
        intro: '我們持續試用、記錄，只把真正好用的留下。',
        sectionId: 'pool',
        items: [
          typedItem('lifeCandidateItem', createKey, {
            category: '保健',
            status: '測試中',
            title: '新候選 A',
            note: '口感與便利性評估中',
          }),
          typedItem('lifeCandidateItem', createKey, {
            category: '飲食',
            status: '觀察中',
            title: '高蛋白點心',
            note: '週末試吃再決定',
          }),
        ],
      }
    case 'lifePrinciples':
      return {
        sectionId: 'about',
        items: ['只推薦自己會用的', '成分透明、來源清楚', '適合台灣日常節奏'],
      }
    case 'lifeProposals':
      return {
        eyebrow: '生活提案',
        heading: '五大生活提案',
        intro: '為忙碌日常，挑出真正貼合的選擇',
        sectionId: 'proposals',
        items: [
          typedItem('lifeProposalItem', createKey, {
            title: '早晨的餘裕',
            tag: '提案 01',
            icon: '🍃',
            humanTag: '5 分鐘儀式',
            copy: '留一點時間給自己，再開始一天。',
            color: '#F6F1E8',
            dot: '#1A3C34',
          }),
          typedItem('lifeProposalItem', createKey, {
            title: '夜間修復',
            tag: '提案 02',
            icon: '🌙',
            humanTag: '收斂節奏',
            copy: '用可重複的小儀式，幫身體降轉速。',
            color: '#E8F0EE',
            dot: '#0B2C5C',
          }),
        ],
      }
    case 'sectionFeatureGrid':
      return {
        heading: '為什麼選我們',
        intro: '圖文並陳，快速理解核心價值。',
        columnsDesktop: 2,
        cards: [
          typedItem('featureGridCard', createKey, {
            label: '嚴選來源',
            body: '每一項都經過實際試用與比較。',
            emoji: '✓',
          }),
          typedItem('featureGridCard', createKey, {
            label: '貼近日常',
            body: '不是炫技，而是真的能融入生活。',
            emoji: '☀',
          }),
        ],
      }
    case 'sectionStats':
      return {
        heading: '用數據說話',
        intro: '關鍵指標一目了然。',
        items: [
          {_key: createKey(), value: '98%', label: '回購滿意'},
          {_key: createKey(), value: '120+', label: '試用品項'},
        ],
      }
    case 'sectionSteps':
      return {
        heading: '如何開始',
        intro: '三步驟，輕鬆上手。',
        items: [
          {_key: createKey(), title: '了解需求', body: '回答幾個簡單問題，縮小範圍。'},
          {_key: createKey(), title: '收到建議', body: '依你的生活節奏推薦適合選項。'},
          {_key: createKey(), title: '安心選購', body: '透明成分與用法，減少踩雷。'},
        ],
      }
    case 'sectionLeadCapture':
      return {
        title: '留下聯絡方式',
        subtitle: '我們會寄送精選資訊，不會過度打擾。',
        primaryLabel: '立即了解',
        primaryHref: '#',
        secondaryLabel: '',
        secondaryHref: '',
        footnote: '按鈕導向連結；若要收集電郵請改用聯絡表單積木。',
      }
    case 'formBlock':
      return {
        heading: '聯絡我們',
        intro: '留下你的問題或需求，我們會盡快回覆。',
        actionLabel: '送出',
        successMessage: '已收到你的訊息，我們會盡快回覆。',
        errorMessage: '送出失敗，請稍後再試或改用其他方式聯絡。',
        fields: [
          {_key: createKey(), label: '姓名', name: 'name', fieldType: 'text', required: true},
          {_key: createKey(), label: 'Email', name: 'email', fieldType: 'email', required: true},
          {_key: createKey(), label: '訊息', name: 'message', fieldType: 'textarea', required: true},
        ],
        footnote: '',
      }
    case 'canvasTagGroup':
      return {
        tags: [
          {_key: createKey(), _type: 'canvasTag', label: stringToPortableBlocks('', {keyPrefix: 'tag-a'})},
          {_key: createKey(), _type: 'canvasTag', label: stringToPortableBlocks('', {keyPrefix: 'tag-b'})},
        ],
      }
    case 'productScenes':
      return {
        heading: '',
        appearance: {placement: 'mediaAside'},
        items: [typedItem('productScene', createKey, {heading: '', body: '', alt: ''})],
      }
    case 'productPackPrices':
      return {showNote: true, selectable: true}
    case 'productSpecOptions':
      return {heading: '', selectable: true, showPrice: true, showNote: true}
    case 'productQuantity':
      return {label: '', showSubtotal: true}
    case 'productReviews':
      return {
        heading: '',
        appearance: {placement: 'mediaAside'},
        items: [],
      }
    case 'canvasProofCards':
      return {
        columnsDesktop: 3,
        heading: '客戶回饋',
        items: [
          typedItem('canvasProof', createKey, {title: '回購三次以上', subtitle: '成分清楚、口感穩定', tag: ''}),
          typedItem('canvasProof', createKey, {title: '家人也愛用', subtitle: '真正融入日常習慣', tag: ''}),
          typedItem('canvasProof', createKey, {title: '新證言', subtitle: '副標說明', tag: ''}),
        ],
      }
    case 'sectionBlock':
      return {
        studioLabel: '新群組',
        showLabelOnSite: false,
        content: [],
      }
    case 'sectionFaq':
      return {
        heading: '常見問題',
        allLabel: '全部',
        items: [{_key: createKey(), _type: 'faqItem', question: '新問題', answer: '請寫回答', category: ''}],
      }
    case 'orthomolFaq':
      return {
        heading: '常見問題',
        allLabel: '全部',
        faqs: [{_key: createKey(), _type: 'faqItem', question: '新問題', answer: '請寫回答', category: ''}],
      }
    default:
      return null
  }
}

type EditableTextProps = {
  value: string
  className?: string
  style?: CSSProperties
  selected?: boolean
  as?: 'div' | 'p' | 'span' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'blockquote'
  placeholder?: string
  onSelect: () => void
  onCommit: (next: string) => void
}

export type BuyforyousCanvasCtx = {
  block: BfyBlock
  /** 畫在別的群組／欄裡（巢狀群組＝色塊／徽章）：外框樣式由這裡畫，不是頁面最外層的群組紙面 */
  nested?: boolean
  selection: {blockKey: string; scope: string; target?: string} | null
  EditableText: (props: EditableTextProps) => ReactNode
  ImageUploader?: (props: {
    label: string
    image?: {url?: string; alt?: string; asset?: {_ref?: string}} | null
    onUploaded: (image: {url?: string; alt?: string; asset?: {_type?: string; _ref?: string}; _type?: string}) => void
    onClear?: () => void
    onSelect?: () => void
    multiple?: boolean
    borderRadius?: string | number
    aspectRatio?: string
    imageWidthPercent?: number
    hoverEffect?: string
    frame?: 'contain'
    onUploadedMany?: (images: Array<{url?: string; alt?: string; asset?: {_ref?: string}}>) => void
    /** 多選時第 2 張起交給這裡（例如場景卡片自己收），不再另外長出圖片積木 */
    onExtraImages?: (images: Array<{url?: string; alt?: string; asset?: {_type?: string; _ref?: string}}>) => void
    /** 只顯示按鈕列（沒有預覽大框） */
    compact?: boolean
  }) => ReactNode
  GalleryUploader?: (props: {
    label: string
    images: Array<{url?: string; alt?: string; asset?: {_ref?: string}; _key?: string}>
    onChange: (images: Array<{url?: string; alt?: string; asset?: {_ref?: string}; _key?: string}>) => void
    onSelect?: () => void
    showGrid?: boolean
  }) => ReactNode
  elementCss: (style?: Record<string, unknown>) => CSSProperties
  getElementStyle: (target: string) => Record<string, unknown>
  isSelected: (target: string) => boolean
  selectElement: (target: string, label: string) => void
  selectBlock?: (key: string, label: string, target?: string) => void
  update: (changes: Partial<BfyBlock>) => void
  updateByKey?: (key: string, changes: Partial<BfyBlock>) => void
  createKey: () => string
  blockLabel: (type: string, block?: BfyBlock) => string
  openBlockPicker?: (
    target:
      | {place: 'column'; columnKey: string; index: number}
      | {place: 'field'; blockKey: string; field: 'content' | 'left' | 'right'; index: number},
  ) => void
  picked?: Record<string, string>
  onPickGallery?: (group: string, src: string) => void
  columnDrag?: {colKey: string; from: number; count: number} | null
  onColumnDrag?: (next: {colKey: string; from: number; count: number} | null) => void
  /**
   * 宿主（components.tsx）才能畫的積木：例如舊版 designBlock multiColumn。
   * 群組內子積木若只走 renderBuyforyousBlock 會得到 null → 畫布空白。
   */
  renderHostBlock?: (block: BfyBlock) => ReactNode | null
}

function SectionHeading({
  ctx,
  showIntro = true,
}: {
  ctx: BuyforyousCanvasCtx
  showIntro?: boolean
}) {
  const {block, EditableText: ET, elementCss, getElementStyle, isSelected, selectElement, update} = ctx
  return (
    <>
      {block.eyebrow !== undefined ? (
        <ET
          className="bfy-eyebrow"
          value={text(block.eyebrow)}
          style={elementCss(getElementStyle('eyebrow'))}
          selected={isSelected('eyebrow')}
          onSelect={() => selectElement('eyebrow', '小標')}
          onCommit={(eyebrow) => update({eyebrow})}
        />
      ) : null}
      <ET
        className="life-title"
        value={text(block.heading || block.title)}
        style={elementCss(getElementStyle('heading'))}
        selected={isSelected('heading')}
        onSelect={() => selectElement('heading', '標題')}
        onCommit={(heading) => update({heading, title: heading})}
      />
      {showIntro ? (
        <ET
          className="life-intro"
          value={text(block.intro || block.subtitle)}
          style={elementCss(getElementStyle('intro'))}
          selected={isSelected('intro')}
          onSelect={() => selectElement('intro', '說明')}
          onCommit={(intro) => update({intro, subtitle: intro})}
        />
      ) : null}
    </>
  )
}

function AddBar({label, onAdd}: {label: string; onAdd: () => void}) {
  return (
    <button type="button" className="array-field-bar" onClick={(e) => { e.stopPropagation(); onAdd() }}>
      + {label}
    </button>
  )
}

function RemoveBtn({onRemove}: {onRemove: () => void}) {
  return (
    <button type="button" className="array-remove-btn" onClick={(e) => { e.stopPropagation(); onRemove() }}>
      −
    </button>
  )
}

type SceneImageInput = {url?: string; alt?: string; asset?: {_type?: string; _ref?: string}}
type SceneImage = {_key: string; _type: 'image'; asset?: {_type: 'reference'; _ref: string}; url?: string; alt?: string}

/** 場景卡片的「更多照片」（第 1 張仍是 image 欄位，維持原本單張外觀）。 */
function sceneExtraImages(item: Record<string, unknown> | undefined): SceneImage[] {
  const list = item && Array.isArray(item.images) ? item.images : []
  return list.filter((image): image is SceneImage => Boolean(image) && typeof image === 'object')
}

function toSceneImage(image: SceneImageInput, createKey: () => string): SceneImage {
  const ref = image.asset?._ref
  return {
    _key: createKey(),
    _type: 'image',
    ...(ref ? {asset: {_type: 'reference' as const, _ref: ref}} : {}),
    ...(image.url ? {url: image.url} : {}),
    alt: image.alt || '',
  }
}

function patchArrayItem<T extends Record<string, unknown>>(
  items: T[] | undefined,
  key: string,
  patch: Partial<T>,
): T[] {
  return (items || []).map((item) => (item._key === key ? {...item, ...patch} : item))
}

function asBlocks(value: unknown): BfyBlock[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is BfyBlock => !!item && typeof item === 'object')
}

function patchBlockList(items: BfyBlock[], key: string, changes: Partial<BfyBlock>): BfyBlock[] {
  return items.map((item) => (item._key === key ? {...item, ...changes} : item))
}

function plainContent(existing: unknown, next: string, createKey: () => string) {
  if (Array.isArray(existing) && existing.length === 1 && existing[0] && typeof existing[0] === 'object') {
    const block = existing[0] as {children?: Array<Record<string, unknown>>}
    const children = Array.isArray(block.children) ? block.children : []
    if (children.length === 1) {
      return [{...existing[0], children: [{...children[0], text: next}]}]
    }
  }
  return [
    {
      _type: 'block',
      _key: createKey(),
      style: 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: createKey(), text: next, marks: []}],
    },
  ]
}

/** displayStyle 欄位 → React CSS（欄位名與 CSS 不同的要換：textColor→color、opacity 百分比→小數；四邊優先於簡寫，與前台 displayStyleInline 一致） */
export function displayStyleCss(display: Record<string, unknown>): CSSProperties {
  const s = (name: string) => {
    const value = display[name]
    if (typeof value === 'number' && Number.isFinite(value)) return `${value}px`
    return typeof value === 'string' && value.trim() ? value.trim() : undefined
  }
  const sides = (kind: 'padding' | 'margin'): CSSProperties => {
    const names = ['Top', 'Right', 'Bottom', 'Left'].map((side) => `${kind}${side}`)
    if (names.some((name) => s(name))) return Object.fromEntries(names.map((name) => [name, s(name) || '0px'])) as CSSProperties
    return s(kind) ? ({[kind]: s(kind)} as CSSProperties) : {}
  }
  const opacity = s('opacity')
  const css: CSSProperties = {
    color: s('textColor'),
    backgroundColor: s('backgroundColor'),
    textAlign: s('textAlign') as CSSProperties['textAlign'],
    fontSize: s('fontSize'),
    fontWeight: s('fontWeight') as CSSProperties['fontWeight'],
    lineHeight: s('lineHeight'),
    letterSpacing: s('letterSpacing'),
    fontStyle: s('fontStyle') as CSSProperties['fontStyle'],
    textDecoration: s('textDecoration'),
    borderRadius: s('borderRadius'),
    borderWidth: s('borderWidth'),
    borderStyle: s('borderStyle') as CSSProperties['borderStyle'],
    borderColor: s('borderColor'),
    borderTop: s('borderTop'),
    borderRight: s('borderRight'),
    borderBottom: s('borderBottom'),
    borderLeft: s('borderLeft'),
    width: s('width'),
    overflow: s('overflow') as CSSProperties['overflow'],
    opacity: opacity ? String(Number.parseInt(opacity, 10) / 100) : undefined,
    ...sides('padding'),
    ...sides('margin'),
  }
  return Object.fromEntries(Object.entries(css).filter(([, value]) => value !== undefined)) as CSSProperties
}

function brickStyle(block: BfyBlock): CSSProperties {
  /** 舊版自動白底框線視為未設定；陰影預設轉成 CSS 變數（與前台 displayStyleInline 一致）。 */
  const display = (block.displayStyle || {}) as Record<string, unknown>
  const {surface: _surface, boxShadow: shadowPreset, ...rest} = effectiveSurfaceStyle(display)
  const shadow = blockShadowVar(shadowPreset)
  const textAlign = rest.textAlign ?? display.textAlign
  const layoutBox = appearanceLayoutBoxStyle(block.appearance, textAlign)
  const style = {
    ...displayStyleCss(rest as Record<string, unknown>),
    ...(shadow ? {boxShadow: shadow} : {}),
    ...(layoutBox || {}),
  } as CSSProperties
  if (style.fontSize) return style
  if (typeof block.fontSize === 'number' && Number.isFinite(block.fontSize) && block.fontSize > 0) {
    return {...style, fontSize: `${block.fontSize}px`}
  }
  return style
}

function brickTextAlign(block: BfyBlock): string {
  const display = (block.displayStyle || {}) as {textAlign?: unknown}
  return String(display.textAlign || block.textAlign || 'left')
}

function mediaOf(block: BfyBlock) {
  return sanityImageUrl(block.image) || (typeof block.imageSrc === 'string' ? block.imageSrc : '')
}

const TEXT_PLACEHOLDERS = new Set([
  '點此編輯文字。可在畫布上方下拉選擇段落或 H2–H6。',
  '點此編輯文字',
])

function BrickText({ctx, block}: {ctx: BuyforyousCanvasCtx; block: BfyBlock}) {
  const selected = ctx.selection?.blockKey === block._key
  const structure = String(block.textStructure || 'paragraph')
  const raw = text(block.text)
  const value = TEXT_PLACEHOLDERS.has(raw.trim()) ? '' : raw
  const sizes = useTextStructureSizes()
  const baseStyle = brickStyle(block)
  /** 沒有手動字級時，用文字結構的預設字級（與前台一致）。 */
  const autoSize = baseStyle.fontSize ? undefined : textStructureDefaultSize(structure, sizes)
  /** 文字元素自己的樣式（前台 textFaceStyle 也讀這個）：例如 HTML 轉積木把 h2／p 的外距歸零 */
  const faceStyle = ownElementCss(block, 'text')
  return (
    <div
      className={`bfy-brick-hit bfy-brick-text is-${structure}${selected ? ' is-selected' : ''}`}
      data-selected={selected ? 'true' : 'false'}
      style={autoSize ? {...baseStyle, fontSize: `${autoSize}px`} : baseStyle}
      onClick={(event) => {
        event.stopPropagation()
        ctx.selectBlock?.(block._key, '文字', 'text')
      }}
    >
      {structure === 'list' ? (
        <InlineRichText
          value={textBlockToPortable(block)}
          placeholder={editorHint(block) || undefined}
          onActivate={() => ctx.selectBlock?.(block._key, '文字', 'text')}
          onChange={(content) => ctx.updateByKey?.(block._key, textBlockLinkPatch(block, content))}
        />
      ) : (
        <ctx.EditableText
          className="bfy-brick-text__value"
          as={textTag(structure)}
          style={faceStyle}
          value={value}
          placeholder={editorHint(block) || undefined}
          selected={selected}
          onSelect={() => ctx.selectBlock?.(block._key, '文字', 'text')}
          onCommit={(next) => ctx.updateByKey?.(block._key, {text: next})}
        />
      )}
    </div>
  )
}

/** 媒體庫回傳 → 積木的 image 欄位（保留 url 讓畫布立即顯示；舊的 imageSrc 只作讀取備援） */
function brickImageChanges(block: BfyBlock, picked: CanvasPickedImage) {
  return {
    image: {_type: 'image', asset: picked.asset, alt: picked.alt || ''},
    imageSrc: picked.url,
    alt: text(block.alt) || picked.alt || '',
  }
}

function BrickImage({
  ctx,
  block,
  activeSrc,
  onPick,
}: {
  ctx: BuyforyousCanvasCtx
  block: BfyBlock
  activeSrc?: string
  onPick: (group: string, src: string) => void
}) {
  const selected = ctx.selection?.blockKey === block._key
  const role = String(block.galleryRole || '')
  const group = String(block.galleryGroup || '')
  const own = mediaOf(block)
  const src = role === 'main' && activeSrc ? activeSrc : own
  const radius = String(block.borderRadius || '0') === '999' ? '9999px' : `${parseInt(String(block.borderRadius || '0'), 10) || 0}px`
  const alignMargins = alignHorizontalMargins(brickTextAlign(block))
  const select = () => {
    ctx.selectBlock?.(block._key, role === 'main' ? '圖文' : '圖片', 'image')
    if (role === 'thumb' && group && own) onPick(group, own)
  }
  return (
    <div
      className={`bfy-brick-hit bfy-brick-image${role === 'thumb' ? ' is-thumb' : ''}${selected ? ' is-selected' : ''}`}
      data-selected={selected ? 'true' : 'false'}
      style={brickStyle(block)}
      onClick={(event) => {
        event.stopPropagation()
        select()
      }}
    >
      <ImageAnchor blockKey={block._key}>
        <CanvasImage
          label={role === 'main' ? '圖文配圖' : '圖片'}
          src={src}
          alt={text(block.alt)}
          className="bfy-brick-image__media"
          imgClassName="bfy-brick-image__img"
          imgSizing={{
            width: `${Number(block.imageWidthPercent) || 100}%`,
            aspectRatio: block.aspectRatio && String(block.aspectRatio) !== 'auto' ? String(block.aspectRatio) : undefined,
            borderRadius: radius,
            ...alignMargins,
          }}
          empty={editorHint(block) || '＋ 圖片'}
          testId="brick-image"
          onActivate={select}
          onPick={(picked) => ctx.updateByKey?.(block._key, brickImageChanges(block, picked))}
        />
      </ImageAnchor>
    </div>
  )
}

function useShopButtonLabel(role: unknown, label: string) {
  const client = useClient({apiVersion: '2024-01-01'})
  const [fallback, setFallback] = useState('')
  useEffect(() => {
    if (label || (role !== 'cart' && role !== 'pay')) return
    let live = true
    client
      .fetch<{addIntent?: string; payAtm?: string} | null>(`*[_id == "siteSettings"][0].shopUi{addIntent, payAtm}`)
      .then((ui) => {
        if (!live || !ui) return
        setFallback(role === 'cart' ? ui.addIntent || '' : ui.payAtm || '')
      })
      .catch(() => undefined)
    return () => {
      live = false
    }
  }, [client, label, role])
  return label || fallback
}

function buttonRoleOf(block: BfyBlock): string {
  const role = stegaClean(String(block.buttonRole || ''))
  if (role === 'cart' || role === 'pay') return role
  const href = stegaClean(String(block.href || ''))
  if (href.startsWith('/shop/cart')) return 'cart'
  if (href.startsWith('/pay/transfer')) return 'pay'
  return ''
}

function BrickButton({ctx, block}: {ctx: BuyforyousCanvasCtx; block: BfyBlock}) {
  const selected = ctx.selection?.blockKey === block._key
  const shown = useShopButtonLabel(buttonRoleOf(block), stegaClean(text(block.label)).trim())
  return (
    <div
      className={`bfy-brick-btn${selected ? ' is-selected' : ''}`}
      data-selected={selected ? 'true' : 'false'}
      style={brickStyle(block)}
      onClick={(event) => {
        event.stopPropagation()
        ctx.selectBlock?.(block._key, '按鈕')
      }}
    >
      <ctx.EditableText
        value={shown}
        placeholder={editorHint(block) || undefined}
        selected={selected}
        onSelect={() => ctx.selectBlock?.(block._key, '按鈕')}
        onCommit={(label) => ctx.updateByKey?.(block._key, {label})}
      />
    </div>
  )
}

function imageRecord(block: BfyBlock) {
  const image = block.image && typeof block.image === 'object' ? (block.image as {url?: string; alt?: string; asset?: {_ref?: string}}) : undefined
  const src = mediaOf(block)
  return {
    _key: block._key,
    _type: 'image',
    ...(image || {}),
    url: image?.url || src,
    alt: text(block.alt || image?.alt),
  }
}

/** 子積木自己的 elementStyles（不是外層多重欄位的） */
function ownElementStyle(block: BfyBlock, target: string): Record<string, unknown> {
  const entries = Array.isArray(block.elementStyles) ? (block.elementStyles as Array<{target?: unknown; style?: unknown}>) : []
  const entry = entries.find((item) => item?.target === target)
  return entry?.style && typeof entry.style === 'object' ? (entry.style as Record<string, unknown>) : {}
}

function ownElementCss(block: BfyBlock, target: string): CSSProperties | undefined {
  const style = ownElementStyle(block, target)
  return Object.keys(style).length ? displayStyleCss(style) : undefined
}

function childCtx(ctx: BuyforyousCanvasCtx, block: BfyBlock): BuyforyousCanvasCtx {
  return {
    ...ctx,
    block,
    getElementStyle: (target) => ownElementStyle(block, target),
    update: (changes) => ctx.updateByKey?.(block._key, changes),
    isSelected: (target) => ctx.selection?.blockKey === block._key && ctx.selection?.target === target,
    selectElement: (target, label) => ctx.selectBlock?.(block._key, label, target),
  }
}

function BrickFigure({ctx, block}: {ctx: BuyforyousCanvasCtx; block: BfyBlock}) {
  const selected = ctx.selection?.blockKey === block._key
  const src = mediaOf(block)
  const alignMargins = alignHorizontalMargins(brickTextAlign(block))
  const select = () => ctx.selectBlock?.(block._key, '圖文', 'image')
  return (
    <div
      className={`bfy-brick-hit bfy-brick-image${selected ? ' is-selected' : ''}`}
      style={brickStyle(block)}
      onClick={(event) => {
        event.stopPropagation()
        select()
      }}
    >
      <ImageAnchor blockKey={block._key}>
        <CanvasImage
          label="圖文配圖"
          src={src}
          alt={text(block.alt)}
          className="bfy-brick-image__media"
          imgClassName="bfy-brick-image__img bfy-brick-image__img--full"
          imgSizing={{width: '100%', ...alignMargins}}
          testId="brick-figure-image"
          onActivate={select}
          onPick={(picked) => ctx.updateByKey?.(block._key, brickImageChanges(block, picked))}
        />
      </ImageAnchor>
      {text(block.heading) ? <strong>{text(block.heading)}</strong> : null}
      {text(block.intro) ? <p>{text(block.intro)}</p> : null}
    </div>
  )
}

function BrickLibrary({ctx, block}: {ctx: BuyforyousCanvasCtx; block: BfyBlock}) {
  const Gallery = ctx.GalleryUploader
  const rawImages = asBlocks(block.images)
  const images = rawImages.map((item) => {
    const asset =
      item.asset && typeof item.asset === 'object' && typeof (item.asset as {_ref?: unknown})._ref === 'string'
        ? {_ref: (item.asset as {_ref: string})._ref}
        : undefined
    return {
      _key: typeof item._key === 'string' ? item._key : undefined,
      _type: typeof item._type === 'string' ? item._type : 'galleryImage',
      url: mediaOf(item) || (typeof item.url === 'string' ? item.url : ''),
      alt: text(item.alt),
      description: text(item.description),
      caption: text(item.caption),
      imageWidthPercent: typeof item.imageWidthPercent === 'number' ? item.imageWidthPercent : undefined,
      imageHeight: typeof item.imageHeight === 'number' ? item.imageHeight : undefined,
      aspectRatio: typeof item.aspectRatio === 'string' ? item.aspectRatio : undefined,
      borderRadius:
        typeof item.borderRadius === 'string' || typeof item.borderRadius === 'number'
          ? item.borderRadius
          : undefined,
      hoverEffect: typeof item.hoverEffect === 'string' ? item.hoverEffect : undefined,
      ...(item.image && typeof item.image === 'object' ? {image: item.image as object} : {}),
      ...(asset ? {asset} : {}),
    }
  })
  /** 有網址的圖（保留在 images 的原始位置，刪除／替換才不會錯位） */
  const shots = images.map((item, index) => ({src: item.url, index})).filter((shot) => Boolean(shot.src))
  const [active, setActive] = useState(0)
  const safeActive = Math.min(active, Math.max(0, shots.length - 1))
  const activeShot = shots[safeActive]
  const main = activeShot?.src || ''
  const activeItem = activeShot ? images[activeShot.index] : images[0]
  const activeDesc = text(activeItem?.description)
  const activeStyle = imageDisplayStyleRecord({
    imageWidthPercent: activeItem?.imageWidthPercent ?? 100,
    aspectRatio: activeItem?.aspectRatio ?? '1 / 1',
    borderRadius: activeItem?.borderRadius ?? '0',
    hoverEffect: activeItem?.hoverEffect ?? 'none',
    displayStyle: block.displayStyle,
    textAlign: brickTextAlign(block),
  }) as CSSProperties
  const activeHover = imageHoverClassName({
    hoverEffect: activeItem?.hoverEffect ?? 'none',
  })
  const writeImages = (
    next: Array<{
      _key?: string
      url?: string
      alt?: string
      description?: string
      caption?: string
      imageWidthPercent?: number
      imageHeight?: number
      aspectRatio?: string
      borderRadius?: string | number
      hoverEffect?: string
      asset?: {_type?: string; _ref?: string}
      image?: unknown
    }>,
  ) => {
    const merged = mergeGalleryItems(images as Array<(typeof next)[number]>, next, ctx.createKey)
    ctx.updateByKey?.(block._key, {
      images: merged.map((item) => {
        const asset = item.asset || (item.image as {asset?: {_type?: string; _ref?: string}} | undefined)?.asset
        return {
          _key: item._key,
          _type: 'galleryImage',
          asset: asset ? {_type: 'reference', _ref: asset._ref} : undefined,
          image: asset ? {_type: 'image', asset: {_type: 'reference', _ref: asset._ref}, alt: item.alt || ''} : item.image,
          url: item.url,
          alt: item.alt || '',
          description: item.description ?? '',
          caption: item.caption ?? '',
          imageWidthPercent: item.imageWidthPercent ?? 100,
          imageHeight: item.imageHeight,
          aspectRatio: item.aspectRatio ?? '1 / 1',
          borderRadius: item.borderRadius ?? '0',
          hoverEffect: item.hoverEffect ?? 'none',
        }
      }),
      // 圖庫清空時一併清掉舊的單張主圖（否則右欄仍顯示 1 張、前台也會冒出舊圖）
      image: merged[0]?.asset?._ref
        ? {_type: 'image', asset: {_type: 'reference', _ref: merged[0].asset._ref}, alt: merged[0].alt || ''}
        : merged.length
          ? block.image
          : undefined,
      galleryRole: 'gallery',
    })
  }
  return (
    <div
      className="bfy-brick-hit bfy-gallery"
      style={brickStyle(block)}
      onClick={(event) => {
        event.stopPropagation()
        ctx.selectBlock?.(block._key, '圖片／圖庫', 'image')
      }}
    >
      {!shots.length && editorHint(block) ? <p className="bfy-empty-hint">{editorHint(block)}</p> : null}
      {main && activeShot ? (
        <div className="bfy-gallery__frame">
          <CanvasImage
            label="這張圖"
            src={main}
            alt={activeItem?.alt || ''}
            className="bfy-gallery__main-wrap"
            imgClassName={`bfy-gallery__main ${activeHover}`.trim()}
            imgSizing={activeStyle}
            extras="none"
            testId="gallery-main-image"
            onActivate={() => ctx.selectBlock?.(block._key, '圖片／圖庫', 'image')}
            onPick={(picked) =>
              writeImages(
                images.map((item, index) =>
                  index === activeShot.index
                    ? {...item, url: picked.url, asset: picked.asset, image: undefined, alt: item.alt || picked.alt || ''}
                    : item,
                ),
              )
            }
          />
          {activeDesc ? <p className="bfy-gallery__desc">{activeDesc}</p> : null}
        </div>
      ) : null}
      {shots.length > 0 ? (
        <div className="bfy-gallery__thumbs">
          {shots.map((shot, position) => (
            <button
              key={images[shot.index]?._key || `shot-${shot.index}`}
              type="button"
              className={position === safeActive ? 'is-active' : ''}
              data-testid="gallery-thumb"
              title="點一下在上方顯示這張；點上方大圖即可更換"
              onClick={(event) => {
                event.stopPropagation()
                setActive(position)
                ctx.selectBlock?.(block._key, '圖片／圖庫', 'image')
              }}
            >
              <img src={shot.src} alt="" />
              <span
                className="bfy-thumb-remove"
                role="button"
                data-testid="gallery-thumb-remove"
                aria-label="移除此圖"
                onClick={(event) => {
                  event.stopPropagation()
                  setActive((current) => (position < current ? current - 1 : current))
                  writeImages(images.filter((_, imageIndex) => imageIndex !== shot.index))
                }}
              >
                ×
              </span>
            </button>
          ))}
        </div>
      ) : null}
      {Gallery ? (
        <Gallery
          label="多選上傳圖庫"
          showGrid={false}
          images={images}
          onSelect={() => ctx.selectBlock?.(block._key, '圖片／圖庫', 'image')}
          onChange={writeImages}
        />
      ) : (
        <span>{images.length} 張圖</span>
      )}
    </div>
  )
}

function ThumbRowEditor({ctx, row}: {ctx: BuyforyousCanvasCtx; row: BfyBlock}) {
  const Gallery = ctx.GalleryUploader
  const shots = asBlocks(row.columns).flatMap((col) =>
    asBlocks(col.content).filter((child) => child._type === 'inlineImage' || child._type === 'richTextSection'),
  )
  const images = shots.map((shot) => imageRecord(shot))
  const write = (next: Array<{url?: string; alt?: string; asset?: {_ref?: string}; _key?: string}>) => {
    const group = String(shots[0]?.galleryGroup || row.galleryGroup || '')
    const columns = next.map((image, index) => {
      const shot = shots[index]
      const column = asBlocks(row.columns)[index]
      return {
        _key: column?._key || ctx.createKey(),
        _type: 'canvasColumn',
        content: [
          {
            _key: shot?._key || ctx.createKey(),
            _type: 'inlineImage',
            galleryRole: 'thumb',
            galleryGroup: group,
            alt: image.alt || text(shot?.alt),
            image: image.asset ? {_type: 'image', asset: image.asset, alt: image.alt || ''} : shot?.image,
            ...(image.url ? {imageSrc: image.url} : {}),
            imageWidthPercent: 100,
            aspectRatio: '1 / 1',
            borderRadius: '0',
            hoverEffect: 'none',
          },
        ],
      }
    })
    ctx.updateByKey?.(row._key, {columns, columnCount: columns.length, rowRole: 'thumbs'})
  }
  return (
    <div
      className="bfy-brick-hit"
      onClick={(event) => {
        event.stopPropagation()
        ctx.selectBlock?.(row._key, '圖片／圖庫')
      }}
    >
      {Gallery ? (
        <Gallery label="圖庫縮圖" images={images} onSelect={() => ctx.selectBlock?.(row._key, '圖片／圖庫')} onChange={write} />
      ) : (
        <span>{images.length} 張縮圖</span>
      )}
    </div>
  )
}

function OptionTags({ctx, items}: {ctx: BuyforyousCanvasCtx; items: BfyBlock[]}) {
  return (
    <div className="bfy-wrap bfy-tags" onClick={(event) => event.stopPropagation()}>
      <div className="bfy-tag-list">
        {items.map((item) => (
          <span key={item._key} className="bfy-tag-chip">
            <ctx.EditableText
              value={text(item.label)}
              selected={ctx.selection?.blockKey === item._key}
              onSelect={() => ctx.selectBlock?.(item._key, '標籤')}
              onCommit={(label) => ctx.updateByKey?.(item._key, {label})}
            />
          </span>
        ))}
      </div>
    </div>
  )
}

function moveChunk<T>(list: T[], from: number, count: number, to: number): T[] {
  const next = [...list]
  const chunk = next.splice(from, count)
  const index = from < to ? to - count + 1 : to
  next.splice(Math.max(0, index), 0, ...chunk)
  return next
}

function blockHeading(block: BfyBlock): string {
  return String(block.heading || '')
}

function isMemberBoard(block: BfyBlock): boolean {
  if (block._key === 'member-board') return true
  return asBlocks(block.columns).some((col) =>
    asBlocks(col.content).some((item) => /^(nav:|nav-group:|profile:|brand:|stat:|action:|welcome:)/.test(blockHeading(item))),
  )
}

function MemberDeskText({
  ctx,
  block,
  className,
  as,
}: {
  ctx: BuyforyousCanvasCtx
  block: BfyBlock
  className?: string
  as?: 'div' | 'p' | 'span' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'blockquote'
}) {
  const selected = ctx.selection?.blockKey === block._key
  return (
    <ctx.EditableText
      className={className}
      as={as}
      value={text(block.text)}
      selected={selected}
      onSelect={() => ctx.selectBlock?.(block._key, '文字', 'text')}
      onCommit={(next) => ctx.updateByKey?.(block._key, {text: next})}
    />
  )
}

function MemberDeskCanvas({ctx}: {ctx: BuyforyousCanvasCtx}) {
  const columns = asBlocks(ctx.block.columns)
  const left = asBlocks(columns[0]?.content)
  const middle = asBlocks(columns[1]?.content)
  const right = asBlocks(columns[2]?.content)
  const brandMark = left.find((block) => blockHeading(block) === 'brand:mark')
  const brandName = left.find((block) => blockHeading(block) === 'brand:name')
  const save = middle.find((block) => blockHeading(block) === 'action:save')
  const logout = middle.find((block) => blockHeading(block) === 'action:logout')
  const welcome = middle.find((block) => blockHeading(block) === 'welcome:line')
  const stats = middle.filter((block) => blockHeading(block).startsWith('stat:'))
  const middleCopy = middle.filter((block) => {
    const key = blockHeading(block)
    return !key.startsWith('stat:') && !key.startsWith('action:') && !key.startsWith('welcome:')
  })
  const profileOf = (blocks: BfyBlock[]) => blocks.filter((block) => blockHeading(block).startsWith('profile:'))
  const titlesOf = (blocks: BfyBlock[]) => blocks.filter((block) => /^h[1-6]$/.test(String(block.textStructure || '')))
  return (
    <div className="bfy-member-desk" onClick={(event) => event.stopPropagation()}>
      <aside className="bfy-member-nav">
        <p className="bfy-member-brand">
          {brandMark ? <MemberDeskText ctx={ctx} block={brandMark} as="span" /> : null}
          {brandName ? <MemberDeskText ctx={ctx} block={brandName} as="span" /> : null}
        </p>
        <nav>
          {left.map((block) => {
            const key = blockHeading(block)
            if (key.startsWith('nav-group:')) {
              return <MemberDeskText key={block._key} ctx={ctx} block={block} className="bfy-member-group" as="p" />
            }
            if (!key.startsWith('nav:')) return null
            return (
              <div key={block._key} className={key === 'nav:home' ? 'bfy-member-link is-active' : 'bfy-member-link'}>
                <MemberDeskText ctx={ctx} block={block} as="span" />
              </div>
            )
          })}
        </nav>
      </aside>
      <div className="bfy-member-main">
        <section className="bfy-member-card">
          {titlesOf(left).map((block) => (
            <MemberDeskText key={block._key} ctx={ctx} block={block} as={textTag(String(block.textStructure || 'paragraph'))} />
          ))}
          {profileOf(left).map((block) => (
            <label key={block._key}>
              <MemberDeskText ctx={ctx} block={block} as="span" />
              <input readOnly tabIndex={-1} />
            </label>
          ))}
        </section>
        <section className="bfy-member-card">
          {middleCopy.map((block) => (
            <MemberDeskText
              key={block._key}
              ctx={ctx}
              block={block}
              as={textTag(String(block.textStructure || 'paragraph'))}
            />
          ))}
          {welcome ? <MemberDeskText ctx={ctx} block={welcome} as={textTag(String(welcome.textStructure || 'paragraph'))} /> : null}
          {stats.length ? (
            <div className="bfy-member-stats">
              {stats.map((block) => (
                <div key={block._key}>
                  <strong>0</strong>
                  <MemberDeskText ctx={ctx} block={block} as="span" />
                </div>
              ))}
            </div>
          ) : null}
        </section>
        <section className="bfy-member-card">
          {titlesOf(right).map((block) => (
            <MemberDeskText key={block._key} ctx={ctx} block={block} as={textTag(String(block.textStructure || 'paragraph'))} />
          ))}
          {profileOf(right).map((block) => (
            <label key={block._key}>
              <MemberDeskText ctx={ctx} block={block} as="span" />
              <input readOnly tabIndex={-1} />
            </label>
          ))}
        </section>
        {save ? (
          <button type="button" className="bfy-member-save">
            <MemberDeskText ctx={ctx} block={save} as="span" />
          </button>
        ) : null}
        {logout ? (
          <button type="button" className="bfy-member-out">
            <MemberDeskText ctx={ctx} block={logout} as="span" />
          </button>
        ) : null}
      </div>
    </div>
  )
}

/** 編輯器預覽：主視覺「顯示商品組合價格」直接讀本商品 packs。 */
function ColumnsCanvas({ctx}: {ctx: BuyforyousCanvasCtx}) {
  const toolbarHost = useBlockToolbarHost()
  if (isMemberBoard(ctx.block)) return <MemberDeskCanvas ctx={ctx} />
  if (ctx.block.rowRole === 'thumbs') return <ThumbRowEditor ctx={ctx} row={ctx.block} />
  const picked = ctx.picked || {}
  const drag = ctx.columnDrag || null
  const columns = asBlocks(ctx.block.columns)
  const layoutId = stegaClean(String(ctx.block.columnLayout ?? ''))
  const gridRef = useRef<HTMLDivElement | null>(null)
  const [livePercents, setLivePercents] = useState<number[] | null>(null)

  /** 新增多重欄位後先選分幾欄；欄內不預塞子積木 */
  if (!layoutId) {
    const applyLayout = (id: string) => {
      ctx.updateByKey?.(ctx.block._key, canvasColumnsFromLayout(id, ctx.createKey))
    }
    return (
      <div
        className="bfy-brick-row bfy-brick-row--pick"
        data-testid={`canvas-columns-pick-${ctx.block._key}`}
        onClick={(event) => {
          event.stopPropagation()
          ctx.selectBlock?.(ctx.block._key, '多重欄位')
        }}
      >
        <ColumnLayoutPicker onSelect={applyLayout} onSkip={() => applyLayout('100')} />
      </div>
    )
  }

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
  const ratioLabel = columnRatioLabel(percents, layoutId, Boolean(livePercents))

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
      ctx.updateByKey?.(ctx.block._key, {
        columns: nextColumns,
        columnLayout: 'custom',
        columnCount: nextColumns.length,
      })
    }
    handle.addEventListener('pointermove', onMove)
    handle.addEventListener('pointerup', onUp)
    handle.addEventListener('pointercancel', onUp)
  }

  const mediaRight = stegaClean(String(ctx.block.mediaSide ?? '')) === 'right'
  const template = percents.map((p) => `minmax(0, ${p}%)`).join(' ')
  const renderNode = (block: BfyBlock): ReactNode => {
    if (block._type === 'canvasColumns') {
      if (block.rowRole === 'thumbs') return <ThumbRowEditor key={block._key} ctx={ctx} row={block} />
      return <ColumnsCanvas key={block._key} ctx={{...ctx, block}} />
    }
    if (block._type === 'textBlock') return <BrickText key={block._key} ctx={ctx} block={block} />
    if (block._type === 'inlineImage') {
      return (
        <BrickImage
          key={block._key}
          ctx={ctx}
          block={block}
          activeSrc={picked[String(block.galleryGroup || '')]}
          onPick={(group, src) => ctx.onPickGallery?.(group, src)}
        />
      )
    }
    if (block._type === 'richTextSection') return <BrickFigure key={block._key} ctx={ctx} block={block} />
    if (block._type === 'imageSection') return <BrickLibrary key={block._key} ctx={ctx} block={block} />
    if (block._type === 'inlineButton') return <BrickButton key={block._key} ctx={ctx} block={block} />
    return renderBuyforyousBlock(block._type, childCtx(ctx, block))
  }
  const writeColumn = (col: BfyBlock, content: BfyBlock[]) => ctx.updateByKey?.(col._key, {content})
  const renderColumnBody = (col: BfyBlock) => {
    const nodes = asBlocks(col.content)
    const rendered: ReactNode[] = []
    for (let index = 0; index < nodes.length; index += 1) {
      const node = nodes[index]
      let count = 1
      let nodeView: ReactNode = null
      if (node._type === 'inlineButton' && node.optionGroup) {
        const group = String(node.optionGroup)
        const cluster = [node]
        let next = index + 1
        while (next < nodes.length && nodes[next]._type === 'inlineButton' && String(nodes[next].optionGroup || '') === group) {
          cluster.push(nodes[next])
          next += 1
        }
        count = cluster.length
        nodeView = <OptionTags ctx={ctx} items={cluster} />
      } else {
        nodeView = renderNode(node)
      }
      if (nodeView) {
        const from = index
        rendered.push(
          <div
            key={node._key}
            className={`bfy-col-child${drag?.colKey === col._key && drag.from === from ? ' is-dragging' : ''}`}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault()
              event.stopPropagation()
              if (drag && drag.colKey === col._key) {
                /** 同欄：沿用成組搬移（選項按鈕一起走） */
                if (drag.from !== from) writeColumn(col, moveChunk(asBlocks(col.content), drag.from, drag.count, from))
                ctx.onColumnDrag?.(null)
                return
              }
              /** 跨欄／跨容器：交給樹狀搬移，放在這顆前面 */
              ctx.onColumnDrag?.(null)
              toolbarHost?.dropOn(node._key)
            }}
          >
            {/* 浮動工具列取代原本的 ↕／×：拖曳 handle 沿用欄位的成組拖曳模型 */}
            <InsertMarker spot={{place: 'column', columnKey: col._key, index: from}} />
            <BlockToolbarSlot blockKey={node._key} onHandleDragStart={() => ctx.onColumnDrag?.({colKey: col._key, from, count})} />
            <div className="bfy-col-body">
              <ImageAnchor blockKey={node._key}>{nodeView}</ImageAnchor>
            </div>
          </div>,
        )
      }
      index += count - 1
    }
    return rendered
  }
  const shellBg =
    sanityImageUrl(ctx.block.backgroundImage) ||
    (typeof ctx.block.background === 'string' && /^https?:\/\//i.test(ctx.block.background)
      ? ctx.block.background
      : '')
  const selectShell = () => ctx.selectBlock?.(ctx.block._key, '多重欄位')
  const selectColumnShell = (columnKey: string) =>
    ctx.selectBlock?.(ctx.block._key, '欄位', `column:${columnKey}:shell`)
  const shellSelected =
    ctx.selection?.blockKey === ctx.block._key &&
    (!ctx.selection?.target || !String(ctx.selection.target).startsWith('column:'))
  const columnShellSelected = (columnKey: string) =>
    ctx.selection?.blockKey === ctx.block._key && ctx.selection?.target === `column:${columnKey}:shell`

  return (
    <div
      className={`bfy-columns-shell${shellBg ? ' has-shell-bg' : ''}${shellSelected ? ' is-selected' : ''}`}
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
      data-testid={`canvas-columns-${ctx.block._key}`}
      onClick={(event) => {
        event.stopPropagation()
        selectShell()
      }}
    >
      <div
        className="multi-column-toolbar"
        onClick={(event) => {
          event.stopPropagation()
          selectShell()
        }}
      >
        <span className="multi-column-title" data-testid={`column-ratio-label-${ctx.block._key}`}>
          {ratioLabel}
        </span>
        <button
          type="button"
          className="column-layout-skip"
          data-testid={`column-repick-${ctx.block._key}`}
          onClick={(event) => {
            event.preventDefault()
            event.stopPropagation()
            ctx.updateByKey?.(ctx.block._key, {
              columnLayout: undefined,
              columnCount: 0,
              columns: [],
            })
          }}
        >
          重選分欄
        </button>
      </div>
      <div
        ref={gridRef}
        className={`bfy-brick-row${ctx.block.rowRole === 'thumbs' ? ' is-thumbs' : ''}${livePercents ? ' is-resizing' : ''}`}
        style={{
          gridTemplateColumns: template || undefined,
          direction: mediaRight ? 'rtl' : undefined,
          ...(Number.isFinite(Number(ctx.block.columnGap)) && ctx.block.columnGap !== undefined && ctx.block.columnGap !== null && ctx.block.columnGap !== ''
            ? {gap: `${Number(ctx.block.columnGap)}px`}
            : {}),
          ...(['center', 'end', 'stretch'].includes(String(ctx.block.columnAlign || '')) ? {alignItems: String(ctx.block.columnAlign)} : {}),
        }}
      >
        {columns.map((col, columnIndex) => (
          <div
            key={col._key}
            className={`bfy-brick-col${columnShellSelected(col._key) ? ' is-selected' : ''}`}
            data-selected={columnShellSelected(col._key) ? 'true' : 'false'}
            style={{
              ...brickStyle(col),
              ...(mediaRight ? {direction: 'ltr' as const} : {}),
              ...(Number.isFinite(Number(ctx.block.stackGap)) && ctx.block.stackGap !== undefined && ctx.block.stackGap !== null && ctx.block.stackGap !== ''
                ? {rowGap: `${Number(ctx.block.stackGap)}px`}
                : {}),
            }}
            {...containerDropProps(toolbarHost, () => ({place: 'column', columnKey: col._key, index: asBlocks(col.content).length}))}
            onClick={(event) => {
              event.stopPropagation()
              const node = event.target as HTMLElement | null
              if (node?.closest('button, a, input, textarea, select, .canvas-insert-add, .bfy-col-child')) {
                return
              }
              selectColumnShell(col._key)
            }}
          >
            {columnIndex < columns.length - 1 ? (
              <span
                role="separator"
                aria-orientation="vertical"
                aria-label="拖曳調整欄寬"
                title="拖曳調整欄寬"
                className="multi-column-resizer"
                data-testid={`column-resizer-${ctx.block._key}-${columnIndex}`}
                onPointerDown={(event) => startResize(event, columnIndex)}
                onClick={(event) => event.stopPropagation()}
              />
            ) : null}
            {renderColumnBody(col)}
            <InsertMarker spot={{place: 'column', columnKey: col._key, index: asBlocks(col.content).length}} />
            <div className="bfy-col-plus" onClick={(event) => event.stopPropagation()}>
              <button
                type="button"
                className="column-empty-add"
                title="在此欄加入積木"
                onClick={(event) => {
                  event.stopPropagation()
                  ctx.openBlockPicker?.({
                    place: 'column',
                    columnKey: col._key,
                    index: asBlocks(col.content).length,
                  })
                }}
              >
                +
              </button>
              <ContainerPasteButton
                spot={{place: 'column', columnKey: col._key, index: asBlocks(col.content).length}}
                testId={`col-paste-${col._key}`}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function CanvasDesignButtonGroup({
  items,
  isGroupSelected = false,
  isSelected,
  EditableText: ET,
  createKey,
  onSelectGroup,
  onSelect,
  onItems,
  styleFor,
  groupStyle,
}: {
  items: LabeledItem[]
  isGroupSelected?: boolean
  isSelected: (itemKey: string) => boolean
  EditableText: BuyforyousCanvasCtx['EditableText']
  createKey: () => string
  onSelectGroup?: () => void
  onSelect: (itemKey: string) => void
  onItems: (items: LabeledItem[]) => void
  styleFor?: (itemKey: string) => CSSProperties
  /** 整組外距／排列，寫在組外殼，不是單顆按鈕 */
  groupStyle?: CSSProperties
}) {
  return (
    <div
      className={`design-button-group${isGroupSelected ? ' is-selected' : ''}`}
      data-testid="design-button-group"
      style={groupStyle}
      title={onSelectGroup ? '點空白處選取整組（調外距）；點單顆按鈕改該顆框線／填色' : undefined}
      onClick={(event) => {
        event.stopPropagation()
        // 點組內空白才選整組；不要再塞「選取按鈕組外框」假按鈕
        if (event.target === event.currentTarget) onSelectGroup?.()
      }}
    >
      {items.map((item, index) => {
        const key = String(item._key || `btn_${index}`)
        return (
          <div
            key={key}
            className="design-button-chip-row"
            data-button-key={key}
            onClick={(event) => {
              event.stopPropagation()
              const node = event.target as HTMLElement | null
              if (node?.closest('[contenteditable="true"], button, a')) return
              onSelect(key)
            }}
          >
            <ET
              className="design-button-chip"
              value={text(item.label || item.title, '按鈕')}
              style={styleFor?.(key)}
              selected={isSelected(key)}
              onSelect={() => onSelect(key)}
              onCommit={(label) => onItems(patchLabeledItems(items, key, {label, title: label}))}
            />
            <RemoveBtn onRemove={() => onItems(items.filter((entry) => String(entry._key || '') !== key))} />
          </div>
        )
      })}
      <AddBar
        label="新增按鈕"
        onAdd={() =>
          onItems([...items, {_key: createKey(), title: '新按鈕', label: '新按鈕', url: '#'}])
        }
      />
    </div>
  )
}

function FaqBrick({ctx}: {ctx: BuyforyousCanvasCtx}) {
  const {block, EditableText: ET, elementCss, getElementStyle, isSelected, selectElement, update, createKey} = ctx
  const items = rowItems(block)
  const categories = Array.isArray(block.categories)
    ? block.categories.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    : []
  return (
    <section className="bfy-wrap bfy-faq">
      <ET
        className="bfy-faq-heading"
        as="h2"
        value={editorHint(block) ? text(block.heading) : text(block.heading, '常見問題')}
        placeholder={editorHint(block) || undefined}
        style={elementCss(getElementStyle('heading'))}
        selected={isSelected('heading')}
        onSelect={() => selectElement('heading', 'FAQ 標題')}
        onCommit={(heading) => update({heading})}
      />
      {categories.length ? (
        <div className="bfy-faq-chips">
          <span>{text(block.allLabel, '全部')}</span>
          {categories.map((item) => (
            <span key={item}>{item}</span>
          ))}
        </div>
      ) : null}
      {items.length === 0 ? <p className="bfy-empty-hint">尚無問答。用下方「新增問答」加入題目與回答。</p> : null}
      <div className="bfy-faq-list">
        {items.map((item, index) => {
          const key = String(item._key || `faq_${index}`)
          return (
            <article key={key} className="bfy-faq-item">
              <ET
                className="bfy-faq-q"
                as="h3"
                value={editorHint(item) ? text(item.question) : text(item.question, '新問題')}
                placeholder={editorHint(item) || undefined}
                style={elementCss(getElementStyle(`item:${key}:question`))}
                selected={isSelected(`item:${key}:question`)}
                onSelect={() => selectElement(`item:${key}:question`, '問題')}
                onCommit={(question) => update({items: patchArrayItem(items, key, {question})})}
              />
              <ET
                className="bfy-faq-a"
                as="p"
                value={editorHint(item, true) ? text(item.answer) : text(item.answer, '回答')}
                placeholder={editorHint(item, true) || undefined}
                style={elementCss(getElementStyle(`item:${key}:answer`))}
                selected={isSelected(`item:${key}:answer`)}
                onSelect={() => selectElement(`item:${key}:answer`, '回答')}
                onCommit={(answer) => update({items: patchArrayItem(items, key, {answer})})}
              />
              <RemoveBtn onRemove={() => update({items: items.filter((entry) => String(entry._key || '') !== key)})} />
            </article>
          )
        })}
      </div>
      <AddBar
        label="新增問答"
        onAdd={() =>
          update({
            items: [
              ...items,
              {_key: createKey(), _type: 'faqItem', question: '新問題', answer: '請寫回答', category: ''},
            ],
          })
        }
      />
    </section>
  )
}

export function renderBuyforyousBlock(type: string, ctx: BuyforyousCanvasCtx): ReactNode | null {
  const {block, EditableText: ET, elementCss, getElementStyle, isSelected, selectElement, update, createKey} = ctx
  if (type === 'interactiveSpecBlock') return <InteractiveSpecEditor ctx={ctx} />
  if (type === 'designBlock' && block.designKind === 'buttonGroup') {
    const items = (Array.isArray(block.items) ? block.items : []) as LabeledItem[]
    return (
      <CanvasDesignButtonGroup
        items={items}
        isGroupSelected={ctx.selection?.blockKey === block._key && ctx.selection?.scope === 'section'}
        isSelected={(itemKey) =>
          ctx.selection?.blockKey === block._key && ctx.selection?.target === designButtonTarget(itemKey)
        }
        EditableText={ET}
        createKey={createKey}
        onSelectGroup={() => ctx.selectBlock?.(block._key, '按鈕組')}
        onSelect={(itemKey) => ctx.selectBlock?.(block._key, '按鈕', designButtonTarget(itemKey))}
        onItems={(next) => update({items: next})}
        styleFor={(itemKey) => elementCss(getElementStyle(designButtonTarget(itemKey)))}
        groupStyle={{
          ...(typeof block.displayStyle?.margin === 'string' ? {margin: block.displayStyle.margin} : {}),
          ...(typeof block.displayStyle?.marginTop === 'string' ? {marginTop: block.displayStyle.marginTop} : {}),
          ...(typeof block.displayStyle?.marginRight === 'string' ? {marginRight: block.displayStyle.marginRight} : {}),
          ...(typeof block.displayStyle?.marginBottom === 'string' ? {marginBottom: block.displayStyle.marginBottom} : {}),
          ...(typeof block.displayStyle?.marginLeft === 'string' ? {marginLeft: block.displayStyle.marginLeft} : {}),
          justifyContent:
            block.displayStyle?.textAlign === 'center'
              ? 'center'
              : block.displayStyle?.textAlign === 'right'
                ? 'flex-end'
                : 'flex-start',
        }}
      />
    )
  }
  if (type === 'canvasColumns') return <ColumnsCanvas ctx={ctx} />
  if (type === 'textBlock') return <BrickText ctx={ctx} block={block} />
  if (type === 'inlineImage') return <BrickImage ctx={ctx} block={block} onPick={() => undefined} />
  if (type === 'inlineButton') return <BrickButton ctx={ctx} block={block} />

  if (type === 'lifeDecisionGuide') {
    const scenes = block.guideScenes || []
    const branches = block.guideBranches || []
    return (
      <div className="bfy-wrap bfy-decision">
        <SectionHeading ctx={ctx} />
        <div className="bfy-decision-grid">
          {scenes.length === 0 ? (
            <EmptyHint message="尚無場景卡 — 點下方「新增場景」加入，畫布會顯示可編輯的決策結構（非前台點選互動）。" />
          ) : null}
          {scenes.map((scene, index) => {
            const key = String(scene._key || `scene_${index}`)
            return (
              <article key={key} className="bfy-decision-card">
                <ET
                  className="card-title"
                  value={text(scene.emoji, '📍') + ' ' + text(scene.label)}
                  style={elementCss(getElementStyle(`scene:${key}:label`))}
                  selected={isSelected(`scene:${key}:label`)}
                  onSelect={() => selectElement(`scene:${key}:label`, '場景標題')}
                  onCommit={(value) => {
                    const label = value.replace(/^.\s*/, '')
                    const guideScenes = patchArrayItem(block.guideScenes as Array<Record<string, unknown>>, key, {label})
                    update({guideScenes})
                  }}
                />
                <ET
                  className="card-desc"
                  value={text(scene.summary)}
                  style={elementCss(getElementStyle(`scene:${key}:summary`))}
                  selected={isSelected(`scene:${key}:summary`)}
                  onSelect={() => selectElement(`scene:${key}:summary`, '場景摘要')}
                  onCommit={(summary) => {
                    const guideScenes = patchArrayItem(block.guideScenes as Array<Record<string, unknown>>, key, {summary})
                    update({guideScenes})
                  }}
                />
              </article>
            )
          })}
        </div>
        <AddBar
          label="新增場景"
          onAdd={() =>
            update({
              guideScenes: [
                ...(block.guideScenes || []),
                typedItem('guideScene', createKey, {id: `scene-${createKey()}`, label: '新場景', summary: '場景說明', emoji: '✨'}),
              ],
            })
          }
        />
      </div>
    )
  }

  if (type === 'lifeStories') {
    const stories = block.stories || []
    const Upload = ctx.ImageUploader
    return (
      <div className="bfy-wrap bfy-stories">
        <SectionHeading ctx={ctx} showIntro={false} />
        <div className="bfy-story-grid">
          {stories.length === 0 ? (
            <EmptyHint message="尚無故事卡 — 點下方「新增故事」加入；畫布預覽結構，輪播切換屬前台互動。" />
          ) : null}
          {stories.map((story, index) => {
            const key = String(story._key || `story_${index}`)
            return (
              <article key={key} className="bfy-story-card">
                <div className="bfy-story-card-head">
                  <ET
                    className="card-tag"
                    value={text(story.tag, '分享')}
                    style={elementCss(getElementStyle(`story:${key}:tag`))}
                    selected={isSelected(`story:${key}:tag`)}
                    onSelect={() => selectElement(`story:${key}:tag`, '分類標籤')}
                    onCommit={(tag) => {
                      const storiesNext = patchArrayItem(block.stories as Array<Record<string, unknown>>, key, {tag})
                      update({stories: storiesNext})
                    }}
                  />
                  <RemoveBtn
                    onRemove={() =>
                      update({stories: (block.stories || []).filter((item) => item._key !== key)})
                    }
                  />
                </div>
                {Upload ? (
                  <Upload
                    label="上傳故事圖（前台輪播）"
                    image={
                      (story.image as {url?: string; alt?: string; asset?: {_ref?: string}} | undefined) ||
                      (typeof story.imageSrc === 'string' ? {url: story.imageSrc} : undefined)
                    }
                    imageWidthPercent={
                      Number.isFinite(Number((story as {imageWidthPercent?: unknown}).imageWidthPercent))
                        ? Number((story as {imageWidthPercent?: number}).imageWidthPercent)
                        : undefined
                    }
                    aspectRatio={
                      (story as {aspectRatio?: unknown}).aspectRatio
                        ? String((story as {aspectRatio?: string}).aspectRatio)
                        : undefined
                    }
                    borderRadius={
                      (story as {borderRadius?: unknown}).borderRadius != null
                        ? String((story as {borderRadius?: string | number}).borderRadius)
                        : undefined
                    }
                    hoverEffect={
                      (story as {hoverEffect?: unknown}).hoverEffect
                        ? String((story as {hoverEffect?: string}).hoverEffect)
                        : undefined
                    }
                    onSelect={() => selectElement(`story:${key}:image`, '故事圖片')}
                    onUploaded={(image) => {
                      const storiesNext = patchArrayItem(block.stories as Array<Record<string, unknown>>, key, {image})
                      update({stories: storiesNext})
                    }}
                    onClear={() => {
                      const storiesNext = patchArrayItem(block.stories as Array<Record<string, unknown>>, key, {
                        image: undefined,
                        imageSrc: undefined,
                      })
                      update({stories: storiesNext})
                    }}
                  />
                ) : null}
                <ET
                  className="card-title"
                  value={text(story.title)}
                  style={elementCss(getElementStyle(`story:${key}:title`))}
                  selected={isSelected(`story:${key}:title`)}
                  onSelect={() => selectElement(`story:${key}:title`, '故事標題')}
                  onCommit={(title) => {
                    const storiesNext = patchArrayItem(block.stories as Array<Record<string, unknown>>, key, {title})
                    update({stories: storiesNext})
                  }}
                />
                <ET
                  className="card-desc"
                  value={text(story.quote)}
                  style={elementCss(getElementStyle(`story:${key}:quote`))}
                  selected={isSelected(`story:${key}:quote`)}
                  onSelect={() => selectElement(`story:${key}:quote`, '引言')}
                  onCommit={(quote) => {
                    const storiesNext = patchArrayItem(block.stories as Array<Record<string, unknown>>, key, {quote})
                    update({stories: storiesNext})
                  }}
                />
                <ET
                  className="bfy-sharer"
                  value={text(story.sharer, '分享者')}
                  style={elementCss(getElementStyle(`story:${key}:sharer`))}
                  selected={isSelected(`story:${key}:sharer`)}
                  onSelect={() => selectElement(`story:${key}:sharer`, '分享者')}
                  onCommit={(sharer) => {
                    const storiesNext = patchArrayItem(block.stories as Array<Record<string, unknown>>, key, {sharer})
                    update({stories: storiesNext})
                  }}
                />
                <StoryLinkFields
                  fieldKey={key}
                  customUrl={text(story.customUrl)}
                  productRef={readStoryProductRef(story.product)}
                  onCustomUrl={(customUrl) => {
                    update({stories: patchStoryLink(block.stories, key, {customUrl})})
                  }}
                  onProductRef={(ref) => {
                    update({
                      stories: patchStoryLink(block.stories, key, {
                        product: ref ? {_type: 'reference', _ref: ref} : null,
                      }),
                    })
                  }}
                />
              </article>
            )
          })}
        </div>
        <AddBar
          label="新增故事"
          onAdd={() =>
            update({
              stories: [
                ...(block.stories || []),
                typedItem('lifeStoryItem', createKey, {
                  tag: '日常',
                  title: '新故事',
                  quote: '點此編輯引言。',
                  sharer: '分享者',
                }),
              ],
            })
          }
        />
      </div>
    )
  }

  if (type === 'lifeCandidates') {
    const items = rowItems(block)
    return (
      <div className="bfy-wrap bfy-candidates">
        <SectionHeading ctx={ctx} />
        <div className="bfy-candidate-grid">
          {items.map((item, index) => {
            const key = String(item._key || `cand_${index}`)
            return (
              <article key={key} className="bfy-candidate-card">
                <div className="bfy-candidate-meta">
                  <ET
                    className="card-tag"
                    value={text(item.category, '分類')}
                    style={elementCss(getElementStyle(`item:${key}:category`))}
                    selected={isSelected(`item:${key}:category`)}
                    onSelect={() => selectElement(`item:${key}:category`, '分類')}
                    onCommit={(category) => {
                      update({items: patchArrayItem(rowItems(block), key, {category})})
                    }}
                  />
                  <ET
                    className="bfy-status"
                    value={text(item.status, '測試中')}
                    style={elementCss(getElementStyle(`item:${key}:status`))}
                    selected={isSelected(`item:${key}:status`)}
                    onSelect={() => selectElement(`item:${key}:status`, '狀態')}
                    onCommit={(status) => {
                      update({items: patchArrayItem(rowItems(block), key, {status})})
                    }}
                  />
                  <RemoveBtn onRemove={() => update({items: rowItems(block).filter((e) => e._key !== key)})} />
                </div>
                <ET
                  className="card-title"
                  value={text(item.title)}
                  style={elementCss(getElementStyle(`item:${key}:title`))}
                  selected={isSelected(`item:${key}:title`)}
                  onSelect={() => selectElement(`item:${key}:title`, '名稱')}
                  onCommit={(title) => {
                    update({items: patchArrayItem(rowItems(block), key, {title})})
                  }}
                />
                <ET
                  className="card-desc"
                  value={text(item.note)}
                  style={elementCss(getElementStyle(`item:${key}:note`))}
                  selected={isSelected(`item:${key}:note`)}
                  onSelect={() => selectElement(`item:${key}:note`, '筆記')}
                  onCommit={(note) => {
                    update({items: patchArrayItem(rowItems(block), key, {note})})
                  }}
                />
              </article>
            )
          })}
        </div>
        <AddBar
          label="新增候選"
          onAdd={() =>
            update({
              items: [
                ...rowItems(block),
                typedItem('lifeCandidateItem', createKey, {
                  category: '保健',
                  status: '測試中',
                  title: '新候選',
                  note: '測試筆記',
                }),
              ],
            })
          }
        />
      </div>
    )
  }

  if (type === 'lifePrinciples') {
    const items = stringItems(block)
    return (
      <div className="bfy-wrap bfy-principles">
        <div className="bfy-principle-tags">
          {items.map((item, index) => {
            const value = typeof item === 'string' ? item : text(item)
            const key = `principle_${index}`
            return (
              <span key={key} className="bfy-principle-chip">
                ✓{' '}
                <ET
                  className="bfy-principle-text"
                  value={value}
                  style={elementCss(getElementStyle(`principle:${index}`))}
                  selected={isSelected(`principle:${index}`)}
                  onSelect={() => selectElement(`principle:${index}`, '原則')}
                  onCommit={(next) => {
                    const nextItems = [...items]
                    nextItems[index] = next
                    update({items: nextItems})
                  }}
                />
                <RemoveBtn
                  onRemove={() => update({items: items.filter((_, i) => i !== index)})}
                />
              </span>
            )
          })}
        </div>
        <AddBar label="新增原則" onAdd={() => update({items: [...items, '新原則']})} />
      </div>
    )
  }

  if (type === 'lifeProposals' || type === 'lifeProposal') {
    const field = type === 'lifeProposal' ? 'cards' : 'items'
    const items = (
      Array.isArray(block[field])
        ? block[field] as Array<Record<string, unknown> & {_key?: string}>
        : []
    )
    const updateItems = (next: Array<Record<string, unknown> & {_key?: string}>) =>
      update({[field]: next})
    const copyField = type === 'lifeProposal' ? 'description' : 'copy'
    return (
      <div className="bfy-wrap bfy-proposals">
        <SectionHeading ctx={ctx} />
        <div className="life-grid-v2">
          {items.map((item, index) => {
            const key = String(item._key || `prop_${index}`)
            const bg = text(item.color, '#F6F1E8')
            return (
              <article key={key} className="life-card-v2" style={{background: bg}}>
                <div className="card-top">
                  <LineIconPicker
                    value={stegaClean(text(item.lineIcon))}
                    proposalId={stegaClean(text(item.id))}
                    emoji={text(item.icon, '🍃')}
                    onChange={(lineIcon) => updateItems(patchArrayItem(items, key, {lineIcon}))}
                  />
                  {stegaClean(text(item.lineIcon)) === LINE_ICON_EMOJI ? (
                    <ET
                      className="card-icon"
                      value={text(item.icon, '🍃')}
                      style={elementCss(getElementStyle(`item:${key}:icon`))}
                      selected={isSelected(`item:${key}:icon`)}
                      onSelect={() => selectElement(`item:${key}:icon`, '提案圖示（Emoji）')}
                      onCommit={(icon) => updateItems(patchArrayItem(items, key, {icon}))}
                    />
                  ) : null}
                  <ET
                    className="card-tag"
                    value={text(item.tag)}
                    style={elementCss(getElementStyle(`item:${key}:tag`))}
                    selected={isSelected(`item:${key}:tag`)}
                    onSelect={() => selectElement(`item:${key}:tag`, '分類短標')}
                    onCommit={(tag) => updateItems(patchArrayItem(items, key, {tag}))}
                  />
                  <RemoveBtn onRemove={() => updateItems(items.filter((entry) => entry._key !== key))} />
                </div>
                <ET
                  className="card-title"
                  value={text(item.title)}
                  style={elementCss(getElementStyle(`item:${key}:title`))}
                  selected={isSelected(`item:${key}:title`)}
                  onSelect={() => selectElement(`item:${key}:title`, '提案名稱')}
                  onCommit={(title) => updateItems(patchArrayItem(items, key, {title}))}
                />
                <ET
                  className="card-desc"
                  value={text(item.copy || item.description || item.desc)}
                  style={elementCss(getElementStyle(`item:${key}:copy`))}
                  selected={isSelected(`item:${key}:copy`)}
                  onSelect={() => selectElement(`item:${key}:copy`, '說明')}
                  onCommit={(copy) =>
                    updateItems(
                      patchArrayItem(items, key, {
                        [copyField]: copy,
                        ...(type === 'lifeProposal' ? {desc: copy} : {}),
                      }),
                    )
                  }
                />
                {type === 'lifeProposal' ? (
                  <ET
                    className="card-more"
                    value={text(item.actionLabel)}
                    style={elementCss(getElementStyle(`item:${key}:actionLabel`))}
                    selected={isSelected(`item:${key}:actionLabel`)}
                    onSelect={() => selectElement(`item:${key}:actionLabel`, '行動文字')}
                    onCommit={(actionLabel) =>
                      updateItems(patchArrayItem(items, key, {actionLabel}))
                    }
                  />
                ) : (
                  <ET
                    className="card-more"
                    value={text(item.humanTag)}
                    style={elementCss(getElementStyle(`item:${key}:humanTag`))}
                    selected={isSelected(`item:${key}:humanTag`)}
                    onSelect={() => selectElement(`item:${key}:humanTag`, '人味標籤')}
                    onCommit={(humanTag) =>
                      updateItems(patchArrayItem(items, key, {humanTag}))
                    }
                  />
                )}
              </article>
            )
          })}
        </div>
        <AddBar
          label="新增提案卡"
          onAdd={() =>
            updateItems([
              ...items,
              typedItem(type === 'lifeProposal' ? 'lifeProposalCard' : 'lifeProposalItem', createKey, {
                title: '新提案',
                tag: '提案',
                icon: '🍃',
                lineIcon: 'leaf',
                [copyField]: '點此編輯說明。',
                color: '#F6F1E8',
                humanTag: '日常提案',
              }),
            ])
          }
        />
      </div>
    )
  }

  if (type === 'sectionFeatureGrid') {
    const cards = block.cards || []
    const Upload = ctx.ImageUploader
    const cols = Math.min(4, Math.max(1, Number(block.columnsDesktop) || 2))
    return (
      <div className="bfy-wrap bfy-features">
        <SectionHeading ctx={ctx} />
        <div className="bfy-feature-grid" style={{gridTemplateColumns: `repeat(${cols}, 1fr)`}}>
          {cards.map((card, index) => {
            const key = String(card._key || `card_${index}`)
            const cardImage =
              (card.image as {url?: string; alt?: string; asset?: {_ref?: string}} | undefined) ||
              (typeof card.imageSrc === 'string' ? {url: card.imageSrc} : undefined)
            const hasImage = Boolean(sanityImageUrl(cardImage))
            return (
              <article key={key} className="bfy-feature-card">
                {Upload ? (
                  <Upload
                    label="圖卡圖片"
                    image={cardImage}
                    onSelect={() => selectElement(`card:${key}:image`, '圖卡圖片')}
                    onUploaded={(image) =>
                      update({
                        cards: patchArrayItem(block.cards as Array<Record<string, unknown>>, key, {
                          image,
                          imageSrc: image.url,
                        }),
                      })
                    }
                    onClear={() =>
                      update({
                        cards: patchArrayItem(block.cards as Array<Record<string, unknown>>, key, {
                          image: undefined,
                          imageSrc: undefined,
                        }),
                      })
                    }
                  />
                ) : null}
                {!Upload && hasImage ? (
                  <img src={sanityImageUrl(cardImage)} alt={text(card.label)} className="bfy-feature-photo" />
                ) : null}
                {!hasImage ? <div className="bfy-feature-emoji">{text(card.emoji, '✦')}</div> : null}
                <ET
                  className="card-title"
                  value={text(card.label)}
                  style={elementCss(getElementStyle(`card:${key}:label`))}
                  selected={isSelected(`card:${key}:label`)}
                  onSelect={() => selectElement(`card:${key}:label`, '圖卡標題')}
                  onCommit={(label) => update({cards: patchArrayItem(block.cards as Array<Record<string, unknown>>, key, {label})})}
                />
                <ET
                  className="card-desc"
                  value={text(card.body)}
                  style={elementCss(getElementStyle(`card:${key}:body`))}
                  selected={isSelected(`card:${key}:body`)}
                  onSelect={() => selectElement(`card:${key}:body`, '圖卡說明')}
                  onCommit={(body) => update({cards: patchArrayItem(block.cards as Array<Record<string, unknown>>, key, {body})})}
                />
                <ET
                  className="card-tag"
                  value={text(card.ctaLabel)}
                  placeholder="按鈕文字（選填）"
                  selected={isSelected(`card:${key}:ctaLabel`)}
                  onSelect={() => selectElement(`card:${key}:ctaLabel`, '圖卡按鈕文字')}
                  onCommit={(ctaLabel) =>
                    update({cards: patchArrayItem(block.cards as Array<Record<string, unknown>>, key, {ctaLabel})})
                  }
                />
                <ET
                  className="card-tag"
                  value={text(card.ctaHref)}
                  placeholder="按鈕連結（選填）"
                  selected={isSelected(`card:${key}:ctaHref`)}
                  onSelect={() => selectElement(`card:${key}:ctaHref`, '圖卡按鈕連結')}
                  onCommit={(ctaHref) =>
                    update({cards: patchArrayItem(block.cards as Array<Record<string, unknown>>, key, {ctaHref})})
                  }
                />
                <label className="bfy-feature-cta-color" onClick={(event) => event.stopPropagation()}>
                  <span>按鈕配色</span>
                  <select
                    value={text(card.ctaColor, 'brand')}
                    data-testid={`feature-cta-color-${key}`}
                    onChange={(event) =>
                      update({
                        cards: patchArrayItem(block.cards as Array<Record<string, unknown>>, key, {
                          ctaColor: event.currentTarget.value,
                        }),
                      })
                    }
                  >
                    <option value="brand">品牌青（預設）</option>
                    <option value="accent">強調綠</option>
                    <option value="zinc">鋅灰</option>
                    <option value="blue">藍</option>
                    <option value="amber">琥珀</option>
                    <option value="teal">青綠</option>
                    <option value="emerald">翠綠</option>
                  </select>
                </label>
                <RemoveBtn onRemove={() => update({cards: (block.cards || []).filter((e) => e._key !== key)})} />
              </article>
            )
          })}
        </div>
        {cards.length < 6 ? (
          <AddBar
            label="新增圖卡"
            onAdd={() =>
              update({
                cards: [
                  ...cards,
                  typedItem('featureGridCard', createKey, {
                    label: '新圖卡',
                    body: '說明文字',
                    emoji: '✦',
                    ctaLabel: '',
                    ctaHref: '',
                    ctaColor: 'brand',
                  }),
                ],
              })
            }
          />
        ) : (
          <p className="bfy-empty-hint">圖卡最多 6 張，已達上限。</p>
        )}
      </div>
    )
  }

  if (type === 'sectionStats') {
    const items = rowItems(block)
    return (
      <div className="bfy-wrap bfy-stats">
        <SectionHeading ctx={ctx} />
        <div className="bfy-stats-row">
          {items.map((item, index) => {
            const key = String(item._key || `stat_${index}`)
            return (
              <article key={key} className="bfy-stat-card">
                <ET
                  className="bfy-stat-value"
                  value={text(item.value)}
                  style={elementCss(getElementStyle(`item:${key}:value`))}
                  selected={isSelected(`item:${key}:value`)}
                  onSelect={() => selectElement(`item:${key}:value`, '數值')}
                  onCommit={(value) => update({items: patchArrayItem(rowItems(block), key, {value})})}
                />
                <ET
                  className="bfy-stat-label"
                  value={text(item.label)}
                  style={elementCss(getElementStyle(`item:${key}:label`))}
                  selected={isSelected(`item:${key}:label`)}
                  onSelect={() => selectElement(`item:${key}:label`, '標籤')}
                  onCommit={(label) => update({items: patchArrayItem(rowItems(block), key, {label})})}
                />
                <RemoveBtn onRemove={() => update({items: rowItems(block).filter((e) => e._key !== key)})} />
              </article>
            )
          })}
        </div>
        <AddBar
          label="新增數據"
          onAdd={() =>
            update({items: [...rowItems(block), {_key: createKey(), value: '100%', label: '新指標'}]})
          }
        />
      </div>
    )
  }

  if (type === 'sectionSteps') {
    const items = rowItems(block)
    return (
      <div className="bfy-wrap bfy-steps">
        <SectionHeading ctx={ctx} />
        <ol className="bfy-steps-list">
          {items.map((item, index) => {
            const key = String(item._key || `step_${index}`)
            return (
              <li key={key} className="bfy-step-item">
                <span className="bfy-step-num">{String(index + 1).padStart(2, '0')}</span>
                <div>
                  <ET
                    className="card-title"
                    value={text(item.title)}
                    style={elementCss(getElementStyle(`item:${key}:title`))}
                    selected={isSelected(`item:${key}:title`)}
                    onSelect={() => selectElement(`item:${key}:title`, '步驟標題')}
                    onCommit={(title) => update({items: patchArrayItem(rowItems(block), key, {title})})}
                  />
                  <ET
                    className="card-desc"
                    value={text(item.body || item.description)}
                    style={elementCss(getElementStyle(`item:${key}:body`))}
                    selected={isSelected(`item:${key}:body`)}
                    onSelect={() => selectElement(`item:${key}:body`, '步驟說明')}
                    onCommit={(body) => update({items: patchArrayItem(rowItems(block), key, {body, description: body})})}
                  />
                </div>
                <RemoveBtn onRemove={() => update({items: rowItems(block).filter((e) => e._key !== key)})} />
              </li>
            )
          })}
        </ol>
        <AddBar
          label="新增步驟"
          onAdd={() =>
            update({
              items: [...rowItems(block), {_key: createKey(), title: '新步驟', body: '步驟說明'}],
            })
          }
        />
      </div>
    )
  }

  if (type === 'sectionLeadCapture') {
    return (
      <div className="bfy-wrap bfy-lead">
        <div className="bfy-lead-card">
          <ET
            className="life-title"
            value={text(block.title || block.heading)}
            style={elementCss(getElementStyle('title'))}
            selected={isSelected('title')}
            onSelect={() => selectElement('title', '標題')}
            onCommit={(title) => update({title, heading: title})}
          />
          <ET
            className="life-intro"
            value={text(block.subtitle || block.intro)}
            style={elementCss(getElementStyle('subtitle'))}
            selected={isSelected('subtitle')}
            onSelect={() => selectElement('subtitle', '副標')}
            onCommit={(subtitle) => update({subtitle, intro: subtitle})}
          />
          <ET
            className="hero-cta bfy-lead-cta"
            value={text(block.primaryLabel)}
            placeholder="主按鈕文字"
            style={elementCss(getElementStyle('primaryLabel'))}
            selected={isSelected('primaryLabel')}
            onSelect={() => selectElement('primaryLabel', '主按鈕文字')}
            onCommit={(primaryLabel) => update({primaryLabel})}
          />
          <ET
            className="life-intro"
            value={text(block.secondaryLabel)}
            placeholder="次按鈕文字（可清空）"
            style={elementCss(getElementStyle('secondaryLabel'))}
            selected={isSelected('secondaryLabel')}
            onSelect={() => selectElement('secondaryLabel', '次按鈕文字')}
            onCommit={(secondaryLabel) => update({secondaryLabel})}
          />
          <ET
            className="life-intro"
            value={text(block.footnote)}
            placeholder="底部備註（可清空）"
            selected={isSelected('footnote')}
            onSelect={() => selectElement('footnote', '底部備註')}
            onCommit={(footnote) => update({footnote})}
          />
          <p className="life-intro bfy-lead-hint">連結請在右欄「內容」填寫主／次按鈕網址。</p>
        </div>
      </div>
    )
  }

  if (type === 'formBlock') {
    const fields = block.fields || []
    return (
      <div className="bfy-wrap bfy-lead">
        <div className="bfy-lead-card">
          <ET
            className="life-title"
            value={text(block.title || block.heading)}
            style={elementCss(getElementStyle('title'))}
            selected={isSelected('title')}
            onSelect={() => selectElement('title', '表單標題')}
            onCommit={(title) => update({title, heading: title})}
          />
          <ET
            className="life-intro"
            value={text(block.subtitle || block.intro)}
            style={elementCss(getElementStyle('subtitle'))}
            selected={isSelected('subtitle')}
            onSelect={() => selectElement('subtitle', '表單說明')}
            onCommit={(subtitle) => update({subtitle, intro: subtitle})}
          />
          <div className="bfy-lead-fields">
            {fields.map((field, index) => {
              const key = String(field._key || `field_${index}`)
              return (
                <label key={key} className="bfy-lead-field">
                  <ET
                    className="bfy-field-label"
                    value={text(field.label, '欄位')}
                    style={elementCss(getElementStyle(`field:${key}:label`))}
                    selected={isSelected(`field:${key}:label`)}
                    onSelect={() => selectElement(`field:${key}:label`, '欄位名稱')}
                    onCommit={(label) => update({fields: patchArrayItem(block.fields as Array<Record<string, unknown>>, key, {label})})}
                  />
                  <ET
                    className="bfy-field-label"
                    value={text(field.name)}
                    placeholder="欄位 name（可清空）"
                    selected={isSelected(`field:${key}:name`)}
                    onSelect={() => selectElement(`field:${key}:name`, '欄位 name')}
                    onCommit={(name) =>
                      update({fields: patchArrayItem(block.fields as Array<Record<string, unknown>>, key, {name})})
                    }
                  />
                  <ET
                    className="bfy-field-label"
                    value={text(field.placeholder)}
                    placeholder="提示文字（可清空）"
                    selected={isSelected(`field:${key}:placeholder`)}
                    onSelect={() => selectElement(`field:${key}:placeholder`, '提示文字')}
                    onCommit={(placeholder) =>
                      update({
                        fields: patchArrayItem(block.fields as Array<Record<string, unknown>>, key, {placeholder}),
                      })
                    }
                  />
                  <span className="bfy-fake-input">
                    {text(field.fieldType, 'text')}
                    {field.required ? ' · 必填' : ' · 選填'}
                  </span>
                  <RemoveBtn onRemove={() => update({fields: (block.fields || []).filter((e) => e._key !== key)})} />
                </label>
              )
            })}
          </div>
          <ET
            className="hero-cta bfy-lead-cta"
            value={text(block.actionLabel)}
            placeholder="送出按鈕文字（可清空）"
            style={elementCss(getElementStyle('actionLabel'))}
            selected={isSelected('actionLabel')}
            onSelect={() => selectElement('actionLabel', '送出按鈕文字')}
            onCommit={(actionLabel) => update({actionLabel})}
          />
          <ET
            className="life-intro"
            value={text(block.successMessage)}
            placeholder="送出成功訊息（可清空）"
            selected={isSelected('successMessage')}
            onSelect={() => selectElement('successMessage', '送出成功訊息')}
            onCommit={(successMessage) => update({successMessage})}
          />
          <ET
            className="life-intro"
            value={text(block.errorMessage)}
            placeholder="送出失敗訊息（可清空）"
            selected={isSelected('errorMessage')}
            onSelect={() => selectElement('errorMessage', '送出失敗訊息')}
            onCommit={(errorMessage) => update({errorMessage})}
          />
          <ET
            className="life-intro"
            value={text(block.footnote)}
            placeholder="註腳（可清空）"
            selected={isSelected('footnote')}
            onSelect={() => selectElement('footnote', '註腳')}
            onCommit={(footnote) => update({footnote})}
          />
          <AddBar
            label="新增欄位"
            onAdd={() =>
              update({
                fields: [
                  ...(block.fields || []),
                  {
                    _key: createKey(),
                    label: '',
                    name: `field_${Date.now().toString(36)}`,
                    fieldType: 'text',
                    required: false,
                    placeholder: '',
                  },
                ],
              })
            }
          />
          <p className="life-intro" style={{opacity: 0.72, marginTop: '0.75rem'}}>
            正式站會顯示可填寫的聯絡表單；送出後寫入 Studio「表單回覆」。欄位類型／必填請在右欄改。
          </p>
        </div>
      </div>
    )
  }

  if (type === 'canvasTagGroup') {
    const tags = block.tags || []
    return (
      <div className="bfy-wrap bfy-tags">
        <div className="bfy-tag-list">
          {tags.map((tag, index) => {
            const key = String(tag._key || `tag_${index}`)
            return (
              <span key={key} className="bfy-tag-chip">
                <ET
                  className="bfy-tag-text"
                  value={text(tag.label)}
                  placeholder={editorHint(tag) || undefined}
                  style={elementCss(getElementStyle(`tag:${key}:label`))}
                  selected={isSelected(`tag:${key}:label`)}
                  onSelect={() => selectElement(`tag:${key}:label`, '標籤')}
                  onCommit={(label) =>
                    update({
                      tags: patchArrayItem(block.tags as Array<Record<string, unknown>>, key, {
                        _type: 'canvasTag',
                        label: stringToPortableBlocks(label, {keyPrefix: `tag-${key}`}),
                      }),
                    })
                  }
                />
                <RemoveBtn onRemove={() => update({tags: (block.tags || []).filter((e) => e._key !== key)})} />
              </span>
            )
          })}
        </div>
        <AddBar
          label="新增標籤"
          onAdd={() => {
            const key = createKey()
            update({
              tags: [
                ...(block.tags || []),
                {_key: key, _type: 'canvasTag', label: stringToPortableBlocks('', {keyPrefix: `tag-${key}`})},
              ],
            })
          }}
        />
      </div>
    )
  }

  if (type === 'canvasProofCards') {
    const items = rowItems(block)
    const Upload = ctx.ImageUploader
    const cols = Math.min(4, Math.max(1, Number(block.columnsDesktop) || Math.min(items.length, 3) || 3))
    return (
      <div className="bfy-wrap bfy-proofs">
        <SectionHeading ctx={ctx} showIntro={false} />
        <div className="bfy-proof-grid" style={{gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`}}>
          {items.map((item, index) => {
            const key = String(item._key || `proof_${index}`)
            const imageValue =
              (item.image as {url?: string; alt?: string; asset?: {_ref?: string}} | undefined) ||
              (typeof item.url === 'string'
                ? {url: item.url}
                : typeof item.imageSrc === 'string'
                  ? {url: item.imageSrc}
                  : undefined)
            const borderRadius =
              typeof item.borderRadius === 'string' || typeof item.borderRadius === 'number'
                ? item.borderRadius
                : '999'
            const photo = sanityImageUrl(imageValue) || sanityImageUrl(item)
            return (
              <article key={key} className="bfy-proof-card">
                {Upload ? (
                  <Upload
                    label="證言圖片"
                    image={imageValue}
                    borderRadius={borderRadius}
                    aspectRatio={String(item.aspectRatio || '1 / 1')}
                    imageWidthPercent={Number(item.imageWidthPercent) || 35}
                    hoverEffect={String(item.hoverEffect || 'none')}
                    onSelect={() => selectElement(`item:${key}:image`, '證言圖片')}
                    onUploaded={(image) =>
                      update({
                        items: patchArrayItem(rowItems(block), key, {
                          image,
                          alt: image.alt || text(item.title),
                          url: undefined,
                        }),
                      })
                    }
                    onClear={() =>
                      update({
                        items: patchArrayItem(rowItems(block), key, {
                          image: undefined,
                          url: undefined,
                        }),
                      })
                    }
                  />
                ) : photo ? (
                  <img
                    className={`bfy-proof-photo img-hover-${String(item.hoverEffect || 'none')}`}
                    src={photo}
                    alt={text(item.alt || item.title)}
                    style={{
                      width: `${Math.min(100, Math.max(10, Number(item.imageWidthPercent) || 35))}%`,
                      maxWidth: 120,
                      height: 'auto',
                      aspectRatio:
                        item.aspectRatio && String(item.aspectRatio) !== 'auto'
                          ? String(item.aspectRatio)
                          : '1 / 1',
                      borderRadius:
                        String(item.borderRadius || '999') === '999'
                          ? '999px'
                          : `${parseInt(String(item.borderRadius || '999'), 10) || 999}px`,
                      objectFit: 'cover',
                    }}
                  />
                ) : null}
                <ET
                  className="card-tag"
                  value={text(item.tag)}
                  style={elementCss(getElementStyle(`item:${key}:tag`))}
                  selected={isSelected(`item:${key}:tag`)}
                  onSelect={() => selectElement(`item:${key}:tag`, '證言標籤')}
                  onCommit={(tag) =>
                    update({items: patchArrayItem(rowItems(block), key, {tag})})
                  }
                />
                <ET
                  className="card-title"
                  value={text(item.title)}
                  style={elementCss(getElementStyle(`item:${key}:title`))}
                  selected={isSelected(`item:${key}:title`)}
                  onSelect={() => selectElement(`item:${key}:title`, '證言標題')}
                  onCommit={(title) => update({items: patchArrayItem(rowItems(block), key, {title})})}
                />
                <ET
                  className="card-desc"
                  value={text(item.subtitle || item.description || item.copy)}
                  style={elementCss(getElementStyle(`item:${key}:subtitle`))}
                  selected={isSelected(`item:${key}:subtitle`)}
                  onSelect={() => selectElement(`item:${key}:subtitle`, '證言副標')}
                  onCommit={(subtitle) =>
                    update({
                      items: patchArrayItem(rowItems(block), key, {
                        subtitle,
                        description: subtitle,
                        copy: subtitle,
                      }),
                    })
                  }
                />
                <RemoveBtn onRemove={() => update({items: rowItems(block).filter((e) => e._key !== key)})} />
              </article>
            )
          })}
        </div>
        <AddBar
          label="新增證言"
          onAdd={() =>
            update({
              items: [
                ...rowItems(block),
                typedItem('canvasProof', createKey, {title: '新證言', subtitle: '副標說明', tag: ''}),
              ],
            })
          }
        />
      </div>
    )
  }

  if (type === 'productScenes') {
    const items = rowItems(block)
    const Upload = ctx.ImageUploader
    const aside = (block.appearance as {placement?: string} | undefined)?.placement === 'mediaAside'
    /** 同一次多選會連續寫兩次（第 1 張→主照片、其餘→同卡片更多照片），以這份為準避免第二次蓋掉第一次 */
    let working = items
    const commitItems = (next: typeof items) => {
      working = next
      update({items: next})
    }
    const patchScene = (key: string, patch: Record<string, unknown>) => commitItems(patchArrayItem(working, key, patch))
    const sceneExtrasOf = (key: string) => sceneExtraImages(working.find((row) => row._key === key))
    return (
      <div className="bfy-wrap bfy-product-scenes">
        <ET
          className="life-title"
          value={text(block.heading)}
          placeholder="區塊標題（留空＝全站預設）"
          style={elementCss(getElementStyle('heading'))}
          selected={isSelected('heading')}
          onSelect={() => selectElement('heading', '標題')}
          onCommit={(heading) => update({heading})}
        />
        {items.length === 0 ? <EmptyHint message="尚無場景 — 點下方「新增場景」。沒有內容的場景前台不顯示。" /> : null}
        <div className="bfy-product-scenes__list">
          {items.map((item, index) => {
            const key = String(item._key || `scene_${index}`)
            const imageValue = item.image as {url?: string; alt?: string; asset?: {_ref?: string}} | undefined
            const photo = sanityImageUrl(imageValue) || sanityImageUrl(item)
            const extras = sceneExtraImages(item)
            const appendExtras = (picked: SceneImageInput[]) => {
              const added = picked.map((image) => toSceneImage(image, createKey)).filter((image) => image.asset?._ref || image.url)
              if (added.length) patchScene(key, {images: [...sceneExtrasOf(key), ...added]})
            }
            return (
              <article key={key} className="bfy-product-scene" data-testid={`scene-card-${key}`}>
                {Upload ? (
                  <Upload
                    label="場景照片"
                    image={imageValue}
                    aspectRatio="4 / 3"
                    onSelect={() => selectElement(`item:${key}:image`, '場景照片')}
                    onUploaded={(image) => patchScene(key, {image, alt: image.alt || text(item.alt)})}
                    onClear={() => patchScene(key, {image: undefined})}
                    onExtraImages={appendExtras}
                  />
                ) : photo ? (
                  <img className="bfy-product-scene__img" src={photo} alt={text(item.alt || item.heading)} />
                ) : null}
                {extras.length ? (
                  <div className="bfy-product-scene__more" data-testid={`scene-more-${key}`}>
                    {extras.map((extra, extraIndex) => {
                      const extraKey = String(extra._key || `extra_${extraIndex}`)
                      const extraTarget = `item:${key}:extra:${extraKey}:image`
                      return (
                        <div key={extraKey} className="bfy-product-scene__more-item">
                          <button
                            type="button"
                            className={`bfy-product-scene__more-select${isSelected(extraTarget) ? ' is-selected' : ''}`}
                            data-testid={`scene-extra-${extraKey}`}
                            title="選取更多場景照片"
                            aria-label="選取更多場景照片"
                            onClick={(event) => {
                              event.stopPropagation()
                              selectElement(extraTarget, '更多場景照片')
                            }}
                          >
                            <img
                              className="bfy-product-scene__more-img"
                              src={sanityImageUrl(extra)}
                              alt={extra.alt || text(item.heading) || '場景照片'}
                            />
                          </button>
                          <button
                            type="button"
                            className="bfy-product-scene__more-remove"
                            title="移除這張照片"
                            aria-label="移除這張照片"
                            onClick={(event) => {
                              event.stopPropagation()
                              patchScene(key, {images: sceneExtrasOf(key).filter((_, i) => i !== extraIndex)})
                            }}
                          >
                            ×
                          </button>
                        </div>
                      )
                    })}
                  </div>
                ) : null}
                {Upload ? (
                  <Upload
                    compact
                    multiple
                    label="加入更多照片"
                    onUploaded={(image) => appendExtras([image])}
                    onUploadedMany={(images) => appendExtras(images)}
                  />
                ) : null}
                <ET
                  className="card-title"
                  value={text(item.heading)}
                  placeholder="場景標題"
                  style={elementCss(getElementStyle(`item:${key}:heading`))}
                  selected={isSelected(`item:${key}:heading`)}
                  onSelect={() => selectElement(`item:${key}:heading`, '場景標題')}
                  onCommit={(heading) => patchScene(key, {heading})}
                />
                <ET
                  className="card-desc"
                  value={text(item.body)}
                  placeholder="場景說明"
                  style={elementCss(getElementStyle(`item:${key}:body`))}
                  selected={isSelected(`item:${key}:body`)}
                  onSelect={() => selectElement(`item:${key}:body`, '場景說明')}
                  onCommit={(body) => patchScene(key, {body})}
                />
                <ET
                  className="card-tag"
                  value={text(item.alt)}
                  placeholder="照片替代文字（alt）"
                  selected={isSelected(`item:${key}:alt`)}
                  onSelect={() => selectElement(`item:${key}:alt`, '照片替代文字')}
                  onCommit={(alt) => patchScene(key, {alt})}
                />
                <RemoveBtn onRemove={() => commitItems(working.filter((e) => e._key !== key))} />
              </article>
            )
          })}
        </div>
        <AddBar
          label="新增場景"
          onAdd={() => update({items: [...rowItems(block), typedItem('productScene', createKey, {heading: '', body: '', alt: ''})]})}
        />
      </div>
    )
  }

  if (type === 'productPackPrices') {
    const selectable = block.selectable === true
    return (
      <div
        className="bfy-wrap bfy-pack-prices"
        onClick={(event) => {
          /** 放在欄內時也選到這顆積木本身（右欄才會出現規格編輯），不是外層的欄 */
          event.stopPropagation()
          ctx.selectBlock?.(String(block._key || ''), '商品組合價格')
        }}
      >
        <label className="bfy-pack-prices__toggle" onClick={(event) => event.stopPropagation()}>
          <input
            type="checkbox"
            checked={selectable}
            onChange={(event) => update({selectable: event.currentTarget.checked})}
          />
          可選擇規格（單選）
        </label>
        {selectable ? (
          <ET
            className="bfy-pack-prices__heading"
            value={text(block.heading)}
            placeholder="選項標題（留空＝全站「規格快查標籤」）"
            style={elementCss(getElementStyle('heading'))}
            selected={isSelected('heading')}
            onSelect={() => selectElement('heading', '選項標題')}
            onCommit={(heading) => update({heading})}
          />
        ) : null}
        <ProductPacksPreview
          selectable={selectable}
          showNote={block.showNote !== false}
          testId={`pack-prices-preview-${String(block._key || '')}`}
        />
      </div>
    )
  }

  if (type === 'productSpecOptions') {
    /** 精簡規格列：顯示設定在右欄；新增／改名／改價直接在畫布的規格膠囊上做 */
    return (
      <div
        className="bfy-wrap bfy-pack-prices bfy-spec-options"
        data-testid={`spec-options-${String(block._key || '')}`}
        onClick={(event) => {
          event.stopPropagation()
          ctx.selectBlock?.(String(block._key || ''), '規格')
        }}
      >
        <ET
          className="bfy-pack-prices__heading"
          value={text(block.heading)}
          placeholder="規格標題（留空＝全站「規格快查標籤」）"
          style={elementCss(getElementStyle('heading'))}
          selected={isSelected('heading')}
          onSelect={() => selectElement('heading', '規格標題')}
          onCommit={(heading) => update({heading})}
        />
        <ProductSpecChips
          selectable={block.selectable !== false}
          showPrice={block.showPrice !== false}
          showNote={block.showNote !== false}
          testId={`spec-options-preview-${String(block._key || '')}`}
        />
      </div>
    )
  }

  if (type === 'productQuantity') {
    return (
      <div className="bfy-wrap bfy-qty">
        <ET
          className="bfy-qty__label"
          value={text(block.label)}
          placeholder="購買數量標題（留空＝全站預設）"
          style={elementCss(getElementStyle('label'))}
          selected={isSelected('label')}
          onSelect={() => selectElement('label', '購買數量標題')}
          onCommit={(label) => update({label})}
        />
        <div className="bfy-qty__stepper" aria-hidden="true">
          <span className="bfy-qty__btn">−</span>
          <span className="bfy-qty__value">1</span>
          <span className="bfy-qty__btn">+</span>
        </div>
        <p className="bfy-qty__hint">前台可加減數量（最少 1），小計依所選規格自動計算；頁面上若有購物車／結帳連結會一併帶入規格與數量。</p>
      </div>
    )
  }

  if (type === 'productReviews') {
    const items = rowItems(block)
    const aside = (block.appearance as {placement?: string} | undefined)?.placement === 'mediaAside'
    return (
      <div className="bfy-wrap bfy-product-reviews">
        <ET
          className="life-title"
          value={text(block.heading)}
          placeholder="區塊標題（留空＝全站預設）"
          style={elementCss(getElementStyle('heading'))}
          selected={isSelected('heading')}
          onSelect={() => selectElement('heading', '標題')}
          onCommit={(heading) => update({heading})}
        />
        <EmptyHint message="只填真實收到的評價。評價者與內容都填了才會顯示；一則都沒有時整塊不顯示。" />
        <div className="bfy-product-reviews__list">
          {items.map((item, index) => {
            const key = String(item._key || `review_${index}`)
            const rating = Number(item.rating)
            return (
              <article key={key} className="bfy-product-review">
                <label className="bfy-product-review__rating" onClick={(e) => e.stopPropagation()}>
                  星等
                  <select
                    value={rating >= 1 && rating <= 5 ? String(rating) : ''}
                    onChange={(e) => {
                      const v = e.currentTarget.value
                      update({items: patchArrayItem(rowItems(block), key, {rating: v ? Number(v) : undefined})})
                    }}
                  >
                    <option value="">不顯示</option>
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={String(n)}>{'★'.repeat(n)}</option>
                    ))}
                  </select>
                </label>
                <ET
                  className="card-desc"
                  value={text(item.body)}
                  placeholder="評價內容（必填）"
                  selected={isSelected(`item:${key}:body`)}
                  onSelect={() => selectElement(`item:${key}:body`, '評價內容')}
                  onCommit={(body) => update({items: patchArrayItem(rowItems(block), key, {body})})}
                />
                <ET
                  className="card-title"
                  value={text(item.author)}
                  placeholder="評價者（必填，可匿名）"
                  selected={isSelected(`item:${key}:author`)}
                  onSelect={() => selectElement(`item:${key}:author`, '評價者')}
                  onCommit={(author) => update({items: patchArrayItem(rowItems(block), key, {author})})}
                />
                <ET
                  className="card-tag"
                  value={text(item.source)}
                  placeholder="來源（例如：蝦皮評價）"
                  selected={isSelected(`item:${key}:source`)}
                  onSelect={() => selectElement(`item:${key}:source`, '來源')}
                  onCommit={(source) => update({items: patchArrayItem(rowItems(block), key, {source})})}
                />
                <label className="bfy-product-review__date" onClick={(e) => e.stopPropagation()}>
                  日期
                  <input
                    type="date"
                    value={typeof item.date === 'string' ? item.date : ''}
                    onChange={(e) => update({items: patchArrayItem(rowItems(block), key, {date: e.currentTarget.value || undefined})})}
                  />
                </label>
                <RemoveBtn onRemove={() => update({items: rowItems(block).filter((e) => e._key !== key)})} />
              </article>
            )
          })}
        </div>
        <AddBar
          label="新增評價"
          onAdd={() => update({items: [...rowItems(block), typedItem('productReview', createKey, {author: '', body: ''})]})}
        />
      </div>
    )
  }

  if (type === 'canvasProse') {
    const codeMode = block.editorMode === 'html' || block.editorMode === 'css'
    if (codeMode) {
      const source = text(block.editorMode === 'css' ? block.cssContent : block.htmlContent)
      return (
        <div className="bfy-wrap bfy-code-wrap">
          <ET
            className="bfy-code-block"
            value={source}
            style={elementCss(getElementStyle('htmlContent'))}
            selected={isSelected('htmlContent')}
            onSelect={() => selectElement('htmlContent', '代碼')}
            onCommit={(next) =>
              block.editorMode === 'css'
                ? update({cssContent: next, editorMode: 'css'})
                : update({htmlContent: next, editorMode: 'html'})
            }
          />
        </div>
      )
    }
    return (
      <div className="canvas-prose-block">
        <ET
          className="bfy-hero-title"
          value={text(block.heading)}
          style={elementCss(getElementStyle('heading'))}
          selected={isSelected('heading')}
          onSelect={() => selectElement('heading', block.asH1 ? 'H1' : '標題')}
          onCommit={(heading) => update({heading})}
        />
        <ET
          className="bfy-hero-body"
          value={text(block.content)}
          style={elementCss(getElementStyle('content'))}
          selected={isSelected('content')}
          onSelect={() => selectElement('content', '內文')}
          onCommit={(next) => update({content: plainContent(block.content, next, createKey)})}
        />
      </div>
    )
  }

  if (type === 'canvasButtonGroup') {
    const buttons = asBlocks(block.buttons)
    return (
      <div className="canvas-buttons">
          {buttons.map((button, index) => {
            const key = String(button._key || `btn_${index}`)
            return (
              <ET
                key={key}
                className={`canvas-btn ${text(button.variant, 'solid') === 'line' ? 'canvas-btn--line' : 'canvas-btn--solid'}`}
                value={text(button.label)}
                style={elementCss(getElementStyle(`button:${key}:label`))}
                selected={isSelected(`button:${key}:label`)}
                onSelect={() => selectElement(`button:${key}:label`, '按鈕')}
                onCommit={(label) => update({buttons: patchBlockList(buttons, key, {label})})}
              />
            )
          })}
      </div>
    )
  }

  if (type === 'canvasHeroSplit') {
    const renderSide = (side: 'left' | 'right') =>
      asBlocks(block[side]).map((node, index) => {
        const list = asBlocks(block[side])
        const rendered = renderBuyforyousBlock(node._type, {
          ...ctx,
          block: node,
          update: (changes) => update({[side]: patchBlockList(list, node._key, changes)}),
        })
        return (
          <div key={node._key} className="bfy-nested-brick">
            <InsertMarker spot={{place: 'field', blockKey: block._key, field: side, index}} />
            <BlockToolbarSlot blockKey={node._key} />
            <ImageAnchor blockKey={node._key}>
              {rendered || (
                <div className="bfy-nested-chip">
                  <span>{ctx.blockLabel(node._type, node)}</span>
                </div>
              )}
            </ImageAnchor>
          </div>
        )
      })
    const right = asBlocks(block.right)
    return (
      <div className="canvas-hero-split">
        <div className="canvas-hero-split__main">
          {renderSide('left')}
          <InsertMarker spot={{place: 'field', blockKey: block._key, field: 'left', index: asBlocks(block.left).length}} />
        </div>
        {right.length || block.showBundlePrices === true ? (
          <div className="canvas-hero-split__aside">
            {renderSide('right')}
            <InsertMarker spot={{place: 'field', blockKey: block._key, field: 'right', index: right.length}} />
            {block.showBundlePrices === true ? <ProductPacksPreview selectable={false} /> : null}
          </div>
        ) : null}
      </div>
    )
  }

  if (type === 'sectionBlock') {
    const children = asBlocks(block.content)
    const bgUrl =
      sanityImageUrl(block.backgroundImage) ||
      (typeof block.background === 'string' && /^https?:\/\//i.test(block.background) ? block.background : '')
    const overlayColor = String((block.displayStyle as {overlayColor?: unknown} | undefined)?.overlayColor || '').trim()
    const overlayOpacityRaw = String(
      (block.displayStyle as {overlayOpacity?: unknown} | undefined)?.overlayOpacity || '50%',
    )
    const overlayOpacityPct = Number.parseInt(overlayOpacityRaw, 10)
    const openGroupPicker = (index: number) => {
      ctx.openBlockPicker?.({place: 'field', blockKey: block._key, field: 'content', index})
    }
    /** 巢狀群組（色塊／徽章）：外殼樣式＋色塊與定位（sanity/lib/shape-block.ts，與前台共用） */
    const shape = ctx.nested ? readShape(block.shape) : null
    const nestedMin = Number((block as {minHeight?: unknown}).minHeight)
    const nestedStyle: CSSProperties = ctx.nested
      ? (() => {
          const {overlayColor: _oc, overlayOpacity: _oo, fontSize: _fs, surface: _s, ...rest} = (block.displayStyle || {}) as Record<string, unknown>
          return {
            boxSizing: 'border-box',
            ...displayStyleCss(rest),
            ...(Number.isFinite(nestedMin) && nestedMin > 0 ? {minHeight: `${nestedMin}px`} : {}),
            ...(shape && shape.position !== 'free' ? (shapeReactStyle(shape) as CSSProperties) : {}),
            // 自由定位的位置／尺寸放在外層包裝上，這裡填滿包裝
            ...(shape?.position === 'free' ? {width: '100%', height: '100%', margin: 0} : {}),
            // 跟著排列且有設寬：寬度放在外層包裝（置中容器裡包裝會縮成內容寬，% 會算錯），這裡填滿包裝
            ...(shape && shape.position !== 'free' && shape.width ? {width: '100%'} : {}),
            ...(shape?.centerContent ? {display: 'flex', flexDirection: 'column', justifyContent: 'center', textAlign: 'center'} : {}),
          } as CSSProperties
        })()
      : {}
    const nestedSelected = ctx.selection?.blockKey === block._key
    const hasFreeChildren = children.some((child) => readShape((child as {shape?: unknown}).shape)?.position === 'free')
    const shellStyle: CSSProperties = {
      position: 'relative',
      ...nestedStyle,
      // 有背景圖時給最低高度，避免空群組高度塌成一條看不到橫幅
      ...(bgUrl
        ? {
            backgroundImage: `url(${bgUrl})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat',
            minHeight: children.length ? '10rem' : '14rem',
          }
        : children.length || ctx.nested
          ? null
          : {minHeight: '7rem'}),
    }
    const groupAddRow = (index: number) => (
      <div className="bfy-group-plus" data-testid={`group-add-row-${block._key}`}>
        <InsertMarker spot={{place: 'field', blockKey: block._key, field: 'content', index}} />
        <button
          type="button"
          className="column-empty-add"
          title="在此群組加入積木"
          data-testid={`group-add-${block._key}-${index}`}
          onClick={(event) => {
            event.stopPropagation()
            openGroupPicker(index)
          }}
        >
          ＋ 加入積木
        </button>
        <ContainerPasteButton
          spot={{place: 'field', blockKey: block._key, field: 'content', index}}
          testId={`group-paste-${block._key}-${index}`}
        />
      </div>
    )
    return (
      <div
        className={`bfy-page-surface${ctx.nested ? ' is-nested-group' : ''}${ctx.nested && nestedSelected ? ' is-selected' : ''}`}
        style={{
          ...shellStyle,
          ...(ctx.nested && nestedSelected ? {outline: '2px solid #2563eb', outlineOffset: 2} : {}),
        }}
        data-testid={`section-surface-${block._key}`}
        onClick={
          ctx.nested
            ? (event) => {
                // 點到色塊本身（不是裡面的文字等子積木）→ 選這個群組，右側出現「色塊與定位」
                if ((event.target as HTMLElement | null)?.closest?.('button, a, [contenteditable="true"]')) return
                const own = (event.target as HTMLElement | null)?.closest?.('.bfy-page-surface') === event.currentTarget
                if (!own) return
                event.stopPropagation()
                ctx.selectBlock?.(block._key, '群組')
              }
            : undefined
        }
      >
        {overlayColor ? (
          <div
            className="bfy-section-overlay"
            aria-hidden
            style={{
              position: 'absolute',
              inset: 0,
              background: overlayColor,
              opacity: Number.isFinite(overlayOpacityPct) ? overlayOpacityPct / 100 : 0.5,
              pointerEvents: 'none',
              zIndex: 0,
            }}
          />
        ) : null}
        <div
          className="bfy-nested-list"
          style={{
            position: hasFreeChildren ? 'static' : 'relative',
            zIndex: 1,
            ...(ctx.nested ? {gap: 0} : {}),
            ...(shape?.centerContent ? {width: '100%', justifyItems: 'center', alignContent: 'center'} : {}),
          }}
        >
          {children.length ? (
            children.map((child, index) => {
              // 必須用 childCtx：選取／樣式綁定子積木本身。
              // 舊寫法只覆寫 update、selectElement 仍指向群組 → 右欄讀到 sectionBlock（無 stories）把圖片控制項整段藏掉。
              const childContext: BuyforyousCanvasCtx = {
                ...childCtx(ctx, child),
                nested: true,
                // 群組內子積木一律寫回 content[]（雙寫 updateByKey 當備援）。
                // 只靠 updateByKey 時，原則標籤 −／新增 在實測中不會進 state。
                update: (changes) => {
                  update({content: patchBlockList(children, child._key, changes)})
                  ctx.updateByKey?.(child._key, changes)
                },
                selectElement: (target, label) => {
                  if (ctx.selectBlock) ctx.selectBlock(child._key, label, target)
                  else selectElement(target, label)
                },
              }
              // 先走宿主渲染（舊版 designBlock 多重欄位等），再走專用積木；保留 canvasColumns.columns[].content。
              const childShape = child._type === 'sectionBlock' ? readShape((child as {shape?: unknown}).shape) : null
              const rendered =
                (child._type === 'sectionBlock' ? null : ctx.renderHostBlock?.(child)) || renderBuyforyousBlock(child._type, childContext)
              return (
                <div
                  key={child._key}
                  className={`bfy-nested-brick${childShape?.position === 'free' ? ' is-shape-free' : ''}`}
                  style={
                    childShape?.position === 'free'
                      ? (shapeReactStyle(childShape) as CSSProperties)
                      : childShape?.width
                        ? {width: childShape.width, maxWidth: '100%'}
                        : undefined
                  }
                >
                  <InsertMarker spot={{place: 'field', blockKey: block._key, field: 'content', index}} />
                  <BlockToolbarSlot blockKey={child._key} />
                  <ImageAnchor blockKey={child._key}>
                  {rendered || (
                    <div className="bfy-nested-chip">
                      <span className="bfy-nested-icon">{BUYFORYOUS_BLOCK_REGISTRY[child._type]?.icon || '◇'}</span>
                      <span>{ctx.blockLabel(child._type, child)}</span>
                    </div>
                  )}
                  </ImageAnchor>
                </div>
              )
            })
          ) : ctx.nested ? (
            /* 巢狀群組（色塊／徽章）沒有子積木是正常的：不放提示文字，選取時才出現「＋ 加入積木」 */
            nestedSelected ? groupAddRow(0) : null
          ) : (
            <div className="bfy-empty-hint bfy-group-empty" data-testid={`group-empty-${block._key}`}>
              <p>群組內尚無積木。按下方「＋ 加入積木」放入多重欄位／文字／圖片（會進這個群組，不是頁面最外層）。</p>
              {groupAddRow(0)}
            </div>
          )}
          {children.length && (!ctx.nested || nestedSelected) ? groupAddRow(children.length) : null}
        </div>
      </div>
    )
  }

  if (type === 'sectionTestimonials') {
    const items = rowItems(block)
    const Upload = ctx.ImageUploader
    return (
      <div className="canvas-quotes">
        <ET
          className="canvas-eyebrow"
          value={text(block.trustBadge)}
          style={elementCss(getElementStyle('trustBadge'))}
          selected={isSelected('trustBadge')}
          onSelect={() => selectElement('trustBadge', '信任標籤')}
          onCommit={(trustBadge) => update({trustBadge})}
        />
        <ET
          className="card-title"
          value={text(block.heading)}
          style={elementCss(getElementStyle('heading'))}
          selected={isSelected('heading')}
          onSelect={() => selectElement('heading', '區塊標題')}
          onCommit={(heading) => update({heading})}
        />
        <ET
          className="generic-intro"
          value={text(block.subheading)}
          style={elementCss(getElementStyle('subheading'))}
          selected={isSelected('subheading')}
          onSelect={() => selectElement('subheading', '區塊副標')}
          onCommit={(subheading) => update({subheading})}
        />
        <div className="canvas-quotes__row">
          {items.map((item, index) => {
            const key = String(item._key || `story_${index}`)
            return (
              <article key={key} className="canvas-quote">
                {Upload ? (
                  <Upload
                    label="會員頭像"
                      image={
                        (item.avatar as {url?: string; alt?: string; asset?: {_ref?: string}} | undefined) ||
                        (typeof item.avatarSrc === 'string' ? {url: item.avatarSrc} : undefined)
                      }
                    borderRadius="999"
                    onSelect={() => selectElement(`item:${key}:avatar`, '會員頭像')}
                    onUploaded={(avatar) =>
                      update({items: patchArrayItem(rowItems(block), key, {avatar})})
                    }
                    onClear={() =>
                      update({
                        items: patchArrayItem(rowItems(block), key, {avatar: undefined}),
                      })
                    }
                  />
                ) : null}
                <ET
                  className="card-desc"
                  value={text(item.quote)}
                  style={{...elementCss(getElementStyle(`item:${key}:quote`)), color: '#374151'}}
                  selected={isSelected(`item:${key}:quote`)}
                  onSelect={() => selectElement(`item:${key}:quote`, '故事')}
                  onCommit={(quote) => update({items: patchArrayItem(rowItems(block), key, {quote})})}
                />
                <ET
                  className="card-title"
                  value={text(item.authorName)}
                  style={{...elementCss(getElementStyle(`item:${key}:author`)), color: '#111827'}}
                  selected={isSelected(`item:${key}:author`)}
                  onSelect={() => selectElement(`item:${key}:author`, '署名')}
                  onCommit={(authorName) => update({items: patchArrayItem(rowItems(block), key, {authorName})})}
                />
                <ET
                  className="card-tag"
                  value={text(item.authorAge)}
                  style={elementCss(getElementStyle(`item:${key}:authorAge`))}
                  selected={isSelected(`item:${key}:authorAge`)}
                  onSelect={() => selectElement(`item:${key}:authorAge`, '會員年齡')}
                  onCommit={(authorAge) =>
                    update({items: patchArrayItem(rowItems(block), key, {authorAge})})
                  }
                />
                <ET
                  className="card-tag"
                  value={text(item.authorHint)}
                  style={elementCss(getElementStyle(`item:${key}:authorHint`))}
                  selected={isSelected(`item:${key}:authorHint`)}
                  onSelect={() => selectElement(`item:${key}:authorHint`, '身份／地區')}
                  onCommit={(authorHint) =>
                    update({items: patchArrayItem(rowItems(block), key, {authorHint})})
                  }
                />
                {items.length > 1 ? (
                  <RemoveBtn
                    onRemove={() => update({items: rowItems(block).filter((entry) => entry._key !== key)})}
                  />
                ) : null}
              </article>
            )
          })}
        </div>
        <AddBar
          label="新增評價"
          onAdd={() =>
            update({
              items: [
                ...rowItems(block),
                {_key: createKey(), quote: '請輸入會員分享', authorName: '會員'},
              ],
            })
          }
        />
      </div>
    )
  }

  if (type === 'sectionFaq') return <FaqBrick ctx={ctx} />

  if (type === 'shopHeroCarousel') {
    return <ShopHeroCanvasCarousel ctx={ctx} />
  }

  return renderOrthomolCanvasBlock(type, ctx)
}
