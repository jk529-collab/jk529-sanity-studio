import { useEffect, useRef, useState } from 'react'
import { useClient } from 'sanity'
import InteractiveSpecView, { type SpecOptionData } from '../components/interactive-spec/InteractiveSpecView'
import type { BuyforyousCanvasCtx } from './buyforyousCanvasBlocks'

type ShopLabels = {
  addIntent?: string
  payAtm?: string
  pricePrefix?: string
}

export function InteractiveSpecEditor({ ctx }: { ctx: BuyforyousCanvasCtx }) {
  const client = useClient({ apiVersion: '2024-01-01' })
  const [labels, setLabels] = useState<ShopLabels>({})
  const specs = (Array.isArray(ctx.block.specs) ? ctx.block.specs : []) as SpecOptionData[]
  const specsRef = useRef(specs)
  specsRef.current = specs

  useEffect(() => {
    let live = true
    client
      .fetch<ShopLabels | null>(`*[_id == "siteSettings"][0].shopUi{addIntent, payAtm, pricePrefix}`)
      .then((ui) => {
        if (live && ui) setLabels(ui)
      })
      .catch(() => undefined)
    return () => {
      live = false
    }
  }, [client])

  const selected =
    ctx.selection?.target && ctx.selection.target.includes('nested:') ? ctx.selection.target : ''

  const writeSpecs = (next: SpecOptionData[]) => ctx.update({ specs: next })

  return (
    <InteractiveSpecView
      specs={specs}
      addLabel={labels.addIntent || ''}
      payLabel={labels.payAtm || ''}
      pricePrefix={labels.pricePrefix || ''}
      selectedKey={selected}
      editable
      onSelectSpec={(_index, key) => ctx.selectBlock?.(ctx.block._key, key, `nested:${key}`)}
      onChangeSpec={(index, patch) => {
        const next = specsRef.current.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item))
        specsRef.current = next
        writeSpecs(next)
      }}
      onUploadImage={(index, file) => {
        const key = specsRef.current[index]?._key
        client.assets.upload('image', file, { filename: file.name }).then((asset) => {
          const image = { _type: 'image', asset: { _type: 'reference', _ref: asset._id } }
          const next = specsRef.current.map((item) => (item._key === key ? { ...item, specImage: image } : item))
          specsRef.current = next
          writeSpecs(next)
        })
      }}
    />
  )
}
