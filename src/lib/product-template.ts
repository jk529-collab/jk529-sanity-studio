import type {SanityClient} from 'sanity'

/** 網站設定未指定範本商品時，以奧適寶這頁的結構當預設範本。 */
export const DEFAULT_PRODUCT_TEMPLATE_ID = 'product-orthomol-immun'

/**
 * 範本提示詞只給編輯器看：存在積木的 `_hint`（主要欄位）與 `_hintSecondary`（第二欄位，例如 FAQ 回答、按鈕連結）。
 * 底線開頭的欄位不會出現在 Studio 表單，網站也不會讀取，所以不會被當成內容顯示。
 */
export const HINT_KEY = '_hint'
export const HINT_SECONDARY_KEY = '_hintSecondary'

/** 內容欄位：清空（保留結構與樣式）。 */
const BLANK_STRING_KEYS = new Set([
  'alt', 'imageAlt', 'imageSrc', 'caption', 'description', 'href', 'answer', 'intro', 'htmlContent', 'url',
  'text', 'question', 'heading',
])
/** 圖片：整個移除。 */
const DROP_KEYS = new Set(['image', 'asset'])

type Section = 'intro' | 'hero' | 'benefits' | 'stories' | 'traits' | 'faq' | 'other'
type Ctx = {section: Section; seen: Record<string, number>}

const TEXT_HINTS: Record<Section, Record<string, string[]>> = {
  intro: {
    paragraph: ['一句話說明這件商品解決什麼問題、適合誰'],
  },
  hero: {
    h3: ['規格小標，例如「尺寸／包裝規格」', '商品重點小標，例如「為什麼需要它」'],
    list: ['規格條列：尺寸、材質、重量、內容物…（一行一點）'],
    paragraph: ['商品描述：主要特色、成分或材質、適合誰用（2–3 句）'],
  },
  benefits: {
    h2: ['賣點區標題，例如「四大重點」'],
    h3: ['單一賣點標題（短句）'],
    paragraph: ['說明這個賣點：帶來什麼好處、依據是什麼'],
  },
  stories: {
    h2: ['情境段落標題，例如「使用情境」或「為什麼做這件商品」'],
    paragraph: ['描述一個使用情境或背後故事（2–4 句），搭配旁邊的照片'],
  },
  traits: {
    h2: ['商品特性區標題，例如「商品特性」'],
    list: ['特性條列：尺寸、材質、重量、包裝、保存或使用注意事項…（一行一點）'],
  },
  faq: {},
  other: {},
}
const GENERIC_TEXT_HINTS: Record<string, string> = {
  h1: '輸入商品名稱',
  h2: '區塊標題',
  h3: '小標題',
  list: '條列重點（一行一點）',
  paragraph: '段落內容：寫給顧客看的說明',
}

function textHint(node: Record<string, unknown>, ctx: Ctx): string {
  const structure = String(node.textStructure || 'paragraph')
  const table = TEXT_HINTS[ctx.section][structure]
  const seenKey = `${ctx.section}:${structure}`
  const index = ctx.seen[seenKey] || 0
  ctx.seen[seenKey] = index + 1
  if (table?.length) return table[Math.min(index, table.length - 1)]
  return GENERIC_TEXT_HINTS[structure] || GENERIC_TEXT_HINTS.paragraph
}

function hintsFor(node: Record<string, unknown>, ctx: Ctx): [string, string?] | null {
  switch (node._type) {
    case 'textBlock':
      return [textHint(node, ctx)]
    case 'imageSection':
      return ['上傳商品照片，第一張為大圖']
    case 'inlineImage':
      return [ctx.section === 'stories' ? '上傳情境照片（建議 4:3）' : '上傳商品實拍或包裝照片（建議 4:3）']
    case 'canvasTag':
      return ['賣點標籤（2–6 字，例如「台灣現貨」）']
    case 'inlineButton': {
      const role = String(node.buttonRole || '')
      const label =
        role === 'cart'
          ? '按鈕文字，例如「加入購物車」（留空用全站設定）'
          : role === 'pay'
            ? '按鈕文字，例如「查看轉帳帳號」（留空用全站設定）'
            : '按鈕文字'
      return [label, '按鈕連結，例如 /shop/cart?sku=商品代號']
    }
    case 'sectionFaq':
      return ['FAQ 標題，例如「常見問題」']
    case 'faqItem':
      return ['顧客常問的問題，例如「怎麼選規格？」', '簡短直接的回答（1–3 句）']
    default:
      return null
  }
}

