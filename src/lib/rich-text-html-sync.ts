export type RichTextEditorMode = 'text' | 'html' | 'css';

export type PortableTextLike = {
  _type?: string;
  children?: Array<{ text?: string }>;
  [key: string]: unknown;
};

export type RichTextHtmlValue = {
  editorMode?: string;
  content?: PortableTextLike[];
  htmlContent?: string;
  cssContent?: string;
};

function isPortableTextBlock(value: unknown): value is PortableTextLike {
  return Boolean(value && typeof value === 'object' && '_type' in value);
}

export function hasPortableTextContent(blocks: PortableTextLike[] | undefined): boolean {
  return Array.isArray(blocks) && blocks.some(isPortableTextBlock);
}

export function hasStoredHtmlContent(value: RichTextHtmlValue | undefined): boolean {
  return Boolean(typeof value?.htmlContent === 'string' && value.htmlContent.trim());
}

/** Lightweight Portable Text → HTML (paragraph text only; no @portabletext/to-html dep). */
export function portableTextToHtml(blocks: PortableTextLike[] | undefined): string {
  if (!hasPortableTextContent(blocks)) return '';
  return (blocks ?? [])
    .map((block) => {
      if (block._type !== 'block') return '';
      const text = (block.children ?? [])
        .map((child) => (typeof child?.text === 'string' ? child.text : ''))
        .join('');
      if (!text.trim()) return '';
      const style = typeof (block as { style?: string }).style === 'string' ? (block as { style?: string }).style : 'normal';
      if (style === 'h1') return `<h1>${text}</h1>`;
      if (style === 'h2') return `<h2>${text}</h2>`;
      if (style === 'h3') return `<h3>${text}</h3>`;
      if (style === 'h4') return `<h4>${text}</h4>`;
      if (style === 'h5') return `<h5>${text}</h5>`;
      if (style === 'blockquote') return `<blockquote>${text}</blockquote>`;
      return `<p>${text}</p>`;
    })
    .filter(Boolean)
    .join('\n');
}

/**
 * Sync editor mode.
 * HTML mode keeps htmlContent; if empty, fill from Portable Text.
 * Never downgrade HTML into Portable Text (preserves flex/grid markup).
 */
export function syncRichTextHtmlMode(
  value: RichTextHtmlValue,
  nextMode: RichTextEditorMode,
): { content: PortableTextLike[] | undefined; htmlContent: string | undefined } {
  const content = value.content;
  const htmlContent = typeof value.htmlContent === 'string' ? value.htmlContent : '';

  if (nextMode === 'html' || nextMode === 'css') {
    const nextHtml = htmlContent.trim() || portableTextToHtml(content) || htmlContent;
    return { content, htmlContent: nextHtml };
  }

  return { content, htmlContent };
}
