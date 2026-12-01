import {stegaClean} from '@sanity/client/stega'
import {portableTextPlain} from './portable-text-plain'
import {outlineLevel, portableHeadingPlan} from './heading-level'

export type CanvasTocHeading = {
  key: string
  blockKey: string
  id: string
  label: string
  level: number
  portableBlockKey?: string
}

type CanvasBlock = Record<string, unknown> & {_key?: string; _type?: string}

function plain(value: unknown): string {
  return stegaClean(portableTextPlain(value)).replace(/\s+/g, ' ').trim()
}

function safeAnchorPart(value: string): string {
  return value.replace(/[^A-Za-z0-9_-]/g, '-')
}

function nestedBlocks(block: CanvasBlock): CanvasBlock[] {
  const result: CanvasBlock[] = []
  for (const field of ['content', 'left', 'right', 'leftColumn', 'rightColumn']) {
    if (Array.isArray(block[field])) result.push(...(block[field] as CanvasBlock[]))
  }
  if (Array.isArray(block.columns)) {
    for (const column of block.columns as CanvasBlock[]) {
      if (Array.isArray(column.content)) result.push(...(column.content as CanvasBlock[]))
    }
  }
  if (Array.isArray(block.rows)) {
    for (const row of block.rows as CanvasBlock[]) {
      if (!Array.isArray(row.columns)) continue
      for (const column of row.columns as CanvasBlock[]) {
        if (Array.isArray(column.content)) result.push(...(column.content as CanvasBlock[]))
      }
    }
  }
  if (Array.isArray(block.items)) {
    for (const item of block.items as CanvasBlock[]) {
      if (Array.isArray(item.blocks)) result.push(...(item.blocks as CanvasBlock[]))
    }
  }
  return result
}

function headingsForBlock(block: CanvasBlock): Array<{key: string; label: string; level: number}> {
  const type = String(block._type || '')
  const blockKey = String(block._key || '')
  if (!blockKey) return []

  if (type === 'textBlock') {
    const authored = Number(/^h([1-6])$/.exec(String(block.textStructure || ''))?.[1])
    // 文字積木的層級就是它的「文字結構」，不套用其他積木的「標題層級」設定。
    const level = authored || 0
    const label = plain(block.text || block.content)
    return level && label ? [{key: blockKey, label, level}] : []
  }

  if (type === 'canvasText' && Array.isArray(block.content)) {
    const items = block.content as CanvasBlock[]
    const authoredLevels = items
      .filter((item) => item._type === 'block' && !item.listItem)
      .map((item) => Number(/^h([1-6])$/.exec(String(item.style || ''))?.[1] ?? 0))
      .filter(Boolean)
    const plan = portableHeadingPlan(undefined, authoredLevels)
    return items.flatMap((item, index) => {
      const authored = Number(/^h([1-6])$/.exec(String(item.style || ''))?.[1])
      const planned = authored && plan ? plan(authored) : ''
      const level = planned ? (planned === 'div' ? 0 : Number(planned.slice(1))) : authored
      const label = plain([item])
      const portableBlockKey = String(item._key || index)
      return level && label
        ? [{key: `${blockKey}-${portableBlockKey}`, label, level, portableBlockKey}]
        : []
    })
  }

  if (type === 'designBlock' && block.designKind === 'toc') return []
  if (type === 'sectionBlock') return []

  const titleValue =
    type === 'sectionLeadCapture'
      ? block.title || block.heading
      : type === 'orthomolHero'
        ? block.pageTitle || block.heading
        : type === 'sectionHero' || type === 'heroSection'
          ? block.title || block.heading
          : block.heading
  const label = plain(titleValue)
  if (!label) return []
  const isHero = type === 'sectionHero' || type === 'heroSection'
  const level = outlineLevel(
    // 首屏用畫布上的「標題結構」；其他積木用「標題層級」。
    isHero ? String(block.headingStructure || '') || undefined : block.headingLevel,
    isHero || type === 'orthomolHero' ? 1 : 2,
  )
  return level ? [{key: blockKey, label, level}] : []
}

export function collectCanvasTocHeadings(blocks: unknown): CanvasTocHeading[] {
  if (!Array.isArray(blocks)) return []
  const result: CanvasTocHeading[] = []

  const walk = (items: CanvasBlock[]) => {
    for (const block of items) {
      const blockKey = String(block._key || '')
      for (const heading of headingsForBlock(block)) {
        result.push({
          ...heading,
          blockKey,
          id: `canvas-toc-${safeAnchorPart(heading.key)}`,
        })
      }
      walk(nestedBlocks(block))
    }
  }

  walk(blocks as CanvasBlock[])
  return result
}
