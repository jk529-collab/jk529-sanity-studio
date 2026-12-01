import {defineArrayMember, defineField, defineType} from 'sanity'
import {canvasVisualFields} from '../canvasVisualFields'

/** 證言卡（簡化版：純字串標題／副標，無 portableText 依賴） */
export default defineType({
  name: 'canvasProofCards',
  title: '證言卡',
  type: 'object',
  fields: [
    defineField({
      name: 'items',
      title: '證言',
      description: '按 + 新增一張證言卡。',
      type: 'array',
      of: [
        defineArrayMember({
          name: 'canvasProof',
          type: 'object',
          title: '證言',
          fields: [
            defineField({name: 'title', title: '標題', type: 'string'}),
            defineField({name: 'subtitle', title: '副標', type: 'string'}),
          ],
          preview: {
            select: {title: 'title', subtitle: 'subtitle'},
            prepare: ({title, subtitle}) => ({
              title: title?.trim() || '（未填證言）',
              subtitle,
            }),
          },
        }),
      ],
    }),
    ...canvasVisualFields(),
  ],
  preview: {
    select: {items: 'items'},
    prepare({items}) {
      const n = Array.isArray(items) ? items.length : 0
      return {title: '證言卡', subtitle: `${n} 張`}
    },
  },
})
