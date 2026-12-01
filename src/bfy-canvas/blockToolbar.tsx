/**
 * 積木浮動工具列（第一階段）
 *
 * - 樹狀工具：在 root／content／left／right／columns[].content／items[].blocks 之間定位、搬移、再製、刪除。
 * - 指令表 BLOCK_COMMANDS：同一張表驅動 ⋮ 選單、快捷鍵提示、以及 canvasKeyRef 的鍵盤綁定。
 * - 剪貼簿：模組變數 + sessionStorage（同一個 Studio 工作階段可跨頁貼上）。
 * - BlockToolbar／BlockMoreMenu：浮在選取積木上方，捲動時黏在畫布頂端（純 CSS，無 inline style）。
 */
import {createContext, useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ComponentType, type ReactNode, type RefObject} from 'react'
import {createPortal} from 'react-dom'
import {blockToolbarActions, type BlockToolbarActionId} from './buyforyousBlockRegistry'
import {TEXT_STRUCTURE_OPTIONS} from './text-structure'

/* ------------------------------------------------------------------ */
/* 樹狀工具                                                              */
/* ------------------------------------------------------------------ */

export type TreeBlock = {_key: string; _type: string; [field: string]: unknown}

/** 積木所在容器 — 用來決定「於前方／後方插入」要開哪一種插入目標。 */
export type BlockContainer =
  | {kind: 'root'}
  | {kind: 'column'; columnKey: string}
  | {kind: 'designColumn'; ownerKey: string; columnKey: string}
  | {kind: 'other'; ownerKey: string; field: 'content' | 'left' | 'right'}

/**
 * 插入位置（容器 + 索引）。畫布的插入選單、貼上、拖放、插入指示線共用同一種描述。
 * - root：主畫布
 * - column：雙欄結構（canvasColumns）的欄 columns[].content
 * - designColumn：多重欄位（multiColumn）的欄 items[].blocks
 * - field：內容區／左欄／右欄（積木本身的 content／left／right 陣列）
 */
export type InsertSpot =
  | {place: 'root'; index: number}
  | {place: 'column'; columnKey: string; index: number}
  | {place: 'designColumn'; blockKey: string; columnKey: string; index: number}
  | {place: 'field'; blockKey: string; field: 'content' | 'left' | 'right'; index: number}

/** 兩個插入位置是否指向同一個容器（不看索引） */
export function sameContainer(a: InsertSpot | null | undefined, b: InsertSpot | null | undefined) {
  if (!a || !b || a.place !== b.place) return false
  if (a.place === 'root') return true
  if (a.place === 'column') return a.columnKey === (b as typeof a).columnKey
  if (a.place === 'designColumn') return a.blockKey === (b as typeof a).blockKey && a.columnKey === (b as typeof a).columnKey
  return a.blockKey === (b as typeof a).blockKey && a.field === (b as typeof a).field
}

/** 積木位置 → 插入位置（offset 0 = 前方，1 = 後方） */
export function spotBeside(loc: BlockLocation, offset: 0 | 1): InsertSpot {
  const index = loc.index + offset
  const where = loc.container
  if (where.kind === 'root') return {place: 'root', index}
  if (where.kind === 'column') return {place: 'column', columnKey: where.columnKey, index}
  if (where.kind === 'designColumn') return {place: 'designColumn', blockKey: where.ownerKey, columnKey: where.columnKey, index}
  return {place: 'field', blockKey: where.ownerKey, field: where.field, index}
}

export type BlockLocation = {
  siblings: TreeBlock[]
  index: number
  container: BlockContainer
  /** 以新的兄弟陣列重建整棵樹 */
  write: (siblings: TreeBlock[]) => TreeBlock[]
}

function isBlockList(value: unknown): value is TreeBlock[] {
  return Array.isArray(value) && value.every((item) => item && typeof item === 'object')
}

function locateIn(
  list: TreeBlock[],
  key: string,
  container: BlockContainer,
  rebuild: (next: TreeBlock[]) => TreeBlock[],
  topKey: string | null,
): BlockLocation | null {
  const at = list.findIndex((block) => block && block._key === key)
  if (at >= 0) return {siblings: list, index: at, container, write: rebuild}
  for (let i = 0; i < list.length; i += 1) {
    const block = list[i]
    if (!block || typeof block !== 'object') continue
    const owner = topKey || block._key
    const replaceSelf = (nextBlock: TreeBlock) => rebuild(list.map((item, j) => (j === i ? nextBlock : item)))
    for (const field of ['content', 'left', 'right'] as const) {
      const child = block[field]
      if (!isBlockList(child)) continue
      const found = locateIn(child, key, {kind: 'other', ownerKey: block._key, field}, (next) => replaceSelf({...block, [field]: next}), owner)
      if (found) return found
    }
    if (Array.isArray(block.columns)) {
      const columns = block.columns as TreeBlock[]
      for (let c = 0; c < columns.length; c += 1) {
        const col = columns[c]
        if (!col || !isBlockList(col.content)) continue
        const found = locateIn(
          col.content,
          key,
          {kind: 'column', columnKey: col._key},
          (next) => replaceSelf({...block, columns: columns.map((entry, j) => (j === c ? {...col, content: next} : entry))}),
          owner,
        )
        if (found) return found
      }
    }
    if (Array.isArray(block.items)) {
      const items = block.items as TreeBlock[]
      for (let c = 0; c < items.length; c += 1) {
        const item = items[c]
        if (!item || typeof item !== 'object' || !isBlockList(item.blocks)) continue
        const found = locateIn(
          item.blocks,
          key,
          {kind: 'designColumn', ownerKey: block._key, columnKey: item._key},
          (next) => replaceSelf({...block, items: items.map((entry, j) => (j === c ? {...item, blocks: next} : entry))}),
          owner,
        )
        if (found) return found
      }
    }
  }
  return null
}

