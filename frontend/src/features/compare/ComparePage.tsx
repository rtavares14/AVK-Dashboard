import { useState } from 'react'
import { INPUT } from '../../components/styles.ts'
import type { ScenarioInfo } from '../../services/scenarioService.ts'

interface Props {
  scenarios: ScenarioInfo[]
  /** The scenario open on the dashboard, shown on the right when it is not the baseline */
  activeId: number | null
}

export function ComparePage({ scenarios, activeId }: Props) {
  const baseline = scenarios.find((scenario) => scenario.isBaseline)
  const other =
    scenarios.find(
      (scenario) => scenario.id === activeId && !scenario.isBaseline,
    ) ?? scenarios.find((scenario) => !scenario.isBaseline)
  const [leftId, setLeftId] = useState(baseline?.id ?? scenarios[0]?.id)
  const [rightId, setRightId] = useState(other?.id ?? scenarios[1]?.id)

  return (
    <main className="flex flex-col gap-4 p-4 sm:gap-6 sm:p-6">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Compare scenarios
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            The same orders, picked in two different layouts.
          </p>
        </div>
        <div className="flex items-center gap-3">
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
