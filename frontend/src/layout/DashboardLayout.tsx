import { DashboardHeader } from './DashboardHeader.tsx'
import { Panel } from './Panel.tsx'
import { ImportLayoutButton } from '../features/layoutImport/ImportLayoutButton.tsx'
import { ScenarioTabs } from '../features/scenarios/ScenarioTabs.tsx'
import { WarehouseView } from '../features/warehouseView/WarehouseView.tsx'
import { useWarehouseLayout } from '../state/useWarehouseLayout.ts'
import { WarehouseScene } from '../scene/WarehouseScene.tsx'
import {OrderImportButton} from "./OrderImportButton.tsx";

export function DashboardLayout() {
  const { layout, error, importFile } = useWarehouseLayout()

  return (
    <div className="flex min-h-screen flex-col bg-slate-100 text-slate-900 lg:h-screen">
      <DashboardHeader />
      <div className="flex h-16 items-center gap-2 overflow-x-auto border-b border-slate-200 bg-white px-6">
        <ScenarioTabs />
        <ImportLayoutButton onImport={(file) => void importFile(file)} />
      </div>
      {error && (
        <p
          role="alert"
          className="max-h-40 overflow-y-auto border-b border-red-200 bg-red-50 px-6 py-3 text-sm whitespace-pre-line text-red-800"
        >
          {error}
        </p>
      )}
      <main className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] gap-4 p-4 sm:gap-6 sm:p-6 lg:grid-cols-[264px_minmax(0,1fr)_344px]">
        <Panel
          title="Layers"
          description="Choose what is drawn on the warehouse."
        />
        <Panel
          title="Warehouse view"
          description="Racks, levels and pallet locations."
          className="h-[70vh] lg:h-auto"
        >
          <div className="mt-4 min-h-0 flex-1">
            <WarehouseView layout={layout} />
          </div>
        </Panel>
        <Panel title="Orders" description="Import and manage warehouse orders.">
          <OrderImportButton />
        </Panel>
      </main>
    </div>
  )
}
