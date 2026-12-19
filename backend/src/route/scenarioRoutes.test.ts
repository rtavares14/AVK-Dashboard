import type { AddressInfo } from 'node:net'
import express from 'express'
import { and, eq, max } from 'drizzle-orm'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { openDatabase, runMigrations } from '../datalayer/database.ts'
import {
  items,
  orderLines,
  orders,
  scenarioMoves,
  stock,
} from '../datalayer/schema.ts'
import type { WarehouseLayout } from '../model/warehouseLayout.ts'
import type {
  ScenarioDetail,
  ScenarioPickingTimes,
} from '../service/scenarioService.ts'
import { heatmapRoutes } from './heatmapRoute.ts'
import { layoutRoutes } from './layoutRoutes.ts'
import { orderRoutes } from './orderRoutes.ts'
import { scenarioRoutes } from './scenarioRoutes.ts'

const database = openDatabase(':memory:')
let scenariosUrl: string
let layoutsUrl: string
let ordersUrl: string
let heatmapUrl: string
let stopServer: () => void

const testLayout: WarehouseLayout = {
  warehouse: 'TEST',
  name: 'Test hall',
  outline: [
    [0, 0],
    [20, 0],
    [20, 10],
    [0, 10],
  ],
  unloading: { x: 10, z: 9 },
  aisles: [
    {
      id: 'main',
      path: [
        [4, 1],
        [4, 9],
      ],
    },
  ],
  rows: [
    {
      id: 'A',
      racks: [
        { bay: '01', x: 2, z: 1, width: 1.2, depth: 2.7, levels: 4 },
        { bay: '02', x: 2, z: 4, width: 1.2, depth: 2.7, levels: 4 },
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
          depth: 2.7,
          levels: 3,
          positions: 2,
        },
      ],
    },
  ],
}

const STOCK_DATE = '2026-12-01'

function seedWarehouseData() {
  database
    .insert(items)
    .values([
      { itemNo: 'ITEM1', description: 'First item', valueClass: 'A' },
      { itemNo: 'ITEM2', description: 'Second item', valueClass: 'B' },
      { itemNo: 'ITEM3', description: 'Third item', valueClass: 'C' },
    ])
    .run()
  database
    .insert(stock)
    .values([
      {
        snapshotDate: STOCK_DATE,
        binCode: 'A-01-1-1',
        itemNo: 'ITEM1',
      },
      {
        snapshotDate: STOCK_DATE,
        binCode: 'A-02-1-1',
        itemNo: 'ITEM2',
      },
      {
        snapshotDate: STOCK_DATE,
        binCode: 'B-01-1-1',
        itemNo: 'ITEM3',
      },
    ])
    .run()
}

async function request(
  path: string,
  init?: RequestInit,
): Promise<{ status: number; body: any }> {
  const response = await fetch(`${scenariosUrl}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })
  return { status: response.status, body: await response.json() }
}

function moveBody(
  moves: { itemNo: string; fromBinCode: string; toBinCode: string }[],
) {
  return { method: 'POST', body: JSON.stringify({ moves }) }
}

beforeAll(() => {
  runMigrations(database)
  const server = express()
    .use(express.json())
    .use('/api/layouts', layoutRoutes)
    .use('/api/scenarios', scenarioRoutes)
    .use('/api/orders', orderRoutes)
    .use('/api/heatmap', heatmapRoutes)
    .listen(0)
  const { port } = server.address() as AddressInfo
  scenariosUrl = `http://localhost:${port}/api/scenarios`
  layoutsUrl = `http://localhost:${port}/api/layouts`
  ordersUrl = `http://localhost:${port}/api/orders`
  heatmapUrl = `http://localhost:${port}/api/heatmap`
  stopServer = () => void server.close()
})

afterAll(() => stopServer())

test('has no scenarios before a layout is imported', async () => {
  const { status, body } = await request('/')
  expect(status).toBe(200)
  expect(body).toEqual({ scenarios: [] })
})

