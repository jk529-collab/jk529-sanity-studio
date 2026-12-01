import {stegaClean} from '@sanity/client/stega'

/**
 * 畫布積木的「標題層級」設定（欄位 `headingLevel`），呈現方式比照文字積木的「文字結構」。
 * - 留空：沿用積木的預設層級（右欄顯示「預設層級 Hn」）。
 * - 'h2'–'h6'：輸出的 HTML 標籤層級（SEO／無障礙大綱）。只能選比預設更低的層級；不提供 H1（避免誤設）。
 * - 'paragraph'（段落；舊值 'none' 視同段落）：輸出一般文字，不進入標題大綱。
 * - 'list' / 'quote' / 'importantQuote'：清單／引文／重要引文。
 * 外觀一律由 `canvas-heading-as-h{預設層級}` class 決定，改層級不會改變字級或樣式。
 *
 * 文字積木（textBlock／canvasText）不使用這個欄位：它們自己的「文字結構」就是層級。
 */
export const HEADING_LEVEL_VALUES = [
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'paragraph', 'none', 'list', 'quote', 'importantQuote',
] as const;
export type HeadingLevelValue = (typeof HEADING_LEVEL_VALUES)[number];
export type HeadingTag = 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'div';
export type HeadingElement = {
  tag: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'p' | 'div' | 'blockquote' | 'ul';
  /** 'list' 時外層 ul 內要包一個 li。 */
  kind: 'heading' | 'paragraph' | 'list' | 'quote' | 'importantQuote';
};

export function readHeadingLevel(value: unknown): HeadingLevelValue | undefined {
  const raw = stegaClean(typeof value === 'string' ? value : '').trim();
  return (HEADING_LEVEL_VALUES as readonly string[]).includes(raw) ? (raw as HeadingLevelValue) : undefined;
}

function headingNumber(value: HeadingLevelValue | undefined): number {
  return value ? Number(/^h([1-6])$/.exec(value)?.[1] ?? 0) : 0;
}

function clampLevel(level: number): number {
  return Math.min(6, Math.max(1, Math.round(level) || 1));
}

/** 設定是否為「非標題」（段落、清單、引文…）。 */
export function isNonHeadingLevel(setting: unknown): boolean {
  const value = readHeadingLevel(setting);
  return Boolean(value) && !headingNumber(value);
}

/** 依設定決定輸出元素；`allowH1: false`（H1 由頁面模板輸出）時把 H1 降為 H2。 */
export function headingElementFor(
  setting: unknown,
  fallback: number,
  options?: {allowH1?: boolean; inlineContent?: boolean},
): HeadingElement {
  const value = readHeadingLevel(setting);
  if (value === 'list') return {tag: 'ul', kind: 'list'};
  if (value === 'quote') return {tag: 'blockquote', kind: 'quote'};
  if (value === 'importantQuote') return {tag: 'blockquote', kind: 'importantQuote'};
  if (value === 'paragraph' || value === 'none') return {tag: options?.inlineContent ? 'p' : 'div', kind: 'paragraph'};
  const level = headingNumber(value) || clampLevel(fallback);
  if (level === 1 && options?.allowH1 === false) return {tag: 'h2', kind: 'heading'};
  return {tag: `h${clampLevel(level)}` as HeadingElement['tag'], kind: 'heading'};
}

/** 只要標題標籤（非標題一律 div）；給沒有清單／引文的地方用。 */
export function headingTagFor(setting: unknown, fallback: number, options?: {allowH1?: boolean}): HeadingTag {
  const element = headingElementFor(setting, fallback, options);
  return element.kind === 'heading' ? (element.tag as HeadingTag) : 'div';
}

/** 外觀 class：永遠跟著原本（預設）層級，與輸出標籤無關。 */
export function headingVisualClass(fallback: number): string {
  return `canvas-heading-as-h${clampLevel(fallback)}`;
}

/**
 * 積木內子標題（卡片標題等）跟著積木標題走：積木設為 Hn 時子標題為 H(n+1)；
 * 未設定或設為非標題時，子標題沿用原本層級。
 */
export function childHeadingLevel(setting: unknown): HeadingLevelValue | undefined {
  const level = headingNumber(readHeadingLevel(setting));
  if (!level) return undefined;
  return `h${clampLevel(level + 1)}` as HeadingLevelValue;
}

/**
 * 富文字（Portable Text）內多個標題：以文中最高的標題為基準整體平移到設定層級，
 * 保留文內的相對層級；設為非標題時全部輸出為一般文字。
 */
