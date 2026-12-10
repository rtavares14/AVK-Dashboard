import { useEffect, useState } from 'react'
import { maxLevels } from '../scene/floorPlan.ts'
import { LevelFilter } from '../features/LevelFilter.tsx'
import { DashboardHeader } from './DashboardHeader.tsx'
import { Panel } from './Panel.tsx'
import { getTodayDate, OrdersPanel, type PlannedOrder } from './OrdersPanel.tsx'
import { ImportFileButton } from '../features/dataImport/ImportFileButton.tsx'
import { PickingTimeSummary } from '../features/scenarios/PickingTimeSummary.tsx'
import { ScenarioPanel } from '../features/scenarios/ScenarioPanel.tsx'
import { ScenarioTabs } from '../features/scenarios/ScenarioTabs.tsx'
import { ViewSwitch, type View } from '../features/warehouseView/ViewSwitch.tsx'
import { WarehouseView } from '../features/warehouseView/WarehouseView.tsx'
import { getBinTypes, importBins } from '../services/binService.ts'
import { importItems } from '../services/itemService.ts'
import { useFileImport } from '../state/useFileImport.ts'
import { usePickingTimes } from '../state/usePickingTimes.ts'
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

  const levelCount = layout ? maxLevels(layout) : 0

  // A newly imported layout may have fewer levels than the one picked.
  const levelLimit =
    levelChoice !== null && levelChoice < levelCount ? levelChoice : null

  // The day of the orders list and the heat map
  const [selectedDate, setSelectedDate] = useState(getTodayDate)

  const scenarios = useScenarios(layout != null)
  const pickingTimes = usePickingTimes(scenarios.detail)
  const [selectedOrder, setSelectedOrder] = useState<PlannedOrder | null>(null)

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

  function handleSelectOrder(order: PlannedOrder) {
    setSelectedOrder((current) =>
      current?.orderId === order.orderId ? null : order,
    )
  }

  return (
    <ProductColoursContext value={productColours}>
      <div className="flex min-h-screen flex-col bg-slate-100 text-slate-900 lg:h-screen">
        <DashboardHeader />

        <div className="flex h-16 items-center gap-2 overflow-x-auto border-b border-slate-200 bg-white px-6">
          <ScenarioTabs
            scenarios={scenarios.scenarios}
            activeId={scenarios.active?.id ?? null}
            busy={scenarios.busy}
            onSelect={scenarios.select}
            onCreate={scenarios.create}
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
                date={selectedDate}
                onBinClick={scenarios.clickBin}
                sourceBinCodes={[
                  ...new Set(scenarios.sources.map((source) => source.binCode)),
                ]}
                targetBinCode={scenarios.target?.binCode ?? null}
                placement={scenarios.detail?.placement ?? null}
                popupLocked={Boolean(
                  scenarios.sources.length ||
                  scenarios.target ||
                  scenarios.pendingBin,
                )}
              />
            </div>
          </Panel>
          <div className="flex min-h-0 flex-col gap-4 sm:gap-6 lg:overflow-y-auto lg:pr-1">
            <Panel
              title="Orders"
              description="View warehouse orders and their products."
              className="max-h-[36rem] shrink-0"
            >
              <OrdersPanel
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                selectedOrderId={selectedOrder?.orderId ?? null}
                onSelectOrder={handleSelectOrder}
                onImportComplete={pickingTimes.reloadDays}
                scenario={scenarios.detail}
              />
            </Panel>
            <Panel
              title="Scenario"
              description="Picking time, moves and items of the selected scenario."
              className="shrink-0"
            >
              <ScenarioPanel
                layoutReady={layout != null}
                detail={scenarios.detail}
                pickingTime={
                  scenarios.detail && (
                    <PickingTimeSummary
                      isBaseline={scenarios.detail.scenario.isBaseline}
                      days={pickingTimes.days}
                      day={pickingTimes.day}
                      onDayChange={pickingTimes.setDay}
                      times={pickingTimes.times}
                      recalculating={pickingTimes.recalculating}
                      error={pickingTimes.error}
                    />
                  )
                }
                sources={scenarios.sources}
                target={scenarios.target}
                pendingBin={scenarios.pendingBin}
                mode={scenarios.mode}
                busy={scenarios.busy}
                onUndo={() => void scenarios.undo()}
                onPickRow={scenarios.pickRow}
                onPickTargetBin={scenarios.pickTargetBin}
                onConfirmMove={() => void scenarios.confirmMove()}
                onClearSelection={scenarios.clearSelection}
                onClearTarget={scenarios.clearTarget}
                onClearPendingBin={scenarios.clearPendingBin}
                onCancelPendingBin={scenarios.cancelPendingBin}
                onPickAllPendingBin={scenarios.pickAllPendingBin}
                onChangeMode={scenarios.changeMode}
              />
            </Panel>
          </div>
        </main>
      </div>
    </ProductColoursContext>
  )
}
