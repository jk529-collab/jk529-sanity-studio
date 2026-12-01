import {useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode} from 'react'
import {sanityImageUrl} from '../lib/canvas-block-model'
import {CanvasImage, type CanvasPickedImage} from './canvas-image'
import './shop-hero-canvas-carousel.css'

type CanvasCtx = {
  block: Record<string, any>
  EditableText: (props: {
    value: string
    className?: string
    style?: CSSProperties
    selected?: boolean
    placeholder?: string
    onSelect: () => void
    onCommit: (next: string) => void
  }) => ReactNode
  elementCss: (style?: Record<string, unknown>) => CSSProperties
  getElementStyle: (target: string) => Record<string, unknown>
  isSelected: (target: string) => boolean
  selectElement: (target: string, label: string) => void
  update: (changes: Record<string, unknown>) => void
}

/** 點圖換圖：記住點下去那一刻的幻燈片／商品卡，輪播換張也寫回同一張 */
type PickTarget = {slideKey: string; productKey?: string}
/** 點 CTA 或商品卡 → 就地改連結（slides[].href／products[].href） */
type LinkTarget = PickTarget

/** 卡片內這些區域不觸發連結框（換圖、刪除、確認） */
const NO_LINK_ZONE = '[data-canvas-image], .media-library-modal, .bfy-live__remove-card, .bfy-live__confirm'

function sameTarget(a: PickTarget | null, b: PickTarget) {
  return Boolean(a && a.slideKey === b.slideKey && a.productKey === b.productKey)
}

/** 前台沒有連結的幻燈片／商品卡不顯示，所以欄位就地顯示、不藏在右欄 */
function LinkEditor({value, label, onCommit, onDone}: {value: string; label: string; onCommit: (next: string) => void; onDone: () => void}) {
  const ref = useRef<HTMLInputElement>(null)
  const commit = () => {
    const next = (ref.current?.value || '').trim()
    if (next !== value.trim()) onCommit(next)
  }
  return (
    <label className="bfy-live__link" data-testid="shop-hero-link-editor" onPointerDown={(event) => event.stopPropagation()}>
      <span aria-hidden="true">🔗</span>
      <input
        ref={ref}
        type="text"
        defaultValue={value}
        aria-label={label}
        placeholder="連結，例如 /shop/商品網址（必填）"
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            commit()
            onDone()
          }
          if (event.key === 'Escape') {
            event.preventDefault()
            onDone()
          }
        }}
      />
    </label>
  )
}

function stamp() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
}

function text(value: unknown, fallback = '') {
  return typeof value === 'string' && value.trim() ? value : fallback
}

/** 媒體庫回傳 {asset,url,alt}；schema 的 image 只收 asset，存乾淨的參照避免右欄出現未知欄位 */
function assetImage(picked: {asset?: {_ref?: string}}) {
  const ref = picked.asset?._ref
  return ref ? {_type: 'image', asset: {_type: 'reference', _ref: ref}} : undefined
}