export function locateBlock(blocks: TreeBlock[], key: string | null | undefined): BlockLocation | null {
  if (!key) return null
  return locateIn(blocks, key, {kind: 'root'}, (next) => next, null)
}

/** Nearest movable block that contains `key` (e.g. a column key resolves to its owning columns block). */
export function nearestLocatableBlock(blocks: TreeBlock[], key: string | null | undefined): string | null {
  if (!key) return null
  if (locateBlock(blocks, key)) return key
  const path: string[] = []
  const walk = (value: unknown): boolean => {
    if (Array.isArray(value)) return value.some(walk)
    if (!value || typeof value !== 'object') return false
    const record = value as Record<string, unknown>
    const own = typeof record._key === 'string' ? record._key : null
    if (own === key) return true
    if (own) path.push(own)
    const found = Object.values(record).some(walk)
    if (!found && own) path.pop()
    return found
  }
  if (!walk(blocks)) return null
  for (let i = path.length - 1; i >= 0; i -= 1) if (locateBlock(blocks, path[i])) return path[i]
  return null
}

/** 內容是否相同（忽略物件欄位順序；編輯器失焦回寫常只是欄位順序不同） */
export function sameContent(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false
    return a.every((item, i) => sameContent(item, b[i]))
  }
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false
  /** 文字段落／span 的 _key 會在編輯器失焦時重新產生（例如空白段落），只差 key 不算變更 */
  const loose = (value: Record<string, unknown>) => value._type === 'block' || value._type === 'span'
  const keep = (value: Record<string, unknown>) => ([k, v]: [string, unknown]) => v !== undefined && !(k === '_key' && loose(value))
  const right = b as Record<string, unknown>
  const left = Object.entries(a as Record<string, unknown>).filter(keep(a as Record<string, unknown>))
  if (left.length !== Object.entries(right).filter(keep(right)).length) return false
  return left.every(([k, v]) => sameContent(v, right[k]))
}

export function moveBlockBy<T extends TreeBlock>(blocks: T[], key: string, delta: number): T[] {
  const loc = locateBlock(blocks, key)
  if (!loc) return blocks
  const to = loc.index + delta
  if (to < 0 || to >= loc.siblings.length) return blocks
  const next = loc.siblings.slice()
  const [item] = next.splice(loc.index, 1)
  next.splice(to, 0, item)
  return loc.write(next) as T[]
}

/** targetKey 是否在 key 這顆積木裡面（含自己） */
export function isInsideBlock(blocks: TreeBlock[], key: string, targetKey: string) {
  const loc = locateBlock(blocks, key)
  if (!loc) return false
  return key === targetKey || locateBlock([loc.siblings[loc.index]], targetKey) !== null
}

/**
 * 把 key 搬到 targetKey 的位置。同一個容器內是重新排序；不同容器（例如左欄 → 右欄、欄內 → 主畫布）
 * 則插到 targetKey 前方。不能搬進自己裡面，也不能放在自己的上層積木上。
 */
export function moveBlockTo<T extends TreeBlock>(blocks: T[], key: string, targetKey: string): T[] {
  const from = locateBlock(blocks, key)
  const target = locateBlock(blocks, targetKey)
  if (!from || !target || key === targetKey) return blocks
  if (from.siblings === target.siblings) {
    if (from.index === target.index) return blocks
    const next = from.siblings.slice()
    const [item] = next.splice(from.index, 1)
    next.splice(target.index, 0, item)
    return from.write(next) as T[]
  }
  if (isInsideBlock(blocks, key, targetKey) || isInsideBlock(blocks, targetKey, key)) return blocks
  const item = from.siblings[from.index]
  return insertBlockBeside(removeBlockFromTree(blocks, key), targetKey, item, 0)
}

export function removeBlockFromTree<T extends TreeBlock>(blocks: T[], key: string): T[] {
  const loc = locateBlock(blocks, key)
  if (!loc) return blocks
  return loc.write(loc.siblings.filter((_, i) => i !== loc.index)) as T[]
}

