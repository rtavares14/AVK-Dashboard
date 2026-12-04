import { apiRequest } from './apiClient.ts'
import type { ProductTypeId } from '../features/ProductTypeFilter.tsx'

// The backend reads the Excel file from the raw request body
export function importBins(file: File): Promise<{
  stockCount: number
  snapshotDate: string
  skipped: { zeroQuantity: number; unknownBin: number; unknownItem: number }
}> {
  return apiRequest(`/bins?filename=${encodeURIComponent(file.name)}`, {
    method: 'POST',
    body: file,
  })
}

// How many bins hold each product type, in the latest stock snapshot
export function getBinTypeCounts(): Promise<Record<ProductTypeId, number>> {
  return apiRequest('/bins/types')
}
