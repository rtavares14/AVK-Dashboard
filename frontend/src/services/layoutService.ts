import { ApiError, apiGet, apiRequest } from './apiClient.ts'

// Layout file as the backend sends it, mirrors backend/src/model/warehouseLayout.ts
// Metres, top-down x/z (three.js is y-up)
type Point = [number, number]

/** A footprint rectangle: x/z is the min corner, width runs along x, depth along z. */
export interface Rect {
  x: number
  z: number
  width: number
  depth: number
}

export interface LayoutFile {
  name: string
  outline: Point[]
  unloading: { x: number; z: number }
  /** Racks are listed in numbering order: the first one is bay 01. */
  rows: {
    id: string
    racks: (Rect & {
      bay: string
      levels: number
      /** Overrides the position count worked out from the depth. */
      positions?: number
    })[]
  }[]
}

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
