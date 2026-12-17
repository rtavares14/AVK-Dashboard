import type { LayoutFile } from '../../services/layoutService.ts'
import type { ScenarioDetail } from '../../services/scenarioService.ts'
import { formatHoursMinutes } from '../dayTotals/DayTotals.tsx'
import type { SceneSync } from '../../scene/WarehouseScene.tsx'
import { WarehouseView } from '../warehouseView/WarehouseView.tsx'

const MAP_LAYERS = { rackLabels: false, loadingDock: true }

// Grey for the scenario compared against, blue for the one being compared
const TONES = {
  grey: { dot: 'bg-slate-400', pill: 'bg-slate-100 text-slate-700' },
  blue: { dot: 'bg-blue-600', pill: 'bg-blue-50 text-blue-800' },
}

interface Props {
  detail: ScenarioDetail | null | undefined
  layout: LayoutFile | null | undefined
  tone: keyof typeof TONES
  totalS: number | undefined
  sync: SceneSync
}

export function ScenarioCard({ detail, layout, tone, totalS, sync }: Props) {
  const { dot, pill } = TONES[tone]

  return (
    <section className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="flex items-center gap-2 font-semibold text-slate-900">
        <span aria-hidden className={`size-2.5 rounded-full ${dot}`} />
        <span className="truncate">{detail?.scenario.name ?? '…'}</span>
        {totalS !== undefined && (
          <span
            className={`ml-auto rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${pill}`}
          >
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
            sync={sync}
          />
        )}
      </div>
    </section>
  )
}
