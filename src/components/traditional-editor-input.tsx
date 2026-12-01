'use client';

import { useCallback, useState, type CSSProperties } from 'react';
import { PatchEvent, set, useCurrentUser, type ObjectInputProps } from 'sanity';
import { CanvasCodeEditorSplitView } from './CanvasCodeEditorSplitView';
import { HtmlLayoutPreview } from './html-layout-preview';
import {
  hasStoredHtmlContent,
  syncRichTextHtmlMode,
  type RichTextEditorMode,
  type RichTextHtmlValue,
} from '../lib/rich-text-html-sync';
import {canUseHtmlTools} from '../lib/html-tools-access';
import {sanitizeLayoutHtml} from '../lib/sanitize-layout-html';
import { STUDIO_EDITOR_COPY } from '../lib/studio-editor-copy';

const tabBtn = (active: boolean): CSSProperties => ({
  padding: '8px 14px',
  fontSize: 13,
  fontWeight: 600,
  borderRadius: 6,
  border: 'none',
  cursor: 'pointer',
  background: active ? 'var(--sanity-color-base-card, #fff)' : 'transparent',
  color: active
    ? 'var(--sanity-color-base-text, #111)'
    : 'var(--sanity-color-base-text-muted, #64748b)',
  boxShadow: active ? '0 1px 3px rgba(0,0,0,.12)' : 'none',
});

function resolveMode(value: RichTextHtmlValue): RichTextEditorMode {
  if (value.editorMode === 'html') return 'html';
  if (value.editorMode === 'css') return 'css';
  return 'text';
}

const META_FIELDS = new Set(['eyebrow', 'heading', 'asH1']);
const HTML_FIELDS = new Set(['htmlContent', 'cssContent', 'disableShell']);

/**
 * 傳統編輯器：富文本／HTML／CSS 分頁。
 * 富文本分頁永遠顯示 Portable Text（選字改顏色／字級）。
 * 切去 HTML／CSS 不會把富文本藏死——按「富文本」即可回來。
 */
