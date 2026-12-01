import {createContext, useContext, useEffect, useState, type ReactNode} from 'react'
import {useClient} from 'sanity'
import {DEFAULT_TEXT_STRUCTURE_SIZES, normalizeTextStructureSizes, type TextStructureSizes} from '../lib/text-structure-sizes'

/** 畫布內共用的「文字結構字級」：全站設定覆寫值，未設定用預設（H2 28／H3 24／H4 22／H5 18／H6 14）。 */
export const TextStructureSizesContext = createContext<TextStructureSizes>(DEFAULT_TEXT_STRUCTURE_SIZES)

export function useTextStructureSizes(): TextStructureSizes {
  return useContext(TextStructureSizesContext)
}

export function TextStructureSizesProvider({children}: {children: ReactNode}) {
  const client = useClient({apiVersion: '2024-01-01'})
  const [sizes, setSizes] = useState<TextStructureSizes>(DEFAULT_TEXT_STRUCTURE_SIZES)
  useEffect(() => {
    let alive = true
    client
      .fetch(`coalesce(*[_id == "drafts.siteSettings"][0].textStructureSizes, *[_id == "siteSettings"][0].textStructureSizes)`)
      .then((value: unknown) => {
        if (alive) setSizes(normalizeTextStructureSizes(value))
      })
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [client])
  return <TextStructureSizesContext.Provider value={sizes}>{children}</TextStructureSizesContext.Provider>
}
