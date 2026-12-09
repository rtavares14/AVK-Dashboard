import { useCallback, useEffect, useState } from 'react'
import { errorText } from '../services/apiClient.ts'
import { getOrderDays } from '../services/orderService.ts'
import {
  getPickingTimes,
  type ScenarioDetail,
  type ScenarioPickingTimes,
} from '../services/scenarioService.ts'

interface Loaded {
  detail: ScenarioDetail
  day: string
  result: ScenarioPickingTimes | { error: string }
}

export function usePickingTimes(detail: ScenarioDetail | null) {
  const [days, setDays] = useState<string[] | null>(null)
  const [daysError, setDaysError] = useState<string | null>(null)
  const [chosenDay, setChosenDay] = useState<string | null>(null)
  const [loaded, setLoaded] = useState<Loaded | null>(null)

  const reloadDays = useCallback(() => {
    getOrderDays().then(
      (result) => {
        setDays(result.days)
        setDaysError(null)
      },
      (error: unknown) =>
        setDaysError(`Could not load the order days. ${errorText(error)}`),
    )
  }, [])

  useEffect(reloadDays, [reloadDays])

  const day =
    chosenDay !== null && days?.includes(chosenDay)
      ? chosenDay
      : (days?.[0] ?? null)

  useEffect(() => {
    let current = true
    if (detail && day) {
      getPickingTimes(detail.scenario.id, day).then(
        (times) => {
          if (current) setLoaded({ detail, day, result: times })
        },
        (error: unknown) => {
          if (current) {
            setLoaded({
              detail,
              day,
              result: {
                error: `Could not recalculate the picking time. ${errorText(error)}`,
              },
            })
          }
        },
      )
    }
    return () => {
      current = false
    }
  }, [detail, day])

  const upToDate = loaded?.detail === detail && loaded?.day === day
  const sameScenario =
    loaded !== null && loaded.detail.scenario.id === detail?.scenario.id
  const times =
    sameScenario && !('error' in loaded.result) ? loaded.result : null

  return {
    days,
    day,
    setDay: setChosenDay,
    times,
    recalculating: Boolean(detail && day && !upToDate),
    error:
      daysError ??
      (upToDate && 'error' in loaded.result ? loaded.result.error : null),
    reloadDays,
  }
}