/** 解散單一群組：把 sectionBlock.content 子積木抬到群組原本的位置。 */
export function ungroupSectionBlock<T extends TreeBlock>(blocks: T[], key: string): {blocks: T[]; selectKey: string | null} {
  const loc = locateBlock(blocks, key)
  if (!loc) return {blocks, selectKey: null}
  const block = loc.siblings[loc.index] as TreeBlock & {content?: TreeBlock[]}
  if (block._type !== 'sectionBlock') return {blocks, selectKey: key}
  const children = Array.isArray(block.content) ? (block.content as T[]) : []
  if (!children.length) {
    const neighbor = loc.siblings[loc.index + 1] || loc.siblings[loc.index - 1]
    return {blocks: loc.write(loc.siblings.filter((_, i) => i !== loc.index)) as T[], selectKey: neighbor?._key || null}
  }
  const next = loc.siblings.slice()
  next.splice(loc.index, 1, ...(children as TreeBlock[]))
  return {blocks: loc.write(next) as T[], selectKey: children[0]?._key || null}
}

/** 把所有巢狀 sectionBlock 解耦成各自積木（遞迴抬平；空群組刪除）。 */
export function ungroupAllSectionBlocks<T extends TreeBlock>(blocks: T[]): T[] {
  const flatten = (list: T[]): T[] => {
    const out: T[] = []
    for (const item of list) {
      if (item._type === 'sectionBlock') {
        const children = Array.isArray((item as TreeBlock & {content?: T[]}).content)
          ? ((item as TreeBlock & {content?: T[]}).content as T[])
          : []
        if (children.length) out.push(...flatten(children))
        continue
      }
      out.push(item)
    }
    return out
  }
  return flatten(blocks)
}

/** 插在 anchorKey 的前方（offset 0）或後方（offset 1）。 */
export function insertBlockBeside<T extends TreeBlock>(blocks: T[], anchorKey: string, block: TreeBlock, offset: 0 | 1): T[] {
  const loc = locateBlock(blocks, anchorKey)
  if (!loc) return blocks
  const next = loc.siblings.slice()
  next.splice(loc.index + offset, 0, block)
  return loc.write(next) as T[]
}

export function patchBlockInTree<T extends TreeBlock>(blocks: T[], key: string, changes: Record<string, unknown>): T[] {
  const loc = locateBlock(blocks, key)
  if (!loc) return blocks
  return loc.write(loc.siblings.map((item, i) => (i === loc.index ? {...item, ...changes} : item))) as T[]
}

export function newKey() {
  return Math.random().toString(36).slice(2, 8) + Math.random().toString(36).slice(2, 4)
}

/**
 * 深拷貝並換掉每一個 _key。同一份拷貝內的引用（Portable Text 的 marks → markDefs、目錄的 headingKey）
 * 會一起換成新 key，避免連結斷掉。
 */
export function cloneWithFreshKeys<T>(value: T): T {
  const map = new Map<string, string>()
  const collect = (node: unknown) => {
    if (Array.isArray(node)) {
      node.forEach(collect)
      return
    }
    if (!node || typeof node !== 'object') return
    const record = node as Record<string, unknown>
    if (typeof record._key === 'string' && !map.has(record._key)) map.set(record._key, newKey())
    Object.values(record).forEach(collect)
  }
  collect(value)
  const rewrite = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(rewrite)
    if (!node || typeof node !== 'object') return node
    const out: Record<string, unknown> = {}
    for (const [field, inner] of Object.entries(node as Record<string, unknown>)) {
      if (field === '_key' && typeof inner === 'string') out[field] = map.get(inner) || inner
      else if (field === 'marks' && Array.isArray(inner))
        out[field] = inner.map((mark) => (typeof mark === 'string' ? map.get(mark) || mark : mark))
      else if (field === 'headingKey' && typeof inner === 'string') out[field] = map.get(inner) || inner
      else out[field] = rewrite(inner)
    }
    return out
  }
  return JSON.parse(JSON.stringify(rewrite(value))) as T
}

/* ------------------------------------------------------------------ */
/* 剪貼簿（積木／樣式）                                                    */
/* ------------------------------------------------------------------ */

const BLOCK_CLIP_KEY = 'bfy-canvas:block-clipboard'
const STYLE_CLIP_KEY = 'bfy-canvas:style-clipboard'
const memoryClip: Record<string, string> = {}
const clipListeners = new Set<() => void>()
let clipVersion = 0

function writeClip(slot: string, value: unknown) {
  const json = JSON.stringify(value)
  memoryClip[slot] = json
  clipVersion += 1
  clipListeners.forEach((listener) => listener())
  try {
    window.sessionStorage.setItem(slot, json)
  } catch {
    /* 隱私模式等：只留記憶體版本 */
  }
}

function readClip<T>(slot: string): T | null {
  let json = memoryClip[slot]
  try {
    json = window.sessionStorage.getItem(slot) || json
  } catch {
    /* ignore */
  }
  if (!json) return null
  try {
    return JSON.parse(json) as T
  } catch {
    return null
  }
}

export function copyBlockToClipboard(block: TreeBlock) {
  writeClip(BLOCK_CLIP_KEY, block)
}

/** 取出剪貼簿積木（每次都換新 _key，可重複貼上）。 */
export function readBlockClipboard(): TreeBlock | null {
  const block = readClip<TreeBlock>(BLOCK_CLIP_KEY)
  if (!block || typeof block !== 'object' || typeof block._type !== 'string') return null
  return cloneWithFreshKeys(block)
}

