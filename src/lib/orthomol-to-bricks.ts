/**
 * Map sealed Orthomol blocks into native canvas bricks.
 * Copies stored strings, image assets, and URLs. Does not invent copy.
 */

type Row = Record<string, unknown> & { _key?: string; _type?: string }

function textOf(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (Array.isArray(value)) {
    return value
      .map((block) => {
        if (!block || typeof block !== 'object') return ''
        const children = (block as { children?: Array<{ text?: string }> }).children
        return Array.isArray(children) ? children.map((child) => child?.text || '').join('') : ''
      })
      .join('\n')
      .trim()
  }
  return ''
}

function rows(value: unknown): Row[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is Row => !!item && typeof item === 'object')
}

function stringsOf(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value
    .map((item) => (typeof item === 'string' ? item.trim() : textOf(item)))
    .filter(Boolean)
}

function key(prefix: string, id: string) {
  return `${prefix}-${id}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80)
}

function textBrick(id: string, textStructure: string, value: unknown) {
  const text = textOf(value)
  if (!text) return null
  return {
    _type: 'textBlock',
    _key: key('txt', id),
    textStructure,
    text,
    editorMode: 'text',
  }
}

function imageBrick(id: string, item: Row, role: 'main' | 'thumb', group: string) {
  const image = item.image && typeof item.image === 'object' ? item.image : undefined
  const imageSrc = typeof item.imageSrc === 'string' ? item.imageSrc : typeof item.src === 'string' ? item.src : ''
  const alt = textOf(item.alt) || textOf(item.imageAlt)
  if (!image && !imageSrc) return null
  return {
    _type: 'inlineImage',
    _key: key(role === 'main' ? 'img' : 'thumb', id),
    ...(image ? { image } : {}),
    ...(imageSrc ? { imageSrc } : {}),
    alt,
    imageWidthPercent: 100,
    aspectRatio: role === 'thumb' ? '1 / 1' : 'auto',
    borderRadius: '0',
    hoverEffect: 'none',
    galleryGroup: group,
    galleryRole: role,
    ...(typeof item.itemId === 'string' ? { itemId: item.itemId } : {}),
  }
}

function buttonBrick(id: string, item: Row, optionGroup?: string) {
  const label = textOf(item.label)
  if (!label) return null
  const href = typeof item.href === 'string' ? item.href : ''
  return {
    _type: 'inlineButton',
    _key: key('btn', id),
    label,
    ...(href ? { href } : {}),
    styleToken: item.variant === 'primary' || item.styleToken === 'brand' ? 'brand' : 'outline',
    align: 'start',
    ...(optionGroup ? { optionGroup } : {}),
    ...(typeof item.id === 'string' ? { optionId: item.id } : {}),
    ...(typeof item.orderNote === 'string' ? { orderNote: item.orderNote } : {}),
    displayStyle: {
      borderWidth: '1px',
      borderStyle: 'solid',
      borderColor: '#d7dde5',
      borderRadius: '8px',
      padding: '12px 16px',
    },
  }
}

function column(id: string, content: Array<Row | null>, widthPercent?: number, displayStyle?: Record<string, string>) {
  const bricks = content.filter(Boolean) as Row[]
  return {
    _type: 'canvasColumn',
    _key: key('col', id),
    ...(widthPercent ? { widthPercent } : {}),
    ...(displayStyle ? { displayStyle } : {}),
    content: bricks,
  }
}

function row(id: string, columns: Row[], rowRole?: string) {
  return {
    _type: 'canvasColumns',
    _key: key('row', id),
    columnCount: columns.length,
    ...(rowRole ? { rowRole } : {}),
    columns,
  }
}

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = []
  for (let index = 0; index < items.length; index += size) out.push(items.slice(index, index + size))
  return out
}

function storySide(id: string, item: Row) {
  return [
    textBrick(`${id}-title`, 'h2', item.title),
    textBrick(`${id}-body`, 'paragraph', item.body),
  ]
}

function mapHero(block: Row): Row[] {
  const id = String(block._key || 'hero')
  const actions = rows(block.pageActions)
    .map((item, index) => buttonBrick(`${id}-action-${item._key || index}`, item))
    .filter((item): item is NonNullable<typeof item> => !!item)
  return [
    row(id, [
      column(
        id,
        [
          textBrick(`${id}-eyebrow`, 'paragraph', block.brandEyebrow),
          textBrick(`${id}-title`, 'h2', block.pageTitle),
          textBrick(`${id}-lead`, 'paragraph', block.pageLead),
          textBrick(`${id}-note`, 'paragraph', block.disclaimer),
          ...actions,
        ],
      ),
    ]),
  ]
}

function mapProduct(block: Row): Row[] {
  const id = String(block._key || 'product')
  const gallery = rows(block.gallery)
  const group = `gallery-${id}`
  const mainSource = gallery[0]
  const main = mainSource ? imageBrick(`${id}-main`, { ...mainSource, _key: `${id}-main` }, 'main', group) : null
  const thumbRows = chunk(gallery, 6).map((slice, rowIndex) =>
    row(
      `${id}-thumbs-${rowIndex}`,
      slice.map((item, index) =>
        column(`${id}-thumb-${rowIndex}-${item._key || index}`, [
          imageBrick(`${id}-${item._key || index}`, item, 'thumb', group),
        ]),
      ),
      'thumbs',
    ),
  )
  const bullets = stringsOf(block.heroBullets).map((line, index) => textBrick(`${id}-bullet-${index}`, 'list', line))
  const skus = rows(block.skuOptions)
    .map((item, index) => buttonBrick(`${id}-sku-${item._key || index}`, item, `sku-${id}`))
    .filter((item): item is NonNullable<typeof item> => !!item)
  const actions = rows(block.afterSkuActions)
    .map((item, index) => buttonBrick(`${id}-after-${item._key || index}`, item))
    .filter((item): item is NonNullable<typeof item> => !!item)
  return [
    row(id, [
      column(`${id}-media`, [main, ...thumbRows], 50),
      column(
        `${id}-copy`,
        [
          textBrick(`${id}-h1`, 'h1', block.heroPanelTitle),
          ...bullets,
          textBrick(`${id}-dosage`, 'paragraph', block.dosageSelectLabel),
          ...skus,
          textBrick(`${id}-micro`, 'h2', block.micronutrientsHeading),
          textBrick(`${id}-micro-body`, 'paragraph', block.micronutrientsBody),
          ...actions,
        ],
        50,
        { padding: '24px' },
      ),
    ]),
  ]
}

function mapBenefits(block: Row): Row[] {
  const id = String(block._key || 'benefits')
  const items = rows(block.items)
  const pairs = chunk(items, 2)
  const grids = pairs.map((pair, rowIndex) =>
    row(
      `${id}-grid-${rowIndex}`,
      pair.map((item, index) =>
        column(`${id}-item-${item._key || `${rowIndex}-${index}`}`, [
          textBrick(`${id}-${item._key || index}-title`, 'h3', item.title),
          textBrick(`${id}-${item._key || index}-body`, 'paragraph', item.body),
        ]),
      ),
    ),
  )
  return [textBrick(`${id}-heading`, 'h2', block.heading), ...grids].filter(Boolean) as Row[]
}

function mapStories(block: Row): Row[] {
  return rows(block.items).map((item, index) => {
    const id = String(item._key || `${block._key || 'story'}-${index}`)
    const image = imageBrick(id, item, 'main', `story-${id}`)
    const copy = column(`${id}-copy`, storySide(id, item))
    const media = column(`${id}-media`, [image])
    const flip = item.layout === 'image-right'
    return row(id, flip ? [copy, media] : [media, copy])
  })
}

function mapTraits(block: Row): Row[] {
  const id = String(block._key || 'traits')
  const lines = stringsOf(block.traits).map((line, index) => textBrick(`${id}-trait-${index}`, 'list', line))
  const image = imageBrick(id, block, 'main', `traits-${id}`)
  return [
    row(id, [
      column(`${id}-copy`, [textBrick(`${id}-heading`, 'h2', block.heading), ...lines]),
      column(`${id}-media`, [image]),
    ]),
  ]
}

function mapFaq(block: Row): Row[] {
  const id = String(block._key || 'faq')
  const faqs = rows(block.faqs)
  let lastCategory = ''
  const body: Array<Row | null> = [
    textBrick(`${id}-heading`, 'h2', block.heading),
    textBrick(`${id}-all`, 'paragraph', block.allLabel),
  ]
  faqs.forEach((item, index) => {
    const category = textOf(item.category)
    if (category && category !== lastCategory) {
      lastCategory = category
      body.push(textBrick(`${id}-cat-${index}`, 'h3', category))
    }
    body.push(textBrick(`${id}-q-${item._key || index}`, 'h3', item.question))
    body.push(textBrick(`${id}-a-${item._key || index}`, 'paragraph', item.answer))
  })
  return [row(id, [column(id, body)])]
}

function mapOrthomolBlock(block: Row): Row[] {
  switch (block._type) {
    case 'orthomolHero':
      return mapHero(block)
    case 'orthomolProduct':
      return mapProduct(block)
    case 'orthomolBenefits':
      return mapBenefits(block)
    case 'orthomolStories':
      return mapStories(block)
    case 'orthomolTraits':
      return mapTraits(block)
    case 'orthomolFaq':
      return mapFaq(block)
    default:
      return [block]
  }
}

export function mapOrthomolPageBuilder(pageBuilder: unknown): Row[] {
  if (!Array.isArray(pageBuilder)) return []
  return pageBuilder.map((block) => {
    if (!block || typeof block !== 'object') return block as Row
    const section = block as Row
    if (section._type !== 'sectionBlock' || !Array.isArray(section.content)) return section
    return {
      ...section,
      content: section.content.flatMap((child) =>
        child && typeof child === 'object' ? mapOrthomolBlock(child as Row) : [],
      ),
    }
  })
}
