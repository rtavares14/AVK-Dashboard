import { useCallback, useEffect, useState } from 'react'
import { apiGet } from '../services/apiClient.ts'
import { OrderImportButton } from './OrderImportButton.tsx'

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

type OrderSort =
  'order-asc' | 'order-desc' | 'picks-desc' | 'picks-asc' | 'bin-asc'

function getOrderBins(order: Order): string[] {
  return [
    ...new Set(
      order.products
        .map((product) => product.binCode)
        .filter((bin): bin is string => Boolean(bin)),
    ),
  ].toSorted()
}

interface OrdersResponse {
  success: boolean
  message: string
  data: Order[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isOrderProduct(value: unknown): value is OrderProduct {
  if (!isRecord(value)) return false

  return (
    (typeof value.entryNo === 'number' || value.entryNo === null) &&
    typeof value.itemNo === 'string' &&
    (typeof value.description === 'string' || value.description === null) &&
    (typeof value.binCode === 'string' || value.binCode === null) &&
    typeof value.quantity === 'number'
  )
}

function isOrder(value: unknown): value is Order {
  if (!isRecord(value)) return false

  return (
    typeof value.id === 'number' &&
    typeof value.orderNo === 'string' &&
    (typeof value.pickDate === 'string' || value.pickDate === null) &&
    (typeof value.customerNo === 'string' || value.customerNo === null) &&
    Array.isArray(value.products) &&
    value.products.every(isOrderProduct)
  )
}

function isOrdersResponse(value: unknown): value is OrdersResponse {
  return (
    isRecord(value) &&
    typeof value.success === 'boolean' &&
    typeof value.message === 'string' &&
    Array.isArray(value.data) &&
    value.data.every(isOrder)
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

async function loadOrdersFromApi(): Promise<Order[]> {
  const result: unknown = await apiGet<unknown>('/orders')

  if (!isOrdersResponse(result)) {
    throw new Error('The backend returned an invalid orders response.')
  }

  if (!result.success) {
    throw new Error(result.message || 'Failed to retrieve orders.')
  }

  return result.data
}

export function OrdersPanel() {
  const [orders, setOrders] = useState<Order[]>([])
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [loadingOrders, setLoadingOrders] = useState(true)
  const [message, setMessage] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [sortBy, setSortBy] = useState<OrderSort>('picks-desc')

  const fetchOrders = useCallback(async () => {
    const fetchedOrders = await loadOrdersFromApi()

    setOrders(fetchedOrders)

    const dates = [
      ...new Set(
        fetchedOrders
          .map((order) => order.pickDate?.slice(0, 10))
          .filter((date): date is string => Boolean(date)),
      ),
    ].toSorted()

    setSelectedDate((currentDate) => {
      if (currentDate && dates.includes(currentDate)) {
        return currentDate
      }

      return dates.at(-1) ?? null
    })
  }, [])

  useEffect(() => {
    let cancelled = false

    async function fetchInitialOrders() {
      try {
        await fetchOrders()
      } catch (error) {
        if (!cancelled) {
          setMessage(
            error instanceof Error
              ? error.message
              : 'Failed to retrieve orders.',
          )
        }
      } finally {
        if (!cancelled) {
          setLoadingOrders(false)
        }
      }
    }

    void fetchInitialOrders()

    return () => {
      cancelled = true
    }
  }, [fetchOrders])

  const availableDates = [
    ...new Set(
      orders
        .map((order) => order.pickDate?.slice(0, 10))
        .filter((date): date is string => Boolean(date)),
    ),
  ].toSorted()

  const selectedDateIndex = selectedDate
    ? availableDates.indexOf(selectedDate)
    : -1

  const selectedOrders = orders.filter(
    (order) => order.pickDate?.slice(0, 10) === selectedDate,
  )

  const filteredOrders = selectedOrders.filter((order) => {
    const search = searchTerm.trim().toLowerCase()

    if (!search) return true

    return (
      order.orderNo.toLowerCase().includes(search) ||
      (order.customerNo ?? '').toLowerCase().includes(search) ||
      getOrderBins(order).some((bin) => bin.toLowerCase().includes(search))
    )
  })

  const sortedOrders = [...filteredOrders].sort((a, b) => {
    switch (sortBy) {
      case 'order-asc':
        return a.orderNo.localeCompare(b.orderNo)

      case 'order-desc':
        return b.orderNo.localeCompare(a.orderNo)

      case 'picks-desc':
        return b.products.length - a.products.length

      case 'picks-asc':
        return a.products.length - b.products.length

      case 'bin-asc':
        return getOrderBins(a)
          .join(', ')
          .localeCompare(getOrderBins(b).join(', '))
    }
  })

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

  const handleImportComplete = async () => {
    setMessage('')

    try {
      await fetchOrders()
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Failed to retrieve orders.',
      )
    }
  }

  return (
    <div className="mt-4 flex min-h-0 flex-1 flex-col gap-3">
      <OrderImportButton onImportComplete={handleImportComplete} />

      <div className="flex items-center justify-between gap-1">
        <button
          type="button"
          onClick={previousDate}
          disabled={selectedDateIndex <= 0}
          aria-label="Previous day"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-lg text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30"
        >
          &#8592;
        </button>

        <span className="min-w-0 text-center text-xs font-semibold text-slate-800">
          {selectedDate ? formatDate(selectedDate) : 'No date selected'}
        </span>

        <button
          type="button"
          onClick={nextDate}
          disabled={
            selectedDateIndex === -1 ||
            selectedDateIndex >= availableDates.length - 1
          }
          aria-label="Next day"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-lg text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30"
        >
          &#8594;
        </button>
      </div>

      <div className="flex flex-col gap-2">
        <input
          type="search"
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
          placeholder="Search order or bin"
          className="h-9 min-w-0 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-blue-800"
        />

        <select
          value={sortBy}
          onChange={(event) => setSortBy(event.target.value as OrderSort)}
          className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm"
        >
          <option value="picks-desc">Most picks first</option>
          <option value="picks-asc">Fewest picks first</option>
          <option value="order-asc">Order number (A-Z)</option>
          <option value="order-desc">Order number (Z-A)</option>
          <option value="bin-asc">Bin (A-Z)</option>
        </select>
      </div>

      {message && (
        <output
          role="alert"
          className="rounded-lg bg-red-50 p-2 text-xs text-red-800"
        >
          {message}
        </output>
      )}

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
        {loadingOrders ? (
          <p className="text-sm text-slate-500">Loading orders...</p>
        ) : sortedOrders.length > 0 ? (
          sortedOrders.map((order) => (
            <div
              key={order.id}
              className="rounded-lg border border-slate-200 bg-white p-3"
            >
              {/* Order number and customer */}
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-800">
                  {order.orderNo}
                </h3>

                <span className="text-xs text-slate-500">
                  Customer {order.customerNo ?? '-'}
                </span>
              </div>

              {/* Product and pick totals */}
              <div className="mt-2 flex items-center gap-2 text-xs text-slate-600">
                <span>{order.products.length} products</span>
                <span>·</span>
                <span>{order.products.length} picks</span>
              </div>

              {/* Picks and connected bins */}
              <div className="mt-3 border-t border-slate-100 pt-2">
                <h4 className="mb-2 text-xs font-semibold text-slate-700">
                  Picks
                </h4>

                {order.products.length > 0 ? (
                  <div className="space-y-2">
                    {order.products.map((product, index) => (
                      <div
                        key={product.entryNo ?? `${product.itemNo}-${index}`}
                        className="flex items-center justify-between gap-3 text-xs"
                      >
                        <span className="min-w-0 font-medium text-slate-700">
                          {product.description || product.itemNo}
                        </span>

                        <span className="shrink-0 text-slate-500">
                          {product.binCode ?? 'No bin assigned'}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    No picks recorded for this order.
                  </p>
                )}
              </div>
            </div>
          ))
        ) : (
          <p className="text-sm text-slate-500">
            {searchTerm.trim()
              ? 'No orders match your search.'
              : selectedDate
                ? 'No orders found for this date.'
                : 'No orders are available. Import an Excel file to get started.'}
          </p>
        )}
      </div>
    </div>
  )
}