/** 樣式剪貼簿涵蓋的欄位（外框、陰影、底色、內外距都在 displayStyle 內）。 */
export const STYLE_FIELDS = ['displayStyle', 'elementStyles', 'appearance'] as const

export function copyStyleToClipboard(block: TreeBlock) {
  const style: Record<string, unknown> = {}
  for (const field of STYLE_FIELDS) if (block[field] !== undefined) style[field] = block[field]
  writeClip(STYLE_CLIP_KEY, style)
}

export function readStyleClipboard(): Record<string, unknown> | null {
  const style = readClip<Record<string, unknown>>(STYLE_CLIP_KEY)
  if (!style || typeof style !== 'object') return null
  const out: Record<string, unknown> = {}
  for (const field of STYLE_FIELDS) out[field] = style[field] === undefined ? undefined : cloneWithFreshKeys(style[field])
  return out
}

export function hasStyleClipboard() {
  return readClip(STYLE_CLIP_KEY) !== null
}

export function hasBlockClipboard() {
  return readClip(BLOCK_CLIP_KEY) !== null
}

function subscribeClip(listener: () => void) {
  clipListeners.add(listener)
  return () => {
    clipListeners.delete(listener)
  }
}

/** 剪貼簿有積木時為 true；複製／剪下後，欄位裡的「貼上」按鈕會立刻出現。 */
export function useBlockClipboardReady() {
  useSyncExternalStore(subscribeClip, () => clipVersion, () => clipVersion)
  return hasBlockClipboard()
}

/* ------------------------------------------------------------------ */
/* 指令表                                                                */
/* ------------------------------------------------------------------ */

export type BlockCommandId =
  | 'copy'
  | 'cut'
  | 'paste'
  | 'duplicate'
  | 'insertBefore'
  | 'insertAfter'
  | 'copyStyle'
  | 'pasteStyle'
  | 'remove'
  | 'editHtml'
  | 'ungroup'
  | 'undo'
  | 'redo'

type Shortcut = {code: string; ctrl?: boolean; shift?: boolean; alt?: boolean}

export type BlockCommand = {
  id: BlockCommandId
  label: string
  shortcut?: Shortcut
  /** 額外的等效快捷鍵（不顯示於選單） */
  aliases?: Shortcut[]
  /** 出現在 ⋮ 選單；undo/redo 只走快捷鍵 */
  inMenu: boolean
  danger?: boolean
  /** 選單分隔線（畫在此項目上方） */
  separator?: boolean
}

export const BLOCK_COMMANDS: BlockCommand[] = [
  {id: 'copy', label: '複製', shortcut: {code: 'KeyC', ctrl: true}, inMenu: true},
  {id: 'cut', label: '剪下', shortcut: {code: 'KeyX', ctrl: true}, inMenu: true},
  {id: 'paste', label: '貼上', shortcut: {code: 'KeyV', ctrl: true}, inMenu: true},
  {id: 'duplicate', label: '再製', shortcut: {code: 'KeyD', ctrl: true, shift: true}, inMenu: true},
  {id: 'insertBefore', label: '於前方插入', shortcut: {code: 'KeyT', ctrl: true, alt: true}, inMenu: true, separator: true},
  {id: 'insertAfter', label: '於後方插入', shortcut: {code: 'KeyY', ctrl: true, alt: true}, inMenu: true},
  {id: 'copyStyle', label: '複製樣式', inMenu: true, separator: true},
  {id: 'pasteStyle', label: '貼上樣式', inMenu: true},
  {id: 'editHtml', label: '以 HTML 編輯', inMenu: true, separator: true},
  {id: 'ungroup', label: '解散群組（解耦成各自積木）', inMenu: true},
  {id: 'remove', label: '刪除', shortcut: {code: 'KeyZ', shift: true, alt: true}, inMenu: true, danger: true, separator: true},
  {id: 'undo', label: '復原', shortcut: {code: 'KeyZ', ctrl: true}, inMenu: false},
  {id: 'redo', label: '重做', shortcut: {code: 'KeyZ', ctrl: true, shift: true}, aliases: [{code: 'KeyY', ctrl: true}], inMenu: false},
]

const isMac = () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || '')

export function shortcutHint(shortcut?: Shortcut) {
  if (!shortcut) return ''
  const mac = isMac()
  const parts: string[] = []
  if (shortcut.ctrl) parts.push(mac ? '⌘' : 'Ctrl')
  if (shortcut.shift) parts.push(mac ? '⇧' : 'Shift')
  if (shortcut.alt) parts.push(mac ? '⌥' : 'Alt')
  parts.push(shortcut.code.replace(/^Key/, ''))
  return parts.join(mac ? '' : '+')
}

function matches(event: KeyboardEvent, shortcut: Shortcut) {
  const ctrl = event.ctrlKey || event.metaKey
  return (
    event.code === shortcut.code &&
    ctrl === Boolean(shortcut.ctrl) &&
    event.shiftKey === Boolean(shortcut.shift) &&
    event.altKey === Boolean(shortcut.alt)
  )
}

