import type {DefaultDocumentNodeResolver, StructureResolver} from 'sanity/structure'
import {SafePreviewPane} from './components/safe-preview-pane'
import {CanvasEditor, SeoChecklist} from './bfy-canvas'

const siteChannelField = 'siteChannel'

function canvasDocumentViews(S: Parameters<DefaultDocumentNodeResolver>[0], withSeo = true) {
  return [
    S.view.component(CanvasEditor).id('bfy-canvas-editor').title('bfy-canvas editor'),
    S.view.form().id('form').title('基礎欄位'),
    S.view.component(SafePreviewPane).id('preview').title('Preview'),
    ...(withSeo ? [S.view.component(SeoChecklist).id('seo').title('SEO')] : []),
  ]
}

function pagesForChannel(
  S: Parameters<StructureResolver>[0],
  channel: 'info' | 'apex',
  title: string,
) {
  return S.documentTypeList('sitePage')
    .id(`site-pages-${channel}`)
    .title(title)
    .filter(`_type == "sitePage" && (${siteChannelField} == $channel || (!defined(${siteChannelField}) && $channel == "info"))`)
    .params({channel})
    .initialValueTemplates([S.initialValueTemplateItem(`sitePage-${channel}`)])
    .defaultOrdering([{field: '_updatedAt', direction: 'desc'}])
}

function articlesForChannel(
  S: Parameters<StructureResolver>[0],
  channel: 'info' | 'apex',
  title: string,
) {
  return S.documentTypeList('article')
    .id(`articles-${channel}`)
    .title(title)
    .filter(`_type == "article" && (${siteChannelField} == $channel || (!defined(${siteChannelField}) && $channel == "info"))`)
    .params({channel})
    .initialValueTemplates([S.initialValueTemplateItem(`article-${channel}`)])
    .defaultOrdering([{field: 'publishedAt', direction: 'desc'}])
}

export const structure: StructureResolver = (S) =>
  S.list()
    .id('content-root')
    .title('內容')
    .items([
      S.listItem()
        .id('channel-info')
        .title('子域 info.jk529.com.tw')
        .child(
          S.list()
            .id('channel-info-root')
            .title('子域內容')
            .items([
              S.listItem()
                .id('info-pages')
                .title('網站頁面')
                .child(pagesForChannel(S, 'info', '子域頁面')),
              S.listItem()
                .id('info-articles')
                .title('文章')
                .child(articlesForChannel(S, 'info', '子域文章')),
            ]),
        ),
      S.listItem()
        .id('channel-apex')
        .title('主域 jk529.com.tw')
        .child(
          S.list()
            .id('channel-apex-root')
            .title('主域內容')
            .items([
              S.listItem()
                .id('apex-pages')
                .title('網站頁面')
                .child(pagesForChannel(S, 'apex', '主域頁面')),
              S.listItem()
                .id('apex-articles')
                .title('文章')
                .child(articlesForChannel(S, 'apex', '主域文章')),
            ]),
        ),
      S.divider(),
      S.listItem()
        .id('site-settings')
        .title('網站設定')
        .child(S.document().schemaType('siteSettings').documentId('siteSettings')),
      S.listItem()
        .id('commerce-settings')
        .title('商務設定')
        .child(S.document().schemaType('commerceSettings').documentId('commerceSettings')),
      S.divider(),
      S.listItem()
        .id('blog-categories')
        .title('Blog 分類')
        .child(
          S.documentTypeList('blogCategory')
            .id('blog-categories')
            .title('Blog 分類')
            .defaultOrdering([{field: 'title', direction: 'asc'}]),
        ),
      S.listItem()
        .id('case-studies')
        .title('案例管理')
        .child(
          S.documentTypeList('caseStudy')
            .id('case-studies')
            .title('案例管理')
            .defaultOrdering([{field: '_updatedAt', direction: 'desc'}]),
        ),
      S.listItem()
        .id('testimonials')
        .title('真實客戶回饋')
        .child(
          S.documentTypeList('testimonial')
            .id('testimonials')
            .title('真實客戶回饋')
            .defaultOrdering([{field: '_updatedAt', direction: 'desc'}]),
        ),
      S.listItem()
        .id('products')
        .title('商品')
        .child(
          S.documentTypeList('product')
            .id('products')
            .title('商品')
            .defaultOrdering([{field: '_updatedAt', direction: 'desc'}]),
        ),
    ])

export const defaultDocumentNode: DefaultDocumentNodeResolver = (S, {schemaType}) => {
  if (['sitePage', 'article'].includes(schemaType)) {
    return S.document().views(canvasDocumentViews(S, true))
  }
  if (['product', 'caseStudy'].includes(schemaType)) {
    return S.document().views(canvasDocumentViews(S, false))
  }
  return S.document()
}
