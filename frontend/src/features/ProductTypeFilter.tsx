import {
  useProductColours,
  type ProductColours,
} from '../state/productColours.ts'

// The colours come from the settings page
export const PRODUCT_TYPES = [
  { id: 'A', label: 'Type A' },
  { id: 'B', label: 'Type B' },
  { id: 'C', label: 'Type C' },
  { id: 'empty', label: 'Empty' },
  { id: 'mixed', label: 'Mixed' },
] as const

export type ProductTypeId = (typeof PRODUCT_TYPES)[number]['id']
export type BinTypes = Record<string, ProductTypeId>

const FADED = '#eef1f5'

function combine(a: ProductTypeId | undefined, b: ProductTypeId) {
  if (a === undefined || a === b || a === 'empty') return b
  return b === 'empty' ? a : 'mixed'
}

// Colour per box ID; a rack or level gets the one type its non-empty bins share
export function typeColors(
  binTypes: BinTypes,
  filter: ProductTypeId | null,
  colours: ProductColours,
) {
  const types = new Map<string, ProductTypeId>()
  for (const [code, type] of Object.entries(binTypes)) {
    const parts = code.split('-')
    const rack = parts.slice(0, -2).join('-')
    const level = `${rack}-x-${parts.at(-1)}`
    types.set(code, type)
    types.set(rack, combine(types.get(rack), type))
    types.set(level, combine(types.get(level), type))
  }
  const colors = new Map<string, string>()
  for (const [id, type] of types) {
    const color = colours[type]
    colors.set(id, filter === null || filter === type ? color : FADED)
  }
  return colors
}

// Swatches stay blank until the colours have loaded
function filterOptions(colours: ProductColours | null) {
  const all = colours && `conic-gradient(${Object.values(colours).join(', ')})`
  return [
    { id: null, label: 'All types', swatch: all },
    ...PRODUCT_TYPES.map((t) => ({ ...t, swatch: colours?.[t.id] })),
  ]
}

export function ProductTypeFilter({
  value,
  onChange,
  binTypes,
}: {
  value: ProductTypeId | null
  onChange: (value: ProductTypeId | null) => void
  binTypes: BinTypes | null
}) {
  const counts = binTypes && countTypes(binTypes)
  const options = filterOptions(useProductColours())
  return (
    <fieldset className="mt-5">
      <legend className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
        Product type
      </legend>
      <ul className="mt-2 space-y-1">
        {options.map((option) => {
          const selected = option.id === value
          const count =
            counts &&
            (option.id ? counts[option.id] : Object.keys(binTypes ?? {}).length)
          return (
            <li key={option.label}>
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => onChange(option.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium ${
                  selected
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span
                  aria-hidden
                  className="size-4 rounded border border-black/10"
                  style={{ background: option.swatch ?? undefined }}
                />
                {option.label}
                {count !== null && (
                  <span
                    className={`ml-auto tabular-nums ${selected ? '' : 'text-slate-400'}`}
                  >
                    {count.toLocaleString('en-US')}
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ul>
    </fieldset>
  )
}

function countTypes(binTypes: BinTypes) {
  const counts = { A: 0, B: 0, C: 0, empty: 0, mixed: 0 }
  for (const type of Object.values(binTypes)) counts[type]++
  return counts
}