test('creates the "Current setup" scenario with the layout import', async () => {
  const layoutResponse = await fetch(layoutsUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify(testLayout),
  })
  expect(layoutResponse.status).toBe(201)

  const { body } = await request('/')
  expect(body.scenarios).toEqual([
    { id: expect.any(Number), name: 'Current setup', isBaseline: true },
  ])
})

test('sees the stock of the baseline', async () => {
  seedWarehouseData()
  const baselineId = (await request('/')).body.scenarios[0].id

  const { status, body } = await request(`/${baselineId}`)
  expect(status).toBe(200)
  const detail: ScenarioDetail = body
  expect(detail.scenario).toEqual({
    id: baselineId,
    name: 'Current setup',
    isBaseline: true,
  })
  expect(detail.moves).toEqual([])
  expect(detail.placement).toEqual([
    {
      binCode: 'A-01-1-1',
      itemNo: 'ITEM1',
    },
    {
      binCode: 'A-02-1-1',
      itemNo: 'ITEM2',
    },
    {
      binCode: 'B-01-1-1',
      itemNo: 'ITEM3',
    },
  ])
  expect(detail.changes).toEqual([])
})

test('rejects moves in "Current setup" and reserved, too long or duplicate names', async () => {
  const baselineId = (await request('/')).body.scenarios[0].id

  expect(
    (await request(`/${baselineId}/moves`, { method: 'POST' })).status,
  ).toBe(400)
  expect((await request('/', { method: 'POST', body: '{}' })).status).toBe(400)
  expect(
    (
      await request('/', {
        method: 'POST',
        body: JSON.stringify({ name: 'Current setup' }),
      })
    ).status,
  ).toBe(409)
  expect(
    (
      await request('/', {
        method: 'POST',
        body: JSON.stringify({ name: 'x'.repeat(21) }),
      })
    ).status,
  ).toBe(400)
  expect(
    (
      await request('/', {
        method: 'POST',
        body: JSON.stringify({ name: `  ${'x'.repeat(20)}  ` }),
      })
    ).status,
  ).toBe(201)
})

test('creates a scenario as a copy of "Current setup"', async () => {
  const { status, body } = await request('/', {
    method: 'POST',
    body: JSON.stringify({ name: 'Plan A' }),
  })
  expect(status).toBe(201)
  expect(body.scenario).toEqual({
    id: expect.any(Number),
    name: 'Plan A',
    isBaseline: false,
  })
  expect(body.moves).toEqual([])
  const baselineId = (await request('/')).body.scenarios[0].id
  expect(body.placement).toEqual(
    (await request(`/${baselineId}`)).body.placement,
  )
})

test('moves an item to an empty bin', async () => {
  const planA = (await request('/')).body.scenarios.find(
    (scenario: { name: string }) => scenario.name === 'Plan A',
  )

  const { status, body } = await request(
    `/${planA.id}/moves`,
    moveBody([
      { itemNo: 'ITEM1', fromBinCode: 'A-01-1-1', toBinCode: 'B-01-2-1' },
    ]),
  )
  expect(status).toBe(201)
  expect(body.moves).toEqual([
    {
      id: expect.any(Number),
      groupId: expect.any(Number),
      itemNo: 'ITEM1',
      fromBinCode: 'A-01-1-1',
      toBinCode: 'B-01-2-1',
      applied: true,
    },
  ])
  expect(body.changes).toEqual([
    {
      itemNo: 'ITEM1',
      fromBinCode: 'A-01-1-1',
      toBinCode: 'B-01-2-1',
    },
  ])
  expect(body.placement).toContainEqual({
    binCode: 'B-01-2-1',
    itemNo: 'ITEM1',
  })
  expect(body.placement).not.toContainEqual({
    binCode: 'A-01-1-1',
    itemNo: 'ITEM1',
  })
  expect(body.types['A-01-1-1']).toBe('empty')
  expect(body.types['B-01-2-1']).toBe('A')
})

