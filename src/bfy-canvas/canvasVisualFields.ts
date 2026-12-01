import {defineArrayMember, defineField} from 'sanity'

/** Shared shell/element style fields so canvas patches are not stripped on hydrate. */
export const canvasVisualFields = () => [
  defineField({
    name: 'displayStyle',
    title: '區塊外殼樣式',
    type: 'blockDisplayStyle',
    options: {collapsible: true, collapsed: true},
  }),
  defineField({
    name: 'elementStyles',
    title: '元素樣式（標題／段落等）',
    type: 'array',
    of: [defineArrayMember({type: 'elementStyleEntry'})],
    description: '僅套用到畫布中被選取的標題、段落等元素。',
  }),
]
