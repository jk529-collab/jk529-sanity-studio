'use client';

import { useCallback, useMemo, useState, type ChangeEvent, type CSSProperties } from 'react';
import { set, unset, useCurrentUser, type StringInputProps } from 'sanity';
import { HTML_PREVIEW_STYLE, HTML_PREVIEW_WRAPPER_CLASS } from './html-preview-styles';
import { STUDIO_EDITOR_COPY } from '../lib/studio-editor-copy';
import {canUseHtmlTools} from '../lib/html-tools-access';
import { sanitizeLayoutHtml } from '../lib/sanitize-layout-html';

export type PlainHtmlInputMode = 'plain' | 'html';

function looksLikeHtml(value: string): boolean {
  return /<[a-z][\s\S]*>/i.test(value);
}

function inferMode(value: string): PlainHtmlInputMode {
  return looksLikeHtml(value) ? 'html' : 'plain';
}

const textareaStyle: CSSProperties = {
  display: 'block',
  width: '100%',
  boxSizing: 'border-box',
  resize: 'vertical',
  borderRadius: 8,
  padding: '14px 16px',
  fontSize: 14,
  lineHeight: 1.6,
  color: 'var(--sanity-color-base-text, #111)',
  backgroundColor: 'var(--sanity-color-base-card, #fff)',
  border: '2px solid var(--sanity-color-base-border, #cbd5e1)',
  outline: 'none',
};

const tabBtn = (active: boolean): CSSProperties => ({
  padding: '8px 14px',
  fontSize: 13,
  fontWeight: 600,
  borderRadius: 6,
  border: 'none',
  cursor: 'pointer',
  background: active ? 'var(--sanity-color-base-card, #fff)' : 'transparent',
  color: active ? 'var(--sanity-color-base-text, #111)' : 'var(--sanity-color-base-text-muted, #64748b)',
  boxShadow: active ? '0 1px 3px rgba(0,0,0,.12)' : 'none',
});

export type PlainHtmlInputProps = StringInputProps & {
  defaultHtml?: boolean;
  minRows?: number;
};

/**
 * Studio 文案：純文本／HTML 切換 + 大編輯區 + 預覽。
 * 須 spread elementProps（focus／ref）方能正常寫入 Sanity 表單。
 */
