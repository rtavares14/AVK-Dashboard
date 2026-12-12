import { useMemo } from 'react'
import { useProductColours } from '../../state/productColours.ts'
import { WarehouseScene } from '../../scene/WarehouseScene.tsx'
import { parseLayout } from '../../scene/floorPlan.ts'
import type { PlannedOrder } from '../../layout/OrdersPanel.tsx'
import type { MapLayersState } from '../MapLayers.tsx'
import type { LayoutFile } from '../../services/layoutService.ts'
import {
  typeColors,
  type BinTypes,
  type ProductTypeId,
} from '../ProductTypeFilter.tsx'
import { HeatmapView } from '../heatmap/HeatmapView.tsx'
import type { View } from './ViewSwitch.tsx'

// undefined means the layout is still loading
export function WarehouseView({
  view,
  layout,
  binTypes,
  productType,
  mapLayers,
  levelLimit,
  selectedOrder,
  selectedPickIndices,
  onSelectPickIndices,
  date,
}: {
  view: View
  layout: LayoutFile | null | undefined
  binTypes: BinTypes | null
  productType: ProductTypeId | null
  mapLayers: MapLayersState
  levelLimit: number | null
  selectedOrder: PlannedOrder | null
  selectedPickIndices: number[]
  onSelectPickIndices: (indices: number[]) => void
  date: string
}) {
  const warehouse = useMemo(
    () => (layout ? parseLayout(layout) : null),
    [layout],
  )

  const colours = useProductColours()
  const colors = useMemo(
    () => binTypes && colours && typeColors(binTypes, productType, colours),
    [binTypes, productType, colours],
  )

  if (warehouse && view === 'heatmap')
    return (
      <HeatmapView
        key={date}
        warehouse={warehouse}
        mapLayers={mapLayers}
        date={date}
      />
    )
  if (warehouse)
    return (
      <WarehouseScene
        warehouse={warehouse}
        colors={colors}
        mapLayers={mapLayers}
        levelLimit={levelLimit}
        selectedOrder={selectedOrder}
        selectedPickIndices={selectedPickIndices}
        onSelectPickIndices={onSelectPickIndices}
      />
    )

  if (layout === undefined) return null

  return (
    <p className="text-sm text-slate-500">
      No layout has been imported yet. Use "Import layout file".
    </p>
  )
}
