import { useEffect, useState } from 'react'
import { errorText } from '../services/apiClient.ts'
import {
  getLayout,
  importLayout,
  type LayoutFile,
} from '../services/layoutService.ts'

// The imported warehouse layout: undefined while loading, null when none has been imported yet
export function useWarehouseLayout() {
  const [layout, setLayout] = useState<LayoutFile | null | undefined>()
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    getLayout().then(setLayout, (loadError: unknown) =>
      setError(`Could not load the warehouse layout. ${errorText(loadError)}`),
    )
  }, [])

  // Throws when the import fails, so the caller can show why.
  async function importFile(file: File) {
    await importLayout(file)
    setError(null)
    setLayout(await getLayout())
  }

  return { layout, error, importFile }
}
