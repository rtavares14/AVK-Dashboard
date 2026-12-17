import { useEffect, useEffectEvent, useState, type ReactNode } from 'react'
import { INPUT } from '../../components/styles.ts'
import { formatDuration } from '../../layout/OrdersPanel.tsx'
import type { LayoutFile } from '../../services/layoutService.ts'
import { getOrderDays } from '../../services/orderImportService.ts'
import {
  getPickingTimes,
  getScenario,
  type ScenarioDetail,
  type ScenarioInfo,
} from '../../services/scenarioService.ts'
import { formatHoursMinutes } from '../dayTotals/DayTotals.tsx'
import { WarehouseView } from '../warehouseView/WarehouseView.tsx'
import { binsToMove } from './binsToMove.ts'

const MAP_LAYERS = { rackLabels: false, loadingDock: true }

interface Props {
  scenarios: ScenarioInfo[]
  /** The scenario open on the dashboard, shown on the right when it is not the baseline */
  activeId: number | null
  layout: LayoutFile | null | undefined
}

export function ComparePage({ scenarios, activeId, layout }: Props) {
  const baseline = scenarios.find((scenario) => scenario.isBaseline)
  const other =
    scenarios.find(
      (scenario) => scenario.id === activeId && !scenario.isBaseline,
    ) ?? scenarios.find((scenario) => !scenario.isBaseline)
  const [leftId, setLeftId] = useState(baseline?.id ?? scenarios[0]?.id)
  const [rightId, setRightId] = useState(other?.id ?? scenarios[1]?.id)
  const days = useLoad('days', getOrderDays)?.days
  const [chosenDate, setDate] = useState<string | null>(null)
  const date = chosenDate ?? days?.[0]

  const left = useLoad(leftId === undefined ? null : `s${leftId}`, () =>
    getScenario(leftId),
  )
  const right = useLoad(rightId === undefined ? null : `s${rightId}`, () =>
    getScenario(rightId),
  )
  const leftTimes = useLoad(
    leftId === undefined || !date ? null : `t${leftId}-${date}`,
    () => getPickingTimes(leftId, date!),
  )?.scenario
  const rightTimes = useLoad(
    rightId === undefined || !date ? null : `t${rightId}-${date}`,
    () => getPickingTimes(rightId, date!),
  )
  const orderCount = rightTimes?.orderCount
  const leftName = left?.scenario.name ?? 'First scenario'

  return (
    <main className="flex flex-col gap-4 p-4 sm:gap-6 sm:p-6">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Compare scenarios
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Same {orderCount ?? '…'} orders of {date ? formatDate(date) : '…'},
            picked in two different layouts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Day of the orders"
            value={date ?? ''}
            onChange={(event) => setDate(event.target.value)}
            className={INPUT}
          >
            {days?.map((day) => (
              <option key={day} value={day}>
                {formatDate(day)}
              </option>
            ))}
          </select>
          <ScenarioSelect
            label="First scenario"
            scenarios={scenarios}
            value={leftId}
            onChange={setLeftId}
          />
          <span className="text-sm text-slate-400">vs</span>
          <ScenarioSelect
            label="Second scenario"
            scenarios={scenarios}
            value={rightId}
            onChange={setRightId}
          />
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 sm:gap-6 xl:grid-cols-4">
        <Stat
          label="Total pick time"
          value={rightTimes && formatHoursMinutes(rightTimes.scenario.totalS)}
          delta={
            leftTimes &&
            rightTimes &&
            difference(
              leftTimes.totalS,
              rightTimes.scenario.totalS,
              (seconds) => formatHoursMinutes(seconds),
            )
          }
          note={
            leftTimes && `${leftName}: ${formatHoursMinutes(leftTimes.totalS)}`
          }
        />
        <Stat
          label="Average per order"
          value={
            rightTimes &&
            (orderCount
              ? formatDuration(rightTimes.scenario.totalS / orderCount)
              : NO_VALUE)
          }
          delta={
            leftTimes &&
            rightTimes &&
            orderCount &&
            difference(
              leftTimes.totalS / orderCount,
              rightTimes.scenario.totalS / orderCount,
              formatDuration,
              true,
              false,
            )
          }
          note={
            leftTimes &&
            orderCount &&
            `${leftName}: ${formatDuration(leftTimes.totalS / orderCount)}`
          }
        />
        <Stat
          label="Walking distance"
          value={rightTimes && formatKm(rightTimes.scenario.lengthM)}
          delta={
            leftTimes &&
            rightTimes &&
            difference(
              leftTimes.lengthM,
              rightTimes.scenario.lengthM,
              formatKm,
              false,
            )
          }
          note={leftTimes && `${leftName}: ${formatKm(leftTimes.lengthM)}`}
        />
        <Stat
          label="Bins to move"
          value={left && right && binsToMove(left.placement, right.placement)}
          delta={
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
              Effort
            </span>
          }
          note="Work needed to switch to this scenario"
        />
      </div>

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
        <ScenarioCard
          detail={left}
          layout={layout}
          dot="bg-slate-400"
          totalS={leftTimes?.totalS}
        />
        <ScenarioCard
          detail={right}
          layout={layout}
          dot="bg-blue-600"
          totalS={rightTimes?.scenario.totalS}
        />
      </div>
    </main>
  )
}

