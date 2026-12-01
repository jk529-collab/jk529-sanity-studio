import {defineArrayMember, defineField, defineType} from 'sanity'
import {canvasVisualFields} from '../canvasVisualFields'

/** 群組 wrapper（簡化版：內層使用 JK529 區塊類型，不可再嵌套群組） */
export default defineType({
  name: 'sectionBlock',
  title: '群組',
  type: 'object',
  fields: [
    defineField({
      name: 'studioLabel',
      title: '群組標籤',
      type: 'string',
      description: 'Studio 列表顯示用；可勾選一併顯示於前台。',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'showLabelOnSite',
      title: '前台顯示此標籤',
      type: 'boolean',
      initialValue: false,
    }),
    defineField({
      name: 'sectionId',
      title: '錨點 id（選填）',
      type: 'string',
      description: '給導航錨點用，例如 proposals。',
    }),
    defineField({
      name: 'content',
      title: '群組內積木',
      description: '拖曳排序；不可再嵌套「群組」。',
      type: 'array',
      of: [
        defineArrayMember({type: 'heroSection'}),
        defineArrayMember({type: 'textBlock'}),
        defineArrayMember({type: 'richTextSection'}),
        defineArrayMember({type: 'imageSection'}),
        defineArrayMember({type: 'callToActionSection'}),
        defineArrayMember({type: 'lifeProposal'}),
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
        defineArrayMember({type: 'designBlock'}),
      ],
    }),
    ...canvasVisualFields(),
  ],
  preview: {
    select: {label: 'studioLabel', count: 'content'},
    prepare({label, count}) {
      const n = Array.isArray(count) ? count.length : 0
      return {title: label || '群組', subtitle: `${n} 個積木`}
    },
  },
})
