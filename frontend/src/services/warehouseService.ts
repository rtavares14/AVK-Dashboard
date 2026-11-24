import { apiGet } from './apiClient.ts'

export interface WarehouseOverview {
  warehouse: string
  racks: number
}

export function getWarehouseOverview() {
  return apiGet<WarehouseOverview>('/warehouse')
}
