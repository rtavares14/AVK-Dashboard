import { DashboardHeader, LayoutTabs } from './DashboardHeader.tsx'
import { Panel } from './Panel.tsx'
import { WarehouseScene } from '../scene/WarehouseScene.tsx'
import {OrderImportButton} from "./OrderImportButton.tsx";

export function DashboardLayout() {
    return (
        <div className="flex min-h-screen flex-col bg-slate-100 text-slate-900 lg:h-screen">
            <DashboardHeader />
            <LayoutTabs />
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
                        <WarehouseScene />
                    </div>
                </Panel>
                <Panel title="Orders" description="Import and manage warehouse orders.">
                    <OrderImportButton />
                </Panel>
            </main>
        </div>
    )
}
