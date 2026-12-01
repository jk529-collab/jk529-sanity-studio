import {defineArrayMember, defineField, defineType} from 'sanity'
import {canvasVisualFields} from '../canvasVisualFields'

/** 標籤組（簡化版：純字串標籤，無 portableText 依賴） */
export default defineType({
  name: 'canvasTagGroup',
  title: '標籤組',
  type: 'object',
  fields: [
    defineField({
      name: 'tags',
      title: '標籤',
      description: '按 + 新增標籤文字。',
      type: 'array',
      of: [
        defineArrayMember({
          name: 'canvasTag',
          type: 'object',
          title: '標籤',
          fields: [defineField({name: 'label', title: '標籤文字', type: 'string'})],
          preview: {
            select: {title: 'label'},
            prepare: ({title}) => ({title: title?.trim() || '（未填標籤）'}),
          },
        }),
      ],
    }),
    ...canvasVisualFields(),
  ],
  preview: {
    select: {tags: 'tags'},
    prepare({tags}) {
      const n = Array.isArray(tags) ? tags.length : 0
      return {title: '標籤組', subtitle: `${n} 則`}
    },
  },
})