test('swaps two items when the request has both moves', async () => {
  const planA = (await request('/')).body.scenarios.find(
    (scenario: { name: string }) => scenario.name === 'Plan A',
  )

  const { status, body } = await request(
    `/${planA.id}/moves`,
    moveBody([
      { itemNo: 'ITEM1', fromBinCode: 'B-01-2-1', toBinCode: 'B-01-1-1' },
      { itemNo: 'ITEM3', fromBinCode: 'B-01-1-1', toBinCode: 'B-01-2-1' },
    ]),
  )
  expect(status).toBe(201)
  expect(body.moves).toHaveLength(3)
  const [first, second] = body.moves.slice(-2)
  expect(first).toMatchObject({
    itemNo: 'ITEM1',
    fromBinCode: 'B-01-2-1',
    toBinCode: 'B-01-1-1',
  })
  expect(second).toMatchObject({
    itemNo: 'ITEM3',
    fromBinCode: 'B-01-1-1',
    toBinCode: 'B-01-2-1',
  })
  expect(first.groupId).toBe(second.groupId)
  expect(body.placement).toEqual(
    expect.arrayContaining([
      {
        binCode: 'B-01-1-1',
        itemNo: 'ITEM1',
      },
      {
        binCode: 'B-01-2-1',
        itemNo: 'ITEM3',
      },
    ]),
  )
  expect(body.types['B-01-1-1']).toBe('A')
  expect(body.types['B-01-2-1']).toBe('C')
})

test('undoes the swap as a whole, then the single move', async () => {
  const planA = (await request('/')).body.scenarios.find(
    (scenario: { name: string }) => scenario.name === 'Plan A',
  )
  const before = (await request(`/${planA.id}`)).body

  const { status, body } = await request(`/${planA.id}/undo`, {
    method: 'POST',
  })
  expect(status).toBe(200)
  expect(body.moves).toEqual(before.moves.slice(0, -2))
  expect(body.placement).toContainEqual({
    binCode: 'B-01-2-1',
    itemNo: 'ITEM1',
  })

  await request(`/${planA.id}/undo`, { method: 'POST' })
  const detail = await request(`/${planA.id}`)
  expect(detail.body.moves).toEqual([])
  expect(detail.body.changes).toEqual([])
  expect(detail.body.placement).toContainEqual({
    binCode: 'A-01-1-1',
    itemNo: 'ITEM1',
  })

  expect((await request(`/${planA.id}/undo`, { method: 'POST' })).status).toBe(
    400,
  )
})

test('copies the moves of another scenario', async () => {
  const planA = (await request('/')).body.scenarios.find(
    (scenario: { name: string }) => scenario.name === 'Plan A',
  )
  await request(
    `/${planA.id}/moves`,
    moveBody([
      { itemNo: 'ITEM1', fromBinCode: 'A-01-1-1', toBinCode: 'A-01-2-1' },
    ]),
  )
  const planADetail = await request(`/${planA.id}`)
  expect(planADetail.body.moves.length).toBe(1)

  const { status, body } = await request('/', {
    method: 'POST',
    body: JSON.stringify({ name: 'Plan B', copyFrom: planA.id }),
  })
  expect(status).toBe(201)
  expect(body.moves).toEqual(
    planADetail.body.moves.map((move: { id: number }) => ({
      ...move,
      id: expect.any(Number),
    })),
  )
})

test('rejects impossible moves and unknown scenarios', async () => {
  const planA = (await request('/')).body.scenarios.find(
    (scenario: { name: string }) => scenario.name === 'Plan A',
  )

  const notThere = await request(
    `/${planA.id}/moves`,
    moveBody([
      { itemNo: 'ITEM2', fromBinCode: 'A-01-1-1', toBinCode: 'B-01-2-1' },
    ]),
  )
  expect(notThere.status).toBe(400)
  expect(notThere.body.message).toContain('not in bin')

  const unknownBin = await request(
    `/${planA.id}/moves`,
    moveBody([
      { itemNo: 'ITEM1', fromBinCode: 'A-01-1-1', toBinCode: 'Z-99-9-9' },
    ]),
  )
  expect(unknownBin.status).toBe(400)

  const sameBin = await request(
    `/${planA.id}/moves`,
    moveBody([
      { itemNo: 'ITEM1', fromBinCode: 'A-01-1-1', toBinCode: 'A-01-1-1' },
    ]),
  )
  expect(sameBin.status).toBe(400)

  expect((await request('/99999')).status).toBe(404)
})

