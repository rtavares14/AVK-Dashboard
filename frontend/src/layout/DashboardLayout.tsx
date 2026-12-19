import { useCallback, useEffect, useState } from 'react'
import { maxLevels } from '../scene/floorPlan.ts'
import { LevelFilter } from '../features/LevelFilter.tsx'
import { DashboardHeader } from './DashboardHeader.tsx'
import { Panel } from './Panel.tsx'
import { SideTabs, type SideTab } from './SideTabs.tsx'
import { getTodayDate, OrdersPanel, type PlannedOrder } from './OrdersPanel.tsx'
import { DayTotals } from '../features/dayTotals/DayTotals.tsx'
import { ImportFileButton } from '../features/dataImport/ImportFileButton.tsx'
import { ScenarioPanel } from '../features/scenarios/ScenarioPanel.tsx'
import { binEditView } from '../features/scenarios/binEditView.tsx'
import { ScenarioTabs } from '../features/scenarios/ScenarioTabs.tsx'
import { ComparePage } from '../features/compare/ComparePage.tsx'
import { ViewSwitch, type View } from '../features/warehouseView/ViewSwitch.tsx'
import { WarehouseView } from '../features/warehouseView/WarehouseView.tsx'
import { getBinTypes, importBins } from '../services/binService.ts'
import { importItems } from '../services/itemService.ts'
import { useFileImport } from '../state/useFileImport.ts'
import { usePlacementStock } from '../state/usePlacementStock.ts'
import { useScenarios } from '../state/useScenarios.ts'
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
  const { layout, error, importFile: importLayoutFile } = useWarehouseLayout()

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

  const scenarios = useScenarios(layout != null)
  const [selectedOrder, setSelectedOrder] = useState<PlannedOrder | null>(null)

  // Goes up after each order import, so the day totals load again
  const [ordersVersion, setOrdersVersion] = useState(0)

  const itemsImport = useFileImport(async (file) => {
    const { itemCount } = await importItems(file)
    refreshImportedData()
    return `Imported ${itemCount} items from ${file.name}.`
  })

  const binsImport = useFileImport(async (file) => {
    const { stockCount, snapshotDate, skipped } = await importBins(file)
    refreshImportedData()
    return `Imported ${stockCount} bin contents for ${snapshotDate} from ${file.name}. Skipped ${skipped.zeroQuantity} rows with quantity 0, ${skipped.unknownBin} with bins outside the layout and ${skipped.unknownItem} with items not imported.`
  })
  const productColours = useLoadProductColours()
  const [importedTypes, setImportedTypes] = useState<BinTypes | null>(null)
  function loadImportedTypes() {
    getBinTypes().then(setImportedTypes, () => setImportedTypes(null))
  }
  useEffect(loadImportedTypes, [])

  function refreshImportedData() {
    loadImportedTypes()
    void scenarios.refresh()
  }

  const binTypes = scenarios.detail?.types ?? importedTypes

  const [comparing, setComparing] = useState(false)
  const [sideTabChoice, setSideTab] = useState<SideTab>('orders')
  const hasScenarioTab =
    scenarios.active !== null && !scenarios.active.isBaseline
  const sideTab = hasScenarioTab ? sideTabChoice : 'orders'
  const [orderCount, setOrderCount] = useState<number | null>(null)
  const handleOrderCount = useCallback(
    (count: number) => setOrderCount(count),
    [],
  )
  const stock = usePlacementStock(scenarios.detail?.placement ?? null)
  const binEdit = binEditView(scenarios, stock)

  function handleSelectScenario(id: number) {
    setComparing(false)
    scenarios.select(id)
    const chosen = scenarios.scenarios?.find((scenario) => scenario.id === id)
    if (chosen && !chosen.isBaseline) setSideTab('scenario')
  }

  async function handleCreateScenario(name: string, copyFrom?: number) {
    const created = await scenarios.create(name, copyFrom)
    if (created) setSideTab('scenario')
    return created
  }

  function handleEditingChange(on: boolean) {
    scenarios.setEditing(on)
    if (on) setSideTab('scenario')
  }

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
      <div
        className={`flex min-h-screen flex-col bg-slate-100 text-slate-900 ${
          // The compare page is taller than the screen and scrolls
          comparing ? '' : 'lg:h-screen'
        }`}
      >
        <DashboardHeader>
          <DayTotals
            date={selectedDate}
            scenario={scenarios.active}
            detail={scenarios.detail}
            ordersVersion={ordersVersion}
          />
        </DashboardHeader>

        <div className="flex h-16 items-center gap-2 overflow-x-auto border-b border-slate-200 bg-white px-6">
          <ScenarioTabs
            scenarios={scenarios.scenarios}
            activeId={scenarios.active?.id ?? null}
            changeCount={scenarios.detail?.changes.length ?? 0}
            busy={scenarios.busy}
            onSelect={handleSelectScenario}
            onCreate={handleCreateScenario}
            comparing={comparing}
            onCompare={() => setComparing((on) => !on)}
            onRename={scenarios.rename}
            onDelete={scenarios.remove}
          />
          <ImportFileButton
            label="Import layout file"
            accept=".json,application/json"
            onImport={(file) =>
              void importLayoutFile(file).then(refreshImportedData)
            }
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
        {scenarios.error && (
          <p
            role="alert"
            className="max-h-40 overflow-y-auto border-b border-red-200 bg-red-50 px-6 py-3 text-sm whitespace-pre-line text-red-800"
          >
            {scenarios.error}
          </p>
        )}
        {comparing && scenarios.scenarios ? (
          <ComparePage
            scenarios={scenarios.scenarios}
            activeId={scenarios.active?.id ?? null}
            layout={layout}
          />
        ) : (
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
                  selectedPickIndices={selectedPickIndices}
                  onSelectPickIndices={setSelectedPickIndices}
                  date={selectedDate}
                  scenario={scenarios.detail}
                  onBinClick={scenarios.clickBin}
                  placement={scenarios.detail?.placement ?? null}
                  editing={scenarios.editing}
                  markers={binEdit.markers}
                  popup={binEdit.popup}
                  overlay={binEdit.overlay}
                  fade={binEdit.fade}
                />
              </div>
            </Panel>
            <section className="flex min-h-0 flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <SideTabs
                value={sideTab}
                showScenario={hasScenarioTab}
                orderCount={orderCount}
                onChange={setSideTab}
              />
              <div
                role="tabpanel"
                id="side-panel-orders"
                aria-labelledby="side-tab-orders"
                hidden={sideTab !== 'orders'}
                className="flex min-h-0 flex-1 flex-col"
              >
                <OrdersPanel
                  selectedDate={selectedDate}
                  onSelectDate={setSelectedDate}
                  selectedOrderId={selectedOrder?.orderId ?? null}
                  selectedPickIndices={selectedPickIndices}
                  onSelectPickIndices={setSelectedPickIndices}
                  onSelectOrder={handleSelectOrder}
                  onOrderCountChange={handleOrderCount}
                  onImportComplete={() =>
                    setOrdersVersion((version) => version + 1)
                  }
                  scenario={scenarios.detail}
                />
              </div>
              <div
                role="tabpanel"
                id="side-panel-scenario"
                aria-labelledby="side-tab-scenario"
                hidden={sideTab !== 'scenario'}
                className="flex min-h-0 flex-1 flex-col"
              >
                <ScenarioPanel
                  layoutReady={layout != null}
                  detail={scenarios.detail}
                  canEdit={scenarios.canEdit}
                  editing={scenarios.editing}
                  source={scenarios.source}
                  lastMove={scenarios.lastMove}
                  busy={scenarios.busy}
                  onEditingChange={handleEditingChange}
                  onRevert={(change) => void scenarios.revertChange(change)}
                  onPickItem={scenarios.pickItem}
                />
              </div>
            </section>
          </main>
        )}
      </div>
    </ProductColoursContext>
  )
}
