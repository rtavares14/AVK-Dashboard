import { useRef, useState } from 'react'
import type { ChangeEvent } from 'react'

interface UploadResponse {
  success: boolean
  message: string
  pickDates?: string[]
  rowsImported?: number
}

const BUTTON =
  'inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50'

function isUploadResponse(value: unknown): value is UploadResponse {
  if (typeof value !== 'object' || value === null) return false

  const result = value as Record<string, unknown>

  return (
    typeof result.success === 'boolean' &&
    typeof result.message === 'string' &&
    (result.pickDates === undefined ||
      (Array.isArray(result.pickDates) &&
        result.pickDates.every((date) => typeof date === 'string')))
  )
}

function formatDate(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

export function OrderImportButton() {
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [pickDates, setPickDates] = useState<string[]>([])
  const [selectedDateIndex, setSelectedDateIndex] = useState(0)

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? [])

    if (files.length === 0) return

    setMessage('')

    if (files.length > 3) {
      setMessage('Please select no more than three Excel files.')
      event.target.value = ''
      return
    }

    const invalidFiles = files.filter(
      (file) => !file.name.toLowerCase().endsWith('.xlsx'),
    )

    if (invalidFiles.length > 0) {
      setMessage('Please select valid .xlsx files.')
      event.target.value = ''
      return
    }

    const formData = new FormData()

    files.forEach((file) => {
      formData.append('files', file)
    })

    setLoading(true)

    try {
      const response = await fetch('/api/import/upload', {
        method: 'POST',
        body: formData,
      })

      const responseText = await response.text()
      let result: unknown

      try {
        result = JSON.parse(responseText)
      } catch {
        throw new Error(
          `Backend returned an invalid response (HTTP ${response.status}).`,
        )
      }

      if (!isUploadResponse(result)) {
        throw new Error('The backend returned an invalid upload response.')
      }

      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Failed to upload Excel files.')
      }

      const dates = [...new Set(result.pickDates ?? [])].toSorted()

      setPickDates(dates)
      setSelectedDateIndex(dates.length > 0 ? dates.length - 1 : 0)
      setMessage(result.message)
    } catch (error) {
      console.error('Excel upload error:', error)
      setMessage(
        error instanceof Error
          ? error.message
          : 'Failed to upload Excel files.',
      )
      setPickDates([])
    } finally {
      setLoading(false)
      event.target.value = ''
    }
  }

  const selectedDate = pickDates[selectedDateIndex]

  return (
    <div className="mt-4 flex flex-col items-start gap-4">
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx"
        multiple
        hidden
        onChange={handleFileChange}
      />

      <button
        type="button"
        disabled={loading}
        onClick={() => fileInputRef.current?.click()}
        className={`${BUTTON} bg-blue-900 text-white hover:bg-blue-800`}
      >
        {loading ? 'Importing files...' : 'Import Excel files'}
      </button>

      {message && <output className="text-sm text-slate-600">{message}</output>}

      {pickDates.length > 0 && (
        <div className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <button
            type="button"
            onClick={() => setSelectedDateIndex((index) => index - 1)}
            disabled={selectedDateIndex <= 0}
            aria-label="Previous day"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-xl text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30"
          >
            ←
          </button>

          <span className="text-center text-lg font-semibold text-slate-800">
            {selectedDate ? formatDate(selectedDate) : 'No date selected'}
          </span>

          <button
            type="button"
            onClick={() => setSelectedDateIndex((index) => index + 1)}
            disabled={selectedDateIndex >= pickDates.length - 1}
            aria-label="Next day"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-xl text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30"
          >
            →
          </button>
        </div>
      )}
    </div>
  )
}