export function matchBlockCommand(event: KeyboardEvent): BlockCommand | null {
  for (const command of BLOCK_COMMANDS) {
    if (command.shortcut && matches(event, command.shortcut)) return command
    if (command.aliases?.some((alias) => matches(event, alias))) return command
  }
  return null
}

/** 正在輸入（input／textarea／select／contenteditable）時，快捷鍵一律不攔。 */
export function isTypingTarget(node: EventTarget | null) {
  const element = node as HTMLElement | null
  if (!element || typeof element.closest !== 'function') return false
  return Boolean(element.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])'))
}

/* ------------------------------------------------------------------ */
/* Context：讓巢狀積木（欄位內、多重欄位內）也能拿到同一套工具列                     */
/* ------------------------------------------------------------------ */

export type ImageValueLike = {url?: string; alt?: string; asset?: {_ref?: string}; [field: string]: unknown}

export type BlockToolbarHost = {
  /** 目前工具列所屬的積木 key（可能是巢狀積木） */
  activeKey: string | null
  blocks: TreeBlock[]
  icon: (block: TreeBlock) => string
  label: (block: TreeBlock) => string
  run: (id: BlockCommandId, key: string) => void
  move: (key: string, delta: number) => void
  patch: (key: string, changes: Record<string, unknown>) => void
  /** 「以 HTML 編輯」：這顆積木能不能切到 HTML（不能時回傳原因）；目前是否正顯示 HTML 原始碼 */
  htmlEditState?: (key: string) => {available: boolean; reason?: string; editing: boolean}
  /** 文字結構切換（含字級重設、Portable Text 樣式），由編輯器提供 */
  structurePatch: (block: TreeBlock, structure: string) => Record<string, unknown>
  /** 通用拖曳：handle 開始拖時記下 key，放到同容器的積木上就搬過去 */
  dragStart: (key: string) => void
  dropOn: (targetKey: string) => boolean
  /** 拖曳結束（含取消）時清掉記錄 */
  dragEnd: () => void
  /** 工具列拖曳 handle 是否正拖著積木 */
  isDragging: () => boolean
  /** 放到容器的某個位置（空欄、欄底） */
  dropInto: (spot: InsertSpot) => boolean
  /** 把剪貼簿積木貼到容器的某個位置（空欄的「貼上」按鈕） */
  pasteInto: (spot: InsertSpot) => void
  /** 目前插入選單瞄準的位置（畫插入指示線用） */
  armed: InsertSpot | null
  ImageUploader: ComponentType<{
    label?: string
    image?: ImageValueLike
    onUploaded: (image: ImageValueLike) => void
    onSelect?: () => void
  }>
}

const BlockToolbarCtx = createContext<BlockToolbarHost | null>(null)
export const BlockToolbarProvider = BlockToolbarCtx.Provider
export const useBlockToolbarHost = () => useContext(BlockToolbarCtx)

/** 插入指示線：插入選單（＋、於前方／後方插入）瞄準此位置時才畫出來。 */
export function InsertMarker({spot}: {spot: InsertSpot}) {
  const host = useBlockToolbarHost()
  const armed = host?.armed
  if (!armed || !sameContainer(armed, spot) || armed.index !== spot.index) return null
  return (
    <div className="block-insert-marker" role="presentation" data-testid="block-insert-marker" data-insert-index={spot.index}>
      <span className="block-insert-marker__label">插入位置</span>
    </div>
  )
}

/** 欄位／容器的「貼上」按鈕：剪貼簿有積木時才出現，貼到 spot。 */
export function ContainerPasteButton({spot, testId}: {spot: InsertSpot; testId?: string}) {
  const host = useBlockToolbarHost()
  const ready = useBlockClipboardReady()
  if (!host || !ready) return null
  return (
    <button
      type="button"
      className="container-paste-btn"
      title="把剪貼簿的積木貼到這裡"
      data-testid={testId || 'container-paste'}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.stopPropagation()
        host.pasteInto(spot)
      }}
    >
      貼上
    </button>
  )
}

/** 讓容器（空欄、欄底空白處）接受工具列拖曳 handle 的放下。 */
export function containerDropProps(host: BlockToolbarHost | null, spot: () => InsertSpot) {
  return {
    onDragOver: (event: {preventDefault: () => void}) => {
      if (host?.isDragging()) event.preventDefault()
    },
    onDrop: (event: {preventDefault: () => void; stopPropagation: () => void}) => {
      if (!host?.isDragging()) return
      if (host.dropInto(spot())) {
        event.preventDefault()
        event.stopPropagation()
      }
    },
  }
}

