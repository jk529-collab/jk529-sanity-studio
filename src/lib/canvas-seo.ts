import {displayText, toTextBlocks, type CanvasBlock} from './canvas-block-model'
import {defaultHeadingTag, isHeadingFieldName, readFieldStyle, resolveFieldTag} from './canvas-field-styles'

export type OutlineNode = {
  key: string
  level: 1 | 2 | 3 | 4 | 5 | 6
  label: string
  blockKey: string
  path: string
}

export type SeoIssue = {
  code: 'multiple-h1' | 'skipped-level' | 'canvas-h1'
  message: string
}

function headingLevel(tag: string): number | null {
  const match = /^h([1-6])$/.exec(tag)
  return match ? Number(match[1]) as 1 | 2 | 3 | 4 | 5 | 6 : null
}

function pushHeading(
  list: OutlineNode[],
  blockKey: string,
  path: string,
  tag: string,
  label: string,
) {
  const level = headingLevel(tag)
  if (!level || level === 1) return
  const text = label.trim()
  if (!text) return
  list.push({key: `${blockKey}:${path}`, level: level as OutlineNode['level'], label: text, blockKey, path})
}

function scanFieldHeadings(block: CanvasBlock, list: OutlineNode[]) {
  const blockKey = block._key || block._type || 'block'
  const walk = (value: unknown, path: string[]) => {
    if (!value || typeof value !== 'object') return
    if (Array.isArray(value)) {
      value.forEach((item, index) => walk(item, [...path, String(index)]))
      return
    }
    const record = value as Record<string, unknown>
    for (const [name, child] of Object.entries(record)) {
      if (name.startsWith('_')) continue
      const nextPath = [...path, name]
      if (typeof child === 'string' && isHeadingFieldName(name) && child.trim()) {
        const tag = resolveFieldTag(block, nextPath, defaultHeadingTag(nextPath))
        pushHeading(list, blockKey, nextPath.join('.'), tag, child)
      }
      if (typeof child === 'object' && child) walk(child, nextPath)
    }
  }
  walk(block, [])
}

export function collectPageOutline(pageTitle: string, blocks: CanvasBlock[]): OutlineNode[] {
  const outline: OutlineNode[] = []
  if (pageTitle.trim()) {
    outline.push({key: 'page-title', level: 1, label: pageTitle.trim(), blockKey: 'page', path: 'title'})
  }

  const visit = (items: CanvasBlock[]) => {
    for (const block of items) {
      if (block._type === 'canvasText') {
        toTextBlocks(block).forEach((item, index) => {
          const style = item.style || 'normal'
          const level = headingLevel(style)
          if (!level || level === 1) return
          const label = (item.children || []).map((span) => span.text || '').join('')
          pushHeading(outline, block._key || 'canvasText', `content.${index}`, style, label)
        })
      } else {
        scanFieldHeadings(block, outline)
      }
      if (block._type === 'sectionBlock' && Array.isArray(block.content)) visit(block.content as CanvasBlock[])
      if (block._type === 'canvasColumns' && Array.isArray(block.columns)) {
        for (const column of block.columns as CanvasBlock[]) {
          if (Array.isArray(column.content)) visit(column.content as CanvasBlock[])
        }
      }
      if (block._type === 'canvasHeroSplit') {
        if (Array.isArray(block.left)) visit(block.left as CanvasBlock[])
        if (Array.isArray(block.right)) visit(block.right as CanvasBlock[])
      }
    }
  }
  visit(blocks)
  return outline
}

export function validatePageSeo(pageTitle: string, blocks: CanvasBlock[]): SeoIssue[] {
  const issues: SeoIssue[] = []
  const outline = collectPageOutline(pageTitle, blocks)
  const h1s = outline.filter((item) => item.level === 1)
  if (h1s.length > 1) {
    issues.push({code: 'multiple-h1', message: `頁面有多個 H1（${h1s.length} 個）：${h1s.map((item) => item.label).join('、')}`})
  }

  // Canvas must not emit H1 tags (page title owns H1)
  const canvasH1: string[] = []
  const checkCanvasH1 = (items: CanvasBlock[]) => {
    for (const block of items) {
      if (block._type === 'canvasText') {
        toTextBlocks(block).forEach((item, index) => {
          if (item.style === 'h1') canvasH1.push(`文字區塊 ${index + 1}`)
        })
      }
      const fs = block.fieldStyles && typeof block.fieldStyles === 'object' ? block.fieldStyles as Record<string, {tag?: string}> : {}
      for (const [path, style] of Object.entries(fs)) {
        if (style?.tag === 'h1') canvasH1.push(`${block._type}.${path}`)
      }
      if (block._type === 'sectionBlock' && Array.isArray(block.content)) checkCanvasH1(block.content as CanvasBlock[])
      if (block._type === 'canvasColumns' && Array.isArray(block.columns)) {
        for (const column of block.columns as CanvasBlock[]) {
          if (Array.isArray(column.content)) checkCanvasH1(column.content as CanvasBlock[])
        }
      }
      if (block._type === 'canvasHeroSplit') {
        if (Array.isArray(block.left)) checkCanvasH1(block.left as CanvasBlock[])
        if (Array.isArray(block.right)) checkCanvasH1(block.right as CanvasBlock[])
      }
    }
  }
  checkCanvasH1(blocks)
  if (canvasH1.length) {
    issues.push({code: 'canvas-h1', message: `畫布不可使用 H1（全站唯一 H1 為頁面標題）：${canvasH1.join('、')}`})
  }

  const headingLevels = outline.filter((item) => item.level >= 2).map((item) => item.level)
  let prev = h1s.length ? 1 : 0
  for (const level of headingLevels) {
    if (prev && level > prev + 1) {
      issues.push({
        code: 'skipped-level',
        message: `標題層級跳階：H${prev} 後不可直接接 H${level}（請補上 H${prev + 1} 或調整標籤）`,
      })
      break
    }
    prev = level
  }
  return issues
}

export function outlineIndent(level: number) {
  return Math.max(0, level - 1) * 14
}
