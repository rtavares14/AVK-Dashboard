import { useCallback, useEffect, useState } from 'react'
import { apiGet } from '../services/apiClient.ts'
import { OrderImportButton } from './OrderImportButton.tsx'
import type { ScenarioDetail } from '../services/scenarioService.ts'
import { PRODUCT_TYPES } from '../features/ProductTypeFilter.tsx'
import {
  type ProductColours,
  useProductColours,
} from '../state/productColours.ts'

interface OrderProduct {
  lineId?: number
  orderId: number
  itemNo: string
  description: string | null
  quantity: number | null
  binCode: string | null
  valueClass: string | null
}

interface Point {
  x: number
  y: number
}

interface Stop {
  binCode: string
  point: Point
}

interface PickTime {
  totalS: number
  levelS: number
  handlingS: number
  dockS: number
}

interface OrderTimes {
  orderId: number
  driveTimeS: number
  pickingTimeS: number
  returnTimeS: number
  totalTimeS: number
}

export interface PlannedOrder {
  orderId: number
  orderNo: string | null
  customerNo?: string | null
  products: OrderProduct[]
  stops: Stop[]
  path: Point[]
  lengthM: number
  unknownBinCodes: string[]
  pickTime: PickTime
}

interface OrdersResponse {
  date: string
  totalS: number
  orders: PlannedOrder[]
}

interface OrderTimesResponse {
  success: boolean
  message: string
  data: OrderTimes
}

function getProductTypeColor(
  valueClass: string | null,
  colours: ProductColours | null,
): string | null {
  if (!valueClass || !colours) return null

  const productType = PRODUCT_TYPES.find((type) => type.id === valueClass)

  if (!productType) return null

  return colours[productType.id]
}

function getBinLocation(binCode: string | null): string {
  if (!binCode) return 'Location unavailable'

  const [aisle, bay, level] = binCode.trim().split('-')

  if (!aisle || !bay || !level) {
    return 'Location unavailable'
  }

  return `Aisle ${aisle}, bay ${bay}, level ${level}`
}