function newKey(): string {
  return Math.random().toString(36).slice(2, 10)
}

function sectionOf(block: Record<string, unknown>, sectionIndex: number): Section {
  if (block._type === 'textBlock') return 'intro'
  if (block._type === 'sectionFaq') return 'faq'
  if (block._type === 'canvasColumns') return 'hero'
  if (block._type === 'sectionBlock') return (['benefits', 'stories', 'traits'] as Section[])[sectionIndex] || 'other'
  return 'other'
}

function blankNode(value: unknown, ctx: Ctx): unknown {
  if (Array.isArray(value)) return value.map((item) => blankNode(item, ctx))
  if (!value || typeof value !== 'object') return value
  const src = value as Record<string, unknown>
  const out: Record<string, unknown> = {}
  for (const [key, raw] of Object.entries(src)) {
    if (key === '_key') {
      out._key = newKey()
      continue
    }
    if (key === HINT_KEY || key === HINT_SECONDARY_KEY) continue
    if (DROP_KEYS.has(key)) continue
    if (key === 'images' && Array.isArray(raw)) {
      out.images = []
      continue
    }
    // 文字積木的 Portable Text 內容、標籤文字：清空
    if ((key === 'content' && src._type === 'textBlock') || (key === 'label' && Array.isArray(raw))) {
      out[key] = []
      continue
    }
    if (key === 'label' && typeof raw === 'string') {
      out.label = ''
      continue
    }
    if (key === 'editorMode' && raw === 'html') {
      out.editorMode = 'text'
      continue
    }
    if (typeof raw === 'string' && BLANK_STRING_KEYS.has(key)) {
      out[key] = ''
      continue
    }
    out[key] = blankNode(raw, ctx)
  }
  const hints = hintsFor(src, ctx)
  if (hints) {
    out[HINT_KEY] = hints[0]
    if (hints[1]) out[HINT_SECONDARY_KEY] = hints[1]
  }
  return out
}

type Row = Record<string, unknown>

function asRows(value: unknown): Row[] {
  return Array.isArray(value) ? value.filter((b): b is Row => Boolean(b) && typeof b === 'object') : []
}

function findDeep(nodes: Row[], match: (node: Row) => boolean): Row | undefined {
  for (const node of nodes) {
    if (match(node)) return node
    for (const key of ['columns', 'content'] as const) {
      const hit = findDeep(asRows(node[key]), match)
      if (hit) return hit
    }
  }
  return undefined
}

/** 只沿用範本積木的外觀（框線、底色、內外距、元素樣式），不沿用任何文字或圖片。 */
function styleOf(node: Row | undefined): Row {
  if (!node) return {}
  const out: Row = {}
  for (const key of ['displayStyle', 'elementStyles', 'cssContent', 'aspectRatio', 'autoplay']) {
    if (node[key] !== undefined) out[key] = blankNode(node[key], {section: 'other', seen: {}})
  }
  return out
}

function textBrick(style: Row, structure: string, hint: string): Row {
  return {...style, _key: newKey(), _type: 'textBlock', textStructure: structure, editorMode: 'text', text: '', content: [], [HINT_KEY]: hint}
}

/**
 * 「套用商品範本」的固定主版面（其他積木由編輯者自行新增）：
 * 上方頁面描述（文字積木）→ 雙欄：左欄圖庫；右欄商品名稱（H2）、售價（可選規格，綁商品「組合／方案」）、
 * 購買數量、產品訊息、使用場景、FAQ。外觀沿用範本商品（預設奧適寶），文字與圖片一律清空並附編輯器提示詞。
 */
