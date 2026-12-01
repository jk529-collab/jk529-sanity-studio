/** Shared text/background appearance for Studio + frontend. */

/**
 * Real type scale (px tokens). Covers caption → body → H2/H1/display.
 * Legacy s/m/l/xl still resolve when reading old documents.
 */
export const FONT_SIZE_OPTIONS = [
  { title: '12 · 註解／小標', value: '12' },
  { title: '14 · 輔助說明', value: '14' },
  { title: '16 · 內文', value: '16' },
  { title: '18 · 導語／加強內文', value: '18' },
  { title: '20 · 小標題', value: '20' },
  { title: '24 · 標題（H3）', value: '24' },
  { title: '28 · 標題（H2）', value: '28' },
  { title: '32 · 大標題', value: '32' },
  { title: '36 · 主標（H1）', value: '36' },
  { title: '48 · 展示標題', value: '48' },
  { title: '64 · 超大展示', value: '64' },
  { title: '80 · 海報級', value: '80' },
  { title: '100 · 最大', value: '100' },
] as const;

export type FontSizeToken = (typeof FONT_SIZE_OPTIONS)[number]['value'];

/** Legacy Studio tokens → px (kept for published content). */
const LEGACY_FONT_SIZE: Record<string, FontSizeToken> = {
  s: '14',
  m: '16',
  l: '20',
  xl: '24',
};

export const FONT_SIZE_CSS: Record<FontSizeToken, string> = {
  '12': '12px',
  '14': '14px',
  '16': '16px',
  '18': '18px',
  '20': '20px',
  '24': '24px',
  '28': '28px',
  '32': '32px',
  '36': '36px',
  '48': '48px',
  '64': '64px',
  '80': '80px',
  '100': '100px',
};

export function normalizeFontSizeToken(value: unknown): FontSizeToken | null {
  if (typeof value !== 'string') return null;
  if (value in FONT_SIZE_CSS) return value as FontSizeToken;
  return LEGACY_FONT_SIZE[value] ?? null;
}

export const MAX_WIDTH_OPTIONS = [
  { title: 'Narrow（600px · 精簡內文）', value: 'narrow' },
  { title: 'Medium（800px · 標準閱讀寬度）', value: 'medium' },
  { title: 'Large（1000px）', value: 'large' },
  { title: 'Full（全寬）', value: 'full' },
] as const;

export type MaxWidthToken = (typeof MAX_WIDTH_OPTIONS)[number]['value'];

export const MAX_WIDTH_CSS: Record<MaxWidthToken, string> = {
  narrow: '600px',
  medium: '800px',
  large: '1000px',
  full: '100%',
};

/** Gutenberg 風格：內容寬／寬幅寬（px） */
/** 畫布積木預設內容寬（置中）；右欄「個別內容寬度」可改。 */
export const CONTENT_WIDTH_DEFAULT = 1140;
export const WIDE_WIDTH_DEFAULT = 1400;
export const CONTENT_WIDTH_MIN = 640;
export const CONTENT_WIDTH_MAX = 1920;

export const LAYOUT_WIDTH_OPTIONS = [
  { title: '內容寬（Content）', value: 'content' },
  { title: '寬幅（Wide）', value: 'wide' },
  { title: '全寬（Full）', value: 'full' },
] as const;

export type LayoutWidthToken = (typeof LAYOUT_WIDTH_OPTIONS)[number]['value'];

export function isLayoutWidthToken(value: unknown): value is LayoutWidthToken {
  return value === 'content' || value === 'wide' || value === 'full';
}

export function clampWidthPx(value: unknown, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(CONTENT_WIDTH_MAX, Math.max(CONTENT_WIDTH_MIN, Math.round(n)));
}

/**
 * 工具列「對齊」→ 限寬盒子／圖片的水平 margin。
 * display:block 的圖不受 text-align 影響，必須用 margin 推左右。
 */
export function alignHorizontalMargins(textAlign: unknown): {marginLeft: string; marginRight: string} {
  const align = String(textAlign || 'left').toLowerCase().trim();
  if (align === 'center') return {marginLeft: 'auto', marginRight: 'auto'};
  if (align === 'right' || align === 'end') return {marginLeft: 'auto', marginRight: '0'};
  return {marginLeft: '0', marginRight: 'auto'};
}

export function alignMarginInline(textAlign: unknown): string {
  const align = String(textAlign || 'left').toLowerCase().trim();
  if (align === 'center') return 'auto';
  if (align === 'right' || align === 'end') return 'auto 0';
  return '0 auto';
}

