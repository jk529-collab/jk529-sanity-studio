import {useEffect, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent} from 'react'
import {createPortal} from 'react-dom'

type MarkDef = {_type: 'link'; _key: string; href: string; blank?: boolean}
type Span = {_type: 'span'; _key: string; text: string; marks: string[]}
export type InlinePtBlock = {
  _type: 'block'
  _key: string
  style: string
  markDefs: MarkDef[]
  children: Span[]
}

const HREF_OK = /^(https?:\/\/|mailto:|tel:|\/|#)/i

function uid(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`
}

function esc(text: string) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function acceptableHref(value: string) {
  const href = value.trim()
  return HREF_OK.test(href) ? href : ''
}

function emptyBlock(): InlinePtBlock {
  return {
    _type: 'block',
    _key: uid('b'),
    style: 'normal',
    markDefs: [],
    children: [{_type: 'span', _key: uid('s'), text: '', marks: []}],
  }
}

export function asPortableBlocks(value: unknown): InlinePtBlock[] {
  if (!Array.isArray(value)) return [emptyBlock()]
  const blocks = value.filter((item): item is InlinePtBlock => {
    if (!item || typeof item !== 'object') return false
    return (item as InlinePtBlock)._type === 'block'
  })
  return blocks.length ? blocks : [emptyBlock()]
}

export function textLinkToPortable(block: {
  heading?: string
  intro?: string
  items?: Array<{label?: string; title?: string; url?: string}>
}): InlinePtBlock[] {
  const blocks: InlinePtBlock[] = []
  const push = (style: string, text: string, href?: string) => {
    if (!text) return
    const mark = href ? uid('m') : ''
    blocks.push({
      _type: 'block',
      _key: uid('b'),
      style,
      markDefs: href ? [{_type: 'link', _key: mark, href}] : [],
      children: [{_type: 'span', _key: uid('s'), text, marks: href ? [mark] : []}],
    })
  }
  push('h2', block.heading || '')
  push('normal', block.intro || '')
  for (const item of block.items || []) {
    const label = item.label || item.title || ''
    const href = acceptableHref(item.url || '') || item.url || ''
    if (!label) continue
    push('normal', label, href || undefined)
  }
  return blocks.length ? blocks : [emptyBlock()]
}

export function structureToPtStyle(structure?: string) {
  if (structure && /^h[1-6]$/.test(structure)) return structure
  if (structure === 'importantQuote') return 'importantQuote'
  if (structure === 'quote' || structure === 'blockquote') return 'blockquote'
  if (structure === 'list') return 'list'
  return 'normal'
}

export function structureFromPtStyle(style: string | undefined, fallback?: string) {
  if (style && /^h[1-6]$/.test(style)) return style
  if (style === 'importantQuote') return 'importantQuote'
  if (style === 'list') return 'list'
  if (style === 'blockquote') return 'quote'
  return fallback || 'paragraph'
}

export function plainFromPortable(blocks: InlinePtBlock[]) {
  return blocks.map((block) => (block.children || []).map((child) => child.text || '').join('')).join('\n')
}

const EDITOR_HINTS = new Set([
  '點此編輯文字。可在畫布上方下拉選擇段落或 H2–H6。',
  '點此編輯文字',
])

function withoutEditorHint(blocks: InlinePtBlock[]) {
  const plain = plainFromPortable(blocks).trim()
  if (!EDITOR_HINTS.has(plain)) return blocks
  return [{...emptyBlock(), style: blocks[0]?.style || 'normal'}]
}

function blockHasText(blocks: InlinePtBlock[]) {
  return blocks.some((item) =>
    (item.children || []).some((child) => (child.text || '').trim() || (child.marks || []).length > 0),
  )
}

function listItem(text: string, source?: InlinePtBlock): InlinePtBlock {
  if (source && !text.includes('\n') && (source.children || []).map((child) => child.text || '').join('') === text) {
    return {...source, style: 'list'}
  }
  return {
    _type: 'block',
    _key: uid('b'),
    style: 'list',
    markDefs: [],
    children: [{_type: 'span', _key: uid('s'), text, marks: []}],
  }
}

function expandListBlocks(blocks: InlinePtBlock[]): InlinePtBlock[] {
  const items: InlinePtBlock[] = []
  for (const block of blocks) {
    const plain = (block.children || []).map((child) => child.text || '').join('')
    const parts = plain.split('\n')
    if (parts.length <= 1) {
      items.push(listItem(plain, block))
      continue
    }
    for (const part of parts) items.push(listItem(part))
  }
  return items.length ? items : [listItem('')]
}

export function textBlockToPortable(block: {text?: string; textStructure?: string; content?: unknown}): InlinePtBlock[] {
  const existing = Array.isArray(block.content) ? asPortableBlocks(block.content) : []
  const hasMarks = blockHasText(existing)
  const text = EDITOR_HINTS.has((block.text || '').trim()) ? '' : block.text || ''
  if (block.textStructure === 'list') {
    const kept = hasMarks ? withoutEditorHint(existing) : []
    const contentPlain = kept.length ? plainFromPortable(kept) : ''
    // text 空但 content 有字時必須用 content；舊邏輯用空 text 蓋掉清單會變空白列
    if (kept.length && (!text.trim() || contentPlain === text)) {
      return expandListBlocks(kept)
    }
    if (text.trim()) {
      return expandListBlocks([
        {
          _type: 'block' as const,
          _key: uid('b'),
          style: 'list',
          markDefs: [],
          children: [{_type: 'span' as const, _key: uid('s'), text, marks: []}],
        },
      ])
    }
    if (kept.length) return expandListBlocks(kept)
    return expandListBlocks([
      {
        _type: 'block' as const,
        _key: uid('b'),
        style: 'list',
        markDefs: [],
        children: [{_type: 'span' as const, _key: uid('s'), text: '', marks: []}],
      },
    ])
  }
  if (hasMarks) return withoutEditorHint(existing)
  return [
    {
      _type: 'block',
      _key: uid('b'),
      style: structureToPtStyle(block.textStructure),
      markDefs: [],
      children: [{_type: 'span', _key: uid('s'), text, marks: []}],
    },
  ]
}

export function restylePortable(blocks: InlinePtBlock[], style: string) {
  return blocks.map((block) => ({...block, style}))
}

function withoutTrailingEmptyListItems(content: InlinePtBlock[]) {
  if (!content.length || !content.every((block) => block.style === 'list')) return content
  const next = [...content]
  while (next.length > 1) {
    const last = next[next.length - 1]
    const plain = (last.children || []).map((child) => child.text || '').join('').trim()
    if (plain) break
    next.pop()
  }
  return next
}

export function textBlockLinkPatch(
  block: {_key?: string; textStructure?: string},
  content: InlinePtBlock[],
) {
  const stored = withoutTrailingEmptyListItems(content)
  return {
    _type: 'textBlock' as const,
    ...(block._key ? {_key: block._key} : {}),
    text: plainFromPortable(stored),
    textStructure: structureFromPtStyle(stored[0]?.style, block.textStructure),
    content: stored,
  }
}

function innerHtml(block: InlinePtBlock) {
  const inner = (block.children || [])
    .map((child) => {
      let html = esc(child.text || '').replace(/\n/g, '<br>')
      if (!html) html = '<br>'
      const marks = child.marks || []
      if (marks.includes('em')) html = `<em>${html}</em>`
      if (marks.includes('strong')) html = `<strong>${html}</strong>`
      const link = (block.markDefs || []).find((def) => def._type === 'link' && marks.includes(def._key))
      if (link?.href) {
        const blank = link.blank ? ' target="_blank" rel="noopener noreferrer" data-blank="1"' : ''
        html = `<a href="${esc(link.href)}"${blank}>${html}</a>`
      }
      return html
    })
    .join('')
  return inner || '<br>'
}

function htmlFromBlocks(blocks: InlinePtBlock[]) {
  const parts: string[] = []
  let index = 0
  while (index < blocks.length) {
    const block = blocks[index]
    if (block.style === 'list') {
      const items: string[] = []
      while (index < blocks.length && blocks[index].style === 'list') {
        const item = blocks[index]
        items.push(`<li data-key="${esc(item._key)}" data-style="list">${innerHtml(item)}</li>`)
        index += 1
      }
      parts.push(`<ul>${items.join('')}</ul>`)
      continue
    }
    const tag = /^h[1-6]$/.test(block.style)
      ? block.style
      : block.style === 'blockquote' || block.style === 'importantQuote'
        ? 'blockquote'
        : 'p'
    parts.push(`<${tag} data-key="${esc(block._key)}" data-style="${esc(block.style || 'normal')}">${innerHtml(block)}</${tag}>`)
    index += 1
  }
  return parts.join('')
}

function sameMarks(a: string[], b: string[]) {
  return a.length === b.length && a.every((mark, index) => mark === b[index])
}

function walkInline(
  node: Node,
  active: {strong: boolean; em: boolean; href: string | null; blank: boolean},
  spans: Span[],
  defs: Map<string, MarkDef>,
) {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = (node.textContent || '').replace(/\u00a0/g, ' ')
    if (!text) return
    const marks: string[] = []
    if (active.strong) marks.push('strong')
    if (active.em) marks.push('em')
    if (active.href) {
      let key = ''
      for (const def of defs.values()) {
        if (def.href === active.href && Boolean(def.blank) === active.blank) {
          key = def._key
          break
        }
      }
      if (!key) {
        key = uid('m')
        defs.set(key, {_type: 'link', _key: key, href: active.href, blank: active.blank || undefined})
      }
      marks.push(key)
    }
    const prev = spans[spans.length - 1]
    if (prev && sameMarks(prev.marks, marks)) prev.text += text
    else spans.push({_type: 'span', _key: uid('s'), text, marks})
    return
  }
  if (!(node instanceof HTMLElement)) return
  const tag = node.tagName.toLowerCase()
  if (tag === 'br') {
    const marks: string[] = []
    if (active.strong) marks.push('strong')
    if (active.em) marks.push('em')
    const prev = spans[spans.length - 1]
    if (prev && sameMarks(prev.marks, marks)) prev.text += '\n'
    else spans.push({_type: 'span', _key: uid('s'), text: '\n', marks})
    return
  }
  const next = {...active}
  if (tag === 'strong' || tag === 'b') next.strong = true
  if (tag === 'em' || tag === 'i') next.em = true
  if (tag === 'a') {
    next.href = node.getAttribute('href')
    next.blank = node.getAttribute('target') === '_blank' || node.getAttribute('data-blank') === '1'
  }
  for (const child of Array.from(node.childNodes)) walkInline(child, next, spans, defs)
}

function blockFromElement(el: HTMLElement): InlinePtBlock {
  const spans: Span[] = []
  const defs = new Map<string, MarkDef>()
  for (const child of Array.from(el.childNodes)) {
    walkInline(child, {strong: false, em: false, href: null, blank: false}, spans, defs)
  }
  const text = spans.map((span) => span.text).join('')
  if (!text.trim()) {
    return {
      _type: 'block',
      _key: el.getAttribute('data-key') || uid('b'),
      style: el.getAttribute('data-style') || 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: uid('s'), text: '', marks: []}],
    }
  }
  const styleAttr = el.getAttribute('data-style')
  const tag = el.tagName.toLowerCase()
  const style = styleAttr || (/^h[1-6]$/.test(tag) ? tag : tag === 'blockquote' ? 'blockquote' : 'normal')
  return {
    _type: 'block',
    _key: el.getAttribute('data-key') || uid('b'),
    style,
    markDefs: [...defs.values()],
    children: spans,
  }
}

function listBlocksFromItem(el: HTMLElement): InlinePtBlock[] {
  const block = {...blockFromElement(el), style: 'list'}
  const plain = (block.children || []).map((child) => child.text || '').join('')
  const parts = plain.split('\n')
  if (parts.length <= 1) return [block]
  return parts.map((part) => ({
    _type: 'block' as const,
    _key: uid('b'),
    style: 'list',
    markDefs: [],
    children: [{_type: 'span' as const, _key: uid('s'), text: part, marks: []}],
  }))
}

function consumeSerialized(node: Node, blocks: InlinePtBlock[]) {
  if (node.nodeType === Node.TEXT_NODE) {
    if (!(node.textContent || '').trim()) return
    const holder = document.createElement('p')
    holder.textContent = node.textContent || ''
    blocks.push(blockFromElement(holder))
    return
  }
  if (!(node instanceof HTMLElement)) return
  const tag = node.tagName.toLowerCase()
  if (tag === 'ul' || tag === 'ol') {
    const items = Array.from(node.children).filter(
      (child): child is HTMLElement => child instanceof HTMLElement && child.tagName.toLowerCase() === 'li',
    )
    if (!items.length) {
      blocks.push({...emptyBlock(), style: 'list'})
      return
    }
    for (const item of items) blocks.push(...listBlocksFromItem(item))
    return
  }
  if (tag === 'li' || node.getAttribute('data-style') === 'list') {
    blocks.push(...listBlocksFromItem(node))
    return
  }
  blocks.push(blockFromElement(node))
}

function serialize(root: HTMLElement): InlinePtBlock[] {
  const blocks: InlinePtBlock[] = []
  const children = Array.from(root.childNodes)
  const blockish = children.some(
    (node) =>
      node instanceof HTMLElement &&
      ['p', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'ul', 'ol', 'li'].includes(node.tagName.toLowerCase()),
  )
  if (!blockish) blocks.push(blockFromElement(root))
  else for (const node of children) consumeSerialized(node, blocks)
  return blocks.length ? blocks : [emptyBlock()]
}

function selectionRect() {
  const sel = window.getSelection()
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return null
  const rect = sel.getRangeAt(0).getBoundingClientRect()
  if (!rect || (rect.width === 0 && rect.height === 0)) return null
  return rect
}

export function InlineRichText({
  value,
  onChange,
  onActivate,
  style,
  placeholder,
}: {
  value: unknown
  onChange: (next: InlinePtBlock[]) => void
  onActivate?: () => void
  style?: CSSProperties
  /** 空白時顯示的灰色提示（只在編輯器出現，不存成內容）。 */
  placeholder?: string
}) {
  const rootRef = useRef<HTMLDivElement>(null)
  const toolbarRef = useRef<HTMLDivElement>(null)
  const lastJson = useRef('')
  const savedRange = useRef<Range | null>(null)
  const linkState = useRef({open: false, draft: '', blank: false})
  const [toolbar, setToolbar] = useState<{top: number; left: number} | null>(null)
  const [linkOpen, setLinkOpen] = useState(false)
  const [linkDraft, setLinkDraft] = useState('')
  const [linkBlank, setLinkBlank] = useState(false)
  const [linkError, setLinkError] = useState('')
  linkState.current = {open: linkOpen, draft: linkDraft, blank: linkBlank}

  const markEmpty = (root: HTMLElement) => {
    const blank = !(root.innerText || '').replace(/\u00a0/g, ' ').trim()
    root.dataset.empty = blank ? 'true' : 'false'
  }

  useEffect(() => {
    const root = rootRef.current
    if (!root || linkOpen) return
    if (document.activeElement === root) return
    const blocks = asPortableBlocks(value)
    const html = htmlFromBlocks(blocks)
    if (root.innerHTML !== html) root.innerHTML = html
    markEmpty(root)
    lastJson.current = JSON.stringify(serialize(root))
  }, [value, linkOpen])

  const commitFromDom = () => {
    const root = rootRef.current
    if (!root) return
    markEmpty(root)
    const next = serialize(root)
    const json = JSON.stringify(next)
    if (json === lastJson.current) return
    lastJson.current = json
    onChange(next)
  }

  const refreshToolbar = () => {
    const root = rootRef.current
    const sel = window.getSelection()
    if (!root || !sel || sel.rangeCount === 0 || sel.isCollapsed || !root.contains(sel.anchorNode)) {
      if (!linkState.current.open) setToolbar(null)
      return
    }
    const rect = selectionRect()
    if (!rect) {
      if (!linkState.current.open) setToolbar(null)
      return
    }
    const top = rect.top > 64 ? rect.top - 52 : rect.bottom + 8
    setToolbar({
      top,
      left: Math.min(Math.max(8, rect.left), window.innerWidth - 240),
    })
  }

  const format = (command: 'bold' | 'italic') => {
    const root = rootRef.current
    if (!root) return
    root.focus()
    document.execCommand(command)
    commitFromDom()
    refreshToolbar()
  }

  const openLink = () => {
    const sel = window.getSelection()
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return
    savedRange.current = sel.getRangeAt(0).cloneRange()
    const node = sel.anchorNode instanceof HTMLElement ? sel.anchorNode : sel.anchorNode?.parentElement
    const anchor = node?.closest('a')
    const current = anchor?.getAttribute('href') || ''
    setLinkDraft(current)
    setLinkBlank(anchor?.getAttribute('target') === '_blank' || anchor?.getAttribute('data-blank') === '1')
    setLinkError('')
    setLinkOpen(true)
    refreshToolbar()
  }

  const closeLink = () => {
    setLinkOpen(false)
    setLinkError('')
    setToolbar(null)
  }

  const applyLink = (raw?: string, blank?: boolean) => {
    const root = rootRef.current
    const range = savedRange.current
    if (!root || !range) {
      closeLink()
      return
    }
    const source = raw ?? linkDraft
    const openBlank = blank ?? linkBlank
    const href = acceptableHref(source)
    if (source.trim() && !href) {
      setLinkError('請用 http、https、mailto、tel 或 / 開頭')
      return
    }
    const sel = window.getSelection()
    sel?.removeAllRanges()
    sel?.addRange(range)
    if (!href) {
      const node = range.commonAncestorContainer
      const el = node instanceof HTMLElement ? node : node.parentElement
      const anchor = el?.closest('a')
      if (anchor && root.contains(anchor)) {
        const parent = anchor.parentNode
        while (anchor.firstChild) parent?.insertBefore(anchor.firstChild, anchor)
        anchor.remove()
      }
    } else {
      const anchor = document.createElement('a')
      anchor.setAttribute('href', href)
      if (openBlank) {
        anchor.setAttribute('target', '_blank')
        anchor.setAttribute('rel', 'noopener noreferrer')
        anchor.setAttribute('data-blank', '1')
      }
      try {
        range.surroundContents(anchor)
      } catch {
        anchor.appendChild(range.extractContents())
        range.insertNode(anchor)
      }
    }
    closeLink()
    commitFromDom()
  }

  const applyRef = useRef(applyLink)
  applyRef.current = applyLink

  const onListKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.nativeEvent.isComposing) return
    if (event.key !== 'Enter' && event.key !== 'Backspace') return
    if (event.key === 'Enter' && event.shiftKey) return
    const root = rootRef.current
    const sel = window.getSelection()
    const anchor = sel?.anchorNode
    if (!root || !sel || !anchor || !root.contains(anchor)) return
    const el = anchor instanceof HTMLElement ? anchor : anchor.parentElement
    let li = el?.closest('li') || null
    if (!li && el?.closest('[data-style="list"]')) {
      const styled = el.closest('[data-style="list"]')
      if (styled && styled !== root) {
        const ul = document.createElement('ul')
        const first = document.createElement('li')
        first.setAttribute('data-style', 'list')
        first.setAttribute('data-key', styled.getAttribute('data-key') || uid('b'))
        while (styled.firstChild) first.appendChild(styled.firstChild)
        ul.appendChild(first)
        styled.replaceWith(ul)
        li = first
      }
    }
    if (!li) return
    const list = li.parentElement
    if (!list) return
    if (event.key === 'Backspace') {
      const empty = !(li.innerText || '').replace(/\u00a0/g, ' ').trim()
      if (!empty || list.querySelectorAll('li').length < 2) return
      event.preventDefault()
      const prev = li.previousElementSibling
      li.remove()
      if (prev) {
        const range = document.createRange()
        range.selectNodeContents(prev)
        range.collapse(false)
        sel.removeAllRanges()
        sel.addRange(range)
      }
      commitFromDom()
      return
    }
    event.preventDefault()
    const item = document.createElement('li')
    item.setAttribute('data-style', 'list')
    item.setAttribute('data-key', uid('b'))
    item.appendChild(document.createElement('br'))
    if (li.nextSibling) list.insertBefore(item, li.nextSibling)
    else list.appendChild(item)
    const range = document.createRange()
    range.setStart(item, 0)
    range.collapse(true)
    sel.removeAllRanges()
    sel.addRange(range)
    commitFromDom()
  }

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (!linkState.current.open) return
      const toolbar = toolbarRef.current
      if (toolbar && event.target instanceof Node && toolbar.contains(event.target)) return
      const draft = linkState.current.draft.trim()
      const blank = linkState.current.blank
      linkState.current = {open: false, draft: '', blank: false}
      if (acceptableHref(draft)) applyRef.current(draft, blank)
      else {
        setLinkOpen(false)
        setLinkError('')
        setToolbar(null)
      }
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => document.removeEventListener('pointerdown', onPointerDown, true)
  }, [])

  const toolbarNode =
    toolbar && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={toolbarRef}
            className="inline-pt-toolbar"
            style={{top: toolbar.top, left: toolbar.left}}
            data-testid="inline-pt-toolbar"
            onMouseDown={(event) => {
              const target = event.target as HTMLElement
              if (target.closest('input, label, .inline-pt-apply')) return
              event.preventDefault()
            }}
          >
            <button type="button" className="inline-pt-btn" data-testid="inline-pt-bold" onClick={() => format('bold')}>
              粗體
            </button>
            <button type="button" className="inline-pt-btn is-italic" data-testid="inline-pt-italic" onClick={() => format('italic')}>
              斜體
            </button>
            <button type="button" className="inline-pt-btn" data-testid="inline-pt-link" onClick={openLink}>
              連結
            </button>
            {linkOpen ? (
              <form
                className="inline-pt-linkbox"
                onSubmit={(event) => {
                  event.preventDefault()
                  applyLink()
                }}
              >
                <input
                  className="inline-pt-input"
                  data-testid="inline-pt-href"
                  value={linkDraft}
                  placeholder="https:// 或 /路徑"
                  autoFocus
                  onChange={(event) => {
                    setLinkDraft(event.target.value)
                    setLinkError('')
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                      event.preventDefault()
                      closeLink()
                    }
                  }}
                />
                <label className="inline-pt-blank">
                  <input
                    type="checkbox"
                    data-testid="inline-pt-blank"
                    checked={linkBlank}
                    onChange={(event) => setLinkBlank(event.currentTarget.checked)}
                  />
                  開新視窗
                </label>
                <button type="submit" className="inline-pt-apply" data-testid="inline-pt-apply">
                  套用
                </button>
                {linkError ? <div className="inline-pt-error">{linkError}</div> : null}
              </form>
            ) : null}
          </div>,
          document.body,
        )
      : null

  return (
    <>
      <div
        ref={rootRef}
        className="inline-pt"
        style={style}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label="文字"
        data-placeholder={placeholder || '在此輸入'}
        data-empty={placeholder && !plainFromPortable(asPortableBlocks(value)).trim() ? 'true' : undefined}
        data-testid="inline-rich-text"
        onFocus={() => onActivate?.()}
        onKeyDown={onListKeyDown}
        onInput={() => {
          commitFromDom()
          refreshToolbar()
        }}
        onMouseUp={refreshToolbar}
        onKeyUp={refreshToolbar}
        onBlur={() => {
          if (!linkState.current.open) {
            commitFromDom()
            setToolbar(null)
          }
        }}
      />
      {toolbarNode}
    </>
  )
}
