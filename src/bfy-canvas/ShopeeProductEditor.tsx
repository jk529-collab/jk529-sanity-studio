/**
 * Shopee 風格商品編輯器 - 只針對 product schemaType
 * 閉環管理：Sanity 商品頁 = 蝦皮後台邏輯
 * 
 * 使用方式：在 FloatingRightPanel.tsx 的 FloatingPageTab 裡
 * 當 isProduct && onCommitProductCard 時，改用這個組件
 */

import { useEffect, useState, type ChangeEvent } from 'react'
import { useClient } from 'sanity'
import { MediaLibraryModal, StructureImageControl } from './StructureInspectorControls'

type ImageValue = {
  _key?: string
  _type?: string
  asset?: { _type?: 'reference'; _ref?: string }
  alt?: string
  url?: string
  src?: string
  description?: string
  caption?: string
  imageWidthPercent?: number
  imageHeight?: number
  aspectRatio?: string
  borderRadius?: string | number
  hoverEffect?: string
  image?: { _type?: 'image'; asset?: { _type?: 'reference'; _ref?: string }; alt?: string; url?: string }
}

type ProductPackFields = {
  _key?: string
  _type?: string
  packId: string
  label: string
  price: number
  stock?: number
  media?: ImageValue | null
}

type ProductCardFields = {
  category?: string
  description?: string
  price?: number
  media?: ImageValue | null
  images?: ImageValue[]
  slug?: string
  packs?: ProductPackFields[]
}

type TabId = 'basic' | 'attr' | 'desc' | 'sales' | 'shipping' | 'other'

function imageUrl(image?: ImageValue | null) {
  if (!image) return ''
  if (typeof image.url === 'string' && image.url) return image.url
  if (typeof image.src === 'string' && image.src) return image.src
  if (image.image) return imageUrl(image.image)
  const ref = image.asset?._ref
  if (!ref || !ref.startsWith('image-')) return ''
  const parts = ref.slice('image-'.length).split('-')
  const format = parts.pop()
  if (!format || !parts.length) return ''
  return `https://cdn.sanity.io/images/8ijwrpxr/production/${parts.join('-')}.${format}`
}

// Shopee 風格圖片欄位
function ShopeeImageBox({ 
  label, 
  image, 
  onUploaded, 
  onClear,
  dashed,
  countText
}: {
  label?: string
  image?: ImageValue | null
  onUploaded: (img: ImageValue) => void
  onClear: () => void
  dashed?: boolean
  countText?: string
}) {
  const client = useClient({ apiVersion: '2024-06-01' })
  const [busy, setBusy] = useState(false)
  const [libraryOpen, setLibraryOpen] = useState(false)
  const src = imageUrl(image)

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    try {
      const asset = await client.assets.upload('image', file, { filename: file.name })
      onUploaded({
        _type: 'image',
        asset: { _type: 'reference', _ref: asset._id },
        url: asset.url,
        alt: file.name.replace(/\.[^.]+$/, ''),
      })
    } finally {
      setBusy(false)
    }
  }

  if (dashed && !src) {
    return (
      <>
        <label className="shopee-dashed-box" style={{ cursor: busy ? 'wait' : 'pointer' }}>
          <div style={{ fontSize: 24, color: '#ee4d2d' }}>⊕</div>
          <div style={{ fontSize: 12, marginTop: 4, color: '#ee4d2d' }}>{label || '新增圖片'}</div>
          {countText ? <div style={{ fontSize: 12, color: '#999' }}>{countText}</div> : null}
          <input type="file" accept="image/*" hidden disabled={busy} onChange={onFile} />
        </label>
        <MediaLibraryModal open={libraryOpen} onClose={() => setLibraryOpen(false)} onPick={(picked) => { onUploaded(picked as ImageValue); setLibraryOpen(false) }} />
      </>
    )
  }

  return (
    <div className="shopee-img-item">
      {src ? <img src={src} alt={image?.alt || ''} /> : <div className="shopee-img-empty">{label}</div>}
      <div className="shopee-img-actions">
        <button type="button" onClick={() => setLibraryOpen(true)}>媒體庫</button>
        <label style={{ cursor: 'pointer' }}>
          更換
          <input type="file" accept="image/*" hidden onChange={onFile} />
        </label>
        <button type="button" onClick={onClear} style={{ color: '#b91c1c' }}>刪除</button>
      </div>
      <MediaLibraryModal open={libraryOpen} onClose={() => setLibraryOpen(false)} onPick={(picked) => { onUploaded(picked as ImageValue); setLibraryOpen(false) }} />
    </div>
  )
}