export function alignMarginsInline(textAlign: unknown): string {
  const m = alignHorizontalMargins(textAlign);
  return `margin-left:${m.marginLeft};margin-right:${m.marginRight}`;
}

/**
 * 積木個別版面寬（跟著頁面＝回傳空，不覆蓋）。
 * 已設定 layoutWidth／maxWidth=full 才輸出實際 width／maxWidth，給畫布＋前台共用。
 * 內容寬／寬幅一律 margin-inline:auto 置中；文字左右對齊用 text-align，不要用外殼 margin 把整塊推歪。
 * （第二參數保留相容；圖檔對齊請用 alignHorizontalMargins／sizeToken，勿覆寫版寬外殼。）
 */
export function appearanceLayoutBoxStyle(
  value: unknown,
  _textAlign?: unknown,
): {width: string; maxWidth: string; marginInline: string; boxSizing: 'border-box'} | null {
  const appearance = readAppearance(value);
  if (!appearance) return null;
  const layoutWidth = isLayoutWidthToken(appearance.layoutWidth) ? appearance.layoutWidth : null;
  const maxFull = appearance.maxWidth === 'full';
  if (!layoutWidth && !maxFull && appearance.contentWidth == null && appearance.wideWidth == null) {
    return null;
  }
  const marginInline = 'auto';
  if (layoutWidth === 'full' || maxFull) {
    return {width: '100%', maxWidth: 'none', marginInline, boxSizing: 'border-box'};
  }
  if (layoutWidth === 'wide') {
    const px = clampWidthPx(appearance.wideWidth, WIDE_WIDTH_DEFAULT);
    return {
      width: `min(calc(100% - 2 * var(--bfy-gutter, 32px)), ${px}px)`,
      maxWidth: `${px}px`,
      marginInline,
      boxSizing: 'border-box',
    };
  }
  const px = clampWidthPx(appearance.contentWidth, CONTENT_WIDTH_DEFAULT);
  return {
    width: `min(calc(100% - 2 * var(--bfy-gutter, 32px)), ${px}px)`,
    maxWidth: `${px}px`,
    marginInline,
    boxSizing: 'border-box',
  };
}

export function appearanceLayoutBoxInline(value: unknown, textAlign?: unknown): string {
  const box = appearanceLayoutBoxStyle(value, textAlign);
  if (!box) return '';
  return `width:${box.width};max-width:${box.maxWidth};margin-inline:${box.marginInline};box-sizing:${box.boxSizing}`;
}

/** 頁面總寬。未設定維持前台預設；0 代表全寬。 */
export function pageContentWidthStyle(value: unknown): string | undefined {
  if (value == null || value === '') return undefined;
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return undefined;
  if (n <= 0) return '--page-content-width:100%';
  return `--page-content-width:${clampWidthPx(n, CONTENT_WIDTH_DEFAULT)}px`;
}

/** 頁面覆寫 ?? 全站設定 ?? CONTENT_WIDTH_DEFAULT → CSS 長度（0 以下 = 全寬） */
export function resolveContentWidthCss(pageValue: unknown, siteValue: unknown): string {
  for (const value of [pageValue, siteValue]) {
    if (value == null || value === '') continue;
    const n = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(n)) continue;
    if (n <= 0) return '100%';
    return `${clampWidthPx(n, CONTENT_WIDTH_DEFAULT)}px`;
  }
  return `${CONTENT_WIDTH_DEFAULT}px`;
}

export const LINE_HEIGHT_OPTIONS = [
  { title: 'Tight（1.25）', value: 'tight' },
  { title: 'Normal（1.55）', value: 'normal' },
  { title: 'Relaxed（1.9）', value: 'relaxed' },
] as const;

export type LineHeightToken = (typeof LINE_HEIGHT_OPTIONS)[number]['value'];

export const LINE_HEIGHT_CSS: Record<LineHeightToken, string> = {
  tight: '1.25',
  normal: '1.55',
  relaxed: '1.9',
};

/** Brand + common swatches only（選色卡；不要色盤／RGB）. */
export const BRAND_COLOR_SWATCHES = [
  '#000000',
  '#FFFFFF',
  '#1A3C34',
  '#152820',
  '#E86A33',
  '#8C4A2F',
  '#4FC3F7',
  '#FFFBF5',
  '#374151',
  '#6B7280',
  '#EF4444',
  '#F97316',
  '#EAB308',
  '#22C55E',
  '#14B8A6',
  '#3B82F6',
  '#8B5CF6',
  '#EC4899',
  '#F5F0E6',
  '#1E293B',
];

export function isFontSizeToken(value: unknown): value is FontSizeToken {
  return normalizeFontSizeToken(value) != null;
}

