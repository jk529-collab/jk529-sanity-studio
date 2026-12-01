/**
 * 文字積木「文字結構」對應的預設字級（px）。
 * 優先序：積木手動字級（displayStyle.fontSize）> 全站設定「文字結構字級」> 這裡的預設值。
 * 段落／引文／清單沿用一般內文字級；H1 維持原本的標題字級（不在此表）。
 */
export const TEXT_STRUCTURE_SIZE_LEVELS = ['h2', 'h3', 'h4', 'h5', 'h6'] as const
export type TextStructureSizeLevel = (typeof TEXT_STRUCTURE_SIZE_LEVELS)[number]
export type TextStructureSizes = Record<TextStructureSizeLevel, number>

export const DEFAULT_TEXT_STRUCTURE_SIZES: TextStructureSizes = {h2: 28, h3: 24, h4: 22, h5: 18, h6: 14}

export function isTextStructureSizeLevel(value: unknown): value is TextStructureSizeLevel {
  return typeof value === 'string' && (TEXT_STRUCTURE_SIZE_LEVELS as readonly string[]).includes(value)
}

/** 合併全站設定覆寫值（只接受 8–120 的數字）。 */
export function normalizeTextStructureSizes(value: unknown): TextStructureSizes {
  const out: TextStructureSizes = {...DEFAULT_TEXT_STRUCTURE_SIZES}
  if (!value || typeof value !== 'object') return out
  const record = value as Record<string, unknown>
  for (const level of TEXT_STRUCTURE_SIZE_LEVELS) {
    const n = Number(record[level])
    if (Number.isFinite(n) && n >= 8 && n <= 120) out[level] = Math.round(n)
  }
  return out
}

/** 某結構的預設字級；沒有對應（段落／引文／清單／H1）回傳 undefined，表示沿用一般字級。 */
export function textStructureDefaultSize(structure: unknown, sizes: TextStructureSizes = DEFAULT_TEXT_STRUCTURE_SIZES): number | undefined {
  return isTextStructureSizeLevel(structure) ? sizes[structure] : undefined
}

/** 全站 CSS 變數宣告（給 <style> 使用）：--bfy-structure-h2 … h6。 */
export function textStructureSizeCssVars(sizes: TextStructureSizes): string {
  return TEXT_STRUCTURE_SIZE_LEVELS.map((level) => `--bfy-structure-${level}:${sizes[level]}px`).join(';')
}
