import {useState} from 'react'
import {useClient, useDocumentOperation, type DocumentActionComponent} from 'sanity'
import {loadProductTemplateBlocks} from '../lib/product-template'

/** 文件動作「套用商品範本」：把範本結構插到畫布最上方，原有積木全部保留在下方。 */
export const applyProductTemplateAction: DocumentActionComponent = (props) => {
  const client = useClient({apiVersion: '2024-06-01'})
  const {patch} = useDocumentOperation(props.id, props.type)
  const [busy, setBusy] = useState(false)
  if (props.type !== 'product') return null
  return {
    label: busy ? '套用中…' : '套用商品範本',
    title: '在畫布最上方插入商品範本的空白結構（原有內容保留在下方，只改草稿）',
    disabled: busy || Boolean(patch.disabled),
    onHandle: async () => {
      const ok = window.confirm('要在畫布最上方插入商品範本的空白結構嗎？原有積木會保留在下方，只寫入草稿，不會發布。')
      if (!ok) {
        props.onComplete()
        return
      }
      setBusy(true)
      try {
        const blocks = await loadProductTemplateBlocks(client)
        if (!blocks.length) {
          window.alert('找不到商品範本（網站設定的範本商品或奧適寶都沒有畫布內容）。')
        } else {
          const current = (props.draft ?? props.published)?.pageBuilder
          const existing = Array.isArray(current) ? current : []
          patch.execute([{set: {pageBuilder: [...blocks, ...existing]}}])
        }
      } finally {
        setBusy(false)
        props.onComplete()
      }
    },
  }
}
