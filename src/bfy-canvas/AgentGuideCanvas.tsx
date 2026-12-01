import {useEffect, useRef} from 'react'
import {paintGuideHtml} from '../lib/paint-guide-style'

type StyleEntry = {target?: string; style?: Record<string, unknown>}

type GuideBlock = {
  _key: string
  _type?: string
  htmlContent?: string
  cssContent?: string
  shellClass?: string
  frameStyle?: string
  displayStyle?: Record<string, unknown>
  elementStyles?: StyleEntry[]
}

type Props = {
  block: GuideBlock
  selectedTarget?: string
  onSelect: (target: string, label: string) => void
  onSelectSection: () => void
  onChange: (changes: Record<string, unknown>) => void
}

const TEXT_TARGET = 'h1,h2,h3,h4,h5,h6,p,button,a,li,span,figcaption,label,blockquote'

function nextBfyId(guide: Element): string {
  const used = new Set(
    [...guide.querySelectorAll('[data-bfy]')].map((node) => node.getAttribute('data-bfy') || ''),
  )
  let id = 1
  while (used.has(String(id))) id += 1
  return String(id)
}

/** Prototype page. Click a piece of text, then use the right-hand style controls. */
export function AgentGuideCanvas({block, selectedTarget, onSelect, onSelectSection, onChange}: Props) {
  const frame = useRef<HTMLDivElement>(null)
  const raw = String(block.htmlContent || '')
  const css = String(block.cssContent || '')
  const wrapped =
    raw.includes('class="agent-guide"')
      ? raw
      : `<div class="agent-guide"${block.frameStyle ? ` style="${block.frameStyle}"` : ''}><div class="${block.shellClass || 'grain'}">${raw}</div></div>`
  const html = wrapped
  const prototype = block._type === 'guideRegion' || (raw.includes('class="agent-guide"') && raw.includes('grain'))

  useEffect(() => {
    const node = frame.current
    if (!node || !prototype) return
    const editing = document.activeElement && node.contains(document.activeElement)
    if (!editing) {
      const painted = paintGuideHtml(html, block.displayStyle, block.elementStyles)
      if (node.innerHTML !== painted) node.innerHTML = painted
    }
    node.querySelectorAll('.is-style-target').forEach((el) => el.classList.remove('is-style-target'))
    const id = selectedTarget?.match(/^bfy:(\d+)$/)?.[1]
    if (id) node.querySelector(`[data-bfy="${id}"]`)?.classList.add('is-style-target')
  }, [html, css, prototype, selectedTarget, block.displayStyle, block.elementStyles])

  if (!prototype) return null

  const saveHtml = () => {
    const guide = frame.current?.querySelector('.agent-guide')
    if (!guide) return
    guide.querySelectorAll('.is-style-target').forEach((el) => el.classList.remove('is-style-target'))
    const grain = guide.querySelector(':scope > .grain')
    const next = block._type === 'guideRegion' && grain ? grain.innerHTML : guide.outerHTML
    if (next && next !== raw) onChange({htmlContent: next})
  }

  return (
    <div className="agent-guide-editor" onMouseDown={(event) => event.stopPropagation()}>
      <style>{css}</style>
      <style>{`
        .agent-guide-editor .is-style-target {
          outline: 2px solid #111 !important;
          outline-offset: 3px;
        }
        .agent-guide-editor .grain { position: relative; isolation: isolate; min-height: 0 !important; }
        .agent-guide-editor .grain:before,
        .agent-guide-editor .grain::before { position: absolute !important; z-index: 2 !important; }
      `}</style>
      <div
        ref={frame}
        contentEditable
        suppressContentEditableWarning
        onBlur={saveHtml}
        onClick={(event) => {
          event.stopPropagation()
          const guide = frame.current?.querySelector('.agent-guide')
          const start = event.target instanceof Element ? event.target : null
          if (!guide || !start || !guide.contains(start)) return
          const el = start.closest(TEXT_TARGET)
          if (!(el instanceof HTMLElement) || !guide.contains(el)) {
            onSelectSection()
            return
          }
          if (!el.getAttribute('data-bfy')) el.setAttribute('data-bfy', nextBfyId(guide))
          const id = el.getAttribute('data-bfy') || ''
          const label = (el.innerText || el.tagName).replace(/\s+/g, ' ').trim().slice(0, 24) || '文字'
          saveHtml()
          onSelect(`bfy:${id}`, label)
        }}
      />
    </div>
  )
}
