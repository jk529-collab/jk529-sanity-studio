import { defineArrayMember, defineField, defineType } from 'sanity';
import { canvasVisualFields } from '../canvasVisualFields';

const itemString = (name: string, title: string) =>
  defineField({ name, title, type: 'string' });

const itemText = (name: string, title: string, rows = 3) =>
  defineField({ name, title, type: 'text', rows });

/** 生活提案卡網格 */
export const lifeProposals = defineType({
  name: 'lifeProposals',
  title: '提案卡網格',
  type: 'object',
  fields: [
    itemString('eyebrow', '小標'),
    itemString('heading', '標題'),
    itemText('intro', '說明', 3),
    defineField({
      name: 'sectionId',
      title: '錨點 id（選填）',
      type: 'string',
      initialValue: 'proposals',
    }),
    defineField({
      name: 'items',
      title: '提案',
      description: '按 + 新增提案卡，張數不限。',
      type: 'array',
      of: [
        defineArrayMember({
          name: 'lifeProposalItem',
          type: 'object',
          title: '提案',
          fields: [
            itemString('id', '識別碼'),
            itemString('title', '提案名稱'),
            itemString('en', '英文標'),
            itemString('tag', '分類短標'),
            itemString('icon', '圖示'),
            itemString('humanTag', '人味標籤'),
            itemText('copy', '說明', 3),
            itemString('color', '背景色'),
            itemString('dot', '點綴色'),
            itemString('href', '連結'),
          ],
          preview: {
            select: { title: 'title', subtitle: 'humanTag' },
            prepare: ({ title, subtitle }) => ({
              title: title?.trim() || '（未填提案）',
              subtitle,
            }),
          },
        }),
      ],
    }),
    ...canvasVisualFields(),
  ],
  preview: {
    select: { heading: 'heading', items: 'items' },
    prepare({ heading, items }) {
      const n = Array.isArray(items) ? items.length : 0;
      return { title: heading || '提案卡網格', subtitle: `${n} 則` };
    },
  },
});

/** 真實分享輪播 */
export const lifeStories = defineType({
  name: 'lifeStories',
  title: '故事輪播',
  type: 'object',
  fields: [
    itemString('eyebrow', '小標'),
    itemString('heading', '標題'),
    defineField({
      name: 'sectionId',
      title: '錨點 id（選填）',
      type: 'string',
      initialValue: 'stories',
    }),
    defineField({
      name: 'stories',
      title: '分享',
      description: '按 + 新增分享卡。',
      type: 'array',
      of: [
        defineArrayMember({
          name: 'lifeStoryItem',
          type: 'object',
          title: '分享',
          fields: [
            itemString('id', '識別碼'),
            itemString('tag', '分類標籤'),
            itemString('tagColor', '標籤色'),
            itemString('bg', '背景色'),
            itemString('title', '標題'),
            itemString('sharer', '分享者'),
            itemString('sharerRole', '分享者說明'),
            itemString('avatar', '頭像縮寫'),
            itemText('quote', '引言', 3),
            itemString('alt', '圖片替代文字'),
            itemString('productId', '對應商品識別碼'),
            defineField({ name: 'image', title: '圖片', type: 'image', options: { hotspot: true } }),
          ],
          preview: {
            select: { title: 'title', subtitle: 'tag', media: 'image' },
            prepare: ({ title, subtitle, media }) => ({
              title: title?.trim() || '（未填分享）',
              subtitle,
              media,
            }),
          },
        }),
      ],
    }),
    ...canvasVisualFields(),
  ],
  preview: {
    select: { heading: 'heading', stories: 'stories' },
    prepare({ heading, stories }) {
      const n = Array.isArray(stories) ? stories.length : 0;
      return { title: heading || '故事輪播', subtitle: `${n} 則` };
    },
  },
});

