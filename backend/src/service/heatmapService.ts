import { findLatestPickDate } from '../datalayer/orderStore.ts'
import { findSettings } from '../datalayer/settingsStore.ts'
import { distance, type Point } from './aisleGraph.ts'
import { planDayRoutes } from './pickRouteService.ts'

// The width of one cell
const CELL_SIZE_M = 1.25

// How many cells away from a route its traffic still shows
const SPREAD_CELLS = 2

// Passes per day from which a cell is medium or high traffic, used while the
// settings have no thresholds
const DEFAULT_LEVELS: TrafficLevels = { mediumFrom: 10, highFrom: 25 }

export type TrafficLevel = 'low' | 'medium' | 'high'

export interface TrafficLevels {
  mediumFrom: number
  highFrom: number
}

export interface HeatmapCell {
  // The corner with the lowest x and y
  x: number
  y: number
  // How many times a forklift drove into this cell
  passes: number
  // The passes of this cell, or of a busier cell nearby, less the further
  // away that cell is
  heat: number
  level: TrafficLevel
}

export interface Heatmap {
  // YYYY-MM-DD, or null when no orders have been imported
  date: string | null
  orderCount: number
  cellSizeM: number
  levels: TrafficLevels
  // Only the cells with heat
  cells: HeatmapCell[]
}

// A cell by its place in the grid: column along x, row along y
interface GridCell {
  column: number
  row: number
}

// The heat map of `date`, or of the last day with orders
export function getDayHeatmap(date?: string): Heatmap {
  const day = date ?? findLatestPickDate()
  const routes = day ? planDayRoutes(day).orders : []
  const levels = trafficLevels()
  return {
    date: day,
    orderCount: routes.length,
    cellSizeM: CELL_SIZE_M,
    levels,
    cells: heatmapCells(
      routes.map((route) => route.path),
      levels,
    ),
  }
}

export function heatmapCells(
  paths: Point[][],
  levels: TrafficLevels,
  cellSizeM = CELL_SIZE_M,
): HeatmapCell[] {
  const passes = countPasses(paths, cellSizeM)
  return spreadHeat(passes.values()).map(({ column, row, heat }) => ({
    x: column * cellSizeM,
    y: row * cellSizeM,
    passes: passes.get(cellKey({ column, row }))?.passes ?? 0,
    heat,
    level: trafficLevel(heat, levels),
  }))
}

function trafficLevels(): TrafficLevels {
  const settings = findSettings()
  return {
    mediumFrom: settings.heatmapMediumFrom ?? DEFAULT_LEVELS.mediumFrom,
    highFrom: settings.heatmapHighFrom ?? DEFAULT_LEVELS.highFrom,
  }
}

function trafficLevel(
  heat: number,
  { mediumFrom, highFrom }: TrafficLevels,
): TrafficLevel {
  if (heat >= highFrom) return 'high'
  if (heat >= mediumFrom) return 'medium'
  return 'low'
}

function countPasses(paths: Point[][], cellSizeM: number) {
  const counts = new Map<string, GridCell & { passes: number }>()
  for (const cell of paths.flatMap((path) => cellsAlong(path, cellSizeM))) {
    const key = cellKey(cell)
    counts.set(key, { ...cell, passes: (counts.get(key)?.passes ?? 0) + 1 })
  }
  return counts
}

// Every cell takes the passes of the busiest cell within SPREAD_CELLS, less
// the further away it is: 2/3 one cell away and 1/3 two cells away. The
// busiest cell wins rather than adding up, so the heat stays in passes per
// day and two quiet aisles side by side do not make the racks between them hot.
function spreadHeat(sources: Iterable<GridCell & { passes: number }>) {
  const cells = new Map<string, GridCell & { heat: number }>()
  for (const source of sources) {
    for (let dx = -SPREAD_CELLS; dx <= SPREAD_CELLS; dx++) {
      for (let dy = -SPREAD_CELLS; dy <= SPREAD_CELLS; dy++) {
        const away = Math.hypot(dx, dy)
        if (away > SPREAD_CELLS) continue
        const cell = {
          column: source.column + dx,
          row: source.row + dy,
          heat: source.passes * (1 - away / (SPREAD_CELLS + 1)),
        }
        const key = cellKey(cell)
        if (cell.heat > (cells.get(key)?.heat ?? 0)) cells.set(key, cell)
      }
    }
  }
  return [...cells.values()]
}

// The cells a path drives through, in order. A cell is listed again each time
// the path comes back into it, so driving up an aisle and back counts twice.
// Each piece of the path is walked in equal steps of at most half a cell, so
// no cell on the way is skipped.
function cellsAlong(path: Point[], cellSizeM: number): GridCell[] {
  const cells: GridCell[] = []
  const visit = ({ x, y }: Point) => {
    const cell = {
      column: Math.floor(x / cellSizeM),
      row: Math.floor(y / cellSizeM),
    }
    const last = cells.at(-1)
    if (last?.column !== cell.column || last?.row !== cell.row) {
      cells.push(cell)
    }
  }

  if (path.length > 0) visit(path[0])
  for (let index = 1; index < path.length; index++) {
    const from = path[index - 1]
    const to = path[index]
    const steps = Math.ceil(distance(from, to) / (cellSizeM / 2))
    const stepX = (to.x - from.x) / steps
    const stepY = (to.y - from.y) / steps
    for (let step = 1; step <= steps; step++) {
      visit({ x: from.x + step * stepX, y: from.y + step * stepY })
    }
  }
  return cells
}

function cellKey({ column, row }: GridCell) {
  return `${column},${row}`
}
