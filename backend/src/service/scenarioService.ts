import { findCurrentLayout } from '../datalayer/layoutStore.ts'
import { latestStockSnapshot } from '../datalayer/stockStore.ts'
import {
  appendMove,
  BASELINE_NAME,
  copyMoves,
  createScenarioRow,
  ensureBaselineScenario,
  findScenario,
  findScenarioByName,
  listMoves,
  listScenarios,
  removeLastMove,
  type ScenarioMoveRow,
} from '../datalayer/scenarioStore.ts'

export class ScenarioError extends Error {
  readonly status: number
  readonly issues: { path: string; message: string }[]

  constructor(
    status: number,
    message: string,
    issues: { path: string; message: string }[] = [],
  ) {
    super(message)
    this.status = status
    this.issues = issues
  }
}

export interface ScenarioInfo {
  id: number
  name: string
  isBaseline: boolean
}

export interface ScenarioMoveInfo {
  id: number
  itemNo: string
  fromBinCode: string
  toBinCode: string
  swappedItemNo: string | null
}

export interface PlacementEntry {
  binCode: string
  itemNo: string
}

export interface PlacementChange {
  itemNo: string
  fromBinCode: string
  toBinCode: string
}

export interface ScenarioDetail {
  scenario: ScenarioInfo
  moves: ScenarioMoveInfo[]
  placement: PlacementEntry[]
  changes: PlacementChange[]
}

interface Token {
  itemNo: string
  binCode: string
}

function toInfo(row: {
  id: number
  name: string | null
  isBaseline: boolean | null
}): ScenarioInfo {
  return {
    id: row.id,
    name: row.name ?? '',
    isBaseline: row.isBaseline === true,
  }
}

function applyMoves(tokens: Token[], moves: ScenarioMoveRow[]): Token[] {
  const state = tokens.map((token) => ({ ...token }))
  for (const move of moves) {
    const swapped =
      state.find(
        (token) =>
          token.binCode === move.toBinCode &&
          (move.swappedItemNo === null
            ? true
            : token.itemNo === move.swappedItemNo),
      ) ?? null
    for (const token of state) {
      if (token.binCode === move.fromBinCode && token.itemNo === move.itemNo) {
        token.binCode = move.toBinCode
      }
    }
    if (swapped) swapped.binCode = move.fromBinCode
  }
  return state
}

function requireScenario(scenarioId: number) {
  if (!Number.isInteger(scenarioId)) {
    throw new ScenarioError(404, 'There is no such scenario.')
  }
  const scenario = findScenario(scenarioId)
  const layout = findCurrentLayout()
  if (!scenario || !layout || scenario.layoutId !== layout.layout.id) {
    throw new ScenarioError(404, `There is no scenario ${scenarioId}.`)
  }
  return { scenario, layout }
}

function scenarioDetail(
  scenario: NonNullable<ReturnType<typeof findScenario>>,
): ScenarioDetail {
  const moves = listMoves(scenario.id)
  const baseline = latestStockSnapshot()
  const placement = applyMoves(baseline, moves)

  const changes: PlacementChange[] = []
  placement.forEach((token, index) => {
    if (baseline[index].binCode === token.binCode) return
    changes.push({
      itemNo: token.itemNo,
      fromBinCode: baseline[index].binCode,
      toBinCode: token.binCode,
    })
  })

  return {
    scenario: toInfo(scenario),
    moves: moves.map((move) => ({
      id: move.id,
      itemNo: move.itemNo,
      fromBinCode: move.fromBinCode,
      toBinCode: move.toBinCode,
      swappedItemNo: move.swappedItemNo,
    })),
    placement,
    changes,
  }
}

export function getScenarioList(): ScenarioInfo[] {
  const layout = findCurrentLayout()
  if (!layout) return []

  ensureBaselineScenario(layout.layout.id)
  return listScenarios(layout.layout.id).map(toInfo)
}