test('rejects the whole request when one move is impossible', async () => {
  const planA = (await request('/')).body.scenarios.find(
    (scenario: { name: string }) => scenario.name === 'Plan A',
  )
  const before = (await request(`/${planA.id}`)).body

  const mixed = await request(
    `/${planA.id}/moves`,
    moveBody([
      { itemNo: 'ITEM1', fromBinCode: 'A-01-2-1', toBinCode: 'B-01-2-1' },
      { itemNo: 'ITEM3', fromBinCode: 'A-02-1-1', toBinCode: 'A-01-1-1' },
    ]),
  )
  expect(mixed.status).toBe(400)
  expect((await request(`/${planA.id}`)).body.moves).toEqual(before.moves)
})

test('moves several items into one bin in a single request', async () => {
  database
    .insert(stock)
    .values([
      {
        snapshotDate: '2026-12-02',
        binCode: 'A-01-1-1',
        itemNo: 'ITEM1',
      },
      {
        snapshotDate: '2026-12-02',
        binCode: 'A-01-1-1',
        itemNo: 'ITEM2',
      },
      {
        snapshotDate: '2026-12-02',
        binCode: 'B-01-1-1',
        itemNo: 'ITEM3',
      },
    ])
    .run()
  const planC = (
    await request('/', {
      method: 'POST',
      body: JSON.stringify({ name: 'Plan C' }),
    })
  ).body

  const { status, body } = await request(
    `/${planC.scenario.id}/moves`,
    moveBody([
      { itemNo: 'ITEM1', fromBinCode: 'A-01-1-1', toBinCode: 'B-01-1-1' },
      { itemNo: 'ITEM2', fromBinCode: 'A-01-1-1', toBinCode: 'B-01-1-1' },
    ]),
  )
  expect(status).toBe(201)
  expect(body.moves).toEqual([
    {
      id: expect.any(Number),
      groupId: expect.any(Number),
      itemNo: 'ITEM1',
      fromBinCode: 'A-01-1-1',
      toBinCode: 'B-01-1-1',
      applied: true,
    },
    {
      id: expect.any(Number),
      groupId: expect.any(Number),
      itemNo: 'ITEM2',
      fromBinCode: 'A-01-1-1',
      toBinCode: 'B-01-1-1',
      applied: true,
    },
  ])
  expect(
    body.placement.filter(
      (entry: { binCode: string }) => entry.binCode === 'B-01-1-1',
    ),
  ).toEqual([
    { binCode: 'B-01-1-1', itemNo: 'ITEM1' },
    { binCode: 'B-01-1-1', itemNo: 'ITEM2' },
    { binCode: 'B-01-1-1', itemNo: 'ITEM3' },
  ])
  expect(body.changes).toEqual([
    { itemNo: 'ITEM1', fromBinCode: 'A-01-1-1', toBinCode: 'B-01-1-1' },
    { itemNo: 'ITEM2', fromBinCode: 'A-01-1-1', toBinCode: 'B-01-1-1' },
  ])
  expect(body.types['B-01-1-1']).toBe('mixed')
  expect(body.types['A-01-1-1']).toBe('empty')

  const undone = await request(`/${planC.scenario.id}/undo`, {
    method: 'POST',
  })
  expect(undone.status).toBe(200)
  expect(undone.body.moves).toEqual([])
  expect(undone.body.placement).toContainEqual({
    binCode: 'A-01-1-1',
    itemNo: 'ITEM1',
  })
})

test('applies the entries of one request in order', async () => {
  const planD = (
    await request('/', {
      method: 'POST',
      body: JSON.stringify({ name: 'Plan D' }),
    })
  ).body

  const { status, body } = await request(
    `/${planD.scenario.id}/moves`,
    moveBody([
      { itemNo: 'ITEM1', fromBinCode: 'A-01-1-1', toBinCode: 'B-01-1-1' },
      { itemNo: 'ITEM1', fromBinCode: 'B-01-1-1', toBinCode: 'B-01-2-1' },
    ]),
  )
  expect(status).toBe(201)
  expect(body.placement).toContainEqual({
    binCode: 'B-01-2-1',
    itemNo: 'ITEM1',
  })
  expect(body.placement).not.toContainEqual({
    binCode: 'B-01-1-1',
    itemNo: 'ITEM1',
  })

  const undone = await request(`/${planD.scenario.id}/undo`, {
    method: 'POST',
  })
  expect(undone.status).toBe(200)
  expect(undone.body.moves).toEqual([])
  expect(undone.body.placement).toContainEqual({
    binCode: 'A-01-1-1',
    itemNo: 'ITEM1',
  })
})

