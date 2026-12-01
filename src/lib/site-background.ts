/**
 * 全站頁面底色。優先序：全站設定「頁面底色」> 這裡的預設值。
 * 前台輸出成 CSS 變數 --bfy-page-bg（FontLinks），畫布編輯器的紙面也讀同一個值。
 */
export const DEFAULT_SITE_BACKGROUND = '#fffbf5'

/** 接受 Sanity color 物件（{hex}）或 #rgb／#rrggbb 字串；其餘回傳預設值。 */
export function normalizeSiteBackground(value: unknown): string {
  const raw =
    typeof value === 'string'
      ? value
      : value && typeof value === 'object' && typeof (value as {hex?: unknown}).hex === 'string'
        ? (value as {hex: string}).hex
        : ''
  const hex = raw.trim()
  return /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(hex) ? hex.toLowerCase() : DEFAULT_SITE_BACKGROUND
}

/** 全站 CSS 變數宣告（給 <style> 使用）。 */
export function siteBackgroundCssVar(color: string): string {
  return `--bfy-page-bg:${normalizeSiteBackground(color)}`
}
