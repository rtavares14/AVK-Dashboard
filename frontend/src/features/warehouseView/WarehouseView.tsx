import { useMemo } from 'react'
import { useProductColours } from '../../state/productColours.ts'
import { WarehouseScene } from '../../scene/WarehouseScene.tsx'
import { parseLayout } from '../../scene/floorPlan.ts'
import type { MapLayersState } from '../MapLayers.tsx'
import type { LayoutFile } from '../../services/layoutService.ts'
import type { PlacementEntry } from '../../services/scenarioService.ts'
import {
  typeColors,
  type BinTypes,
  type ProductTypeId,
} from '../ProductTypeFilter.tsx'
import { HeatmapView } from '../heatmap/HeatmapView.tsx'
import type { View } from './ViewSwitch.tsx'

interface Props {
  view: View
  layout: LayoutFile | null | undefined
  binTypes: BinTypes | null
  productType: ProductTypeId | null
  mapLayers: MapLayersState
  levelLimit: number | null
  date: string
  onBinClick?: (binCode: string) => void
  sourceBinCodes?: string[]
  targetBinCode?: string | null
  placement?: PlacementEntry[] | null
  popupLocked?: boolean
}

export function WarehouseView({
  view,
  layout,
  binTypes,
  productType,
  mapLayers,
  levelLimit,
  date,
  onBinClick,
  sourceBinCodes,
  targetBinCode,
  placement,
  popupLocked,
}: Props) {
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
        onBinClick={onBinClick}
        sourceBinCodes={sourceBinCodes}
        targetBinCode={targetBinCode}
        placement={placement}
        popupLocked={popupLocked}
      />
    )
  if (layout === undefined) return null
  return (
    <p className="text-sm text-slate-500">
      No layout has been imported yet. Use &quot;Import layout file&quot;.
    </p>
  )
}
