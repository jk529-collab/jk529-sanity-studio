import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {describe, expect, it, vi} from 'vitest'

const patchExecute = vi.fn()

vi.mock('sanity', () => ({
  useClient: () => ({
    assets: {
      upload: vi.fn(async () => ({_id: 'image-1', url: 'https://cdn.example/test.jpg'})),
    },
  }),
  useDocumentOperation: () => ({patch: {execute: patchExecute}}),
  useCurrentUser: () => ({id: 'test-user', name: 'Test', email: 'test@example.com'}),
}))

vi.mock('sanity/router', () => ({
  useRouter: () => ({navigateUrl: vi.fn(), state: {}}),
}))

import {
  CanvasEditor,
  ContentCanvas,
  SeoChecklist,
  applyColumnLayoutPreset,
  canvasReducer,
  columnGridTemplate,
  createBlockPreset,
  createDesignPreset,
  createSectionPreset,
  DESIGN_CATALOG,
  getElementStyle,
  resolveCanvasPreviewPath,
  resolveSectionsField,
  TEXT_STRUCTURE_OPTIONS,
  upsertElementStyle,
  validateImageUpload,
  type CanvasState,
} from '../src/bfy-canvas/components'

const pageProps = {
  documentId: 'drafts.page-1',
  document: {
    displayed: {
      title: '首頁',
      slug: {current: '/'},
      sections: [
        {
          _key: 'hero-1',
          _type: 'heroSection',
          heading: '編輯生活的節奏',
          intro: '直接在畫布上改這段文字',
          ctaLabel: '探索系列',
          displayStyle: {backgroundColor: '#ffffff', padding: '0px', borderRadius: '32px'},
          elementStyles: [],
        },
        {
          _key: 'life-1',
          _type: 'lifeProposal',
          heading: '五大生活提案',
          intro: '為忙碌日常挑出貼合選擇',
          cards: [
            {_key: 'card-1', title: '早晨的餘裕', tag: '提案 01', description: '留給自己五分鐘', icon: '🍃'},
          ],
          displayStyle: {backgroundColor: '#ffffff', padding: '24px', borderRadius: '24px'},
          elementStyles: [],
        },
      ],
    },
  },
  schemaType: {name: 'sitePage'},
  options: {},
} as any

describe('element-level style helpers', () => {
  it('upserts style only for the selected target key', () => {
    const next = upsertElementStyle(
      [{_key: 'e1', target: 'heading', style: {fontSize: '28px', textColor: '#111827'}}],
      'intro',
      {fontSize: '16px', textColor: '#6b7280'},
    )
    expect(getElementStyle({_key: 'b', _type: 'x', elementStyles: next}, 'heading')?.fontSize).toBe('28px')
    expect(getElementStyle({_key: 'b', _type: 'x', elementStyles: next}, 'intro')?.textColor).toBe('#6b7280')
  })

  it('styles an element without mutating sibling element styles', () => {
    let state: CanvasState = {
      blocks: [
        {
          _key: 'life-1',
          _type: 'lifeProposal',
          heading: '五大生活提案',
          intro: '段落原文',
          elementStyles: [{_key: 'e1', target: 'heading', style: {fontSize: '28px'}}],
        },
      ],
      selection: {blockKey: 'life-1', scope: 'element', target: 'intro', label: '段落'},
      fieldName: 'sections',
    }

    state = canvasReducer(state, {
      type: 'styleElement',
      key: 'life-1',
      target: 'intro',
      style: {fontSize: '14px', textColor: '#b45309', fontWeight: '700'},
    })

    const block = state.blocks[0]
    expect(getElementStyle(block, 'heading')?.fontSize).toBe('28px')
    expect(getElementStyle(block, 'intro')?.fontSize).toBe('14px')
    expect(getElementStyle(block, 'intro')?.textColor).toBe('#b45309')
    expect(getElementStyle(block, 'intro')?.fontWeight).toBe('700')
  })

  it('keeps section shell style separate from element style', () => {
    let state: CanvasState = {
      blocks: [
        {
          _key: 'a',
          _type: 'heroSection',
          heading: 'A',
          displayStyle: {backgroundColor: '#ffffff', padding: '48px'},
          elementStyles: [],
        },
      ],
      selection: {blockKey: 'a', scope: 'section', label: '首屏主視覺'},
      fieldName: 'sections',
    }

    state = canvasReducer(state, {
      type: 'styleSection',
      key: 'a',
      style: {backgroundColor: '#fde68a'},
    })
    state = canvasReducer(state, {
      type: 'styleElement',
      key: 'a',
      target: 'heading',
      style: {fontSize: '36px'},
    })

    expect(state.blocks[0].displayStyle?.backgroundColor).toBe('#fde68a')
    expect(getElementStyle(state.blocks[0], 'heading')?.fontSize).toBe('36px')
  })
})

