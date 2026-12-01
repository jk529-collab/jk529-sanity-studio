const EMBED_STYLE = `<style data-bfy-live-embed>html,body{height:auto!important;min-height:0!important;overflow:visible!important}</style>`

const HEIGHT_SCRIPT = `<script data-bfy-live-height>
(function(){
  function isInjected(el){
    return !!(el && el.hasAttribute && (
      el.hasAttribute('data-bfy-live-height') ||
      el.hasAttribute('data-bfy-edit') ||
      el.hasAttribute('data-bfy-live-embed') ||
      el.hasAttribute('data-bfy-live-css')
    ));
  }
  /** 量內容底部，勿用 document.scrollHeight（會跟著 iframe 視窗高度，永遠縮不回）。 */
  function contentHeight(){
    var body = document.body;
    if (!body) return 0;
    var bottom = 0;
    var kids = body.children;
    for (var i = 0; i < kids.length; i++) {
      var el = kids[i];
      if (!el || isInjected(el)) continue;
      var tag = el.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE') continue;
      var rect = el.getBoundingClientRect();
      var edge = rect.bottom + (window.scrollY || window.pageYOffset || 0);
      if (edge > bottom) bottom = edge;
    }
    if (bottom > 0) return Math.ceil(bottom);
    return Math.ceil(Math.max(body.offsetHeight || 0, body.scrollHeight || 0));
  }
  function send(){
    var h = contentHeight();
    parent.postMessage({type:'bfy-live-height', height:h}, '*');
  }
  window.addEventListener('load', send);
  window.addEventListener('resize', send);
  if (document.documentElement) {
    new MutationObserver(send).observe(document.documentElement, {subtree:true, childList:true, characterData:true});
  }
  setInterval(send, 400);
  send();
})();
</script>`

function isFullDocument(html: string): boolean {
  return /^\s*(<!doctype\s+html\b|<html[\s>])/i.test(html)
}

function injectBefore(html: string, marker: RegExp, snippet: string): string {
  return marker.test(html) ? html.replace(marker, `${snippet}$&`) : `${html}${snippet}`
}

const EDIT_SCRIPT = `<script data-bfy-edit>
(function(){
  document.body.contentEditable = 'true';
  document.designMode = 'on';
  function isInjected(el){
    return !!(el && el.hasAttribute && (el.hasAttribute('data-bfy-live-height') || el.hasAttribute('data-bfy-edit') || el.hasAttribute('data-bfy-live-embed') || el.hasAttribute('data-bfy-live-css')));
  }
  document.body.addEventListener('input', function(event){
    var target = event.target;
    if (!target || target === document.body || target === document.documentElement || target.nodeType !== 1) {
      var sel = document.getSelection();
      var node = sel && sel.anchorNode;
      target = node ? (node.nodeType === 1 ? node : node.parentElement) : null;
    }
    if (!target || target === document.body || target === document.documentElement || isInjected(target)) return;
    if (target.closest && target.closest('[data-bfy-live-height],[data-bfy-edit],[data-bfy-live-embed],[data-bfy-live-css]')) return;
    var stamped = target.closest ? target.closest('[data-bfy-path]') : null;
    var path = [];
    if (stamped && stamped.getAttribute('data-bfy-path')) {
      target = stamped;
      path = stamped.getAttribute('data-bfy-path').split('/').map(function(part){ return Number(part); });
    } else {
      var current = target;
      while (current && current !== document.body) {
        var parent = current.parentElement;
        if (!parent) break;
        var siblings = Array.prototype.filter.call(parent.children, function(child){ return !isInjected(child); });
        var index = siblings.indexOf(current);
        if (index < 0) break;
        path.unshift(index);
        current = parent;
      }
    }
    if (!path.length || path.some(function(part){ return !isFinite(part); })) return;
    window.parent.postMessage({type:'PREVIEW_TEXT_CHANGED', nodePath:path, newText:target.innerText}, '*');
  });
})();
</script>`

