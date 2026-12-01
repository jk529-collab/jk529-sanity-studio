'use client';

import { Component, type ReactNode } from 'react';
import { DocumentPreviewPane } from './document-preview-pane';

type Props = Parameters<typeof DocumentPreviewPane>[0];

type State = { error: Error | null };

class PreviewErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 16 }}>
          <p style={{ margin: 0, fontWeight: 700 }}>Preview 面板暫時無法載入</p>
          <p style={{ margin: '8px 0 0', lineHeight: 1.6, opacity: 0.8 }}>
            你仍可在 Form 編輯並發布。也可改用頂部 Presentation，或新分頁開啟前台。
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

export function SafePreviewPane(props: Props) {
  return (
    <PreviewErrorBoundary>
      <DocumentPreviewPane {...props} />
    </PreviewErrorBoundary>
  );
}
