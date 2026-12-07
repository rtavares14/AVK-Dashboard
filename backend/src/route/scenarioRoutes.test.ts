import type { AddressInfo } from 'node:net'
import express from 'express'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { openDatabase, runMigrations } from '../datalayer/database.ts'
import { items, stock } from '../datalayer/schema.ts'
import type { WarehouseLayout } from '../model/warehouseLayout.ts'
import type { ScenarioDetail } from '../service/scenarioService.ts'
import { layoutRoutes } from './layoutRoutes.ts'
import { scenarioRoutes } from './scenarioRoutes.ts'

const database = openDatabase(':memory:')
let scenariosUrl: string
let layoutsUrl: string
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

beforeAll(() => {
  runMigrations(database)
  const server = express()
    .use(express.json())
    .use('/api/layouts', layoutRoutes)
    .use('/api/scenarios', scenarioRoutes)
    .listen(0)
  const { port } = server.address() as AddressInfo
  scenariosUrl = `http://localhost:${port}/api/scenarios`
  layoutsUrl = `http://localhost:${port}/api/layouts`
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

test('rejects moves in "Current setup" and reserved or duplicate names', async () => {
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

  const { status, body } = await request(`/${planA.id}/moves`, {
    method: 'POST',
    body: JSON.stringify({
      itemNo: 'ITEM1',
      fromBinCode: 'A-01-1-1',
      toBinCode: 'B-01-2-1',
    }),
  })
  expect(status).toBe(201)
  expect(body.moves).toEqual([
    {
      id: expect.any(Number),
      itemNo: 'ITEM1',
      fromBinCode: 'A-01-1-1',
      toBinCode: 'B-01-2-1',
      swappedItemNo: null,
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
})

test('swaps the items when the target bin is occupied', async () => {
  const planA = (await request('/')).body.scenarios.find(
    (scenario: { name: string }) => scenario.name === 'Plan A',
  )

  const { status, body } = await request(`/${planA.id}/moves`, {
    method: 'POST',
    body: JSON.stringify({
      itemNo: 'ITEM1',
      fromBinCode: 'B-01-2-1',
      toBinCode: 'B-01-1-1',
    }),
  })
  expect(status).toBe(201)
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
})

test('undoes the last move only', async () => {
  const planA = (await request('/')).body.scenarios.find(
    (scenario: { name: string }) => scenario.name === 'Plan A',
  )
  const before = (await request(`/${planA.id}`)).body

  const { status, body } = await request(`/${planA.id}/undo`, {
    method: 'POST',
  })
  expect(status).toBe(200)
  expect(body.moves).toEqual(before.moves.slice(0, -1))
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
  await request(`/${planA.id}/moves`, {
    method: 'POST',
    body: JSON.stringify({
      itemNo: 'ITEM1',
      fromBinCode: 'A-01-1-1',
      toBinCode: 'A-01-2-1',
    }),
  })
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

  const notThere = await request(`/${planA.id}/moves`, {
    method: 'POST',
    body: JSON.stringify({
      itemNo: 'ITEM2',
      fromBinCode: 'A-01-1-1',
      toBinCode: 'B-01-2-1',
    }),
  })
  expect(notThere.status).toBe(400)
  expect(notThere.body.message).toContain('not in bin')

  const unknownBin = await request(`/${planA.id}/moves`, {
    method: 'POST',
    body: JSON.stringify({
      itemNo: 'ITEM1',
      fromBinCode: 'A-01-1-1',
      toBinCode: 'Z-99-9-9',
    }),
  })
  expect(unknownBin.status).toBe(400)

  const sameBin = await request(`/${planA.id}/moves`, {
    method: 'POST',
    body: JSON.stringify({
      itemNo: 'ITEM1',
      fromBinCode: 'A-01-1-1',
      toBinCode: 'A-01-1-1',
    }),
  })
  expect(sameBin.status).toBe(400)

  expect((await request('/99999')).status).toBe(404)
})

test('shows what each swap traded with and the net result', async () => {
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

  const move = (itemNo: string, swappedItemNo?: string) =>
    request(`/${planC.scenario.id}/moves`, {
      method: 'POST',
      body: JSON.stringify({
        itemNo,
        fromBinCode: 'A-01-1-1',
        toBinCode: 'B-01-2-1',
        ...(swappedItemNo === undefined ? {} : { swappedItemNo }),
      }),
    }).then((response) => response.body)
  await move('ITEM1')
  await move('ITEM2', 'ITEM1')
  const final = await move('ITEM1', 'ITEM2')

  expect(
    final.moves.map((m: { swappedItemNo: string | null }) => m.swappedItemNo),
  ).toEqual([null, 'ITEM1', 'ITEM2'])
  expect(final.changes).toEqual([
    {
      itemNo: 'ITEM1',
      fromBinCode: 'A-01-1-1',
      toBinCode: 'B-01-2-1',
    },
  ])
  expect(
    final.placement.filter(
      (entry: { binCode: string }) => entry.binCode === 'B-01-2-1',
    ),
  ).toEqual([
    {
      binCode: 'B-01-2-1',
      itemNo: 'ITEM1',
    },
  ])
})

test('swaps with only the named swapped in a shared bin', async () => {
  database
    .insert(stock)
    .values([
      {
        snapshotDate: '2026-12-03',
        binCode: 'A-01-1-1',
        itemNo: 'ITEM1',
      },
      {
        snapshotDate: '2026-12-03',
        binCode: 'B-01-1-1',
        itemNo: 'ITEM2',
      },
      {
        snapshotDate: '2026-12-03',
        binCode: 'B-01-1-1',
        itemNo: 'ITEM3',
      },
    ])
    .run()
  const planD = (
    await request('/', {
      method: 'POST',
      body: JSON.stringify({ name: 'Plan D' }),
    })
  ).body

  const { status, body } = await request(`/${planD.scenario.id}/moves`, {
    method: 'POST',
    body: JSON.stringify({
      itemNo: 'ITEM1',
      fromBinCode: 'A-01-1-1',
      toBinCode: 'B-01-1-1',
      swappedItemNo: 'ITEM3',
    }),
  })
  expect(status).toBe(201)

  expect(body.moves[0]).toEqual({
    id: expect.any(Number),
    itemNo: 'ITEM1',
    fromBinCode: 'A-01-1-1',
    toBinCode: 'B-01-1-1',
    swappedItemNo: 'ITEM3',
  })
  expect(body.placement).toEqual(
    expect.arrayContaining([
      {
        binCode: 'B-01-1-1',
        itemNo: 'ITEM1',
      },
      {
        binCode: 'A-01-1-1',
        itemNo: 'ITEM3',
      },
      {
        binCode: 'B-01-1-1',
        itemNo: 'ITEM2',
      },
    ]),
  )
  expect(body.changes).toEqual([
    {
      itemNo: 'ITEM1',
      fromBinCode: 'A-01-1-1',
      toBinCode: 'B-01-1-1',
    },
    {
      itemNo: 'ITEM3',
      fromBinCode: 'B-01-1-1',
      toBinCode: 'A-01-1-1',
    },
  ])

  const badSwappedItem = await request(`/${planD.scenario.id}/moves`, {
    method: 'POST',
    body: JSON.stringify({
      itemNo: 'ITEM2',
      fromBinCode: 'B-01-1-1',
      toBinCode: 'A-01-1-1',
      swappedItemNo: 'ITEM1',
    }),
  })
  expect(badSwappedItem.status).toBe(400)
  expect(badSwappedItem.body.message).toContain('not in bin')
})
