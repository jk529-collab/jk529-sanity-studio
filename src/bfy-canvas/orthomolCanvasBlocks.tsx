import {useState, type ReactNode} from 'react'
import {sanityImageUrl} from '../lib/canvas-block-model'
import {portableTextPlain} from '../lib/portable-text-plain'
import type {BfyBlock, BuyforyousCanvasCtx} from './buyforyousCanvasBlocks'
import {CanvasImage, type CanvasPickedImage} from './canvas-image'
import {structureFromPtStyle} from './inline-rich-text'
import {textTag} from './text-structure'

function text(value: unknown): string {
  const plain = portableTextPlain(value).trim()
  if (plain) return plain
  if (typeof value === 'string') return value
  return ''
}

function rows(value: unknown): BfyBlock[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is BfyBlock => !!item && typeof item === 'object')
}

function stringsOf(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.map((item) => (typeof item === 'string' ? item : text(item)))
}

function patchRow(items: BfyBlock[], key: string, changes: Partial<BfyBlock>): BfyBlock[] {
  return items.map((item) => (item._key === key ? {...item, ...changes} : item))
}

function mediaSrc(item: BfyBlock): string {
  return sanityImageUrl(item.image) || sanityImageUrl(item) || (typeof item.imageSrc === 'string' ? item.imageSrc : '') || (typeof item.src === 'string' ? item.src : '')
}

function plainContent(existing: unknown, next: string, createKey: () => string) {
  if (Array.isArray(existing) && existing.length === 1 && existing[0] && typeof existing[0] === 'object') {
    const block = existing[0] as {children?: Array<Record<string, unknown>>}
    const children = Array.isArray(block.children) ? block.children : []
    if (children.length === 1) {
      return [{...existing[0], children: [{...children[0], text: next}]}]
    }
  }
  return [
    {
      _type: 'block',
      _key: createKey(),
      style: 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: createKey(), text: next, marks: []}],
    },
  ]
}

function canvasTextStructure(block: BfyBlock): string {
  if (typeof block.textStructure === 'string' && block.textStructure) return block.textStructure
  const content = block.content
  if (Array.isArray(content)) {
    const first = content.find((item) => item && typeof item === 'object') as {style?: string} | undefined
    return structureFromPtStyle(first?.style)
  }
  return 'paragraph'
}

function Field({
  ctx,
  className,
  value,
  target,
  label,
  as,
  onCommit,
}: {
  ctx: BuyforyousCanvasCtx
  className: string
  value: string
  target: string
  label: string
  as?: ReturnType<typeof textTag>
  onCommit: (next: string) => void
}) {
  const ET = ctx.EditableText
  return (
    <ET
      className={className}
      as={as}
      value={value}
      placeholder={label}
      style={{...ctx.elementCss(ctx.getElementStyle(target)), color: 'inherit'}}
      selected={ctx.isSelected(target)}
      onSelect={() => ctx.selectElement(target, label)}
      onCommit={onCommit}
    />
  )
}

function Actions({ctx, field}: {ctx: BuyforyousCanvasCtx; field: 'pageActions' | 'afterSkuActions'}) {
  const items = rows(ctx.block[field])
  if (!items.length) return null
  return (
    <div className="bfy-ortho-actions">
      {items.map((item, index) => {
        const key = String(item._key || `action_${index}`)
        const variant = item.variant === 'primary' ? 'primary' : item.variant === 'text-link' ? 'link' : 'secondary'
        return (
          <Field
            key={key}
            ctx={ctx}
            className={`bfy-ortho-btn bfy-ortho-btn--${variant}`}
            value={text(item.label)}
            target={`${field}:${key}:label`}
            label="按鈕"
            onCommit={(label) => ctx.update({[field]: patchRow(items, key, {label})})}
          />
        )
      })}
    </div>
  )
}

