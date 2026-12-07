import { createContext, useContext, useEffect, useState } from 'react'
import type { ProductTypeId } from '../features/ProductTypeFilter.tsx'
import { getSettings } from '../services/settingsService.ts'

export type ProductColours = Record<ProductTypeId, string>

// null until the settings have loaded, or when they could not be loaded
export const ProductColoursContext = createContext<ProductColours | null>(null)

export function useProductColours() {
  return useContext(ProductColoursContext)
}

// The colours picked on the settings page
export function useLoadProductColours() {
  const [colours, setColours] = useState<ProductColours | null>(null)
  useEffect(() => {
    getSettings().then(
      (s) =>
        setColours({
          A: s.colourA,
          B: s.colourB,
          C: s.colourC,
          empty: s.colourEmpty,
          mixed: s.colourMixed,
        }),
      () => setColours(null),
    )
  }, [])
  return colours
}
