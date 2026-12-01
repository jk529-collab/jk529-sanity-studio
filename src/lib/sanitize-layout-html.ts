/**
 * Layout-preserving output filter: div/span/style/class, data-/aria- and
 * presentation attributes intentionally survive. Studio saves also use DOMPurify.
 * Strip executable/embed markup without discarding admin-authored UI/CSS.
 * Kept dependency-free so Life Studio does not need sanitize-html / Next rewrites.
 */
export function sanitizeLayoutHtml(dirty: string): string {
  const trimmed = dirty.trim();
  if (!trimmed) return '';

  return dirty
    .replace(/<(script|iframe|object)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi, '')
    .replace(/<\/?(?:script|iframe|object|embed|base|meta)\b[^>]*>/gi, '')
    .replace(/\son\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript\s*:/gi, '')
    .replace(/<a\b[^>]*>/gi, hardenBlankAnchor);
}

/** New-window links must not retain a reference to the Studio/site window. */
function hardenBlankAnchor(tag: string): string {
  if (!/\starget\s*=\s*["']?_blank/i.test(tag)) return tag;
  const relMatch = tag.match(/\srel\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
  if (!relMatch) return tag.replace(/^<a\b/i, '<a rel="noopener noreferrer"');
  const tokens = new Set(String(relMatch[1] ?? relMatch[2] ?? relMatch[3] ?? '').split(/\s+/).filter(Boolean));
  tokens.add('noopener');
  tokens.add('noreferrer');
  return tag.replace(relMatch[0], ` rel="${[...tokens].join(' ')}"`);
}

export function hasLayoutHtmlContent(html: string | null | undefined): boolean {
  return Boolean(typeof html === 'string' && html.trim());
}