/** 選品決策（互動核心掛載點；場景／商品資料在此積木內維護） */
export const lifeDecisionGuide = defineType({
  name: 'lifeDecisionGuide',
  title: '互動決策',
  type: 'object',
  fields: [
    itemString('eyebrow', '小標'),
    itemString('heading', '標題'),
    itemText('intro', '說明', 3),
    defineField({
      name: 'sectionId',
      title: '錨點 id（選填）',
      type: 'string',
      initialValue: 'decision',
    }),
    defineField({
      name: 'guideScenes',
      title: '場景',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'guideScene',
          title: '場景',
          fields: [
            itemString('id', '識別碼'),
            itemString('label', '標題'),
            itemString('summary', '摘要'),
            itemString('emoji', '圖示'),
            itemString('question', '第 2 題標題'),
          ],
          preview: {
            select: { title: 'label' },
            prepare: ({ title }) => ({ title: title || '（未填場景）' }),
          },
        }),
      ],
    }),
    defineField({
      name: 'guideBranches',
      title: '場景分支',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'guideBranch',
          title: '分支',
          fields: [
            itemString('sceneId', '場景識別碼'),
            itemString('id', '識別碼'),
            itemString('label', '標題'),
            itemString('summary', '摘要'),
            itemString('productId', '商品識別碼'),
          ],
          preview: {
            select: { title: 'label', subtitle: 'sceneId' },
            prepare: ({ title, subtitle }) => ({
              title: title || '（未填分支）',
              subtitle,
            }),
          },
        }),
      ],
    }),
    defineField({
      name: 'wellnessConcerns',
      title: '保健困擾',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'wellnessConcern',
          title: '困擾',
          fields: [itemString('id', '識別碼'), itemString('label', '標題'), itemString('summary', '摘要')],
          preview: {
            select: { title: 'label' },
            prepare: ({ title }) => ({ title: title || '（未填）' }),
          },
        }),
      ],
    }),
    defineField({
      name: 'wellnessLifestyles',
      title: '保健生活型態',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'wellnessLifestyle',
          title: '生活型態',
          fields: [itemString('id', '識別碼'), itemString('label', '標題'), itemString('summary', '摘要')],
          preview: {
            select: { title: 'label' },
            prepare: ({ title }) => ({ title: title || '（未填）' }),
          },
        }),
      ],
    }),
    defineField({
      name: 'wellnessRoutes',
      title: '保健對應',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'wellnessRoute',
          title: '對應',
          fields: [
            itemString('concernId', '困擾識別碼'),
            itemString('lifestyleId', '生活型態識別碼'),
            itemString('productId', '商品識別碼'),
          ],
          preview: {
            select: { title: 'productId', subtitle: 'concernId' },
            prepare: ({ title, subtitle }) => ({
              title: title || '（未填）',
              subtitle,
            }),
          },
        }),
      ],
    }),
    defineField({
      name: 'products',
      title: '商品報告',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'guideProduct',
          title: '商品',
          fields: [
            itemString('id', '識別碼'),
            itemString('name', '名稱'),
            itemString('en', '英文名'),
            itemString('tag', '分類'),
            itemString('humanTag', '人味標籤'),
            itemText('desc', '簡述', 2),
            itemString('form', '規格型態'),
            itemText('howFamily', '家人怎麼用', 3),
            itemText('organizer', '整理師觀點', 2),
            itemText('notFor', '不適合誰', 2),
            itemString('nutrients', '成分／規格重點'),
            itemString('color', '強調色'),
            itemString('sharer', '分享者'),
            itemText('sharerNote', '分享者筆記', 2),
          ],
          preview: {
            select: { title: 'name', subtitle: 'humanTag' },
            prepare: ({ title, subtitle }) => ({
              title: title || '（未填商品）',
              subtitle,
            }),
          },
        }),
      ],
    }),
    ...canvasVisualFields(),
  ],
  preview: {
    select: { heading: 'heading' },
    prepare({ heading }) {
      return { title: heading || '互動決策', subtitle: '互動引導' };
    },
  },
});

/** 候選池 */
export const lifeCandidates = defineType({
  name: 'lifeCandidates',
  title: '候選清單',
  type: 'object',
  fields: [
    itemString('eyebrow', '小標'),
    itemString('heading', '標題'),
    itemText('intro', '說明', 3),
    defineField({
      name: 'sectionId',
      title: '錨點 id（選填）',
      type: 'string',
      initialValue: 'pool',
    }),
    defineField({
      name: 'items',
      title: '候選',
      type: 'array',
      of: [
        defineArrayMember({
          name: 'lifeCandidateItem',
          type: 'object',
          title: '候選',
          fields: [
            itemString('category', '分類'),
            itemString('status', '測試狀態'),
            itemString('title', '名稱'),
            itemText('note', '測試筆記', 3),
            itemString('tester', '測試者'),
          ],
          preview: {
            select: { title: 'title', subtitle: 'status' },
            prepare: ({ title, subtitle }) => ({
              title: title || '（未填）',
              subtitle,
            }),
          },
        }),
      ],
    }),
    ...canvasVisualFields(),
  ],
  preview: {
    select: { heading: 'heading', items: 'items' },
    prepare({ heading, items }) {
      const n = Array.isArray(items) ? items.length : 0;
      return { title: heading || '候選清單', subtitle: `${n} 則` };
    },
  },
});

/** 原則 */
export const lifePrinciples = defineType({
  name: 'lifePrinciples',
  title: '原則標籤',
  type: 'object',
  fields: [
    itemString('eyebrow', '小標'),
    itemString('heading', '標題'),
    defineField({
      name: 'sectionId',
      title: '錨點 id（選填）',
      type: 'string',
      initialValue: 'about',
    }),
    defineField({
      name: 'items',
      title: '原則',
      type: 'array',
      of: [defineArrayMember({ type: 'string', title: '原則' })],
    }),
    ...canvasVisualFields(),
  ],
  preview: {
    select: { heading: 'heading', items: 'items' },
    prepare({ heading, items }) {
      const n = Array.isArray(items) ? items.length : 0;
      return { title: heading || '原則標籤', subtitle: `${n} 則` };
    },
  },
});

export const lifeCanvasBrickTypes = [
  lifeProposals,
  lifeStories,
  lifeDecisionGuide,
  lifeCandidates,
  lifePrinciples,
];