test('shows the net result after a swap is swapped back', async () => {
  const planE = (
    await request('/', {
      method: 'POST',
      body: JSON.stringify({ name: 'Plan E' }),
    })
  ).body

  const swap = (a: string, b: string) =>
    request(
      `/${planE.scenario.id}/moves`,
      moveBody([
        {
          itemNo: a,
          fromBinCode: 'A-01-1-1',
          toBinCode: 'B-01-1-1',
        },
        {
          itemNo: b,
          fromBinCode: 'B-01-1-1',
          toBinCode: 'A-01-1-1',
        },
      ]),
    )

  const first = await swap('ITEM1', 'ITEM3')
  expect(first.status).toBe(201)
  const final = await swap('ITEM2', 'ITEM1')
  expect(final.status).toBe(201)

  expect(
    final.body.moves.map((move: { groupId: number }) => move.groupId),
  ).toEqual([1, 1, 2, 2])
  expect(final.body.changes).toEqual([
    { itemNo: 'ITEM2', fromBinCode: 'A-01-1-1', toBinCode: 'B-01-1-1' },
    { itemNo: 'ITEM3', fromBinCode: 'B-01-1-1', toBinCode: 'A-01-1-1' },
  ])
  expect(
    final.body.placement.filter(
      (entry: { binCode: string }) => entry.binCode === 'A-01-1-1',
    ),
  ).toEqual([
    { binCode: 'A-01-1-1', itemNo: 'ITEM1' },
    { binCode: 'A-01-1-1', itemNo: 'ITEM3' },
  ])
})

const ORDER_DATE = '2026-12-02'

async function createPlan(name: string): Promise<ScenarioDetail> {
  return (
    await request('/', { method: 'POST', body: JSON.stringify({ name }) })
  ).body
}

async function pickingTimes(scenarioId: number, date = ORDER_DATE) {
  return request(`/${scenarioId}/picking-times?date=${date}`)
}

test('recalculates the picking time straight after a move and an undo', async () => {
  database
    .insert(orders)
    .values([
      { id: 1, orderNo: 'SO1', pickDate: ORDER_DATE },
      { id: 2, orderNo: 'SO2', pickDate: ORDER_DATE },
    ])
    .run()
  database
    .insert(orderLines)
    .values([
      { orderId: 1, itemNo: 'ITEM1', binCode: 'A-01-1-1' },
      { orderId: 2, itemNo: 'ITEM3', binCode: 'B-01-1-1' },
    ])
    .run()
  const plan = await createPlan('Plan T')

  const before = await pickingTimes(plan.scenario.id)
  expect(before.status).toBe(200)
  const unchanged: ScenarioPickingTimes = before.body
  expect(unchanged.date).toBe(ORDER_DATE)
  expect(unchanged.orderCount).toBe(2)
  expect(unchanged.changedOrderCount).toBe(0)
  expect(unchanged.baseline.totalS).toBeGreaterThan(0)
  expect(unchanged.scenario).toEqual(unchanged.baseline)

  await request(
    `/${plan.scenario.id}/moves`,
    moveBody([
      { itemNo: 'ITEM1', fromBinCode: 'A-01-1-1', toBinCode: 'A-01-1-3' },
    ]),
  )
  const moved: ScenarioPickingTimes = (await pickingTimes(plan.scenario.id))
    .body
  expect(moved.changedOrderCount).toBe(1)
  expect(moved.baseline).toEqual(unchanged.baseline)
  expect(moved.scenario.levelS - moved.baseline.levelS).toBeCloseTo(10)
  expect(moved.scenario.totalS - moved.baseline.totalS).toBeCloseTo(10)
  expect(moved.scenario.lengthM).toBeCloseTo(moved.baseline.lengthM)

  await request(
    `/${plan.scenario.id}/moves`,
    moveBody([
      { itemNo: 'ITEM1', fromBinCode: 'A-01-1-3', toBinCode: 'A-02-1-1' },
    ]),
  )
  const further: ScenarioPickingTimes = (await pickingTimes(plan.scenario.id))
    .body
  expect(further.scenario.lengthM).not.toBeCloseTo(further.baseline.lengthM)
  expect(further.scenario.levelS).toBeCloseTo(further.baseline.levelS)

  await request(`/${plan.scenario.id}/undo`, { method: 'POST' })
  await request(`/${plan.scenario.id}/undo`, { method: 'POST' })
  const undone: ScenarioPickingTimes = (await pickingTimes(plan.scenario.id))
    .body
  expect(undone).toEqual(unchanged)
})

