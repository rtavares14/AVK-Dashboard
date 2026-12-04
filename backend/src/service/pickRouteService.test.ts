import { beforeAll, expect, test } from 'vitest'
import { openDatabase, runMigrations } from '../datalayer/database.ts'
import { items, orderLines, orders } from '../datalayer/schema.ts'
import type { WarehouseLayout } from '../model/warehouseLayout.ts'
import { importLayoutFile } from './layoutService.ts'
import { byBinCode, planOrderRoute } from './pickRouteService.ts'

const database = openDatabase(':memory:')

// Two pick aisles joined by one cross aisle at the dock end, so the forklift
// cannot cut through the racks between them
const testLayout: WarehouseLayout = {
  warehouse: 'TEST',
  name: 'Test hall',
  outline: [
    [0, 0],
    [12, 0],
    [12, 10],
    [0, 10],
  ],
  unloading: { x: 10, z: 9 },
  aisles: [
    {
      id: 'A',
      path: [
        [4, 1],
        [4, 9],
      ],
    },
    {
      id: 'B',
      path: [
        [8, 1],
        [8, 9],
      ],
    },
    {
      id: 'cross',
      path: [
        [4, 9],
        [8, 9],
      ],
    },
  ],
  rows: [
    {
      id: 'A',
      racks: [
        {
          bay: '01',
          x: 2,
          z: 1,
          width: 1.2,
          depth: 2.7,
          levels: 2,
          positions: 3,
        },
      ],
    },
    {
      id: 'B',
      racks: [
        {
          bay: '01',
          x: 6,
          z: 1,
          width: 1.2,
          depth: 1.8,
          levels: 2,
          positions: 2,
        },
      ],
    },
  ],
}

beforeAll(() => {
  runMigrations(database)
  importLayoutFile(JSON.stringify(testLayout), null)
  database.insert(items).values({ itemNo: '1001' }).run()
  database.insert(orders).values({ id: 1, orderNo: 'SO1' }).run()
  database
    .insert(orderLines)
    .values(
      ['B-01-1-1', 'A-01-2-1', 'A-01-1-2', 'A-01-1-2', null, 'SHIP'].map(
        (binCode) => ({ orderId: 1, itemNo: '1001', binCode }),
      ),
    )
    .run()
})

const rounded = (points: { x: number; y: number }[]) =>
  points.map(({ x, y }) => [Number(x.toFixed(2)), Number(y.toFixed(2))])

test('visits each bin once, in bin code order, along the aisles', () => {
  const route = planOrderRoute(1)

  expect(route.stops.map((stop) => stop.binCode)).toEqual([
    'A-01-1-2',
    'A-01-2-1',
    'B-01-1-1',
  ])
  expect(route.unknownBinCodes).toEqual(['SHIP'])
  expect(rounded(route.path)).toEqual([
    [10, 9],
    [8, 9],
    [4, 9],
    [4, 2.35],
    [4, 1.45],
    [4, 2.35],
    [4, 9],
    [8, 9],
    [8, 1.45],
    [8, 9],
    [10, 9],
  ])
  expect(route.lengthM).toBeCloseTo(42.2)
})

test('uses the strategy it is given', () => {
  const route = planOrderRoute(1, (stops) => byBinCode(stops).toReversed())

  expect(route.stops.map((stop) => stop.binCode)).toEqual([
    'B-01-1-1',
    'A-01-2-1',
    'A-01-1-2',
  ])
})

test('an order without known bins has no route', () => {
  database.insert(orders).values({ id: 2, orderNo: 'SO2' }).run()
  expect(planOrderRoute(2)).toEqual({
    stops: [],
    path: [],
    lengthM: 0,
    unknownBinCodes: [],
  })
})