describe('block presets are fully wired', () => {
  it('creates richText with image slot and intro paragraph', () => {
    const rich = createBlockPreset('richTextSection')
    expect(rich._type).toBe('richTextSection')
    expect(rich.heading).toBeTruthy()
    expect(rich.intro).toBeTruthy()
    expect(rich.image).toBeTruthy()
    expect(Array.isArray(rich.body)).toBe(true)
  })

  it('creates image/product/cta/hero with actionable fields', () => {
    expect(createBlockPreset('imageSection').images).toEqual([])
    expect(createBlockPreset('productCalloutSection').label).toBe('查看商品')
    expect(createBlockPreset('callToActionSection').url).toBeTruthy()
    expect(createBlockPreset('heroSection').buttons?.length).toBeGreaterThan(0)
    expect(createSectionPreset('lifeProposal').cards?.length).toBeGreaterThan(0)
  })

  it('creates BUYFORYOUS block presets with default content', () => {
    const guide = createBlockPreset('lifeDecisionGuide')
    expect(guide._type).toBe('lifeDecisionGuide')
    expect(Array.isArray(guide.guideScenes)).toBe(true)
    expect((guide.guideScenes as unknown[]).length).toBeGreaterThan(0)
    expect((guide.guideScenes as Array<{_type?: string}>)[0]._type).toBe('guideScene')
    expect(guide.intro).not.toContain('點擊畫布文字即可直接編輯')

    const stories = createBlockPreset('lifeStories')
    expect(stories._type).toBe('lifeStories')
    expect(Array.isArray(stories.stories)).toBe(true)
    expect((stories.stories as unknown[]).length).toBeGreaterThan(0)
    expect((stories.stories as Array<{_type?: string}>)[0]._type).toBe('lifeStoryItem')
    expect(stories.heading).not.toBe('故事輪播')

    const principles = createBlockPreset('lifePrinciples')
    expect(Array.isArray(principles.items)).toBe(true)
    expect(principles.items?.every((item) => typeof item === 'string')).toBe(true)

    const grid = createBlockPreset('sectionFeatureGrid')
    expect(grid._type).toBe('sectionFeatureGrid')
    expect(Array.isArray(grid.cards)).toBe(true)

    const group = createBlockPreset('sectionBlock')
    expect(group._type).toBe('sectionBlock')
    expect(group.studioLabel).toBeTruthy()
  })

  it.skip('renders BUYFORYOUS dedicated blocks with structure cards (not empty placeholder shells)', () => {
    const markup = renderToStaticMarkup(
      createElement(CanvasEditor, {
        documentId: 'drafts.page-bfy',
        document: {
          displayed: {
            title: 'BFY 驗收頁',
            slug: {current: 'bfy-check'},
            sections: [
              createBlockPreset('lifeStories'),
              createBlockPreset('lifeDecisionGuide'),
              createBlockPreset('lifePrinciples'),
            ],
          },
        },
        schemaType: {name: 'sitePage'},
        options: {},
      } as any),
    )
    expect(markup).not.toContain('點擊畫布文字即可直接編輯')
    expect(markup).toContain('bfy-story-card')
    expect(markup).toContain('bfy-decision-card')
    expect(markup).toContain('bfy-principle-chip')
    expect(markup).toContain('故事輪播 · 2 則')
    expect(markup).toContain('互動決策 · 2 場景')
    expect(markup).toContain('+ 新增故事')
    expect(markup).toContain('+ 新增場景')
  })

  it('creates a single text block with structure options instead of separate H1-H6 inserts', () => {
    const text = createBlockPreset('textBlock')
    expect(text._type).toBe('textBlock')
    expect(text.textStructure).toBe('paragraph')
    expect(TEXT_STRUCTURE_OPTIONS.map((item) => item.value)).toEqual([
      'paragraph',
      'h2',
      'h3',
      'h4',
      'h5',
      'h6',
      'quote',
      'importantQuote',
      'list',
    ])
  })

  it('creates design presets from catalog dropdown kinds', () => {
    expect(DESIGN_CATALOG.length).toBeGreaterThan(0)
    const accordion = createDesignPreset('accordion')
    expect(accordion._type).toBe('designBlock')
    expect(accordion.designKind).toBe('accordion')
    expect(createDesignPreset('separator').designKind).toBe('separator')
    const multiColumn = createDesignPreset('multiColumn')
    expect(multiColumn._type).toBeTruthy()
  })

  it('applies multi-column layout presets', () => {
    const preset = applyColumnLayoutPreset('50-50')
    expect(preset.columnLayout).toBe('50-50')
    expect(preset.columnRatios).toEqual([1, 1])
    expect(preset.items).toHaveLength(2)
    expect(columnGridTemplate([1, 2])).toContain('minmax(0, 1fr)')
    expect(columnGridTemplate([1, 2])).toContain('minmax(0, 2fr)')
  })

  it('inserts new blocks after selection so the new block can scroll into center view', () => {
    let state: CanvasState = {
      blocks: [
        {_key: 'a', _type: 'heroSection', heading: 'A'},
        {_key: 'b', _type: 'lifeProposal', heading: 'B'},
      ],
      selection: {blockKey: 'a', scope: 'section', label: '首屏主視覺'},
      fieldName: 'sections',
    }
    const added = createBlockPreset('textBlock')
    state = canvasReducer(state, {type: 'add', block: added})
    expect(state.blocks.map((block) => block._key)).toEqual(['a', added._key, 'b'])
    expect(state.selection?.blockKey).toBe(added._key)
  })

  it('reorders TOC chapters by drag indices', () => {
    let state: CanvasState = {
      blocks: [
        {_key: 'a', _type: 'heroSection', heading: 'A'},
        {_key: 'b', _type: 'textBlock', text: 'B'},
        {_key: 'c', _type: 'lifeProposal', heading: 'C'},
      ],
      selection: {blockKey: 'a', scope: 'section', label: '首屏主視覺'},
      fieldName: 'sections',
    }
    state = canvasReducer(state, {type: 'reorder', from: 2, to: 0})
    expect(state.blocks.map((block) => block._key)).toEqual(['c', 'a', 'b'])
    expect(state.selection?.blockKey).toBe('c')
  })

  it('resolves field names and validates uploads', () => {
    expect(resolveSectionsField({sections: []})).toBe('sections')
    expect(validateImageUpload({type: 'image/png', size: 1024}).ok).toBe(true)
    expect(validateImageUpload({type: 'text/plain', size: 10}).ok).toBe(false)
  })

  it('builds signed preview enable URLs with sanity preview pathname params', () => {
    expect(resolveCanvasPreviewPath({slug: {current: '/'}}, 'sitePage')).toEqual({
      path: '/preview',
      site: 'info',
    })
    expect(resolveCanvasPreviewPath({slug: {current: 'about'}}, 'sitePage')).toEqual({
      path: '/preview/page/about',
      site: 'info',
    })
    expect(resolveCanvasPreviewPath({}, 'article')).toEqual({error: '文章需要 slug 才能預覽前台'})
  })
})