export function createScenario(input: {
  name?: unknown
  copyFrom?: unknown
}): ScenarioDetail {
  const layout = findCurrentLayout()
  if (!layout) {
    throw new ScenarioError(400, 'Import a layout before creating a scenario.')
  }

  const name = typeof input.name === 'string' ? input.name.trim() : ''
  if (name === '') {
    throw new ScenarioError(400, 'The scenario needs a name.', [
      { path: 'name', message: 'is empty' },
    ])
  }
  if (name === BASELINE_NAME) {
    throw new ScenarioError(409, `"${BASELINE_NAME}" is a reserved name.`)
  }
  if (findScenarioByName(name)) {
    throw new ScenarioError(409, `A scenario called "${name}" already exists.`)
  }

  const source = input.copyFrom
  const sourceId =
    source === undefined || source === null || source === ''
      ? ensureBaselineScenario(layout.layout.id).id
      : Number(source)
  const sourceScenario = findScenario(sourceId)
  if (!sourceScenario || sourceScenario.layoutId !== layout.layout.id) {
    throw new ScenarioError(404, 'There is no scenario to copy from.')
  }

  const created = createScenarioRow({
    layoutId: layout.layout.id,
    name,
    isBaseline: false,
  })
  copyMoves(sourceScenario.id, created.id)
  return scenarioDetail(created)
}

export function getScenario(scenarioId: number): ScenarioDetail {
  const { scenario } = requireScenario(scenarioId)
  return scenarioDetail(scenario)
}

export function moveItem(
  scenarioId: number,
  input: {
    itemNo?: unknown
    fromBinCode?: unknown
    toBinCode?: unknown
    swappedItemNo?: unknown
  },
): ScenarioDetail {
  const { scenario, layout } = requireScenario(scenarioId)
  if (scenario.isBaseline) {
    throw new ScenarioError(
      400,
      `"${BASELINE_NAME}" is read-only: create a scenario to move items.`,
    )
  }

  const issues: { path: string; message: string }[] = []
  const read = (value: unknown, path: string) => {
    if (typeof value !== 'string' || value.trim() === '') {
      issues.push({ path, message: 'is missing' })
      return ''
    }
    return value.trim()
  }
  const itemNo = read(input.itemNo, 'itemNo')
  const fromBinCode = read(input.fromBinCode, 'fromBinCode')
  const toBinCode = read(input.toBinCode, 'toBinCode')
  if (issues.length > 0) {
    throw new ScenarioError(400, 'The move is incomplete.', issues)
  }

  const binCodes = new Set(layout.bins.map((bin) => bin.code))
  for (const [path, code] of [
    ['fromBinCode', fromBinCode],
    ['toBinCode', toBinCode],
  ] as const) {
    if (!binCodes.has(code)) {
      throw new ScenarioError(400, `Bin ${code} is not in the layout.`, [
        { path, message: `unknown bin ${code}` },
      ])
    }
  }
  if (fromBinCode === toBinCode) {
    throw new ScenarioError(400, 'The item is already in the target bin.', [
      { path: 'toBinCode', message: 'equals fromBinCode' },
    ])
  }

  const placement = applyMoves(latestStockSnapshot(), listMoves(scenario.id))
  if (
    !placement.some(
      (token) => token.itemNo === itemNo && token.binCode === fromBinCode,
    )
  ) {
    throw new ScenarioError(400, `Item ${itemNo} is not in bin ${fromBinCode}.`)
  }

  const swappedItemNo =
    typeof input.swappedItemNo === 'string' && input.swappedItemNo.trim() !== ''
      ? input.swappedItemNo.trim()
      : null
  if (
    swappedItemNo !== null &&
    !placement.some(
      (token) => token.itemNo === swappedItemNo && token.binCode === toBinCode,
    )
  ) {
    throw new ScenarioError(
      400,
      `Item ${swappedItemNo} is not in bin ${toBinCode}.`,
    )
  }

  appendMove({
    scenarioId: scenario.id,
    itemNo,
    fromBinCode,
    toBinCode,
    swappedItemNo,
  })
  const { scenario: refreshed } = requireScenario(scenario.id)
  return scenarioDetail(refreshed)
}

export function undoMove(scenarioId: number): ScenarioDetail {
  const { scenario } = requireScenario(scenarioId)
  if (scenario.isBaseline) {
    throw new ScenarioError(400, `"${BASELINE_NAME}" cannot be changed.`)
  }
  if (!removeLastMove(scenario.id)) {
    throw new ScenarioError(400, 'There is no move to undo.')
  }
  const refreshed = requireScenario(scenario.id)
  return scenarioDetail(refreshed.scenario)
}
