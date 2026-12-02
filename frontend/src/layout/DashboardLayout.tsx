import { useEffect, useMemo, useState } from 'react'
import { DashboardHeader, LayoutTabs } from './DashboardHeader.tsx'
import { Panel } from './Panel.tsx'
import { WarehouseScene } from '../scene/WarehouseScene.tsx'
import { parseLayout, type LayoutFile } from '../scene/floorPlan.ts'
import { getLayout, importLayout } from '../services/layoutService.ts'

function errorText(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}

export function DashboardLayout() {
  const [layout, setLayout] = useState<LayoutFile | null>(null)
  const [error, setError] = useState<string | null>(null)
  const warehouse = useMemo(
    () => (layout ? parseLayout(layout) : null),
    [layout],
  )

  useEffect(() => {
    getLayout().then(setLayout, (loadError: unknown) =>
      setError(`Could not load the warehouse layout. ${errorText(loadError)}`),
    )
  }, [])

  async function handleImport(file: File) {
    setError(null)
    try {
      await importLayout(file)
      setLayout(await getLayout())
    } catch (importError) {
      setError(errorText(importError))
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-100 text-slate-900 lg:h-screen">
      <DashboardHeader />
      <LayoutTabs onImport={(file) => void handleImport(file)} />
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
            {warehouse ? (
              <WarehouseScene warehouse={warehouse} />
            ) : (
              !error && (
                <p className="text-sm text-slate-500">
                  No layout has been imported yet. Use "Import layout file".
                </p>
              )
            )}
          </div>
        </Panel>
        <Panel title="Orders" />
      </main>
    </div>
  )
}
