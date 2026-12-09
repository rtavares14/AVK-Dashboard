import { useCallback, useEffect, useState } from 'react'
import { errorText } from '../services/apiClient.ts'
import {
  createScenario,
  getScenario,
  getScenarios,
  moveItems,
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

export type MoveMode = 'move' | 'swap'

export function useScenarios(layoutReady: boolean) {
  const [savedScenarios, setSavedScenarios] = useState<ScenarioInfo[] | null>(
    null,
  )
  const [activeId, setActiveId] = useState<number | null>(null)
  const [detailState, setDetailState] = useState<{
    id: number
    detail: ScenarioDetail
  } | null>(null)
  const [sources, setSources] = useState<SelectionSource[]>([])
  const [target, setTarget] = useState<SelectionTarget | null>(null)
  const [pendingBin, setPendingBin] = useState<string | null>(null)
  const [mode, setMode] = useState<MoveMode>('move')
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
    setSources([])
    setTarget(null)
    setPendingBin(null)
  }, [])

  const clearTarget = useCallback(() => setTarget(null), [])

  const clearPendingBin = useCallback(() => setPendingBin(null), [])

  const cancelPendingBin = useCallback(() => {
    setSources((current) =>
      current.filter((source) => source.binCode !== pendingBin),
    )
    setPendingBin(null)
  }, [pendingBin])

  const pickSwapTarget = useCallback(
    (binCode: string) => {
      if (sources[0]?.binCode === binCode) {
        setPendingBin(null)
        return
      }
      const items =
        detail?.placement.filter((entry) => entry.binCode === binCode) ?? []
      if (items.length === 0) {
        setPendingBin(null)
        setTarget(null)
      } else if (items.length === 1) {
        setPendingBin(null)
        setTarget({ binCode, swappedItemNo: items[0].itemNo })
      } else {
        setPendingBin(binCode)
      }
    },
    [detail, sources],
  )

  function changeMode(next: MoveMode) {
    if (next === mode) return
    setMode(next)
    if (next === 'move') {
      setTarget((current) => (current ? { binCode: current.binCode } : null))
      return
    }
    setSources((current) => current.slice(0, 1))
    if (target) pickSwapTarget(target.binCode)
  }

  const refreshList = useCallback(async () => {
    try {
      const { scenarios: list } = await getScenarios()
      setSavedScenarios(list)
      return list
    } catch (listError) {
      setError(`Could not load the scenarios. ${errorText(listError)}`)
      return null
    }
  }, [])

  useEffect(() => {
    if (layoutReady) void Promise.resolve().then(refreshList)
  }, [layoutReady, refreshList])

  const loadDetail = useCallback((id: number) => {
    getScenario(id)
      .then((loaded) => {
        setDetailState({ id, detail: loaded })
        setError(null)
      })
      .catch((loadError: unknown) =>
        setError(`Could not load the scenario. ${errorText(loadError)}`),
      )
  }, [])

  const activeScenarioId = active?.id ?? null
  useEffect(() => {
    if (activeScenarioId !== null) loadDetail(activeScenarioId)
  }, [activeScenarioId, loadDetail])

  const refresh = useCallback(async () => {
    const list = await refreshList()
    const next =
      list?.find((scenario) => scenario.id === activeId) ??
      list?.find((scenario) => scenario.isBaseline)
    if (next) loadDetail(next.id)
  }, [activeId, refreshList, loadDetail])

  async function create(name: string, copyFrom?: number): Promise<boolean> {
    setBusy(true)
    try {
      const created = await createScenario(name, copyFrom)
      await refreshList()
      setActiveId(created.scenario.id)
      setDetailState({ id: created.scenario.id, detail: created })
      clearSelection()
      setError(null)
      return true
    } catch (createError) {
      setError(`Could not create the scenario. ${errorText(createError)}`)
      return false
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
    if (!(mode === 'move' && pendingBin === entry.binCode)) {
      setPendingBin(null)
    }

    if (mode === 'move') {
      setSources((current) =>
        current.some(
          (source) =>
            source.itemNo === entry.itemNo && source.binCode === entry.binCode,
        )
          ? current.filter(
              (source) =>
                source.itemNo !== entry.itemNo ||
                source.binCode !== entry.binCode,
            )
          : [...current, { itemNo: entry.itemNo, binCode: entry.binCode }],
      )
      return
    }

    const source = sources[0] ?? null
    if (!source) {
      setSources([{ itemNo: entry.itemNo, binCode: entry.binCode }])
      return
    }
    if (entry.itemNo === source.itemNo && entry.binCode === source.binCode) {
      clearSelection()
      return
    }
    if (entry.binCode === source.binCode) return
    setTarget({ binCode: entry.binCode, swappedItemNo: entry.itemNo })
  }

  function pickTargetBin(binCode: string) {
    if (!detail || detail.scenario.isBaseline || busy) return
    if (sources.length === 0) return
    setPendingBin(null)
    if (mode === 'swap') {
      pickSwapTarget(binCode)
      return
    }
    setTarget({ binCode })
  }

  function pickAllPendingBin() {
    if (!detail || detail.scenario.isBaseline || busy) return
    if (!pendingBin || mode !== 'move') return
    const items = detail.placement.filter(
      (entry) => entry.binCode === pendingBin,
    )
    const allChosen = items.every((entry) =>
      sources.some(
        (source) =>
          source.itemNo === entry.itemNo && source.binCode === entry.binCode,
      ),
    )
    setSources((current) => [
      ...current.filter((source) => source.binCode !== pendingBin),
      ...(allChosen
        ? []
        : items.map((entry) => ({
            itemNo: entry.itemNo,
            binCode: entry.binCode,
          }))),
    ])
  }

  function clickBin(binCode: string) {
    if (!detail || detail.scenario.isBaseline || busy) return

    const items = detail.placement.filter((entry) => entry.binCode === binCode)

    if (sources.length === 0) {
      setPendingBin(null)
      if (items.length === 1) {
        setSources([{ itemNo: items[0].itemNo, binCode }])
      } else if (items.length > 1) {
        setPendingBin(binCode)
      }
      return
    }
    if (
      mode === 'move' &&
      sources.some((source) => source.binCode === binCode)
    ) {
      setSources((current) =>
        current.filter((source) => source.binCode !== binCode),
      )
      return
    }
    if (mode === 'swap' && sources[0].binCode === binCode) {
      clearSelection()
      return
    }
    if (target?.binCode === binCode) {
      setTarget(null)
      return
    }
    setPendingBin(null)
    if (mode === 'swap') {
      pickSwapTarget(binCode)
    } else {
      setTarget({ binCode })
    }
  }

  async function confirmMove() {
    if (!detail || detail.scenario.isBaseline || busy) return
    if (!target || sources.length === 0) return

    let moves: { itemNo: string; fromBinCode: string; toBinCode: string }[]
    if (mode === 'swap') {
      const source = sources[0]
      if (!target.swappedItemNo || sources.length !== 1) return
      if (source.binCode === target.binCode) return
      moves = [
        {
          itemNo: source.itemNo,
          fromBinCode: source.binCode,
          toBinCode: target.binCode,
        },
        {
          itemNo: target.swappedItemNo,
          fromBinCode: target.binCode,
          toBinCode: source.binCode,
        },
      ]
    } else {
      if (sources.some((source) => source.binCode === target.binCode)) return
      moves = sources.map((source) => ({
        itemNo: source.itemNo,
        fromBinCode: source.binCode,
        toBinCode: target.binCode,
      }))
    }

    setBusy(true)
    try {
      const moved = await moveItems(detail.scenario.id, moves)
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
    sources,
    target,
    pendingBin,
    mode,
    error,
    busy,
    create,
    select,
    pickRow,
    pickTargetBin,
    pickAllPendingBin,
    clickBin,
    confirmMove,
    clearSelection,
    clearTarget,
    clearPendingBin,
    cancelPendingBin,
    changeMode,
    undo,
    refresh,
  }
}
