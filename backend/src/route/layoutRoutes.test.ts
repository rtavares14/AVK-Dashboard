import type { AddressInfo } from 'node:net'
import { count } from 'drizzle-orm'
import express from 'express'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { openDatabase, runMigrations } from '../datalayer/database.ts'
import { bins, layouts, racks } from '../datalayer/schema.ts'
import type { WarehouseLayout } from '../model/warehouseLayout.ts'
import { layoutRoutes } from './layoutRoutes.ts'

const database = openDatabase(':memory:')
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

beforeAll(() => {
  runMigrations(database)
  const server = express().use('/api/layouts', layoutRoutes).listen(0)
  const { port } = server.address() as AddressInfo
  layoutsUrl = `http://localhost:${port}/api/layouts`
  stopServer = () => void server.close()
})

afterAll(() => stopServer())

async function uploadLayout(content: string) {
  const response = await fetch(`${layoutsUrl}?filename=new.json`, {
    method: 'POST',
    body: content,
  })
  return { status: response.status, body: await response.json() }
}

async function fetchLayout() {
  const response = await fetch(layoutsUrl)
  return response.status === 200 ? await response.json() : response.status
}

function changeTestLayout(change: (layout: WarehouseLayout) => void) {
  const layout = structuredClone(testLayout)
  change(layout)
  return JSON.stringify(layout)
}

function countRows(table: typeof layouts | typeof racks | typeof bins) {
  return database.select({ total: count() }).from(table).get()?.total
}

function issuePaths(body: { issues: { path: string }[] }) {
  return body.issues.map((issue) => issue.path)
}

test('has no layout before the first import', async () => {
  expect(await fetchLayout()).toBe(404)
})

test('imports a layout and serves it back', async () => {
  expect((await uploadLayout(JSON.stringify(testLayout))).status).toBe(201)
  expect(await fetchLayout()).toEqual(testLayout)
  expect([countRows(racks), countRows(bins)]).toEqual([3, 30])
})

test('replaces a layout with the same name', async () => {
  expect((await uploadLayout(JSON.stringify(testLayout))).status).toBe(201)
  expect([countRows(layouts), countRows(racks)]).toEqual([1, 3])
})

test('names the file and line of broken JSON and keeps the data', async () => {
  const { status, body } = await uploadLayout('{\n  "name": ,\n}')
  expect(status).toBe(400)
  expect(body.message).toContain('new.json')
  expect(body.issues[0].path).toBe('line 2')
  expect(await fetchLayout()).toEqual(testLayout)
})

test('names the row and rack of each problem and keeps the data', async () => {
  const { status, body } = await uploadLayout(
    changeTestLayout((layout) => {
      const [firstRack, secondRack] = layout.rows[0].racks
      firstRack.levels = 0
      Object.assign(secondRack, { positons: 3 })
      layout.rows[1].id = layout.rows[0].id
    }),
  )
  expect(status).toBe(400)
  expect(issuePaths(body)).toEqual([
    'rows[A].racks[01].levels',
    'rows[A].racks[02].positons',
    'rows[A]',
  ])
  expect(await fetchLayout()).toEqual(testLayout)
})

test('requires aisles and a loading dock', async () => {
  const { body } = await uploadLayout(
    changeTestLayout((layout) => {
      layout.aisles = []
      Reflect.deleteProperty(layout, 'unloading')
    }),
  )
  expect(issuePaths(body)).toEqual(['unloading', 'aisles'])
})
