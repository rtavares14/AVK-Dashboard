import { useCallback, useEffect, useState } from 'react'
import { apiGet } from '../services/apiClient.ts'
import { OrderImportButton } from './OrderImportButton.tsx'
import { PRODUCT_TYPES } from '../features/ProductTypeFilter.tsx'
import {
  type ProductColours,
  useProductColours,
} from '../state/productColours.ts'

// Interface for planned orders with the backend.
export interface PlannedOrder {
  orderId: number
  orderNo: string | null
  customerNo?: string | null
  products: {
    lineId?: number
    orderId: number
    itemNo: string
    description: string | null
    quantity: number | null
    binCode: string | null
    valueClass: string | null
  }[]
  stops: {
    binCode: string
    point: { x: number; y: number }
  }[]
  path: { x: number; y: number }[]
  lengthM: number
  unknownBinCodes: string[]
  pickTime: {
    driveS: number
    levelS: number
    handlingS: number
    dockS: number
    totalS: number
  }
}

// Interface for responses from orders.
type OrdersResponse = {
  date: string
  totalS: number
  orders: PlannedOrder[]
}

// Helper function to confirm that an order response received is valid.
function isOrdersResponse(value: unknown): value is OrdersResponse {
  if (typeof value !== 'object' || value === null) return false
  const response = value as Record<string, unknown>
  return (
    typeof response.date === 'string' &&
    typeof response.totalS === 'number' &&
    Array.isArray(response.orders) &&
    response.orders.every(
      (order) =>
        typeof order === 'object' &&
        order !== null &&
        typeof (order as Record<string, unknown>).orderId === 'number',
    )
  )
}

// Main function to load orders from the backend.
async function loadOrders(date: string): Promise<OrdersResponse> {
  const result: unknown = await apiGet<unknown>(
    `/orders?date=${encodeURIComponent(date)}`,
  )

  if (!isOrdersResponse(result)) {
    throw new Error('The backend returned an invalid orders response.')
  }

  return result
}

// Helper function to return all colours from settings to determine which type of items are in the order.
function getProductTypeColor(
  valueClass: string | null,
  colours: ProductColours | null,
): string | null {
  if (!valueClass || !colours) return null

  const productType = PRODUCT_TYPES.find((type) => type.id === valueClass)

  return productType ? colours[productType.id] : null
}

// Helper function to return all bin locations within the warehouse.
function getBinLocation(binCode: string | null): string {
  if (!binCode) return 'Location unavailable'

  const [aisle, bay, level] = binCode.trim().split('-')

  if (!aisle || !bay || !level) {
    return 'Location unavailable'
  }

  return `Aisle ${aisle}, bay ${bay}, level ${level}`
}

// Helper function to get all bins inside an order.
function getOrderBins(order: PlannedOrder): string[] {
  return [
    ...new Set(
      order.products
        .map((product) => product.binCode)
        .filter((bin): bin is string => Boolean(bin)),
    ),
  ].toSorted()
}

// Helper function to format the duration to appear on the orders panel.
function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = Math.round(seconds % 60)

  if (minutes === 0) return `${remainingSeconds}s`

  return `${minutes}m ${remainingSeconds}s`
}

