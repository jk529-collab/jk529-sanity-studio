/**
 * 線條圖示（首頁「五大生活提案」等積木用）。
 * 前台（Astro set:html）與 Studio 畫布（React）共用同一份 SVG，選了什麼兩邊就長一樣。
 * 只放固定圖形，不放文案；顏色跟著 currentColor，線寬可由 CSS --line-icon-stroke 調。
 */

export type LineIconKey =
  | 'bowl'
  | 'wine'
  | 'cup'
  | 'tent'
  | 'chair'
  | 'drawer'
  | 'basket'
  | 'hanger'
  | 'key'
  | 'home'
  | 'capsule'
  | 'bottle'
  | 'leaf'
  | 'broom'
  | 'sparkle'
  | 'book'

export type LineIconDef = { key: LineIconKey; label: string; body: string }

export const LINE_ICONS: LineIconDef[] = [
  { key: 'bowl', label: '碗・餐桌', body: '<path d="M3 11.5h18a9 9 0 0 1-18 0z"/><path d="M8.5 20.5h7"/><path d="M9.5 8c0-1.6 1.2-2 1.2-3.6M13.5 8c0-1.6 1.2-2 1.2-3.6"/>' },
  { key: 'wine', label: '酒杯', body: '<path d="M7.2 3h9.6l-.5 5.4a4.3 4.3 0 0 1-8.6 0z"/><path d="M7.5 6.8h9"/><path d="M12 12.8V20.5"/><path d="M8.5 20.5h7"/>' },
  { key: 'cup', label: '杯子', body: '<path d="M4 8.5h12v5.5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M16 10.5h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8 3.5c0 1.3-1 1.4-1 2.7M12 3.5c0 1.3-1 1.4-1 2.7"/>' },
  { key: 'tent', label: '帳篷・露營', body: '<path d="M2.5 20 12 4l9.5 16z"/><path d="M12 11.5 8.8 20M12 11.5l3.2 8.5"/><path d="M1.5 20h21"/>' },
  { key: 'chair', label: '摺疊椅', body: '<path d="M7.5 4h9l-1 7.5h-7z"/><path d="M5.5 11.5h13"/><path d="M8 11.5 6 20.5M16 11.5l2 9M8.6 16.5h6.8"/>' },
  { key: 'drawer', label: '收納抽屜', body: '<rect x="4" y="3.5" width="16" height="17" rx="1.2"/><path d="M4 12h16"/><path d="M10 7.8h4M10 16.2h4"/>' },
  { key: 'basket', label: '收納籃', body: '<path d="M3 10h18l-2.2 10.5H5.2z"/><path d="M7.5 10 11 4M16.5 10 13 4"/><path d="M9 13.5v4M12 13.5v4M15 13.5v4"/>' },
  { key: 'hanger', label: '衣架', body: '<path d="M10 5.5a2 2 0 1 1 2 2v1.3"/><path d="M12 8.8 3.4 15.3a1 1 0 0 0 .6 1.8h16a1 1 0 0 0 .6-1.8L12 8.8"/>' },
  { key: 'key', label: '鑰匙・玄關', body: '<circle cx="8" cy="15.5" r="4"/><path d="m10.9 12.6 8.6-8.6"/><path d="m16.6 6.9 2.4 2.4M14.2 9.3l1.8 1.8"/>' },
  { key: 'home', label: '家', body: '<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5h4v5"/>' },
  { key: 'capsule', label: '膠囊・保健', body: '<g transform="rotate(-38 12 12)"><rect x="3" y="8.5" width="18" height="7" rx="3.5"/><path d="M12 8.5v7"/></g>' },
  { key: 'bottle', label: '保健瓶', body: '<path d="M9 3h6v3H9z"/><path d="M8 6h8a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z"/><path d="M7 11h10v5H7z"/>' },
  { key: 'leaf', label: '葉子・環境', body: '<path d="M20 4C11 4 5 8.5 5 15.5c0 2 .6 3.4 1.3 4.5C13.8 20 20 14.7 20 4z"/><path d="M4 21c3-4.5 6.5-8 10.5-10.5"/>' },
  { key: 'broom', label: '掃帚・清潔', body: '<path d="M15.5 2.5 12.2 11"/><path d="M8 11h8.4l1.6 9.5H6.4z"/><path d="M9.6 15l-.6 5.5M12.2 15v5.5M14.8 15l.6 5.5"/>' },
  { key: 'sparkle', label: '光亮・清潔', body: '<path d="M11 3c.8 4.6 2.4 6.2 7 7-4.6.8-6.2 2.4-7 7-.8-4.6-2.4-6.2-7-7 4.6-.8 6.2-2.4 7-7z"/><path d="M18.5 15c.3 1.7.9 2.3 2.5 2.5-1.6.3-2.2.9-2.5 2.5-.3-1.6-.9-2.2-2.5-2.5 1.6-.2 2.2-.8 2.5-2.5z"/>' },
  { key: 'book', label: '書・指南', body: '<path d="M3.5 5.5c2.7-1 5.8-1 8.5.6 2.7-1.6 5.8-1.6 8.5-.6V19c-2.7-1-5.8-1-8.5.6-2.7-1.6-5.8-1.6-8.5-.6z"/><path d="M12 6.1v13.5"/>' },
]

const BY_KEY = new Map(LINE_ICONS.map((icon) => [icon.key, icon]))

/** 選單特別值：不用線條圖示，改顯示舊的 Emoji（icon 欄位）。 */
export const LINE_ICON_EMOJI = 'emoji'

/**
 * 沒選過圖示時的預設：依提案 ID（首頁五大提案的 id）挑一個。
 * 這是「沒設定時長什麼樣」的樣式預設，管理員在畫布或右欄選了就以選的為準。
 */
const DEFAULT_BY_PROPOSAL_ID: Record<string, LineIconKey> = {
  table: 'bowl',
  gourmet: 'bowl',
  camping: 'tent',
  outdoor: 'tent',
  organize: 'drawer',
  storage: 'drawer',
  wellness: 'capsule',
  health: 'capsule',
  lifestyle: 'leaf',
}

export function isLineIconKey(value: unknown): value is LineIconKey {
  return typeof value === 'string' && BY_KEY.has(value as LineIconKey)
}

/** 回傳要畫的圖示 key；選了 Emoji 或沒有對應預設時回 null（呼叫端改顯示 emoji）。 */
export function resolveLineIcon(lineIcon: unknown, proposalId: unknown): LineIconKey | null {
  const chosen = typeof lineIcon === 'string' ? lineIcon.trim() : ''
  if (chosen === LINE_ICON_EMOJI) return null
  if (isLineIconKey(chosen)) return chosen
  const id = typeof proposalId === 'string' ? proposalId.trim().toLowerCase() : ''
  return DEFAULT_BY_PROPOSAL_ID[id] ?? null
}

export function lineIconSvg(key: LineIconKey, className = 'line-icon'): string {
  const icon = BY_KEY.get(key)
  if (!icon) return ''
  return `<svg class="${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${icon.body}</svg>`
}

export function lineIconLabel(key: LineIconKey): string {
  return BY_KEY.get(key)?.label ?? key
}

/** Sanity schema options.list 用 */
export const LINE_ICON_OPTIONS = [
  ...LINE_ICONS.map((icon) => ({ title: icon.label, value: icon.key })),
  { title: '不用線條圖示（顯示 Emoji）', value: LINE_ICON_EMOJI },
]