function ScenarioSelect({
  label,
  scenarios,
  value,
  onChange,
}: {
  label: string
  scenarios: ScenarioInfo[]
  value: number | undefined
  onChange: (id: number) => void
}) {
  return (
    <select
      aria-label={label}
      value={value ?? ''}
      onChange={(event) => onChange(Number(event.target.value))}
      className={`${INPUT} max-w-64 truncate`}
    >
      {scenarios.map((scenario) => (
        <option key={scenario.id} value={scenario.id}>
          {scenario.name}
        </option>
      ))}
    </select>
  )
}

function ScenarioCard({
  detail,
  layout,
  dot,
  totalS,
}: {
  detail: ScenarioDetail | null | undefined
  layout: LayoutFile | null | undefined
  dot: string
  totalS: number | undefined
}) {
  return (
    <section className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="flex items-center gap-2 font-semibold text-slate-900">
        <span aria-hidden className={`size-2.5 rounded-full ${dot}`} />
        <span className="truncate">{detail?.scenario.name ?? '…'}</span>
        {totalS !== undefined && (
          <span className="ml-auto rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 tabular-nums">
            {formatHoursMinutes(totalS)}
          </span>
        )}
      </h3>
      <div className="mt-4 h-96 overflow-hidden rounded-xl border border-slate-200">
        {detail === null ? (
          <p role="alert" className="p-4 text-sm text-red-700">
            Could not load this scenario.
          </p>
        ) : (
          <WarehouseView
            view="3d"
            layout={detail ? layout : undefined}
            binTypes={detail?.types ?? null}
            productType={null}
            mapLayers={MAP_LAYERS}
            levelLimit={null}
            selectedOrder={null}
            selectedPickIndices={[]}
            onSelectPickIndices={() => {}}
            date=""
            placement={detail?.placement ?? null}
          />
        )}
      </div>
    </section>
  )
}

const NO_VALUE = '—'

function formatKm(metres: number) {
  return `${(metres / 1000).toFixed(1)} km`
}

function formatDate(date: string) {
  return new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

// "−1h 2m · −20%": second minus first, green when the second is lower
function difference(
  first: number,
  second: number,
  format: (value: number) => string,
  showAmount = true,
  showPercent = true,
): ReactNode {
  const diff = second - first
  const percent = first === 0 ? 0 : Math.round((diff / first) * 100)
  if (Math.abs(diff) < 0.5 && percent === 0) return null
  const sign = diff > 0 ? '+' : '−'
  const parts = [
    showAmount && `${sign}${format(Math.abs(diff))}`,
    showPercent && `${sign}${Math.abs(percent)}%`,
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
      <p className="mt-1 text-xs text-slate-400">{note || '\u00a0'}</p>
    </section>
  )
}

// undefined while loading or without a key, null when the request failed
function useLoad<T>(key: string | null, load: () => Promise<T>) {
  const [loaded, setLoaded] = useState<{ key: string; value: T | null }>()
  // load reads the same ids as key, so key alone decides when to reload
  const start = useEffectEvent(load)
  useEffect(() => {
    if (key === null) return undefined
    let current = true
    start().then(
      (value) => current && setLoaded({ key, value }),
      () => current && setLoaded({ key, value: null }),
    )
    return () => {
      current = false
    }
  }, [key])
  // Ignore a value still left from the key before
  return loaded?.key === key ? loaded.value : undefined
}
