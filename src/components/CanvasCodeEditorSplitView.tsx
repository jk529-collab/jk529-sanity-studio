'use client'

import {useEffect, useMemo, useRef, useState, type CSSProperties} from 'react'
import {extractStylesFromHtml, mergeCssBlocks} from '../lib/extract-html-styles'
import {applyTextAtPath, buildLivePreviewDocument, stripLivePreviewMarkup} from '../lib/live-preview-document'

const JS_SCRIPT = /<script\b[^>]*\bdata-bfy-js\b[^>]*>([\s\S]*?)<\/script>\n?/i

function readBfyJs(html: string): string {
  const body = html.match(JS_SCRIPT)?.[1] ?? ''
  return body.replace(/^\n/, '').replace(/\n$/, '')
}

function writeBfyJs(html: string, js: string): string {
  const without = html.replace(JS_SCRIPT, '')
  if (!js) return without
  const tag = `<script data-bfy-js>\n${js}\n</script>`
  if (/<\/body>/i.test(without)) return without.replace(/<\/body>/i, `${tag}\n</body>`)
  return `${without}${without && !without.endsWith('\n') ? '\n' : ''}${tag}`
}

function useLiveFrameHeight() {
  const ref = useRef<HTMLIFrameElement>(null)
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== ref.current?.contentWindow) return
      const data = event.data as {type?: string; height?: number}
      if (data?.type !== 'bfy-live-height') return
      const height = Number(data.height)
      // 允許矮內容（標題+短段）；下限只擋無效 0
      if (!Number.isFinite(height) || height < 1 || !ref.current) return
      const next = `${Math.ceil(height + 8)}px`
      if (ref.current.style.height !== next) ref.current.style.height = next
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])
  return ref
}

function useEditablePreview(html: string, css: string, onHtmlChange?: (html: string) => void) {
  const frameRef = useLiveFrameHeight()
  const htmlRef = useRef(html)
  const seenCss = useRef(css)
  const suppressSrcDoc = useRef(false)
  htmlRef.current = html
  const editable = Boolean(onHtmlChange)
  const [srcDoc, setSrcDoc] = useState(() => buildLivePreviewDocument(html || '', css || '', {editable}))
  useEffect(() => {
    const cssChanged = seenCss.current !== css
    if (suppressSrcDoc.current && !cssChanged) return
    seenCss.current = css
    suppressSrcDoc.current = false
    setSrcDoc(buildLivePreviewDocument(html || '', css || '', {editable}))
  }, [html, css, editable])
  useEffect(() => {
    if (!onHtmlChange) return
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frameRef.current?.contentWindow) return
      const data = event.data as {type?: string; nodePath?: unknown; newText?: unknown}
      if (data?.type !== 'PREVIEW_TEXT_CHANGED' || !Array.isArray(data.nodePath)) return
      const nodePath = data.nodePath.filter((index): index is number => Number.isInteger(index))
      const next = stripLivePreviewMarkup(applyTextAtPath(htmlRef.current || '', nodePath, String(data.newText ?? '')))
      if (!next || next === htmlRef.current) return
      suppressSrcDoc.current = true
      htmlRef.current = next
      onHtmlChange(next)
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [onHtmlChange, frameRef])
  const editFromCode = () => {
    suppressSrcDoc.current = false
  }
  return {frameRef, srcDoc, editFromCode}
}

export type CodeEditorTab = 'html' | 'css' | 'js'

type Props = {
  /** 底層資料：對應 schema `htmlContent` */
  htmlCode: string
  /** 底層資料：對應 schema `cssContent` */
  customCss: string
  onHtmlChange: (html: string) => void
  onCssChange: (css: string) => void
  /** 受控頁籤；未傳則內建 state */
  activeTab?: CodeEditorTab
  onTabChange?: (tab: CodeEditorTab) => void
  /** 深色 Studio 面板 vs 表單淺色 */
  tone?: 'studio' | 'form'
  /** split＝雙欄；stack＝窄右欄直向（編輯在上、預覽在下） */
  layout?: 'split' | 'stack'
  allowJavascript?: boolean
  /** 提取成功後的輕量回饋（可選） */
  onExtractNotice?: (message: string) => void
}

