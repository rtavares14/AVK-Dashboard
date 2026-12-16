import { useEffect, useState } from 'react'
import { errorText } from '../../services/apiClient.ts'
import {
  getPickingTimes,
  type ScenarioDetail,
  type ScenarioPickingTimes,
} from '../../services/scenarioService.ts'

interface Loaded {
  scenario: ScenarioDetail
  date: string
  ordersVersion: number
  times: ScenarioPickingTimes | null
  error: string | null
}

// The picking time of all orders of one day in the shown scenario. It loads
// again when the scenario changes (a switch, a move or an undo gives a new
// detail) and when ordersVersion goes up after an order import.
export function useDayPickingTimes(
  scenario: ScenarioDetail | null,
  date: string,
  ordersVersion: number,
) {
  const [loaded, setLoaded] = useState<Loaded | null>(null)

  useEffect(() => {
    if (!scenario) return undefined
    let current = true
    const save = (times: ScenarioPickingTimes | null, error: string | null) => {
      if (current) setLoaded({ scenario, date, ordersVersion, times, error })
    }
    getPickingTimes(scenario.scenario.id, date).then(
      (times) => save(times, null),
      (loadError: unknown) =>
        save(
          null,
          `Could not calculate the picking time of the day. ${errorText(loadError)}`,
        ),
    )
    return () => {
      current = false
    }
  }, [scenario, date, ordersVersion])

  // After a move or an import the last times stay until the new ones arrive;
  // times of another day or scenario are never shown
  const sameView =
    loaded !== null &&
    scenario !== null &&
    loaded.date === date &&
    loaded.scenario.scenario.id === scenario.scenario.id
  const loading =
    scenario !== null &&
    (loaded?.scenario !== scenario ||
      loaded.date !== date ||
      loaded.ordersVersion !== ordersVersion)

  return {
    times: sameView ? loaded.times : null,
    error: sameView ? loaded.error : null,
    loading,
  }
}
