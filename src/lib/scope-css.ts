/**
 * Prefix selectors so custom CSS only applies under a sandbox wrapper.
 * Prevents Studio chrome pollution from editor-authored stylesheets.
 */
export function scopeCss(css: string, scopeClass: string): string {
  const trimmed = typeof css === 'string' ? css.trim() : ''
  if (!trimmed) return ''

  const scope = scopeClass.startsWith('.') ? scopeClass : `.${scopeClass}`
  const withoutComments = trimmed.replace(/\/\*[\s\S]*?\*\//g, '')
  return scopeBlock(withoutComments, scope)
}

function scopeBlock(css: string, scope: string): string {
  let out = ''
  let i = 0

  while (i < css.length) {
    const open = css.indexOf('{', i)
    if (open === -1) {
      out += css.slice(i)
      break
    }

    const prelude = css.slice(i, open).trim()
    let depth = 1
    let j = open + 1
    while (j < css.length && depth > 0) {
      const ch = css[j]
      if (ch === '{') depth += 1
      else if (ch === '}') depth -= 1
      j += 1
    }
    const body = css.slice(open + 1, j - 1)

    if (prelude.startsWith('@')) {
      const atName = prelude.match(/^@([a-z-]+)/i)?.[1]?.toLowerCase() || ''
      if (atName === 'media' || atName === 'supports' || atName === 'layer' || atName === 'container') {
        out += `${prelude}{${scopeBlock(body, scope)}}`
      } else {
        // @keyframes / @font-face / @import — keep verbatim (do not target Studio UI)
        out += `${prelude}{${body}}`
      }
    } else if (prelude) {
      const selectors = prelude
        .split(',')
        .map((raw) => {
          const t = raw.trim()
          if (!t) return ''
          if (t.includes(scope)) return t
          if (/^(:root|html|body)$/i.test(t)) return scope
          return `${scope} ${t}`
        })
        .filter(Boolean)
        .join(', ')
      out += `${selectors}{${body}}`
    }

    i = j
  }

  return out
}

/** Combine HTML + scoped CSS for a sandboxed preview innerHTML payload. */
export function buildScopedPreviewHtml(html: string, customCss: string, wrapperClass: string): string {
  const scoped = scopeCss(customCss, wrapperClass)
  const styleTag = scoped ? `<style data-b4y-scoped>${scoped}</style>` : ''
  return `${styleTag}${html || ''}`
}