// Helper function to format dates to be displyed on the order panel.
function formatDate(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

// Helper method to change dates on the order panel and determine which orders are within this day.
function changeDate(date: string, days: number): string {
  const next = new Date(`${date}T00:00:00`)
  next.setDate(next.getDate() + days)

  const year = next.getFullYear()
  const month = String(next.getMonth() + 1).padStart(2, '0')
  const day = String(next.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

// Helper method to return the current day.
export function getTodayDate(): string {
  return changeDate(
    `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`,
    0,
  )
}

// Helper function to display the drive, pick and return time within the orders panel
function OrderTimeBar({ pickTime }: { pickTime: PlannedOrder['pickTime'] }) {
  const driveWidth =
    pickTime.totalS > 0 ? (pickTime.driveS / pickTime.totalS) * 100 : 0

  const pickingWidth =
    pickTime.totalS > 0
      ? ((pickTime.levelS + pickTime.handlingS) / pickTime.totalS) * 100
      : 0

  const returnWidth =
    pickTime.totalS > 0 ? (pickTime.dockS / pickTime.totalS) * 100 : 0

  return (
    <div className="mt-2">
      <div
        className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
        aria-label={`Drive ${formatDuration(pickTime.driveS)}, picking ${formatDuration(pickTime.levelS + pickTime.handlingS)}, return ${formatDuration(pickTime.dockS)}, total ${formatDuration(pickTime.totalS)}`}
      >
        <div className="bg-blue-900" style={{ width: `${driveWidth}%` }} />
        <div className="bg-blue-600" style={{ width: `${pickingWidth}%` }} />
        <div className="bg-sky-300" style={{ width: `${returnWidth}%` }} />
      </div>

      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-600">
        <span>
          <span className="mr-1 inline-block h-2 w-2 rounded-full bg-blue-900" />
          Drive: {formatDuration(pickTime.driveS)}
        </span>

        <span>
          <span className="mr-1 inline-block h-2 w-2 rounded-full bg-blue-600" />
          Picking: {formatDuration(pickTime.levelS + pickTime.handlingS)}
        </span>

        <span>
          <span className="mr-1 inline-block h-2 w-2 rounded-full bg-sky-300" />
          Return: {formatDuration(pickTime.dockS)}
        </span>
      </div>
    </div>
  )
}

// Main method to display the orders panel on the dashboard.
export function OrdersPanel({
  selectedDate,
  onSelectDate,
  selectedOrderId,
  selectedPickIndices,
  onSelectPickIndices,
  onSelectOrder,
}: {
  selectedDate: string
  onSelectDate: (date: string) => void
  selectedOrderId: number | null
  selectedPickIndices: number[]
  onSelectPickIndices: (indices: number[]) => void
  onSelectOrder: (order: PlannedOrder) => void
}) {
  const colours = useProductColours()

  const [routeStepsOrderId, setRouteStepsOrderId] = useState<number | null>(
    null,
  )
  const [orders, setOrders] = useState<PlannedOrder[]>([])
  const [loadingOrders, setLoadingOrders] = useState(true)
  const [message, setMessage] = useState('')
  const [searchTerm, setSearchTerm] = useState('')

  // Fetch orders from the backend.
  const fetchOrders = useCallback(async (date: string) => {
    const result = await loadOrders(date)
    setOrders(result.orders)
  }, [])

  useEffect(() => {
    let cancelled = false

    async function fetchInitialOrders() {
      setLoadingOrders(true)
      setMessage('')

      try {
        await fetchOrders(selectedDate)
      } catch (error) {
        if (!cancelled) {
          setOrders([])
          setMessage(
            error instanceof Error
              ? error.message
              : 'Failed to retrieve orders.',
          )
        }
      } finally {
        if (!cancelled) setLoadingOrders(false)
      }
    }

    void fetchInitialOrders()

    return () => {
      cancelled = true
    }
  }, [fetchOrders, selectedDate])

  const search = searchTerm.trim().toLowerCase()

  const filteredOrders = orders.filter(
    // Handle the filters for finding orders and bins.
    (order) =>
      !search ||
      (order.orderNo ?? '').toLowerCase().includes(search) ||
      (order.customerNo ?? '').toLowerCase().includes(search) ||
      getOrderBins(order).some((bin) => bin.toLowerCase().includes(search)) ||
      order.products.some(
        (product) =>
          product.itemNo.toLowerCase().includes(search) ||
          (product.description ?? '').toLowerCase().includes(search),
      ),
  )

  // Handle the importing of order displaying on the dashboard when a pick file is uploaded.
  const handleImportComplete = async () => {
    setMessage('')
    setLoadingOrders(true)

    try {
      await fetchOrders(selectedDate)
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Failed to retrieve orders.',
      )
    } finally {
      setLoadingOrders(false)
    }
  }

  return (
    <div className="mt-4 flex min-h-0 flex-1 flex-col gap-3">
      {/* Order list controls */}
      {routeStepsOrderId === null && (
        <>
          <OrderImportButton onImportComplete={handleImportComplete} />

          <div className="flex items-center justify-between gap-1">
            <button
              type="button"
              onClick={() => onSelectDate(changeDate(selectedDate, -1))}
              aria-label="Previous day"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-lg text-slate-700 hover:bg-slate-100"
            >
              &#8592;
            </button>

            <div className="min-w-0 flex-1 text-center">
              <label
                htmlFor="orders-date"
                className="block text-xs font-semibold text-slate-800"
              >
                {formatDate(selectedDate)}
              </label>

              <input
                id="orders-date"
                type="date"
                value={selectedDate}
                onChange={(event) => onSelectDate(event.target.value)}
                className="mt-1 max-w-full rounded border border-slate-200 px-2 py-1 text-xs"
              />
            </div>

            <button
              type="button"
              onClick={() => onSelectDate(changeDate(selectedDate, 1))}
              aria-label="Next day"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-lg text-slate-700 hover:bg-slate-100"
            >
              &#8594;
            </button>
          </div>

          <input
            type="search"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search order, product or bin"
            className="h-9 min-w-0 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-blue-800"
          />
        </>
      )}

      {/* Error message */}
      {message && (
        <output
          role="alert"
          className="rounded-lg bg-red-50 p-2 text-xs text-red-800"
        >
          {message}
        </output>
      )}

      {/* Orders and route steps */}
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
        {loadingOrders ? (
          <p className="text-sm text-slate-500">Loading orders...</p>
        ) : routeStepsOrderId !== null ? (
          (() => {
            const order = orders.find(
              (item) => item.orderId === routeStepsOrderId,
            )

            if (!order) {
              return <p className="text-sm text-slate-500">Order not found.</p>
            }

            return (
              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <button
                  type="button"
                  onClick={() => setRouteStepsOrderId(null)}
                  className="mb-4 text-sm font-semibold text-blue-800 hover:text-blue-600"
                >
                  ← Go back to all orders
                </button>

                <div className="mb-3 border-b border-slate-200 pb-3">
                  <h3 className="text-sm font-bold text-slate-800">
                    {order.orderNo ?? 'Unnamed order'}
                  </h3>

                  <p className="mt-1 text-xs text-slate-500">
                    Route steps · {order.products.length} picks
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-blue-800 text-blue-800">
                      <span className="h-2 w-2 rounded-full bg-blue-800" />
                    </span>

                    <span className="text-xs font-bold text-slate-800">
                      Start at loading dock
                    </span>
                  </div>

                  {order.products.map((product, index) => {
                    const isSelected = selectedPickIndices.includes(index)

                    return (
                      <button
                        type="button"
                        key={
                          product.lineId ??
                          `${product.itemNo}-${product.binCode ?? 'no-bin'}-${index}`
                        }
                        onClick={() => onSelectPickIndices([index])}
                        aria-pressed={isSelected}
                        aria-label={`Select pick ${index + 1}: ${product.itemNo}, ${
                          product.binCode ?? 'no bin assigned'
                        }, quantity ${product.quantity ?? 'unknown'}`}
                        className={`relative ml-3 block w-[calc(100%-0.75rem)] rounded-md border-l-2 pb-2 pl-4 text-left transition-colors ${
                          isSelected
                            ? 'border-blue-600 bg-blue-50'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <span
                          className={`absolute -left-3.25 top-0 z-10 flex h-6 w-6 items-center justify-center rounded-full border-2 text-xs font-bold ${
                            isSelected
                              ? 'border-blue-600 bg-blue-600'
                              : 'border-blue-600 bg-white'
                          }`}
                        >
                          <span
                            className={
                              isSelected ? 'text-white' : 'text-blue-600'
                            }
                          >
                            {index + 1}
                          </span>
                        </span>

                        <div className="flex items-center gap-2">
                          <span className="min-w-0 flex-1 break-all text-xs font-bold text-slate-800">
                            {product.binCode ?? 'No bin assigned'}
                          </span>

                          <span className="shrink-0 text-xs font-semibold text-slate-700">
                            Take {product.quantity ?? '—'}
                          </span>
                        </div>

                        <div className="ml-8 mt-1 space-y-1 text-xs text-slate-600">
                          <p>{getBinLocation(product.binCode)}</p>

                          <p>
                            <span className="font-semibold text-slate-700">
                              {product.itemNo}
                            </span>{' '}
                            {product.description?.trim() || ''}
                          </p>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })()
        ) : filteredOrders.length > 0 ? (
          filteredOrders.map((order) => (
            <div
              key={order.orderId}
              className={`w-full rounded-lg border p-3 transition-colors ${
                selectedOrderId === order.orderId
                  ? 'border-blue-500 bg-blue-50'
                  : 'border-slate-200 bg-white'
              }`}
            >
              {/* Order heading and time breakdown */}
              <button
                type="button"
                onClick={() => onSelectOrder(order)}
                aria-pressed={selectedOrderId === order.orderId}
                className="w-full text-left"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-800">
                      {order.orderNo ?? 'Unnamed order'}
                    </h3>

                    <span className="shrink-0 text-xs text-slate-600">
                      · {order.products.length} lines
                    </span>
                  </div>

                  <span className="shrink-0 text-sm font-bold text-slate-800">
                    {formatDuration(order.pickTime.totalS)}
                  </span>
                </div>

                <OrderTimeBar pickTime={order.pickTime} />
              </button>

              {/* Selected order preview */}
              {selectedOrderId === order.orderId && (
                <div className="mt-3 border-t border-slate-200 pt-2">
                  {order.products.length > 0 ? (
                    <>
                      <div className="divide-y divide-slate-200">
                        {order.products.slice(0, 3).map((product, index) => {
                          const typeColor = getProductTypeColor(
                            product.valueClass,
                            colours,
                          )

                          return (
                            <div
                              key={
                                product.lineId ??
                                `${product.itemNo}-${product.binCode ?? 'no-bin'}-${index}`
                              }
                              className="flex items-center gap-2 py-2 text-xs"
                            >
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
                                {index + 1}
                              </span>

                              {typeColor && (
                                <span
                                  aria-hidden="true"
                                  className="h-3 w-3 shrink-0 rounded-sm border border-black/10"
                                  style={{ backgroundColor: typeColor }}
                                />
                              )}

                              <span className="min-w-0 flex-1 truncate font-semibold text-slate-800">
                                {product.binCode ?? 'No bin assigned'}
                              </span>

                              <span className="shrink-0 font-semibold text-slate-600">
                                Take {product.quantity ?? '—'}
                              </span>
                            </div>
                          )
                        })}
                      </div>

                      {order.products.length > 3 && (
                        <p className="mt-2 text-xs font-semibold text-slate-500">
                          + {order.products.length - 3} more stops
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="py-2 text-xs text-slate-500">
                      No picks recorded for this order.
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={() => setRouteStepsOrderId(order.orderId)}
                    className="mt-3 w-full rounded-lg border border-blue-900 bg-blue-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:border-blue-950 hover:bg-blue-950"
                  >
                    Show route steps
                  </button>
                </div>
              )}
            </div>
          ))
        ) : (
          <p className="text-sm text-slate-500">
            {searchTerm.trim()
              ? 'No orders match your search.'
              : `No orders found for ${formatDate(selectedDate)}.`}
          </p>
        )}
      </div>
    </div>
  )
}
