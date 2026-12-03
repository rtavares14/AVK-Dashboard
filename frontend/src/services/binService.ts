import { apiRequest } from './apiClient.ts'

// The backend reads the Excel file from the raw request body
export function importBins(
  file: File,
): Promise<{ stockCount: number; snapshotDate: string }> {
  return apiRequest(`/bins?filename=${encodeURIComponent(file.name)}`, {
    method: 'POST',
    body: file,
  })
}
