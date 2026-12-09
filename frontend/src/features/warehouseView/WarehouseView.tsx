import { useMemo, useState } from 'react'
import { useProductColours } from '../../state/productColours.ts'
import { WarehouseScene } from '../../scene/WarehouseScene.tsx'
import { parseLayout } from '../../scene/floorPlan.ts'
import type { MapLayersState } from '../MapLayers.tsx'
import type { LayoutFile } from '../../services/layoutService.ts'
import {
  typeColors,
  type BinTypes,
  type ProductTypeId,
} from '../ProductTypeFilter.tsx'
import { HeatmapView } from '../heatmap/HeatmapView.tsx'

type View = '3d' | 'heatmap'

const VIEWS: { value: View; label: string }[] = [
  { value: '3d', label: '3D view' },
  { value: 'heatmap', label: 'Heat map' },
]

// undefined means the layout is still loading
export function WarehouseView({
  layout,
  binTypes,
  productType,
  mapLayers,
  levelLimit,
}: {
  layout: LayoutFile | null | undefined
  binTypes: BinTypes | null
  productType: ProductTypeId | null
  mapLayers: MapLayersState
  levelLimit: number | null
}) {
  const [view, setView] = useState<View>('3d')
  const warehouse = useMemo(
    () => (layout ? parseLayout(layout) : null),
    [layout],
  )

  const colours = useProductColours()
  const colors = useMemo(
    () => binTypes && colours && typeColors(binTypes, productType, colours),
    [binTypes, productType, colours],
  )

  if (layout === undefined) return null
  if (!layout || !warehouse) {
    return (
      <p className="text-sm text-slate-500">
        No layout has been imported yet. Use "Import layout file".
      </p>
    )
  }

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex w-fit gap-0.5 rounded-xl bg-slate-100 p-1">
        {VIEWS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            aria-pressed={view === value}
            onClick={() => setView(value)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 ${
              view === value
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1">
        {view === '3d' ? (
          <WarehouseScene
            warehouse={warehouse}
            colors={colors}
            mapLayers={mapLayers}
            levelLimit={levelLimit}
          />
        ) : (
          <HeatmapView warehouse={warehouse} mapLayers={mapLayers} />
        )}
      </div>
    </div>
  )
}
