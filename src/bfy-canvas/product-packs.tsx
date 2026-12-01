/**
 * 商品「包裝規格與售價」（product.packs）＝規格的唯一資料來源。
 *
 * - 畫布最外層用 ProductPacksProvider 提供目前文件的 packs 與寫回函式。
 * - 「規格」積木、「商品組合價格」積木在畫布上用 ProductPacksPreview 顯示真實規格。
 * - 右欄用 ProductPacksEditor 新增／刪除／排序／編輯規格；寫回時保留每筆規格的
 *   其他欄位（priceNote、unit、media…），不會因為只改名稱就把別的欄位洗掉。
 */
import {stegaClean} from '@sanity/client/stega'
import {createContext, useContext, useEffect, useRef, useState, type ReactNode} from 'react'

export type ProductPackRow = {
  _key?: string
  _type?: string
  packId?: string
  label?: string
  price?: number
  priceNote?: string
  unit?: string
  [field: string]: unknown
}

type PacksCtx = {
  /** 目前文件是商品，才有「包裝規格與售價」可綁定 */
  available: boolean
  packs: ProductPackRow[]
  commit: (next: ProductPackRow[]) => void
}

const ProductPacksContext = createContext<PacksCtx | null>(null)

export const SPEC_BLOCK_TYPES = new Set(['productSpecOptions', 'productPackPrices'])

export function readPackRows(raw: unknown): ProductPackRow[] {
  return (Array.isArray(raw) ? raw : []).filter(
    (row): row is ProductPackRow => Boolean(row && typeof row === 'object'),
  )
}

export function ProductPacksProvider({
  available,
  packs,
  commit,
  children,
}: PacksCtx & {children: ReactNode}) {
  return <ProductPacksContext.Provider value={{available, packs, commit}}>{children}</ProductPacksContext.Provider>
}

export function useProductPacks(): PacksCtx | null {
  return useContext(ProductPacksContext)
}

function randomId(length = 6) {
  return Math.random().toString(36).slice(2, 2 + length)
}

/** 新規格：產生不重複的規格代碼與 _key；售價 0 → 前台在填好售價前不顯示。 */
export function newPackRow(existing: ProductPackRow[]): ProductPackRow {
  const used = new Set(existing.map((row) => String(row.packId || '')))
  let packId = `spec-${randomId(4)}`
  while (used.has(packId)) packId = `spec-${randomId(4)}`
  /** 名稱留空：編輯員在畫布／右欄直接打上名稱；未填名稱或售價前台不顯示。 */
  return {_key: randomId(10), _type: 'productPack', packId, label: ''}
}

export function movePackRow(rows: ProductPackRow[], index: number, delta: number): ProductPackRow[] {
  const target = index + delta
  if (index < 0 || index >= rows.length || target < 0 || target >= rows.length) return rows
  const next = rows.slice()
  const [row] = next.splice(index, 1)
  next.splice(target, 0, row)
  return next
}

/** 寫回前補齊 _key/_type/packId；保留其他欄位原樣。 */
export function normalizePackRows(rows: ProductPackRow[]): ProductPackRow[] {
  const used = new Set<string>()
  return rows.map((row) => {
    let packId = String(row.packId || '').trim()
    if (!packId || used.has(packId)) {
      packId = `spec-${randomId(4)}`
      while (used.has(packId)) packId = `spec-${randomId(4)}`
    }
    used.add(packId)
    return {...row, _key: row._key || randomId(10), _type: row._type || 'productPack', packId}
  })
}

/** 前台只顯示「有名稱且售價 > 0」的規格（同 src/lib/cms/products.ts mapProductPacks）。 */
export function packIsLive(row: ProductPackRow) {
  return Boolean(String(stegaClean(row.label || '')).trim()) && Number(row.price) > 0
}

function formatPrice(price: unknown) {
  return `NT$ ${Number(price || 0).toLocaleString('zh-TW')}`
}

