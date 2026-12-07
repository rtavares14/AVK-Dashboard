/** `Levels 1–2`, or `Level 1`; null limit means every level. */
function levelsLabel(limit: number | null, max: number) {
  const top = limit ?? max
  return top === 1 ? 'Level 1' : `Levels 1–${top}`
}

export function LevelFilter({
  value,
  max,
  onChange,
}: {
  /** Highest level shown; null shows all */
  value: number | null
  max: number
  onChange: (value: number | null) => void
}) {
  if (max < 2) return null
  return (
    <fieldset className="mt-5">
      <legend className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
        Show levels
      </legend>
      <div className="mt-2 flex items-center justify-between px-3 text-sm font-medium">
        {levelsLabel(value, max)}
        {value !== null && (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="text-blue-600 hover:text-blue-800"
          >
            Show all
          </button>
        )}
      </div>
      <div className="px-3">
        <input
          type="range"
          min={1}
          max={max}
          value={value ?? max}
          aria-label="Highest level shown"
          onChange={(e) => {
            const top = Number(e.target.value)
            onChange(top === max ? null : top)
          }}
          className="mt-2 w-full accent-blue-600"
        />
        <div
          aria-hidden
          className="flex justify-between text-xs font-medium text-slate-400"
        >
          {Array.from({ length: max }, (_, i) => (
            <span
              key={i}
              className={i < (value ?? max) ? 'text-slate-700' : ''}
            >
              L{i + 1}
            </span>
          ))}
        </div>
      </div>
    </fieldset>
  )
}
