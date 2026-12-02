import { warehouse } from './floorPlan.ts'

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

/** Level type from its bins: empty bins are ignored, one stocked type keeps its own colour, more than one is mixed. */
export function levelTypeOf(binTypes: ProductType[]): ProductType {
  const stocked = new Set(binTypes.filter((t) => t !== 'E'))
  if (stocked.size === 0) return 'E'
  return stocked.size === 1 ? [...stocked][0] : 'M'
}

// Bin `A-01-2-3` sits on level `A-01-x-3`.
const binsOfLevel = new Map<string, string[]>()
for (const { id } of warehouse.boxes.bins) {
  const levelId = id.replace(/-\d+-(\d+)$/, '-x-$1')
  binsOfLevel.set(levelId, [...(binsOfLevel.get(levelId) ?? []), id])
}

export const levelTypeById = (levelId: string) =>
  levelTypeOf((binsOfLevel.get(levelId) ?? []).map(productTypeOf))

export const levelColorOf = (levelId: string) =>
  PRODUCT_TYPES[levelTypeById(levelId)]

export const typeLabel = (type: ProductType) =>
  type === 'E' ? 'Empty' : type === 'M' ? 'Mixed' : `Type ${type}`
