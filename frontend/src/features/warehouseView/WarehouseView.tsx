import { useMemo } from 'react'
import { WarehouseScene } from '../../scene/WarehouseScene.tsx'
import { parseLayout } from '../../scene/floorPlan.ts'
import type { MapLayersState } from '../MapLayers.tsx'
import type { LayoutFile } from '../../services/layoutService.ts'

// undefined means the layout is still loading
export function WarehouseView({
  layout,
  mapLayers,
}: {
  layout: LayoutFile | null | undefined
  mapLayers: MapLayersState
}) {
  const warehouse = useMemo(
    () => (layout ? parseLayout(layout) : null),
    [layout],
  )

  if (warehouse)
    return <WarehouseScene warehouse={warehouse} mapLayers={mapLayers} />
  if (layout === undefined) return null
  return (
    <p className="text-sm text-slate-500">
      No layout has been imported yet. Use "Import layout file".
    </p>
  )
}