/** 畫布預覽：用真實的 packs 畫出規格選項（與前台同樣的排序與篩選）。 */
export function ProductPacksPreview({
  selectable,
  showPrice = true,
  showNote = true,
  testId,
}: {
  selectable: boolean
  showPrice?: boolean
  showNote?: boolean
  testId?: string
}) {
  const ctx = useProductPacks()
  if (!ctx || !ctx.available) {
    return <div className="bfy-nested-chip">規格：只有商品頁會帶入「包裝規格與售價」</div>
  }
  const rows = ctx.packs
  if (!rows.length) {
    return (
      <div className="bfy-nested-chip" data-testid={testId ? `${testId}-empty` : undefined}>
        本商品尚未設定規格，請在右欄「規格」新增
      </div>
    )
  }
  let firstLive = rows.findIndex(packIsLive)
  if (firstLive < 0) firstLive = 0
  return (
    <ul className={`bfy-pack-list${selectable ? ' is-selectable' : ''}`} data-testid={testId}>
      {rows.map((row, index) => {
        const live = packIsLive(row)
        const note = String(stegaClean(row.priceNote || '')).trim()
        return (
          <li
            key={row._key || row.packId || index}
            className={`bfy-pack-list__row${live ? '' : ' is-draft'}`}
            data-pack-id={String(row.packId || '')}
          >
            {selectable ? (
              <span className={`bfy-pack-list__radio${index === firstLive ? ' is-on' : ''}`} aria-hidden="true" />
            ) : null}
            <span className="bfy-pack-list__text">
              <strong className="bfy-pack-list__label">{String(stegaClean(row.label || '')) || '（未命名規格）'}</strong>
              {showNote && note ? <small className="bfy-pack-list__note">{note}</small> : null}
            </span>
            {showPrice ? <span className="bfy-pack-list__price">{Number(row.price) > 0 ? formatPrice(row.price) : '未填售價'}</span> : null}
            {live ? null : <em className="bfy-pack-list__draft">未填名稱或售價，前台不顯示</em>}
          </li>
        )
      })}
    </ul>
  )
}

function PackInput({
  value,
  label,
  testId,
  numeric = false,
  placeholder,
  compact = false,
  autoFocus = false,
  onEnter,
  onLive,
  onCommit,
}: {
  value: string
  label: string
  testId: string
  numeric?: boolean
  placeholder?: string
  /** 畫布上的規格膠囊：不顯示欄位標題（改用 aria-label），尺寸精簡 */
  compact?: boolean
  autoFocus?: boolean
  /** 按 Enter 後要做的事（例如跳到售價、結束編輯） */
  onEnter?: () => void
  /** 打字時即時寫入（畫布立即更新）；回傳 false 代表這個暫時值先不寫（例如售價清空中） */
  onLive?: (next: string) => void
  onCommit: (next: string) => void
}) {
  /**
   * 受控輸入：打字中以本地值為準，外部（文件回寫、遠端更新）的值只在沒有聚焦時才同步進來，
   * 避免即時寫入的回聲把正在打的字蓋掉（之前會吃字）。
   */
  const [draft, setDraft] = useState(value)
  const focused = useRef(false)
  useEffect(() => {
    if (!focused.current) setDraft(value)
  }, [value])
  const clean = (raw: string) => (numeric ? raw.replace(/[^\d]/g, '') : raw)
  const finish = () => {
    focused.current = false
    if (draft !== value) onCommit(draft)
  }
  const input = (
    <input
        className={compact ? 'bfy-spec-chip__input' : 'pack-editor__input'}
        data-testid={testId}
        aria-label={compact ? label : undefined}
        inputMode={numeric ? 'numeric' : undefined}
        value={draft}
        placeholder={placeholder}
        autoFocus={autoFocus}
        size={compact ? inputSize(draft || placeholder || '') : undefined}
        onFocus={() => {
          focused.current = true
        }}
        onChange={(event) => {
          const next = clean(event.currentTarget.value)
          setDraft(next)
          onLive?.(next)
        }}
        onBlur={finish}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            finish()
            focused.current = true
            onEnter?.()
          }
        }}
      />
  )
  if (compact) return input
  return (
    <label className="pack-editor__field">
      <span className="pack-editor__field-label">{label}</span>
      {input}
    </label>
  )
}

/** 畫布膠囊內的輸入框跟著字數變寬（中文字約佔兩個字寬）。 */
function inputSize(value: string) {
  let n = 1
  for (const ch of value) n += ch.charCodeAt(0) > 255 ? 2 : 1
  return Math.max(4, n)
}

