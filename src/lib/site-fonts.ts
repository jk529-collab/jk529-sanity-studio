/**
 * 全站字型組合。Studio「全站設定 → 品牌與導覽 → 全站字型」選擇；留空＝noto（預設）。
 * 只載入網站實際用到的字重。Zen Maru Gothic 為日文字型，缺字（部分繁中漢字）由 Noto Sans TC 補上；
 * Google Fonts 以 unicode-range 分片，只會下載頁面實際用到的字。
 */
export const SITE_FONT_OPTIONS = [
  { title: '思源黑體＋思源宋體（預設）', value: 'noto' },
  { title: 'Zen Maru Gothic 圓體＋DM Sans（同 febi.com.tw）', value: 'zen-maru' },
] as const;

export type SiteFontKey = (typeof SITE_FONT_OPTIONS)[number]['value'];

export const DEFAULT_SITE_FONT: SiteFontKey = 'noto';

const GOOGLE_CSS: Record<SiteFontKey, string> = {
  noto:
    // 只載 2 種字重（400 內文、700 標題）：500→400、600→700 由瀏覽器就近對應，CJK 分片數減半。
    'https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;700&family=Noto+Serif+TC:wght@700&display=optional',
  // Zen Maru Gothic / Noto Sans TC 每個字重約 0.9MB 中文分片，只載 400＋700：500→400、600/800→700 由瀏覽器就近對應。
  // DM Sans 也只載 400＋700，全站每個字型都只有 2 種字重。
  'zen-maru':
    'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;700&family=Zen+Maru+Gothic:wght@400;700&family=Noto+Sans+TC:wght@400;700&display=optional',
};

export function normalizeSiteFont(value: unknown): SiteFontKey {
  return SITE_FONT_OPTIONS.some((o) => o.value === value) ? (value as SiteFontKey) : DEFAULT_SITE_FONT;
}

export function siteFontCssUrl(key: SiteFontKey): string {
  return GOOGLE_CSS[key];
}
