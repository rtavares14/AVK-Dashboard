export const PRODUCT_TYPES = [
  { id: 'A', label: 'Type A', color: '#93c2b0' },
  { id: 'B', label: 'Type B', color: '#e3c27d' },
  { id: 'C', label: 'Type C', color: '#a99ad3' },
  { id: 'empty', label: 'Empty', color: '#d5dae1' },
  { id: 'mixed', label: 'Mixed', color: '#d99d8b' },
] as const

export type ProductTypeId = (typeof PRODUCT_TYPES)[number]['id']

const ALL_SWATCH = `conic-gradient(${PRODUCT_TYPES.map((t) => t.color).join(', ')})`

const OPTIONS = [
  { id: null, label: 'All types', swatch: ALL_SWATCH },
  ...PRODUCT_TYPES.map((t) => ({ id: t.id, label: t.label, swatch: t.color })),
]

export function ProductTypeFilter({
  value,
  onChange,
  counts,
}: {
  value: ProductTypeId | null
  onChange: (value: ProductTypeId | null) => void
  counts: Record<ProductTypeId, number> | null
}) {
  return (
    <fieldset className="mt-5">
      <legend className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
        Product type
      </legend>
      <ul className="mt-2 space-y-1">
        {OPTIONS.map((option) => {
          const selected = option.id === value
          const count =
            counts &&
            (option.id
              ? counts[option.id]
              : Object.values(counts).reduce((sum, n) => sum + n, 0))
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
                  style={{ background: option.swatch }}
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
