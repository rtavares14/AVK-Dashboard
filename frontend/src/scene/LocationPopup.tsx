import type { Detail } from './floorPlan.ts'

export interface Location {
  /** Rack `I-07`, level `I-07-x-3` or bin `A-01-1-4`, as in floorPlan.ts */
  id: string
  detail: Detail
}

interface Props {
  location: Location
  onClose: () => void
}

// The clicked rack, level or bin.
export function LocationPopup({ location, onClose }: Props) {
  const name = locationName(location)

  return (
    <section
      aria-label={name}
      className="absolute right-3 bottom-8 flex items-center gap-3 rounded-xl bg-white px-4 py-3 text-sm font-semibold shadow-lg ring-1 ring-slate-200"
    >
      {name}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="rounded-md px-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600"
      >
        ✕
      </button>
    </section>
  )
}

function locationName({ id, detail }: Location) {
  if (detail === 'racks') return `Rack ${id}`
  if (detail === 'bins') return `Bin ${id}`
  const [rack, level] = id.split('-x-')
  return `Rack ${rack}, level ${level}`
}
