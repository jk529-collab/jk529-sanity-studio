'use client'

import {Card, Text} from '@sanity/ui'
import type {ObjectInputProps} from 'sanity'

/** sectionCodeBlock：編輯提示 */
export function CodeBlockInput(props: ObjectInputProps) {
  return (
    <div style={{display: 'grid', gap: 12}}>
      <Card padding={3} radius={2} tone="transparent" border>
        <Text size={1} muted>
          此區塊支援 HTML／HTML+CSS／富文字三種模式。前台預設包暖沙底外殼；全寬區塊可關閉外殼。
        </Text>
      </Card>
      {props.renderDefault(props)}
    </div>
  )
}
