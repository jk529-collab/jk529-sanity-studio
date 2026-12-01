import { defineArrayMember, defineField, defineType } from 'sanity';
import { canvasVisualFields } from '../canvasVisualFields';

const STAT_ICON_OPTIONS = [
  { title: '會員／使用者', value: 'users' },
  { title: '包裹／訂單量', value: 'package' },
  { title: '客服／支援', value: 'headset' },
  { title: '星級／評價', value: 'star' },
  { title: '物流', value: 'truck' },
  { title: '全球／跨境', value: 'globe' },
];

export default defineType({
  name: 'sectionStats',
  title: '數據列',
  type: 'object',
  fields: [
    defineField({
      name: 'heading',
      title: '區塊標題（選填）',
      type: 'string',
    }),
    defineField({
      name: 'intro',
      title: '簡介（選填）',
      type: 'text',
      rows: 2,
    }),
    defineField({
      name: 'items',
      title: '數據項目',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'object',
          fields: [
            defineField({
              name: 'value',
              title: '數字／強調',
              type: 'string',
              validation: (Rule) => Rule.required(),
            }),
            defineField({
              name: 'label',
              title: '說明',
              type: 'string',
              validation: (Rule) => Rule.required(),
            }),
            defineField({
              name: 'icon',
              title: '圖示',
              type: 'string',
              options: { list: STAT_ICON_OPTIONS },
              initialValue: 'star',
            }),
          ],
          preview: {
            select: { title: 'value', subtitle: 'label' },
          },
        }),
      ],
      validation: (Rule) => Rule.required().min(1).max(8),
    }),
    ...canvasVisualFields(),
  ],
  preview: {
    prepare() {
      return { title: '數據／信任列', subtitle: '橫向並列指標' };
    },
  },
});
