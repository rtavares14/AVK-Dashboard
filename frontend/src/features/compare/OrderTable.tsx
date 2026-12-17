import { useState } from 'react'
import { BUTTON_OUTLINE, INPUT } from '../../components/styles.ts'
import { formatDuration, type PlannedOrder } from '../../layout/OrdersPanel.tsx'
import { Difference } from './Difference.tsx'

// Orders per page; 0 shows them all
const PAGE_SIZES = [5, 10, 0]

interface Props {
  firstName: string
  secondName: string
  /** The same day's orders, planned in each scenario */
  first: PlannedOrder[] | null | undefined
  second: PlannedOrder[] | null | undefined
}

export function OrderTable({ firstName, secondName, first, second }: Props) {
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0])
  const [chosenPage, setPage] = useState(0)

  const firstTimes = new Map(
    first?.map((order) => [order.orderId, order.pickTime.totalS]),
  )
  // Biggest saving first
  const rows = (second ?? [])
    .map((order) => ({
      order,
      firstS: firstTimes.get(order.orderId) ?? order.pickTime.totalS,
      secondS: order.pickTime.totalS,
    }))
    .toSorted((a, b) => a.secondS - a.firstS - (b.secondS - b.firstS))
  const size = pageSize || rows.length
  const pageCount = Math.max(1, Math.ceil(rows.length / size))
  // Another day can have fewer orders than the page picked
  const page = Math.min(chosenPage, pageCount - 1)
  const shown = rows.slice(page * size, (page + 1) * size)
  const from = rows.length === 0 ? 0 : page * size + 1

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900">Per order</h2>

      {first === null || second === null ? (
        <p role="alert" className="mt-4 text-sm text-red-700">
          Could not load the orders.
        </p>
      ) : !first || !second ? (
        <p className="mt-4 text-sm text-slate-500">Loading orders…</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Order</th>
                <th className="px-4 py-3 font-medium">Items</th>
                <th className="px-4 py-3 font-medium">{firstName}</th>
                <th className="px-4 py-3 font-medium">{secondName}</th>
                <th className="px-4 py-3 font-medium">Difference</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 border-y border-slate-200">
              {shown.map(({ order, firstS, secondS }) => (
                <tr key={order.orderId}>
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {order.orderNo ?? `Order ${order.orderId}`}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {
                      new Set(order.products.map((product) => product.itemNo))
                        .size
                    }
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {formatDuration(firstS)}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {formatDuration(secondS)}
                  </td>
                  <td className="px-4 py-3">
                    <Difference
                      first={firstS}
                      second={secondS}
                      amount={formatDuration}
                      same="0.00"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {rows.length > 0 && (
        <nav
          aria-label="Orders pages"
          className="mt-3 flex flex-wrap items-center justify-end gap-3 text-sm text-slate-600"
        >
          <label className="flex items-center gap-2">
            Show
            <select
              value={pageSize}
              onChange={(event) => {
                setPageSize(Number(event.target.value))
                setPage(0)
              }}
              className={INPUT}
            >
              {PAGE_SIZES.map((option) => (
                <option key={option} value={option}>
                  {option || 'All'}
                </option>
              ))}
            </select>
          </label>
          <span className="tabular-nums">
            {from}–{from + shown.length - 1} of {rows.length}
          </span>
          <button
            type="button"
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
            className={BUTTON_OUTLINE}
          >
            Previous
          </button>
          <button
            type="button"
            disabled={page >= pageCount - 1}
            onClick={() => setPage(page + 1)}
            className={BUTTON_OUTLINE}
          >
            Next
          </button>
        </nav>
      )}
    </section>
  )
}
