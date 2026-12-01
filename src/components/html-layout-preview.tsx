import { useMemo } from 'react';
import { sanitizeLayoutHtml } from '../lib/sanitize-layout-html';
import { buildScopedPreviewHtml } from '../lib/scope-css';
import { HTML_PREVIEW_STYLE, HTML_PREVIEW_WRAPPER_CLASS } from './html-preview-styles';

type HtmlLayoutPreviewProps = {
  html: string;
  css?: string;
  onRequestEdit?: () => void;
};

/** Studio 內全通用 HTML 預覽（結構渲染，經 XSS 消毒；可選 CSS 會 scoped 隔離） */
export function HtmlLayoutPreview({ html, css, onRequestEdit }: HtmlLayoutPreviewProps) {
  const safe = useMemo(() => {
    const cleanHtml = sanitizeLayoutHtml(html)
    if (!cleanHtml.trim() && !(css || '').trim()) return ''
    return buildScopedPreviewHtml(cleanHtml, sanitizeLayoutHtml(css || ''), HTML_PREVIEW_WRAPPER_CLASS)
  }, [html, css])
  if (!safe.trim()) return null;

  return (
    <>
      <style>{HTML_PREVIEW_STYLE}</style>
      <div
        className={HTML_PREVIEW_WRAPPER_CLASS}
        role={onRequestEdit ? 'button' : undefined}
        tabIndex={onRequestEdit ? 0 : undefined}
        onClick={onRequestEdit}
        onKeyDown={
          onRequestEdit
            ? (event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onRequestEdit();
                }
              }
            : undefined
        }
        style={{
          padding: 12,
          borderRadius: 8,
          border: '1px dashed var(--sanity-color-base-border)',
          background: 'var(--sanity-color-base-bg, #fafafa)',
          cursor: onRequestEdit ? 'pointer' : undefined,
        }}
        dangerouslySetInnerHTML={{ __html: safe }}
      />
    </>
  );
}
