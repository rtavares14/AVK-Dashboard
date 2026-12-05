import { apiGet, apiRequest } from './apiClient.ts'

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

export interface BinStock {
  binCode: string
  itemNo: string
  quantity: number | null
  valueClass: string | null
}

// The latest imported snapshot; snapshotDate is null when none is imported yet
export function getBinStock(): Promise<{
  snapshotDate: string | null
  stock: BinStock[]
}> {
  return apiGet('/bins/stock')
}
