import { useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { importOrders } from '../services/orderImportService.ts'

interface OrderImportButtonProps {
  onImportComplete?: () => void | Promise<void>
  disabled?: boolean
}

const BUTTON =
  'inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50'

export function OrderImportButton({
  onImportComplete,
  disabled = false,
}: OrderImportButtonProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]

    if (!file) return

    setMessage('')

    if (!file.name.toLowerCase().endsWith('.xlsx')) {
      setMessage('Please select a valid .xlsx file.')
      input.value = ''
      return
    }

    setLoading(true)

    try {
      const result = await importOrders(file)

      setMessage(
        `Import completed: ${result.orderCount} orders processed and ${result.rowsImported} rows imported.`,
      )

      await onImportComplete?.()
    } catch (error) {
      console.error('Orders import error:', error)

      setMessage(
        error instanceof Error
          ? error.message
          : 'Failed to import the Picks file.',
      )
    } finally {
      setLoading(false)
      input.value = ''
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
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
        disabled={loading || disabled}
        onClick={() => fileInputRef.current?.click()}
        className={`${BUTTON} ${
          loading || disabled
            ? 'cursor-not-allowed bg-slate-400 text-white'
            : 'bg-blue-900 text-white hover:bg-blue-800'
        }`}
      >
        {loading ? 'Importing picks...' : 'Import picks'}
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
