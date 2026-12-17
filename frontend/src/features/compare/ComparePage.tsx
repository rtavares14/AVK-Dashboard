import { useEffect, useState } from 'react'
import { INPUT } from '../../components/styles.ts'
import type { LayoutFile } from '../../services/layoutService.ts'
import {
  getScenario,
  type ScenarioDetail,
  type ScenarioInfo,
} from '../../services/scenarioService.ts'
import { WarehouseView } from '../warehouseView/WarehouseView.tsx'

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

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
        <ScenarioCard id={leftId} layout={layout} dot="bg-slate-400" />
        <ScenarioCard id={rightId} layout={layout} dot="bg-blue-600" />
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
  id,
  layout,
  dot,
}: {
  id: number | undefined
  layout: LayoutFile | null | undefined
  dot: string
}) {
  const [loaded, setLoaded] = useState<{
    id: number
    detail: ScenarioDetail | null
  } | null>(null)

  useEffect(() => {
    if (id === undefined) return undefined
    let current = true
    getScenario(id).then(
      (detail) => current && setLoaded({ id, detail }),
      () => current && setLoaded({ id, detail: null }),
    )
    return () => {
      current = false
    }
  }, [id])

  // Ignore a detail still left from the scenario picked before
  const detail = loaded && loaded.id === id ? loaded.detail : undefined

  return (
    <section className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="flex items-center gap-2 font-semibold text-slate-900">
        <span aria-hidden className={`size-2.5 rounded-full ${dot}`} />
        <span className="truncate">{detail?.scenario.name ?? '…'}</span>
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
