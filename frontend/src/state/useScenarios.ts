import { useCallback, useEffect, useState } from 'react'
import { errorText } from '../services/apiClient.ts'
import {
  createScenario,
  deleteScenario,
  getScenario,
  getScenarios,
  moveItems,
  renameScenario,
  undoMove,
  type PlacementChange,
  type PlacementEntry,
  type ScenarioDetail,
  type ScenarioInfo,
} from '../services/scenarioService.ts'

export type MoveMode = 'move' | 'swap'

export interface BinPick {
  binCode: string
  itemNos: string[]
}

export interface LastMove {
  id: number
  fromBinCode: string
  toBinCode: string
  mode: MoveMode
  itemCount: number
  movedKeys: string[]
}

type Move = {
  itemNo: string
  fromBinCode: string
  toBinCode: string
  originBinCode?: string
}

export function changeKey(itemNo: string, binCode: string) {
  return `${itemNo}\u0000${binCode}`
}

export function itemsInBin(detail: ScenarioDetail | null, binCode: string) {
  const seen = new Set<string>()
  return (detail?.placement ?? []).filter((entry) => {
    if (entry.binCode !== binCode || seen.has(entry.itemNo)) return false
    seen.add(entry.itemNo)
    return true
  })
}

const LAST_MOVE_MS = 5000

