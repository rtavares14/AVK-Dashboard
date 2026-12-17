import { apiRequest } from './apiClient.ts'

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

// `date` puts every order on that day instead of its Registering Date
export async function importOrders(
  file: File,
  date?: string,
): Promise<OrderImportResponse> {
  const day = date ? `&date=${date}` : ''
  const result: unknown = await apiRequest<unknown>(
    `/orders?filename=${encodeURIComponent(file.name)}${day}`,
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