export function PlainHtmlInput(props: PlainHtmlInputProps) {
  const {
    elementProps,
    onChange,
    readOnly: fieldReadOnly = false,
    focused,
    value: propsValue,
  } = props;

  const allowed = canUseHtmlTools(useCurrentUser());
  const value = typeof propsValue === 'string' ? propsValue : '';
  const [mode, setMode] = useState<PlainHtmlInputMode>(() =>
    props.defaultHtml ? 'html' : inferMode(value),
  );

  const readOnly = fieldReadOnly || (!allowed && (mode === 'html' || looksLikeHtml(value) || Boolean(props.defaultHtml)));
  const rowCount = props.minRows ?? (mode === 'html' ? 12 : 6);
  const minHeightPx = mode === 'html' ? 220 : 140;

  const handleChange = useCallback(
    (event: ChangeEvent<HTMLTextAreaElement>) => {
      if (readOnly || !onChange) return;
      const next = event.currentTarget.value;
      if (!allowed && looksLikeHtml(next)) return;
      const safe = mode === 'html' || looksLikeHtml(next) ? sanitizeLayoutHtml(next) : next;
      onChange(safe ? set(safe) : unset());
    },
    [onChange, readOnly, allowed, mode],
  );

  const previewHtml = useMemo(() => {
    if (mode !== 'html' || !value.trim() || !looksLikeHtml(value)) return null;
    const safe = sanitizeLayoutHtml(value);
    return safe.trim() ? safe : null;
  }, [mode, value]);

  const ep = elementProps ?? {};
  const inputId = ep.id ?? props.id;

  return (
    <div style={{ width: '100%' }}>
      {readOnly ? (
        <p
          style={{
            margin: '0 0 10px',
            padding: '8px 10px',
            fontSize: 12,
            borderRadius: 6,
            background: 'var(--sanity-color-caution-bg, #fef3c7)',
            color: 'var(--sanity-color-caution-fg, #92400e)',
            border: '1px solid var(--sanity-color-caution-border, #fcd34d)',
          }}
        >
          {STUDIO_EDITOR_COPY.readOnlyHint}
        </p>
      ) : null}

      <div
        style={{
          display: 'inline-flex',
          gap: 2,
          padding: 4,
          marginBottom: 12,
          borderRadius: 8,
          background: 'var(--sanity-color-base-bg, #f4f4f5)',
          border: '1px solid var(--sanity-color-base-border)',
        }}
        role="tablist"
        aria-label={STUDIO_EDITOR_COPY.formatTablistLabel}
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'plain'}
          style={tabBtn(mode === 'plain')}
          onClick={() => setMode('plain')}
        >
          {STUDIO_EDITOR_COPY.plainTextTab}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'html'}
          style={tabBtn(mode === 'html')}
          disabled={!allowed}
          onClick={() => { if (allowed) setMode('html'); }}
        >
          {STUDIO_EDITOR_COPY.htmlTab}
        </button>
      </div>

      <textarea
        {...ep}
        id={inputId}
        value={value}
        readOnly={readOnly}
        rows={rowCount}
        spellCheck={mode === 'plain'}
        placeholder={
          mode === 'html' ? STUDIO_EDITOR_COPY.htmlPlaceholder : STUDIO_EDITOR_COPY.plainPlaceholder
        }
        onChange={handleChange}
        onFocus={ep.onFocus}
        onBlur={ep.onBlur}
        style={{
          ...textareaStyle,
          minHeight: minHeightPx,
          fontFamily:
            mode === 'html'
              ? 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
              : 'inherit',
          borderColor: focused
            ? 'var(--sanity-color-focus-ring, #2295f6)'
            : 'var(--sanity-color-base-border, #cbd5e1)',
          opacity: readOnly ? 0.85 : 1,
          cursor: readOnly ? 'not-allowed' : 'text',
        }}
      />

      <p
        style={{
          margin: '10px 2px 0',
          fontSize: 12,
          color: 'var(--sanity-color-base-text-muted, #64748b)',
          lineHeight: 1.55,
        }}
      >
        {mode === 'plain'
          ? STUDIO_EDITOR_COPY.plainTextHint
          : STUDIO_EDITOR_COPY.htmlPlainHint}
        {mode === 'html' ? (
          <span style={{ display: 'block', marginTop: 4 }}>{STUDIO_EDITOR_COPY.htmlSecurityNote}</span>
        ) : null}
        {mode === 'html' && value.trim() && !looksLikeHtml(value) ? (
          <span style={{ display: 'block', marginTop: 4, color: 'var(--sanity-color-caution-fg, #b45309)' }}>
            {STUDIO_EDITOR_COPY.htmlTagWarning}
          </span>
        ) : null}
      </p>

      {previewHtml ? (
        <details style={{ marginTop: 12 }}>
          <summary
            style={{
              fontSize: 12,
              fontWeight: 700,
              cursor: 'pointer',
              color: 'var(--sanity-color-base-text-muted)',
            }}
          >
            {STUDIO_EDITOR_COPY.previewSummary}
          </summary>
          <style>{HTML_PREVIEW_STYLE}</style>
          <div
            className={HTML_PREVIEW_WRAPPER_CLASS}
            style={{
              marginTop: 8,
              padding: 12,
              borderRadius: 8,
              border: '1px dashed var(--sanity-color-base-border)',
              background: 'var(--sanity-color-base-bg, #fafafa)',
            }}
            dangerouslySetInnerHTML={{ __html: previewHtml }}
          />
        </details>
      ) : null}
    </div>
  );
}

/** 陣列內短文（服務卡摘要、步驟說明等） */
export function PlainHtmlMemberInput(props: StringInputProps) {
  return <PlainHtmlInput {...props} minRows={5} />;
}
