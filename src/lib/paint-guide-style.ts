import {stegaClean} from '@sanity/client/stega'
import {displayStyleInline, mergeInlineStyles} from './display-style-css'

type StyleEntry = {target?: string; style?: unknown}

function cleanStyle(value: unknown): unknown {
  if (!value || typeof value !== 'object') return value
  const next: Record<string, unknown> = {}
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    next[key] = typeof raw === 'string' ? stegaClean(raw) : raw
  }
  return next
}

function mergeCss(prev: string, next: string): string {
  const map = new Map<string, string>()
  for (const chunk of [prev, next]) {
    for (const part of chunk.split(';')) {
      const splitAt = part.indexOf(':')
      if (splitAt <= 0) continue
      const key = part.slice(0, splitAt).trim().toLowerCase()
      const val = part.slice(splitAt + 1).trim()
      if (key && val) map.set(key, val)
    }
  }
  return [...map].map(([key, val]) => `${key}:${val}`).join(';')
}

function paintTag(tag: string, css: string): string {
  if (!css) return tag
  if (/\sstyle="/.test(tag)) {
    return tag.replace(/\sstyle="([^"]*)"/, (_all, prev) => ` style="${mergeCss(prev, css)}"`)
  }
  return tag.replace(/<([a-zA-Z0-9]+)/, `<$1 style="${css}"`)
}

/** Write canvas shell and per-element styles into the prototype HTML. */
export function paintGuideHtml(
  html: string,
  displayStyle: unknown,
  elementStyles: StyleEntry[] | undefined,
): string {
  if (!html.includes('class="agent-guide"')) return html
  let next = html.replace(/\bis-style-target\b\s?/g, '')
  const entries = Array.isArray(elementStyles) ? elementStyles : []
  const shell = mergeInlineStyles(
    displayStyleInline(cleanStyle(displayStyle)),
    displayStyleInline(cleanStyle(entries.find((entry) => entry.target === 'guide')?.style)),
  )
  if (shell) {
    next = next.replace(/<div\b[^>]*\bclass="agent-guide"[^>]*>/, (tag) => paintTag(tag, shell))
  }
  for (const entry of entries) {
    const id = String(entry.target || '').match(/^bfy:(\d+)$/)?.[1]
    if (!id) continue
    const css = displayStyleInline(cleanStyle(entry.style))
    if (!css) continue
    const re = new RegExp(`<[a-zA-Z0-9]+\\b[^>]*\\sdata-bfy="${id}"[^>]*>`, 'g')
    next = next.replace(re, (tag) => paintTag(tag, css))
  }
  return next
}
