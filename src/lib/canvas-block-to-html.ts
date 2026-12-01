import {displayText, type CanvasBlock} from './canvas-block-model'
import {portableTextToHtml} from './rich-text-html-sync'

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** 序列化失敗時留下的註解。不是版面，不能拿來蓋掉子積木。 */
export function isUnserializedPlaceholder(value: string): boolean {
  return /^<!--[^>]*尚無可序列化內容[^>]*-->$/.test(value.trim())
}

/** 程式碼包、純文字不算 HTML。用來避免把 script 丟進預覽後變成空白。 */
export function looksLikeHtml(value: string): boolean {
  const raw = value.trim()
  if (!raw || isUnserializedPlaceholder(raw)) return false
  if (raw.startsWith('<')) return true
  const head = raw.slice(0, 500)
  if (/props\.children|\bfunction\s*\(|!\s*function|\(function|\bimport\s|\bexport\s/.test(head)) return false
  return /<\/?[a-z][\w:-]*(\s[^<>]*)?>/i.test(raw)
}

function text(value: unknown, fallback = ''): string {
  return escapeHtml(displayText(value, fallback))
}

function rows(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? value.filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    : []
}

function radiusPx(value: unknown, fallback = '22'): string {
  const raw = displayText(value, fallback).trim() || fallback
  const n = Number(raw)
  return Number.isFinite(n) ? `${n}px` : '22px'
}

function faqRows(block: CanvasBlock): Record<string, unknown>[] {
  const fromItems = rows(block.items)
  if (fromItems.length) return fromItems
  return rows((block as {faqs?: unknown}).faqs)
}

function isFaqBlockType(type: string): boolean {
  return type === 'sectionFaq' || type === 'orthomolFaq' || type === 'canvasFaq'
}

/** FAQ：用 items／faqs 產出可見問答 + FAQPage JSON-LD（勿只留 h2） */
export function serializeFaqBlockHtml(block: CanvasBlock): string {
  const items = faqRows(block)
  const heading = displayText(block.heading, '常見問題')
  const list = items
    .map((item) => {
      const question = displayText(item.question)
      const answer = displayText(item.answer)
      if (!question && !answer) return ''
      return [
        `  <details class="faq-item">`,
        `    <summary>${text(question || '問題')}</summary>`,
        answer ? `    <p>${text(answer)}</p>` : '',
        `  </details>`,
      ]
        .filter(Boolean)
        .join('\n')
    })
    .filter(Boolean)
    .join('\n')

  const mainEntity = items
    .map((item) => {
      const question = displayText(item.question).trim()
      const answer = displayText(item.answer).trim()
      if (!question || !answer) return null
      return {
        '@type': 'Question',
        name: question,
        acceptedAnswer: {'@type': 'Answer', text: answer},
      }
    })
    .filter(Boolean)

  const ld =
    mainEntity.length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity,
        }
      : null

  const ldTag = ld
    ? `  <script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`
    : ''

  return [
    `<section class="section faq" data-faq>`,
    `  <h2>${text(heading)}</h2>`,
    `  <div class="faq-list">`,
    list || '    <!-- 尚無問答 -->',
    `  </div>`,
    ldTag,
    `</section>`,
  ]
    .filter(Boolean)
    .join('\n')
}

/** 從結構化積木產生 HTML（進入 code mode 且 htmlContent 为空時種子） */
export function serializeCanvasBlockHtml(block: CanvasBlock): string {
  const type = String(block._type || '')

  if (isFaqBlockType(type) && faqRows(block).length > 0) {
    return serializeFaqBlockHtml(block)
  }

  if (type === 'lifeProposals' || type === 'lifeProposal') {
    const source = rows(block.cards).length ? rows(block.cards) : rows(block.items)
    const items = source
      .map((item) => {
        const bg = displayText(item.color, '#F6F1E8')
        const dot = displayText(item.dot, '#1A3C34')
        const radius = radiusPx(item.borderRadius)
        const copy = displayText(item.copy || item.description || item.desc)
        return [
          `  <article class="proposal-card" style="background:${escapeHtml(bg)}; --dot:${escapeHtml(dot)}; border-radius:${radius}">`,
          `    <div class="proposal-card__top">`,
          `      <span class="proposal-card__icon">${text(item.icon)}</span>`,
          `      <span class="proposal-card__en">${text(item.en || item.tag)}</span>`,
          `    </div>`,
          `    <p class="proposal-card__tag">${text(item.tag)}</p>`,
          `    <h3>${text(item.title)}</h3>`,
          `    <span class="proposal-card__human">${text(item.humanTag || item.actionLabel)}</span>`,
          `    <span class="proposal-card__copy">${escapeHtml(copy)}</span>`,
          `  </article>`,
        ].join('\n')
      })
      .join('\n')

    return [
      `<section class="section proposals">`,
      `  <div class="section-heading">`,
      `    <p class="eyebrow">${text(block.eyebrow)}</p>`,
      `    <h2 class="hand-heading">${text(block.heading)}</h2>`,
      `    <p>${text(block.intro)}</p>`,
      `  </div>`,
      `  <div class="proposal-grid">`,
      items || '    <!-- 尚無提案卡 -->',
      `  </div>`,
      `</section>`,
    ].join('\n')
  }

  if (type === 'lifeStories') {
    const stories = rows(block.stories)
      .map((item) => {
        return [
          `  <article class="story-card">`,
          `    <p class="story-card__tag">${text(item.tag)}</p>`,
          `    <h3>${text(item.title)}</h3>`,
          `    <blockquote>${text(item.quote || item.body)}</blockquote>`,
          `    <p class="story-card__sharer">${text(item.sharer)}${item.sharerRole ? ` · ${text(item.sharerRole)}` : ''}</p>`,
          `  </article>`,
        ].join('\n')
      })
      .join('\n')
    return [
      `<section class="section stories">`,
      `  <div class="section-heading section-heading--row">`,
      `    <h2>${text(block.eyebrow)}<span class="stories-heading-en">${text(block.heading)}</span></h2>`,
      `  </div>`,
      stories || '  <!-- 尚無故事 -->',
      `</section>`,
    ].join('\n')
  }

  // 已有 HTML 語意的塊：優先用既有欄位文字組成
  const stored = displayText(block.htmlContent).trim()
  if (looksLikeHtml(stored)) return stored

  const fromPortable = portableTextToHtml(block.content as any)
  if (fromPortable.trim()) return fromPortable

  const parts: string[] = []
  if (displayText(block.eyebrow)) parts.push(`<p class="eyebrow">${text(block.eyebrow)}</p>`)
  if (displayText(block.heading) || displayText(block.title)) {
    parts.push(`<h2>${text(block.heading || block.title)}</h2>`)
  }
  if (displayText(block.intro) || displayText(block.subtitle) || displayText(block.body)) {
    parts.push(`<p>${text(block.intro || block.subtitle || block.body)}</p>`)
  }
  if (parts.length) return parts.join('\n')

  return `<!-- ${escapeHtml(type || 'block')}：尚無可序列化內容 -->`
}

/** 對應視覺預覽的基礎 CSS（進入 code mode 且 cssContent 为空時種子） */
export function serializeCanvasBlockCss(block: CanvasBlock): string {
  const type = String(block._type || '')
  const stored = displayText(block.cssContent).trim()
  if (stored) return stored

  if (type === 'lifeProposals' || type === 'lifeProposal') {
    return [
      `.section.proposals { display: grid; gap: 16px; color: #1a3c34; font-family: system-ui, sans-serif; }`,
      `.section-heading { display: grid; gap: 8px; }`,
      `.eyebrow { margin: 0; letter-spacing: .14em; font-size: 12px; font-weight: 700; text-transform: uppercase; }`,
      `.hand-heading { margin: 0; font-size: 28px; line-height: 1.2; }`,
      `.proposal-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; }`,
      `.proposal-card { min-height: 200px; display: grid; gap: 8px; padding: 14px; border: 1px solid rgb(26 60 52 / 10%); }`,
      `.proposal-card__top { display: flex; justify-content: space-between; }`,
      `.proposal-card__en, .proposal-card__tag { font-size: 11px; opacity: .7; margin: 0; }`,
      `.proposal-card__human { color: var(--dot, #1a3c34); font-size: 13px; }`,
      `.proposal-card__copy { font-size: 13px; line-height: 1.5; }`,
      `.proposal-card h3 { margin: 0; font-size: 18px; }`,
    ].join('\n')
  }

  if (type === 'lifeStories') {
    return [
      `.section.stories { display: grid; gap: 16px; color: #1a3c34; font-family: system-ui, sans-serif; }`,
      `.section-heading--row h2 { margin: 0; font-size: 24px; }`,
      `.stories-heading-en { margin-left: 8px; opacity: .65; font-weight: 500; }`,
    ].join('\n')
  }

  if (isFaqBlockType(type)) {
    return [
      `.section.faq { display: grid; gap: 12px; color: #1a3c34; font-family: system-ui, sans-serif; }`,
      `.section.faq h2 { margin: 0; font-size: 28px; line-height: 1.2; }`,
      `.faq-list { display: grid; gap: 8px; }`,
      `.faq-item { border: 0; border-radius: 0; background: transparent; padding: 6px 0; }`,
      `.faq-item summary { cursor: pointer; font-weight: 700; }`,
      `.faq-item p { margin: 8px 0 0; line-height: 1.6; }`,
    ].join('\n')
  }

  return [
    `.section, .canvas-stack { display: grid; gap: 12px; color: #1a3c34; font-family: system-ui, sans-serif; }`,
    `.eyebrow { margin: 0; letter-spacing: .14em; font-size: 12px; font-weight: 700; text-transform: uppercase; }`,
    `h2 { margin: 0; font-size: 28px; line-height: 1.2; }`,
    `p { margin: 0; line-height: 1.6; }`,
  ].join('\n')
}

/**
 * 進入 code mode 時：若 html／css 為空，用畫布原內容種子；已有自訂碼則保留。
 * FAQ 有 items 時強制用問答重種子（避免殘留只剩 h2 的半套 HTML）。
 */
export function seedCodeFieldsFromBlock(block: CanvasBlock): {
  htmlContent: string
  cssContent: string
  seededHtml: boolean
  seededCss: boolean
} {
  const type = String(block._type || '')
  const existingHtml = typeof block.htmlContent === 'string' ? block.htmlContent : displayText(block.htmlContent)
  const existingCss = typeof block.cssContent === 'string' ? block.cssContent : displayText(block.cssContent)
  const faqItems = isFaqBlockType(type) ? faqRows(block) : []
  if (faqItems.length > 0) {
    return {
      htmlContent: serializeFaqBlockHtml(block),
      cssContent: existingCss.trim() || serializeCanvasBlockCss(block),
      seededHtml: true,
      seededCss: !existingCss.trim(),
    }
  }
  const seededHtml = !looksLikeHtml(existingHtml)
  const seededCss = !existingCss.trim()
  return {
    htmlContent: seededHtml ? serializeCanvasBlockHtml(block) : existingHtml,
    cssContent: seededCss ? serializeCanvasBlockCss(block) : existingCss,
    seededHtml,
    seededCss,
  }
}
