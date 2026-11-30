// Muted hues that sit next to the slate UI but stay apart in hue and lightness under scene lighting.
export const PRODUCT_TYPES = {
  A: '#8ec5b5', // sage teal
  B: '#e6c178', // soft amber
  C: '#a99bd6', // lavender
  E: '#d5dbe3', // pale slate: empty bin, reads as "nothing here"
  M: '#e39b8f', // soft coral: mixed product types
} as const

export type ProductType = keyof typeof PRODUCT_TYPES

const TYPES = Object.keys(PRODUCT_TYPES) as ProductType[]

const assigned = new Map<string, ProductType>()

// shortcut: random type per bin, re-rolled on each page load, replace with the stock API's product type once it exists
export function productTypeOf(binId: string): ProductType {
  let type = assigned.get(binId)
  if (!type) {
    type = TYPES[Math.floor(Math.random() * TYPES.length)]
    // Kept per bin so colours don't flicker when the scene re-renders.
    assigned.set(binId, type)
  }
  return type
}

export const productColorOf = (binId: string) =>
  PRODUCT_TYPES[productTypeOf(binId)]
