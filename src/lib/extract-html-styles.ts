/**
 * 從 HTML 抽出 &lt;style&gt;…&lt;/style&gt; 內容，方便貼上整包代碼後分開到 CSS 頁籤。
 * 不處理元素上的 style="…" 行內樣式（那些應留在 HTML）。
 */
export function extractStylesFromHtml(html: string): {
  html: string
  css: string
  count: number
} {
  const source = typeof html === 'string' ? html : ''
  const chunks: string[] = []
  const nextHtml = source.replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, (_full, body: string) => {
    const trimmed = String(body || '').trim()
    if (trimmed) chunks.push(trimmed)
    return ''
  })

  return {
    html: nextHtml.replace(/\n{3,}/g, '\n\n').trim(),
    css: chunks.join('\n\n'),
    count: chunks.length,
  }
}

/** 合併既有 CSS 與新抽出的片段（去重空白） */
export function mergeCssBlocks(existing: string, extracted: string): string {
  const a = (existing || '').trim()
  const b = (extracted || '').trim()
  if (!a) return b
  if (!b) return a
  if (a.includes(b)) return a
  return `${a}\n\n/* —— 自 HTML 提取 —— */\n${b}`
}
