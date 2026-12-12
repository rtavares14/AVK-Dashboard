import { useEffect, useState } from 'react'
import { maxLevels } from '../scene/floorPlan.ts'
import { LevelFilter } from '../features/LevelFilter.tsx'
import { DashboardHeader } from './DashboardHeader.tsx'
import { Panel } from './Panel.tsx'
import { getTodayDate, OrdersPanel, type PlannedOrder } from './OrdersPanel.tsx'
import { ImportFileButton } from '../features/dataImport/ImportFileButton.tsx'
import { ScenarioTabs } from '../features/scenarios/ScenarioTabs.tsx'
import { ViewSwitch, type View } from '../features/warehouseView/ViewSwitch.tsx'
import { WarehouseView } from '../features/warehouseView/WarehouseView.tsx'
import { getBinTypes, importBins } from '../services/binService.ts'
import { importItems } from '../services/itemService.ts'
import { useFileImport } from '../state/useFileImport.ts'
import { useWarehouseLayout } from '../state/useWarehouseLayout.ts'
import {
  ProductTypeFilter,
  type BinTypes,
  type ProductTypeId,
} from '../features/ProductTypeFilter.tsx'
import {
  ProductColoursContext,
  useLoadProductColours,
} from '../state/productColours.ts'
import { MapLayers, type MapLayersState } from '../features/MapLayers.tsx'

export function DashboardLayout() {
  const { layout, error, importFile } = useWarehouseLayout()

  const [view, setView] = useState<View>('3d')

  const [productType, setProductType] = useState<ProductTypeId | null>(null)

  const [mapLayers, setMapLayers] = useState<MapLayersState>({
    rackLabels: true,
    loadingDock: true,
  })

  const [levelChoice, setLevelLimit] = useState<number | null>(null)
  const [selectedPickIndices, setSelectedPickIndices] = useState<number[]>([])
  const levelCount = layout ? maxLevels(layout) : 0

  // A newly imported layout may have fewer levels than the one picked.
  const levelLimit =
    levelChoice !== null && levelChoice < levelCount ? levelChoice : null

  // The day of the orders list and the heat map
  const [selectedDate, setSelectedDate] = useState(getTodayDate)

  const [selectedOrder, setSelectedOrder] = useState<PlannedOrder | null>(null)

  const itemsImport = useFileImport(async (file) => {
    const { itemCount } = await importItems(file)
    return `Imported ${itemCount} items from ${file.name}.`
  })

  const binsImport = useFileImport(async (file) => {
    const { stockCount, snapshotDate, skipped } = await importBins(file)

    return `Imported ${stockCount} bin contents for ${snapshotDate} from ${file.name}. Skipped ${skipped.zeroQuantity} rows with quantity 0, ${skipped.unknownBin} with bins outside the layout and ${skipped.unknownItem} with items not imported.`
  })
  const productColours = useLoadProductColours()
  const [binTypes, setBinTypes] = useState<BinTypes | null>(null)

  // Any import can change the types; without them bins stay uncoloured.
  useEffect(() => {
    void layout
    void itemsImport.result
    void binsImport.result

    getBinTypes().then(setBinTypes, () => setBinTypes(null))
  }, [layout, itemsImport.result, binsImport.result])

  function handleSelectOrder(order: PlannedOrder) {
    setSelectedOrder((current) => {
      if (current?.orderId === order.orderId) {
        setSelectedPickIndices([])
        return null
      }

      setSelectedPickIndices([])
      return order
    })
  }

  return (
    <ProductColoursContext value={productColours}>
      <div className="flex min-h-screen flex-col bg-slate-100 text-slate-900 lg:h-screen">
        <DashboardHeader />

        <div className="flex h-16 items-center gap-2 overflow-x-auto border-b border-slate-200 bg-white px-6">
          <ScenarioTabs />

          <ImportFileButton
            label="Import layout file"
            accept=".json,application/json"
            onImport={(file) => void importFile(file)}
          />

          <ImportFileButton
            label="Import items"
            accept=".xlsx"
            onImport={(file) => void itemsImport.importFile(file)}
          />

          <ImportFileButton
            label="Import bins"
            accept=".xlsx"
            onImport={(file) => void binsImport.importFile(file)}
          />
        </div>

        {error && (
          <p
            role="alert"
            className="max-h-40 overflow-y-auto border-b border-red-200 bg-red-50 px-6 py-3 text-sm whitespace-pre-line text-red-800"
          >
            {error}
          </p>
        )}

        {[itemsImport.result, binsImport.result].map(
          (result, index) =>
            result && (
              <p
                key={index}
                role={result.ok ? 'status' : 'alert'}
                className={`max-h-40 overflow-y-auto border-b px-6 py-3 text-sm whitespace-pre-line ${
                  result.ok
                    ? 'border-green-200 bg-green-50 text-green-800'
                    : 'border-red-200 bg-red-50 text-red-800'
                }`}
              >
                {result.text}
              </p>
            ),
        )}

        <main className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] gap-4 p-4 sm:gap-6 sm:p-6 lg:grid-cols-[264px_minmax(0,1fr)_344px]">
          <Panel
            title="Layers"
            description="Choose what is drawn on the warehouse."
          >
            <ProductTypeFilter
              value={productType}
              onChange={setProductType}
              binTypes={binTypes}
            />

            <LevelFilter
              value={levelLimit}
              max={levelCount}
              onChange={setLevelLimit}
            />

            <MapLayers value={mapLayers} onChange={setMapLayers} />
          </Panel>

          <Panel
            title="Warehouse view"
            description="Racks, levels and pallet locations."
            actions={layout && <ViewSwitch value={view} onChange={setView} />}
            className="h-[70vh] lg:h-auto"
          >
            <div className="mt-4 min-h-0 flex-1">
              <WarehouseView
                view={view}
                layout={layout}
                binTypes={binTypes}
                productType={productType}
                mapLayers={mapLayers}
                levelLimit={levelLimit}
                selectedOrder={selectedOrder}
                date={selectedDate}
                selectedPickIndices={selectedPickIndices}
                onSelectPickIndices={setSelectedPickIndices}
              />
            </div>
          </Panel>
          <Panel
            title="Orders"
            description="View warehouse orders and their products."
            className="min-h-0"
          >
            <OrdersPanel
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              selectedOrderId={selectedOrder?.orderId ?? null}
              selectedPickIndices={selectedPickIndices}
              onSelectPickIndices={setSelectedPickIndices}
              onSelectOrder={handleSelectOrder}
            />
          </Panel>
        </main>
      </div>
    </ProductColoursContext>
  )
}