/** 放在每個可選積木的外框內；只有被選取的那顆會真的畫出工具列。 */
export function BlockToolbarSlot({
  blockKey,
  onHandleDragStart,
}: {
  blockKey: string
  /** 欄位內有自己的拖曳模型（成組選項標籤）時覆寫 */
  onHandleDragStart?: () => void
}) {
  const host = useBlockToolbarHost()
  if (!host || host.activeKey !== blockKey) return null
  const loc = locateBlock(host.blocks, blockKey)
  if (!loc) return null
  return (
    <div className="block-toolbar-anchor" data-testid="block-toolbar-anchor">
      <BlockToolbar host={host} block={loc.siblings[loc.index]} loc={loc} onHandleDragStart={onHandleDragStart} />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 中段動作表                                                             */
/* ------------------------------------------------------------------ */

type ActionProps = {host: BlockToolbarHost; block: TreeBlock; open: boolean; toggle: () => void; close: () => void}

const ALIGN_OPTIONS = [
  {value: 'left', label: '靠左', glyph: '⇤'},
  {value: 'center', label: '置中', glyph: '↔'},
  {value: 'right', label: '靠右', glyph: '⇥'},
]

function safeHref(value: string) {
  return /^(https?:\/\/|mailto:|tel:|\/|#)/i.test(value.trim())
}

function LinkPopover({host, block, close}: {host: BlockToolbarHost; block: TreeBlock; close: () => void}) {
  const [href, setHref] = useState(String(block.href || ''))
  const [blank, setBlank] = useState(Boolean(block.blank))
  const [error, setError] = useState('')
  const commit = () => {
    const next = href.trim()
    if (next && !safeHref(next)) {
      setError('請用 http、https、mailto、tel 或 / 開頭')
      return
    }
    host.patch(block._key, {href: next, blank})
    close()
  }
  return (
    <div className="block-toolbar-popover" data-testid="block-toolbar-link-popover">
      <div className="block-toolbar-popover__title">連結</div>
      <input
        className="floating-panel-input"
        value={href}
        placeholder="https:// 或 /路徑"
        data-testid="block-toolbar-link-input"
        autoFocus
        onChange={(event) => {
          setHref(event.currentTarget.value)
          setError('')
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') commit()
          if (event.key === 'Escape') close()
        }}
      />
      <label className="block-toolbar-popover__check">
        <input type="checkbox" checked={blank} onChange={(event) => setBlank(event.currentTarget.checked)} />
        <span>開新視窗</span>
      </label>
      {error ? <div className="media-error">{error}</div> : null}
      <div className="block-toolbar-popover__row">
        <button type="button" className="block-toolbar-popover__btn" onClick={commit} data-testid="block-toolbar-link-save">
          套用
        </button>
        {block.href ? (
          <button
            type="button"
            className="block-toolbar-popover__btn is-quiet"
            onClick={() => {
              host.patch(block._key, {href: '', blank: false})
              close()
            }}
          >
            移除連結
          </button>
        ) : null}
      </div>
    </div>
  )
}

function readImages(block: TreeBlock): ImageValueLike[] {
  return Array.isArray(block.images) ? (block.images as ImageValueLike[]) : []
}

function ReplaceImagePopover({host, block, close}: {host: BlockToolbarHost; block: TreeBlock; close: () => void}) {
  const gallery = block._type === 'imageSection'
  const current = (block.image as ImageValueLike | undefined) || readImages(block)[0]
  const Uploader = host.ImageUploader
  return (
    <div className="block-toolbar-popover is-wide" data-testid="block-toolbar-image-popover">
      <div className="block-toolbar-popover__title">{gallery ? '取代圖片（封面／第一張）' : '取代圖片'}</div>
      <Uploader
        label="選擇新圖片"
        image={current}
        onUploaded={(image) => {
          if (gallery) {
            const images = readImages(block)
            const first = images[0] || {}
            const nextImages = images.length
              ? [{...first, ...image, _key: (first as {_key?: string})._key || newKey()}, ...images.slice(1)]
              : [{...image, _key: newKey()}]
            host.patch(block._key, {image, images: nextImages})
          } else {
            host.patch(block._key, {image, imageSrc: image.url, alt: String(block.alt || image.alt || '')})
          }
          close()
        }}
      />
    </div>
  )
}

function readAlign(block: TreeBlock) {
  const style = (block.displayStyle || {}) as {textAlign?: string}
  return style.textAlign || 'left'
}

function AlignPopover({host, block, close}: {host: BlockToolbarHost; block: TreeBlock; close: () => void}) {
  const current = readAlign(block)
  return (
    <div className="block-toolbar-popover is-row" data-testid="block-toolbar-align-popover">
      {ALIGN_OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          className={`block-toolbar-btn${current === option.value ? ' is-active' : ''}`}
          title={option.label}
          data-testid={`block-toolbar-align-${option.value}`}
          onClick={() => {
            const displayStyle = {...((block.displayStyle as Record<string, unknown>) || {}), textAlign: option.value}
            host.patch(block._key, {displayStyle})
            close()
          }}
        >
          <span aria-hidden>{option.glyph}</span>
          <span className="block-toolbar-btn__text">{option.label}</span>
        </button>
      ))}
    </div>
  )
}

export const BLOCK_TOOLBAR_ACTIONS: Record<
  BlockToolbarActionId,
  {label: string; glyph: string; available?: (block: TreeBlock) => boolean; render: (props: ActionProps) => ReactNode}
> = {
  replaceImage: {
    label: '取代圖片',
    glyph: '🖼',
    render: ({host, block, close}) => <ReplaceImagePopover host={host} block={block} close={close} />,
  },
  link: {
    label: '連結',
    glyph: '🔗',
    /** 文字積木只有在有 href 欄位時才出現；圖片一律可設 */
    available: (block) =>
      block._type === 'inlineImage' || block._type === 'imageSection' || Object.prototype.hasOwnProperty.call(block, 'href'),
    render: ({host, block, close}) => <LinkPopover host={host} block={block} close={close} />,
  },
  align: {
    label: '對齊',
    glyph: '≡',
    render: ({host, block, close}) => <AlignPopover host={host} block={block} close={close} />,
  },
  textStructure: {
    label: '文字結構',
    glyph: '¶',
    render: () => null,
  },
}

/* ------------------------------------------------------------------ */
/* 工具列 UI                                                             */
/* ------------------------------------------------------------------ */

function useDismiss(open: boolean, onClose: () => void, portalRef?: RefObject<HTMLElement | null>) {
  const ref = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    if (!open) return
    /** 媒體庫是 portal 到 body 的對話框；在裡面點選不算「點外面」 */
    const inModal = (target: EventTarget | null) =>
      Boolean((target as HTMLElement | null)?.closest?.('.media-library-modal'))
    const onDown = (event: MouseEvent) => {
      if (inModal(event.target)) return
      if (portalRef?.current?.contains(event.target as Node)) return
      if (ref.current && !ref.current.contains(event.target as Node)) onClose()
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || inModal(event.target)) return
      /** 只關閉浮動視窗，不要讓 Esc 一路傳到畫布而跳出全螢幕 */
      event.stopPropagation()
      onClose()
    }
    document.addEventListener('mousedown', onDown, true)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('mousedown', onDown, true)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [open, onClose, portalRef])
  return ref
}

