import { apiRequest } from './apiClient.ts'

// The backend reads the Excel file from the raw request body
export function importItems(file: File): Promise<{ itemCount: number }> {
  return apiRequest(`/items?filename=${encodeURIComponent(file.name)}`, {
    method: 'POST',
    body: file,
  })
}