export function useScenarios(layoutReady: boolean) {
  const [savedScenarios, setSavedScenarios] = useState<ScenarioInfo[] | null>(
    null,
  )
  const [activeId, setActiveId] = useState<number | null>(null)
  const [detailState, setDetailState] = useState<{
    id: number
    detail: ScenarioDetail
  } | null>(null)
  const [editingChoice, setEditingChoice] = useState(false)
  const [source, setSource] = useState<BinPick | null>(null)
  const [target, setTarget] = useState<string | null>(null)
  const [modeChoice, setModeChoice] = useState<MoveMode>('move')
  const [lastMove, setLastMove] = useState<LastMove | null>(null)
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
  const canEdit = detail !== null && !detail.scenario.isBaseline
  const editing = editingChoice && canEdit
  const targetItems = target ? itemsInBin(detail, target) : []
  const mode: MoveMode = targetItems.length === 0 ? 'move' : modeChoice

  useEffect(() => {
    if (!lastMove) return undefined
    const timer = setTimeout(() => setLastMove(null), LAST_MOVE_MS)
    return () => clearTimeout(timer)
  }, [lastMove])

  const cancel = useCallback(() => {
    setSource(null)
    setTarget(null)
    setModeChoice('move')
  }, [])

  useEffect(() => {
    if (!source) return undefined
    const cancelOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') cancel()
    }
    window.addEventListener('keydown', cancelOnEscape)
    return () => window.removeEventListener('keydown', cancelOnEscape)
  }, [source, cancel])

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
      cancel()
      setLastMove(null)
      setError(null)
      return true
    } catch (createError) {
      setError(`Could not create the scenario. ${errorText(createError)}`)
      return false
    } finally {
      setBusy(false)
    }
  }

  async function rename(id: number, name: string): Promise<string | null> {
    setBusy(true)
    try {
      const renamed = await renameScenario(id, name)
      setSavedScenarios(
        (list) =>
          list?.map((scenario) => (scenario.id === id ? renamed : scenario)) ??
          null,
      )
      setDetailState((current) =>
        current?.id === id
          ? { id, detail: { ...current.detail, scenario: renamed } }
          : current,
      )
      return null
    } catch (renameError) {
      return `Could not rename the scenario. ${errorText(renameError)}`
    } finally {
      setBusy(false)
    }
  }

  async function remove(id: number): Promise<string | null> {
    setBusy(true)
    try {
      await deleteScenario(id)
      if (active?.id === id) {
        setActiveId(null)
        cancel()
        setLastMove(null)
      }
      await refreshList()
      return null
    } catch (deleteError) {
      return `Could not delete the scenario. ${errorText(deleteError)}`
    } finally {
      setBusy(false)
    }
  }

  function select(id: number) {
    setActiveId(id)
    cancel()
    setLastMove(null)
  }

  function setEditing(on: boolean) {
    setEditingChoice(on)
    cancel()
    setLastMove(null)
  }

  function clickBin(binCode: string) {
    if (!editing || busy) return
    setLastMove(null)
    if (!source || itemsInBin(detail, source.binCode).length === 0) {
      if (source?.binCode === binCode) {
        cancel()
        return
      }
      setSource({
        binCode,
        itemNos: itemsInBin(detail, binCode).map((entry) => entry.itemNo),
      })
      setTarget(null)
      return
    }
    if (binCode === source.binCode) {
      cancel()
      return
    }
    setTarget(binCode === target ? null : binCode)
  }

  function pickItem(entry: PlacementEntry) {
    if (!editing || busy) return
    setLastMove(null)
    setSource({ binCode: entry.binCode, itemNos: [entry.itemNo] })
    setTarget(null)
  }

  function toggleItem(itemNo: string) {
    setSource(
      (current) =>
        current && {
          ...current,
          itemNos: current.itemNos.includes(itemNo)
            ? current.itemNos.filter((chosen) => chosen !== itemNo)
            : [...current.itemNos, itemNo],
        },
    )
  }

  function toggleAllItems() {
    setSource((current) => {
      if (!current) return current
      const all = itemsInBin(detail, current.binCode).map(
        (entry) => entry.itemNo,
      )
      return {
        ...current,
        itemNos: current.itemNos.length === all.length ? [] : all,
      }
    })
  }

  async function send(moves: Move[]) {
    if (!detail) return null
    setBusy(true)
    try {
      const moved = await moveItems(detail.scenario.id, moves)
      setDetailState({ id: detail.scenario.id, detail: moved })
      setError(null)
      return moved
    } catch (moveError) {
      setError(errorText(moveError))
      return null
    } finally {
      setBusy(false)
    }
  }

  async function confirmMove() {
    if (!editing || busy || !source || !target) return
    if (source.itemNos.length === 0 || source.binCode === target) return

    const chosen = source.itemNos.map((itemNo) => ({
      itemNo,
      fromBinCode: source.binCode,
      toBinCode: target,
    }))
    const returned =
      mode === 'swap'
        ? targetItems
            .filter((entry) => !source.itemNos.includes(entry.itemNo))
            .map((entry) => ({
              itemNo: entry.itemNo,
              fromBinCode: target,
              toBinCode: source.binCode,
            }))
        : []
    const moves = [...returned, ...chosen]

    if (!(await send(moves))) return
    setLastMove({
      id: Date.now(),
      fromBinCode: source.binCode,
      toBinCode: target,
      mode,
      itemCount: chosen.length,
      movedKeys: moves.map((move) => changeKey(move.itemNo, move.toBinCode)),
    })
    cancel()
  }

  async function revertChange(change: PlacementChange) {
    if (!canEdit || busy) return
    if (
      await send([
        {
          itemNo: change.itemNo,
          fromBinCode: change.toBinCode,
          toBinCode: change.fromBinCode,
          originBinCode: change.fromBinCode,
        },
      ])
    ) {
      setLastMove(null)
      cancel()
    }
  }

  async function undoLast() {
    if (!canEdit || busy || !detail) return
    setBusy(true)
    try {
      const undone = await undoMove(detail.scenario.id)
      setDetailState({ id: detail.scenario.id, detail: undone })
      setLastMove(null)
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
    canEdit,
    editing,
    source,
    target,
    mode,
    lastMove,
    error,
    busy,
    create,
    rename,
    remove,
    select,
    setEditing,
    clickBin,
    pickItem,
    toggleItem,
    toggleAllItems,
    setMode: setModeChoice,
    cancel,
    confirmMove,
    revertChange,
    undoLast,
    refresh,
  }
}
