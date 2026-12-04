import { apiRequest } from './apiClient.ts'

export interface OrderImportResponse {
  success: boolean
  message: string
  pickDates?: string[]
  rowsImported?: number
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isOrderImportResponse(value: unknown): value is OrderImportResponse {
  return (
    isRecord(value) &&
    typeof value.success === 'boolean' &&
    typeof value.message === 'string' &&
    (value.pickDates === undefined ||
      (Array.isArray(value.pickDates) &&
        value.pickDates.every((date) => typeof date === 'string'))) &&
    (value.rowsImported === undefined || typeof value.rowsImported === 'number')
  )
}

export async function importOrders(
  files: File[],
): Promise<OrderImportResponse> {
  const formData = new FormData()

  files.forEach((file) => {
    formData.append('files', file)
  })

  const result: unknown = await apiRequest<unknown>('/import/upload', {
    method: 'POST',
    body: formData,
  })

  if (!isOrderImportResponse(result)) {
    throw new Error('The backend returned an invalid upload response.')
  }

  if (!result.success) {
    throw new Error(result.message || 'Failed to upload Excel files.')
  }

  return result
}
