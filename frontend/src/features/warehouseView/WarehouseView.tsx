import { useMemo } from 'react'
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

interface Props {
  layout: LayoutFile | null | undefined
  binTypes: BinTypes | null
  productType: ProductTypeId | null
  mapLayers: MapLayersState
  levelLimit: number | null
  onBinClick?: (binCode: string) => void
  sourceBinCode?: string | null
  targetBinCode?: string | null
}

export function WarehouseView({
  layout,
  binTypes,
  productType,
  mapLayers,
  levelLimit,
  onBinClick,
  sourceBinCode,
  targetBinCode,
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

  if (warehouse)
    return (
      <WarehouseScene
        warehouse={warehouse}
        colors={colors}
        mapLayers={mapLayers}
        levelLimit={levelLimit}
        onBinClick={onBinClick}
        sourceBinCode={sourceBinCode}
        targetBinCode={targetBinCode}
      />
    )
  if (layout === undefined) return null
  return (
    <p className="text-sm text-slate-500">
      No layout has been imported yet. Use &quot;Import layout file&quot;.
    </p>
  )
}
