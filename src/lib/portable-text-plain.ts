type Span = { text?: string };
type Block = { children?: Span[] };

function stripMarkdownHeadingMarks(value: string): string {
  return String(value || '')
    .replace(/^[ \t]{0,3}#{1,6}[ \t]+/gm, '')
    .replace(/[ \t]+#+\s*$/gm, '');
}

/** Plain text from a string or Portable Text array (schema + frontend). */
export function portableTextPlain(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return stripMarkdownHeadingMarks(value);
  if (!Array.isArray(value)) return '';
  const parts: string[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== 'object') continue;
    const block = raw as Block;
    for (const span of block.children ?? []) {
      if (span.text) parts.push(span.text);
    }
  }
  return stripMarkdownHeadingMarks(parts.join(''));
}

export function portableTextPreviewTitle(value: unknown, fallback = ''): string {
  const plain = portableTextPlain(value).replace(/\s+/g, ' ').trim();
  return plain || fallback;
}

type ColorMark = {
  _type: 'textColor';
  _key: string;
  hex: string;
  alpha: number;
};

export function stringToPortableBlocks(
  text: string,
  options?: { colorHex?: string; keyPrefix?: string },
): Array<Record<string, unknown>> {
  const prefix = options?.keyPrefix || 'pt';
  const paragraphs = text
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean);
  const chunks = paragraphs.length ? paragraphs : [text];

  return chunks.map((paragraph, index) => {
    const colorKey = `${prefix}-c${index}`;
    const markDefs: ColorMark[] = options?.colorHex
      ? [{ _type: 'textColor', _key: colorKey, hex: options.colorHex, alpha: 1 }]
      : [];
    return {
      _type: 'block',
      _key: `${prefix}-b${index}`,
      style: 'normal',
      markDefs,
      children: [
        {
          _type: 'span',
          _key: `${prefix}-s${index}`,
          text: paragraph,
          marks: options?.colorHex ? [colorKey] : [],
        },
      ],
    };
  });
}