export function portableHeadingPlan(
  setting: unknown,
  authoredLevels: number[],
): ((authored: number) => HeadingTag) | undefined {
  const value = readHeadingLevel(setting);
  if (!value || !authoredLevels.length) return undefined;
  const level = headingNumber(value);
  if (!level) return () => 'div';
  const top = Math.min(...authoredLevels);
  const offset = level - top;
  return (authored) => `h${clampLevel(authored + offset)}` as HeadingTag;
}

/** 大綱（目錄）用：設定後的實際層級；0 = 非標題。未設定回傳原層級。 */
export function outlineLevel(setting: unknown, fallback: number): number {
  const value = readHeadingLevel(setting);
  if (!value) return fallback;
  return headingNumber(value);
}

/**
 * 有標題、提供「標題層級」設定的畫布積木（Studio 欄位與畫布右欄共用）。
 * 文字積木（textBlock／canvasText）與首屏（sectionHero／heroSection）不在內：
 * 它們在畫布上已有自己的「文字結構／標題結構」選單，不重複設定。
 */
export const HEADING_LEVEL_BLOCK_TYPES: ReadonlySet<string> = new Set([
  'sectionRichText', 'richTextSection',
  'canvasProse', 'richTextHTMLCSS', 'imageSection', 'inlineImage', 'callToActionSection',
  'productCalloutSection', 'sectionFaq', 'sectionFeatureGrid', 'sectionStats', 'sectionSteps',
  'sectionLeadCapture', 'formBlock', 'sectionTestimonials', 'sectionTwoColumn', 'sectionGridLayout',
  'designBlock', 'canvasTagGroup', 'canvasProofCards', 'lifeProposals', 'lifeProposal', 'lifeStories',
  'lifeDecisionGuide', 'lifeCandidates', 'productScenes', 'productReviews',
  'orthomolHero', 'orthomolProduct', 'orthomolBenefits', 'orthomolStories', 'orthomolTraits', 'orthomolFaq',
]);

/** 內容是整段富文字的積木：只提供段落與標題層級（清單／引文對整段富文字沒有意義）。 */
const PORTABLE_HEADING_TYPES: ReadonlySet<string> = new Set([
  'sectionRichText', 'richTextSection', 'canvasProse', 'richTextHTMLCSS',
]);

/** 主標題預設為 H1 的積木（頁面主視覺）。 */
const H1_DEFAULT_TYPES: ReadonlySet<string> = new Set(['orthomolHero']);

/** 積木未設定時的預設層級（右欄「預設層級 Hn」與選項範圍的依據）。 */
export function defaultHeadingLevel(block: {_type?: unknown} | null | undefined): number {
  return H1_DEFAULT_TYPES.has(String(block?._type || '')) ? 1 : 2;
}

export type HeadingLevelOption = {title: string; value: HeadingLevelValue};

const STRUCTURE_OPTIONS: HeadingLevelOption[] = [
  {title: '清單', value: 'list'},
  {title: '引文', value: 'quote'},
  {title: '重要引文', value: 'importantQuote'},
];

/**
 * 右欄下拉選項（比照文字積木）：段落、比預設低的層級（不含 H1、不含預設層級本身）、清單、引文、重要引文。
 * 例：預設 H2 → 段落、H3、H4、H5、H6、清單、引文、重要引文。
 */
export function headingLevelOptionsFor(blockType: string, defaultLevel: number): HeadingLevelOption[] {
  const levels: HeadingLevelOption[] = [];
  for (let level = Math.max(2, clampLevel(defaultLevel) + 1); level <= 6; level += 1) {
    levels.push({title: `H${level}`, value: `h${level}` as HeadingLevelValue});
  }
  return [
    {title: '段落', value: 'paragraph'},
    ...levels,
    ...(PORTABLE_HEADING_TYPES.has(blockType) ? [] : STRUCTURE_OPTIONS),
  ];
}

/** 目前值的顯示名稱（例如舊資料的 H1 或 'none'）。 */
export function headingLevelLabel(value: HeadingLevelValue): string {
  if (value === 'paragraph' || value === 'none') return '段落';
  const level = headingNumber(value);
  if (level) return `H${level}`;
  return STRUCTURE_OPTIONS.find((option) => option.value === value)?.title || value;
}

/** Studio 表單欄位的完整選項（不含 H1）。 */
export const HEADING_LEVEL_FIELD_OPTIONS: ReadonlyArray<HeadingLevelOption> = [
  {title: '段落', value: 'paragraph'},
  {title: 'H2', value: 'h2'},
  {title: 'H3', value: 'h3'},
  {title: 'H4', value: 'h4'},
  {title: 'H5', value: 'h5'},
  {title: 'H6', value: 'h6'},
  ...STRUCTURE_OPTIONS,
];
