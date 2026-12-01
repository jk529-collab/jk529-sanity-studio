export type GuideOutlineItem = {
  id: string
  level: 'h1' | 'h2' | 'h3' | 'h4'
  label: string
}

const HEADING = /<h([1-4])\b([^>]*)>([\s\S]*?)<\/h\1>/gi

function plain(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Headings already in the prototype, in reading order. */
export function guideOutline(html: string): GuideOutlineItem[] {
  const items: GuideOutlineItem[] = []
  let match: RegExpExecArray | null
  const source = String(html || '')
  while ((match = HEADING.exec(source))) {
    const level = `h${match[1]}` as GuideOutlineItem['level']
    const attrs = match[2] || ''
    const id = attrs.match(/data-bfy="(\d+)"/)?.[1] || ''
    const label = plain(match[3]).slice(0, 32)
    if (!label) continue
    items.push({id, level, label})
  }
  HEADING.lastIndex = 0
  return items
}

/** Give each heading a stable id so the outline can select it. */
export function stampGuideHeadings(html: string): string {
  let n = 1
  const used = new Set<string>()
  for (const hit of html.matchAll(/data-bfy="(\d+)"/g)) used.add(hit[1])
  while (used.has(String(n))) n += 1
  return html.replace(HEADING, (full, level: string, attrs: string, inner: string) => {
    if (/data-bfy="\d+"/.test(attrs)) return full
    const id = String(n)
    n += 1
    while (used.has(String(n))) n += 1
    used.add(id)
    return `<h${level}${attrs} data-bfy="${id}">${inner}</h${level}>`
  })
}

/** Change the heading level of one stamped node. The words stay. */
export function setGuideHeadingLevel(html: string, id: string, level: 'h1' | 'h2' | 'h3' | 'h4' | 'p'): string {
  const re = new RegExp(`<(h[1-4]|p)\\b([^>]*data-bfy="${id}"[^>]*)>([\\s\\S]*?)<\\/(h[1-4]|p)>`, 'i')
  return html.replace(re, `<${level}$2>$3</${level}>`)
}