/** 可見範圍：視窗與所有會裁切的捲動祖先取交集 */
function visibleClipRect(node: HTMLElement) {
  let top = 0
  let bottom = window.innerHeight
  for (let el = node.parentElement; el; el = el.parentElement) {
    const style = window.getComputedStyle(el)
    if (/(auto|scroll|hidden|clip)/.test(`${style.overflowY}${style.overflow}`)) {
      const rect = el.getBoundingClientRect()
      top = Math.max(top, rect.top)
      bottom = Math.min(bottom, rect.bottom)
    }
  }
  return {top, bottom}
}

/** Body portal + fixed coordinates: escape canvas overflow; flip at its visible bottom. */
export function placeFloatingMenu(anchor: HTMLElement, menu: HTMLElement) {
  const gap = 8
  const margin = 8
  const clip = visibleClipRect(anchor)
  const box = anchor.getBoundingClientRect()
  const topEdge = Math.max(margin, clip.top + margin)
  const bottomEdge = Math.min(window.innerHeight - margin, clip.bottom - margin)
  const below = Math.max(0, bottomEdge - box.bottom - gap)
  const above = Math.max(0, box.top - gap - topEdge)
  const natural = menu.scrollHeight
  const flip = natural > below && above > below
  const room = Math.max(0, flip ? above : below)
  menu.classList.toggle('is-flipped', flip)
  menu.style.setProperty('--menu-max-h', `${Math.floor(room)}px`)
  menu.style.maxWidth = `${Math.max(0, window.innerWidth - margin * 2)}px`
  const height = Math.min(menu.getBoundingClientRect().height, room)
  const width = menu.getBoundingClientRect().width
  const left = Math.max(margin, Math.min(box.right - width, window.innerWidth - width - margin))
  const top = Math.max(topEdge, Math.min(flip ? box.top - gap - height : box.bottom + gap, bottomEdge - height))
  Object.assign(menu.style, {position: 'fixed', left: `${left}px`, top: `${top}px`, right: 'auto', bottom: 'auto'})
  return {flip, room}
}