/** 預覽框注入的監聽與高度腳本不准進資料庫。 */
export function stripLivePreviewMarkup(html: string): string {
  return String(html || '')
    .replace(/<script\b[^>]*\bdata-bfy-live-height\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<script\b[^>]*\bdata-bfy-edit\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*\bdata-bfy-live-embed\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<style\b[^>]*\bdata-bfy-live-css\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/\scontenteditable\s*=\s*(["'])true\1/gi, '')
    .replace(/\sdata-bfy-path\s*=\s*(["'])[\d/]*\1/gi, '')
}

function isInjectedElement(element: Element): boolean {
  return (
    element.hasAttribute('data-bfy-live-height') ||
    element.hasAttribute('data-bfy-edit') ||
    element.hasAttribute('data-bfy-live-embed') ||
    element.hasAttribute('data-bfy-live-css')
  )
}

const VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr'])

function encodeText(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function decodeText(raw: string): string {
  return raw
    .replace(/&nbsp;/gi, '\u00a0')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, value) => String.fromCodePoint(Number(value)))
    .replace(/&#x([0-9a-f]+);/gi, (_, value) => String.fromCodePoint(parseInt(value, 16)))
}

/** 只換第 n 個文字節點，其餘 HTML 位元組不動。 */
function replaceNthText(html: string, current: string, next: string, nth: number): string | null {
  if (!current) return null
  let seen = 0
  let index = 0
  while (index < html.length) {
    if (html.startsWith('<!--', index)) {
      const end = html.indexOf('-->', index)
      index = end < 0 ? html.length : end + 3
      continue
    }
    if (html[index] !== '<') {
      const end = html.indexOf('<', index)
      const stop = end < 0 ? html.length : end
      if (decodeText(html.slice(index, stop)) === current) {
        if (seen === nth) return html.slice(0, index) + encodeText(next) + html.slice(stop)
        seen += 1
      }
      index = stop
      continue
    }
    const end = html.indexOf('>', index)
    if (end < 0) return null
    const tag = html.slice(index, end + 1)
    const name = (tag.match(/^<\s*([a-zA-Z0-9:-]+)/) || [])[1]?.toLowerCase() || ''
    index = end + 1
    if ((name === 'script' || name === 'style') && !tag.startsWith('</') && !/\/>\s*$/.test(tag)) {
      const close = html.toLowerCase().indexOf(`</${name}`, index)
      index = close < 0 ? html.length : html.indexOf('>', close) + 1
    }
  }
  return null
}

/** 預覽框專用：在開始標籤上記路徑，不寫回原始 HTML。 */
function stampBodyPaths(html: string): string {
  const open = html.match(/<body\b[^>]*>/i)
  if (!open || open.index == null) return html
  const innerStart = open.index + open[0].length
  const close = html.search(/<\/body>/i)
  if (close < innerStart) return html
  return html.slice(0, innerStart) + stampRegion(html.slice(innerStart, close)) + html.slice(close)
}

function stampRegion(html: string): string {
  let out = ''
  const stack: Array<{path: string; next: number}> = [{path: '', next: 0}]
  let index = 0
  while (index < html.length) {
    if (html.startsWith('<!--', index)) {
      const end = html.indexOf('-->', index)
      const stop = end < 0 ? html.length : end + 3
      out += html.slice(index, stop)
      index = stop
      continue
    }
    if (html[index] !== '<') {
      const end = html.indexOf('<', index)
      const stop = end < 0 ? html.length : end
      out += html.slice(index, stop)
      index = stop
      continue
    }
    const end = html.indexOf('>', index)
    if (end < 0) {
      out += html.slice(index)
      break
    }
    const tag = html.slice(index, end + 1)
    const closing = /^<\s*\//.test(tag)
    const name = (tag.match(/^<\s*\/?\s*([a-zA-Z0-9:-]+)/) || [])[1]?.toLowerCase() || ''
    const injected = /data-bfy-(?:live-height|edit|live-embed|live-css)\b/.test(tag)
    if (closing) {
      if (!injected && name !== 'body' && stack.length > 1) stack.pop()
      out += tag
      index = end + 1
      continue
    }
    if (!name || injected || name === 'body' || tag.startsWith('<!')) {
      out += tag
      index = end + 1
      if ((name === 'script' || name === 'style') && !/\/>\s*$/.test(tag)) {
        const close = html.toLowerCase().indexOf(`</${name}`, index)
        const stop = close < 0 ? html.length : html.indexOf('>', close) + 1
        out += html.slice(index, stop)
        index = stop
      }
      continue
    }
    const frame = stack[stack.length - 1]
    const childIndex = frame.next
    frame.next += 1
    const path = frame.path ? `${frame.path}/${childIndex}` : String(childIndex)
    const stamped = tag.replace(/>$/, ` data-bfy-path="${path}">`)
    out += stamped
    index = end + 1
    const selfClose = /\/>\s*$/.test(tag) || VOID_TAGS.has(name)
    if (!selfClose) stack.push({path, next: 0})
    if ((name === 'script' || name === 'style') && !selfClose) {
      const close = html.toLowerCase().indexOf(`</${name}`, index)
      const stop = close < 0 ? html.length : html.indexOf('>', close) + 1
      out += html.slice(index, stop)
      index = stop
      stack.pop()
    }
  }
  return out
}

function elementAtPath(body: Element, path: number[]): Element | null {
  let node: Element | null = body
  for (const index of path) {
    if (!node || !Number.isInteger(index) || index < 0) return null
    const children: Element[] = Array.from(node.children).filter((child) => !isInjectedElement(child))
    node = children[index] ?? null
  }
  return node && node !== body ? node : null
}

/** 用節點路徑只換該元素的文字，其餘標籤與屬性留著。 */
export function applyTextAtPath(html: string, path: number[], text: string): string {
  const source = stripLivePreviewMarkup(html)
  if (!path.length) return source
  const full = isFullDocument(source)
  const doc = new globalThis.DOMParser().parseFromString(
    full ? source : `<!DOCTYPE html><html><body>${source}</body></html>`,
    'text/html',
  )
  const node = elementAtPath(doc.body, path)
  if (!node) return source
  const leaf = node.children.length === 0 ? node : null
  const current = leaf ? leaf.textContent || '' : ''
  if (leaf && current && current !== text) {
    const leaves = Array.from(doc.body.querySelectorAll('*')).filter(
      (element) => element.children.length === 0 && (element.textContent || '') === current && !isInjectedElement(element),
    )
    const nth = leaves.indexOf(leaf)
    const body = full ? source.match(/<body\b[^>]*>/i) : null
    const bodyStart = body && body.index != null ? body.index + body[0].length : 0
    const bodyEnd = full ? source.search(/<\/body>/i) : source.length
    const region = bodyEnd > bodyStart ? source.slice(bodyStart, bodyEnd) : source
    const replaced = nth >= 0 ? replaceNthText(region, current, text, nth) : null
    if (replaced != null) {
      return bodyEnd > bodyStart ? source.slice(0, bodyStart) + replaced + source.slice(bodyEnd) : replaced
    }
  }
  if (!leaf) return source
  leaf.textContent = text
  if ((leaf.textContent || '') !== text) return source
  if (full) {
    const doctype = /^\s*<!doctype\s+html\b/i.test(source) ? '<!DOCTYPE html>\n' : ''
    return `${doctype}${doc.documentElement.outerHTML}`
  }
  return doc.body.innerHTML
}

/** 編輯器與前台共用的整頁預覽。editable 只在雙欄預覽打開，監聽腳本不寫入原文。 */
export function buildLivePreviewDocument(
  htmlCode: string,
  customCss: string,
  options?: {editable?: boolean},
): string {
  const css = customCss.trim().replace(/<\/style/gi, '<\\/style')
  const styleTag = `${EMBED_STYLE}${css ? `<style data-bfy-live-css>${css}</style>` : ''}`
  const source = stripLivePreviewMarkup(htmlCode || '')
  let doc = ''
  if (isFullDocument(source)) {
    doc = /<\/head>/i.test(source) ? source.replace(/<\/head>/i, `${styleTag}</head>`) : `${styleTag}${source}`
  } else {
    doc = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>html,body{margin:0}</style>${styleTag}</head><body>${source}</body></html>`
  }
  const tail = `${HEIGHT_SCRIPT}${options?.editable ? EDIT_SCRIPT : ''}`
  const withScripts = injectBefore(doc, /<\/body>/i, tail)
  return options?.editable ? stampBodyPaths(withScripts) : withScripts
}
