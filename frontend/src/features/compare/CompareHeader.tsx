import { INPUT } from '../../components/styles.ts'
import type { ScenarioInfo } from '../../services/scenarioService.ts'

interface Props {
  scenarios: ScenarioInfo[]
  days: string[] | undefined
  date: string | undefined
  orderCount: number | undefined
  leftId: number
  rightId: number
  onDateChange: (date: string) => void
  onLeftChange: (id: number) => void
  onRightChange: (id: number) => void
}

export function CompareHeader({
  scenarios,
  days,
  date,
  orderCount,
  leftId,
  rightId,
  onDateChange,
  onLeftChange,
  onRightChange,
}: Props) {
  return (
    <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">
          Compare scenarios
        </h2>
      
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <select
          aria-label="Day of the orders"
          value={date ?? ''}
          onChange={(event) => onDateChange(event.target.value)}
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
          onChange={onLeftChange}
        />
        <span className="text-sm text-slate-400">vs</span>
        <ScenarioSelect
          label="Second scenario"
          scenarios={scenarios}
          value={rightId}
          onChange={onRightChange}
        />
      </div>
    </section>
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
  value: number
  onChange: (id: number) => void
}) {
  return (
    <select
      aria-label={label}
      value={value}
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

function formatDate(date: string) {
  return new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}
