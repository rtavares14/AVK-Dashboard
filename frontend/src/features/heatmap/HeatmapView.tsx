import { useEffect, useId, useState } from 'react'
import { errorText } from '../../services/apiClient.ts'
import {
  getHeatmap,
  type Heatmap,
  type TrafficLevel,
} from '../../services/heatmapService.ts'
import type { Warehouse } from '../../scene/floorPlan.ts'
import type { MapLayersState } from '../MapLayers.tsx'

const LEVEL_NAMES: Record<TrafficLevel, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
}

// Space around the floor, in metres
const MARGIN_M = 2

// A strip centred on the unloading point, in metres, with the size and colour
// the 3D view gives it
const LOADING_DOCK = { width: 9, depth: 3, color: '#f2b8c6' }

// The outlines of the floor and the racks: thin, at every zoom
const LINE = {
  stroke: '#94a3b8',
  strokeWidth: 1,
  vectorEffect: 'non-scaling-stroke',
}

// 2026-11-20 becomes 20 Nov 2026
function formatDay(date: string) {
  return new Date(date).toLocaleDateString('en-GB', {
    dateStyle: 'medium',
    timeZone: 'UTC',
  })
}

// Yellow turning orange and then dark red up to the high threshold, and
// see-through below the medium threshold, so the colour fades out with the
// heat around a route. Hotter is also darker, so it reads without colour vision.
function heatColour(heat: number, { mediumFrom, highFrom }: Heatmap['levels']) {
  const hot = Math.min(heat / highFrom, 1)
  const opacity = Math.min(heat / mediumFrom, 1)
  return `hsl(${50 - 50 * hot} 95% ${62 - 20 * hot}% / ${opacity})`
}

// For example "High traffic: 23 passes", or "Medium traffic nearby" for a
// cell no route drives into
function cellTitle({ level, passes }: Heatmap['cells'][number]) {
  const traffic = `${LEVEL_NAMES[level]} traffic`
  if (passes === 0) return `${traffic} nearby`
  return `${traffic}: ${passes} ${passes === 1 ? 'pass' : 'passes'}`
}

// One part of the legend bar per level, from the heat the level starts at to
// the heat the next one starts at
function legendParts({ mediumFrom, highFrom }: Heatmap['levels']) {
  return [
    { label: `Low: under ${mediumFrom}`, from: 0, to: mediumFrom },
    { label: `Medium: ${mediumFrom} or more`, from: mediumFrom, to: highFrom },
    { label: `High: ${highFrom} or more`, from: highFrom, to: highFrom },
  ]
}

// The floor seen from above, with the forklift traffic of a day on it
export function HeatmapView({
  warehouse,
  mapLayers,
}: {
  warehouse: Warehouse
  mapLayers: MapLayersState
}) {
  const [heatmap, setHeatmap] = useState<Heatmap | null>(null)
  const [error, setError] = useState<string | null>(null)
  const floorClipId = useId()

  useEffect(() => {
    getHeatmap().then(setHeatmap, (loadError: unknown) =>
      setError(`Could not load the heat map. ${errorText(loadError)}`),
    )
  }, [])

  const { outline, unloading } = warehouse
  const xs = outline.map(([x]) => x)
  const ys = outline.map(([, z]) => z)
  const viewBox = [
    Math.min(...xs) - MARGIN_M,
    Math.min(...ys) - MARGIN_M,
    Math.max(...xs) - Math.min(...xs) + 2 * MARGIN_M,
    Math.max(...ys) - Math.min(...ys) + 2 * MARGIN_M,
  ].join(' ')
  const floor = outline.map(([x, z]) => `${x},${z}`).join(' ')

  let caption = 'Loading the heat map…'
  if (heatmap?.date) {
    caption = `Forklift traffic of ${heatmap.orderCount} orders on ${formatDay(heatmap.date)}`
  } else if (heatmap) {
    caption = 'No orders have been imported yet.'
  }

  return (
    <div className="flex h-full w-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
      {error ? (
        <p role="alert" className="bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      ) : (
        <p className="px-3 py-2 text-sm text-slate-600">{caption}</p>
      )}

      <div className="min-h-0 flex-1">
        <svg
          viewBox={viewBox}
          className="h-full w-full"
          role="img"
          aria-label="Heat map of forklift traffic"
        >
          <defs>
            <clipPath id={floorClipId}>
              <polygon points={floor} />
            </clipPath>
          </defs>

          <polygon points={floor} fill="white" {...LINE} />

          {/* Inside the walls only, as the spread can reach past them */}
          {heatmap && (
            <g clipPath={`url(#${floorClipId})`} shapeRendering="crispEdges">
              {heatmap.cells.map((cell) => (
                <rect
                  key={`${cell.x},${cell.y}`}
                  x={cell.x}
                  y={cell.y}
                  width={heatmap.cellSizeM}
                  height={heatmap.cellSizeM}
                  fill={heatColour(cell.heat, heatmap.levels)}
                >
                  <title>{cellTitle(cell)}</title>
                </rect>
              ))}
            </g>
          )}

          {/* See-through, so the traffic around the racks still shows */}
          {warehouse.boxes.racks.map(({ id, position: [x, , z], size }) => (
            <rect
              key={id}
              x={x - size[0] / 2}
              y={z - size[2] / 2}
              width={size[0]}
              height={size[2]}
              fill="white"
              fillOpacity={0.6}
              {...LINE}
            >
              <title>{id}</title>
            </rect>
          ))}

          {/* As in the 3D view, but see-through so the traffic there still
              shows, with a darker edge so it stands out from the heat */}
          {mapLayers.loadingDock && (
            <rect
              x={unloading.x - LOADING_DOCK.width / 2}
              y={unloading.z - LOADING_DOCK.depth / 2}
              width={LOADING_DOCK.width}
              height={LOADING_DOCK.depth}
              fill={LOADING_DOCK.color}
              fillOpacity={0.6}
              stroke="#be185d"
              strokeWidth={2}
              vectorEffect="non-scaling-stroke"
            >
              <title>Loading dock</title>
            </rect>
          )}

          {mapLayers.rackLabels &&
            warehouse.rowLabels.map(({ text, position: [x, , z] }) => (
              <text
                key={text}
                x={x}
                y={z}
                fontSize={1.1}
                fontWeight={600}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#0f172a"
                stroke="white"
                strokeWidth={0.3}
                paintOrder="stroke"
              >
                {text}
              </text>
            ))}
        </svg>
      </div>

      {heatmap && (
        <div className="flex flex-wrap items-end gap-x-4 gap-y-1 border-t border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
          <span className="font-semibold">Passes per day</span>
          <span className="flex">
            {legendParts(heatmap.levels).map(({ label, from, to }) => (
              <span key={label} className="flex w-32 flex-col gap-1">
                <span
                  className="h-2.5"
                  style={{
                    background: `linear-gradient(to right, ${heatColour(from, heatmap.levels)}, ${heatColour(to, heatmap.levels)})`,
                  }}
                />
                {label}
              </span>
            ))}
          </span>
        </div>
      )}
    </div>
  )
}