export function isMaxWidthToken(value: unknown): value is MaxWidthToken {
  return value === 'narrow' || value === 'medium' || value === 'large' || value === 'full';
}

export function isLineHeightToken(value: unknown): value is LineHeightToken {
  return value === 'tight' || value === 'normal' || value === 'relaxed';
}

export function safeHex(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const hex = value.trim();
  return /^#[0-9A-Fa-f]{3,8}$/.test(hex) ? hex : null;
}

export function colorHex(value: unknown): string | null {
  if (typeof value === 'string') return safeHex(value);
  if (!value || typeof value !== 'object') return null;
  const record = value as { hex?: unknown; value?: unknown };
  return safeHex(record.hex) ?? colorHex(record.value);
}

/** Minimal Sanity `color` object so sidebar pickers stay compatible with @sanity/color-input. */
export function hexToColorValue(hex: string): { _type: 'color'; hex: string; alpha: number } {
  return { _type: 'color', hex: safeHex(hex) ?? '#000000', alpha: 1 };
}

export const APPEARANCE_DOM_CLASSES = [
  'has-block-appearance',
  'has-block-bg',
  'has-block-color',
  'has-block-size-s',
  'has-block-size-m',
  'has-block-size-l',
  'has-block-size-xl',
  'has-block-size-12',
  'has-block-size-14',
  'has-block-size-16',
  'has-block-size-18',
  'has-block-size-20',
  'has-block-size-24',
  'has-block-size-28',
  'has-block-size-32',
  'has-block-size-36',
  'has-block-size-48',
  'has-max-width-narrow',
  'has-max-width-medium',
  'has-max-width-large',
  'has-max-width-full',
  'has-line-height-tight',
  'has-line-height-normal',
  'has-line-height-relaxed',
] as const;

export const APPEARANCE_CSS_VARS = [
  '--block-color',
  '--block-bg',
  '--block-size',
  '--max-width',
  '--line-height',
] as const;

export type AppearanceTone = 'default' | 'info' | 'success' | 'warning' | 'error';

export const APPEARANCE_TONE_OPTIONS = [
  { title: '預設', value: 'default' },
  { title: '提示 Info', value: 'info' },
  { title: '成功 Success', value: 'success' },
  { title: '警告 Warning', value: 'warning' },
  { title: '錯誤 Error', value: 'error' },
] as const;

const TONE_COLORS: Record<Exclude<AppearanceTone, 'default'>, { text: string; background: string }> = {
  info: { text: '#075985', background: '#e0f2fe' },
  success: { text: '#166534', background: '#dcfce7' },
  warning: { text: '#92400e', background: '#fef3c7' },
  error: { text: '#991b1b', background: '#fee2e2' },
};

type AppearanceValue = {
  textColor?: unknown
  fontSize?: unknown
  backgroundColor?: unknown
  maxWidth?: unknown
  layoutWidth?: unknown
  contentWidth?: unknown
  wideWidth?: unknown
  lineHeight?: unknown
  letterSpacing?: unknown
  padding?: unknown
  margin?: unknown
  paddingTop?: unknown
  paddingRight?: unknown
  paddingBottom?: unknown
  paddingLeft?: unknown
  marginTop?: unknown
  marginRight?: unknown
  marginBottom?: unknown
  marginLeft?: unknown
  tone?: unknown
}

function cssLength(value: unknown): string | null {
  if (typeof value === 'number' && Number.isFinite(value)) return `${value}px`;
  if (typeof value === 'string' && /^-?\d+(?:\.\d+)?(?:px|rem|em|%)$/.test(value.trim())) return value.trim();
  return null;
}

function toneColors(value: unknown): { text: string; background: string } | null {
  if (typeof value !== 'string' || value === 'default') return null;
  return value in TONE_COLORS ? TONE_COLORS[value as Exclude<AppearanceTone, 'default'>] : null;
}

export function readAppearance(value: unknown): AppearanceValue | null {
  if (!value || typeof value !== 'object') return null;
  return value as AppearanceValue;
}

