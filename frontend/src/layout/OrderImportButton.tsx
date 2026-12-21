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
      setMessage('Invalid file: please select a valid .xlsx file.')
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
        data-testid="order-import-input"
        type="file"
        accept=".xlsx"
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
        {loading ? 'Importing picks from the database.' : 'Import picks'}
      </button>

      {message && (
        <output role="alert" className="text-sm text-slate-600">
          {message}
        </output>
      )}
    </div>
  )
}
