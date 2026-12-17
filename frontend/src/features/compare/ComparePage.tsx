import { useState } from 'react'
import type { ViewLink } from '../../scene/CameraController.tsx'
import type { DetailMode } from '../../scene/DetailSwitch.tsx'
import { loadOrdersFromApi } from '../../layout/OrdersPanel.tsx'
import type { LayoutFile } from '../../services/layoutService.ts'
import { getOrderDays } from '../../services/orderImportService.ts'
import {
  getPickingTimes,
  getScenario,
  type ScenarioInfo,
} from '../../services/scenarioService.ts'
import { binsToMove } from './binsToMove.ts'
import { CompareHeader } from './CompareHeader.tsx'
import { CompareStats } from './CompareStats.tsx'
import { OrderTable } from './OrderTable.tsx'
import { ScenarioCard } from './ScenarioCard.tsx'
import { useLoad } from './useLoad.ts'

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
  const [leftId, setLeftId] = useState(baseline?.id ?? scenarios[0].id)
  const [rightId, setRightId] = useState(other?.id ?? scenarios[1].id)

  // Both 3D views share one camera and detail level, so they always show the same spot
  const [link] = useState<ViewLink>(() => ({ leader: null, views: new Map() }))
  const [mode, setMode] = useState<DetailMode>('auto')
  const sync = { link, mode, onModeChange: setMode }

  const days = useLoad('days', getOrderDays)?.days
  const [chosenDate, setDate] = useState<string | null>(null)
  // The newest day with orders until another day is picked
  const date = chosenDate ?? days?.[0]

  const left = useLoad(`scenario-${leftId}`, () => getScenario(leftId))
  const right = useLoad(`scenario-${rightId}`, () => getScenario(rightId))
  const leftTimes = useLoad(date ? `times-${leftId}-${date}` : null, () =>
    getPickingTimes(leftId, date!),
  )
  const rightTimes = useLoad(date ? `times-${rightId}-${date}` : null, () =>
    getPickingTimes(rightId, date!),
  )

  const leftOrders = useLoad(date ? `orders-${leftId}-${date}` : null, () =>
    loadOrdersFromApi(date!, leftId),
  )
  const rightOrders = useLoad(date ? `orders-${rightId}-${date}` : null, () =>
    loadOrdersFromApi(date!, rightId),
  )

  return (
    <main className="flex flex-col gap-4 p-4 sm:gap-6 sm:p-6">
      <CompareHeader
        scenarios={scenarios}
        days={days}
        date={date}
        leftId={leftId}
        rightId={rightId}
        onDateChange={setDate}
        onLeftChange={setLeftId}
        onRightChange={setRightId}
      />

      <CompareStats
        first={leftTimes?.scenario}
        second={rightTimes?.scenario}
        firstName={left?.scenario.name ?? 'First scenario'}
        orderCount={rightTimes?.orderCount}
        binsToMove={
          left && right
            ? binsToMove(left.placement, right.placement)
            : undefined
        }
      />

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
        <ScenarioCard
          detail={left}
          layout={layout}
          tone="grey"
          totalS={leftTimes?.scenario.totalS}
          sync={sync}
        />
        <ScenarioCard
          detail={right}
          layout={layout}
          tone="blue"
          totalS={rightTimes?.scenario.totalS}
          sync={sync}
        />
      </div>

      <OrderTable
        firstName={left?.scenario.name ?? 'First scenario'}
        secondName={right?.scenario.name ?? 'Second scenario'}
        first={leftOrders && leftOrders.orders}
        second={rightOrders && rightOrders.orders}
      />
    </main>
  )
}
