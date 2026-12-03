import { useState } from 'react'
import { errorText } from '../services/apiClient.ts'
import { importItems } from '../services/itemService.ts'

// Item imports change nothing on screen yet, so the result is shown as a message
export function useItemsImport() {
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(
    null,
  )

  async function importFile(file: File) {
    setResult(null)
    try {
      const { itemCount } = await importItems(file)
      setResult({
        ok: true,
        text: `Imported ${itemCount} items from ${file.name}.`,
      })
    } catch (importError) {
      setResult({ ok: false, text: errorText(importError) })
    }
  }

  return { result, importFile }
}
