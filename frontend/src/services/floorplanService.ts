import { apiGet } from './apiClient.ts'
import type { LayoutFile } from '../scene/floorPlan.ts'

export function getFloorPlan() {
  return apiGet<LayoutFile>('/warehouse/floor-plan')
}