const tabBtn = (active: boolean, tone: 'studio' | 'form'): CSSProperties => ({
  padding: '7px 14px',
  fontSize: 12,
  fontWeight: 700,
  letterSpacing: '0.04em',
  borderRadius: 6,
  border: 'none',
  cursor: 'pointer',
  background: active
    ? tone === 'studio'
      ? '#315c4d'
      : 'var(--sanity-color-base-card, #fff)'
    : 'transparent',
  color: active
    ? tone === 'studio'
      ? '#f5fff9'
      : 'var(--sanity-color-base-text, #111)'
    : tone === 'studio'
      ? '#9aa3b2'
      : 'var(--sanity-color-base-text-muted, #64748b)',
  boxShadow: active && tone === 'form' ? '0 1px 3px rgba(0,0,0,.12)' : 'none',
})

/**
 * 雙欄 HTML／CSS 編碼引擎：左欄頁籤編輯，右欄即時預覽並以
 * `.html-preview-wrapper` 隔離自訂 CSS，禁止污染 Studio 後台 UI。
 */
export function CanvasCodeEditorSplitView({
  htmlCode,
  customCss,
  onHtmlChange,
  onCssChange,
  activeTab: controlledTab,
  onTabChange,
  tone = 'studio',
  layout = 'split',
  allowJavascript = true,
  onExtractNotice,
}: Props) {
  const [internalTab, setInternalTab] = useState<CodeEditorTab>('html')
  const tab = controlledTab ?? internalTab
  const setTab = (next: CodeEditorTab) => {
    onTabChange?.(next)
    if (controlledTab == null) setInternalTab(next)
  }

  const {frameRef: previewRef, srcDoc: previewSrc, editFromCode} = useEditablePreview(
    htmlCode || '',
    customCss || '',
    onHtmlChange,
  )
  const jsCode = useMemo(() => readBfyJs(htmlCode || ''), [htmlCode])

  const styleTagCount = useMemo(() => {
    const matches = (htmlCode || '').match(/<style\b[^>]*>[\s\S]*?<\/style>/gi)
    return matches?.length || 0
  }, [htmlCode])

  function handleExtractStyles() {
    const result = extractStylesFromHtml(htmlCode || '')
    if (!result.count) {
      onExtractNotice?.('HTML 裡沒有 <style> 可提取（行內 style="" 會留在 HTML）')
      return
    }
    onHtmlChange(result.html)
    onCssChange(mergeCssBlocks(customCss || '', result.css))
    setTab('css')
    onExtractNotice?.(
      `已提取 ${result.count} 段 <style> 到 CSS 頁籤；樣式只作用於此區塊預覽，不會影響 Studio 全局`,
    )
  }

  const stacked = layout === 'stack'
  const shell: CSSProperties = {
    display: 'grid',
    gridTemplateColumns: stacked ? 'minmax(0, 1fr)' : 'minmax(0, 1fr) minmax(0, 1fr)',
    gridTemplateRows: stacked ? 'auto auto' : undefined,
    gap: 10,
    minHeight: tone === 'studio' && !stacked ? 'min(70vh, 720px)' : undefined,
    height: tone === 'studio' && !stacked ? '100%' : undefined,
    marginTop: 8,
  }

  const pane: CSSProperties = {
    display: 'grid',
    gridTemplateRows: 'auto 1fr',
    minHeight: stacked ? 200 : 300,
    borderRadius: 8,
    border: tone === 'studio' ? '1px solid #343842' : '1px solid #d1d5db',
    overflow: 'hidden',
    background: tone === 'studio' ? '#121318' : '#fafafa',
  }

  const textarea: CSSProperties = {
    width: '100%',
    height: '100%',
    minHeight: stacked ? 180 : 260,
    boxSizing: 'border-box',
    resize: 'vertical',
    padding: '10px 12px',
    border: 'none',
    outline: 'none',
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    fontSize: 12,
    lineHeight: 1.55,
    background: tone === 'studio' ? '#0e0f14' : '#fff',
    color: tone === 'studio' ? '#e8eaef' : '#0f172a',
  }

  const toolBtn: CSSProperties = {
    border: tone === 'studio' ? '1px solid #4b5160' : '1px solid #d1d5db',
    borderRadius: 6,
    padding: '5px 9px',
    background: tone === 'studio' ? '#252730' : '#fff',
    color: tone === 'studio' ? '#eef0f4' : '#0f172a',
    cursor: 'pointer',
    fontSize: 11,
    fontWeight: 700,
  }

  return (
    <div data-b4y-code-split data-layout={layout} style={shell}>
      <div style={pane}>
        <div
          role="tablist"
          aria-label="HTML / CSS / JavaScript"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: 4,
            background: tone === 'studio' ? '#1a1b22' : '#f3f4f6',
            borderBottom: tone === 'studio' ? '1px solid #343842' : '1px solid #e5e7eb',
          }}
        >
          <button type="button" role="tab" aria-selected={tab === 'html'} style={tabBtn(tab === 'html', tone)} onClick={() => setTab('html')}>
            [ HTML ]
          </button>
          <button type="button" role="tab" aria-selected={tab === 'css'} style={tabBtn(tab === 'css', tone)} onClick={() => setTab('css')}>
            [ CSS ]
          </button>
          {allowJavascript ? <button type="button" role="tab" aria-selected={tab === 'js'} style={tabBtn(tab === 'js', tone)} onClick={() => setTab('js')}>
            [ JavaScript ]
          </button> : null}
          <div style={{flex: 1}} />
          <button
            type="button"
            style={{
              ...toolBtn,
              opacity: styleTagCount ? 1 : 0.55,
              borderColor: styleTagCount ? (tone === 'studio' ? '#4d8d72' : '#0d9488') : String(toolBtn.border),
            }}
            title="把 HTML 內的 <style> 抽到 CSS 頁籤；預覽仍只套用在此區塊"
            onClick={handleExtractStyles}
          >
            提取 CSS{styleTagCount ? ` (${styleTagCount})` : ''}
          </button>
        </div>
        {tab === 'html' ? (
          <textarea
            aria-label="HTML 原始碼"
            style={textarea}
            value={htmlCode}
            spellCheck={false}
            onChange={(event) => {
              editFromCode()
              onHtmlChange(event.currentTarget.value)
            }}
            placeholder={'<div class="hero">…</div>'}
          />
        ) : tab === 'css' ? (
          <textarea
            aria-label="自訂 CSS"
            style={textarea}
            value={customCss}
            spellCheck={false}
            onChange={(event) => onCssChange(event.currentTarget.value)}
            placeholder={'.card { background: #F6F1E8; border-radius: 16px; }'}
          />
        ) : (
          <textarea
            aria-label="JavaScript"
            style={textarea}
            value={jsCode}
            spellCheck={false}
            onChange={(event) => {
              editFromCode()
              onHtmlChange(writeBfyJs(htmlCode || '', event.currentTarget.value))
            }}
            placeholder={'document.querySelector("h1").textContent = "標題"'}
          />
        )}
      </div>

      <div style={{...pane, overflow: 'auto'}}>
        <div
          style={{
            padding: '8px 12px',
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            color: tone === 'studio' ? '#9aa3b2' : '#6b7280',
            background: tone === 'studio' ? '#1a1b22' : '#f3f4f6',
            borderBottom: tone === 'studio' ? '1px solid #343842' : '1px solid #e5e7eb',
          }}
        >
          即時預覽
        </div>
        <iframe
          ref={previewRef}
          title="HTML 預覽"
          sandbox="allow-scripts allow-forms allow-popups allow-modals"
          srcDoc={previewSrc}
          style={{width: '100%', height: stacked ? 320 : 480, minHeight: stacked ? 160 : 260, border: 0, background: '#fff'}}
        />
      </div>
    </div>
  )
}

/** 回到畫布後仍用同一份 HTML／CSS／JavaScript 渲染，對應同一個區塊。傳入 onHtmlChange 才開放直接改字。 */
export function CanvasLiveFrame({
  html,
  css,
  onHtmlChange,
}: {
  html: string
  css?: string
  onHtmlChange?: (html: string) => void
}) {
  const {frameRef, srcDoc} = useEditablePreview(html || '', css || '', onHtmlChange)
  if (!srcDoc.trim()) return null
  return (
    <iframe
      ref={frameRef}
      className="canvas-live-frame"
      title="畫布渲染"
      sandbox="allow-scripts allow-forms allow-popups allow-modals"
      srcDoc={srcDoc}
      style={{
        display: 'block',
        width: '100%',
        // 初值故意矮：高度由 bfy-live-height 依內容撐開，避免固定 480 把積木撐空
        height: 1,
        minHeight: 0,
        border: 0,
        background: '#fff',
        borderRadius: 12,
      }}
    />
  )
}