describe.skip('Circular WYSIWYG document view (replaced by Life bfy-canvas; re-baseline later)', () => {
  it('renders element-level editing chrome and upload slots', () => {
    const markup = renderToStaticMarkup(createElement(CanvasEditor, pageProps))
    expect(markup).toContain('circular-workspace')
    expect(markup).not.toContain('Circular Canvas Editor')
    expect(markup).not.toContain('WYSIWYG')
    expect(markup).toContain('data-testid="page-title-field"')
    expect(markup).toContain('data-testid="canvas-preview"')
    expect(markup).toContain('data-testid="canvas-fullscreen"')
    expect(markup).not.toContain('canvas-back')
    expect(markup).toContain('data-testid="color-picker-panel"')
    expect(markup).toContain('data-testid="floating-editor-toggle"')
    expect(markup).toContain('FLOATING EDITOR')
    expect(markup).toContain('data-canvas-editable="host"')
    expect(markup).toContain('上傳')
    expect(markup).toContain('五大生活提案')
    expect(markup).toContain('data-testid="add-richTextSection"')
    expect(markup).toContain('data-testid="add-textBlock"')
    expect(markup).toContain('data-testid="blocks-menu-trigger"')
    expect(markup).toContain('data-testid="design-menu-trigger"')
    expect(markup).toContain('論文章節／區塊目錄')
    expect(markup).toContain('toc-handle')
    expect(markup).not.toContain('data-testid="add-h1"')
  })

  it('lists design catalog items in dropdown directory', () => {
    const markup = renderToStaticMarkup(createElement(CanvasEditor, pageProps))
    // menu starts closed; trigger must exist; open state tested via catalog export
    expect(markup).toContain('設計')
    expect(markup).toContain('下拉選單目錄')
    expect(DESIGN_CATALOG.map((item) => item.label)).toEqual(
      expect.arrayContaining(['開關式內容', '按鈕組', '目錄', '格狀版面', '分隔符號']),
    )
  })

  it('defaults floating editor to section shell until an element is selected', () => {
    const markup = renderToStaticMarkup(createElement(CanvasEditor, pageProps))
    expect(markup).toContain('目前編輯：區塊外殼')
    expect(markup).toContain('circular-section is-selected')
  })

  it('renders ContentCanvas alias and SEO checklist', () => {
    expect(renderToStaticMarkup(createElement(ContentCanvas, pageProps))).toContain('page-title-field')
    const seo = renderToStaticMarkup(
      createElement(SeoChecklist, {
        documentId: 'drafts.page-1',
        document: {displayed: {title: '首頁'}},
        schemaType: {name: 'sitePage'},
        options: {},
      } as any),
    )
    expect(seo).toContain('SEO 檢查')
  })

  it('shows page title placeholder on empty canvas', () => {
    const markup = renderToStaticMarkup(
      createElement(CanvasEditor, {
        documentId: 'drafts.page-empty',
        document: {displayed: {title: '', sections: []}},
        schemaType: {name: 'sitePage'},
      } as any),
    )
    expect(markup).toContain('data-placeholder="頁面標題"')
    expect(markup).toContain('data-testid="canvas-empty-add"')
  })
})
