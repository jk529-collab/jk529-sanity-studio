import {useEffect, type RefObject} from 'react'
import {useClient} from 'sanity'
import {DEFAULT_SITE_BACKGROUND, normalizeSiteBackground} from '../lib/site-background'

const QUERY = `coalesce(*[_id == "drafts.siteSettings"][0].pageBackground, *[_id == "siteSettings"][0].pageBackground)`

/**
 * 畫布紙面底色＝前台頁面底色（全站設定「頁面底色」，未設定用 #fffbf5）。
 * 只在工作區根節點寫入 CSS 變數 --bfy-page-bg，紙面顏色由 canvas-layout.css 讀變數。
 */
export function useSiteBackgroundVar(target: RefObject<HTMLElement | null>): void {
  const client = useClient({apiVersion: '2024-01-01'})
  useEffect(() => {
    let alive = true
    const apply = (color: string) => target.current?.style.setProperty('--bfy-page-bg', color)
    apply(DEFAULT_SITE_BACKGROUND)
    client
      .fetch(QUERY)
      .then((value: unknown) => {
        if (alive) apply(normalizeSiteBackground(value))
      })
      .catch(() => undefined)
    const sub = client
      .listen(`*[_id in ["siteSettings", "drafts.siteSettings"]]`, {}, {includeResult: false})
      .subscribe(() => {
        client
          .fetch(QUERY)
          .then((value: unknown) => {
            if (alive) apply(normalizeSiteBackground(value))
          })
          .catch(() => undefined)
      })
    return () => {
      alive = false
      sub.unsubscribe()
    }
  }, [client, target])
}
