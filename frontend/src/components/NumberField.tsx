import { INPUT } from './styles.ts'

interface Props {
  label: string
  unit?: string
  hint?: string
  value: number
  onChange: (value: number) => void
}

// An empty input gives NaN; it shows as empty instead of "NaN".
export function NumberField({ label, unit, hint, value, onChange }: Props) {
  return (
    <label className="block">
      <span className="text-sm font-semibold text-slate-900">{label}</span>
      <span className="relative mt-2 block">
        <input
          type="number"
          min={0}
          step="any"
          value={Number.isNaN(value) ? '' : value}
          onChange={(e) => onChange(e.target.valueAsNumber)}
          className={`${INPUT} w-full pr-24`}
        />
        {unit && (
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-slate-400">
            {unit}
          </span>
        )}
      </span>
      {hint && (
        <span className="mt-1 block text-xs text-slate-500">{hint}</span>
      )}
    </label>
  )
}
