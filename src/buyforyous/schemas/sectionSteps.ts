import { defineArrayMember, defineField, defineType } from 'sanity';
import { canvasVisualFields } from '../canvasVisualFields';

export default defineType({
  name: 'sectionSteps',
  title: '流程步驟',
  type: 'object',
  fields: [
    defineField({
      name: 'heading',
      title: '區塊標題',
      type: 'string',
      description: '例如：簡單 4 步驟，輕鬆完成',
    }),
    defineField({
      name: 'intro',
      title: '簡短說明（選填）',
      type: 'text',
      rows: 2,
      hidden: ({ parent }) => parent?.editorMode === 'html',
    }),
    defineField({
      name: 'editorMode',
      title: '內容形式',
      type: 'string',
      initialValue: 'steps',
      options: {
        list: [
          { title: '步驟卡片（預設）', value: 'steps' },
          { title: '自訂 HTML（進階）', value: 'html' },
        ],
        layout: 'radio',
      },
      description:
        '若選 HTML，前台會直接輸出下方原始碼（請自行注意安全與版型）；一般情境請用「步驟卡片」。',
    }),
    defineField({
      name: 'htmlContent',
      title: 'HTML 程式碼',
      type: 'text',
      rows: 16,
      hidden: ({ parent }) => parent?.editorMode !== 'html',
      validation: (Rule) =>
        Rule.custom((value, context) => {
          const parent = context.parent as { editorMode?: string } | undefined;
          if (parent?.editorMode !== 'html') return true;
          if (!value || !String(value).trim()) return 'HTML 模式下請輸入內容。';
          return true;
        }),
    }),
    defineField({
      name: 'items',
      title: '步驟列表',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'object',
          fields: [
            defineField({
              name: 'title',
              title: '標題',
              type: 'string',
              validation: (Rule) => Rule.required(),
            }),
            defineField({
              name: 'body',
              title: '說明',
              type: 'text',
              rows: 3,
            }),
          ],
          preview: {
            select: { title: 'title', body: 'body' },
            prepare({ title, body }) {
              return {
                title: title ?? '（無標題）',
                subtitle: body?.slice(0, 60),
              };
            },
          },
        }),
      ],
      hidden: ({ parent }) => parent?.editorMode === 'html',
      validation: (Rule) =>
        Rule.custom((items, context) => {
          const parent = context.parent as { editorMode?: string } | undefined;
          if (parent?.editorMode === 'html') return true;
          if (!Array.isArray(items) || items.length < 1) return '請至少新增 1 個步驟';
          if (items.length > 8) return '最多 8 個步驟';
          return true;
        }),
    }),
    ...canvasVisualFields(),
  ],
  preview: {
    select: { heading: 'heading', items: 'items', editorMode: 'editorMode' },
    prepare({ heading, items, editorMode }) {
      const n = Array.isArray(items) ? items.length : 0;
      const mode = editorMode === 'html' ? 'HTML' : '步驟';
      return {
        title: heading || '流程步驟',
        subtitle:
          editorMode === 'html'
            ? `${mode} · 自訂區塊`
            : `${mode} · ${n} 個步驟 · 桌面版橫向並列`,
      };
    },
  },
});
