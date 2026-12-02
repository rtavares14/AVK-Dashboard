import type { Detail } from './floorPlan.ts'

export type DetailMode = Detail | 'auto'

const DETAILS: { value: Detail; label: string }[] = [
  { value: 'racks', label: 'Racks' },
  { value: 'levels', label: 'Levels' },
  { value: 'bins', label: 'Bins' },
]

const BUTTON =
  'rounded-lg py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-blue-600'
const IDLE = 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
// Blue means the zoom is choosing the detail; dark means it is locked.
const ACTIVE_AUTO = 'bg-blue-600 text-white shadow-sm'
const ACTIVE_LOCKED = 'bg-slate-900 text-white shadow-sm'

interface Props {
  mode: DetailMode
  /** The detail shown right now, also when the zoom picks it */
  detail: Detail
  onChange: (mode: DetailMode) => void
}

export function DetailSwitch({ mode, detail, onChange }: Props) {
  const auto = mode === 'auto'
  const activeStyle = auto ? ACTIVE_AUTO : ACTIVE_LOCKED

  return (
    <div className="absolute top-3 right-16 left-3 flex w-fit flex-wrap items-center gap-1 rounded-xl bg-white/90 p-1 shadow-sm ring-1 ring-slate-200 backdrop-blur">
      <button
        type="button"
        aria-pressed={auto}
        title="Follow the zoom level"
        // Turning auto off locks the detail that is showing now
        onClick={() => onChange(auto ? detail : 'auto')}
        className={`${BUTTON} flex items-center gap-1.5 px-2.5 ${auto ? 'bg-blue-50 text-blue-700' : IDLE}`}
      >
        <span
          aria-hidden
          className={`size-1.5 rounded-full ${auto ? 'bg-blue-600' : 'bg-slate-300'}`}
        />
        Auto
      </button>
      <span aria-hidden className="h-5 w-px bg-slate-200" />
      <fieldset className="flex gap-0.5">
        <legend className="sr-only">Detail level</legend>
        {DETAILS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            aria-pressed={detail === value}
            onClick={() => onChange(value)}
            className={`${BUTTON} px-3 ${detail === value ? activeStyle : IDLE}`}
          >
            {label}
          </button>
        ))}
      </fieldset>
    </div>
  )
}
