import { useCallback, useEffect, useState } from 'react'
import { apiGet } from '../services/apiClient.ts'
import { OrderImportButton } from './OrderImportButton.tsx'

export interface OrderProduct {
  entryNo: number | null
  itemNo: string
  description: string | null
  binCode: string | null
  quantity: number
  itemClass: string | null
}

export interface Order {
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

export interface OrderTimes {
  orderId: number
  driveTimeS: number
  pickingTimeS: number
  returnTimeS: number
  totalTimeS: number
}

interface OrderTimesResponse {
  success: boolean
  message: string
  data: OrderTimes
}

function getOrderBins(order: Order): string[] {
  return [
    ...new Set(
      order.products
        .map((product) => product.binCode)
        .filter((bin): bin is string => Boolean(bin)),
    ),
  ].toSorted()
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
    typeof value.quantity === 'number' &&
    (value.itemClass === undefined ||
      typeof value.itemClass === 'string' ||
      value.itemClass === null)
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

function isOrderTimes(value: unknown): value is OrderTimes {
  if (!isRecord(value)) return false

  return (
    typeof value.orderId === 'number' &&
    typeof value.driveTimeS === 'number' &&
    typeof value.pickingTimeS === 'number' &&
    typeof value.returnTimeS === 'number' &&
    typeof value.totalTimeS === 'number'
  )
}

function isOrderTimesResponse(value: unknown): value is OrderTimesResponse {
  return (
    isRecord(value) &&
    typeof value.success === 'boolean' &&
    typeof value.message === 'string' &&
    isOrderTimes(value.data)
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
    throw new Error(
      'The backend returned an invalid orders response: ',
    )
  }

  if (!result.success) {
    throw new Error(result.message || 'Failed to retrieve orders.')
  }

  return result.data
}

export function OrdersPanel({
  selectedOrderId,
  onSelectOrder,
}: {
  selectedOrderId: number | null
  onSelectOrder: (order: Order) => void
}) {
  const [orders, setOrders] = useState<Order[]>([])
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [loadingOrders, setLoadingOrders] = useState(true)
  const [message, setMessage] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [orderTimes, setOrderTimes] = useState<Record<number, OrderTimes>>({})

  const fetchOrders = useCallback(async () => {
    const fetchedOrders = await loadOrdersFromApi()

    setOrders(fetchedOrders)

    setOrderTimes({})

    const timeResults = await Promise.allSettled(
      fetchedOrders.map(async (order) => ({
        orderId: order.id,
        times: await loadOrderTimes(order.id),
      })),
    )

    const loadedTimes: Record<number, OrderTimes> = {}

    for (const result of timeResults) {
      if (result.status === 'fulfilled') {
        loadedTimes[result.value.orderId] = result.value.times
      }
    }

    setOrderTimes(loadedTimes)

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

  async function loadOrderTimes(orderId: number): Promise<OrderTimes> {
    const result: unknown = await apiGet<unknown>(`/orders/${orderId}/times`)

    if (!isOrderTimesResponse(result)) {
      throw new Error('The backend returned an invalid order times response.')
    }

    if (!result.success) {
      throw new Error(result.message || 'Failed to retrieve order times.')
    }

    return result.data
  }

  function formatDuration(seconds: number): string {
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = Math.round(seconds % 60)

    if (minutes === 0) return `${remainingSeconds}s`

    return `${minutes}m ${remainingSeconds}s`
  }

  function OrderTimeBar({ times }: { times: OrderTimes }) {
    const total = times.totalTimeS

    const driveWidth = total > 0 ? (times.driveTimeS / total) * 100 : 0
    const pickingWidth = total > 0 ? (times.pickingTimeS / total) * 100 : 0
    const returnWidth = total > 0 ? (times.returnTimeS / total) * 100 : 0

    return (
      <div className="mt-2">
        <div
          className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
          role="img"
          aria-label={`Drive ${formatDuration(times.driveTimeS)}, picking ${formatDuration(times.pickingTimeS)}, return ${formatDuration(times.returnTimeS)}, total ${formatDuration(total)}`}
        >
          {/* Drive: dark blue */}
          <div className="bg-blue-900" style={{ width: `${driveWidth}%` }} />

          {/* Picking: blue */}
          <div className="bg-blue-600" style={{ width: `${pickingWidth}%` }} />

          {/* Return: light blue */}
          <div className="bg-sky-300" style={{ width: `${returnWidth}%` }} />
        </div>

        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-600">
          <span>
            <span className="mr-1 inline-block h-2 w-2 rounded-full bg-blue-900" />
            Drive: {formatDuration(times.driveTimeS)}
          </span>

          <span>
            <span className="mr-1 inline-block h-2 w-2 rounded-full bg-blue-600" />
            Picking: {formatDuration(times.pickingTimeS)}
          </span>

          <span>
            <span className="mr-1 inline-block h-2 w-2 rounded-full bg-sky-300" />
            Return: {formatDuration(times.returnTimeS)}
          </span>
        </div>
      </div>
    )
  }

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

      <input
        type="search"
        value={searchTerm}
        onChange={(event) => setSearchTerm(event.target.value)}
        placeholder="Search order or bin"
        className="h-9 min-w-0 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-blue-800"
      />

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
        ) : filteredOrders.length > 0 ? (
          filteredOrders.map((order) => (
            <button
              type="button"
              key={order.id}
              onClick={() => onSelectOrder(order)}
              aria-pressed={selectedOrderId === order.id}
              className={`w-full rounded-lg border p-3 text-left transition-colors ${
                selectedOrderId === order.id
                  ? 'border-orange-500 bg-orange-50'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-800">
                      {order.orderNo}
                    </h3>

                    <span className="shrink-0 text-xs text-slate-600">
                      · {order.products.length} lines
                    </span>
                  </div>

                  <span className="shrink-0 text-sm font-bold text-slate-800">
                    {orderTimes[order.id]
                      ? formatDuration(orderTimes[order.id].totalTimeS)
                      : 'Calculating...'}
                  </span>
                </div>

                {orderTimes[order.id] && (
                  <OrderTimeBar times={orderTimes[order.id]} />
                )}
              </div>

              {selectedOrderId === order.id && (
                <div className="mt-3 border-t border-slate-200 pt-2">
                  {order.products.length > 0 ? (
                    <div className="divide-y divide-slate-200">
                      {order.products.map((product, index) => (
                        <div
                          key={product.entryNo ?? `${product.itemNo}-${index}`}
                          className="py-2 text-xs"
                        >
                          <p className="flex items-center gap-2 font-bold text-slate-800">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
                              {index + 1}
                            </span>
                            {product.binCode ?? 'No bin assigned'}
                          </p>

                          <p className="mt-1 text-slate-600">
                            <span className="font-medium text-slate-700">
                              {'Type: ' + product.itemClass} ·{' '}
                              {product.description?.trim() || product.itemNo}
                            </span>
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="py-2 text-xs text-slate-500">
                      No picks recorded for this order.
                    </p>
                  )}
                </div>
              )}
            </button>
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