test('gives "Current setup" its own picking time and an empty day zero', async () => {
  const baselineId = (await request('/')).body.scenarios[0].id
  const baseline: ScenarioPickingTimes = (await pickingTimes(baselineId)).body
  expect(baseline.changedOrderCount).toBe(0)
  expect(baseline.scenario).toEqual(baseline.baseline)

  const empty: ScenarioPickingTimes = (
    await pickingTimes(baselineId, '2020-01-01')
  ).body
  expect(empty.orderCount).toBe(0)
  expect(empty.scenario.totalS).toBe(0)
})

test('rejects picking times without a valid day or scenario', async () => {
  const baselineId = (await request('/')).body.scenarios[0].id
  expect((await request(`/${baselineId}/picking-times`)).status).toBe(400)
  expect(
    (await request(`/${baselineId}/picking-times?date=yesterday`)).status,
  ).toBe(400)
  expect((await pickingTimes(9999)).status).toBe(404)
  expect((await request('/abc/picking-times?date=2026-12-02')).status).toBe(404)
})

function stopsOf(body: { orders: { stops: { binCode: string }[] }[] }) {
  return body.orders.map((order) => order.stops.map((stop) => stop.binCode))
}

test('plans the orders of a day with the placement of a scenario', async () => {
  const plan = await createPlan('Plan O')
  await request(
    `/${plan.scenario.id}/moves`,
    moveBody([
      { itemNo: 'ITEM1', fromBinCode: 'A-01-1-1', toBinCode: 'A-02-1-2' },
    ]),
  )

  const day = async (query: string) => {
    const response = await fetch(`${ordersUrl}?date=${ORDER_DATE}${query}`)
    return { status: response.status, body: await response.json() }
  }
  expect(stopsOf((await day('')).body)).toEqual([['A-01-1-1'], ['B-01-1-1']])
  expect(stopsOf((await day(`&scenario=${plan.scenario.id}`)).body)).toEqual([
    ['A-02-1-2'],
    ['B-01-1-1'],
  ])
  expect((await day('&scenario=9999')).status).toBe(404)

  const planned = (await day(`&scenario=${plan.scenario.id}`)).body.orders[0]
  const times = async (query = '') => {
    const params = new URLSearchParams({
      date: ORDER_DATE,
    })
    if (query.startsWith('?')) {
      const extraParams = new URLSearchParams(query.slice(1))
      extraParams.forEach((value, key) => {
        params.set(key, value)
      })
    }
    const response = await fetch(
      `${ordersUrl}/${planned.orderId}/times?${params.toString()}`,
    )
    return {
      status: response.status,
      body: await response.json(),
    }
  }
  const current = (await times('')).body.data
  const moved = (await times(`?scenario=${plan.scenario.id}`)).body.data
  expect(moved.totalTimeS).toBeCloseTo(planned.pickTime.totalS)
  expect(moved.totalTimeS).not.toBeCloseTo(current.totalTimeS)
  expect(moved.driveTimeS + moved.pickingTimeS + moved.returnTimeS).toBeCloseTo(
    moved.totalTimeS,
  )
  expect((await times('?scenario=9999')).status).toBe(404)

  const days = await (await fetch(`${ordersUrl}/days`)).json()
  expect(days).toEqual({ days: [ORDER_DATE] })
})

