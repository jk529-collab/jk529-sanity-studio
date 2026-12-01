import {defineDocuments, defineLocations, type PresentationPluginOptions} from 'sanity/presentation'

function previewHref(type: 'page' | 'article' | 'product' | 'case', slug?: string) {
  return slug ? `/preview/${type}/${slug}` : '/preview'
}

export const previewResolve: PresentationPluginOptions['resolve'] = {
  mainDocuments: defineDocuments([
    {route: '/preview', filter: '_type == "sitePage" && !defined(slug.current)'},
    {route: '/preview/page/:slug', filter: '_type == "sitePage" && slug.current == $slug'},
    {route: '/preview/article/:slug', filter: '_type == "article" && slug.current == $slug'},
    {route: '/preview/product/:slug', filter: '_type == "product" && slug.current == $slug'},
    {route: '/preview/case/:slug', filter: '_type == "caseStudy" && slug.current == $slug'},
  ]),
  locations: {
    sitePage: defineLocations({
      select: {title: 'title', slug: 'slug.current'},
      resolve: (document) => ({locations: [{title: document?.title || '未命名頁面', href: previewHref('page', document?.slug)}, {title: '預覽首頁', href: '/preview'}]}),
    }),
    article: defineLocations({
      select: {title: 'title', slug: 'slug.current'},
      resolve: (document) => ({locations: [{title: document?.title || '未命名文章', href: previewHref('article', document?.slug)}, {title: '預覽首頁', href: '/preview'}]}),
    }),
    product: defineLocations({
      select: {title: 'title', slug: 'slug.current'},
      resolve: (document) => ({locations: [{title: document?.title || '未命名商品', href: previewHref('product', document?.slug)}, {title: '預覽首頁', href: '/preview'}]}),
    }),
    caseStudy: defineLocations({
      select: {title: 'title', slug: 'slug.current'},
      resolve: (document) => ({locations: [{title: document?.title || '未命名案例', href: previewHref('case', document?.slug)}, {title: '預覽首頁', href: '/preview'}]}),
    }),
    siteSettings: defineLocations({message: '此設定會套用在所有草稿預覽頁面的導航與頁腳。', tone: 'caution'}),
  },
}