function StringList({
  ctx,
  field,
  className,
}: {
  ctx: BuyforyousCanvasCtx
  field: string
  className: string
}) {
  const items = stringsOf(ctx.block[field])
  return (
    <div>
      <ul className={className}>
        {items.map((item, index) => (
          <li key={`${field}-${index}`}>
            <Field
              ctx={ctx}
              className="bfy-ortho-li"
              value={item}
              target={`${field}:${index}`}
              label="條目"
              onCommit={(next) => {
                const copy = [...items]
                copy[index] = next
                ctx.update({[field]: copy})
              }}
            />
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="array-field-bar"
        onClick={(event) => {
          event.stopPropagation()
          ctx.update({[field]: [...items, '新特性點']})
        }}
      >
        + 新增特性點
      </button>
    </div>
  )
}

function pickedToImage(picked: CanvasPickedImage) {
  return {
    _type: 'image' as const,
    asset: picked.asset?._ref
      ? {_type: 'reference' as const, _ref: picked.asset._ref}
      : picked.asset,
    url: picked.url,
    alt: picked.alt || '',
  }
}

function Shot({
  ctx,
  src,
  alt,
  target,
  onPicked,
}: {
  ctx: BuyforyousCanvasCtx
  src: string
  alt: string
  target: string
  onPicked: (image: ReturnType<typeof pickedToImage>) => void
}) {
  return (
    <CanvasImage
      src={src}
      alt={alt}
      label="圖片"
      extras="none"
      onActivate={() => ctx.selectElement(target, '圖片')}
      onPick={(picked) => onPicked(pickedToImage(picked))}
    />
  )
}

function ProductCanvas({ctx}: {ctx: BuyforyousCanvasCtx}) {
  const gallery = rows(ctx.block.gallery)
  const [active, setActive] = useState(0)
  const current = gallery[Math.min(active, Math.max(gallery.length - 1, 0))]
  const src = current ? mediaSrc(current) : ''
  return (
    <section className="bfy-ortho-product">
      <div className="bfy-ortho-gallery">
        <div className="bfy-ortho-gallery__main">
          <Shot
            ctx={ctx}
            src={src}
            alt={text(current?.alt)}
            target={current?._key ? `item:${String(current._key)}:image` : 'gallery'}
            onPicked={(image) => {
              if (!current?._key) return
              ctx.update({
                gallery: gallery.map((item) =>
                  item._key === current._key ? {...item, image, imageSrc: image.url} : item,
                ),
              })
            }}
          />
        </div>
        {gallery.length ? (
          <ul className="bfy-ortho-gallery__thumbs">
            {gallery.map((item, index) => {
              const key = String(item._key || `g_${index}`)
              const thumb = mediaSrc(item)
              return (
                <li key={key}>
                  <button
                    type="button"
                    className={index === active ? 'is-active' : ''}
                    onClick={(event) => {
                      event.stopPropagation()
                      setActive(index)
                    }}
                  >
                    {thumb ? <img src={thumb} alt={text(item.alt)} /> : <span>＋</span>}
                  </button>
                </li>
              )
            })}
          </ul>
        ) : null}
      </div>
      <div>
        <Field
          ctx={ctx}
          className="bfy-ortho-h2"
          value={text(ctx.block.heroPanelTitle)}
          target="heroPanelTitle"
          label="右欄標題"
          onCommit={(heroPanelTitle) => ctx.update({heroPanelTitle})}
        />
        <StringList ctx={ctx} field="heroBullets" className="bfy-ortho-bullets" />
        {text(ctx.block.dosageSelectLabel) ? (
          <Field
            ctx={ctx}
            className="bfy-ortho-label"
            value={text(ctx.block.dosageSelectLabel)}
            target="dosageSelectLabel"
            label="規格標籤"
            onCommit={(dosageSelectLabel) => ctx.update({dosageSelectLabel})}
          />
        ) : null}
        {rows(ctx.block.skuOptions).length ? (
          <ul className="bfy-ortho-skus">
            {rows(ctx.block.skuOptions).map((option, index) => {
              const key = String(option._key || `sku_${index}`)
              const options = rows(ctx.block.skuOptions)
              return (
                <li key={key}>
                  <Field
                    ctx={ctx}
                    className="bfy-ortho-sku"
                    value={text(option.label)}
                    target={`sku:${key}:label`}
                    label="規格"
                    onCommit={(label) => ctx.update({skuOptions: patchRow(options, key, {label})})}
                  />
                </li>
              )
            })}
          </ul>
        ) : null}
        <Field
          ctx={ctx}
          className="bfy-ortho-h3"
          value={text(ctx.block.micronutrientsHeading)}
          target="micronutrientsHeading"
          label="小標"
          onCommit={(micronutrientsHeading) => ctx.update({micronutrientsHeading})}
        />
        <Field
          ctx={ctx}
          className="bfy-ortho-body"
          value={text(ctx.block.micronutrientsBody)}
          target="micronutrientsBody"
          label="說明"
          onCommit={(micronutrientsBody) => ctx.update({micronutrientsBody})}
        />
        <Actions ctx={ctx} field="afterSkuActions" />
      </div>
    </section>
  )
}

function FaqCanvas({ctx}: {ctx: BuyforyousCanvasCtx}) {
  const categories = stringsOf(ctx.block.categories)
  const [category, setCategory] = useState('')
  const faqs = rows(ctx.block.faqs).filter((faq) => !category || text(faq.category) === category)
  return (
    <section className="bfy-ortho-faq">
      <Field
        ctx={ctx}
        className="bfy-ortho-h2"
        value={text(ctx.block.heading)}
        target="heading"
        label="標題"
        onCommit={(heading) => ctx.update({heading})}
      />
      <div className="bfy-ortho-chips">
        <button type="button" className={category === '' ? 'is-active' : ''} onClick={() => setCategory('')}>
          {text(ctx.block.allLabel)}
        </button>
        {categories.map((item) => (
          <button
            key={item}
            type="button"
            className={category === item ? 'is-active' : ''}
            onClick={() => setCategory(item)}
          >
            {item}
          </button>
        ))}
      </div>
      <ul className="bfy-ortho-faq__list">
        {faqs.map((faq, index) => {
          const key = String(faq._key || `faq_${index}`)
          const all = rows(ctx.block.faqs)
          return (
            <li key={key}>
              <details>
                <summary>
                  <Field
                    ctx={ctx}
                    className="bfy-ortho-q"
                    value={text(faq.question)}
                    target={`faq:${key}:question`}
                    label="問題"
                    onCommit={(question) => ctx.update({faqs: patchRow(all, key, {question})})}
                  />
                </summary>
                <Field
                  ctx={ctx}
                  className="bfy-ortho-a"
                  value={text(faq.answer)}
                  target={`faq:${key}:answer`}
                  label="回答"
                  onCommit={(answer) => ctx.update({faqs: patchRow(all, key, {answer})})}
                />
              </details>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export function renderOrthomolCanvasBlock(type: string, ctx: BuyforyousCanvasCtx): ReactNode | null {
  const {block, createKey, update} = ctx

  if (type === 'canvasText') {
    return (
      <Field
        ctx={ctx}
        className="bfy-ortho-body"
        as={textTag(canvasTextStructure(block))}
        value={text(block.content) || text(block.text)}
        target="content"
        label="文字"
        onCommit={(next) => update({content: plainContent(block.content, next, createKey), text: next})}
      />
    )
  }

  if (type === 'orthomolHero') {
    return (
      <header className="bfy-ortho-hero">
        <Field
          ctx={ctx}
          className="bfy-ortho-eyebrow"
          value={text(block.brandEyebrow)}
          target="brandEyebrow"
          label="眉題"
          onCommit={(brandEyebrow) => update({brandEyebrow})}
        />
        <Field
          ctx={ctx}
          className="bfy-ortho-h1"
          value={text(block.pageTitle)}
          target="pageTitle"
          label="主標題"
          onCommit={(pageTitle) => update({pageTitle})}
        />
        <Field
          ctx={ctx}
          className="bfy-ortho-lead"
          value={text(block.pageLead)}
          target="pageLead"
          label="導言"
          onCommit={(pageLead) => update({pageLead})}
        />
        <Field
          ctx={ctx}
          className="bfy-ortho-disclaimer"
          value={text(block.disclaimer)}
          target="disclaimer"
          label="說明"
          onCommit={(disclaimer) => update({disclaimer})}
        />
        <Actions ctx={ctx} field="pageActions" />
      </header>
    )
  }

  if (type === 'orthomolProduct') return <ProductCanvas ctx={ctx} />

  if (type === 'orthomolBenefits') {
    const items = rows(block.items)
    return (
      <section className="bfy-ortho-band">
        <Field
          ctx={ctx}
          className="bfy-ortho-h2 bfy-ortho-center"
          value={text(block.heading)}
          target="heading"
          label="標題"
          onCommit={(heading) => update({heading})}
        />
        <div className="bfy-ortho-benefits">
          {items.map((item, index) => {
            const key = String(item._key || `benefit_${index}`)
            return (
              <article key={key}>
                <Field
                  ctx={ctx}
                  className="bfy-ortho-h3"
                  value={text(item.title)}
                  target={`item:${key}:title`}
                  label="機能標題"
                  onCommit={(title) => update({items: patchRow(items, key, {title})})}
                />
                <Field
                  ctx={ctx}
                  className="bfy-ortho-body"
                  value={text(item.body)}
                  target={`item:${key}:body`}
                  label="機能說明"
                  onCommit={(body) => update({items: patchRow(items, key, {body})})}
                />
              </article>
            )
          })}
        </div>
        <button
          type="button"
          className="array-field-bar"
          onClick={(event) => {
            event.stopPropagation()
            update({
              items: [
                ...items,
                {_key: createKey(), title: '新機能標題', body: '請寫這項機能如何幫助日常。'},
              ],
            })
          }}
        >
          + 新增機能
        </button>
      </section>
    )
  }

  if (type === 'orthomolStories') {
    const items = rows(block.items)
    return (
      <div className="bfy-ortho-stories">
        {items.map((item, index) => {
          const key = String(item._key || `story_${index}`)
          const flip = item.layout === 'image-right'
          return (
            <section key={key} className="bfy-ortho-story">
              <div className={`bfy-ortho-story__grid${flip ? ' is-flip' : ''}`}>
                <div className="bfy-ortho-story__media">
                  <Shot
                    ctx={ctx}
                    src={mediaSrc(item)}
                    alt={text(item.imageAlt)}
                    target={`item:${key}:image`}
                    onPicked={(image) =>
                      update({items: patchRow(items, key, {image, imageSrc: image.url, imageAlt: image.alt})})
                    }
                  />
                </div>
                <div>
                  <Field
                    ctx={ctx}
                    className="bfy-ortho-h2"
                    value={text(item.title)}
                    target={`item:${key}:title`}
                    label="敘事標題"
                    onCommit={(title) => update({items: patchRow(items, key, {title})})}
                  />
                  <Field
                    ctx={ctx}
                    className="bfy-ortho-body"
                    value={text(item.body)}
                    target={`item:${key}:body`}
                    label="敘事內文"
                    onCommit={(body) => update({items: patchRow(items, key, {body})})}
                  />
                </div>
              </div>
            </section>
          )
        })}
        <button
          type="button"
          className="array-field-bar"
          onClick={(event) => {
            event.stopPropagation()
            update({
              items: [
                ...items,
                {
                  _key: createKey(),
                  title: '新敘事標題',
                  body: '請寫這段故事：誰、什麼場景、為什麼有效。',
                  layout: items.length % 2 ? 'image-right' : 'image-left',
                },
              ],
            })
          }}
        >
          + 新增敘事
        </button>
      </div>
    )
  }

  if (type === 'orthomolTraits') {
    return (
      <section className="bfy-ortho-band">
        <div className="bfy-ortho-traits">
          <div>
            <Field
              ctx={ctx}
              className="bfy-ortho-h2"
              value={text(block.heading)}
              target="heading"
              label="標題"
              onCommit={(heading) => update({heading})}
            />
            <StringList ctx={ctx} field="traits" className="bfy-ortho-bullets" />
          </div>
          <div className="bfy-ortho-traits__media">
            <Shot
              ctx={ctx}
              src={mediaSrc(block)}
              alt={text(block.imageAlt)}
              target="image"
              onPicked={(image) => update({image, imageSrc: image.url, imageAlt: image.alt})}
            />
          </div>
        </div>
      </section>
    )
  }

  if (type === 'orthomolFaq') return <FaqCanvas ctx={ctx} />

  return null
}
