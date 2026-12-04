import { useState } from 'react'
import { errorText } from '../services/apiClient.ts'

// For imports that change nothing on screen yet: the result is shown as a
// message. `send` uploads the file and returns the success text.
export function useFileImport(send: (file: File) => Promise<string>) {
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(
    null,
  )

  async function importFile(file: File) {
    setResult(null)
    try {
      setResult({ ok: true, text: await send(file) })
    } catch (importError) {
      setResult({ ok: false, text: errorText(importError) })
    }
  }

  return { result, importFile }
}
