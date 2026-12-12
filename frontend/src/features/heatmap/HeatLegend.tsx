import type { Heatmap } from '../../services/heatmapService.ts'
import { heatColour } from './heatColour.ts'

// One part of the bar per level, from the heat the level starts at to the
// heat the next one starts at
function legendParts({ mediumFrom, highFrom }: Heatmap['levels']) {
  return [
    { label: `Low: under ${mediumFrom}`, from: 0, to: mediumFrom },
    { label: `Medium: ${mediumFrom} or more`, from: mediumFrom, to: highFrom },
    { label: `High: ${highFrom} or more`, from: highFrom, to: highFrom },
  ]
}

// The heat colours of each traffic level with its threshold, under the heat
// map and as the preview on the settings page
export function HeatLegend({ levels }: { levels: Heatmap['levels'] }) {
  return (
    <span className="flex w-96 max-w-full">
      {legendParts(levels).map(({ label, from, to }) => (
        <span key={label} className="flex min-w-0 flex-1 flex-col gap-1">
          <span
            className="h-2.5"
            style={{
              background: `linear-gradient(to right, ${heatColour(from, levels)}, ${heatColour(to, levels)})`,
            }}
          />
          {label}
        </span>
      ))}
    </span>
  )
}
