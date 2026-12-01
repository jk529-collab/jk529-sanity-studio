import type {CSSProperties, ReactNode} from 'react'
import {BUYFORYOUS_BLOCK_REGISTRY} from './buyforyousBlockRegistry'

/** Minimal block shape for BUYFORYOUS canvas helpers (compatible with CanvasBlock). */
export type BfyBlock = {
  _key: string
  _type: string
  heading?: string
  intro?: string
  eyebrow?: string
  title?: string
  subtitle?: string
  caption?: string
  summary?: string
  studioLabel?: string
  showLabelOnSite?: boolean
  columnsDesktop?: number
  primaryLabel?: string
  secondaryLabel?: string
  actionLabel?: string
  footnote?: string
  items?: unknown[]
  cards?: Array<Record<string, unknown> & {_key?: string}>
  stories?: Array<Record<string, unknown> & {_key?: string}>
  tags?: Array<Record<string, unknown> & {_key?: string}>
  fields?: Array<Record<string, unknown> & {_key?: string}>
  guideScenes?: Array<Record<string, unknown> & {_key?: string}>
  guideBranches?: Array<Record<string, unknown> & {_key?: string}>
  products?: Array<Record<string, unknown> & {_key?: string}>
  content?: BfyBlock[]
  columns?: Array<Record<string, unknown>>
  elementStyles?: Array<{target: string; style?: Record<string, unknown>}>
  displayStyle?: Record<string, unknown>
  [key: string]: unknown
}

export const BUYFORYOUS_DEDICATED_TYPES = new Set([
  'lifeDecisionGuide',
  'lifeStories',
  'lifeCandidates',
  'lifePrinciples',
  'lifeProposals',
  'sectionFeatureGrid',
  'sectionStats',
  'sectionSteps',
  'sectionLeadCapture',
  'canvasTagGroup',
  'canvasProofCards',
  'sectionBlock',
])

export function isBuyforyousDedicatedType(type: string) {
  return BUYFORYOUS_DEDICATED_TYPES.has(type)
}

function len(value: unknown): number {
  return Array.isArray(value) ? value.length : 0
}

function text(value: unknown, fallback = ''): string {
  if (typeof value === 'string') return value
  if (value && typeof value === 'object' && 'text' in value && typeof (value as {text?: string}).text === 'string') {
    return (value as {text: string}).text
  }
  return fallback
}

function rowItems(block: BfyBlock): Array<Record<string, unknown> & {_key?: string}> {
  if (!Array.isArray(block.items)) return []
  return block.items.filter(
    (item): item is Record<string, unknown> & {_key?: string} =>
      typeof item === 'object' && item !== null,
  )
}

function stringItems(block: BfyBlock): string[] {
  if (!Array.isArray(block.items)) return []
  return block.items.map((item) => (typeof item === 'string' ? item : text(item)))
}

function keyed(items: Array<Record<string, unknown> & {_key?: string}> | undefined, index: number): string {
  return String(items?.[index]?._key || `item_${index}`)
}

/** Sanity named array members need `_type` or the form may strip them on hydrate. */
function typedItem(
  typeName: string,
  createKey: () => string,
  fields: Record<string, unknown>,
): Record<string, unknown> & {_key: string; _type: string} {
  return {_type: typeName, _key: createKey(), ...fields}
}

function EmptyHint({message}: {message: string}) {
  return <p className="bfy-empty-hint">{message}</p>
}

export function buyforyousBlockSubtitle(type: string, block?: BfyBlock): string | null {
  if (!block) return null
  switch (type) {
    case 'lifeDecisionGuide':
      return `${len(block.guideScenes)} 場景 · ${len(block.guideBranches)} 分支`
    case 'lifeStories':
      return `${len(block.stories)} 則故事`
    case 'lifeCandidates':
    case 'lifeProposals':
      return `${len(rowItems(block))} 項`
    case 'lifePrinciples':
      return `${stringItems(block).length} 則`
    case 'sectionFeatureGrid':
      return `${len(block.cards)} 張圖卡`
    case 'sectionStats':
    case 'sectionSteps':
      return `${len(rowItems(block))} 項`
    case 'sectionLeadCapture':
      return `${len(block.fields)} 欄位`
    case 'canvasTagGroup':
      return `${len(block.tags)} 標籤`
    case 'canvasProofCards':
      return `${rowItems(block).length} 張證言`
    case 'sectionBlock':
      return `${len(block.content)} 子積木`
    case 'canvasColumns':
      return `${len(block.columns)} 欄`
    case 'canvasText':
      return `${len(block.content)} 段`
    case 'canvasButtonGroup':
      return `${len(block.buttons)} 顆按鈕`
    case 'sectionHero':
      return text(block.title || block.heading, 'HERO')
    case 'richTextHTMLCSS':
      return String(block.editorMode || '富文本')
    default:
      return null
  }
}

