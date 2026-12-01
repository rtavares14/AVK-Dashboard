import { useCallback, useEffect, useRef, useState } from 'react'

interface OrderProduct {
  entryNo: number | null
  itemNo: string
  description: string | null
  binCode: string | null
  quantity: number
}

interface Order {
  id: number
  orderNo: string
  pickDate: string | null
  customerNo: string | null
  products: OrderProduct[]
}

interface OrdersResponse {
  success: boolean
  message: string
  data: Order[]
}

interface UploadResponse {
  success: boolean
  message: string
  rowsImported?: number
}

export function OrderLayout() {
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [orders, setOrders] = useState<Order[]>([])
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [loadingOrders, setLoadingOrders] = useState(true)
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState<'success' | 'error'>('success')

  const fetchOrders = useCallback(async () => {
    try {
      const response = await fetch('/api/import/orders')
      const result = (await response.json()) as OrdersResponse

      if (!response.ok || !result.success) {
        throw new Error(result.message ?? 'Failed to retrieve orders.')
      }

      const fetchedOrders = result.data ?? []
      setOrders(fetchedOrders)

      const dates = Array.from(
        new Set(
          fetchedOrders
            .map((order) => order.pickDate?.slice(0, 10))
            .filter((date): date is string => Boolean(date)),
        ),
      ).sort()

      setSelectedDate((currentDate) => {
        if (currentDate && dates.includes(currentDate)) {
          return currentDate
        }

        return dates.at(-1) ?? null
      })
    } catch (error) {
      console.error('Order retrieval error:', error)
      setMessage(
        error instanceof Error ? error.message : 'Failed to retrieve orders.',
      )
      setMessageType('error')
    } finally {
      setLoadingOrders(false)
    }
  }, [])

  useEffect(() => {
    fetchOrders()
  }, [fetchOrders])

  // Get all unique available order dates.
  const availableDates = Array.from(
    new Set(
      orders
        .map((order) => order.pickDate?.slice(0, 10))
        .filter((date): date is string => Boolean(date)),
    ),
  ).sort()

  const selectedDateIndex = selectedDate
    ? availableDates.indexOf(selectedDate)
    : -1

  const previousDate = () => {
    if (selectedDateIndex > 0) {
      setSelectedDate(availableDates[selectedDateIndex - 1])
    }
  }

  const nextDate = () => {
    if (
      selectedDateIndex >= 0 &&
      selectedDateIndex < availableDates.length - 1
    ) {
      setSelectedDate(availableDates[selectedDateIndex + 1])
    }
  }

  const selectedOrders = orders.filter(
    (order) => order.pickDate?.slice(0, 10) === selectedDate,
  )

  const formatDate = (date: string) => {
    return new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
  }

  const handleFileUpload = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = event.target.files

    if (!files || files.length === 0) return

    setMessage('')

    if (files.length !== 3) {
      setMessage('Please select all three Excel files.')
      setMessageType('error')
      event.target.value = ''
      return
    }

    const expectedFiles = [
      'Bin Contents List.xlsx',
      'Items - LNS and value class.xlsx',
      'Picks 16-11..20-11.xlsx',
    ]

    const selectedNames = Array.from(files).map((file) => file.name)

    const invalidFile = expectedFiles.some(
      (expectedName) => !selectedNames.includes(expectedName),
    )

    if (invalidFile) {
      setMessage(
        'Please select the three expected Excel files with their original filenames.',
      )
      setMessageType('error')
      event.target.value = ''
      return
    }

    const formData = new FormData()

    Array.from(files).forEach((file) => {
      formData.append('files', file)
    })

    setLoading(true)

    try {
      const response = await fetch('/api/import/upload', {
        method: 'POST',
        body: formData,
      })

      const responseText = await response.text()

      if (!responseText.trim()) {
        throw new Error(
          `Backend returned an empty response (HTTP ${response.status}).`,
        )
      }

      let result: UploadResponse

      try {
        result = JSON.parse(responseText) as UploadResponse
      } catch {
        throw new Error(
          `Backend returned non-JSON data (HTTP ${response.status}): ` +
            responseText.slice(0, 500),
        )
      }

      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Failed to upload Excel files.')
      }

      setMessage(`${result.message} Rows imported: ${result.rowsImported ?? 0}`)
      setMessageType('success')

      await fetchOrders()
    } catch (error) {
      console.error('Excel upload error:', error)
      setMessage(
        error instanceof Error
          ? error.message
          : 'Failed to upload Excel files.',
      )
      setMessageType('error')
    } finally {
      setLoading(false)

      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      {/* Excel upload */}
      <div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx"
          multiple
          hidden
          onChange={handleFileUpload}
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={loading}
          className="rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? 'Importing orders...' : 'Import orders'}
        </button>
      </div>

      {/* Feedback */}
      {message && (
        <p
          className={`text-sm ${
            messageType === 'success' ? 'text-green-600' : 'text-red-500'
          }`}
        >
          {message}
        </p>
      )}

      {/* Loading */}
      {loadingOrders && (
        <p className="text-sm text-slate-500">Loading orders...</p>
      )}

      {/* Date selector */}
      {!loadingOrders && availableDates.length > 0 && (
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <button
            type="button"
            onClick={previousDate}
            disabled={selectedDateIndex <= 0}
            aria-label="Previous day"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-xl text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30"
          >
            &#8592;
          </button>

          <div className="flex flex-col items-center text-center">
            <span className="mt-1 text-lg font-semibold text-slate-800">
              {selectedDate ? formatDate(selectedDate) : 'No date selected'}
            </span>
          </div>

          <button
            type="button"
            onClick={nextDate}
            disabled={
              selectedDateIndex === -1 ||
              selectedDateIndex >= availableDates.length - 1
            }
            aria-label="Next day"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-xl text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30"
          >
            &#8594;
          </button>
        </div>
      )}

      {/* Orders for selected date */}
      {!loadingOrders &&
        selectedOrders.map((order) => (
          <div
            key={order.id}
            className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-slate-800">
                {order.orderNo}
              </h2>

              <span className="text-sm text-slate-500">
                {order.pickDate ?? 'No date'}
              </span>
            </div>

            <div className="mt-3 flex flex-wrap gap-4 text-sm text-slate-600">
              <p>Customer: {order.customerNo ?? '-'}</p>
              <p>Products: {order.products.length}</p>
            </div>

            <div className="mt-3 border-t border-slate-200 pt-3">
              <h3 className="mb-2 text-sm font-medium text-slate-700">
                Order products
              </h3>

              {order.products.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="px-3 py-2">Item No.</th>
                        <th className="px-3 py-2">Description</th>
                        <th className="px-3 py-2">Bin</th>
                        <th className="px-3 py-2 text-right">Quantity</th>
                      </tr>
                    </thead>

                    <tbody>
                      {order.products.map((product, index) => (
                        <tr
                          key={product.entryNo ?? `${product.itemNo}-${index}`}
                          className="border-b border-slate-100 last:border-0"
                        >
                          <td className="px-3 py-2 font-medium text-slate-700">
                            {product.itemNo}
                          </td>

                          <td className="px-3 py-2 text-slate-600">
                            {product.description ?? '-'}
                          </td>

                          <td className="px-3 py-2 text-slate-600">
                            {product.binCode ?? '-'}
                          </td>

                          <td className="px-3 py-2 text-right text-slate-700">
                            {product.quantity}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-sm text-slate-500">
                  No products recorded for this order.
                </p>
              )}
            </div>
          </div>
        ))}

      {!loadingOrders && selectedDate && selectedOrders.length === 0 && (
        <p className="text-sm text-slate-500">No orders found for this date.</p>
      )}
    </div>
  )
}