/** 售價輸入：只留數字；清空就是「未填售價」（不寫 0），前台不顯示該規格。 */
function priceFromInput(raw: string): number | undefined {
  const digits = String(raw || '').replace(/[^\d]/g, '')
  if (!digits) return undefined
  const n = Number(digits)
  return Number.isFinite(n) ? n : undefined
}

/** 右欄：規格清單編輯器（新增／刪除／上下移動／改名稱、售價、價格備註）。 */
export function ProductPacksEditor() {
  const ctx = useProductPacks()
  if (!ctx) return null
  if (!ctx.available) {
    return (
      <div className="floating-tab-panel" data-testid="pack-editor-unavailable">
        <p className="floating-panel-note">規格資料來自商品的「包裝規格與售價」，只有商品頁可以編輯。</p>
      </div>
    )
  }
  const rows = ctx.packs
  const write = (next: ProductPackRow[]) => ctx.commit(normalizePackRows(next))
  const patchRow = (index: number, changes: Partial<ProductPackRow>) =>
    write(rows.map((row, i) => (i === index ? {...row, ...changes} : row)))
  return (
    <div className="floating-tab-panel pack-editor" data-testid="pack-editor">
      <div className="group-label">規格（包裝規格與售價）</div>
      <p className="floating-panel-note">
        這裡改的就是商品的「包裝規格與售價」，頁面上所有規格／組合價格積木與購物車都會一起更新。名稱與售價都填了，前台才會顯示該規格。
      </p>
      {rows.map((row, index) => {
        const key = String(row._key || row.packId || index)
        return (
          <div key={key} className="pack-editor__row" data-testid={`pack-editor-row-${index}`}>
            <div className="pack-editor__row-head">
              <span className="pack-editor__index">規格 {index + 1}</span>
              <span className="pack-editor__code">代碼 {String(row.packId || '（自動）')}</span>
              <span className="pack-editor__actions">
                <button
                  type="button"
                  className="pack-editor__btn"
                  aria-label="上移"
                  data-testid={`pack-editor-up-${index}`}
                  disabled={index === 0}
                  onClick={() => write(movePackRow(rows, index, -1))}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="pack-editor__btn"
                  aria-label="下移"
                  data-testid={`pack-editor-down-${index}`}
                  disabled={index === rows.length - 1}
                  onClick={() => write(movePackRow(rows, index, 1))}
                >
                  ↓
                </button>
                <button
                  type="button"
                  className="pack-editor__btn pack-editor__btn--danger"
                  aria-label="刪除此規格"
                  data-testid={`pack-editor-remove-${index}`}
                  onClick={() => {
                    const name = String(stegaClean(row.label || '')) || `規格 ${index + 1}`
                    if (typeof window !== 'undefined' && !window.confirm(`刪除「${name}」？`)) return
                    write(rows.filter((_, i) => i !== index))
                  }}
                >
                  ×
                </button>
              </span>
            </div>
            <PackInput
              label="名稱"
              testId={`pack-editor-label-${index}`}
              value={String(stegaClean(row.label || ''))}
              onLive={(label) => patchRow(index, {label})}
              onCommit={(label) => patchRow(index, {label: label.trim()})}
            />
            <PackInput
              label="售價 (NT$)"
              numeric
              testId={`pack-editor-price-${index}`}
              value={row.price == null ? '' : String(row.price)}
              onLive={(next) => patchRow(index, {price: priceFromInput(next)})}
              onCommit={(next) => patchRow(index, {price: priceFromInput(next)})}
            />
            <PackInput
              label="價格備註（選填）"
              testId={`pack-editor-note-${index}`}
              value={String(stegaClean(row.priceNote || ''))}
              placeholder="例如：平均每盒 NT$ 330"
              onLive={(priceNote) => patchRow(index, {priceNote: priceNote || undefined})}
              onCommit={(priceNote) => patchRow(index, {priceNote: priceNote.trim() || undefined})}
            />
          </div>
        )
      })}
      <button
        type="button"
        className="pack-editor__add"
        data-testid="pack-editor-add"
        onClick={() => write([...rows, newPackRow(rows)])}
      >
        ＋ 新增規格
      </button>
    </div>
  )
}

