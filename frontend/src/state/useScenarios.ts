import { useCallback, useEffect, useState } from 'react'
import { errorText } from '../services/apiClient.ts'
import {
  createScenario,
  getScenario,
  getScenarios,
  moveItem,
  undoMove,
  type ScenarioDetail,
  type ScenarioInfo,
} from '../services/scenarioService.ts'

export interface SelectionSource {
  itemNo: string
  binCode: string
}

export interface SelectionTarget {
  binCode: string
  swappedItemNo?: string
}

export function useScenarios(layoutReady: boolean) {
  const [savedScenarios, setSavedScenarios] = useState<ScenarioInfo[] | null>(
    null,
  )
  const [activeId, setActiveId] = useState<number | null>(null)
  const [detailState, setDetailState] = useState<{
    id: number
    detail: ScenarioDetail
  } | null>(null)
  const [source, setSource] = useState<SelectionSource | null>(null)
  const [target, setTarget] = useState<SelectionTarget | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const scenarios = layoutReady ? savedScenarios : null
  const baseline = scenarios?.find((scenario) => scenario.isBaseline) ?? null
  const active =
    scenarios?.find((scenario) => scenario.id === activeId) ?? baseline
  const detail =
    detailState && active && detailState.id === active.id
      ? detailState.detail
      : null

  const clearSelection = useCallback(() => {
    setSource(null)
    setTarget(null)
  }, [])

  const clearTarget = useCallback(() => setTarget(null), [])

  const refreshList = useCallback(async () => {
    try {
      const { scenarios: list } = await getScenarios()
      setSavedScenarios(list)
    } catch (listError) {
      setError(`Could not load the scenarios. ${errorText(listError)}`)
    }
  }, [])

  useEffect(() => {
    if (layoutReady) void Promise.resolve().then(refreshList)
  }, [layoutReady, refreshList])

  useEffect(() => {
    if (!active) return
    getScenario(active.id)
      .then((loaded) => {
        setDetailState({ id: active.id, detail: loaded })
        setError(null)
      })
      .catch((loadError) =>
        setError(`Could not load the scenario. ${errorText(loadError)}`),
      )
  }, [active])

  async function create(name: string, copyFrom?: number) {
    setBusy(true)
    try {
      const created = await createScenario(name, copyFrom)
      await refreshList()
      setActiveId(created.scenario.id)
      setDetailState({ id: created.scenario.id, detail: created })
      clearSelection()
      setError(null)
    } catch (createError) {
      setError(errorText(createError))
    } finally {
      setBusy(false)
    }
  }

  function select(id: number) {
    setActiveId(id)
    clearSelection()
  }

  function pickRow(entry: { itemNo: string; binCode: string }) {
    if (!detail || detail.scenario.isBaseline || busy) return

    if (!source) {
      setSource({ itemNo: entry.itemNo, binCode: entry.binCode })
      return
    }
    if (entry.binCode === source.binCode) return
    if (!target) {
      setTarget({ binCode: entry.binCode, swappedItemNo: entry.itemNo })
      return
    }
    if (target.binCode === entry.binCode) {
      setTarget({ binCode: entry.binCode, swappedItemNo: entry.itemNo })
    }
  }

  function clickBin(binCode: string) {
    if (!detail || detail.scenario.isBaseline || busy) return

    if (!source) {
      const item = detail.placement.find((entry) => entry.binCode === binCode)
      if (item) setSource({ itemNo: item.itemNo, binCode })
      return
    }
    if (source.binCode === binCode) {
      clearSelection()
      return
    }
    if (!target) {
      setTarget({ binCode })
      return
    }
    if (target.binCode === binCode) setTarget(null)
  }

  async function confirmMove() {
    if (!detail || detail.scenario.isBaseline || busy) return
    if (!source || !target || target.binCode === source.binCode) return

    setBusy(true)
    try {
      const swappedItemNo =
        target.swappedItemNo ??
        detail.placement.find((entry) => entry.binCode === target.binCode)
          ?.itemNo
      const moved = await moveItem(detail.scenario.id, {
        itemNo: source.itemNo,
        fromBinCode: source.binCode,
        toBinCode: target.binCode,
        ...(swappedItemNo === undefined ? {} : { swappedItemNo }),
      })
      setDetailState({ id: detail.scenario.id, detail: moved })
      clearSelection()
      setError(null)
    } catch (moveError) {
      setError(errorText(moveError))
    } finally {
      setBusy(false)
    }
  }

  async function undo() {
    if (!detail || detail.scenario.isBaseline || busy) return
    setBusy(true)
    try {
      const undone = await undoMove(detail.scenario.id)
      setDetailState({ id: detail.scenario.id, detail: undone })
      setError(null)
    } catch (undoError) {
      setError(errorText(undoError))
    } finally {
      setBusy(false)
    }
  }

  return {
    scenarios,
    active,
    detail,
    source,
    target,
    error,
    busy,
    create,
    select,
    pickRow,
    clickBin,
    confirmMove,
    clearSelection,
    clearTarget,
    undo,
  }
}
