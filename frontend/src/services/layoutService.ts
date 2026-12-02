import type { LayoutFile } from '../scene/floorPlan.ts'
import { ApiError, apiGet, apiRequest } from './apiClient.ts'

// Returns null when no layout has been imported yet
export async function getLayout(): Promise<LayoutFile | null> {
  try {
    return await apiGet<LayoutFile>('/layouts')
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null
    throw e
  }
}

export async function importLayout(file: File): Promise<void> {
  // The backend expects the file as plain text
  await apiRequest(`/layouts?filename=${encodeURIComponent(file.name)}`, {
    method: 'POST',
    body: await file.text(),
  })
}
