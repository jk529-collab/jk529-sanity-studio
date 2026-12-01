import {describe, expect, it, vi} from 'vitest'
import {structure} from '../src/structure'
import {getPreviewPath} from '../src/lib/preview-paths'

describe('JK529 Studio navigation structure', () => {
  it('assigns a stable id to the root list pane and channel folders', () => {
    const rootList = {
      id: vi.fn().mockReturnThis(),
      title: vi.fn().mockReturnThis(),
      items: vi.fn().mockReturnThis(),
    }
    const listItems: Array<{id: ReturnType<typeof vi.fn>}> = []
    const listItem = () => {
      const item = {
        id: vi.fn().mockReturnThis(),
        title: vi.fn().mockReturnThis(),
        child: vi.fn().mockReturnThis(),
      }
      listItems.push(item)
      return item
    }
    const singletonDocument = () => ({
      schemaType: vi.fn().mockReturnThis(),
      documentId: vi.fn().mockReturnThis(),
    })
    const nestedList = () => ({
      id: vi.fn().mockReturnThis(),
      title: vi.fn().mockReturnThis(),
      items: vi.fn().mockReturnThis(),
    })
    const documentTypeList = () => ({
      id: vi.fn().mockReturnThis(),
      title: vi.fn().mockReturnThis(),
      filter: vi.fn().mockReturnThis(),
      params: vi.fn().mockReturnThis(),
      initialValueTemplates: vi.fn().mockReturnThis(),
      defaultOrdering: vi.fn().mockReturnThis(),
    })

    structure(
      {
        list: vi.fn((..._args: unknown[]) => {
          // first call is root; nested channel lists also use list()
          if (!rootList.id.mock.calls.length) return rootList
          return nestedList()
        }),
        listItem,
        divider: vi.fn(),
        document: singletonDocument,
        documentTypeList,
        initialValueTemplateItem: vi.fn((id: string) => id),
      } as any,
      {} as any,
    )

    expect(rootList.id).toHaveBeenCalledWith('content-root')
    expect(listItems.map((item) => item.id.mock.calls[0]?.[0])).toEqual([
      'channel-info',
      'info-pages',
      'info-articles',
      'channel-apex',
      'apex-pages',
      'apex-articles',
      'site-settings',
      'commerce-settings',
      'blog-categories',
      'case-studies',
      'testimonials',
      'products',
    ])
  })

  it('maps previewable documents to the corresponding frontend draft route', () => {
    expect(getPreviewPath({_type: 'sitePage', slug: {current: 'about-us'}})).toBe('/preview/page/about-us')
    expect(getPreviewPath({_type: 'sitePage'})).toBe('/preview')
    expect(getPreviewPath({_type: 'sitePage', slug: {current: '/'}})).toBe('/preview')
    expect(getPreviewPath({_type: 'article', slug: {current: 'storage-tips'}})).toBe('/preview/article/storage-tips')
    expect(getPreviewPath({_type: 'product', slug: {current: 'starter-kit'}})).toBe('/preview/product/starter-kit')
  })
})
