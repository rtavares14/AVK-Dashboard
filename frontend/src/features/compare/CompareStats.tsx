import type { ReactNode } from 'react'
import { formatDuration } from '../../layout/OrdersPanel.tsx'
import type { PickTimeTotals } from '../../services/scenarioService.ts'
import { formatHoursMinutes } from '../dayTotals/DayTotals.tsx'

interface Props {
  /** Totals of the first scenario, the one compared against */
  first: PickTimeTotals | null | undefined
  second: PickTimeTotals | null | undefined
  firstName: string
  orderCount: number | undefined
  binsToMove: number | undefined
}

export function CompareStats({
  first,
  second,
  firstName,
  orderCount,
  binsToMove,
}: Props) {
  // Average per order; both scenarios pick the same orders
  const perOrder = (totals: PickTimeTotals) =>
    orderCount ? totals.totalS / orderCount : 0

  return (
    <div className="grid gap-4 sm:grid-cols-2 sm:gap-6 xl:grid-cols-4">
      <Stat
        label="Total pick time"
        value={second && formatHoursMinutes(second.totalS)}
        delta={
          first &&
          second && (
            <Difference
              first={first.totalS}
              second={second.totalS}
              amount={formatHoursMinutes}
              percent
            />
          )
        }
        note={first && `${firstName}: ${formatHoursMinutes(first.totalS)}`}
      />
      <Stat
        label="Average per order"
        value={second && (orderCount ? formatDuration(perOrder(second)) : '—')}
        delta={
          first &&
          second &&
          orderCount && (
            <Difference
              first={perOrder(first)}
              second={perOrder(second)}
              amount={formatDuration}
              percent
            />
          )
        }
        note={
          first &&
          orderCount &&
          `${firstName}: ${formatDuration(perOrder(first))}`
        }
      />
      <Stat
        label="Walking distance"
        value={second && formatKm(second.lengthM)}
        delta={
          first &&
          second && (
            <Difference
              first={first.lengthM}
              second={second.lengthM}
              amount={formatKm}
              percent
            />
          )
        }
        note={first && `${firstName}: ${formatKm(first.lengthM)}`}
      />
      <Stat
        label="Bins to move"
        value={binsToMove}
        delta={
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
            Effort
          </span>
        }
        note="Work needed to switch to this scenario"
      />
    </div>
  )
}

function Stat({
  label,
  value,
  delta,
  note,
}: {
  label: string
  value: ReactNode
  delta?: ReactNode
  note?: ReactNode
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="text-sm text-slate-500">{label}</h3>
      <p className="mt-1 flex flex-wrap items-center gap-2">
        <span className="text-2xl font-semibold text-slate-900 tabular-nums">
          {value ?? '…'}
        </span>
        {delta}
      </p>
      <p className="mt-1 text-xs text-slate-400">{note || ' '}</p>
    </section>
  )
}

// "−1h 2m · −20%": second minus first, green when the second is lower
function Difference({
  first,
  second,
  amount,
  percent = false,
}: {
  first: number
  second: number
  /** Shows the difference itself, formatted with this */
  amount?: (value: number) => string
  /** Shows the difference as a percentage of first */
  percent?: boolean
}) {
  const diff = second - first
  const percentage = first === 0 ? 0 : Math.round((diff / first) * 100)
  if (Math.abs(diff) < 0.5 && percentage === 0) return null

  const sign = diff > 0 ? '+' : '−'
  const parts = [
    amount && `${sign}${amount(Math.abs(diff))}`,
    percent && `${sign}${Math.abs(percentage)}%`,
  ].filter(Boolean)

  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
        diff > 0 ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'
      }`}
    >
      {parts.join(' · ')}
    </span>
  )
}

function formatKm(metres: number) {
  return `${(metres / 1000).toFixed(1)} km`
}
