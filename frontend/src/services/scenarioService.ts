import { apiGet, apiPost } from './apiClient.ts'

export interface ScenarioInfo {
  id: number
  name: string
  isBaseline: boolean
}

export interface ScenarioMove {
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
  moves: ScenarioMove[]
  placement: PlacementEntry[]
  changes: PlacementChange[]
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

export function moveItem(
  scenarioId: number,
  move: {
    itemNo: string
    fromBinCode: string
    toBinCode: string
    swappedItemNo?: string
  },
): Promise<ScenarioDetail> {
  return apiPost(`/scenarios/${scenarioId}/moves`, move)
}

export function undoMove(scenarioId: number): Promise<ScenarioDetail> {
  return apiPost(`/scenarios/${scenarioId}/undo`, {})
}
