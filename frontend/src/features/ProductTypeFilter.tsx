import {
  PRODUCT_TYPES,
  typeLabel,
  type ProductType,
} from '../scene/productTypes.ts'

interface Props {
  value: ProductType | null
  onChange: (type: ProductType | null) => void
}

const OPTIONS: { type: ProductType | null; label: string; color?: string }[] = [
  { type: null, label: 'All types' },
  ...(Object.entries(PRODUCT_TYPES) as [ProductType, string][]).map(
    ([type, color]) => ({ type, label: typeLabel(type), color }),
  ),
]

// Single choice: picking a type shows only levels and bins of that type.
export function ProductTypeFilter({ value, onChange }: Props) {
  return (
    <fieldset className="mt-4">
      <legend className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
        Product type
      </legend>
      <ul className="mt-2 flex flex-col gap-1">
        {OPTIONS.map(({ type, label, color }) => {
          const active = value === type
          return (
            <li key={label}>
              <button
                type="button"
                aria-pressed={active}
                onClick={() => onChange(type)}
                className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 ${
                  active
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span
                  aria-hidden
                  className="size-3 rounded-sm ring-1 ring-slate-900/10"
                  style={{
                    background:
                      color ??
                      `conic-gradient(${Object.values(PRODUCT_TYPES).join(', ')})`,
                  }}
                />
                {label}
              </button>
            </li>
          )
        })}
      </ul>
    </fieldset>
  )
}
