import { useEffect, useState } from 'react'
import type { LayoutFile } from '../scene/floorPlan.ts'
import { getLayout, importLayout } from '../services/layoutService.ts'

function errorText(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}

// The imported warehouse layout: undefined while loading, null when none has been imported yet
export function useWarehouseLayout() {
  const [layout, setLayout] = useState<LayoutFile | null | undefined>()
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    getLayout().then(setLayout, (loadError: unknown) =>
      setError(`Could not load the warehouse layout. ${errorText(loadError)}`),
    )
  }, [])

  async function importFile(file: File) {
    setError(null)
    try {
      await importLayout(file)
      setLayout(await getLayout())
    } catch (importError) {
      setError(errorText(importError))
    }
  }

  return { layout, error, importFile }
}
