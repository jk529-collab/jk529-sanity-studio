import { stegaClean } from '@sanity/client/stega';

export type GuideCardFace = {
  key: string;
  tag: string;
  title: string;
  description: string;
  number: string;
  locked: boolean;
  freeBody: string;
  paidBody: string;
};

export type GuideFace = {
  eyebrow: string;
  heading: string;
  intro: string;
  ctaLabel: string;
  edition: string;
  bookName: string;
  progressUnlock: string;
  progressAction: string;
  /** 付費牆說明，來自畫布 data-guide-wall */
  wallCopy: string;
  /** 單篇解鎖按鈕，來自畫布 data-guide-single */
  singleUnlockLabel: string;
  cards: GuideCardFace[];
};

type GuideBlock = {
  _type?: string;
  _key?: string;
  htmlContent?: string;
  eyebrow?: unknown;
  heading?: unknown;
  title?: unknown;
  intro?: unknown;
  summary?: unknown;
  ctaLabel?: unknown;
  cards?: Array<Record<string, unknown> & { _key?: string }>;
};

export function guidePlain(value: unknown): string {
  if (typeof value === 'string') return stegaClean(value).trim();
  if (!Array.isArray(value)) return '';
  const text = value
    .map((block) => {
      if (!block || typeof block !== 'object') return '';
      const children = (block as { children?: Array<{ text?: string }> }).children;
      if (!Array.isArray(children)) return '';
      return children.map((child) => child?.text || '').join('');
    })
    .filter(Boolean)
    .join('\n');
  return stegaClean(text).trim();
}

export function isAgentGuideBlock(block: GuideBlock | null | undefined): boolean {
  if (!block) return false;
  if (block._type === 'guideRegion') return true;
  if (block._type !== 'richTextHTMLCSS') return false;
  if (block._key === 'agent-guide-html') return true;
  return String(block.htmlContent || '').includes('agent-guide');
}

function matchHtml(html: string, pattern: RegExp): string {
  return html.match(pattern)?.[0]?.replace(/\s+/g, ' ').trim() || '';
}

export function readGuideMark(html: string, name: string): string {
  return html.match(new RegExp(`data-guide-${name}="([^"]*)"`))?.[1]?.trim() || '';
}

/** Remember a renamed label on the stored guide root, without dropping the rest of the HTML. */
export function writeGuideMark(html: string, name: string, value: string): string {
  const safe = value.replace(/"/g, '').trim();
  const attr = `data-guide-${name}="${safe}"`;
  const pattern = new RegExp(`data-guide-${name}="[^"]*"`);
  if (pattern.test(html)) return html.replace(pattern, attr);
  if (html.includes('class="agent-guide"')) {
    return html.replace('class="agent-guide"', `class="agent-guide" ${attr}`);
  }
  return html;
}

export function guideMeterPercent(label: string): number {
  const frac = label.match(/(\d+)\s*\/\s*(\d+)/);
  if (frac) {
    const total = Number(frac[2]);
    return total > 0 ? Math.min(100, Math.round((Number(frac[1]) / total) * 100)) : 0;
  }
  const pct = label.match(/(\d+)\s*%/);
  return pct ? Math.min(100, Number(pct[1])) : 0;
}

export function guideFace(block: GuideBlock | null | undefined): GuideFace | null {
  if (!isAgentGuideBlock(block) || !block) return null;
  const html = String(block.htmlContent || '');
  const cards = (block.cards || []).map((card, index) => {
    const number = String(index + 1).padStart(2, '0');
    return {
      key: String(card._key || `card-${number}`),
      tag: guidePlain(card.tag),
      title: guidePlain(card.title),
      description: guidePlain(card.description || card.desc),
      number,
      locked: index >= 3,
      freeBody: guidePlain(card.freeBody),
      paidBody: guidePlain(card.paidBody),
    };
  });
  const free = cards.filter((card) => !card.locked).length;
  return {
    eyebrow: guidePlain(block.eyebrow),
    heading: guidePlain(block.heading || block.title),
    intro: guidePlain(block.intro || block.summary),
    ctaLabel: guidePlain(block.ctaLabel),
    edition: readGuideMark(html, 'edition') || matchHtml(html, /BUYFORYOUS EDITION\s*\d+/i),
    bookName: readGuideMark(html, 'book') || (html.includes('避坑指南') ? '避坑指南' : ''),
    progressUnlock:
      readGuideMark(html, 'unlock') ||
      matchHtml(html, /解鎖進度:\s*\d+\s*\/\s*\d+/) ||
      `解鎖進度: ${free}/${cards.length || 12}`,
    progressAction:
      readGuideMark(html, 'action') ||
      matchHtml(html, /行動完成度:\s*\d+\s*%(?:\s*·\s*\d+\s*\/\s*\d+)?/) ||
      '行動完成度: 0%',
    wallCopy: readGuideMark(html, 'wall'),
    singleUnlockLabel: readGuideMark(html, 'single'),
    cards,
  };
}

/** Keep the stored HTML in step when a visible string changes. Short tokens are left alone. */
export function replaceGuideCopy(html: string, from: string, to: string): string {
  const prev = from.trim();
  const next = to.trim();
  if (!html || prev.length < 4 || prev === next || !html.includes(prev)) return html;
  return html.split(prev).join(next);
}
