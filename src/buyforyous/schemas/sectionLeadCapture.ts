import { defineField, defineType } from 'sanity';
import { canvasVisualFields } from '../canvasVisualFields';

export default defineType({
  name: 'sectionLeadCapture',
  title: '行動卡',
  type: 'object',
  description:
    '獨立一張強調轉換的卡片（按鈕導向連結）。若要收集電郵需另行串 API／第三方表單。',
  fields: [
    defineField({
      name: 'title',
      title: '標題',
      type: 'string',
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'subtitle',
      title: '副標／優惠說明',
      type: 'text',
      rows: 3,
    }),
    defineField({
      name: 'footnote',
      title: '底部備註（選填）',
      type: 'string',
      description: '例如條款連結提示。',
    }),
    defineField({
      name: 'primaryLabel',
      title: '主按鈕文字',
      type: 'string',
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'primaryHref',
      title: '主按鈕連結',
      type: 'string',
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'secondaryLabel',
      title: '次按鈕文字（選填）',
      type: 'string',
    }),
    defineField({
      name: 'secondaryHref',
      title: '次按鈕連結（選填）',
      type: 'string',
    }),
    ...canvasVisualFields(),
  ],
  preview: {
    select: { title: 'title', primary: 'primaryLabel' },
    prepare({ title, primary }) {
      return {
        title: title || '行動卡',
        subtitle: primary ?? '',
      };
    },
  },
});