/**
 * 畫布上的「規格」積木：精簡的規格膠囊列（像前台選規格那樣一排），
 * 直接在畫布上點膠囊改名稱／售價、按「＋ 新增規格」新增、× 刪除。
 * 寫回的就是商品的「包裝規格與售價」，右欄規格編輯器同步更新。
 */
export function ProductSpecChips({
  selectable,
  showPrice,
  showNote,
  testId,
}: {
  selectable: boolean
  showPrice: boolean
  showNote: boolean
  testId?: string
}) {
  const ctx = useProductPacks()
  const [editing, setEditing] = useState<string | null>(null)
  const [focusField, setFocusField] = useState<'label' | 'price'>('label')
  const chipRef = useRef<HTMLDivElement | null>(null)
  if (!ctx || !ctx.available) {
    return <div className="bfy-nested-chip">規格：只有商品頁會帶入「包裝規格與售價」</div>
  }
  const rows = ctx.packs
  const write = (next: ProductPackRow[]) => ctx.commit(normalizePackRows(next))
  const rowKey = (row: ProductPackRow, index: number) => String(row._key || row.packId || index)
  const patchRow = (key: string, changes: Partial<ProductPackRow>) =>
    write(rows.map((row, i) => (rowKey(row, i) === key ? {...row, ...changes} : row)))
  let firstLive = rows.findIndex(packIsLive)
  if (firstLive < 0) firstLive = 0
  const activeNote = showNote ? String(stegaClean(rows[firstLive]?.priceNote || '')).trim() : ''
  const open = (key: string, field: 'label' | 'price' = 'label') => {
    setFocusField(field)
    setEditing(key)
  }
  return (
    <div className="bfy-spec-chips" data-testid={testId}>
      <div className="bfy-spec-chips__row">
        {rows.map((row, index) => {
          const key = rowKey(row, index)
          const live = packIsLive(row)
          const label = String(stegaClean(row.label || ''))
          const on = selectable && index === firstLive
          const cls = `bfy-spec-chip${on ? ' is-on' : ''}${live ? '' : ' is-draft'}${editing === key ? ' is-editing' : ''}`
          if (editing === key) {
            return (
              <div
                key={key}
                ref={chipRef}
                className={cls}
                data-testid={`spec-chip-${index}`}
                onClick={(event) => event.stopPropagation()}
                onBlur={(event) => {
                  const next = event.relatedTarget as Node | null
                  if (!next || !event.currentTarget.contains(next)) setEditing(null)
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') setEditing(null)
                }}
              >
                <PackInput
                  compact
                  label="規格名稱"
                  placeholder="規格名稱"
                  testId={`spec-chip-label-${index}`}
                  autoFocus={focusField === 'label'}
                  value={label}
                  onEnter={() => {
                    const price = chipRef.current?.querySelector<HTMLInputElement>('.bfy-spec-chip__price-edit input')
                    if (price) price.focus()
                    else setEditing(null)
                  }}
                  onLive={(next) => patchRow(key, {label: next})}
                  onCommit={(next) => patchRow(key, {label: next.trim()})}
                />
                {showPrice ? (
                  <span className="bfy-spec-chip__price-edit">
                    <span className="bfy-spec-chip__prefix">NT$</span>
                    <PackInput
                      compact
                      numeric
                      label="售價"
                      placeholder="售價"
                      testId={`spec-chip-price-${index}`}
                      autoFocus={focusField === 'price'}
                      value={row.price == null ? '' : String(row.price)}
                      onEnter={() => setEditing(null)}
                      onLive={(next) => patchRow(key, {price: priceFromInput(next)})}
                      onCommit={(next) => patchRow(key, {price: priceFromInput(next)})}
                    />
                  </span>
                ) : null}
                <button
                  type="button"
                  className="bfy-spec-chip__remove"
                  aria-label="刪除此規格"
                  title="刪除此規格"
                  data-testid={`spec-chip-remove-${index}`}
                  onMouseDown={(event) => {
                    /** 不讓輸入框失焦（外層畫布按下時會把焦點拉回畫布，膠囊就先收起來了） */
                    event.preventDefault()
                    event.stopPropagation()
                  }}
                  onClick={() => {
                    const name = label || `規格 ${index + 1}`
                    if (typeof window !== 'undefined' && !window.confirm(`刪除「${name}」？`)) return
                    setEditing(null)
                    write(rows.filter((_, i) => i !== index))
                  }}
                >
                  ×
                </button>
              </div>
            )
          }
          return (
            <button
              key={key}
              type="button"
              className={cls}
              data-testid={`spec-chip-${index}`}
              data-pack-id={String(row.packId || '')}
              title={live ? '點一下修改名稱與售價' : '名稱與售價都填了，前台才會顯示'}
              onClick={(event) => {
                const onPrice = (event.target as HTMLElement | null)?.closest('.bfy-spec-chip__price')
                open(key, onPrice ? 'price' : 'label')
              }}
            >
              <span className="bfy-spec-chip__label">{label || '未命名'}</span>
              {showPrice ? (
                <span className="bfy-spec-chip__price">{Number(row.price) > 0 ? formatPrice(row.price) : '未填售價'}</span>
              ) : null}
            </button>
          )
        })}
        <button
          type="button"
          className="bfy-spec-chip bfy-spec-chip--add"
          data-testid="spec-chip-add"
          onClick={() => {
            const row = normalizePackRows([newPackRow(rows)])[0]
            write([...rows, row])
            open(String(row._key), 'label')
          }}
        >
          ＋ 新增規格
        </button>
      </div>
      {activeNote ? <small className="bfy-spec-chips__note">{activeNote}</small> : null}
    </div>
  )
}