export function ShopHeroCanvasCarousel({ctx}: {ctx: CanvasCtx}) {
  const {block, EditableText: ET, elementCss, getElementStyle, isSelected, selectElement, update} = ctx
  const slides = (Array.isArray(block.slides) ? block.slides : []) as Array<Record<string, unknown>>
  const [index, setIndex] = useState(0)
  const [progress, setProgress] = useState(0)
  const [dragX, setDragX] = useState(0)
  const [paused, setPaused] = useState(false)
  const pausedRef = useRef(false)
  const durationRef = useRef(5500)
  durationRef.current = Math.min(30000, Math.max(1000, (Number(block.intervalSec) || 5.5) * 1000))
  const dragRef = useRef<{id: number; x: number; active: boolean} | null>(null)
  /** 這次按下後有拖曳換張 → 放開時不開媒體庫 */
  const draggedRef = useRef(false)
  const [linkTarget, setLinkTarget] = useState<LinkTarget | null>(null)
  /** 等待確認的刪除對象（幻燈片或商品卡） */
  const [confirmTarget, setConfirmTarget] = useState<LinkTarget | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const startRef = useRef(performance.now())
  const indexRef = useRef(0)
  const progressRef = useRef(0)
  const frameRef = useRef(0)

  useEffect(() => {
    indexRef.current = index
  }, [index])

  useEffect(() => {
    const tick = (now: number) => {
      if (!dragRef.current?.active && !pausedRef.current && slides.length > 1) {
        const next = ((now - startRef.current) / durationRef.current) * 100
        if (next >= 100) {
          const following = (indexRef.current + 1) % slides.length
          indexRef.current = following
          progressRef.current = 0
          setIndex(following)
          setProgress(0)
          startRef.current = now
        } else {
          progressRef.current = next
          setProgress(next)
        }
      }
      frameRef.current = requestAnimationFrame(tick)
    }
    frameRef.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frameRef.current)
  }, [slides.length])

  const go = (step: number) => {
    if (!slides.length) return
    const following = (indexRef.current + step + slides.length) % slides.length
    indexRef.current = following
    setIndex(following)
    setProgress(0)
    startRef.current = performance.now()
    setConfirmTarget(null)
  }

  const togglePause = () => {
    const next = !pausedRef.current
    pausedRef.current = next
    setPaused(next)
    if (!next) startRef.current = performance.now() - (progressRef.current / 100) * durationRef.current
  }
  const addSlide = () => {
    const last = slides[slides.length - 1] || {}
    const lastProducts = (Array.isArray(last.products) ? last.products : []) as Array<Record<string, unknown>>
    const sample = lastProducts[0] || {}
    const following = slides.length
    update({
      slides: [
        ...slides,
        {
          _type: 'shopHeroSlide',
          _key: `slide_${stamp()}`,
          badge: '',
          eyebrow: '',
          title: '',
          subtitle: '',
          backgroundImage: last.backgroundImage,
          tintOpacity: last.tintOpacity ?? 40,
          href: last.href || '#gourmet',
          products: [
            {
              _type: 'shopHeroProduct',
              _key: `card_${stamp()}`,
              name: '',
              price: '',
              spec: '',
              tag: '',
              href: sample.href || last.href || '#gourmet',
              image: sample.image,
            },
          ],
        },
      ],
    })
    indexRef.current = following
    setIndex(following)
    setProgress(0)
    startRef.current = performance.now()
  }
  const removeSlide = (key: string) => {
    if (slides.length <= 1) return
    const at = slides.findIndex((item) => String(item._key) === key)
    if (at < 0) return
    const rest = slides.filter((_, itemIndex) => itemIndex !== at)
    setConfirmTarget(null)
    setLinkTarget(null)
    update({slides: rest})
    const following = Math.min(at, rest.length - 1)
    indexRef.current = following
    setIndex(following)
    setProgress(0)
    startRef.current = performance.now()
  }
  const removeProduct = (key: string) => {
    if (products.length <= 1) return
    setConfirmTarget(null)
    setLinkTarget(null)
    patchSlide({products: products.filter((item, itemIndex) => String(item._key || itemIndex) !== key)})
  }
  const askRemove = (target: LinkTarget) => {
    pause()
    setLinkTarget(null)
    setConfirmTarget(target)
  }

  const addProduct = () => {
    if (!slide || products.length >= 3) return
    const sample = products[products.length - 1] || {}
    patchSlide({
      products: [
        ...products,
        {
          _type: 'shopHeroProduct',
          _key: `card_${stamp()}`,
          name: '',
          price: '',
          spec: '',
          tag: '',
          href: sample.href || slide.href || '#gourmet',
          image: sample.image,
        },
      ],
    })
  }

  useEffect(() => {
    if (!linkTarget) return
    const owner = linkTarget.productKey ? `product:${linkTarget.productKey}` : `slide:${linkTarget.slideKey}`
    const onDown = (event: PointerEvent) => {
      const hit = (event.target as HTMLElement | null)?.closest?.('[data-link-owner]')
      if (hit?.getAttribute('data-link-owner') === owner) return
      // 先讓輸入框 blur 存檔，再關掉
      const active = document.activeElement as HTMLElement | null
      if (active?.closest('.bfy-live__link')) active.blur()
      setLinkTarget(null)
    }
    document.addEventListener('pointerdown', onDown, true)
    return () => document.removeEventListener('pointerdown', onDown, true)
  }, [linkTarget])

  const openLink = (target: LinkTarget) => {
    pause()
    if (!sameTarget(linkTarget, target)) setLinkTarget(target)
  }

  const pause = () => {
    if (pausedRef.current) return
    pausedRef.current = true
    setPaused(true)
  }

  /** 單擊圖片由共用 CanvasImage 開媒體庫；這裡只管拖曳換張（超過門檻才算） */
  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement
    if (target.closest('button, a, label, input, [contenteditable="true"]')) return
    draggedRef.current = false
    dragRef.current = {id: event.pointerId, x: event.clientX, active: false}
  }
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag || drag.id !== event.pointerId) return
    const delta = event.clientX - drag.x
    if (!drag.active && Math.abs(delta) > 8) {
      drag.active = true
      draggedRef.current = true
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    if (drag.active) setDragX(delta)
  }
  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag || drag.id !== event.pointerId) return
    dragRef.current = null
    if (!drag.active) return
    const delta = event.clientX - drag.x
    setDragX(0)
    if (Math.abs(delta) >= 90) go(delta < 0 ? 1 : -1)
    else if (!pausedRef.current) startRef.current = performance.now() - (progressRef.current / 100) * durationRef.current
  }

  const applyPicked = (target: PickTarget, picked: CanvasPickedImage) => {
    const image = assetImage(picked)
    if (!image) return
    update({
      slides: slides.map((item) => {
        if (String(item._key) !== target.slideKey) return item
        if (!target.productKey) return {...item, backgroundImage: image}
        const list = (Array.isArray(item.products) ? item.products : []) as Array<Record<string, unknown>>
        return {
          ...item,
          products: list.map((product) => (String(product._key) === target.productKey ? {...product, image} : product)),
        }
      }),
    })
  }

  const slide = slides[index]
  const products = (Array.isArray(slide?.products) ? slide.products : []) as Array<Record<string, unknown>>
  const slideKey = String(slide?._key || index)
  const bg = sanityImageUrl(slide?.backgroundImage)
  const tint = Number(slide?.tintOpacity ?? 40) / 100

  const patchSlide = (patch: Record<string, unknown>) => {
    update({
      slides: slides.map((item, itemIndex) => (itemIndex === index ? {...item, ...patch} : item)),
    })
  }
  const patchProduct = (productIndex: number, patch: Record<string, unknown>) => {
    patchSlide({products: products.map((item, itemIndex) => (itemIndex === productIndex ? {...item, ...patch} : item))})
  }
  /** 畫布上直接改的文字；空白時只顯示灰色提示（不當成內容） */
  const field = (
    target: string,
    label: string,
    value: unknown,
    onCommit: (next: string) => void,
    className: string,
    placeholder = label,
  ) => (
    <ET
      className={className}
      value={text(value)}
      placeholder={placeholder}
      style={elementCss(getElementStyle(target))}
      selected={isSelected(target)}
      onSelect={() => selectElement(target, label)}
      onCommit={onCommit}
    />
  )
  const interval = Number(block.intervalSec) || 5.5
  /** 整個幻燈片選取時，右欄「字級」寫在 block.displayStyle.fontSize；和前台一樣當成主標字級（--bfy-size）。 */
  const blockFontSize = (block.displayStyle as {fontSize?: unknown} | undefined)?.fontSize
  const rootStyle =
    typeof blockFontSize === 'string' && /^\d+(\.\d+)?(px|rem|em)$/.test(blockFontSize.trim())
      ? ({'--bfy-size': blockFontSize.trim()} as CSSProperties)
      : undefined
  const slideLinkOpen = Boolean(slide && sameTarget(linkTarget, {slideKey}))

  return (
    <div className="bfy-live" ref={rootRef} style={rootStyle} onFocusCapture={pause}>
      {field('topBar', '頂部公告', block.topBar, (topBar) => update({topBar}), 'bfy-live__bar')}
      <div
        className="bfy-live__frame"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div className="bfy-live__stage" style={{transform: `translateX(${dragX * 0.18}px)`}}>
          <CanvasImage
            variant="background"
            className={`bfy-live__bg${bg ? '' : ' bfy-live__bg--empty'}`}
            label="背景圖"
            src={bg}
            empty=""
            draggable={false}
            testId="shop-hero-background"
            extras="none"
            canOpen={() => !draggedRef.current}
            onActivate={() => {
              pause()
              selectElement(`slide:${slideKey}:backgroundImage`, '幻燈片背景圖')
            }}
            onPick={(picked) => applyPicked({slideKey}, picked)}
          />
          <div
            className="bfy-live__shade"
            style={{
              background: `linear-gradient(90deg, rgba(0,0,0,${tint * 0.65}) 0%, rgba(0,0,0,${tint * 0.15}) 55%, rgba(0,0,0,0.05) 100%), rgba(0,0,0,${tint * 0.25})`,
            }}
          />
          {slide ? (
            <div className="bfy-live__content" key={slideKey}>
              <div className="bfy-live__copy">
                {field(`slide:${slideKey}:badge`, '標籤', slide.badge, (badge) => patchSlide({badge}), 'bfy-live__badge', '＋ 標籤')}
                {field(`slide:${slideKey}:eyebrow`, '英文小標', slide.eyebrow, (eyebrow) => patchSlide({eyebrow}), 'bfy-live__eyebrow')}
                {field(`slide:${slideKey}:title`, '標題', slide.title, (title) => patchSlide({title}), 'bfy-live__title')}
                {field(`slide:${slideKey}:subtitle`, '副標', slide.subtitle, (subtitle) => patchSlide({subtitle}), 'bfy-live__sub')}
                <div
                  className={`bfy-live__cta-wrap${slideLinkOpen ? ' is-linking' : ''}`}
                  data-link-owner={`slide:${slideKey}`}
                  data-testid="shop-hero-cta"
                  onFocusCapture={() => openLink({slideKey})}
                  onClick={() => openLink({slideKey})}
                >
                  {field('ctaLabel', '按鈕文字', block.ctaLabel, (ctaLabel) => update({ctaLabel}), 'bfy-live__cta')}
                  {slideLinkOpen ? (
                    <LinkEditor
                      key={`link-${slideKey}`}
                      label="按鈕連結"
                      value={text(slide.href)}
                      onCommit={(href) => patchSlide({href})}
                      onDone={() => setLinkTarget(null)}
                    />
                  ) : null}
                </div>
              </div>
              <div className="bfy-live__cards">
                {products.map((product, productIndex) => {
                  const productKey = String(product._key || productIndex)
                  const photo = sanityImageUrl(product.image)
                  const linking = sameTarget(linkTarget, {slideKey, productKey})
                  const confirming = sameTarget(confirmTarget, {slideKey, productKey})
                  const lastProduct = products.length <= 1
                  return (
                    <article
                      key={productKey}
                      className={`bfy-live__card${linking ? ' is-linking' : ''}`}
                      style={{animationDelay: `${productIndex * 100}ms`}}
                      data-link-owner={`product:${productKey}`}
                      data-testid="shop-hero-card"
                      onClick={(event) => {
                        if ((event.target as HTMLElement).closest(NO_LINK_ZONE)) return
                        openLink({slideKey, productKey})
                      }}
                      onFocusCapture={(event) => {
                        if ((event.target as HTMLElement).closest(NO_LINK_ZONE)) return
                        openLink({slideKey, productKey})
                      }}
                    >
                      <CanvasImage
                        className="bfy-live__photo"
                        label="商品圖"
                        src={photo}
                        draggable={false}
                        testId="shop-hero-product-photo"
                        extras="none"
                        canOpen={() => !draggedRef.current}
                        onActivate={() => {
                          pause()
                          selectElement(`slide:${slideKey}:product:${productKey}:image`, '商品卡圖片')
                        }}
                        onPick={(picked) => applyPicked({slideKey, productKey}, picked)}
                      />
                      {field(`product:${productKey}:tag`, '商品標籤', product.tag, (tag) => patchProduct(productIndex, {tag}), 'bfy-live__tag', '＋ 標籤')}
                      {field(`product:${productKey}:name`, '商品名稱', product.name, (name) => patchProduct(productIndex, {name}), 'bfy-live__name')}
                      {field(`product:${productKey}:spec`, '規格', product.spec, (spec) => patchProduct(productIndex, {spec}), 'bfy-live__spec')}
                      {field(`product:${productKey}:price`, '價格', product.price, (price) => patchProduct(productIndex, {price}), 'bfy-live__price')}
                      <button
                        type="button"
                        className="bfy-live__remove-card"
                        data-testid="shop-hero-remove-product"
                        aria-label="刪除此商品"
                        title={lastProduct ? '每張幻燈片至少保留一個商品' : '刪除此商品'}
                        disabled={lastProduct}
                        onClick={(event) => {
                          event.stopPropagation()
                          askRemove({slideKey, productKey})
                        }}
                      >
                        ×
                      </button>
                      {confirming ? (
                        <div
                          className="bfy-live__confirm bfy-live__confirm--card"
                          data-testid="shop-hero-confirm"
                          onClick={(event) => event.stopPropagation()}
                          onFocusCapture={(event) => event.stopPropagation()}
                        >
                          <span>刪除這個商品？</span>
                          <button
                            type="button"
                            className="bfy-live__confirm-yes"
                            data-testid="shop-hero-confirm-yes"
                            onClick={() => removeProduct(productKey)}
                          >
                            刪除
                          </button>
                          <button type="button" className="bfy-live__confirm-no" data-testid="shop-hero-confirm-no" onClick={() => setConfirmTarget(null)}>
                            取消
                          </button>
                        </div>
                      ) : null}
                      {linking ? (
                        <LinkEditor
                          key={`link-${productKey}`}
                          label="商品連結"
                          value={text(product.href)}
                          onCommit={(href) => patchProduct(productIndex, {href})}
                          onDone={() => setLinkTarget(null)}
                        />
                      ) : null}
                    </article>
                  )
                })}
                {products.length < 3 ? (
                  <button type="button" className="bfy-live__add-card" data-testid="shop-hero-add-product" onClick={addProduct}>
                    ＋ 商品
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
        <div className="bfy-live__corner" data-testid="shop-hero-corner">
          <span className="bfy-live__count">{slides.length ? `${index + 1} / ${slides.length}` : '0 / 0'}</span>
          <button type="button" className="bfy-live__chip" data-testid="shop-hero-add-slide" onClick={addSlide}>
            ＋ 新增一張
          </button>
          {slide && sameTarget(confirmTarget, {slideKey}) ? (
            <span className="bfy-live__confirm bfy-live__confirm--slide" data-testid="shop-hero-confirm">
              <span>刪除這張？</span>
              <button type="button" className="bfy-live__confirm-yes" data-testid="shop-hero-confirm-yes" onClick={() => removeSlide(slideKey)}>
                刪除
              </button>
              <button type="button" className="bfy-live__confirm-no" data-testid="shop-hero-confirm-no" onClick={() => setConfirmTarget(null)}>
                取消
              </button>
            </span>
          ) : (
            <button
              type="button"
              className="bfy-live__chip bfy-live__chip--danger"
              data-testid="shop-hero-remove-slide"
              disabled={!slide || slides.length <= 1}
              title={slides.length <= 1 ? '至少要保留一張幻燈片' : '刪除目前這張幻燈片'}
              onClick={() => askRemove({slideKey})}
            >
              刪除這張
            </button>
          )}
          <label className="bfy-live__chip bfy-live__interval">
            每
            <input
              type="number"
              min={1}
              max={30}
              step={0.5}
              aria-label="換張秒數"
              data-testid="shop-hero-interval"
              key={`interval-${interval}`}
              defaultValue={interval}
              onBlur={(event) => {
                const next = Number(event.currentTarget.value)
                if (!Number.isFinite(next) || next === interval) return
                update({intervalSec: Math.min(30, Math.max(1, next))})
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur()
              }}
            />
            秒換張
          </label>
        </div>
        <button type="button" className="bfy-live__arrow bfy-live__arrow--prev" aria-label="上一張" onClick={() => go(-1)}>‹</button>
        <button type="button" className="bfy-live__arrow bfy-live__arrow--next" aria-label="下一張" onClick={() => go(1)}>›</button>
        <button type="button" className="bfy-live__pause" aria-pressed={paused} aria-label={paused ? '繼續播放' : '暫停'} onClick={togglePause}>
          {paused ? '▶' : '❚❚'}
        </button>
        <div className="bfy-live__progress" aria-hidden="true">
          <i style={{width: `${progress}%`}} />
          <span style={{left: `calc(${progress}% - 3px)`}} />
        </div>
      </div>
    </div>
  )
}