export function BlockMoreMenu({
  host,
  block,
  canInsert,
}: {
  host: BlockToolbarHost
  block: TreeBlock
  canInsert: boolean
}) {
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement | null>(null)
  const ref = useDismiss(open, () => setOpen(false), menuRef)
  const styleReady = hasStyleClipboard()
  const blockReady = hasBlockClipboard()
  useLayoutEffect(() => {
    if (!open) return
    const place = () => {
      const anchor = ref.current
      const menu = menuRef.current
      if (anchor && menu) placeFloatingMenu(anchor, menu)
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open, ref])
  return (
    <div className="block-toolbar-group block-more" ref={ref}>
      <button
        type="button"
        className={`block-toolbar-btn${open ? ' is-active' : ''}`}
        title="更多"
        aria-haspopup="menu"
        aria-expanded={open}
        data-testid="block-toolbar-more"
        onClick={() => setOpen((value) => !value)}
      >
        ⋮
      </button>
      {open ? createPortal(
        <div className="block-more-menu" role="menu" data-testid="block-more-menu" ref={menuRef}
          onMouseDown={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}
        >
          {BLOCK_COMMANDS.filter((command) => command.inMenu).map((command) => {
            const html = command.id === 'editHtml' ? host.htmlEditState?.(block._key) : undefined
            if (command.id === 'editHtml' && !html) return null
            if (command.id === 'ungroup' && block._type !== 'sectionBlock') return null
            const disabled =
              ((command.id === 'insertBefore' || command.id === 'insertAfter') && !canInsert) ||
              (command.id === 'pasteStyle' && !styleReady) ||
              (command.id === 'paste' && !blockReady) ||
              (command.id === 'editHtml' && !html?.available)
            const label = command.id === 'editHtml' && html?.editing ? '以視覺編輯' : command.label
            return (
              <div key={command.id} className="block-more-menu__wrap">
                {command.separator ? <div className="block-more-menu__sep" /> : null}
                <button
                  type="button"
                  role="menuitem"
                  className={`block-more-menu__item${command.danger ? ' is-danger' : ''}`}
                  disabled={disabled}
                  title={command.id === 'editHtml' && !html?.available ? html?.reason : undefined}
                  data-testid={`block-more-${command.id}`}
                  onClick={() => {
                    setOpen(false)
                    host.run(command.id, block._key)
                  }}
                >
                  <span>{label}</span>
                  <kbd className="block-more-menu__kbd">{shortcutHint(command.shortcut)}</kbd>
                </button>
              </div>
            )
          })}
        </div>,
        document.body,
      ) : null}
    </div>
  )
}

function BlockToolbar({
  host,
  block,
  loc,
  onHandleDragStart,
}: {
  host: BlockToolbarHost
  block: TreeBlock
  loc: BlockLocation
  onHandleDragStart?: () => void
}) {
  const [openAction, setOpenAction] = useState<BlockToolbarActionId | null>(null)
  const close = () => setOpenAction(null)
  const ref = useDismiss(openAction !== null, close)
  const actions = blockToolbarActions(block._type).filter((id) => BLOCK_TOOLBAR_ACTIONS[id].available?.(block) ?? true)
  const canInsert = true
  const structure = String(block.textStructure || 'paragraph')
  return (
    <div
      className="block-toolbar"
      role="toolbar"
      aria-label="積木工具列"
      data-testid="block-toolbar"
      data-block-key={block._key}
      ref={ref}
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
    >
      <div className="block-toolbar-group">
        <button
          type="button"
          className="block-toolbar-btn is-drag"
          draggable
          title="拖曳移動"
          data-testid="block-toolbar-drag"
          onDragStart={(event) => {
            event.stopPropagation()
            event.dataTransfer.effectAllowed = 'move'
            event.dataTransfer.setData('text/plain', block._key)
            /** 欄位自己的成組拖曳（選項標籤）照舊；同時記下工具列拖曳，讓跨欄／跨容器放下也能搬 */
            onHandleDragStart?.()
            host.dragStart(block._key)
          }}
          onDragEnd={() => host.dragEnd()}
        >
          ⋮⋮
        </button>
        <span className="block-toolbar-moves">
          <button
            type="button"
            className="block-toolbar-btn is-move"
            title="上移"
            disabled={loc.index === 0}
            data-testid="block-toolbar-up"
            onClick={() => host.move(block._key, -1)}
          >
            ▲
          </button>
          <button
            type="button"
            className="block-toolbar-btn is-move"
            title="下移"
            disabled={loc.index >= loc.siblings.length - 1}
            data-testid="block-toolbar-down"
            onClick={() => host.move(block._key, 1)}
          >
            ▼
          </button>
        </span>
      </div>
      {actions.length ? (
        <div className="block-toolbar-group is-actions">
          {actions.map((id) => {
            const action = BLOCK_TOOLBAR_ACTIONS[id]
            if (id === 'textStructure') {
              return (
                <select
                  key={id}
                  className="block-toolbar-select"
                  title={action.label}
                  aria-label={action.label}
                  data-testid="block-toolbar-structure"
                  value={structure}
                  onChange={(event) => host.patch(block._key, host.structurePatch(block, event.currentTarget.value))}
                >
                  {(TEXT_STRUCTURE_OPTIONS.some((option) => option.value === structure)
                    ? TEXT_STRUCTURE_OPTIONS
                    : [{value: structure, label: structure}, ...TEXT_STRUCTURE_OPTIONS]
                  ).map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              )
            }
            const open = openAction === id
            return (
              <span key={id} className="block-toolbar-action">
                <button
                  type="button"
                  className={`block-toolbar-btn${open ? ' is-active' : ''}${
                    id === 'link' && block.href ? ' has-value' : ''
                  }`}
                  title={action.label}
                  data-testid={`block-toolbar-${id}`}
                  onClick={() => setOpenAction(open ? null : id)}
                >
                  <span aria-hidden>{id === 'align' ? ALIGN_OPTIONS.find((o) => o.value === readAlign(block))?.glyph || action.glyph : action.glyph}</span>
                  <span className="block-toolbar-btn__text">{action.label}</span>
                </button>
                {open ? action.render({host, block, open, toggle: () => setOpenAction(open ? null : id), close}) : null}
              </span>
            )
          })}
        </div>
      ) : null}
      <BlockMoreMenu host={host} block={block} canInsert={canInsert} />
    </div>
  )
}