export function getTodayDate(): string {
  const today = new Date()
  const year = today.getFullYear()
  const month = String(today.getMonth() + 1).padStart(2, '0')
  const day = String(today.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function getOrderBins(order: PlannedOrder): string[] {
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
    typeof value.orderId === 'number' &&
    typeof value.itemNo === 'string' &&
    (typeof value.description === 'string' || value.description === null) &&
    (typeof value.quantity === 'number' || value.quantity === null) &&
    (typeof value.binCode === 'string' || value.binCode === null) &&
    (typeof value.valueClass === 'string' || value.valueClass === null)
  )
}

function isPoint(value: unknown): value is Point {
  if (!isRecord(value)) return false

  return typeof value.x === 'number' && typeof value.y === 'number'
}

function isStop(value: unknown): value is Stop {
  if (!isRecord(value)) return false

  return typeof value.binCode === 'string' && isPoint(value.point)
}

function isPickTime(value: unknown): value is PickTime {
  if (!isRecord(value)) return false

  return (
    typeof value.totalS === 'number' &&
    typeof value.levelS === 'number' &&
    typeof value.handlingS === 'number' &&
    typeof value.dockS === 'number'
  )
}

function isPlannedOrder(value: unknown): value is PlannedOrder {
  if (!isRecord(value)) return false

  return (
    typeof value.orderId === 'number' &&
    (typeof value.orderNo === 'string' || value.orderNo === null) &&
    Array.isArray(value.products) &&
    value.products.every(isOrderProduct) &&
    Array.isArray(value.stops) &&
    value.stops.every(isStop) &&
    Array.isArray(value.path) &&
    value.path.every(isPoint) &&
    typeof value.lengthM === 'number' &&
    Array.isArray(value.unknownBinCodes) &&
    value.unknownBinCodes.every(
      (bin): bin is string => typeof bin === 'string',
    ) &&
    isPickTime(value.pickTime)
  )
}

function isOrdersResponse(value: unknown): value is OrdersResponse {
  if (!isRecord(value)) return false

  return (
    typeof value.date === 'string' &&
    typeof value.totalS === 'number' &&
    Array.isArray(value.orders) &&
    value.orders.every(isPlannedOrder)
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

function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = Math.round(seconds % 60)

  if (minutes === 0) return `${remainingSeconds}s`

  return `${minutes}m ${remainingSeconds}s`
}

const SAME_S = 0.5

interface Baseline {
  byOrder: Record<number, number>
}

function formatDifference(differenceS: number): string {
  return `${differenceS > 0 ? '+' : '−'}${formatDuration(Math.abs(differenceS))}`
}

function TimeDifference({ differenceS }: { differenceS: number }) {
  if (Math.abs(differenceS) < SAME_S) return null
  const slower = differenceS > 0

  return (
    <span
      title={`${formatDuration(Math.abs(differenceS))} ${slower ? 'slower' : 'faster'} than Current setup`}
      className={`shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ring-1 ${
        slower
          ? 'bg-rose-50 text-rose-700 ring-rose-200'
          : 'bg-emerald-50 text-emerald-700 ring-emerald-200'
      }`}
    >
      {formatDifference(differenceS)}
    </span>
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

function scenarioQuery(scenarioId: number | null, separator: '?' | '&') {
  return scenarioId === null ? '' : `${separator}scenario=${scenarioId}`
}

async function loadOrdersFromApi(
  date: string,
  scenarioId: number | null,
): Promise<OrdersResponse> {
  const result: unknown = await apiGet<unknown>(
    `/orders?date=${encodeURIComponent(date)}${scenarioQuery(scenarioId, '&')}`,
  )

  if (!isOrdersResponse(result)) {
    throw new Error('The backend returned an invalid orders response.')
  }

  return result
}

async function loadOrderTimes(
  orderId: number,
  scenarioId: number | null,
): Promise<OrderTimes> {
  const result: unknown = await apiGet<unknown>(
    `/orders/${orderId}/times${scenarioQuery(scenarioId, '?')}`,
  )

  if (!isOrderTimesResponse(result)) {
    throw new Error('The backend returned an invalid order times response.')
  }

  if (!result.success) {
    throw new Error(result.message || 'Failed to retrieve order times.')
  }

  return result.data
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
        aria-label={`Drive ${formatDuration(times.driveTimeS)}, picking ${formatDuration(times.pickingTimeS)}, return ${formatDuration(times.returnTimeS)}, total ${formatDuration(total)}`}
      >
        <div className="bg-blue-900" style={{ width: `${driveWidth}%` }} />
        <div className="bg-blue-600" style={{ width: `${pickingWidth}%` }} />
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

export function OrdersPanel({
  selectedOrderId,
  selectedPickIndices,
  onSelectPickIndices,
  onSelectOrder,
  onImportComplete,
  onOrderCountChange,
  scenario,
}: {
  selectedDate: string
  onSelectDate: (date: string) => void
  selectedOrderId: number | null
  selectedPickIndices: number[]
  onSelectPickIndices: (indices: number[]) => void
  onSelectOrder: (order: PlannedOrder) => void
  onImportComplete?: () => void
  onOrderCountChange?: (count: number) => void
  scenario: ScenarioDetail | null
}) {
  const colours = useProductColours()

  const [routeStepsOrderId, setRouteStepsOrderId] = useState<number | null>(
    null,
  )
  const [orders, setOrders] = useState<PlannedOrder[]>([])
  const [selectedDate, setSelectedDate] = useState(getTodayDate)
  const [loadingOrders, setLoadingOrders] = useState(true)
  const [loadedDate, setLoadedDate] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [orderTimes, setOrderTimes] = useState<Record<number, OrderTimes>>({})
  const [baseline, setBaseline] = useState<Baseline | null>(null)

  useEffect(() => {
    onOrderCountChange?.(orders.length)
  }, [orders.length, onOrderCountChange])

  const fetchOrders = useCallback(
    async (date: string, isCurrent: () => boolean) => {
      const scenarioId =
        scenario && !scenario.scenario.isBaseline ? scenario.scenario.id : null
      const [result, baselineResult] = await Promise.all([
        loadOrdersFromApi(date, scenarioId),
        scenarioId === null ? null : loadOrdersFromApi(date, null),
      ])
      if (!isCurrent()) return

      setOrders(result.orders)
      setBaseline(
        baselineResult && {
          byOrder: Object.fromEntries(
            baselineResult.orders.map((order) => [
              order.orderId,
              order.pickTime.totalS,
            ]),
          ),
        },
      )
      setLoadedDate(date)

      const times = await Promise.all(
        result.orders.map(async (order) => {
          try {
            const orderTime = await loadOrderTimes(order.orderId, scenarioId)

            return {
              orderId: order.orderId,
              times: orderTime,
            }
          } catch (error) {
            console.error(
              `Failed to load times for order ${order.orderId}:`,
              error,
            )

            return null
          }
        }),
      )
      if (!isCurrent()) return

      setOrderTimes(
        Object.fromEntries(
          times
            .filter(
              (entry): entry is NonNullable<typeof entry> => entry !== null,
            )
            .map(({ orderId, times: orderTime }) => [orderId, orderTime]),
        ),
      )
    },
    [scenario],
  )

  useEffect(() => {
    let cancelled = false

    async function fetchInitialOrders() {
      setLoadingOrders(true)
      setMessage('')

      try {
        await fetchOrders(selectedDate, () => !cancelled)
      } catch (error) {
        if (!cancelled) {
          setOrders([])
          setOrderTimes({})
          setBaseline(null)
          setLoadedDate(null)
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
  }, [fetchOrders, selectedDate])

  const search = searchTerm.trim().toLowerCase()

  const filteredOrders = orders.filter(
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

  const previousDate = () => {
    const date = new Date(`${selectedDate}T00:00:00`)
    date.setDate(date.getDate() - 1)

    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')

    setSelectedDate(`${year}-${month}-${day}`)
  }

  const nextDate = () => {
    const date = new Date(`${selectedDate}T00:00:00`)
    date.setDate(date.getDate() + 1)

    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')

    setSelectedDate(`${year}-${month}-${day}`)
  }

  const handleImportComplete = async () => {
    onImportComplete?.()
    setMessage('')
    setLoadingOrders(true)

    try {
      await fetchOrders(selectedDate, () => true)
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
      {routeStepsOrderId === null && (
        <>
          <OrderImportButton onImportComplete={handleImportComplete} />

          <div className="flex items-center justify-between gap-1">
            <button
              type="button"
              onClick={previousDate}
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
                onChange={(event) => setSelectedDate(event.target.value)}
                className="mt-1 max-w-full rounded border border-slate-200 px-2 py-1 text-xs"
              />
            </div>

            <button
              type="button"
              onClick={nextDate}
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

      {message && (
        <output
          role="alert"
          className="rounded-lg bg-red-50 p-2 text-xs text-red-800"
        >
          {message}
        </output>
      )}

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
        {loadingOrders && loadedDate !== selectedDate ? (
          <p className="text-sm text-slate-500">Loading orders...</p>
        ) : routeStepsOrderId !== null ? (
          (() => {
            const routeOrder = orders.find(
              (order) => order.orderId === routeStepsOrderId,
            )

            if (!routeOrder) {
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
                    {routeOrder.orderNo ?? 'Unnamed order'}
                  </h3>

                  <p className="mt-1 text-xs text-slate-500">
                    Route steps · {routeOrder.products.length} picks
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

                  {routeOrder.products.map((product, index) => {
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

                  <span className="flex shrink-0 items-center gap-1.5">
                    {baseline && order.orderId in baseline.byOrder && (
                      <TimeDifference
                        differenceS={
                          order.pickTime.totalS -
                          baseline.byOrder[order.orderId]
                        }
                      />
                    )}
                    <span className="text-sm font-bold text-slate-800">
                      {orderTimes[order.orderId]
                        ? formatDuration(orderTimes[order.orderId].totalTimeS)
                        : 'Calculating...'}
                    </span>
                  </span>
                </div>

                {orderTimes[order.orderId] && (
                  <OrderTimeBar times={orderTimes[order.orderId]} />
                )}
              </button>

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
                              className={`flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-xs transition-colors ${
                                isSelected ? 'bg-blue-100' : 'hover:bg-slate-50'
                              }`}
                            >
                              <span
                                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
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
                            </button>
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