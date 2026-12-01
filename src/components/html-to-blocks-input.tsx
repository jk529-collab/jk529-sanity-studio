'use client'

import {useState} from 'react'
import {sanitizeStudioHtml} from '../lib/sanitize-studio-html'
import {canUseHtmlTools} from '../lib/html-tools-access'
import {PatchEvent, set, useDocumentOperation, useFormValue, useCurrentUser, type StringInputProps} from 'sanity'
import {htmlToPageBlocks, type PageBlock} from '../lib/html-to-page-blocks'
import {splitHtmlToBricks, summarizeSplitReport} from '../lib/html-split-to-bricks'

function looksLikeHtml(html: string): boolean {
  return /<[a-z!/][^>]*>/i.test(html)
}

const parseInStudio = (source: string) => new DOMParser().parseFromString(source, 'text/html')

const CONVERT_LABEL = '拆成積木（自動）'

/** 一次轉換：自動拆成原生積木，回傳積木與給使用者看的說明。 */
export function blocksFromHtml(html: string): {blocks: PageBlock[]; summary: string} {
  const clean = sanitizeStudioHtml(html)
  const {blocks, report} = splitHtmlToBricks(clean, parseInStudio)
  if (/<style\b/i.test(html) && !/<style\b/i.test(clean)) {
    report.notes.push('貼上的 <style> 在安全過濾時被移除，外觀沒有帶過去。')
  }
  if (blocks.length) return {blocks, summary: summarizeSplitReport(blocks, report)}
  // 拆不出任何積木時退回舊轉換（標題／段落規則）
  const fallback = htmlToPageBlocks(clean, parseInStudio)
  return {blocks: fallback, summary: fallback.length ? '自動拆分沒有結果，改用基本轉換。' : ''}
}

function conversionNote(count: number, summary: string): string {
  return `已接到畫布後面 ${count} 個區塊。上面原有的區塊沒有被覆蓋。${summary ? `\n${summary}` : ''}`
}

const NO_TAG_NOTE =
  '這段沒有 HTML 標籤，畫布沒有改動。S("button")、onClick、className 是程式碼，不是網頁標籤。請貼 <h1>、<p>、<section> 這種 HTML。'

/** 畫布左欄：轉換結果接到現有 pageBuilder 後面。 */
export function HtmlToBlocksIntake({onAppend}: {onAppend: (blocks: PageBlock[]) => void}) {
  const allowed = canUseHtmlTools(useCurrentUser())
  const [html, setHtml] = useState('')
  const [note, setNote] = useState('')

  const convert = () => {
    if (!allowed) return
    if (!html.trim()) {
      setNote('請先貼上 HTML')
      return
    }
    if (!looksLikeHtml(html)) {
      setNote(NO_TAG_NOTE)
      return
    }
    let result: {blocks: PageBlock[]; summary: string}
    try {
      result = blocksFromHtml(html)
    } catch (error) {
      console.error('HTML to blocks failed', error)
      setNote('轉換中斷，畫布沒有改動')
      return
    }
    if (!result.blocks.length) {
      setNote('沒有讀到文字或標籤，畫布沒有改動')
      return
    }
    onAppend(result.blocks)
    setHtml('')
    setNote(conversionNote(result.blocks.length, result.summary))
  }

  if (!allowed) return null

  return (
    <div data-testid="html-to-blocks" style={{padding: 12, borderTop: '1px solid #ddd'}}>
      <div style={{fontWeight: 700, marginBottom: 6}}>HTML 轉積木</div>
      <p style={{margin: '0 0 8px', fontSize: 12, lineHeight: 1.45}}>
        貼上整段 HTML（可含 &lt;style&gt;），按一次就自動拆成多重欄位、文字、按鈕組、圖片等積木，接到這頁畫布最後面。h1 會改成 h2（頁面標題才是 H1）；純 CSS 插畫等對不到積木的片段，只有那一小塊保留為 HTML。script、iframe 與事件處理器不會儲存。
      </p>
      <textarea
        value={html}
        onChange={(event) => setHtml(event.target.value)}
        rows={6}
        data-testid="html-to-blocks-textarea"
        placeholder={'<style>.hero{display:grid;grid-template-columns:1fr 1fr}</style>\n<section class="hero">...</section>'}
        style={{width: '100%', boxSizing: 'border-box', fontFamily: 'ui-monospace, monospace', fontSize: 12}}
      />
      <button
        type="button"
        onClick={convert}
        data-testid="html-to-blocks-convert"
        style={{marginTop: 8, border: '1px solid #111', background: '#111', color: '#fff', borderRadius: 6, padding: '6px 10px', cursor: 'pointer', fontWeight: 700}}
      >
        {CONVERT_LABEL}
      </button>
      {note ? (
        <p data-testid="html-to-blocks-note" style={{margin: '8px 0 0', fontSize: 12, whiteSpace: 'pre-line'}}>
          {note}
        </p>
      ) : null}
    </div>
  )
}

/** 基礎欄位裡的同一套轉換：寫入 pageBuilder 後面，不清空既有積木。 */
export function HtmlToBlocksInput(props: StringInputProps) {
  const allowed = canUseHtmlTools(useCurrentUser()) && !props.readOnly
  const documentId = String(useFormValue(['_id']) || '')
  const documentType = String(useFormValue(['_type']) || 'product')
  const pageBuilder = useFormValue(['pageBuilder'])
  const ops = useDocumentOperation(documentId.replace(/^drafts\./, '') || 'missing', documentType)
  const [note, setNote] = useState('')
  const html = typeof props.value === 'string' ? props.value : ''

  const convert = () => {
    if (!allowed) return
    if (!documentId) {
      setNote('這份文件還沒有 id，先儲存再轉換')
      return
    }
    if (!html.trim()) {
      setNote('請先貼上 HTML')
      return
    }
    if (!looksLikeHtml(html)) {
      setNote(NO_TAG_NOTE)
      return
    }
    let result: {blocks: PageBlock[]; summary: string}
    try {
      result = blocksFromHtml(html)
    } catch (error) {
      console.error('HTML to blocks failed', error)
      setNote('轉換中斷，畫布沒有改動')
      return
    }
    if (!result.blocks.length) {
      setNote('沒有讀到文字或標籤，畫布沒有改動')
      return
    }
    const current = Array.isArray(pageBuilder) ? pageBuilder : []
    try {
      ops.patch?.execute?.([{set: {pageBuilder: [...current, ...result.blocks]}}])
      props.onChange(PatchEvent.from(set('')))
      setNote(conversionNote(result.blocks.length, result.summary))
    } catch (error) {
      console.error('HTML to blocks patch failed', error)
      setNote('轉換結果沒有寫入。請改用左側畫布的 HTML 轉積木。')
    }
  }

  if (!allowed) return <p>請先登入 Studio。</p>

  return (
    <div data-testid="html-to-blocks-field">
      <textarea
        value={html}
        rows={8}
        onChange={(event) => props.onChange(PatchEvent.from(event.target.value ? set(event.target.value) : set('')))}
        placeholder={'<h2>標題</h2><p>段落</p>'}
        style={{width: '100%', boxSizing: 'border-box', fontFamily: 'ui-monospace, monospace'}}
      />
      <button type="button" onClick={convert} style={{marginTop: 8, fontWeight: 700}}>
        {CONVERT_LABEL}
      </button>
      {note ? <p style={{margin: '8px 0 0', whiteSpace: 'pre-line'}}>{note}</p> : null}
    </div>
  )
}
