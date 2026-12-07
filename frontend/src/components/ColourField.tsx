import { INPUT } from './styles.ts'

interface Props {
  label: string
  hint?: string
  value: string
  onChange: (value: string) => void
}

export function ColourField({ label, hint, value, onChange }: Props) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-slate-200 p-3">
      <input
        type="color"
        aria-label={`${label} colour`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="size-10 shrink-0 cursor-pointer rounded border border-slate-300"
      />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-slate-900">{label}</p>
        {hint && <p className="text-xs text-slate-500">{hint}</p>}
      </div>
      <input
        aria-label={`${label} hex code`}
        value={value}
        pattern="#[0-9a-fA-F]{6}"
        onChange={(e) => onChange(e.target.value)}
        className={`${INPUT} w-28 shrink-0 invalid:border-red-500`}
      />
    </div>
  )
}
