import { useMemo } from 'react'
import { WarehouseScene } from '../../scene/WarehouseScene.tsx'
import { parseLayout, type LayoutFile } from '../../scene/floorPlan.ts'

// undefined means the layout is still loading
export function WarehouseView({
  layout,
}: {
  layout: LayoutFile | null | undefined
}) {
  const warehouse = useMemo(
    () => (layout ? parseLayout(layout) : null),
    [layout],
  )

  if (warehouse) return <WarehouseScene warehouse={warehouse} />
  if (layout === undefined) return null
  return (
    <p className="text-sm text-slate-500">
      No layout has been imported yet. Use "Import layout file".
    </p>
  )
}
