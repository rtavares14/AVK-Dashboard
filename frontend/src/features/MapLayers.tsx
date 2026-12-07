export interface MapLayersState {
  rackLabels: boolean
  loadingDock: boolean
}

const OPTIONS: { key: keyof MapLayersState; label: string }[] = [
  { key: 'rackLabels', label: 'Rack labels' },
  { key: 'loadingDock', label: 'Loading dock' },
]

export function MapLayers({
  value,
  onChange,
}: {
  value: MapLayersState
  onChange: (value: MapLayersState) => void
}) {
  return (
    <fieldset className="mt-5">
      <legend className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
        Map
      </legend>
      <ul className="mt-2 space-y-1">
        {OPTIONS.map(({ key, label }) => (
          <li key={key}>
            <button
              type="button"
              role="switch"
              aria-checked={value[key]}
              onClick={() => onChange({ ...value, [key]: !value[key] })}
              className="flex w-full items-center rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              {label}
              <span
                aria-hidden
                className={`ml-auto flex h-5 w-9 items-center rounded-full p-0.5 transition-colors ${
                  value[key] ? 'bg-blue-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`size-4 rounded-full bg-white shadow transition-transform ${
                    value[key] ? 'translate-x-4' : ''
                  }`}
                />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </fieldset>
  )
}