/** 右欄：「規格」積木的顯示設定（可選擇、顯示售價、顯示價格備註）。 */
export function SpecBlockOptions({
  block,
  onChange,
}: {
  block: {selectable?: unknown; showPrice?: unknown; showNote?: unknown; [field: string]: unknown}
  onChange: (changes: {selectable?: boolean; showPrice?: boolean; showNote?: boolean}) => void
}) {
  const item = (field: 'selectable' | 'showPrice' | 'showNote', label: string) => (
    <label className="pack-editor__toggle">
      <input
        type="checkbox"
        data-testid={`spec-toggle-${field}`}
        checked={block[field] !== false}
        onChange={(event) => onChange({[field]: event.currentTarget.checked})}
      />
      {label}
    </label>
  )
  return (
    <div className="floating-tab-panel pack-editor" data-testid="spec-block-options">
      <div className="group-label">規格積木顯示</div>
      {item('selectable', '顧客可點選規格（單選）')}
      {item('showPrice', '顯示售價')}
      {item('showNote', '顯示價格備註')}
    </div>
  )
}

type TreeBlock = {_key?: string; _type?: string; [field: string]: unknown}

/** 依 key 在積木樹裡找積木（欄內、群組內、雙欄結構左右欄）。 */
export function findBlockInTree(root: TreeBlock | null | undefined, key: string): TreeBlock | null {
  if (!root || !key) return null
  if (root._key === key) return root
  const lists: unknown[] = [root.content, root.left, root.right, root.blocks]
  if (Array.isArray(root.columns)) {
    for (const col of root.columns as TreeBlock[]) lists.push(col?.content, col?.blocks)
  }
  for (const list of lists) {
    if (!Array.isArray(list)) continue
    for (const child of list as TreeBlock[]) {
      const hit = findBlockInTree(child, key)
      if (hit) return hit
    }
  }
  return null
}

/** 右欄要不要顯示規格編輯器：選到的積木（或選到欄內的積木）是規格類積木。 */
export function selectedSpecBlock(
  selectedBlock: TreeBlock | null | undefined,
  target?: string,
): TreeBlock | null {
  if (!selectedBlock) return null
  if (SPEC_BLOCK_TYPES.has(String(selectedBlock._type || ''))) return selectedBlock
  const match = /^nested:([^:]+)/.exec(String(target || ''))
  if (!match) return null
  const hit = findBlockInTree(selectedBlock, match[1])
  return hit && SPEC_BLOCK_TYPES.has(String(hit._type || '')) ? hit : null
}
