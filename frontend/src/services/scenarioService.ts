import { apiDelete, apiGet, apiPatch, apiPost } from './apiClient.ts'
import type { BinTypes } from '../features/ProductTypeFilter.tsx'

export interface ScenarioInfo {
  id: number
  name: string
  isBaseline: boolean
}

export interface ScenarioMove {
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
  moves: ScenarioMove[]
  placement: PlacementEntry[]
  changes: PlacementChange[]
  types: BinTypes
}

// Seconds and metres of all orders of one day added up
export interface PickTimeTotals {
  totalS: number
  driveS: number
  levelS: number
  handlingS: number
  dockS: number
  lengthM: number
}

// The picking time of one day in a scenario and in "Current setup"
export interface ScenarioPickingTimes {
  date: string
  orderCount: number
  changedOrderCount: number
  scenario: PickTimeTotals
  baseline: PickTimeTotals
}

export function getScenarios(): Promise<{ scenarios: ScenarioInfo[] }> {
  return apiGet('/scenarios')
}

export function createScenario(
  name: string,
  copyFrom?: number,
): Promise<ScenarioDetail> {
  return apiPost(
    '/scenarios',
    copyFrom === undefined ? { name } : { name, copyFrom },
  )
}

export function getScenario(id: number): Promise<ScenarioDetail> {
  return apiGet(`/scenarios/${id}`)
}

export function renameScenario(
  id: number,
  name: string,
): Promise<ScenarioInfo> {
  return apiPatch(`/scenarios/${id}`, { name })
}

export function deleteScenario(id: number): Promise<void> {
  return apiDelete(`/scenarios/${id}`)
}

export function moveItems(
  scenarioId: number,
  moves: {
    itemNo: string
    fromBinCode: string
    toBinCode: string
    originBinCode?: string
  }[],
): Promise<ScenarioDetail> {
  return apiPost(`/scenarios/${scenarioId}/moves`, { moves })
}

export function undoMove(scenarioId: number): Promise<ScenarioDetail> {
  return apiPost(`/scenarios/${scenarioId}/undo`, {})
}

// date is YYYY-MM-DD
export function getPickingTimes(
  scenarioId: number,
  date: string,
): Promise<ScenarioPickingTimes> {
  return apiGet(
    `/scenarios/${scenarioId}/picking-times?date=${encodeURIComponent(date)}`,
  )
}
