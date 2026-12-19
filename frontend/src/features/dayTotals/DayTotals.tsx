import type { ReactNode } from 'react'
import type {
  ScenarioDetail,
  ScenarioInfo,
} from '../../services/scenarioService.ts'
import { useDayPickingTimes } from './useDayPickingTimes.ts'

const NO_VALUE = '—'

// 5578 s becomes "1h 33m", rounded to the minute
export function formatHoursMinutes(seconds: number): string {
  const minutes = Math.round(seconds / 60)
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`
}

function Stat({
  label,
  title,
  children,
}: {
  label: string
  title?: string
  children: ReactNode
}) {
  return (
    <div className="shrink-0 border-l border-slate-200 px-5 first:border-l-0 first:pl-0">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd
        title={title}
        className="mt-0.5 text-lg leading-6 font-semibold text-slate-900 tabular-nums"
      >
        {children}
      </dd>
    </div>
  )
}

// The selected day and active scenario, with the picking time of all their
// orders, so the team leader can plan how many forklift drivers are needed
export function DayTotals({
  date,
  scenario,
  detail,
  ordersVersion,
}: {
  date: string
  scenario: ScenarioInfo | null
  // The active scenario once it is loaded
  detail: ScenarioDetail | null
  ordersVersion: number
}) {
  // A cleared day field leaves no day to calculate
  const { times, loading, error } = useDayPickingTimes(
    date ? detail : null,
    date,
    ordersVersion,
  )
  // So a failed or running calculation is not read as zero
  const status = error ?? (loading ? 'Calculating…' : undefined)

  return (
    <dl
      aria-busy={loading}
      aria-label="Selected day"
      className={`flex min-w-0 items-center overflow-x-auto transition-opacity ${
        loading && times ? 'opacity-60' : ''
      }`}
    >
      <Stat label="Scenario">
        <span className="inline-flex max-w-48 items-center gap-1.5 rounded-full border border-blue-100 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-900">
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 shrink-0 rounded-full bg-blue-700"
          />
          <span className="truncate">{scenario?.name ?? NO_VALUE}</span>
        </span>
      </Stat>
      <Stat label="Current day">
        {date
          ? new Date(date).toLocaleDateString('en-GB', {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
              year: 'numeric',
              timeZone: 'UTC',
            })
          : NO_VALUE}
      </Stat>
      <Stat label="Orders" title={status}>
        {times?.orderCount ?? NO_VALUE}
      </Stat>
      <Stat label="Total pick time" title={status}>
        {times ? formatHoursMinutes(times.scenario.totalS) : NO_VALUE}
      </Stat>
    </dl>
  )
}
