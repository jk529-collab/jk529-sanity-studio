import { defineArrayMember, defineField, defineType } from 'sanity';
import { canvasVisualFields } from '../canvasVisualFields';

const ACCENT_OPTIONS = [
  { title: '灰（預設）', value: 'zinc' },
  { title: '透明（無邊框）', value: 'transparent' },
  { title: '藍色', value: 'blue' },
  { title: '琥珀', value: 'amber' },
  { title: '青色', value: 'teal' },
  { title: '綠色', value: 'emerald' },
] as const;

const CTA_COLOR_OPTIONS = [
  { title: '品牌青（預設）', value: 'brand' },
  { title: '強調綠', value: 'accent' },
  ...ACCENT_OPTIONS,
] as const;

const IMAGE_PRESENTATION_OPTIONS = [
  { title: '滿版橫向 4:3（預設）', value: 'landscape-43' },
  { title: '滿版寬螢幕 16:9', value: 'widescreen-169' },
  { title: '滿版正方形 1:1', value: 'square-11' },
  { title: '滿版直向 3:4', value: 'portrait-34' },
  { title: '完整顯示（不裁切，非滿版）', value: 'fit-contain' },
] as const;

export default defineType({
  name: 'sectionFeatureGrid',
  title: '圖卡網格',
  type: 'object',
  description:
    '主標＋副標（可空）與多張圖卡並排；每卡欄位皆可選填。可拖曳排序，整塊可與其他區塊上下調整。',
  fields: [
    defineField({
      name: 'heading',
      title: '區塊主標（選填）',
      type: 'string',
    }),
    defineField({
      name: 'intro',
      title: '區塊副標／說明（選填）',
      type: 'text',
      rows: 3,
    }),
    defineField({
      name: 'columnsDesktop',
      title: '桌面欄數',
      type: 'number',
      initialValue: 2,
      validation: (Rule) => Rule.min(1).max(4).integer(),
      description: '手機一律直向堆疊。',
    }),
    defineField({
      name: 'cards',
      title: '圖卡',
      type: 'array',
      validation: (Rule) => Rule.max(6),
      of: [
        defineArrayMember({
          type: 'object',
          name: 'featureGridCard',
          title: '圖卡',
          fields: [
            defineField({
              name: 'image',
              title: '圖片（選填）',
              type: 'image',
              description:
                '上傳後無需點「編輯熱點和裁剪」。前台滿版比例請改下方「圖片區塊比例」。',
              options: { hotspot: false },
              fields: [
                defineField({
                  name: 'alt',
                  type: 'string',
                  title: '替代文字',
                }),
              ],
            }),
            defineField({
              name: 'imagePresentation',
              title: '圖片區塊比例',
              type: 'string',
              options: { list: [...IMAGE_PRESENTATION_OPTIONS], layout: 'radio' },
              initialValue: 'landscape-43',
              description:
                '「滿版」＝圖片貼齊卡片上緣與左右邊、無留白；下方標題／按鈕仍保留內距。選「完整顯示」則不裁切、可能留灰邊。',
            }),
            defineField({
              name: 'emoji',
              title: 'Emoji 圖示（選填）',
              type: 'string',
              description: '無上傳圖時可填，例如 🛒 📦',
            }),
            defineField({
              name: 'icon',
              title: 'Lucide 圖示名稱（選填）',
              type: 'string',
              description: '無圖無 emoji 時使用，PascalCase，例如 ShoppingCart。',
            }),
            defineField({ name: 'label', title: '標題', type: 'string' }),
            defineField({
              name: 'body',
              title: '說明',
              type: 'text',
              rows: 4,
            }),
            defineField({
              name: 'ctaLabel',
              title: '按鈕文字（選填）',
              type: 'string',
            }),
            defineField({
              name: 'ctaHref',
              title: '按鈕連結（選填）',
              type: 'string',
              description: '站內路徑或 https URL；與按鈕文字同填才顯示。',
            }),
            defineField({
              name: 'ctaColor',
              title: '按鈕配色',
              type: 'string',
              options: { list: [...CTA_COLOR_OPTIONS] },
              initialValue: 'brand',
            }),
            defineField({
              name: 'accent',
              title: '卡片邊框色',
              type: 'string',
              options: { list: [...ACCENT_OPTIONS] },
              initialValue: 'zinc',
            }),
          ],
          preview: {
            select: { title: 'label', subtitle: 'ctaLabel', media: 'image' },
            prepare({ title, subtitle, media }) {
              return {
                title: title || '（無標題）',
                subtitle: subtitle ?? '',
                media,
              };
            },
          },
        }),
      ],
    }),
    ...canvasVisualFields(),
  ],
  preview: {
    select: { title: 'heading', count: 'cards', cols: 'columnsDesktop' },
    prepare({ title, count, cols }) {
      const n = Array.isArray(count) ? count.length : 0;
      return {
        title: title?.trim() || '圖卡網格',
        subtitle: `${n} 張 · 桌面 ${cols ?? 2} 欄`,
      };
    },
  },
});
