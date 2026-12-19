import { apiGet } from './apiClient.ts'

// Mirrors backend/src/service/heatmapService.ts
// Metres, top-down; y is the layout z
export type TrafficLevel = 'low' | 'medium' | 'high'

export interface Heatmap {
  // YYYY-MM-DD, or null when no orders have been imported
  date: string | null
  orderCount: number
  cellSizeM: number
  // Passes per day from which a cell is medium or high traffic
  levels: { mediumFrom: number; highFrom: number }
  // Only the cells with heat
  cells: {
    // The corner with the lowest x and y
    x: number
    y: number
    // How many times a forklift drove into the cell
    passes: number
    // The passes of the cell, or of a busier cell nearby, less the further
    // away that cell is
    heat: number
    level: TrafficLevel
  }[]
}

// The forklift traffic of a day (YYYY-MM-DD)
export function getHeatmap(
  date: string,
  scenarioId: number | null,
): Promise<Heatmap> {
  const scenario = scenarioId === null ? '' : `&scenario=${scenarioId}`
  return apiGet<Heatmap>(`/heatmap?date=${date}${scenario}`)
}
