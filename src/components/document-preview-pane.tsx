'use client';

import { useEffect, useMemo, useState } from 'react';
import { useClient, useCurrentUser } from 'sanity';
import {
  urlSearchParamPreviewPathname,
  urlSearchParamPreviewPerspective,
  urlSearchParamPreviewSecret,
} from '@sanity/preview-url-secret/constants';
import { createPreviewSecret } from '@sanity/preview-url-secret/create-secret';
import { getPreviewPath, previewSiteBaseUrl, type PreviewPathDoc } from '../lib/preview-paths';

type DocumentPreviewPaneProps = {
  document?: {
    displayed?: (PreviewPathDoc & { _id?: string; _updatedAt?: string }) | null;
  } | null;
};

/**
 * Structure「Preview」分頁：必須走 draft-mode enable，否則只能看 published（草稿頁＝404）。
 * 點文字跳欄位請用頂部 Presentation；此面板負責草稿畫面＋文件變更後重載。
 */
export function DocumentPreviewPane(props: DocumentPreviewPaneProps) {
  const displayed = props.document?.displayed ?? null;
  const resolvedPath = useMemo(() => getPreviewPath(displayed), [displayed]);
  const origin = previewSiteBaseUrl(displayed);
  const client = useClient({ apiVersion: '2026-08-10' });
  const user = useCurrentUser();
  const revisionKey = displayed?._updatedAt ?? '0';

  const [iframeSrc, setIframeSrc] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!resolvedPath) {
      setIframeSrc(null);
      return;
    }

    let cancelled = false;
    setError(null);

    (async () => {
      try {
        const studioUrl =
          typeof window !== 'undefined' ? window.location.origin : 'https://jk529-sanity-studio.vercel.app';
        const { secret } = await createPreviewSecret(
          client as any,
          'jk529-structure-preview-pane',
          studioUrl,
          user?.id,
        );
        if (cancelled) return;

        const enable = new URL(origin);
        enable.pathname = '/api/draft-mode/enable';
        enable.search = '';
        enable.searchParams.set(urlSearchParamPreviewSecret, secret);
        enable.searchParams.set(urlSearchParamPreviewPerspective, 'drafts');
        enable.searchParams.set(urlSearchParamPreviewPathname, resolvedPath);
        // Bust cache when the draft document changes so the iframe reloads.
        enable.searchParams.set('v', revisionKey);
        setIframeSrc(enable.toString());
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : '無法建立預覽連結');
        setIframeSrc(null);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [client, origin, resolvedPath, revisionKey, user?.id]);

  if (!resolvedPath) {
    return (
      <div style={{ padding: 16 }}>
        <p style={{ margin: 0, fontWeight: 700 }}>無法預覽</p>
        <p style={{ margin: '8px 0 0', lineHeight: 1.6, opacity: 0.8 }}>
          請先保存文件（需有 slug），或改用頂部 Presentation。
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: 16 }}>
        <p style={{ margin: 0, fontWeight: 700 }}>預覽失敗</p>
        <p style={{ margin: '8px 0 0', lineHeight: 1.6, opacity: 0.8 }}>{error}</p>
      </div>
    );
  }

  return (
    <div style={{ padding: 12, height: '100%', boxSizing: 'border-box' }}>
      <div
        style={{
          marginBottom: 10,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <p style={{ margin: 0, fontSize: 12, opacity: 0.75 }}>
          草稿預覽：<code>{resolvedPath}</code>
          <span style={{ marginLeft: 8, opacity: 0.7 }}>
            （點文字連動欄位請用頂部 Presentation）
          </span>
        </p>
        {iframeSrc ? (
          <a
            href={iframeSrc}
            target="_blank"
            rel="noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              borderRadius: 8,
              border: '1px solid rgba(255,255,255,0.16)',
              padding: '6px 10px',
              fontSize: 12,
              fontWeight: 600,
              textDecoration: 'none',
              color: 'inherit',
            }}
          >
            新分頁開啟草稿
          </a>
        ) : null}
      </div>
      {iframeSrc ? (
        <iframe
          key={iframeSrc}
          src={iframeSrc}
          title="草稿內容預覽"
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
          referrerPolicy="strict-origin-when-cross-origin"
          style={{
            width: '100%',
            height: 'calc(100vh - 220px)',
            minHeight: 520,
            border: '1px solid rgba(255,255,255,0.12)',
            borderRadius: 12,
            background: '#fff',
          }}
        />
      ) : (
        <p style={{ margin: 0, fontSize: 13, opacity: 0.75 }}>正在啟用草稿預覽…</p>
      )}
    </div>
  );
}
