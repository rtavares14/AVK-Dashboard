import { findCurrentLayout } from '../datalayer/layoutStore.ts'
import { latestStockSnapshot } from '../datalayer/stockStore.ts'
import { binType, type BinType } from './binService.ts'
import {
  planDayRoutes,
  relocationKey,
  type Relocations,
} from './pickRouteService.ts'
import {
  appendMoves,
  BASELINE_NAME,
  copyMoves,
  createScenarioRow,
  deleteScenarioRow,
  findBaselineScenario,
  findScenario,
  findScenarioByName,
  listMoves,
  listScenarios,
  removeLastGroup,
  renameScenarioRow,
  type ScenarioMoveRow,
} from '../datalayer/scenarioStore.ts'

export const SCENARIO_NAME_MAX_LENGTH = 20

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
  groupId: number
  itemNo: string
  fromBinCode: string
  toBinCode: string
  applied: boolean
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
  types: Record<string, BinType>
}

interface Token {
  itemNo: string
  binCode: string
  valueClass: string | null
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

type Move = Pick<ScenarioMoveRow, 'itemNo' | 'fromBinCode' | 'toBinCode'> & {
  originBinCode?: string | null
}

type PlacedToken = Token & { originBinCode: string }

function applyMove(state: PlacedToken[], move: Move): boolean {
  let applied = false
  for (const token of state) {
    if (
      token.binCode === move.fromBinCode &&
      token.itemNo === move.itemNo &&
      (!move.originBinCode || token.originBinCode === move.originBinCode)
    ) {
      token.binCode = move.toBinCode
      applied = true
    }
  }
  return applied
}

function applyMoves(tokens: Token[], moves: Move[]) {
  const state: PlacedToken[] = tokens.map((token) => ({
    ...token,
    originBinCode: token.binCode,
  }))
  const applied = moves.map((move) => applyMove(state, move))
  return { state, applied }
}

function netChanges(baseline: Token[], placement: Token[]): PlacementChange[] {
  return placement.flatMap((token, index) =>
    baseline[index].binCode === token.binCode
      ? []
      : [
          {
            itemNo: token.itemNo,
            fromBinCode: baseline[index].binCode,
            toBinCode: token.binCode,
          },
        ],
  )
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
  const { state: placement, applied } = applyMoves(baseline, moves)

  return {
    scenario: toInfo(scenario),
    moves: moves.map((move, index) => ({
      id: move.id,
      groupId: move.groupId,
      itemNo: move.itemNo,
      fromBinCode: move.fromBinCode,
      toBinCode: move.toBinCode,
      applied: applied[index],
    })),
    placement: placement.map(({ binCode, itemNo }) => ({ binCode, itemNo })),
    changes: netChanges(baseline, placement),
    types: binTypesAfterMoves(placement),
  }
}

function binTypesAfterMoves(tokens: Token[]): Record<string, BinType> {
  const classesByBin = new Map<string, (string | null)[]>()
  for (const { binCode, valueClass } of tokens) {
    classesByBin.set(binCode, [
      ...(classesByBin.get(binCode) ?? []),
      valueClass,
    ])
  }
  return Object.fromEntries(
    (findCurrentLayout()?.bins ?? []).map((bin) => [
      bin.code,
      binType(classesByBin.get(bin.code) ?? []),
    ]),
  )
}

export function getScenarioList(): ScenarioInfo[] {
  const layout = findCurrentLayout()
  if (!layout) return []

  return listScenarios(layout.layout.id).map(toInfo)
}

function validName(layoutId: number, input: unknown, renamedId?: number) {
  const name = typeof input === 'string' ? input.trim() : ''
  if (name === '') {
    throw new ScenarioError(400, 'The scenario needs a name.', [
      { path: 'name', message: 'is empty' },
    ])
  }
  if (name.length > SCENARIO_NAME_MAX_LENGTH) {
    throw new ScenarioError(
      400,
      `The scenario name can be at most ${SCENARIO_NAME_MAX_LENGTH} characters.`,
      [{ path: 'name', message: 'is too long' }],
    )
  }
  if (name === BASELINE_NAME) {
    throw new ScenarioError(409, `"${BASELINE_NAME}" is a reserved name.`)
  }
  const existing = findScenarioByName(layoutId, name)
  if (existing && existing.id !== renamedId) {
    throw new ScenarioError(409, `A scenario called "${name}" already exists.`)
  }
  return name
}

export function createScenario(input: {
  name?: unknown
  copyFrom?: unknown
}): ScenarioDetail {
  const layout = findCurrentLayout()
  if (!layout) {
    throw new ScenarioError(400, 'Import a layout before creating a scenario.')
  }

  const name = validName(layout.layout.id, input.name)

  const source = input.copyFrom
  const sourceId =
    source === undefined || source === null || source === ''
      ? findBaselineScenario(layout.layout.id)?.id
      : Number(source)
  const sourceScenario = sourceId === undefined ? null : findScenario(sourceId)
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

export function moveItems(
  scenarioId: number,
  input: { moves?: unknown },
): ScenarioDetail {
  const { scenario, layout } = requireScenario(scenarioId)
  if (scenario.isBaseline) {
    throw new ScenarioError(
      400,
      `"${BASELINE_NAME}" is read-only: create a scenario to move items.`,
    )
  }

  if (!Array.isArray(input.moves) || input.moves.length === 0) {
    throw new ScenarioError(400, 'The request has no moves.', [
      { path: 'moves', message: 'is empty' },
    ])
  }

  const issues: { path: string; message: string }[] = []
  const read = (value: unknown, path: string) => {
    if (typeof value !== 'string' || value.trim() === '') {
      issues.push({ path, message: 'is missing' })
      return ''
    }
    return value.trim()
  }
  const requested = input.moves.map(
    (
      entry: {
        itemNo?: unknown
        fromBinCode?: unknown
        toBinCode?: unknown
        originBinCode?: unknown
      },
      index,
    ) => ({
      itemNo: read(entry.itemNo, `moves.${index}.itemNo`),
      fromBinCode: read(entry.fromBinCode, `moves.${index}.fromBinCode`),
      toBinCode: read(entry.toBinCode, `moves.${index}.toBinCode`),
      ...(entry.originBinCode === undefined || entry.originBinCode === null
        ? {}
        : {
            originBinCode: read(
              entry.originBinCode,
              `moves.${index}.originBinCode`,
            ),
          }),
    }),
  )
  if (issues.length > 0) {
    throw new ScenarioError(400, 'The move is incomplete.', issues)
  }
  const moves = [
    ...new Map(
      requested.map((move) => [
        `${move.itemNo}\u0000${move.fromBinCode}\u0000${move.toBinCode}\u0000${move.originBinCode ?? ''}`,
        move,
      ]),
    ).values(),
  ]

  const binCodes = new Set(layout.bins.map((bin) => bin.code))
  for (const [index, move] of moves.entries()) {
    for (const [path, code] of [
      ['fromBinCode', move.fromBinCode],
      ['toBinCode', move.toBinCode],
    ] as const) {
      if (!binCodes.has(code)) {
        throw new ScenarioError(400, `Bin ${code} is not in the layout.`, [
          { path: `moves.${index}.${path}`, message: `unknown bin ${code}` },
        ])
      }
    }
    if (move.fromBinCode === move.toBinCode) {
      throw new ScenarioError(400, 'An item cannot stay in its own bin.', [
        { path: `moves.${index}.toBinCode`, message: 'equals fromBinCode' },
      ])
    }
  }

  const { state } = applyMoves(latestStockSnapshot(), listMoves(scenario.id))
  for (const [index, move] of moves.entries()) {
    if (!applyMove(state, move)) {
      throw new ScenarioError(
        400,
        move.originBinCode
          ? `Item ${move.itemNo} from bin ${move.originBinCode} is not in bin ${move.fromBinCode}.`
          : `Item ${move.itemNo} is not in bin ${move.fromBinCode}.`,
        [{ path: `moves.${index}.itemNo`, message: 'not in bin' }],
      )
    }
  }

  appendMoves(scenario.id, moves)
  return scenarioDetail(scenario)
}

export function undoMove(scenarioId: number): ScenarioDetail {
  const { scenario } = requireScenario(scenarioId)
  if (scenario.isBaseline) {
    throw new ScenarioError(400, `"${BASELINE_NAME}" cannot be changed.`)
  }
  if (removeLastGroup(scenario.id) === null) {
    throw new ScenarioError(400, 'There is no move to undo.')
  }
  return scenarioDetail(scenario)
}

function requireEditableScenario(scenarioId: number, action: string) {
  const found = requireScenario(scenarioId)
  if (found.scenario.isBaseline) {
    throw new ScenarioError(400, `"${BASELINE_NAME}" cannot be ${action}.`)
  }
  return found
}

export function renameScenario(
  scenarioId: number,
  input: { name?: unknown },
): ScenarioInfo {
  const { scenario, layout } = requireEditableScenario(scenarioId, 'renamed')
  const name = validName(layout.layout.id, input.name, scenario.id)
  renameScenarioRow(scenario.id, name)
  return toInfo({ ...scenario, name })
}

export function deleteScenario(scenarioId: number) {
  const { scenario } = requireEditableScenario(scenarioId, 'deleted')
  deleteScenarioRow(scenario.id)
}

function scenarioRelocations(scenarioId: number): Relocations {
  const baseline = latestStockSnapshot()
  const { state } = applyMoves(baseline, listMoves(scenarioId))
  return new Map(
    netChanges(baseline, state).map((change) => [
      relocationKey(change.itemNo, change.fromBinCode),
      change.toBinCode,
    ]),
  )
}

export function relocationsFor(scenarioId: number): Relocations {
  const { scenario } = requireScenario(scenarioId)
  return scenarioRelocations(scenario.id)
}

export interface PickTimeTotals {
  totalS: number
  driveS: number
  levelS: number
  handlingS: number
  dockS: number
  lengthM: number
}

export interface ScenarioPickingTimes {
  date: string
  orderCount: number
  changedOrderCount: number
  scenario: PickTimeTotals
  baseline: PickTimeTotals
}

const EPSILON_S = 1e-6

function totals(day: ReturnType<typeof planDayRoutes>): PickTimeTotals {
  const sum: PickTimeTotals = {
    totalS: 0,
    driveS: 0,
    levelS: 0,
    handlingS: 0,
    dockS: 0,
    lengthM: 0,
  }
  for (const { pickTime, lengthM } of day.orders) {
    sum.totalS += pickTime.totalS
    sum.driveS += pickTime.driveS
    sum.levelS += pickTime.levelS
    sum.handlingS += pickTime.handlingS
    sum.dockS += pickTime.dockS
    sum.lengthM += lengthM
  }
  return sum
}

export function getScenarioPickingTimes(
  scenarioId: number,
  date: unknown,
): ScenarioPickingTimes {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new ScenarioError(400, 'Give the day as ?date=YYYY-MM-DD.', [
      { path: 'date', message: 'is not YYYY-MM-DD' },
    ])
  }
  const { scenario } = requireScenario(scenarioId)

  const baselineDay = planDayRoutes(date)
  const relocations = scenarioRelocations(scenario.id)
  const scenarioDay =
    relocations.size === 0 ? baselineDay : planDayRoutes(date, relocations)

  const changedOrderCount = scenarioDay.orders.filter(
    (order, index) =>
      Math.abs(
        order.pickTime.totalS - baselineDay.orders[index].pickTime.totalS,
      ) > EPSILON_S,
  ).length

  return {
    date,
    orderCount: scenarioDay.orders.length,
    changedOrderCount,
    scenario: totals(scenarioDay),
    baseline: totals(baselineDay),
  }
}
