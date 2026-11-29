// Muted hues that sit next to the slate UI but stay apart in hue and lightness under scene lighting.
export const PRODUCT_TYPES = {
  A: '#8ec5b5', // sage teal
  B: '#e6c178', // soft amber
  C: '#a99bd6', // lavender
} as const

export type ProductType = keyof typeof PRODUCT_TYPES

const TYPES = Object.keys(PRODUCT_TYPES) as ProductType[]

// shortcut: fake but stable type per bin ID, replace with the stock API's product type once it exists
export function productTypeOf(binId: string): ProductType {
  let hash = 0
  for (const char of binId) hash = (hash * 31 + char.charCodeAt(0)) | 0
  return TYPES[Math.abs(hash) % TYPES.length]
}

export const productColorOf = (binId: string) =>
  PRODUCT_TYPES[productTypeOf(binId)]