async function heatmap(query: string) {
  const response = await fetch(`${heatmapUrl}?date=${ORDER_DATE}${query}`)
  return { status: response.status, body: await response.json() }
}

test('draws the heat map of a day with the placement of a scenario', async () => {
  const plan = await createPlan('Plan H')
  await request(
    `/${plan.scenario.id}/moves`,
    moveBody([
      { itemNo: 'ITEM1', fromBinCode: 'A-01-1-1', toBinCode: 'A-02-1-2' },
    ]),
  )

  const current = (await heatmap('')).body
  const moved = (await heatmap(`&scenario=${plan.scenario.id}`)).body
  expect(moved.orderCount).toBe(current.orderCount)
  expect(moved.cells).not.toEqual(current.cells)
  expect((await heatmap('&scenario=9999')).status).toBe(404)
})

test('marks moves that no longer apply after a new bin contents import', async () => {
  const plan = await createPlan('Plan S')
  await request(
    `/${plan.scenario.id}/moves`,
    moveBody([
      { itemNo: 'ITEM2', fromBinCode: 'A-01-1-1', toBinCode: 'A-02-1-2' },
    ]),
  )

  database
    .insert(stock)
    .values([
      { snapshotDate: '2026-12-05', binCode: 'A-01-1-1', itemNo: 'ITEM1' },
      { snapshotDate: '2026-12-05', binCode: 'B-01-2-1', itemNo: 'ITEM2' },
    ])
    .run()

  const { body } = await request(`/${plan.scenario.id}`)
  const detail: ScenarioDetail = body
  expect(detail.moves.map((move) => move.applied)).toEqual([false])
  expect(detail.changes).toEqual([])
  expect(detail.placement).toContainEqual({
    binCode: 'B-01-2-1',
    itemNo: 'ITEM2',
  })
})

test('applies a move only once when the request repeats it', async () => {
  const baselineId = (await request('/')).body.scenarios[0].id
  const [entry] = (await request(`/${baselineId}`)).body.placement
  const created = await request('/', {
    method: 'POST',
    body: JSON.stringify({ name: 'Repeated move' }),
  })
  const move = {
    itemNo: entry.itemNo,
    fromBinCode: entry.binCode,
    toBinCode: entry.binCode === 'B-01-2-2' ? 'B-01-2-1' : 'B-01-2-2',
  }

  const { status, body } = await request(
    `/${created.body.scenario.id}/moves`,
    moveBody([move, move]),
  )
  expect(status).toBe(201)
  expect(body.moves).toHaveLength(1)
  expect(body.changes).toEqual([move])
})

test('puts back only the copy whose change is undone', async () => {
  const baselineId = (await request('/')).body.scenarios[0].id
  const placement: { itemNo: string; binCode: string }[] = (
    await request(`/${baselineId}`)
  ).body.placement
  const [entry] = placement
  const [secondBin, sharedBin] = [
    'B-01-1-2',
    'B-01-1-3',
    'B-01-2-2',
    'B-01-2-3',
  ].filter((code) => placement.every((placed) => placed.binCode !== code))
  const snapshotDate = database
    .select({ date: max(stock.snapshotDate) })
    .from(stock)
    .get()!.date!
  database
    .insert(stock)
    .values({ snapshotDate, binCode: secondBin, itemNo: entry.itemNo })
    .run()

  const created = await request('/', {
    method: 'POST',
    body: JSON.stringify({ name: 'Two copies' }),
  })
  const scenarioId = created.body.scenario.id
  const together = await request(
    `/${scenarioId}/moves`,
    moveBody([
      {
        itemNo: entry.itemNo,
        fromBinCode: entry.binCode,
        toBinCode: sharedBin,
      },
      { itemNo: entry.itemNo, fromBinCode: secondBin, toBinCode: sharedBin },
    ]),
  )
  expect(together.body.changes).toHaveLength(2)

  const { status, body } = await request(`/${scenarioId}/moves`, {
    method: 'POST',
    body: JSON.stringify({
      moves: [
        {
          itemNo: entry.itemNo,
          fromBinCode: sharedBin,
          toBinCode: secondBin,
          originBinCode: secondBin,
        },
      ],
    }),
  })
  expect(status).toBe(201)
  expect(body.changes).toEqual([
    { itemNo: entry.itemNo, fromBinCode: entry.binCode, toBinCode: sharedBin },
  ])

  database
    .delete(stock)
    .where(
      and(
        eq(stock.snapshotDate, snapshotDate),
        eq(stock.binCode, secondBin),
        eq(stock.itemNo, entry.itemNo),
      ),
    )
    .run()
})

