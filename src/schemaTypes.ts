import {defineArrayMember, defineField, defineType} from 'sanity'
import {buyforyousSectionTypes} from './buyforyous/schemas/index'

const seo = defineType({
  name: 'seo', title: 'SEO 設定', type: 'object',
  fields: [
    defineField({name: 'metaTitle', title: 'SEO 標題', type: 'string', validation: (Rule) => Rule.max(60).warning('建議控制在 60 字元內。')}),
    defineField({name: 'metaDescription', title: 'Meta description', type: 'text', rows: 3, validation: (Rule) => Rule.max(160).warning('建議控制在 160 字元內。')}),
    defineField({name: 'canonicalUrl', title: 'Canonical URL（選填）', type: 'url'}),
    defineField({name: 'noIndex', title: '禁止搜尋引擎索引', type: 'boolean', initialValue: false}),
  ],
})

const accessibilityImage = defineArrayMember({
  type: 'image', options: {hotspot: true},
  fields: [defineField({name: 'alt', title: '替代文字', type: 'string', validation: (Rule) => Rule.required().warning('圖片需要替代文字以符合可近用性與 SEO。')})],
})

const blockDisplayStyle = defineType({
  name: 'blockDisplayStyle', title: '區塊樣式', type: 'object',
  fields: [
    defineField({name: 'textAlign', title: '文字對齊', type: 'string', options: {list: [{title: '靠左', value: 'left'}, {title: '置中', value: 'center'}, {title: '靠右', value: 'right'}]}}),
    defineField({name: 'textColor', title: '文字色彩', type: 'string', validation: (Rule) => Rule.regex(/^$|^#[0-9A-Fa-f]{3,8}$/, {name: '色碼'}).warning('請使用 #RRGGBB 或 #RRGGBBAA 色碼。')}),
    defineField({name: 'fontSize', title: '文字大小', type: 'string', options: {list: [{title: '小（14px）', value: '14px'}, {title: '標準（16px）', value: '16px'}, {title: '大（20px）', value: '20px'}, {title: '特大（28px）', value: '28px'}]}}),
    defineField({name: 'fontWeight', title: '文字粗細', type: 'string', options: {list: [{title: '一般', value: '400'}, {title: '中等', value: '500'}, {title: '半粗', value: '600'}, {title: '粗體', value: '700'}]}}),
    defineField({name: 'lineHeight', title: '行高', type: 'string', description: '例如 1.6 或 28px。', validation: (Rule) => Rule.regex(/^$|^[0-9.]+(px|rem|em|%)?$/, {name: 'CSS 長度'}).warning('請使用數字或 px、rem、em、% 單位。')}),
    defineField({name: 'letterSpacing', title: '字距', type: 'string', description: '例如 0.04em 或 1px。', validation: (Rule) => Rule.regex(/^$|^-?[0-9.]+(px|rem|em|%)?$/, {name: 'CSS 長度'}).warning('請使用數字或 px、rem、em、% 單位。')}),
    defineField({name: 'backgroundColor', title: '背景色彩', type: 'string', validation: (Rule) => Rule.regex(/^$|^#[0-9A-Fa-f]{3,8}$/, {name: '色碼'}).warning('請使用 #RRGGBB 或 #RRGGBBAA 色碼。')}),
    defineField({name: 'padding', title: '內距', type: 'string', description: '例如 24px 或 1.5rem。', validation: (Rule) => Rule.regex(/^$|^[0-9.]+(px|rem|em|%)?(\s+[0-9.]+(px|rem|em|%)?){0,3}$/, {name: 'CSS 長度'}).warning('僅接受數字與 px、rem、em、% 單位。')}),
    defineField({name: 'margin', title: '外距', type: 'string', description: '例如 16px 或 1rem。', validation: (Rule) => Rule.regex(/^$|^[0-9.]+(px|rem|em|%)?(\s+[0-9.]+(px|rem|em|%)?){0,3}$/, {name: 'CSS 長度'}).warning('僅接受數字與 px、rem、em、% 單位。')}),
    defineField({name: 'border', title: '舊版邊框', type: 'string', description: '保留既有完整 CSS 邊框值，例如 1px solid #D1D5DB。', validation: (Rule) => Rule.max(80)}),
    defineField({name: 'borderColor', title: '邊框顏色', type: 'string', validation: (Rule) => Rule.regex(/^$|^#[0-9A-Fa-f]{3,8}$/, {name: '色碼'}).warning('請使用 #RRGGBB 或 #RRGGBBAA 色碼。')}),
    defineField({name: 'borderStyle', title: '邊框樣式', type: 'string', options: {list: [{title: '無', value: 'none'}, {title: '實線', value: 'solid'}, {title: '虛線', value: 'dashed'}, {title: '點線', value: 'dotted'}, {title: '雙線', value: 'double'}]}}),
    defineField({name: 'borderWidth', title: '邊框粗細', type: 'string', description: '例如 1px 或 0.1rem。', validation: (Rule) => Rule.regex(/^$|^[0-9.]+(px|rem|em|%)$/, {name: 'CSS 長度'}).warning('請使用數字與 px、rem、em、% 單位。')}),
    defineField({name: 'borderRadius', title: '圓角半徑', type: 'string', description: '例如 12px。', validation: (Rule) => Rule.regex(/^$|^[0-9.]+(px|rem|em|%)?$/, {name: 'CSS 長度'}).warning('僅接受數字與 px、rem、em、% 單位。')}),
    defineField({name: 'highlightColor', title: '高亮背景', type: 'string', validation: (Rule) => Rule.regex(/^$|^#[0-9A-Fa-f]{3,8}$/, {name: '色碼'}).warning('請使用 #RRGGBB 或 #RRGGBBAA 色碼。')}),
    defineField({name: 'opacity', title: '不透明度', type: 'string', description: '例如 100% 或 80%。', validation: (Rule) => Rule.regex(/^$|^[0-9]{1,3}%?$/, {name: '百分比'}).warning('請使用 0–100 的百分比。')}),
    defineField({name: 'fontStyle', title: '字體樣式', type: 'string', options: {list: [{title: '一般', value: 'normal'}, {title: '斜體', value: 'italic'}]}}),
    defineField({name: 'textDecoration', title: '文字裝飾', type: 'string', options: {list: [{title: '無', value: 'none'}, {title: '底線', value: 'underline'}, {title: '刪除線', value: 'line-through'}]}}),
  ],
})

const advancedMarkup = defineType({
  name: 'advancedMarkup', title: '進階 HTML／CSS', type: 'object',
  fields: [
    defineField({name: 'html', title: 'HTML 片段', type: 'text', rows: 8, description: '僅限進階使用者。預覽會在隔離沙箱中呈現，script、iframe 與事件屬性不會執行。', validation: (Rule) => Rule.custom((value) => !value || (!/<\s*script/i.test(value) && !/<\s*iframe/i.test(value) && !/\son\w+\s*=/i.test(value) && !/javascript\s*:/i.test(value)) || 'HTML 不允許 script、iframe、事件屬性或 javascript: 連結。')}),
    defineField({name: 'css', title: 'CSS 屬性', type: 'text', rows: 6, description: '僅作用於此區塊的隔離預覽；不接受 @import、url()、expression() 或 position: fixed。', validation: (Rule) => Rule.custom((value) => !value || (!/@import|url\s*\(|expression\s*\(|position\s*:\s*fixed/i.test(value)) || 'CSS 包含不允許的規則。')}),
  ],
})

const elementStyleEntry = defineType({
  name: 'elementStyleEntry', title: '元素樣式項目', type: 'object',
  fields: [
    defineField({name: 'target', title: '目標鍵', type: 'string', validation: (Rule) => Rule.required()}),
    defineField({name: 'style', title: '樣式', type: 'blockDisplayStyle'}),
  ],
  preview: {select: {title: 'target'}},
})

const visualFields = () => [
  defineField({name: 'displayStyle', title: '區塊外殼樣式', type: 'blockDisplayStyle', options: {collapsible: true, collapsed: true}}),
  defineField({
    name: 'elementStyles',
    title: '元素樣式（標題／段落等）',
    type: 'array',
    of: [defineArrayMember({type: 'elementStyleEntry'})],
    description: '僅套用到畫布中被選取的標題、段落、按鈕等元素，不影響未選中內容。',
  }),
  defineField({name: 'advancedMarkup', title: 'HTML／CSS 進階預覽', type: 'advancedMarkup', options: {collapsible: true, collapsed: true}}),
]

const heroButton = defineType({
  name: 'heroButton', title: 'HERO 按鈕', type: 'object',
  fields: [
    defineField({name: 'label', title: '按鈕文字', type: 'string', validation: (Rule) => Rule.required()}),
    defineField({name: 'url', title: '連結', type: 'url'}),
  ],
  preview: {select: {title: 'label', subtitle: 'url'}},
})

const hero = defineType({
  name: 'heroSection', title: 'HERO', type: 'object',
  fields: [
    defineField({name: 'eyebrow', title: '眉標', type: 'string'}),
    defineField({name: 'heading', title: '主標題', type: 'string', validation: (Rule) => Rule.required()}),
    defineField({
      name: 'headingStructure',
      title: '主標題文字結構',
      type: 'string',
      options: {
        list: [
          {title: '段落 Paragraph', value: 'paragraph'},
          {title: '引文 Blockquote', value: 'blockquote'},
          {title: '標題 H1', value: 'h1'},
          {title: '標題 H2', value: 'h2'},
          {title: '標題 H3', value: 'h3'},
          {title: '標題 H4', value: 'h4'},
          {title: '標題 H5', value: 'h5'},
          {title: '標題 H6', value: 'h6'},
        ],
      },
      initialValue: 'h1',
    }),
    defineField({name: 'summary', title: '摘要', type: 'text', rows: 3}),
    defineField({name: 'intro', title: '段落說明', type: 'text', rows: 3, description: 'HERO 副標／段落，可獨立設定文字階層。'}),
    defineField({
      name: 'introStructure',
      title: '段落文字結構',
      type: 'string',
      options: {
        list: [
          {title: '段落 Paragraph', value: 'paragraph'},
          {title: '引文 Blockquote', value: 'blockquote'},
          {title: '標題 H1', value: 'h1'},
          {title: '標題 H2', value: 'h2'},
          {title: '標題 H3', value: 'h3'},
          {title: '標題 H4', value: 'h4'},
          {title: '標題 H5', value: 'h5'},
          {title: '標題 H6', value: 'h6'},
        ],
      },
      initialValue: 'paragraph',
    }),
    defineField({name: 'image', title: '主視覺圖片', type: 'image', options: {hotspot: true}, fields: [defineField({name: 'alt', title: '替代文字', type: 'string', validation: (Rule) => Rule.required()})]}),
    defineField({
      name: 'buttons',
      title: '行動按鈕',
      type: 'array',
      of: [defineArrayMember({type: 'heroButton'})],
      description: '可新增多個按鈕；畫布上以 ＋ 增減。',
    }),
    defineField({name: 'ctaLabel', title: '行動按鈕文字（舊版）', type: 'string', hidden: ({parent}) => Array.isArray(parent?.buttons) && parent.buttons.length > 0}),
    defineField({name: 'ctaUrl', title: '行動按鈕連結（舊版）', type: 'url', hidden: ({parent}) => Array.isArray(parent?.buttons) && parent.buttons.length > 0}),
    ...visualFields(),
  ],
  preview: {select: {title: 'heading', subtitle: 'eyebrow', media: 'image'}},
})

const richText = defineType({
  name: 'richTextSection', title: '圖文內容', type: 'object',
  fields: [
    defineField({name: 'heading', title: '區塊標題', type: 'string'}),
    defineField({name: 'intro', title: '段落說明', type: 'text', rows: 4, description: '畫布所見即所得編輯的段落；會與內文同步。'}),
    defineField({
      name: 'image',
      title: '配圖',
      type: 'image',
      options: {hotspot: true},
      fields: [defineField({name: 'alt', title: '替代文字', type: 'string', validation: (Rule) => Rule.required().warning('圖片需要替代文字。')})],
    }),
    defineField({name: 'body', title: '內文', type: 'array', of: [defineArrayMember({type: 'block'}), accessibilityImage]}),
    ...visualFields(),
  ],
  preview: {select: {title: 'heading', media: 'image'}, prepare: ({title, media}) => ({title: title || '圖文內容', media})},
})

const imageSection = defineType({
  name: 'imageSection', title: '圖片／圖集', type: 'object',
  fields: [
    defineField({name: 'image', title: '主圖（單張）', type: 'image', options: {hotspot: true}, fields: [defineField({name: 'alt', title: '替代文字', type: 'string', validation: (Rule) => Rule.required()})]}),
    defineField({
      name: 'images',
      title: '圖庫（多張）',
      type: 'array',
      of: [accessibilityImage],
      description: '支援一次多選上傳；畫布以格狀顯示。',
    }),
    defineField({name: 'caption', title: '圖片說明', type: 'string'}),
    defineField({name: 'layout', title: '版型', type: 'string', options: {list: [{title: '寬幅', value: 'wide'}, {title: '內文寬度', value: 'content'}, {title: '靠左', value: 'left'}]}, initialValue: 'content'}),
    ...visualFields(),
  ],
  preview: {select: {title: 'caption', media: 'image'}, prepare: ({title, media}) => ({title: title || '圖片區塊', media})},
})

const videoSection = defineType({
  name: 'videoSection', title: '影片', type: 'object',
  fields: [
    defineField({name: 'heading', title: '影片標題', type: 'string'}),
    defineField({name: 'videoUrl', title: 'HTTPS 影片網址', type: 'url', validation: (Rule) => Rule.uri({scheme: ['https']}).warning('請使用 HTTPS 影片網址。')}),
    ...visualFields(),
  ],
  preview: {select: {title: 'heading', subtitle: 'videoUrl'}, prepare: ({title, subtitle}) => ({title: title || '影片', subtitle})},
})

const cta = defineType({
  name: 'callToActionSection', title: 'CTA 行動按鈕', type: 'object',
  fields: [
    defineField({name: 'heading', title: '標題', type: 'string', validation: (Rule) => Rule.required()}),
    defineField({name: 'body', title: '說明', type: 'text', rows: 3}),
    defineField({name: 'label', title: '按鈕文字', type: 'string', validation: (Rule) => Rule.required()}),
    defineField({name: 'url', title: '按鈕連結', type: 'url', validation: (Rule) => Rule.required()}),
    ...visualFields(),
  ],
  preview: {select: {title: 'heading', subtitle: 'label'}, prepare: ({title, subtitle}) => ({title: title || 'CTA', subtitle})},
})

const productCallout = defineType({
  name: 'productCalloutSection', title: '商品卡', type: 'object',
  fields: [
    defineField({name: 'product', title: '選擇商品', type: 'reference', to: [{type: 'product'}]}),
    defineField({name: 'heading', title: '畫布顯示標題', type: 'string', description: '未選商品參考時，畫布以此標題顯示。'}),
    defineField({
      name: 'image',
      title: '畫布商品圖',
      type: 'image',
      options: {hotspot: true},
      fields: [defineField({name: 'alt', title: '替代文字', type: 'string'})],
    }),
    defineField({name: 'label', title: '行動文字', type: 'string', initialValue: '查看商品'}),
    defineField({name: 'overrideSummary', title: '自訂短說明（選填）', type: 'text', rows: 2}),
    ...visualFields(),
  ],
  preview: {select: {title: 'product.title', fallback: 'heading', subtitle: 'label', media: 'image'}, prepare: ({title, fallback, subtitle, media}) => ({title: title || fallback || '商品卡', subtitle, media})},
})

const productGrid = defineType({
  name: 'productGridSection', title: '商品列表', type: 'object',
  fields: [
    defineField({name: 'heading', title: '區塊標題', type: 'string', initialValue: '熱門商品'}),
    defineField({name: 'summary', title: '區塊說明', type: 'text', rows: 2}),
    defineField({name: 'products', title: '商品', type: 'array', of: [defineArrayMember({type: 'reference', to: [{type: 'product'}]})]}),
    defineField({name: 'columns', title: '欄數', type: 'number', options: {list: [2, 3, 4]}, initialValue: 3}),
    defineField({name: 'cardActionLabel', title: '商品卡按鈕文字', type: 'string', initialValue: '查看商品'}),
  ],
  preview: {select: {title: 'heading'}, prepare: ({title}) => ({title: title || '商品列表'})},
})

const productDetail = defineType({
  name: 'productDetailSection', title: '商品詳情', type: 'object',
  fields: [
    defineField({name: 'product', title: '選擇商品', type: 'reference', to: [{type: 'product'}], validation: (Rule) => Rule.required()}),
    defineField({name: 'showVariants', title: '顯示規格選擇', type: 'boolean', initialValue: true}),
    defineField({name: 'showCommercePrice', title: '顯示商務系統價格', type: 'boolean', initialValue: true}),
    defineField({name: 'addToCartLabel', title: '加入購物車文字', type: 'string', initialValue: '加入購物車'}),
    defineField({name: 'buyNowLabel', title: '立即購買文字', type: 'string', initialValue: '立即購買'}),
  ],
  preview: {select: {title: 'product.title', subtitle: 'addToCartLabel', media: 'product.mainImage'}, prepare: ({title, subtitle, media}) => ({title: title || '商品詳情', subtitle, media})},
})

const cart = defineType({
  name: 'cartSection', title: '購物車入口', type: 'object',
  fields: [
    defineField({name: 'heading', title: '標題', type: 'string', initialValue: '你的購物車'}),
    defineField({name: 'emptyMessage', title: '空購物車提示', type: 'string', initialValue: '購物車目前是空的。'}),
    defineField({name: 'checkoutLabel', title: '結帳按鈕文字', type: 'string', initialValue: '前往結帳'}),
    defineField({name: 'cartPath', title: '購物車路徑／事件識別', type: 'string', initialValue: '/cart', description: '由前台商務後端接手，Studio 不保存購物車內容。'}),
  ],
  preview: {select: {title: 'heading', subtitle: 'cartPath'}, prepare: ({title, subtitle}) => ({title: title || '購物車入口', subtitle})},
})

const mediaGallery = defineType({
  name: 'mediaGallerySection', title: '媒體圖庫', type: 'object',
  fields: [
    defineField({name: 'heading', title: '圖庫標題', type: 'string'}),
    defineField({name: 'images', title: '圖庫圖片', type: 'array', of: [accessibilityImage]}),
    defineField({name: 'columns', title: '欄數', type: 'number', options: {list: [2, 3, 4]}, initialValue: 3}),
    defineField({name: 'showCaptions', title: '顯示圖片說明', type: 'boolean', initialValue: true}),
  ],
  preview: {select: {title: 'heading', media: 'images.0'}, prepare: ({title, media}) => ({title: title || '媒體圖庫', media})},
})

const storeSearch = defineType({
  name: 'storeSearchSection', title: '商店搜尋', type: 'object',
  fields: [
    defineField({name: 'placeholder', title: '搜尋提示文字', type: 'string', initialValue: '搜尋商品'}),
    defineField({name: 'buttonLabel', title: '搜尋按鈕文字', type: 'string', initialValue: '搜尋'}),
    defineField({name: 'searchPath', title: '搜尋路徑／事件識別', type: 'string', initialValue: '/search'}),
  ],
  preview: {select: {title: 'placeholder', subtitle: 'searchPath'}, prepare: ({title, subtitle}) => ({title: '商店搜尋', subtitle: title || subtitle})},
})

const beforeAfter = defineType({
  name: 'beforeAfterSection', title: 'Before／After 對照', type: 'object',
  fields: [defineField({name: 'heading', title: '區塊標題', type: 'string', initialValue: '改變前後'}), defineField({name: 'beforeImage', title: 'Before 圖片', type: 'image', options: {hotspot: true}}), defineField({name: 'afterImage', title: 'After 圖片', type: 'image', options: {hotspot: true}}), defineField({name: 'beforeLabel', title: 'Before 標籤', type: 'string', initialValue: 'Before'}), defineField({name: 'afterLabel', title: 'After 標籤', type: 'string', initialValue: 'After'}), defineField({name: 'description', title: '說明', type: 'text', rows: 3})],
  preview: {select: {title: 'heading', media: 'afterImage'}, prepare: ({title, media}) => ({title: title || 'Before／After 對照', media})},
})

const pricing = defineType({
  name: 'pricingSection', title: '方案報價', type: 'object',
  fields: [defineField({name: 'heading', title: '區塊標題', type: 'string', initialValue: '選擇適合你的方案'}), defineField({name: 'summary', title: '區塊說明', type: 'text', rows: 2}), defineField({name: 'plans', title: '方案', type: 'array', of: [defineArrayMember({type: 'object', fields: [defineField({name: 'name', title: '方案名稱', type: 'string'}), defineField({name: 'price', title: '價格文字', type: 'string'}), defineField({name: 'description', title: '方案說明', type: 'text', rows: 2}), defineField({name: 'features', title: '特色', type: 'array', of: [defineArrayMember({type: 'string'})]}), defineField({name: 'ctaLabel', title: '按鈕文字', type: 'string', initialValue: '選擇方案'}), defineField({name: 'ctaUrl', title: '按鈕連結', type: 'url'}), defineField({name: 'featured', title: '推薦方案', type: 'boolean', initialValue: false})]})]})],
  preview: {select: {title: 'heading'}, prepare: ({title}) => ({title: title || '方案報價'})},
})

const quoteForm = defineType({
  name: 'quoteFormSection', title: '估價彈窗／智能表單', type: 'object',
  fields: [defineField({name: 'heading', title: '標題', type: 'string', initialValue: '取得專屬報價'}), defineField({name: 'summary', title: '說明', type: 'text', rows: 3}), defineField({name: 'buttonLabel', title: '開啟按鈕文字', type: 'string', initialValue: '立即估價'}), defineField({name: 'submitLabel', title: '送出按鈕文字', type: 'string', initialValue: '送出需求'}), defineField({name: 'submitPath', title: '送出路徑／事件識別', type: 'string', initialValue: '/api/quote'})],
  preview: {select: {title: 'heading'}, prepare: ({title}) => ({title: title || '估價彈窗／智能表單'})},
})

const caseStudy = defineType({name: 'caseStudySection', title: '案例展示', type: 'object', fields: [defineField({name: 'heading', title: '區塊標題', type: 'string', initialValue: '成功案例'}), defineField({name: 'cases', title: '案例', type: 'array', of: [defineArrayMember({type: 'object', fields: [defineField({name: 'title', title: '案例標題', type: 'string'}), defineField({name: 'client', title: '客戶／品牌', type: 'string'}), defineField({name: 'summary', title: '案例摘要', type: 'text', rows: 3}), defineField({name: 'image', title: '案例圖片', type: 'image', options: {hotspot: true}}), defineField({name: 'url', title: '案例連結', type: 'url'})]})]})], preview: {select: {title: 'heading'}, prepare: ({title}) => ({title: title || '案例展示'})}})
const testimonial = defineType({name: 'testimonialSection', title: '真實客戶回饋', type: 'object', fields: [defineField({name: 'heading', title: '區塊標題', type: 'string', initialValue: '客戶怎麼說'}), defineField({name: 'items', title: '客戶回饋', type: 'array', of: [defineArrayMember({type: 'object', fields: [defineField({name: 'quote', title: '回饋內容', type: 'text', rows: 4}), defineField({name: 'name', title: '姓名', type: 'string'}), defineField({name: 'role', title: '職稱／公司', type: 'string'}), defineField({name: 'rating', title: '評分', type: 'number'})]})]})], preview: {select: {title: 'heading'}, prepare: ({title}) => ({title: title || '真實客戶回饋'})}})
const lineContact = defineType({name: 'lineContactSection', title: 'LINE 聯繫入口', type: 'object', fields: [defineField({name: 'heading', title: '標題', type: 'string', initialValue: '需要協助嗎？'}), defineField({name: 'summary', title: '說明', type: 'text', rows: 2}), defineField({name: 'buttonLabel', title: '按鈕文字', type: 'string', initialValue: '加入 LINE 好友'}), defineField({name: 'lineUrl', title: 'LINE 連結', type: 'url'}), defineField({name: 'qrCode', title: 'QR Code', type: 'image'})], preview: {select: {title: 'heading', media: 'qrCode'}, prepare: ({title, media}) => ({title: title || 'LINE 聯繫入口', media})}})
const video = defineType({name: 'videoSection', title: '影片', type: 'object', fields: [defineField({name: 'heading', title: '影片標題', type: 'string'}), defineField({name: 'url', title: '影片網址', type: 'url'}), defineField({name: 'videoFile', title: '影片檔案（選填）', type: 'file', options: {accept: 'video/*'}}), defineField({name: 'poster', title: '封面圖片', type: 'image', options: {hotspot: true}}), defineField({name: 'caption', title: '影片說明', type: 'text', rows: 2}), defineField({name: 'autoplay', title: '自動播放（需靜音）', type: 'boolean', initialValue: false})], preview: {select: {title: 'heading', media: 'poster'}, prepare: ({title, media}) => ({title: title || '影片', media})}})
const htmlCss = defineType({name: 'htmlCssSection', title: 'HTML／CSS 進階區塊', type: 'object', fields: [defineField({name: 'label', title: '編輯器標籤', type: 'string', initialValue: '進階自訂區塊'}), defineField({name: 'html', title: 'HTML', type: 'text', rows: 10}), defineField({name: 'css', title: 'CSS', type: 'text', rows: 10}), defineField({name: 'scriptAllowed', title: '允許前台腳本', type: 'boolean', initialValue: false})], preview: {select: {title: 'label'}, prepare: ({title}) => ({title: title || 'HTML／CSS 進階區塊'})}})

const faq = defineType({
  name: 'faqSection', title: '常見問題', type: 'object',
  fields: [
    defineField({name: 'heading', title: '區塊標題', type: 'string', initialValue: '常見問題'}),
    defineField({name: 'items', title: '問題項目', type: 'array', of: [defineArrayMember({type: 'object', fields: [defineField({name: 'question', title: '問題', type: 'string', validation: (Rule) => Rule.required()}), defineField({name: 'answer', title: '回答', type: 'text', rows: 4, validation: (Rule) => Rule.required()})]})]}),
    ...visualFields(),
  ],
  preview: {select: {title: 'heading'}, prepare: ({title}) => ({title: title || '常見問題'})},
})

const customMarkupSection = defineType({
  name: 'customMarkupSection', title: 'HTML／CSS 進階區塊', type: 'object',
  fields: [
    defineField({name: 'heading', title: '區塊標題（選填）', type: 'string'}),
    defineField({name: 'advancedMarkup', title: 'HTML／CSS 進階預覽', type: 'advancedMarkup', validation: (Rule) => Rule.required()}),
    defineField({name: 'displayStyle', title: '顯示樣式', type: 'blockDisplayStyle', options: {collapsible: true, collapsed: true}}),
  ],
  preview: {select: {title: 'heading'}, prepare: ({title}) => ({title: title || 'HTML／CSS 進階區塊'})},
})

const beforeAfterSection = defineType({
  name: 'beforeAfterSection', title: 'Before／After 對照滑桿', type: 'object',
  fields: [
    defineField({name: 'heading', title: '區塊標題', type: 'string', initialValue: '改造前後對照'}),
    defineField({name: 'description', title: '說明', type: 'text', rows: 3}),
    defineField({name: 'beforeImage', title: 'Before 圖片', type: 'image', options: {hotspot: true}, fields: [defineField({name: 'alt', title: '替代文字', type: 'string', validation: (Rule) => Rule.required()})], validation: (Rule) => Rule.required()}),
    defineField({name: 'afterImage', title: 'After 圖片', type: 'image', options: {hotspot: true}, fields: [defineField({name: 'alt', title: '替代文字', type: 'string', validation: (Rule) => Rule.required()})], validation: (Rule) => Rule.required()}),
    defineField({name: 'beforeLabel', title: 'Before 標籤', type: 'string', initialValue: '改造前'}),
    defineField({name: 'afterLabel', title: 'After 標籤', type: 'string', initialValue: '改造後'}),
    ...visualFields(),
  ],
  preview: {select: {title: 'heading', media: 'afterImage'}, prepare: ({title, media}) => ({title: title || 'Before／After 對照', media})},
})

const pricingPlan = defineType({
  name: 'pricingPlan', title: '方案項目', type: 'object',
  fields: [
    defineField({name: 'name', title: '方案名稱', type: 'string', validation: (Rule) => Rule.required()}),
    defineField({name: 'price', title: '參考價格（TWD）', type: 'number', validation: (Rule) => Rule.min(0)}),
    defineField({name: 'priceSuffix', title: '價格後綴', type: 'string', initialValue: '起'}),
    defineField({name: 'description', title: '說明', type: 'text', rows: 2}),
    defineField({name: 'features', title: '包含項目', type: 'array', of: [defineArrayMember({type: 'string'})]}),
    defineField({name: 'badge', title: '標籤（選填）', type: 'string'}),
    defineField({name: 'highlighted', title: '凸顯此方案', type: 'boolean', initialValue: false}),
    defineField({name: 'ctaLabel', title: '按鈕文字', type: 'string', initialValue: '取得估價'}),
  ],
  preview: {select: {title: 'name', subtitle: 'price'}, prepare: ({title, subtitle}) => ({title: title || '方案', subtitle: subtitle ? `NT$ ${subtitle}` : '未設定價格'})},
})

const pricingPlansSection = defineType({
  name: 'pricingPlansSection', title: '方案報價', type: 'object',
  fields: [
    defineField({name: 'heading', title: '區塊標題', type: 'string', initialValue: '服務方案'}),
    defineField({name: 'intro', title: '說明', type: 'text', rows: 3}),
    defineField({name: 'plans', title: '方案', type: 'array', of: [defineArrayMember({type: 'pricingPlan'})], validation: (Rule) => Rule.min(1)}),
    defineField({name: 'quoteFormAnchor', title: '估價表單錨點', type: 'string', initialValue: '#quote'}),
    ...visualFields(),
  ],
  preview: {select: {title: 'heading'}, prepare: ({title}) => ({title: title || '方案報價'})},
})

const quoteFormSection = defineType({
  name: 'quoteFormSection', title: '估價彈窗／智能表單', type: 'object',
  fields: [
    defineField({name: 'heading', title: '彈窗標題', type: 'string', initialValue: '免費人工估價'}),
    defineField({name: 'intro', title: '表單說明', type: 'text', rows: 3}),
    defineField({name: 'triggerLabel', title: '開啟按鈕文字', type: 'string', initialValue: '免費諮詢'}),
    defineField({name: 'successMessage', title: '提交成功訊息', type: 'text', rows: 2, initialValue: '已收到您的需求，我們會盡快與您聯絡。'}),
    defineField({name: 'consentLabel', title: '同意條款文字', type: 'string', initialValue: '我同意服務人員為聯繫與估價目的使用上述資料。'}),
    defineField({name: 'enablePhotoUpload', title: '開啟多張照片上傳', type: 'boolean', initialValue: true}),
    ...visualFields(),
  ],
  preview: {select: {title: 'heading', subtitle: 'triggerLabel'}, prepare: ({title, subtitle}) => ({title: title || '估價彈窗', subtitle})},
})

const caseStudyCalloutSection = defineType({
  name: 'caseStudyCalloutSection', title: '案例展示', type: 'object',
  fields: [
    defineField({name: 'heading', title: '區塊標題', type: 'string', initialValue: '精選案例'}),
    defineField({name: 'intro', title: '說明', type: 'text', rows: 3}),
    defineField({name: 'cases', title: '選擇案例', type: 'array', of: [defineArrayMember({type: 'reference', to: [{type: 'caseStudy'}]})], validation: (Rule) => Rule.min(1)}),
    defineField({name: 'ctaLabel', title: '按鈕文字', type: 'string', initialValue: '查看所有案例'}),
    defineField({name: 'ctaUrl', title: '按鈕連結', type: 'string', initialValue: '/cases'}),
    ...visualFields(),
  ],
  preview: {select: {title: 'heading'}, prepare: ({title}) => ({title: title || '案例展示'})},
})

const testimonialSection = defineType({
  name: 'testimonialSection', title: '真實客戶回饋輪播', type: 'object',
  fields: [
    defineField({name: 'heading', title: '區塊標題', type: 'string', initialValue: '客戶真實回饋'}),
    defineField({name: 'intro', title: '說明', type: 'text', rows: 2}),
    defineField({name: 'testimonials', title: '已審核真實回饋', type: 'array', of: [defineArrayMember({type: 'reference', to: [{type: 'testimonial'}]})], validation: (Rule) => Rule.min(1).warning('未選擇真實回饋時，前台不會顯示輪播。')}),
    ...visualFields(),
  ],
  preview: {select: {title: 'heading'}, prepare: ({title}) => ({title: title || '真實客戶回饋'})},
})

const lineCtaSection = defineType({
  name: 'lineCtaSection', title: 'LINE 聯繫入口', type: 'object',
  fields: [
    defineField({name: 'heading', title: '標題', type: 'string', initialValue: '加入 LINE 立即諮詢'}),
    defineField({name: 'description', title: '說明', type: 'text', rows: 2}),
    defineField({name: 'label', title: '按鈕文字', type: 'string', initialValue: '加入 LINE 好友'}),
    defineField({name: 'lineUrl', title: 'LINE 連結', type: 'url', validation: (Rule) => Rule.uri({scheme: ['https']}).warning('請使用 LINE 官方 https:// 連結。')}),
    ...visualFields(),
  ],
  preview: {select: {title: 'heading', subtitle: 'lineUrl'}, prepare: ({title, subtitle}) => ({title: title || 'LINE 聯繫入口', subtitle})},
})

// ===== V2 新增：五大生活提案 =====
const lifeProposal = defineType({
  name: 'lifeProposal', title: '五大生活提案', type: 'object',
  fields: [
    defineField({name: 'heading', title: '區塊標題', type: 'string', initialValue: '五大生活提案'}),
    defineField({name: 'intro', title: '引言', type: 'text', rows: 3, initialValue: '為忙碌日常，挑出真正貼合的選擇'}),
    defineField({
      name: 'cards', title: '提案卡片', type: 'array',
      of: [defineArrayMember({
        type: 'object',
        fields: [
          defineField({name: 'title', title: '提案標題', type: 'string', validation: (Rule) => Rule.required()}),
          defineField({name: 'tag', title: '人味標籤', type: 'string', description: '例如：給熬夜的你 / 小坪數救星'}),
          defineField({name: 'tagTone', title: '標籤色調', type: 'string', options: {list: [{title: '暖橘 warm', value: 'warm'}, {title: '冷靜藍 calm', value: 'calm'}, {title: '專注灰 focus', value: 'focus'}]}, initialValue: 'warm'}),
          defineField({name: 'description', title: '提案說明', type: 'text', rows: 3}),
          defineField({name: 'icon', title: '圖示文字', type: 'string'}),
          defineField({name: 'image', title: '圖片', type: 'image', options: {hotspot: true}, fields: [defineField({name: 'alt', title: '替代文字', type: 'string'})]}),
          defineField({name: 'actionLabel', title: '按鈕文字', type: 'string', initialValue: '看看這個提案'}),
          defineField({name: 'actionUrl', title: '按鈕連結', type: 'string'}),
        ]
      })]
    }),
    ...visualFields(),
  ],
  preview: {select: {title: 'heading'}, prepare: ({title}) => ({title: title || '五大生活提案'})},
})

const textStructureOptions = [
  {title: '段落 Paragraph', value: 'paragraph'},
  {title: '引文 Blockquote', value: 'blockquote'},
  {title: '標題 H1', value: 'h1'},
  {title: '標題 H2', value: 'h2'},
  {title: '標題 H3', value: 'h3'},
  {title: '標題 H4', value: 'h4'},
  {title: '標題 H5', value: 'h5'},
  {title: '標題 H6', value: 'h6'},
]

const textBlock = defineType({
  name: 'textBlock', title: '文字', type: 'object',
  fields: [
    defineField({
      name: 'textStructure',
      title: '文字結構',
      type: 'string',
      options: {list: textStructureOptions},
      initialValue: 'paragraph',
      description: '由畫布下拉選擇；左側不展開 H1–H6 個別插入。',
    }),
    defineField({name: 'text', title: '文字內容', type: 'text', rows: 4}),
    ...visualFields(),
  ],
  preview: {
    select: {title: 'text', subtitle: 'textStructure'},
    prepare: ({title, subtitle}) => ({
      title: title || '文字區塊',
      subtitle: subtitle || 'paragraph',
    }),
  },
})

const designKindOptions = [
  {title: '開關式內容', value: 'accordion'},
  {title: '按鈕組', value: 'buttonGroup'},
  {title: '多重欄位', value: 'multiColumn'},
  {title: '橫列排列', value: 'row'},
  {title: '直行排列', value: 'column'},
  {title: '格狀顯示', value: 'gridDisplay'},
  {title: '分隔符號', value: 'separator'},
  {title: '選項卡', value: 'tabs'},
  {title: '目錄', value: 'toc'},
  {title: '格狀版面', value: 'gridLayout'},
]

const designBlock = defineType({
  name: 'designBlock', title: '設計元件', type: 'object',
  fields: [
    defineField({
      name: 'designKind',
      title: '設計類型',
      type: 'string',
      options: {list: designKindOptions},
      validation: (Rule) => Rule.required(),
    }),
    defineField({name: 'heading', title: '標題', type: 'string'}),
    defineField({name: 'intro', title: '說明', type: 'text', rows: 2}),
    defineField({
      name: 'columnLayout',
      title: '欄位版型',
      type: 'string',
      description: '多重欄位預設比例，例如 50-50、33-66。',
    }),
    defineField({
      name: 'columnRatios',
      title: '欄位比例',
      type: 'array',
      of: [defineArrayMember({type: 'number'})],
    }),
    defineField({
      name: 'items',
      title: '項目',
      type: 'array',
      of: [defineArrayMember({
        type: 'object',
        fields: [
          defineField({name: 'title', title: '標題', type: 'string'}),
          defineField({name: 'body', title: '內容', type: 'text', rows: 3}),
          defineField({name: 'label', title: '按鈕文字', type: 'string'}),
          defineField({name: 'url', title: '連結', type: 'string'}),
          defineField({name: 'ratio', title: '欄寬比例', type: 'number', initialValue: 1}),
          defineField({
            name: 'displayStyle',
            title: '欄位樣式',
            type: 'blockDisplayStyle',
            description: '欄位背景、內距、外距等。',
          }),
          defineField({
            name: 'blocks',
            title: '欄位內容區塊',
            type: 'array',
            description: '每欄如同迷你畫布，可插入任意積木並無限嵌套。',
            of: [
              defineArrayMember({type: 'textBlock'}),
              defineArrayMember({type: 'heroSection'}),
              defineArrayMember({type: 'richTextSection'}),
              defineArrayMember({type: 'imageSection'}),
              defineArrayMember({type: 'callToActionSection'}),
              defineArrayMember({type: 'productCalloutSection'}),
              defineArrayMember({type: 'lifeProposal'}),
              defineArrayMember({type: 'designBlock'}),
            ],
          }),
          defineField({
            name: 'contentKind',
            title: '欄位內容類型（舊版）',
            type: 'string',
            options: {list: [{title: '空白', value: 'empty'}, {title: '文字', value: 'text'}, {title: '圖片', value: 'image'}, {title: '圖文', value: 'richText'}]},
            initialValue: 'empty',
            hidden: ({parent}) => Array.isArray(parent?.blocks) && parent.blocks.length > 0,
          }),
          defineField({name: 'text', title: '文字', type: 'text', rows: 3}),
          defineField({
            name: 'textStructure',
            title: '文字結構',
            type: 'string',
            options: {list: textStructureOptions},
            initialValue: 'paragraph',
          }),
          defineField({
            name: 'image',
            title: '圖片',
            type: 'image',
            options: {hotspot: true},
            fields: [defineField({name: 'alt', title: '替代文字', type: 'string'})],
          }),
        ],
      })],
    }),
    defineField({
      name: 'columnCount',
      title: '欄數',
      type: 'number',
      initialValue: 3,
      validation: (Rule) => Rule.min(1).max(6),
    }),
    ...visualFields(),
  ],
  preview: {
    select: {title: 'heading', subtitle: 'designKind'},
    prepare: ({title, subtitle}) => ({
      title: title || designKindOptions.find((item) => item.value === subtitle)?.title || '設計元件',
      subtitle: subtitle || '',
    }),
  },
})

const siteChannelField = defineField({
  name: 'siteChannel',
  title: '站別（主域／子域）',
  type: 'string',
  group: 'content',
  options: {
    list: [
      {title: '子域 info.jk529.com.tw', value: 'info'},
      {title: '主域 jk529.com.tw', value: 'apex'},
    ],
    layout: 'radio',
  },
  initialValue: 'info',
  validation: (Rule) => Rule.required(),
  description: '區隔主域與子域內容；既有未標記者視為子域（info）。',
})

const sitePage = defineType({
  name: 'sitePage', title: '網站頁面', type: 'document',
  groups: [{name: 'content', title: '內容', default: true}, {name: 'seo', title: 'SEO'}, {name: 'governance', title: '治理'}],
  fields: [
    defineField({name: 'title', title: '頁面標題', type: 'string', group: 'content', validation: (Rule) => Rule.required()}),
    defineField({name: 'slug', title: '網址 slug', type: 'slug', group: 'content', options: {source: 'title', maxLength: 96}, validation: (Rule) => Rule.required()}),
    siteChannelField,
    defineField({
      name: 'sections', title: '內容區塊', type: 'array', group: 'content',
      of: [
        defineArrayMember({type: 'heroSection'}),
        defineArrayMember({type: 'textBlock'}),
        defineArrayMember({type: 'richTextSection'}),
        defineArrayMember({type: 'imageSection'}),
        defineArrayMember({type: 'videoSection'}),
        defineArrayMember({type: 'callToActionSection'}),
        defineArrayMember({type: 'productCalloutSection'}),
        defineArrayMember({type: 'beforeAfterSection'}),
        defineArrayMember({type: 'pricingPlansSection'}),
        defineArrayMember({type: 'quoteFormSection'}),
        defineArrayMember({type: 'caseStudyCalloutSection'}),
        defineArrayMember({type: 'testimonialSection'}),
        defineArrayMember({type: 'lineCtaSection'}),
        defineArrayMember({type: 'faqSection'}),
        defineArrayMember({type: 'customMarkupSection'}),
        defineArrayMember({type: 'lifeProposal'}),
        defineArrayMember({type: 'designBlock'}),
        defineArrayMember({type: 'lifeProposals'}),
        defineArrayMember({type: 'lifeStories'}),
        defineArrayMember({type: 'lifeDecisionGuide'}),
        defineArrayMember({type: 'lifeCandidates'}),
        defineArrayMember({type: 'lifePrinciples'}),
        defineArrayMember({type: 'sectionFeatureGrid'}),
        defineArrayMember({type: 'sectionStats'}),
        defineArrayMember({type: 'sectionSteps'}),
        defineArrayMember({type: 'sectionLeadCapture'}),
        defineArrayMember({type: 'canvasTagGroup'}),
        defineArrayMember({type: 'canvasProofCards'}),
        defineArrayMember({type: 'sectionBlock'}),
      ]
    }),
    defineField({name: 'seo', title: 'SEO', type: 'seo', group: 'seo'}),
    defineField({name: 'editorialNotes', title: '僅限編輯團隊備註', type: 'text', rows: 4, group: 'governance'}),
  ],
  preview: {select: {title: 'title', subtitle: 'slug.current'}, prepare: ({title, subtitle}) => ({title, subtitle: subtitle ? `/${subtitle}` : '尚未設定網址'})},
})

const article = defineType({
  name: 'article', title: '文章', type: 'document',
  groups: [{name: 'content', title: '內容', default: true}, {name: 'seo', title: 'SEO'}],
  fields: [
    defineField({name: 'title', title: '文章標題', type: 'string', group: 'content', validation: (Rule) => Rule.required()}),
    defineField({name: 'slug', title: '網址 slug', type: 'slug', group: 'content', options: {source: 'title', maxLength: 96}, validation: (Rule) => Rule.required()}),
    siteChannelField,
    defineField({name: 'excerpt', title: '摘要', type: 'text', rows: 3, group: 'content', validation: (Rule) => Rule.max(160).warning('建議控制在 160 字元內，可用作搜尋摘要。')}),
    defineField({name: 'publishedAt', title: '發布日期', type: 'datetime', group: 'content'}),
    defineField({name: 'featuredImage', title: '封面圖片', type: 'image', group: 'content', options: {hotspot: true}, fields: [defineField({name: 'alt', title: '替代文字', type: 'string', validation: (Rule) => Rule.required()})]}),
    defineField({name: 'categories', title: '文章分類', type: 'array', group: 'content', of: [defineArrayMember({type: 'reference', to: [{type: 'blogCategory'}]})]}),
    defineField({name: 'body', title: '文章內容', type: 'array', group: 'content', of: [defineArrayMember({type: 'block'}), accessibilityImage, defineArrayMember({type: 'textBlock'}), defineArrayMember({type: 'richTextSection'}), defineArrayMember({type: 'imageSection'}), defineArrayMember({type: 'videoSection'}), defineArrayMember({type: 'callToActionSection'}), defineArrayMember({type: 'productCalloutSection'}), defineArrayMember({type: 'beforeAfterSection'}), defineArrayMember({type: 'pricingPlansSection'}), defineArrayMember({type: 'quoteFormSection'}), defineArrayMember({type: 'caseStudyCalloutSection'}), defineArrayMember({type: 'testimonialSection'}), defineArrayMember({type: 'lineCtaSection'}), defineArrayMember({type: 'faqSection'}), defineArrayMember({type: 'customMarkupSection'}), defineArrayMember({type: 'designBlock'}), defineArrayMember({type: 'lifeProposal'}), defineArrayMember({type: 'lifeProposals'}), defineArrayMember({type: 'lifeStories'}), defineArrayMember({type: 'lifeDecisionGuide'}), defineArrayMember({type: 'lifeCandidates'}), defineArrayMember({type: 'lifePrinciples'}), defineArrayMember({type: 'sectionFeatureGrid'}), defineArrayMember({type: 'sectionStats'}), defineArrayMember({type: 'sectionSteps'}), defineArrayMember({type: 'sectionLeadCapture'}), defineArrayMember({type: 'canvasTagGroup'}), defineArrayMember({type: 'canvasProofCards'}), defineArrayMember({type: 'sectionBlock'})]}),
    defineField({name: 'seo', title: 'SEO', type: 'seo', group: 'seo'}),
  ],
  preview: {select: {title: 'title', subtitle: 'publishedAt', media: 'featuredImage'}},
})

const blogCategory = defineType({
  name: 'blogCategory', title: 'Blog 分類', type: 'document',
  fields: [
    defineField({name: 'title', title: '分類名稱', type: 'string', validation: (Rule) => Rule.required()}),
    defineField({name: 'slug', title: '分類網址', type: 'slug', options: {source: 'title', maxLength: 96}, validation: (Rule) => Rule.required()}),
    defineField({name: 'description', title: '分類描述', type: 'text', rows: 3}),
  ],
})

const caseStudy = defineType({
  name: 'caseStudy', title: '案例', type: 'document',
  groups: [{name: 'content', title: '案例內容', default: true}, {name: 'feedback', title: '客戶回饋'}, {name: 'seo', title: 'SEO'}],
  fields: [
    defineField({name: 'title', title: '案例標題', type: 'string', group: 'content', validation: (Rule) => Rule.required()}),
    defineField({name: 'slug', title: '網址 slug', type: 'slug', group: 'content', options: {source: 'title', maxLength: 96}, validation: (Rule) => Rule.required()}),
    defineField({name: 'serviceType', title: '服務類型', type: 'string', group: 'content', validation: (Rule) => Rule.required()}),
    defineField({name: 'areaPing', title: '空間坪數', type: 'number', group: 'content', validation: (Rule) => Rule.min(0)}),
    defineField({name: 'beforeImage', title: 'Before 圖片', type: 'image', group: 'content', options: {hotspot: true}, fields: [defineField({name: 'alt', title: '替代文字', type: 'string', validation: (Rule) => Rule.required()})]}),
    defineField({name: 'afterImage', title: 'After 圖片', type: 'image', group: 'content', options: {hotspot: true}, fields: [defineField({name: 'alt', title: '替代文字', type: 'string', validation: (Rule) => Rule.required()})]}),
    defineField({name: 'summary', title: '案例摘要', type: 'text', rows: 3, group: 'content'}),
    defineField({name: 'body', title: '案例內容', type: 'array', group: 'content', of: [defineArrayMember({type: 'block'}), accessibilityImage, defineArrayMember({type: 'beforeAfterSection'}), defineArrayMember({type: 'faqSection'})]}),
    defineField({name: 'clientFeedback', title: '經客戶同意的真實回饋', type: 'text', rows: 4, group: 'feedback', validation: (Rule) => Rule.custom((value, context) => !value || context.document?.feedbackVerified ? true : '顯示客戶回饋前必須勾選已驗證／授權。')}),
    defineField({name: 'feedbackVerified', title: '已驗證並取得顯示授權', type: 'boolean', group: 'feedback', initialValue: false}),
    defineField({name: 'feedbackSourceUrl', title: '原始評論／授權來源連結（選填）', type: 'url', group: 'feedback'}),
    defineField({name: 'seo', title: 'SEO', type: 'seo', group: 'seo'}),
  ],
  preview: {select: {title: 'title', subtitle: 'serviceType', media: 'afterImage'}},
})

const testimonial = defineType({
  name: 'testimonial', title: '已審核真實客戶回饋', type: 'document',
  fields: [
    defineField({name: 'reviewerName', title: '顯示名稱', type: 'string', validation: (Rule) => Rule.required()}),
    defineField({name: 'quote', title: '真實回饋內容', type: 'text', rows: 5, validation: (Rule) => Rule.required()}),
    defineField({name: 'rating', title: '原始平台星等（選填）', type: 'number', validation: (Rule) => Rule.min(1).max(5)}),
    defineField({name: 'sourceName', title: '來源平台', type: 'string', description: '例如 Google 評論、書面授權。', validation: (Rule) => Rule.required()}),
    defineField({name: 'sourceUrl', title: '原始來源連結／授權紀錄', type: 'url', validation: (Rule) => Rule.required()}),
    defineField({name: 'verified', title: '已確認為真實且可公開顯示', type: 'boolean', initialValue: false, validation: (Rule) => Rule.required().custom((value) => value ? true : '未驗證的回饋不可使用於前台。')}),
  ],
  preview: {select: {title: 'reviewerName', subtitle: 'sourceName'}},
})

const product = defineType({
  name: 'product', title: '商品', type: 'document',
  groups: [{name: 'content', title: '商品內容', default: true}, {name: 'commerce', title: '商務對應'}, {name: 'seo', title: 'SEO'}],
  fields: [
    defineField({name: 'title', title: '商品名稱', type: 'string', group: 'content', validation: (Rule) => Rule.required()}),
    defineField({name: 'slug', title: '網址 slug', type: 'slug', group: 'content', options: {source: 'title', maxLength: 96}, validation: (Rule) => Rule.required()}),
    defineField({name: 'summary', title: '商品摘要', type: 'text', rows: 3, group: 'content'}),
    defineField({name: 'mainImage', title: '主圖', type: 'image', group: 'content', options: {hotspot: true}, fields: [defineField({name: 'alt', title: '替代文字', type: 'string', validation: (Rule) => Rule.required()})]}),
    defineField({name: 'content', title: '商品說明', type: 'array', group: 'content', of: [defineArrayMember({type: 'block'}), accessibilityImage, defineArrayMember({type: 'richTextSection'}), defineArrayMember({type: 'imageSection'}), defineArrayMember({type: 'videoSection'}), defineArrayMember({type: 'callToActionSection'}), defineArrayMember({type: 'beforeAfterSection'}), defineArrayMember({type: 'pricingPlansSection'}), defineArrayMember({type: 'quoteFormSection'}), defineArrayMember({type: 'lineCtaSection'}), defineArrayMember({type: 'faqSection'}), defineArrayMember({type: 'customMarkupSection'})]}),
    defineField({name: 'commerceProductId', title: '商務系統商品 ID', type: 'string', group: 'commerce', description: '由後端商務資料庫建立後回寫，用於價格、庫存、購物車與訂單。'}),
    defineField({name: 'variants', title: '展示規格', type: 'array', group: 'commerce', of: [defineArrayMember({type: 'object', fields: [defineField({name: 'title', title: '規格名稱', type: 'string', validation: (Rule) => Rule.required()}), defineField({name: 'sku', title: 'SKU', type: 'string', validation: (Rule) => Rule.required()}), defineField({name: 'commerceVariantId', title: '商務規格 ID', type: 'string'}), defineField({name: 'priceHint', title: '展示價格（TWD）', type: 'number', validation: (Rule) => Rule.min(0)}), defineField({name: 'availableForSale', title: '可購買', type: 'boolean', initialValue: true})]})]}),
    defineField({name: 'shippingClass', title: '配送類別', type: 'string', group: 'commerce', options: {list: [{title: '常溫', value: 'ambient'}, {title: '冷藏', value: 'chilled'}, {title: '冷凍', value: 'frozen'}, {title: '數位／無實體配送', value: 'digital'}]}, initialValue: 'ambient'}),
    defineField({name: 'seo', title: 'SEO', type: 'seo', group: 'seo'}),
  ],
  preview: {select: {title: 'title', subtitle: 'commerceProductId', media: 'mainImage'}},
})

const navigationItem = defineType({
  name: 'navigationItem', title: '選單項目', type: 'object',
  fields: [
    defineField({name: 'label', title: '顯示文字', type: 'string', validation: (Rule) => Rule.required()}),
    defineField({name: 'url', title: '連結網址', type: 'string', description: '可輸入站內相對路徑（例如 /about）或完整 https:// 網址。', validation: (Rule) => Rule.required()}),
    defineField({name: 'openInNewTab', title: '在新分頁開啟', type: 'boolean', initialValue: false}),
  ],
  preview: {select: {title: 'label', subtitle: 'url'}},
})

const siteSettings = defineType({
  name: 'siteSettings', title: '網站設定', type: 'document',
  groups: [{name: 'identity', title: '網站識別', default: true}, {name: 'navigation', title: '導航與頁腳'}, {name: 'integrations', title: '入口與追蹤'}, {name: 'seo', title: 'SEO'}],
  fields: [
    defineField({name: 'siteTitle', title: '網站名稱', type: 'string', group: 'identity', validation: (Rule) => Rule.required()}),
    defineField({name: 'siteDescription', title: '網站描述', type: 'text', rows: 3, group: 'identity'}),
    defineField({name: 'defaultLocale', title: '預設語言', type: 'string', group: 'identity', initialValue: 'zh-TW'}),
    defineField({name: 'frontendUrl', title: '前台網站網址', type: 'url', group: 'identity', initialValue: 'https://info.jk529.com.tw', description: '畫布「預覽前台」會以此網址加上目前頁面 slug 開啟；維護期建議用 info 子域。'}),
    defineField({name: 'primaryNavigation', title: '主導航選單', type: 'array', group: 'navigation', description: '網站頁首顯示的連結；可拖曳調整順序。', of: [defineArrayMember({type: 'navigationItem'})]}),
    defineField({name: 'footerNavigation', title: '頁腳選單', type: 'array', group: 'navigation', description: '網站頁腳顯示的連結；可拖曳調整順序。', of: [defineArrayMember({type: 'navigationItem'})]}),
    defineField({name: 'footerNote', title: '頁腳補充文字', type: 'string', group: 'navigation', description: '例如客服資訊、版權或品牌說明。'}),
    defineField({name: 'lineOfficialUrl', title: 'LINE 官方帳號連結', type: 'url', group: 'integrations', description: '用於全站右下角 LINE 懸浮按鈕。'}),
    defineField({name: 'ga4MeasurementId', title: 'GA4 Measurement ID', type: 'string', group: 'integrations', description: '例如 G-XXXXXXXXXX；僅保存公開識別碼。'}),
    defineField({name: 'metaPixelId', title: 'Meta Pixel ID', type: 'string', group: 'integrations', description: '僅保存公開識別碼；不保存 Meta Access Token。'}),
    defineField({name: 'defaultSeo', title: '預設 SEO', type: 'seo', group: 'seo'}),
  ],
})

const commerceSettings = defineType({
  name: 'commerceSettings', title: '商務設定', type: 'document',
  fields: [
    defineField({name: 'defaultCurrency', title: '預設幣別', type: 'string', initialValue: 'TWD', validation: (Rule) => Rule.required()}),
    defineField({name: 'paymentProviderKey', title: '支付服務商識別', type: 'string', description: '僅保存服務商識別，不保存金流密鑰。'}),
    defineField({name: 'shippingProviderKey', title: '物流服務商識別', type: 'string', description: '候選數位鎏等服務商確定後由後端 adapter 使用。'}),
    defineField({name: 'deliveryMethods', title: '可用配送方式', type: 'array', of: [defineArrayMember({type: 'object', fields: [defineField({name: 'key', title: '識別', type: 'string', validation: (Rule) => Rule.required()}), defineField({name: 'title', title: '顯示名稱', type: 'string', validation: (Rule) => Rule.required()}), defineField({name: 'type', title: '類型', type: 'string', options: {list: [{title: '超商取貨', value: 'convenienceStore'}, {title: '宅配', value: 'homeDelivery'}, {title: '跨境配送', value: 'crossBorder'}]}})]})]}),
  ],
})

export const schemaTypes = [seo, blockDisplayStyle, elementStyleEntry, advancedMarkup, heroButton, hero, textBlock, richText, imageSection, videoSection, cta, productCallout, faq, customMarkupSection, beforeAfterSection, pricingPlan, pricingPlansSection, quoteFormSection, caseStudyCalloutSection, testimonialSection, lineCtaSection, lifeProposal, designBlock, ...buyforyousSectionTypes, navigationItem, siteSettings, commerceSettings, blogCategory, caseStudy, testimonial, sitePage, article, product]
