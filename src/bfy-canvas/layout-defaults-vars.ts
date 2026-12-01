import {useEffect, type RefObject} from 'react'
import {useClient} from 'sanity'
import {layoutDefaultsEntries, resolveLayoutDefaults} from '../lib/layout-defaults'

const QUERY = `coalesce(*[_id == "drafts.siteSettings"][0], *[_id == "siteSettings"][0]){layoutDefaults, contentWidth}`

/**
 * 畫布預覽用的版面統一預設值＝前台（全站設定「版面預設值」，未設定用 LAYOUT_DEFAULTS）。
 * 只在工作區根節點寫入 CSS 變數（--bfy-column-gap、--bfy-stack-gap…），積木有自己的值時行內樣式蓋過。
 */
export function useLayoutDefaultsVars(target: RefObject<HTMLElement | null>): void {
  const client = useClient({apiVersion: '2024-01-01'})
  useEffect(() => {
    let alive = true
    const apply = (value: unknown) => {
      const el = target.current
      if (!el || !alive) return
      const doc = (value && typeof value === 'object' ? value : {}) as {layoutDefaults?: unknown; contentWidth?: unknown}
      for (const [name, v] of layoutDefaultsEntries(resolveLayoutDefaults(doc.layoutDefaults, doc.contentWidth))) {
        el.style.setProperty(name, v)
      }
      // 畫布紙面是桌機版面：目前留白＝桌機留白
      el.style.setProperty('--bfy-gutter', 'var(--bfy-gutter-desktop)')
    }
    apply(null)
    const load = () => client.fetch(QUERY).then(apply).catch(() => undefined)
    load()
    const sub = client
      .listen(`*[_id in ["siteSettings", "drafts.siteSettings"]]`, {}, {includeResult: false})
      .subscribe(() => {
        load()
      })
    return () => {
      alive = false
      sub.unsubscribe()
    }
  }, [client, target])
}
