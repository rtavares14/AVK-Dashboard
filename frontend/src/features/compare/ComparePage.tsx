import { useState } from 'react'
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

  return (
    <main className="flex flex-col gap-4 p-4 sm:gap-6 sm:p-6">
      <CompareHeader
        scenarios={scenarios}
        days={days}
        date={date}
        orderCount={rightTimes?.orderCount}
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
        />
        <ScenarioCard
          detail={right}
          layout={layout}
          tone="blue"
          totalS={rightTimes?.scenario.totalS}
        />
      </div>
    </main>
  )
}
