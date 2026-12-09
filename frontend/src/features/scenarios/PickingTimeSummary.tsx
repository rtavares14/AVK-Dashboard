import type {
  PickTimeTotals,
  ScenarioPickingTimes,
} from '../../services/scenarioService.ts'
import {
  formatDay,
  formatDifference,
  formatDistance,
  formatDistanceDifference,
  formatDuration,
  formatPercent,
  trendOf,
  type Trend,
} from './pickingTimeFormat.ts'

const SECTION_TITLE =
  'text-xs font-semibold tracking-wide text-slate-500 uppercase'

const TREND_STYLES: Record<Trend, string> = {
  faster: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  slower: 'bg-rose-50 text-rose-800 ring-rose-200',
  same: 'bg-slate-50 text-slate-600 ring-slate-200',
}

const TREND_TEXT: Record<Trend, string> = {
  faster: 'faster',
  slower: 'slower',
  same: '',
}

const STEPS: { key: keyof PickTimeTotals; label: string }[] = [
  { key: 'driveS', label: 'Travel' },
  { key: 'levelS', label: 'Lifting to levels' },
  { key: 'handlingS', label: 'Handling' },
  { key: 'dockS', label: 'Loading dock' },
]

interface Props {
  isBaseline: boolean
  days: string[] | null
  day: string | null
  onDayChange: (day: string) => void
  times: ScenarioPickingTimes | null
  recalculating: boolean
  error: string | null
}

export function PickingTimeSummary({
  isBaseline,
  days,
  day,
  onDayChange,
  times,
  recalculating,
  error,
}: Props) {
  const header = (
    <div className="flex items-center justify-between gap-2">
      <h3 className={SECTION_TITLE}>
        Picking time
        {recalculating && (
          <span className="ml-2 font-normal tracking-normal text-slate-400 normal-case">
            recalculating…
          </span>
        )}
      </h3>
      {days && days.length > 0 && day && (
        <select
          aria-label="Day of the orders"
          value={day}
          onChange={(event) => onDayChange(event.target.value)}
          className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-700 focus:outline-2 focus:outline-blue-600"
        >
          {days.map((option) => (
            <option key={option} value={option}>
              {formatDay(option)}
            </option>
          ))}
        </select>
      )}
    </div>
  )

  if (days && days.length === 0) {
    return (
      <section className="flex flex-col gap-2">
        {header}
        <p className="text-slate-500">
          Import orders to see the picking time of a day.
        </p>
      </section>
    )
  }

  return (
    <section
      className="flex flex-col gap-2"
      aria-busy={recalculating}
      aria-live="polite"
    >
      {header}
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
      {!times ? (
        !error && <p className="text-slate-500">Calculating…</p>
      ) : (
        <div
          className={`flex flex-col gap-3 transition-opacity ${recalculating ? 'opacity-60' : ''}`}
        >
          <Totals times={times} isBaseline={isBaseline} />
          <Breakdown times={times} isBaseline={isBaseline} />
        </div>
      )}
    </section>
  )
}

function Totals({
  times,
  isBaseline,
}: {
  times: ScenarioPickingTimes
  isBaseline: boolean
}) {
  const differenceS = times.scenario.totalS - times.baseline.totalS
  const trend = trendOf(differenceS)
  const orders = `${times.orderCount} ${times.orderCount === 1 ? 'order' : 'orders'}`

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-2xl font-semibold text-slate-900 tabular-nums">
          {formatDuration(times.scenario.totalS)}
        </p>
        {!isBaseline && (
          <p
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ring-1 ${TREND_STYLES[trend]}`}
          >
            {formatDifference(differenceS)}
            {trend !== 'same' &&
              ` (${formatPercent(differenceS, times.baseline.totalS)}) ${TREND_TEXT[trend]}`}
          </p>
        )}
      </div>
      <p className="text-xs text-slate-500">
        {isBaseline ? (
          <>{orders} on this day</>
        ) : (
          <>
            &quot;Current setup&quot;: {formatDuration(times.baseline.totalS)} ·{' '}
            {times.changedOrderCount} of {orders} changed
          </>
        )}
      </p>
    </div>
  )
}

function Breakdown({
  times,
  isBaseline,
}: {
  times: ScenarioPickingTimes
  isBaseline: boolean
}) {
  const rows = [
    ...STEPS.map(({ key, label }) => ({
      label,
      value: formatDuration(times.scenario[key]),
      difference: formatDifference(times.scenario[key] - times.baseline[key]),
      trend: trendOf(times.scenario[key] - times.baseline[key]),
    })),
    {
      label: 'Distance driven',
      value: formatDistance(times.scenario.lengthM),
      difference: formatDistanceDifference(
        times.scenario.lengthM - times.baseline.lengthM,
      ),
      trend: trendOf(times.scenario.lengthM - times.baseline.lengthM),
    },
  ]

  return (
    <table className="w-full text-xs">
      <caption className="sr-only">
        Picking time per step
        {isBaseline ? '' : ', with the difference to "Current setup"'}
      </caption>
      <thead className="sr-only">
        <tr>
          <th scope="col">Step</th>
          <th scope="col">Time</th>
          {!isBaseline && <th scope="col">Difference</th>}
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {rows.map((row) => (
          <tr key={row.label}>
            <th
              scope="row"
              className="py-1 text-left font-normal text-slate-500"
            >
              {row.label}
            </th>
            <td className="py-1 text-right text-slate-800 tabular-nums">
              {row.value}
            </td>
            {!isBaseline && (
              <td
                className={`w-24 py-1 pl-2 text-right tabular-nums ${
                  row.trend === 'faster'
                    ? 'text-emerald-700'
                    : row.trend === 'slower'
                      ? 'text-rose-700'
                      : 'text-slate-400'
                }`}
              >
                {row.trend === 'same' ? '–' : row.difference}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
