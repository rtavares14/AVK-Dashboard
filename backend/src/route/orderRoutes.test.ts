import type { AddressInfo } from 'node:net'
import express from 'express'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { openDatabase, runMigrations } from '../datalayer/database.ts'
import { items, orderLines, orders } from '../datalayer/schema.ts'
import { importLayoutFile } from '../service/layoutService.ts'
import { orderRoutes } from './orderRoutes.ts'

const database = openDatabase(':memory:')
let ordersUrl: string
let stopServer: () => void

beforeAll(() => {
  runMigrations(database)
  importLayoutFile(
    JSON.stringify({
      warehouse: 'TEST',
      name: 'Test hall',
      outline: [
        [0, 0],
        [6, 0],
        [6, 10],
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
          racks: [{ bay: '01', x: 2, z: 1, width: 1.2, depth: 2, levels: 2 }],
        },
      ],
    }),
    null,
  )
  database.insert(items).values({ itemNo: '1001', description: 'Bolt' }).run()
  database
    .insert(orders)
    .values([
      { id: 1, orderNo: 'SO1', pickDate: '2026-11-16' },
      { id: 2, orderNo: 'SO2', pickDate: '2026-11-16' },
      { id: 3, orderNo: 'SO3', pickDate: '2026-11-17' },
    ])
    .run()
  database
    .insert(orderLines)
    .values([
      { orderId: 1, itemNo: '1001', binCode: 'A-01-1-2' },
      { orderId: 1, itemNo: '1001', binCode: null },
      { orderId: 2, itemNo: '1001', binCode: 'OPSLAG' },
      { orderId: 3, itemNo: '1001', binCode: 'A-01-1-1' },
    ])
    .run()

  const server = express().use('/api/orders', orderRoutes).listen(0)
  const { port } = server.address() as AddressInfo
  ordersUrl = `http://localhost:${port}/api/orders`
  stopServer = () => void server.close()
})

afterAll(() => stopServer())

test('serves the route and pick time of every order of the day', async () => {
  const response = await fetch(`${ordersUrl}?date=2026-11-16`)
  expect(response.status).toBe(200)
  const day = await response.json()

  expect(day.orders.map((order: { orderNo: string }) => order.orderNo)).toEqual(
    ['SO1', 'SO2'],
  )
  // SO1: 15 m at 0.93 m/s + level 2 + one bin + dock
  // Plus one unknown location: 180 s drive + 180 s return + 60 s picking
  const so1 = 15 / 0.93 + 6 + 15 + 45 + 180 + 180 + 60

  expect(day.orders[0].lengthM).toBeCloseTo(15)

  expect(
    day.orders[0].stops.map((stop: { binCode: string }) => stop.binCode),
  ).toEqual(['A-01-1-2'])

  expect(day.orders[0].path.length).toBeGreaterThan(0)
  expect(day.orders[0].pickTime.totalS).toBeCloseTo(so1)

  // SO2 only has a bin the layout does not have.
  // One unknown location: 180 s drive + 180 s return + 60 s picking.
  expect(day.orders[1].pickTime.totalS).toBe(420)
  expect(day.orders[1].unknownBinCodes).toEqual(['OPSLAG'])

  const so2 = 420
  expect(day.totalS).toBeCloseTo(so1 + so2)
})

test('answers 400 without a valid date', async () => {
  expect((await fetch(ordersUrl)).status).toBe(400)
  expect((await fetch(`${ordersUrl}?date=16-11`)).status).toBe(400)
})
