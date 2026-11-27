
import { useRef, useState } from 'react'

const BUTTON =
    'inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold disabled:cursor-not-allowed'

export function OrderImportButton() {
    const fileInputRef = useRef<HTMLInputElement>(null)
    const [loading, setLoading] = useState(false)
    const [message, setMessage] = useState('')

    const handleFileChange = async (
        event: React.ChangeEvent<HTMLInputElement>,
    ) => {
        const file = event.target.files?.[0]

        if (!file) return

        setLoading(true)
        setMessage('')

        try {
            const formData = new FormData()
            formData.append('file', file)

            const response = await fetch('/api/orders/import', {
                method: 'POST',
                body: formData,
            })

            if (!response.ok) {
                throw new Error('Failed to import orders')
            }

            const result = await response.json()

            setMessage(result.message ?? 'Orders imported successfully')
        } catch (error) {
            console.error('Order import failed:', error)
            setMessage('Import failed. Please check the file and try again.')
        } finally {
            setLoading(false)

            // Allows the same file to be selected again.
            event.target.value = ''
        }
    }

    return (
        <div className="mt-4 flex flex-col items-start gap-2">
            <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={handleFileChange}
            />

            <button
                type="button"
                disabled={loading}
                onClick={() => fileInputRef.current?.click()}
                className={`${BUTTON} bg-blue-900 text-white hover:bg-blue-800 disabled:opacity-50`}
            >
                {loading ? 'Importing orders...' : 'Import orders'}
            </button>

            {message && (
                <p className="text-sm text-slate-500" role="status">
                    {message}
                </p>
            )}
        </div>
    )
}
