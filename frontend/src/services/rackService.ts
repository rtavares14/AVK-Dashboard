import { apiGet } from './apiClient.ts'

export function getRacks() {
  return apiGet<unknown>('/racks')
}