export function appearanceInlineStyle(value: unknown): string {
  const appearance = readAppearance(value);
  if (!appearance) return '';
  const parts: string[] = [];
  const tone = toneColors(appearance.tone);
  const text = colorHex(appearance.textColor) ?? tone?.text ?? null;
  const background = colorHex(appearance.backgroundColor) ?? tone?.background ?? null;
  const sizeToken = normalizeFontSizeToken(appearance.fontSize);
  const letterSpacing = cssLength(appearance.letterSpacing);
  const padding = cssLength(appearance.padding);
  const margin = cssLength(appearance.margin);
  const size = sizeToken ? FONT_SIZE_CSS[sizeToken] : null;
  const maxWidth = isMaxWidthToken(appearance.maxWidth) ? MAX_WIDTH_CSS[appearance.maxWidth] : null;
  const lineHeight = isLineHeightToken(appearance.lineHeight)
    ? LINE_HEIGHT_CSS[appearance.lineHeight]
    : null;
  const contentWidthPx = clampWidthPx(appearance.contentWidth, CONTENT_WIDTH_DEFAULT);
  const wideWidthPx = clampWidthPx(appearance.wideWidth, WIDE_WIDTH_DEFAULT);
  const layoutWidth = isLayoutWidthToken(appearance.layoutWidth) ? appearance.layoutWidth : null;
  const hasCustomLayout =
    appearance.contentWidth != null ||
    appearance.wideWidth != null ||
    layoutWidth != null;
  if (text) parts.push(`--block-color:${text}`);
  if (background) parts.push(`--block-bg:${background}`);
  if (size) parts.push(`--block-size:${size}`);
  if (maxWidth) parts.push(`--max-width:${maxWidth}`);
  if (lineHeight) parts.push(`--line-height:${lineHeight}`);
  if (letterSpacing) parts.push(`letter-spacing:${letterSpacing}`);
  const padTop = cssLength(appearance.paddingTop);
  const padRight = cssLength(appearance.paddingRight);
  const padBottom = cssLength(appearance.paddingBottom);
  const padLeft = cssLength(appearance.paddingLeft);
  const hasPadSides = padTop || padRight || padBottom || padLeft;
  if (hasPadSides) {
    if (padTop) parts.push(`padding-top:${padTop}`);
    if (padRight) parts.push(`padding-right:${padRight}`);
    if (padBottom) parts.push(`padding-bottom:${padBottom}`);
    if (padLeft) parts.push(`padding-left:${padLeft}`);
  } else if (padding) {
    parts.push(`padding:${padding}`);
  }
  const marTop = cssLength(appearance.marginTop);
  const marRight = cssLength(appearance.marginRight);
  const marBottom = cssLength(appearance.marginBottom);
  const marLeft = cssLength(appearance.marginLeft);
  const hasMarSides = marTop || marRight || marBottom || marLeft;
  if (hasMarSides) {
    if (marTop) parts.push(`margin-top:${marTop}`);
    if (marRight) parts.push(`margin-right:${marRight}`);
    if (marBottom) parts.push(`margin-bottom:${marBottom}`);
    if (marLeft) parts.push(`margin-left:${marLeft}`);
  } else if (margin) {
    parts.push(`margin:${margin}`);
  }
  if (hasCustomLayout) {
    parts.push(`--content-width:${contentWidthPx}px`);
    parts.push(`--wide-width:${wideWidthPx}px`);
    if (layoutWidth === 'full') {
      parts.push('--layout-width:100%');
      parts.push('--max-width:100%');
    } else if (layoutWidth === 'wide') {
      parts.push(`--layout-width:${wideWidthPx}px`);
      parts.push(`--max-width:${wideWidthPx}px`);
    } else {
      parts.push(`--layout-width:${contentWidthPx}px`);
      parts.push(`--max-width:${contentWidthPx}px`);
    }
  }
  return parts.join(';');
}

export function appearanceSizeToken(value: unknown): FontSizeToken | '' {
  const appearance = readAppearance(value);
  return appearance ? normalizeFontSizeToken(appearance.fontSize) ?? '' : '';
}

export function appearanceClassName(value: unknown, options?: { paddedBg?: boolean }): string {
  const appearance = readAppearance(value);
  if (!appearance) return '';
  const classes = ['has-block-appearance'];
  if ((colorHex(appearance.backgroundColor) || toneColors(appearance.tone)) && options?.paddedBg !== false) classes.push('has-block-bg');
  if (colorHex(appearance.textColor)) classes.push('has-block-color');
  const sizeToken = normalizeFontSizeToken(appearance.fontSize);
  if (sizeToken) classes.push(`has-block-size-${sizeToken}`);
  if (isMaxWidthToken(appearance.maxWidth)) classes.push(`has-max-width-${appearance.maxWidth}`);
  if (isLayoutWidthToken(appearance.layoutWidth)) classes.push(`has-layout-width-${appearance.layoutWidth}`);
  else if (appearance.contentWidth != null || appearance.wideWidth != null) {
    classes.push('has-layout-width-content');
  }
  if (isLineHeightToken(appearance.lineHeight)) classes.push(`has-line-height-${appearance.lineHeight}`);
  return classes.join(' ');
}