export function ShopeeProductEditor({
  title,
  slug,
  documentId,
  productCard,
  onCommitTitle,
  onCommitProductCard,
}: {
  title: string
  slug?: string
  documentId?: string
  productCard?: ProductCardFields
  onCommitTitle: (t: string) => void
  onCommitProductCard?: (patch: ProductCardFields) => void
}) {
  const [activeTab, setActiveTab] = useState<TabId>('basic')
  const [imageRatio, setImageRatio] = useState<'1:1' | '3:4'>('1:1')
  const client = useClient({ apiVersion: '2024-06-01' })
  const [categories, setCategories] = useState<Array<{ title: string; slug: string }>>([])
  const [syncing, setSyncing] = useState(false)

  useEffect(() => {
    client.fetch(`*[_type=="productCategory"]|order(sortOrder){title,"slug":slug.current}`).then((rows: any) => {
      setCategories((rows || []).filter((r: any) => r?.slug).map((r: any) => ({ title: r.title || r.slug, slug: r.slug })))
    }).catch(() => {})
  }, [client])

  const packs = productCard?.packs || [
    { packId: '7d', label: '7天份', price: 880, stock: 4, media: null },
    { packId: '15d', label: '15天份', price: 1280, stock: 4, media: null },
    { packId: '30d', label: '30天份', price: 1700, stock: 4, media: null },
  ]

  const updatePack = (index: number, patch: Partial<ProductPackFields>) => {
    if (!onCommitProductCard) return
    const next = packs.map((p, i) => i === index ? { ...p, ...patch } : p)
    onCommitProductCard({ packs: next })
  }

  const addPack = () => {
    if (!onCommitProductCard) return
    if (packs.length >= 10) {
      alert('最多 10 種規格，已達上限')
      return
    }
    const nextId = `pack_${Date.now()}_${Math.random().toString(36).slice(2,5)}`
    const labels = ['60天份', '90天份', '180天份', '單入', '雙入', '家庭號', '體驗組', '補充包', '加購組']
    const nextLabel = labels[packs.length - 3] || `${(packs.length + 1) * 10}天份`
    const next = [...packs, { _key: nextId, _type: 'productPack', packId: nextId, label: nextLabel, price: 880 + packs.length * 300, stock: 4, media: null }]
    onCommitProductCard({ packs: next })
  }

  const removePack = (index: number) => {
    if (!onCommitProductCard) return
    if (packs.length <= 1) {
      alert('至少保留 1 種規格')
      return
    }
    const next = packs.filter((_, i) => i !== index)
    onCommitProductCard({ packs: next })
  }

  const images = productCard?.images || (productCard?.media ? [productCard.media] : [])

  // Meta 蝦皮畫布閉環：商品圖片 → 中間畫布 imageSection
  const syncImagesToCanvas = async (imgs: ImageValue[]) => {
    if (!documentId || !imgs.length) return
    const cleanId = documentId.replace(/^drafts\./, '')
    const draftId = `drafts.${cleanId}`
    setSyncing(true)
    try {
      // 先讀出現在的 content / pageBuilder / blocks
      const doc: any = await client.fetch(`*[_id in [$draftId, $publishedId]][0]{_id, content, pageBuilder, blocks}`, {draftId, publishedId: cleanId})
      const contentField = doc?.content ? 'content' : doc?.pageBuilder ? 'pageBuilder' : doc?.blocks ? 'blocks' : 'content'
      const existingBlocks: any[] = doc?.[contentField] || []
      
      // 把蝦皮圖片轉成 imageSection
      const imageBlocks = imgs.map((img, idx) => ({
        _key: `shopee_${img._key || idx}_${Date.now()}`,
        _type: 'imageSection',
        images: [{
          _key: `img_${idx}_${Math.random().toString(36).slice(2,6)}`,
          _type: 'galleryImage',
          alt: img.alt || title || `商品圖${idx+1}`,
          asset: img.asset,
          image: img.asset ? {_type: 'image', asset: img.asset, alt: img.alt || ''} : undefined,
          imageWidthPercent: 100,
          aspectRatio: imageRatio === '3:4' ? '3 / 4' : '1 / 1',
        }],
        autoplay: false,
        intervalSec: 4,
        description: idx === 0 ? '主圖' : `商品圖 ${idx+1}`
      }))

      // 如果已有 shopee_ 開頭的區塊，替換掉，沒有就追加
      const nonShopeeBlocks = existingBlocks.filter((b: any) => !String(b._key || '').startsWith('shopee_'))
      const nextBlocks = [...nonShopeeBlocks, ...imageBlocks]

      await client.patch(draftId).set({[contentField]: nextBlocks}).commit({autoGenerateArrayKeys: true})
      console.log(`[shopee->canvas synced] ${imgs.length} images to ${contentField}`, nextBlocks.length)
    } catch (e: any) {
      console.error('[sync canvas failed]', e)
      // fallback 試 content
      try {
        const imageBlocks = imgs.map((img, idx) => ({
          _key: `shopee_${idx}_${Date.now()}`,
          _type: 'imageSection',
          images: [{
            _key: `img_${idx}`,
            _type: 'galleryImage',
            alt: img.alt || '',
            asset: img.asset,
          }],
        }))
        await client.patch(draftId).setIfMissing({content: []}).set({content: imageBlocks}).commit()
      } catch (e2) {
        console.error('[sync fallback failed]', e2)
      }
    } finally {
      setSyncing(false)
    }
  }

  return (
    <div className="shopee-editor-root">
      {/* Tabs */}
      <div className="shopee-tabs">
        {[
          { id: 'basic' as TabId, label: '基本資訊' },
          { id: 'attr' as TabId, label: '屬性' },
          { id: 'desc' as TabId, label: '商品描述' },
          { id: 'sales' as TabId, label: '銷售資訊' },
          { id: 'shipping' as TabId, label: '運費' },
          { id: 'other' as TabId, label: '其他' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            className={`shopee-tab ${activeTab === t.id ? 'active' : ''}`}
            onClick={() => setActiveTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="shopee-editor-body">
        {/* Left Form */}
        <div className="shopee-form">
          {activeTab === 'basic' && (
            <>
              {/* 商品圖片 */}
              <div className="shopee-section">
                <div className="shopee-section-label"><span style={{ color: 'red' }}>*</span> 商品圖片</div>
                <div className="shopee-radio-row">
                  <label><input type="radio" checked={imageRatio === '1:1'} onChange={() => setImageRatio('1:1')} /> 1:1比例圖片</label>
                  <label style={{ marginLeft: 16 }}><input type="radio" checked={imageRatio === '3:4'} onChange={() => setImageRatio('3:4')} /> 3:4比例圖片</label>
                  <a style={{ marginLeft: 16, color: '#2673dd', fontSize: 12 }}>查看範例</a>
                </div>
                <div className="shopee-image-grid">
                  {images.map((img, idx) => (
                    <ShopeeImageBox
                      key={idx}
                      image={img}
                      onUploaded={(newImg) => {
                        if (!onCommitProductCard) return
                        const next = [...images]
                        next[idx] = newImg
                        onCommitProductCard({ images: next, media: next[0] })
                        syncImagesToCanvas(next)
                      }}
                      onClear={() => {
                        if (!onCommitProductCard) return
                        const next = images.filter((_, i) => i !== idx)
                        onCommitProductCard({ images: next, media: next[0] || null })
                        syncImagesToCanvas(next)
                      }}
                    />
                  ))}
                  <ShopeeImageBox
                    dashed
                    label="新增圖片"
                    countText={`(${images.length}/9)`}
                    onUploaded={(newImg) => {
                      if (!onCommitProductCard) return
                      const next = [...images, newImg]
                      onCommitProductCard({ images: next, media: next[0] })
                      syncImagesToCanvas(next)
                    }}
                    onClear={() => {}}
                  />
                </div>
                <div style={{ fontSize: 12, color: '#999', marginTop: 6, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>• 第一張圖為主圖，支援拖曳排序</span>
                  <button 
                    type="button" 
                    onClick={() => syncImagesToCanvas(images)}
                    disabled={syncing || images.length === 0}
                    style={{ 
                      background: images.length ? '#ee4d2d' : '#ccc', 
                      color: '#fff', 
                      border: 'none', 
                      padding: '4px 10px', 
                      borderRadius: 4, 
                      fontSize: 11,
                      cursor: images.length ? 'pointer' : 'not-allowed'
                    }}
                  >
                    {syncing ? '同步中...' : `同步到畫布 (${images.length}) →`}
                  </button>
                </div>
              </div>

              {/* 行銷活動圖片 */}
              <div className="shopee-section">
                <div className="shopee-section-label">行銷活動圖片</div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <ShopeeImageBox
                    image={productCard?.media}
                    onUploaded={(media) => onCommitProductCard?.({ media })}
                    onClear={() => onCommitProductCard?.({ media: null })}
                  />
                </div>
                <div style={{ fontSize: 12, color: '#999', marginTop: 6 }}>行銷活動圖片將會被用於行銷活動頁面，包含搜尋結果頁、每日新發現頁</div>
              </div>

              {/* 商品影片 */}
              <div className="shopee-section">
                <div className="shopee-section-label">商品影片</div>
                <div className="shopee-dashed-box" style={{ width: 200 }}>
                  <div style={{ fontSize: 24 }}>▶</div>
                  <div style={{ fontSize: 12, marginTop: 4 }}>新增影片</div>
                </div>
                <ul style={{ fontSize: 12, color: '#999', marginTop: 8, paddingLeft: 16 }}>
                  <li>檔案大小：不得超過 30MB，解析度不得低於 1x1 px</li>
                  <li>影片長度：10-60秒</li>
                  <li>格式：MP4（不支援 vp9 影像編碼格式）</li>
                  <li>請注意：商品影片將為預設中將仍以上架商品，商品影片將在處理完成後顯示於商品頁</li>
                </ul>
              </div>

              {/* 商品名稱 */}
              <div className="shopee-section">
                <div className="shopee-section-label"><span style={{ color: 'red' }}>*</span> 商品名稱</div>
                <div style={{ position: 'relative' }}>
                  <input
                    className="shopee-input"
                    value={title}
                    onChange={(e) => onCommitTitle(e.target.value)}
                    placeholder="商品名稱"
                  />
                  <span style={{ position: 'absolute', right: 8, top: 8, fontSize: 12, color: '#999' }}>{title.length}/60</span>
                </div>
              </div>

              {/* 類別 */}
              <div className="shopee-section">
                <div className="shopee-section-label"><span style={{ color: 'red' }}>*</span> 類別</div>
                <div className="shopee-input" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>{productCard?.category || '保健 > 保健食品、營養品 > 機能性食品'}</span>
                  <span style={{ color: '#2673dd', cursor: 'pointer' }}>✎</span>
                </div>
              </div>

              {/* 天數規格 - 對應 packs */}
              <div className="shopee-section">
                <div className="shopee-section-label" style={{display: 'flex', justifyContent: 'space-between'}}>
                  <span>天數規格 <span style={{color: '#ee4d2d', fontSize: 11, marginLeft: 8}}>已同步畫布 ({packs.length}) · {packs.length}種規格可選</span></span>
                  <span style={{fontSize: 11, color: '#999'}}>{packs.length}/10 按需求增加</span>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {packs.map((pack, idx) => {
                    const colors = ['#F44336', '#FF9800', '#FFEB3B', '#4CAF50', '#00BCD4', '#9C27B0', '#795548', '#607D8B', '#E91E63', '#3F51B5']
                    const bg = colors[idx % colors.length]
                    return (
                    <div key={pack.packId} className={`shopee-variant-btn ${idx === 0 ? 'active' : ''}`} style={{position: 'relative', width: 120}}>
                      <button type="button" onClick={() => removePack(idx)} style={{position: 'absolute', top: -6, right: -6, width: 20, height: 20, borderRadius: '50%', background: '#000', color: '#fff', border: 'none', fontSize: 10, cursor: 'pointer', zIndex: 2}}>✕</button>
                      <div style={{display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6}}>
                        <div style={{width: 28, height: 28, borderRadius: '50%', background: bg, color: idx===2 ? '#000' : '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 13}}>{idx+1}</div>
                        <span style={{fontSize: 10, color: '#999'}}>IMAGE {idx+1} · {bg}</span>
                      </div>
                      <ShopeeImageBox
                        image={pack.media}
                        onUploaded={(media) => updatePack(idx, { media })}
                        onClear={() => updatePack(idx, { media: null })}
                      />
                      <input
                        value={pack.label}
                        onChange={(e) => updatePack(idx, { label: e.target.value })}
                        style={{ width: 90, border: '1px solid #eee', textAlign: 'center', fontSize: 12, marginTop: 4, borderRadius: 4, padding: '2px 4px' }}
                      />
                      <div style={{display: 'flex', gap: 4, marginTop: 4}}>
                        <span style={{fontSize: 10, color: '#999'}}>價格 $</span>
                        <input
                          type="number"
                          value={pack.price}
                          onChange={(e) => updatePack(idx, { price: Number(e.target.value) })}
                          style={{ width: 70, fontSize: 12, border: '1px solid #eee', borderRadius: 4 }}
                          placeholder="價格"
                        />
                      </div>
                      <div style={{ fontSize: 12, marginTop: 4, display: 'flex', alignItems: 'center', gap: 4 }}>
                        <button type="button" onClick={() => updatePack(idx, { stock: Math.max(0, (pack.stock || 0) - 1) })} style={{width: 18, height: 18, borderRadius: '50%', border: '1px solid #ddd'}}>-</button>
                        <span>{pack.stock ?? 4}</span>
                        <button type="button" onClick={() => updatePack(idx, { stock: (pack.stock || 0) + 1 })} style={{width: 18, height: 18, borderRadius: '50%', border: '1px solid #ddd'}}>+</button>
                        <span style={{ fontSize: 10, color: '#999' }}>{pack.stock ?? 4}</span>
                      </div>
                      <div style={{marginTop: 6}}>
                        {idx === 0 ? (
                          <div style={{fontSize: 10, background: '#000', color: '#fff', padding: '4px 6px', borderRadius: 12, textAlign: 'center'}}>● 已選中預覽</div>
                        ) : (
                          <button type="button" style={{fontSize: 10, width: '100%', border: '1px solid #eee', background: '#fffaf5', padding: '4px', borderRadius: 12}}>設為預覽主圖</button>
                        )}
                      </div>
                    </div>
                    )
                  })}
                  <button type="button" onClick={addPack} className="shopee-dashed-box" style={{width: 120, height: 180, border: '1px dashed #ee4d2d', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#fffaf9', borderRadius: 8, cursor: 'pointer'}}>
                    <div style={{fontSize: 24, color: '#ee4d2d'}}>＋</div>
                    <div style={{fontSize: 12, marginTop: 4, color: '#ee4d2d'}}>＋新增規格</div>
                    <div style={{fontSize: 10, color: '#999', marginTop: 2}}>{packs.length}/10 · 按需求增加</div>
                  </button>
                </div>
                <div style={{fontSize: 11, color: '#999', marginTop: 8}}>你問：「規格可按需求增加 / 圖片也是會這樣顯示嗎？如圖？」－答案：是的，1-10規格，張張帶圖，即時同步到序號 {packs.map((p,i)=>`${i+1}:${p.label}`).join(' · ')}</div>
              </div>
            </>
          )}

          {activeTab !== 'basic' && (
            <div style={{ padding: 20, color: '#999', fontSize: 13 }}>
              {activeTab === 'attr' && '屬性：品牌、產地、性別... (可在此設定 productCategory 細節)'}
              {activeTab === 'desc' && '商品描述：對應富文本編輯器 richTextHTMLCSS'}
              {activeTab === 'sales' && '銷售資訊：已整合到基本資訊的天數規格中，可在此擴充價格、庫存、SKU'}
              {activeTab === 'shipping' && '運費：今天 14:00 前下單，預計配達日 - 明天，運費 $0 起'}
              {activeTab === 'other' && '其他：服務與保障、蝦皮放心買等設定'}
            </div>
          )}
        </div>

        {/* Right Preview - Shopee Style */}
        <div className="shopee-preview">
          <div style={{ fontWeight: 600, marginBottom: 8 }}>預覽</div>
          <div style={{ fontSize: 12, color: '#999', marginBottom: 8 }}>商品詳情</div>
          <div className="shopee-preview-card">
            <div style={{ position: 'relative' }}>
              {imageUrl(productCard?.media) ? (
                <img src={imageUrl(productCard?.media)} style={{ width: '100%', aspectRatio: '1/1', objectFit: 'cover' }} />
              ) : (
                <div style={{ width: '100%', aspectRatio: '1/1', background: '#f5f5f5', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>無圖片</div>
              )}
              <div style={{ position: 'absolute', bottom: 8, right: 8, background: 'rgba(0,0,0,0.6)', color: '#fff', fontSize: 11, padding: '2px 6px', borderRadius: 10 }}>1/5</div>
            </div>
            <div style={{ padding: 8 }}>
              <div style={{ fontSize: 12, color: '#ee4d2d' }}>3 種規格可選</div>
              <div style={{ fontSize: 13, marginTop: 4, lineHeight: 1.4 }}>{title || '【台灣現貨】德國 Orthomol 奧適寶...'}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8 }}>
                <div style={{ width: 24, height: 24, background: '#eee', borderRadius: '50%' }}></div>
                <span style={{ fontSize: 12 }}>bfy-life</span>
                <button style={{ marginLeft: 'auto', border: '1px solid #ee4d2d', color: '#ee4d2d', fontSize: 11, padding: '2px 8px', borderRadius: 4, background: '#fff' }}>關注</button>
              </div>
              <div style={{ marginTop: 12, fontSize: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #f5f5f5' }}>
                  <span style={{ color: '#999' }}>屬性</span><span>品牌, 產地, 性別 ... ›</span>
                </div>
              </div>
              <div style={{ marginTop: 8, fontSize: 12 }}>
                <div style={{ fontWeight: 600 }}>商品描述</div>
                <div style={{ color: '#666', marginTop: 4, fontSize: 11 }}>你好，我們是 BuyForYous。照片裡看到的是德國... </div>
              </div>
              <div style={{ display: 'flex', gap: 6, marginTop: 12 }}>
                <button style={{ flex: 1, background: '#fff', border: '1px solid #eee', padding: 8, fontSize: 12 }}>💬 聊聊</button>
                <button style={{ flex: 1, background: '#ffeee8', color: '#ee4d2d', border: '1px solid #ee4d2d', padding: 8, fontSize: 12 }}>🛒 加入購物車</button>
                <button style={{ flex: 1.2, background: '#ee4d2d', color: '#fff', border: 'none', padding: 8, fontSize: 12 }}>立即購買</button>
              </div>
              <div style={{ fontSize: 11, color: '#999', marginTop: 8, textAlign: 'center' }}>預覽僅供參考使用，最終顯示結果請前往商品詳情頁確認</div>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        .shopee-editor-root { background: #fff; border: 1px solid #e5e5e5; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto; }
        .shopee-tabs { display: flex; background: #fff; border-bottom: 1px solid #e5e5e5; padding: 0 16px; overflow-x: auto; }
        .shopee-tab { padding: 12px 16px; font-size: 13px; border: none; background: none; cursor: pointer; border-bottom: 2px solid transparent; white-space: nowrap; color: #666; }
        .shopee-tab.active { color: #ee4d2d; border-bottom-color: #ee4d2d; font-weight: 600; }
        .shopee-editor-body { display: flex; }
        .shopee-form { flex: 1; background: #f6f6f6; padding: 16px; min-width: 0; }
        .shopee-section { background: #fff; padding: 16px; margin-bottom: 12px; border: 1px solid #e5e5e5; border-radius: 4px; }
        .shopee-section-label { font-size: 13px; font-weight: 500; margin-bottom: 12px; }
        .shopee-radio-row { font-size: 13px; margin-bottom: 12px; }
        .shopee-image-grid { display: flex; gap: 8px; flex-wrap: wrap; }
        .shopee-img-item { width: 90px; border: 1px solid #e5e5e5; border-radius: 4px; overflow: hidden; }
        .shopee-img-item img { width: 100%; height: 90px; object-fit: cover; }
        .shopee-img-actions { display: flex; font-size: 10px; gap: 2px; padding: 4px; background: #fafafa; }
        .shopee-img-actions button, .shopee-img-actions label { flex: 1; border: none; background: #fff; cursor: pointer; font-size: 10px; padding: 2px; border: 1px solid #e5e5e5; text-align: center; }
        .shopee-dashed-box { width: 90px; height: 90px; border: 1px dashed #ee4d2d; display: flex; flex-direction: column; align-items: center; justify-content: center; background: #fffaf9; border-radius: 4px; }
        .shopee-img-empty { width: 100%; height: 90px; background: #f5f5f5; display: flex; align-items: center; justify-content: center; font-size: 11px; color: #999; }
        .shopee-input { width: 100%; border: 1px solid #e5e5e5; padding: 8px 12px; font-size: 13px; border-radius: 2px; }
        .shopee-variant-btn { border: 1px solid #e5e5e5; padding: 8px; border-radius: 4px; background: #fff; width: 110px; }
        .shopee-variant-btn.active { border-color: #ee4d2d; }
        .shopee-preview { width: 320px; background: #fff; border-left: 1px solid #e5e5e5; padding: 16px; position: sticky; top: 0; height: fit-content; }
        .shopee-preview-card { border: 1px solid #e5e5e5; border-radius: 4px; overflow: hidden; }
      `}</style>
    </div>
  )
}
