import { DashboardHeader, LayoutTabs } from './DashboardHeader.tsx'
import { Panel } from './Panel.tsx'
import { useState } from 'react'
import { WarehouseScene } from '../scene/WarehouseScene.tsx'
import { ProductTypeFilter } from '../features/ProductTypeFilter.tsx'
import type { ProductType } from '../scene/productTypes.ts'
import { OrderLayout } from './OrderLayout.tsx'

export function DashboardLayout() {
  const [typeFilter, setTypeFilter] = useState<ProductType | null>(null)
  return (
    <div className="flex min-h-screen flex-col bg-slate-100 text-slate-900 lg:h-screen">
      <DashboardHeader />
      <LayoutTabs />
      <main className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] gap-4 p-4 sm:gap-6 sm:p-6 lg:grid-cols-[264px_minmax(0,1fr)_344px]">
        <Panel
          title="Layers"
          description="Choose what is drawn on the warehouse."
        >
          <ProductTypeFilter value={typeFilter} onChange={setTypeFilter} />
        </Panel>
        <Panel
          title="Warehouse view"
          description="Racks, levels and pallet locations."
          className="h-[70vh] lg:h-auto"
        >
          <div className="mt-4 min-h-0 flex-1">
            <WarehouseScene typeFilter={typeFilter} />
          </div>
        </Panel>
        <Panel title="Orders">
          <OrderLayout />
        </Panel>
      </main>
    </div>
  )
}
