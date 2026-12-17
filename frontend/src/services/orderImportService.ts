import { apiGet, apiRequest } from './apiClient.ts'

export interface OrderImportResponse {
  orderCount: number
  rowsImported: number
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isOrderImportResponse(value: unknown): value is OrderImportResponse {
  return (
    isRecord(value) &&
    typeof value.orderCount === 'number' &&
    typeof value.rowsImported === 'number'
  )
}

export async function importOrders(file: File): Promise<OrderImportResponse> {
  const result: unknown = await apiRequest<unknown>(
    `/orders?filename=${encodeURIComponent(file.name)}`,
    {
      method: 'POST',
      headers: {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      },
      body: file,
    },
  )

  if (!isOrderImportResponse(result)) {
    throw new Error('The backend returned an invalid order import response.')
  }

  return result
}

// Days that have imported orders, newest first, as YYYY-MM-DD
export function getOrderDays(): Promise<{ days: string[] }> {
  return apiGet('/orders/days')
}
