import { apiGet } from './apiClient.ts'

export function getOrderDays(): Promise<{ days: string[] }> {
  return apiGet('/orders/days')
}