export function buyforyousLegacyBlockHint(block: BfyBlock): string {
  const sub = buyforyousBlockSubtitle(block._type, block)
  if (sub) return sub
  if (block.heading) return String(block.heading)
  if (block.title) return String(block.title)
  if (block.intro) return String(block.intro)
  return BUYFORYOUS_BLOCK_REGISTRY[block._type]?.sub || block._type
}

export function extendBuyforyousPreset(type: string, createKey: () => string): Partial<BfyBlock> | null {
  switch (type) {
    case 'lifeDecisionGuide':
      return {
        eyebrow: '選品決策',
        heading: '找到適合你的生活節奏',
        intro: '依場景與需求，一步步縮小選擇範圍。',
        sectionId: 'decision',
        guideScenes: [
          typedItem('guideScene', createKey, {
            id: 'morning',
            label: '早晨匆忙',
            summary: '時間少、需要快速補給',
            emoji: '🌅',
            question: '你最需要什麼？',
          }),
          typedItem('guideScene', createKey, {
            id: 'night',
            label: '夜間修復',
            summary: '想放鬆、補充日常',
            emoji: '🌙',
            question: '今晚想改善什麼？',
          }),
        ],
        guideBranches: [
          typedItem('guideBranch', createKey, {
            sceneId: 'morning',
            id: 'portable',
            label: '便攜補充',
            summary: '隨身帶著走',
            productId: 'product-1',
          }),
          typedItem('guideBranch', createKey, {
            sceneId: 'night',
            id: 'restore',
            label: '舒緩修復',
            summary: '睡前儀式感',
            productId: 'product-1',
          }),
        ],
        products: [
          typedItem('guideProduct', createKey, {
            id: 'product-1',
            name: '日常機能提案',
            en: 'Daily',
            tag: '保健',
            humanTag: '先看場景',
            desc: '對齊節奏後再決定規格。',
          }),
        ],
      }
    case 'lifeStories':
      return {
        eyebrow: '真實分享',
        heading: '他們怎麼選',
        sectionId: 'stories',
        stories: [
          typedItem('lifeStoryItem', createKey, {
            tag: '日常',
            title: '忙碌媽媽的一週',
            quote: '終於找到不用思考就能堅持的選擇。',
            sharer: 'Linda',
            sharerRole: '兩寶媽',
            avatar: 'L',
          }),
          typedItem('lifeStoryItem', createKey, {
            tag: '家庭',
            title: '從「想買齊」到「先用對」',
            quote: '先選場景再看規格，購物車終於安靜了。',
            sharer: '阿惠',
            sharerRole: '雙薪家庭',
            avatar: '惠',
          }),
        ],
      }
    case 'lifeCandidates':
      return {
        eyebrow: '候選池',
        heading: '正在測試的選項',
        intro: '我們持續試用、記錄，只把真正好用的留下。',
        sectionId: 'pool',
        items: [
          typedItem('lifeCandidateItem', createKey, {
            category: '保健',
            status: '測試中',
            title: '新候選 A',
            note: '口感與便利性評估中',
          }),
          typedItem('lifeCandidateItem', createKey, {
            category: '飲食',
            status: '觀察中',
            title: '高蛋白點心',
            note: '週末試吃再決定',
          }),
        ],
      }
    case 'lifePrinciples':
      return {
        eyebrow: '我們相信',
        heading: '選品原則',
        sectionId: 'about',
        items: ['只推薦自己會用的', '成分透明、來源清楚', '適合台灣日常節奏'],
      }
    case 'lifeProposals':
      return {
        eyebrow: '生活提案',
        heading: '五大生活提案',
        intro: '為忙碌日常，挑出真正貼合的選擇',
        sectionId: 'proposals',
        items: [
          typedItem('lifeProposalItem', createKey, {
            title: '早晨的餘裕',
            tag: '提案 01',
            icon: '🍃',
            humanTag: '5 分鐘儀式',
            copy: '留一點時間給自己，再開始一天。',
            color: '#F6F1E8',
            dot: '#1A3C34',
          }),
          typedItem('lifeProposalItem', createKey, {
            title: '夜間修復',
            tag: '提案 02',
            icon: '🌙',
            humanTag: '收斂節奏',
            copy: '用可重複的小儀式，幫身體降轉速。',
            color: '#E8F0EE',
            dot: '#0B2C5C',
          }),
        ],
      }
    case 'sectionFeatureGrid':
      return {
        heading: '為什麼選我們',
        intro: '圖文並陳，快速理解核心價值。',
        columnsDesktop: 2,
        cards: [
          typedItem('featureGridCard', createKey, {
            label: '嚴選來源',
            body: '每一項都經過實際試用與比較。',
            emoji: '✓',
          }),
          typedItem('featureGridCard', createKey, {
            label: '貼近日常',
            body: '不是炫技，而是真的能融入生活。',
            emoji: '☀',
          }),
        ],
      }
    case 'sectionStats':
      return {
        heading: '用數據說話',
        intro: '關鍵指標一目了然。',
        items: [
          {_key: createKey(), value: '98%', label: '回購滿意'},
          {_key: createKey(), value: '120+', label: '試用品項'},
        ],
      }
    case 'sectionSteps':
      return {
        heading: '如何開始',
        intro: '三步驟，輕鬆上手。',
        items: [
          {_key: createKey(), title: '了解需求', body: '回答幾個簡單問題，縮小範圍。'},
          {_key: createKey(), title: '收到建議', body: '依你的生活節奏推薦適合選項。'},
          {_key: createKey(), title: '安心選購', body: '透明成分與用法，減少踩雷。'},
        ],
      }
    case 'sectionLeadCapture':
      return {
        title: '留下聯絡方式',
        subtitle: '我們會寄送精選資訊，不會過度打擾。',
        primaryLabel: '送出',
        fields: [
          {_key: createKey(), label: 'Email'},
          {_key: createKey(), label: '姓名（選填）'},
        ],
        footnote: '送出即表示同意接收電子報，可隨時取消訂閱。',
      }
    case 'canvasTagGroup':
      return {
        tags: [
          {_key: createKey(), label: '天然來源'},
          {_key: createKey(), label: '日常可用'},
        ],
      }
    case 'canvasProofCards':
      return {
        items: [
          typedItem('canvasProof', createKey, {title: '回購三次以上', subtitle: '成分清楚、口感穩定'}),
          typedItem('canvasProof', createKey, {title: '家人也愛用', subtitle: '真正融入日常習慣'}),
        ],
      }
    case 'sectionBlock':
      return {
        studioLabel: '新群組',
        showLabelOnSite: false,
        content: [],
      }
    default:
      return null
  }
}

