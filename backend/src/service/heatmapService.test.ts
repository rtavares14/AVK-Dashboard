import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, test } from 'vitest'
import { openDatabase, runMigrations } from '../datalayer/database.ts'
import { items, orderLines, orders, settings } from '../datalayer/schema.ts'
import type { WarehouseLayout } from '../model/warehouseLayout.ts'
import type { Point } from './aisleGraph.ts'
import { getDayHeatmap, heatmapCells } from './heatmapService.ts'
import { importLayoutFile } from './layoutService.ts'

// Cells of 2 m; medium traffic from 2 passes, high from 4
const CELL_SIZE_M = 2
const LEVELS = { mediumFrom: 2, highFrom: 4 }

// Up column 0 from row 0 to row 3 and back down
const upAndBack: Point[] = [
  { x: 1, y: 1 },
  { x: 1, y: 7 },
  { x: 1, y: 1 },
]

// A path that stays in the cell at column 0, row 0
const standStill: Point[] = [{ x: 1, y: 1 }]

function cellsOf(paths: Point[][]) {
  return heatmapCells(paths, LEVELS, CELL_SIZE_M)
}

function cellAt(paths: Point[][], column: number, row: number) {
  return cellsOf(paths).find(
    (cell) => cell.x === column * CELL_SIZE_M && cell.y === row * CELL_SIZE_M,
  )
}

test('counts a pass each time a path drives into a cell', () => {
  // Out of row 0 and back into it, through rows 1 and 2 both ways, and
  // turning in row 3
  expect(
    [0, 1, 2, 3].map((row) => cellAt([upAndBack], 0, row)?.passes),
  ).toEqual([2, 2, 2, 1])
})

test('adds up the passes of all paths', () => {
  expect(cellAt([upAndBack, upAndBack], 0, 1)?.passes).toBe(4)
})

test('spreads the passes over the cells around, less further away', () => {
  const threePasses = [standStill, standStill, standStill]
  expect(cellAt(threePasses, 0, 0)?.heat).toBe(3)
  // 2/3 one cell away, 1/3 two cells away
  expect(cellAt(threePasses, 1, 0)?.heat).toBeCloseTo(2)
  expect(cellAt(threePasses, 0, -2)?.heat).toBeCloseTo(1)
  // Without passes of their own
  expect(cellAt(threePasses, 1, 0)?.passes).toBe(0)
  // Diagonally, by the distance between the cell centres
  expect(cellAt(threePasses, 1, 1)?.heat).toBeCloseTo(3 - Math.SQRT2)
  // More than 2 cells away
  expect(cellAt(threePasses, 2, 1)).toBeUndefined()
  expect(cellsOf(threePasses)).toHaveLength(13)
})

test('takes the heat of the busiest cell nearby instead of adding up', () => {
  const fourAtRowZero = [standStill, standStill, standStill, standStill]
  const fourAtRowTwo = fourAtRowZero.map(() => [{ x: 1, y: 5 }])
  // Row 1 lies between them: 2/3 of 4 from both sides, not twice that
  expect(cellAt([...fourAtRowZero, ...fourAtRowTwo], 0, 1)?.heat).toBeCloseTo(
    8 / 3,
  )
  // A cell with 1 pass next to one with 4 takes 2/3 of the 4
  const fourAtRowOne = fourAtRowZero.map(() => [{ x: 1, y: 3 }])
  expect(cellAt([standStill, ...fourAtRowOne], 0, 0)?.heat).toBeCloseTo(8 / 3)
})

test('gives every cell a level from its heat', () => {
  expect(cellAt([upAndBack], 0, 1)?.level).toBe('medium')
  expect(cellAt([upAndBack, upAndBack], 0, 1)?.level).toBe('high')
  // 2 cells away from the path: 1/3 of 2 passes
  expect(cellAt([upAndBack], 2, 1)?.level).toBe('low')
})

test('is empty without paths', () => {
  expect(cellsOf([])).toEqual([])
})

describe('getDayHeatmap', () => {
  const database = openDatabase(':memory:')

  function setLevels(mediumFrom: number | null, highFrom: number | null) {
    database
      .update(settings)
      .set({ heatmapMediumFrom: mediumFrom, heatmapHighFrom: highFrom })
      .where(eq(settings.id, 1))
      .run()
  }

  // One rack of three positions along one aisle, with the dock at its end
  const layout: WarehouseLayout = {
    warehouse: 'TEST',
    name: 'Test hall',
    outline: [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
    ],
    unloading: { x: 4, z: 9 },
    aisles: [
      {
        id: 'A',
        path: [
          [4, 1],
          [4, 9],
        ],
      },
    ],
    rows: [
      {
        id: 'A',
        racks: [{ bay: '01', x: 2, z: 1, width: 1.2, depth: 2.7, levels: 1 }],
      },
    ],
  }

  beforeAll(() => {
    runMigrations(database)
    importLayoutFile(JSON.stringify(layout), null)
    database.insert(items).values({ itemNo: '1001' }).run()
    database
      .insert(orders)
      .values([
        { id: 1, orderNo: 'SO1', pickDate: '2026-11-16' },
        { id: 2, orderNo: 'SO2', pickDate: '2026-11-17' },
        { id: 3, orderNo: 'SO3', pickDate: '2026-11-17' },
      ])
      .run()
    database
      .insert(orderLines)
      .values([
        { orderId: 1, itemNo: '1001', binCode: 'A-01-1-1' },
        { orderId: 2, itemNo: '1001', binCode: 'A-01-3-1' },
        { orderId: 3, itemNo: '1001', binCode: 'A-01-1-1' },
      ])
      .run()
  })

  test('shows the last day with orders when no date is given', () => {
    const heatmap = getDayHeatmap()
    expect(heatmap.date).toBe('2026-11-17')
    expect(heatmap.orderCount).toBe(2)
    expect(heatmap.cellSizeM).toBe(1.25)
    expect(heatmap.cells.some((cell) => cell.passes > 0)).toBe(true)
  })

  test('shows the day it is given', () => {
    expect(getDayHeatmap('2026-11-16').orderCount).toBe(1)
  })

  test('is empty on a day without orders', () => {
    const heatmap = getDayHeatmap('2026-12-01')
    expect(heatmap.orderCount).toBe(0)
    expect(heatmap.cells).toEqual([])
  })

  test('takes the thresholds from the settings, if they are set', () => {
    expect(getDayHeatmap().levels).toEqual({ mediumFrom: 10, highFrom: 25 })

    setLevels(3, 6)
    expect(getDayHeatmap().levels).toEqual({ mediumFrom: 3, highFrom: 6 })
    setLevels(null, null)
  })
})