test('renames a scenario under the same rules as a new name', async () => {
  const plan = await createPlan('Plan R')
  const rename = (id: number, name: unknown) =>
    request(`/${id}`, { method: 'PATCH', body: JSON.stringify({ name }) })

  const renamed = await rename(plan.scenario.id, '  Plan Renamed  ')
  expect(renamed.status).toBe(200)
  expect(renamed.body).toEqual({
    id: plan.scenario.id,
    name: 'Plan Renamed',
    isBaseline: false,
  })
  expect((await request(`/${plan.scenario.id}`)).body.scenario.name).toBe(
    'Plan Renamed',
  )
  expect((await rename(plan.scenario.id, 'Plan Renamed')).status).toBe(200)

  expect((await rename(plan.scenario.id, '')).status).toBe(400)
  expect((await rename(plan.scenario.id, 'x'.repeat(21))).status).toBe(400)
  expect((await rename(plan.scenario.id, 'Current setup')).status).toBe(409)
  expect((await rename(plan.scenario.id, 'Plan A')).status).toBe(409)
  expect((await rename(9999, 'Plan Z')).status).toBe(404)

  const baselineId = (await request('/')).body.scenarios[0].id
  const baseline = await rename(baselineId, 'Plan Z')
  expect(baseline.status).toBe(400)
  expect((await request('/')).body.scenarios[0].name).toBe('Current setup')
})

function remove(scenarioId: number) {
  return fetch(`${scenariosUrl}/${scenarioId}`, { method: 'DELETE' })
}

test('deletes a scenario with its moves, but never "Current setup"', async () => {
  const plan = await createPlan('Plan Gone')
  await request(
    `/${plan.scenario.id}/moves`,
    moveBody([
      { itemNo: 'ITEM1', fromBinCode: 'A-01-1-1', toBinCode: 'A-02-1-2' },
    ]),
  )

  expect((await remove(plan.scenario.id)).status).toBe(204)
  expect((await request(`/${plan.scenario.id}`)).status).toBe(404)
  const names = (await request('/')).body.scenarios.map(
    (scenario: { name: string }) => scenario.name,
  )
  expect(names).not.toContain('Plan Gone')
  expect(
    database
      .select()
      .from(scenarioMoves)
      .where(eq(scenarioMoves.scenarioId, plan.scenario.id))
      .all(),
  ).toEqual([])
  expect((await remove(plan.scenario.id)).status).toBe(404)

  const baselineId = (await request('/')).body.scenarios[0].id
  expect((await remove(baselineId)).status).toBe(400)
  expect((await request(`/${baselineId}`)).status).toBe(200)

  expect((await createPlan('Plan Gone')).scenario.name).toBe('Plan Gone')
})

test('gives every layout its own "Current setup" and names per layout', async () => {
  const firstBaseline = (await request('/')).body.scenarios[0]

  const layoutResponse = await fetch(layoutsUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify({ ...testLayout, name: 'Second hall' }),
  })
  expect(layoutResponse.status).toBe(201)

  const { body } = await request('/')
  expect(body.scenarios).toEqual([
    { id: expect.any(Number), name: 'Current setup', isBaseline: true },
  ])
  expect(body.scenarios[0].id).not.toBe(firstBaseline.id)

  const reused = await request('/', {
    method: 'POST',
    body: JSON.stringify({ name: 'Plan A' }),
  })
  expect(reused.status).toBe(201)
})