export function blankTemplateBlocks(blocks: unknown): Record<string, unknown>[] {
  const source = asRows(blocks)
  const introSrc = source.find((b) => b._type === 'textBlock')
  const columnsSrc = source.find((b) => b._type === 'canvasColumns')
  const srcColumns = asRows(columnsSrc?.columns)
  const gallerySrc = findDeep(srcColumns, (b) => b._type === 'imageSection')
  const rightTextSrc = findDeep(srcColumns.slice(1), (b) => b._type === 'textBlock')
  const faqSrc = findDeep(source, (b) => b._type === 'sectionFaq')
  const rightStyle = styleOf(rightTextSrc)

  const intro = textBrick(styleOf(introSrc), 'paragraph', '頁面描述：一句話說明這件商品解決什麼問題、適合誰')
  const gallery: Row = {
    ...styleOf(gallerySrc),
    _key: newKey(),
    _type: 'imageSection',
    galleryRole: 'gallery',
    images: [],
    alt: '',
    caption: '',
    description: '',
    [HINT_KEY]: '上傳商品照片，第一張為大圖',
  }
  const name = textBrick(rightStyle, 'h2', '輸入商品名稱')
  const price: Row = {_key: newKey(), _type: 'productPackPrices', selectable: true, showNote: true, heading: ''}
  const quantity: Row = {_key: newKey(), _type: 'productQuantity', label: '', showSubtotal: true}
  const info = textBrick(rightStyle, 'list', '產品訊息：規格、成分或材質、尺寸、內容物、保存方式…（一行一點）')
  const scenes: Row = {
    _key: newKey(),
    _type: 'productScenes',
    heading: '',
    items: [{_key: newKey(), _type: 'productScene', heading: '', body: '', alt: ''}],
    [HINT_KEY]: '使用場景：放一張情境照片，寫一句什麼時候、誰會用到',
  }
  const faq: Row = faqSrc
    ? {...(blankNode(faqSrc, {section: 'faq', seen: {}}) as Row), items: [blankNode(asRows(faqSrc.items)[0] || {_type: 'faqItem'}, {section: 'faq', seen: {}})]}
    : {_key: newKey(), _type: 'sectionFaq', heading: '', items: [{_key: newKey(), _type: 'faqItem', question: '', answer: ''}]}
  const faqItems = asRows(faq.items).map((item) => ({
    ...item,
    _key: newKey(),
    _type: 'faqItem',
    question: '',
    answer: '',
    [HINT_KEY]: hintsFor({_type: 'faqItem'}, {section: 'faq', seen: {}})?.[0],
    [HINT_SECONDARY_KEY]: hintsFor({_type: 'faqItem'}, {section: 'faq', seen: {}})?.[1],
  }))
  const faqBlock: Row = {...faq, _key: newKey(), heading: '', items: faqItems, [HINT_KEY]: 'FAQ 標題，例如「常見問題」'}

  const column = (index: number, content: Row[]): Row => {
    const src = srcColumns[index]
    return {
      _key: newKey(),
      _type: 'canvasColumn',
      widthPercent: typeof src?.widthPercent === 'number' ? src.widthPercent : 50,
      ...(src?.displayStyle ? {displayStyle: src.displayStyle} : {}),
      content,
    }
  }
  const columns: Row = {
    ...styleOf(columnsSrc),
    _key: newKey(),
    _type: 'canvasColumns',
    columnCount: 2,
    intro: '',
    columns: [column(0, [gallery]), column(1, [name, price, quantity, info, scenes, faqBlock])],
  }
  return [intro, columns]
}

/** 讀出積木的編輯器提示詞（沒有就回傳空字串）。 */
export function editorHint(block: unknown, secondary = false): string {
  if (!block || typeof block !== 'object') return ''
  const raw = (block as Record<string, unknown>)[secondary ? HINT_SECONDARY_KEY : HINT_KEY]
  return typeof raw === 'string' ? raw : ''
}

/** 讀「網站設定 → 商品範本」指定的商品（未設定時用奧適寶）的外觀，套到固定主版面。 */
export async function loadProductTemplateBlocks(client: SanityClient): Promise<Record<string, unknown>[]> {
  const settingsRef = await client.fetch<string | null>(
    `*[_id == "siteSettings"][0].productTemplate._ref`,
  )
  const ids = [settingsRef, DEFAULT_PRODUCT_TEMPLATE_ID]
    .filter((id): id is string => typeof id === 'string' && id.length > 0)
    .map((id) => id.replace(/^drafts\./, ''))
  for (const id of ids) {
    const blocks = await client.fetch<unknown>(`*[_id == $id][0].pageBuilder`, {id})
    if (Array.isArray(blocks) && blocks.length) return blankTemplateBlocks(blocks)
  }
  // 找不到範本商品時仍給固定主版面（沒有可沿用的外觀）
  return blankTemplateBlocks([])
}