type EditableTextProps = {
  value: string
  className?: string
  style?: CSSProperties
  selected?: boolean
  onSelect: () => void
  onCommit: (next: string) => void
}

export type BuyforyousCanvasCtx = {
  block: BfyBlock
  selection: {blockKey: string; scope: string; target?: string} | null
  EditableText: (props: EditableTextProps) => ReactNode
  elementCss: (style?: Record<string, unknown>) => CSSProperties
  getElementStyle: (target: string) => Record<string, unknown>
  isSelected: (target: string) => boolean
  selectElement: (target: string, label: string) => void
  update: (changes: Partial<BfyBlock>) => void
  createKey: () => string
  blockLabel: (type: string, block?: BfyBlock) => string
}

function SectionHeading({
  ctx,
  showIntro = true,
}: {
  ctx: BuyforyousCanvasCtx
  showIntro?: boolean
}) {
  const {block, EditableText: ET, elementCss, getElementStyle, isSelected, selectElement, update} = ctx
  return (
    <>
      {block.eyebrow !== undefined ? (
        <ET
          className="bfy-eyebrow"
          value={text(block.eyebrow)}
          style={elementCss(getElementStyle('eyebrow'))}
          selected={isSelected('eyebrow')}
          onSelect={() => selectElement('eyebrow', '小標')}
          onCommit={(eyebrow) => update({eyebrow})}
        />
      ) : null}
      <ET
        className="life-title"
        value={text(block.heading || block.title)}
        style={elementCss(getElementStyle('heading'))}
        selected={isSelected('heading')}
        onSelect={() => selectElement('heading', '標題')}
        onCommit={(heading) => update({heading, title: heading})}
      />
      {showIntro ? (
        <ET
          className="life-intro"
          value={text(block.intro || block.subtitle)}
          style={elementCss(getElementStyle('intro'))}
          selected={isSelected('intro')}
          onSelect={() => selectElement('intro', '說明')}
          onCommit={(intro) => update({intro, subtitle: intro})}
        />
      ) : null}
    </>
  )
}

function AddBar({label, onAdd}: {label: string; onAdd: () => void}) {
  return (
    <button type="button" className="array-field-bar" onClick={(e) => { e.stopPropagation(); onAdd() }}>
      + {label}
    </button>
  )
}

function RemoveBtn({onRemove}: {onRemove: () => void}) {
  return (
    <button type="button" className="array-remove-btn" onClick={(e) => { e.stopPropagation(); onRemove() }}>
      −
    </button>
  )
}