export function TraditionalEditorInput(props: ObjectInputProps) {
  const allowed = canUseHtmlTools(useCurrentUser()) && !props.readOnly;
  const value = (props.value ?? {}) as RichTextHtmlValue;
  const hasCssField = props.members.some((member) => member.kind === 'field' && member.name === 'cssContent');
  const [previewOpen, setPreviewOpen] = useState(false);

  const mode = resolveMode(value);

  const switchMode = useCallback(
    (next: RichTextEditorMode) => {
      if (!allowed) return;
      const synced = syncRichTextHtmlMode(value, next);
      props.onChange(
        PatchEvent.from([
          set(next, ['editorMode']),
          set(sanitizeLayoutHtml(synced.htmlContent ?? ''), ['htmlContent']),
        ]),
      );
      if (next === 'text') {
        props.onPathFocus?.(['content']);
        setPreviewOpen(false);
      }
    },
    [props, value, allowed],
  );

  const visibleMembers = props.members.filter((member) => {
    if (member.kind !== 'field') return true;
    if (member.name === 'editorMode') return false;
    if (member.name === 'content') return mode === 'text';
    if (member.name === 'htmlContent') return mode === 'html' || mode === 'css';
    if (member.name === 'cssContent') return mode === 'css';
    if (member.name === 'disableShell') return mode === 'html' || mode === 'css';
    return true;
  });

  const hint =
    mode === 'css'
      ? STUDIO_EDITOR_COPY.cssHint
      : mode === 'html'
        ? STUDIO_EDITOR_COPY.htmlUniversalHint
        : STUDIO_EDITOR_COPY.richTextHint;

  const showHtmlPeek = mode === 'text' && hasStoredHtmlContent(value);

  return (
    <div data-bfy-traditional-editor>
      {props.renderDefault({
        ...props,
        members: visibleMembers.filter(
          (member) => member.kind === 'field' && META_FIELDS.has(member.name),
        ),
      })}

      <div
        style={{
          display: 'inline-flex',
          gap: 2,
          padding: 4,
          margin: '12px 0 8px',
          borderRadius: 8,
          background: 'var(--sanity-color-base-bg, #f4f4f5)',
          border: '1px solid var(--sanity-color-base-border)',
        }}
        role="tablist"
        aria-label={STUDIO_EDITOR_COPY.formatTablistLabel}
      >
        <button type="button" role="tab" disabled={!allowed && mode !== 'text'} aria-selected={mode === 'text'} style={tabBtn(mode === 'text')} onClick={() => switchMode('text')}>
          {STUDIO_EDITOR_COPY.richTextTab}
        </button>
        <button type="button" role="tab" disabled={!allowed} aria-selected={mode === 'html'} style={tabBtn(mode === 'html')} onClick={() => switchMode('html')}>
          {STUDIO_EDITOR_COPY.htmlSourceTab}
        </button>
        {hasCssField ? (
          <button type="button" role="tab" disabled={!allowed} aria-selected={mode === 'css'} style={tabBtn(mode === 'css')} onClick={() => switchMode('css')}>
            {STUDIO_EDITOR_COPY.cssTab}
          </button>
        ) : null}
      </div>

      <p style={{ margin: '0 0 10px', fontSize: 12, color: 'var(--sanity-color-base-text-muted, #64748b)', lineHeight: 1.55 }}>
        {hint}
      </p>

      {mode === 'html' ? (
        <p style={{ margin: '0 0 10px', fontSize: 12, color: 'var(--sanity-color-base-text-muted, #64748b)', lineHeight: 1.55 }}>
          {STUDIO_EDITOR_COPY.htmlSecurityNote}
        </p>
      ) : null}

      {mode !== 'text' ? (
        <p style={{ margin: '0 0 12px', fontSize: 13, lineHeight: 1.55 }}>
          改顏色／字級請回到富文本，選取文字後用工具列。
          <button
            type="button"
            onClick={() => switchMode('text')}
            style={{
              marginLeft: 8,
              padding: '4px 10px',
              fontSize: 12,
              fontWeight: 600,
              borderRadius: 6,
              border: '1px solid var(--sanity-color-base-border)',
              cursor: 'pointer',
              background: 'var(--sanity-color-base-card, #fff)',
            }}
          >
            回到富文本
          </button>
        </p>
      ) : null}

      {mode === 'text' ? (
        props.renderDefault({
          ...props,
          members: visibleMembers.filter(
            (member) => member.kind === 'field' && (member.name === 'content' || member.name === 'disableShell'),
          ),
        })
      ) : !allowed ? (
        <p>請先登入 Studio。</p>
      ) : hasCssField ? (
        <>
          <CanvasCodeEditorSplitView
            htmlCode={value.htmlContent ?? ''}
            customCss={value.cssContent ?? ''}
            activeTab={mode === 'css' ? 'css' : 'html'}
            onTabChange={(tab) => {
              if (tab === 'html' || tab === 'css') switchMode(tab)
            }}
            onHtmlChange={(html) => { if (allowed) props.onChange(PatchEvent.from([set(sanitizeLayoutHtml(html), ['htmlContent'])])); }}
            onCssChange={(css) => props.onChange(PatchEvent.from([set(css, ['cssContent'])]))}
            tone="form"
            allowJavascript={false}
          />
          {props.renderDefault({
            ...props,
            members: visibleMembers.filter((member) => member.kind === 'field' && member.name === 'disableShell'),
          })}
        </>
      ) : (
        props.renderDefault({
          ...props,
          members: visibleMembers.filter(
            (member) =>
              member.kind === 'field' &&
              (member.name === 'htmlContent' || member.name === 'cssContent' || member.name === 'disableShell'),
          ),
        })
      )}

      {showHtmlPeek ? (
        <div style={{ marginTop: 16 }}>
          <p style={{ margin: '0 0 8px', fontSize: 12, color: 'var(--sanity-color-base-text-muted, #64748b)' }}>
            另存有 HTML 原始碼（前台是否採用看分頁：富文本＝這段文字，HTML＝原始碼）。點預覽可彈窗回到編輯。
          </p>
          <HtmlLayoutPreview
            html={value.htmlContent ?? ''}
            css={value.cssContent ?? ''}
            onRequestEdit={() => { if (allowed) setPreviewOpen(true); }}
          />
        </div>
      ) : null}

      {previewOpen ? (
        <div
          role="dialog"
          aria-labelledby="bfy-preview-edit-title"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 10000,
            display: 'grid',
            placeItems: 'center',
            background: 'rgb(0 0 0 / 45%)',
          }}
        >
          <div
            style={{
              width: 'min(92vw, 420px)',
              padding: 20,
              borderRadius: 10,
              background: 'var(--sanity-color-base-card, #fff)',
              color: 'var(--sanity-color-base-text, #111)',
              boxShadow: '0 12px 40px rgb(0 0 0 / 28%)',
            }}
          >
            <p id="bfy-preview-edit-title" style={{ margin: 0, fontWeight: 700, fontSize: 15 }}>
              這段目前是預覽，不是編輯器
            </p>
            <p style={{ margin: '10px 0 16px', fontSize: 13, lineHeight: 1.55 }}>
              要改顏色／字級：回到富文本，選取文字，用文字框上方工具列。不要用下面的「排版樣式」。
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                style={{ padding: '8px 12px', borderRadius: 6, border: '1px solid var(--sanity-color-base-border)', cursor: 'pointer', background: 'transparent' }}
              >
                關閉
              </button>
              <button
                type="button"
                onClick={() => switchMode('text')}
                style={{
                  padding: '8px 12px',
                  borderRadius: 6,
                  border: 'none',
                  cursor: 'pointer',
                  background: '#1a3c34',
                  color: '#fffbf5',
                  fontWeight: 600,
                }}
              >
                回到富文本選字
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {visibleMembers.some(
        (member) =>
          member.kind === 'field' &&
          !META_FIELDS.has(member.name) &&
          member.name !== 'content' &&
          !HTML_FIELDS.has(member.name),
      )
        ? props.renderDefault({
            ...props,
            members: visibleMembers.filter(
              (member) =>
                member.kind === 'field' &&
                !META_FIELDS.has(member.name) &&
                member.name !== 'content' &&
                !HTML_FIELDS.has(member.name),
            ),
          })
        : null}
    </div>
  );
}

export const SectionRichTextInput = TraditionalEditorInput;