function patchArrayItem<T extends Record<string, unknown>>(
  items: T[] | undefined,
  key: string,
  patch: Partial<T>,
): T[] {
  return (items || []).map((item) => (item._key === key ? {...item, ...patch} : item))
}

export function renderBuyforyousBlock(type: string, ctx: BuyforyousCanvasCtx): ReactNode | null {
  const {block, EditableText: ET, elementCss, getElementStyle, isSelected, selectElement, update, createKey} = ctx

  if (type === 'lifeDecisionGuide') {
    const scenes = block.guideScenes || []
    const branches = block.guideBranches || []
    return (
      <div className="bfy-wrap bfy-decision">
        <div className="bfy-type-chip">🧭 互動決策 · {scenes.length} 場景 · {branches.length} 分支</div>
        <SectionHeading ctx={ctx} />
        <div className="bfy-decision-grid">
          {scenes.length === 0 ? (
            <EmptyHint message="尚無場景卡 — 點下方「新增場景」加入，畫布會顯示可編輯的決策結構（非前台點選互動）。" />
          ) : null}
          {scenes.map((scene, index) => {
            const key = String(scene._key || `scene_${index}`)
            return (
              <article key={key} className="bfy-decision-card">
                <ET
                  className="card-title"
                  value={text(scene.emoji, '📍') + ' ' + text(scene.label)}
                  style={elementCss(getElementStyle(`scene:${key}:label`))}
                  selected={isSelected(`scene:${key}:label`)}
                  onSelect={() => selectElement(`scene:${key}:label`, '場景標題')}
                  onCommit={(value) => {
                    const label = value.replace(/^.\s*/, '')
                    const guideScenes = patchArrayItem(block.guideScenes as Array<Record<string, unknown>>, key, {label})
                    update({guideScenes})
                  }}
                />
                <ET
                  className="card-desc"
                  value={text(scene.summary)}
                  style={elementCss(getElementStyle(`scene:${key}:summary`))}
                  selected={isSelected(`scene:${key}:summary`)}
                  onSelect={() => selectElement(`scene:${key}:summary`, '場景摘要')}
                  onCommit={(summary) => {
                    const guideScenes = patchArrayItem(block.guideScenes as Array<Record<string, unknown>>, key, {summary})
                    update({guideScenes})
                  }}
                />
              </article>
            )
          })}
        </div>
        <AddBar
          label="新增場景"
          onAdd={() =>
            update({
              guideScenes: [
                ...(block.guideScenes || []),
                typedItem('guideScene', createKey, {id: `scene-${createKey()}`, label: '新場景', summary: '場景說明', emoji: '✨'}),
              ],
            })
          }
        />
      </div>
    )
  }

  if (type === 'lifeStories') {
    const stories = block.stories || []
    return (
      <div className="bfy-wrap bfy-stories">
        <div className="bfy-type-chip">📖 故事輪播 · {stories.length} 則</div>
        <SectionHeading ctx={ctx} showIntro={false} />
        <div className="bfy-story-grid">
          {stories.length === 0 ? (
            <EmptyHint message="尚無故事卡 — 點下方「新增故事」加入；畫布預覽結構，輪播切換屬前台互動。" />
          ) : null}
          {stories.map((story, index) => {
            const key = String(story._key || `story_${index}`)
            return (
              <article key={key} className="bfy-story-card">
                <div className="bfy-story-card-head">
                  <ET
                    className="card-tag"
                    value={text(story.tag, '分享')}
                    style={elementCss(getElementStyle(`story:${key}:tag`))}
                    selected={isSelected(`story:${key}:tag`)}
                    onSelect={() => selectElement(`story:${key}:tag`, '分類標籤')}
                    onCommit={(tag) => {
                      const storiesNext = patchArrayItem(block.stories as Array<Record<string, unknown>>, key, {tag})
                      update({stories: storiesNext})
                    }}
                  />
                  <RemoveBtn
                    onRemove={() =>
                      update({stories: (block.stories || []).filter((item) => item._key !== key)})
                    }
                  />
                </div>
                <ET
                  className="card-title"
                  value={text(story.title)}
                  style={elementCss(getElementStyle(`story:${key}:title`))}
                  selected={isSelected(`story:${key}:title`)}
                  onSelect={() => selectElement(`story:${key}:title`, '故事標題')}
                  onCommit={(title) => {
                    const storiesNext = patchArrayItem(block.stories as Array<Record<string, unknown>>, key, {title})
                    update({stories: storiesNext})
                  }}
                />
                <ET
                  className="card-desc"
                  value={text(story.quote)}
                  style={elementCss(getElementStyle(`story:${key}:quote`))}
                  selected={isSelected(`story:${key}:quote`)}
                  onSelect={() => selectElement(`story:${key}:quote`, '引言')}
                  onCommit={(quote) => {
                    const storiesNext = patchArrayItem(block.stories as Array<Record<string, unknown>>, key, {quote})
                    update({stories: storiesNext})
                  }}
                />
                <ET
                  className="bfy-sharer"
                  value={text(story.sharer, '分享者')}
                  style={elementCss(getElementStyle(`story:${key}:sharer`))}
                  selected={isSelected(`story:${key}:sharer`)}
                  onSelect={() => selectElement(`story:${key}:sharer`, '分享者')}
                  onCommit={(sharer) => {
                    const storiesNext = patchArrayItem(block.stories as Array<Record<string, unknown>>, key, {sharer})
                    update({stories: storiesNext})
                  }}
                />
              </article>
            )
          })}
        </div>
        <AddBar
          label="新增故事"
          onAdd={() =>
            update({
              stories: [
                ...(block.stories || []),
                typedItem('lifeStoryItem', createKey, {
                  tag: '日常',
                  title: '新故事',
                  quote: '點此編輯引言。',
                  sharer: '分享者',
                }),
              ],
            })
          }
        />
      </div>
    )
  }

  if (type === 'lifeCandidates') {
    const items = rowItems(block)
    return (
      <div className="bfy-wrap bfy-candidates">
        <div className="bfy-type-chip">📋 候選清單 · {items.length} 項</div>
        <SectionHeading ctx={ctx} />
        <div className="bfy-candidate-grid">
          {items.map((item, index) => {
            const key = String(item._key || `cand_${index}`)
            return (
              <article key={key} className="bfy-candidate-card">
                <div className="bfy-candidate-meta">
                  <ET
                    className="card-tag"
                    value={text(item.category, '分類')}
                    style={elementCss(getElementStyle(`item:${key}:category`))}
                    selected={isSelected(`item:${key}:category`)}
                    onSelect={() => selectElement(`item:${key}:category`, '分類')}
                    onCommit={(category) => {
                      update({items: patchArrayItem(rowItems(block), key, {category})})
                    }}
                  />
                  <ET
                    className="bfy-status"
                    value={text(item.status, '測試中')}
                    style={elementCss(getElementStyle(`item:${key}:status`))}
                    selected={isSelected(`item:${key}:status`)}
                    onSelect={() => selectElement(`item:${key}:status`, '狀態')}
                    onCommit={(status) => {
                      update({items: patchArrayItem(rowItems(block), key, {status})})
                    }}
                  />
                  <RemoveBtn onRemove={() => update({items: rowItems(block).filter((e) => e._key !== key)})} />
                </div>
                <ET
                  className="card-title"
                  value={text(item.title)}
                  style={elementCss(getElementStyle(`item:${key}:title`))}
                  selected={isSelected(`item:${key}:title`)}
                  onSelect={() => selectElement(`item:${key}:title`, '名稱')}
                  onCommit={(title) => {
                    update({items: patchArrayItem(rowItems(block), key, {title})})
                  }}
                />
                <ET
                  className="card-desc"
                  value={text(item.note)}
                  style={elementCss(getElementStyle(`item:${key}:note`))}
                  selected={isSelected(`item:${key}:note`)}
                  onSelect={() => selectElement(`item:${key}:note`, '筆記')}
                  onCommit={(note) => {
                    update({items: patchArrayItem(rowItems(block), key, {note})})
                  }}
                />
              </article>
            )
          })}
        </div>
        <AddBar
          label="新增候選"
          onAdd={() =>
            update({
              items: [
                ...rowItems(block),
                typedItem('lifeCandidateItem', createKey, {
                  category: '保健',
                  status: '測試中',
                  title: '新候選',
                  note: '測試筆記',
                }),
              ],
            })
          }
        />
      </div>
    )
  }

  if (type === 'lifePrinciples') {
    const items = stringItems(block)
    return (
      <div className="bfy-wrap bfy-principles">
        <div className="bfy-type-chip">🏷 原則標籤 · {items.length} 則</div>
        <SectionHeading ctx={ctx} showIntro={false} />
        <div className="bfy-principle-tags">
          {items.map((item, index) => {
            const value = typeof item === 'string' ? item : text(item)
            const key = `principle_${index}`
            return (
              <span key={key} className="bfy-principle-chip">
                ✓{' '}
                <ET
                  className="bfy-principle-text"
                  value={value}
                  style={elementCss(getElementStyle(`principle:${index}`))}
                  selected={isSelected(`principle:${index}`)}
                  onSelect={() => selectElement(`principle:${index}`, '原則')}
                  onCommit={(next) => {
                    const nextItems = [...items]
                    nextItems[index] = next
                    update({items: nextItems})
                  }}
                />
                <RemoveBtn
                  onRemove={() => update({items: items.filter((_, i) => i !== index)})}
                />
              </span>
            )
          })}
        </div>
        <AddBar label="新增原則" onAdd={() => update({items: [...items, '新原則']})} />
      </div>
    )
  }

  if (type === 'lifeProposals') {
    const items = rowItems(block)
    return (
      <div className="bfy-wrap bfy-proposals">
        <div className="bfy-type-chip">🍃 提案卡網格 · {items.length} 張</div>
        <SectionHeading ctx={ctx} />
        <div className="life-grid-v2">
          {items.map((item, index) => {
            const key = String(item._key || `prop_${index}`)
            const bg = text(item.color, '#F6F1E8')
            return (
              <article key={key} className="life-card-v2" style={{background: bg}}>
                <div className="card-top">
                  <div className="card-icon">{text(item.icon, '🍃')}</div>
                  <ET
                    className="card-tag"
                    value={text(item.tag)}
                    style={elementCss(getElementStyle(`item:${key}:tag`))}
                    selected={isSelected(`item:${key}:tag`)}
                    onSelect={() => selectElement(`item:${key}:tag`, '分類短標')}
                    onCommit={(tag) => update({items: patchArrayItem(rowItems(block), key, {tag})})}
                  />
                  <RemoveBtn onRemove={() => update({items: rowItems(block).filter((e) => e._key !== key)})} />
                </div>
                <ET
                  className="card-title"
                  value={text(item.title)}
                  style={elementCss(getElementStyle(`item:${key}:title`))}
                  selected={isSelected(`item:${key}:title`)}
                  onSelect={() => selectElement(`item:${key}:title`, '提案名稱')}
                  onCommit={(title) => update({items: patchArrayItem(rowItems(block), key, {title})})}
                />
                <ET
                  className="card-desc"
                  value={text(item.copy)}
                  style={elementCss(getElementStyle(`item:${key}:copy`))}
                  selected={isSelected(`item:${key}:copy`)}
                  onSelect={() => selectElement(`item:${key}:copy`, '說明')}
                  onCommit={(copy) => update({items: patchArrayItem(rowItems(block), key, {copy})})}
                />
                <div className="card-more">{text(item.humanTag, '人味標籤')}</div>
              </article>
            )
          })}
        </div>
        <AddBar
          label="新增提案卡"
          onAdd={() =>
            update({
              items: [
                ...rowItems(block),
                typedItem('lifeProposalItem', createKey, {
                  title: '新提案',
                  tag: '提案',
                  icon: '🍃',
                  copy: '點此編輯說明。',
                  color: '#F6F1E8',
                  humanTag: '日常提案',
                }),
              ],
            })
          }
        />
      </div>
    )
  }

  if (type === 'sectionFeatureGrid') {
    const cards = block.cards || []
    const cols = Math.min(4, Math.max(1, Number(block.columnsDesktop) || 2))
    return (
      <div className="bfy-wrap bfy-features">
        <div className="bfy-type-chip">⊞ 圖卡網格 · {cards.length} 張 · {cols} 欄</div>
        <SectionHeading ctx={ctx} />
        <div className="bfy-feature-grid" style={{gridTemplateColumns: `repeat(${cols}, 1fr)`}}>
          {cards.map((card, index) => {
            const key = String(card._key || `card_${index}`)
            return (
              <article key={key} className="bfy-feature-card">
                <div className="bfy-feature-emoji">{text(card.emoji, '✦')}</div>
                <ET
                  className="card-title"
                  value={text(card.label)}
                  style={elementCss(getElementStyle(`card:${key}:label`))}
                  selected={isSelected(`card:${key}:label`)}
                  onSelect={() => selectElement(`card:${key}:label`, '圖卡標題')}
                  onCommit={(label) => update({cards: patchArrayItem(block.cards as Array<Record<string, unknown>>, key, {label})})}
                />
                <ET
                  className="card-desc"
                  value={text(card.body)}
                  style={elementCss(getElementStyle(`card:${key}:body`))}
                  selected={isSelected(`card:${key}:body`)}
                  onSelect={() => selectElement(`card:${key}:body`, '圖卡說明')}
                  onCommit={(body) => update({cards: patchArrayItem(block.cards as Array<Record<string, unknown>>, key, {body})})}
                />
                <RemoveBtn onRemove={() => update({cards: (block.cards || []).filter((e) => e._key !== key)})} />
              </article>
            )
          })}
        </div>
        <AddBar
          label="新增圖卡"
          onAdd={() =>
            update({
              cards: [
                ...(block.cards || []),
                typedItem('featureGridCard', createKey, {label: '新圖卡', body: '說明文字', emoji: '✦'}),
              ],
            })
          }
        />
      </div>
    )
  }

  if (type === 'sectionStats') {
    const items = rowItems(block)
    return (
      <div className="bfy-wrap bfy-stats">
        <div className="bfy-type-chip">📊 數據列 · {items.length} 項</div>
        <SectionHeading ctx={ctx} />
        <div className="bfy-stats-row">
          {items.map((item, index) => {
            const key = String(item._key || `stat_${index}`)
            return (
              <article key={key} className="bfy-stat-card">
                <ET
                  className="bfy-stat-value"
                  value={text(item.value)}
                  style={elementCss(getElementStyle(`item:${key}:value`))}
                  selected={isSelected(`item:${key}:value`)}
                  onSelect={() => selectElement(`item:${key}:value`, '數值')}
                  onCommit={(value) => update({items: patchArrayItem(rowItems(block), key, {value})})}
                />
                <ET
                  className="bfy-stat-label"
                  value={text(item.label)}
                  style={elementCss(getElementStyle(`item:${key}:label`))}
                  selected={isSelected(`item:${key}:label`)}
                  onSelect={() => selectElement(`item:${key}:label`, '標籤')}
                  onCommit={(label) => update({items: patchArrayItem(rowItems(block), key, {label})})}
                />
                <RemoveBtn onRemove={() => update({items: rowItems(block).filter((e) => e._key !== key)})} />
              </article>
            )
          })}
        </div>
        <AddBar
          label="新增數據"
          onAdd={() =>
            update({items: [...rowItems(block), {_key: createKey(), value: '100%', label: '新指標'}]})
          }
        />
      </div>
    )
  }

  if (type === 'sectionSteps') {
    const items = rowItems(block)
    return (
      <div className="bfy-wrap bfy-steps">
        <div className="bfy-type-chip">① 步驟流程 · {items.length} 步</div>
        <SectionHeading ctx={ctx} />
        <ol className="bfy-steps-list">
          {items.map((item, index) => {
            const key = String(item._key || `step_${index}`)
            return (
              <li key={key} className="bfy-step-item">
                <span className="bfy-step-num">{String(index + 1).padStart(2, '0')}</span>
                <div>
                  <ET
                    className="card-title"
                    value={text(item.title)}
                    style={elementCss(getElementStyle(`item:${key}:title`))}
                    selected={isSelected(`item:${key}:title`)}
                    onSelect={() => selectElement(`item:${key}:title`, '步驟標題')}
                    onCommit={(title) => update({items: patchArrayItem(rowItems(block), key, {title})})}
                  />
                  <ET
                    className="card-desc"
                    value={text(item.body || item.description)}
                    style={elementCss(getElementStyle(`item:${key}:body`))}
                    selected={isSelected(`item:${key}:body`)}
                    onSelect={() => selectElement(`item:${key}:body`, '步驟說明')}
                    onCommit={(body) => update({items: patchArrayItem(rowItems(block), key, {body, description: body})})}
                  />
                </div>
                <RemoveBtn onRemove={() => update({items: rowItems(block).filter((e) => e._key !== key)})} />
              </li>
            )
          })}
        </ol>
        <AddBar
          label="新增步驟"
          onAdd={() =>
            update({
              items: [...rowItems(block), {_key: createKey(), title: '新步驟', body: '步驟說明'}],
            })
          }
        />
      </div>
    )
  }

  if (type === 'sectionLeadCapture') {
    const fields = block.fields || []
    return (
      <div className="bfy-wrap bfy-lead">
        <div className="bfy-type-chip">📥 表單收集 · {fields.length} 欄位</div>
        <div className="bfy-lead-card">
          <ET
            className="life-title"
            value={text(block.title || block.heading)}
            style={elementCss(getElementStyle('title'))}
            selected={isSelected('title')}
            onSelect={() => selectElement('title', '表單標題')}
            onCommit={(title) => update({title, heading: title})}
          />
          <ET
            className="life-intro"
            value={text(block.subtitle || block.intro)}
            style={elementCss(getElementStyle('subtitle'))}
            selected={isSelected('subtitle')}
            onSelect={() => selectElement('subtitle', '表單說明')}
            onCommit={(subtitle) => update({subtitle, intro: subtitle})}
          />
          <div className="bfy-lead-fields">
            {fields.map((field, index) => {
              const key = String(field._key || `field_${index}`)
              return (
                <label key={key} className="bfy-lead-field">
                  <ET
                    className="bfy-field-label"
                    value={text(field.label, '欄位')}
                    style={elementCss(getElementStyle(`field:${key}:label`))}
                    selected={isSelected(`field:${key}:label`)}
                    onSelect={() => selectElement(`field:${key}:label`, '欄位名稱')}
                    onCommit={(label) => update({fields: patchArrayItem(block.fields as Array<Record<string, unknown>>, key, {label})})}
                  />
                  <span className="bfy-fake-input">{text(field.label, '輸入')}</span>
                  <RemoveBtn onRemove={() => update({fields: (block.fields || []).filter((e) => e._key !== key)})} />
                </label>
              )
            })}
          </div>
          <div className="hero-cta bfy-lead-cta">{text(block.primaryLabel || block.actionLabel, '送出')}</div>
          <AddBar
            label="新增欄位"
            onAdd={() => update({fields: [...(block.fields || []), {_key: createKey(), label: '新欄位'}]})}
          />
        </div>
      </div>
    )
  }

  if (type === 'canvasTagGroup') {
    const tags = block.tags || []
    return (
      <div className="bfy-wrap bfy-tags">
        <div className="bfy-type-chip">🏷 標籤組 · {tags.length} 個</div>
        <div className="bfy-tag-list">
          {tags.map((tag, index) => {
            const key = String(tag._key || `tag_${index}`)
            return (
              <span key={key} className="bfy-tag-chip">
                ✓{' '}
                <ET
                  className="bfy-tag-text"
                  value={text(tag.label)}
                  style={elementCss(getElementStyle(`tag:${key}:label`))}
                  selected={isSelected(`tag:${key}:label`)}
                  onSelect={() => selectElement(`tag:${key}:label`, '標籤')}
                  onCommit={(label) => update({tags: patchArrayItem(block.tags as Array<Record<string, unknown>>, key, {label})})}
                />
                <RemoveBtn onRemove={() => update({tags: (block.tags || []).filter((e) => e._key !== key)})} />
              </span>
            )
          })}
        </div>
        <AddBar label="新增標籤" onAdd={() => update({tags: [...(block.tags || []), {_key: createKey(), label: '新標籤'}]})} />
      </div>
    )
  }

  if (type === 'canvasProofCards') {
    const items = rowItems(block)
    return (
      <div className="bfy-wrap bfy-proofs">
        <div className="bfy-type-chip">💬 證言卡 · {items.length} 張</div>
        <div className="bfy-proof-grid">
          {items.map((item, index) => {
            const key = String(item._key || `proof_${index}`)
            return (
              <article key={key} className="bfy-proof-card">
                <ET
                  className="card-title"
                  value={text(item.title)}
                  style={elementCss(getElementStyle(`item:${key}:title`))}
                  selected={isSelected(`item:${key}:title`)}
                  onSelect={() => selectElement(`item:${key}:title`, '證言標題')}
                  onCommit={(title) => update({items: patchArrayItem(rowItems(block), key, {title})})}
                />
                <ET
                  className="card-desc"
                  value={text(item.subtitle)}
                  style={elementCss(getElementStyle(`item:${key}:subtitle`))}
                  selected={isSelected(`item:${key}:subtitle`)}
                  onSelect={() => selectElement(`item:${key}:subtitle`, '證言副標')}
                  onCommit={(subtitle) => update({items: patchArrayItem(rowItems(block), key, {subtitle})})}
                />
                <RemoveBtn onRemove={() => update({items: rowItems(block).filter((e) => e._key !== key)})} />
              </article>
            )
          })}
        </div>
        <AddBar
          label="新增證言"
          onAdd={() =>
            update({
              items: [
                ...rowItems(block),
                typedItem('canvasProof', createKey, {title: '新證言', subtitle: '副標說明'}),
              ],
            })
          }
        />
      </div>
    )
  }

  if (type === 'sectionBlock') {
    const children = block.content || []
    return (
      <div className="bfy-wrap bfy-section-block">
        <div className="bfy-type-chip">▢ 群組 · {children.length} 子積木</div>
        <ET
          className="bfy-group-label"
          value={text(block.studioLabel, '群組')}
          style={elementCss(getElementStyle('studioLabel'))}
          selected={isSelected('studioLabel')}
          onSelect={() => selectElement('studioLabel', '群組標籤')}
          onCommit={(studioLabel) => update({studioLabel})}
        />
        <div className="bfy-nested-list">
          {children.length ? (
            children.map((child) => (
              <div key={child._key} className="bfy-nested-chip">
                <span className="bfy-nested-icon">{BUYFORYOUS_BLOCK_REGISTRY[child._type]?.icon || '◇'}</span>
                <span>{ctx.blockLabel(child._type, child)}</span>
              </div>
            ))
          ) : (
            <p className="bfy-empty-hint">群組內尚無積木 — 請在右側表單或舊版編輯器新增。</p>
          )}
        </div>
      </div>
    )
  }

  return null
}
