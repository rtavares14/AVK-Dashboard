import type { AddressInfo } from 'node:net'
import express from 'express'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { utils, write } from 'xlsx'
import { openDatabase, runMigrations } from '../datalayer/database.ts'
import { items, orderLines, orders } from '../datalayer/schema.ts'
import { orderRoutes } from './orderRoutes.ts'

const database = openDatabase(':memory:')
let ordersUrl: string
let stopServer: () => void

const REQUIRED_COLUMNS = [
  'Registering Date',
  'Entry Type',
  'Location Code',
  'Zone Code',
  'Bin Code',
  'Item No.',
  'Description',
  'Quantity',
  'Source No.',
  'Entry No.',
]

beforeAll(() => {
  runMigrations(database)

  const server = express().use('/api/orders', orderRoutes).listen(0)
  const { port } = server.address() as AddressInfo

  ordersUrl = `http://localhost:${port}/api/orders`
  stopServer = () => void server.close()
})

afterAll(() => stopServer())

function excelFile(rows: unknown[][]): Buffer {
  const workbook = utils.book_new()

  utils.book_append_sheet(workbook, utils.aoa_to_sheet(rows), 'Picks')

  return write(workbook, { type: 'buffer', bookType: 'xlsx' })
}

async function uploadOrders(rows: unknown[][]) {
  const response = await fetch(`${ordersUrl}?filename=Picks.xlsx`, {
    method: 'POST',
    body: new Uint8Array(excelFile(rows)),
  })

  return {
    status: response.status,
    body: await response.json(),
  }
}

function storedOrders() {
  return database.select().from(orders).all()
}

function storedOrderLines() {
  return database.select().from(orderLines).all()
}

function storedItems() {
  return database.select().from(items).all()
}

test('imports Picks rows and groups products into orders', async () => {
  const { status, body } = await uploadOrders([
    REQUIRED_COLUMNS,
    [
      '2026-11-25',
      'Sale',
      'MAIN',
      'PICK',
      'A-01',
      '1001',
      'Bolt',
      2,
      'SO1001',
      1,
    ],
    [
      '2026-11-25',
      'Sale',
      'MAIN',
      'PICK',
      'A-02',
      '1002',
      'Nut',
      3,
      'SO1001',
      2,
    ],
  ])

  expect(status).toBe(201)
  expect(body).toEqual({
    orderCount: 1,
    rowsImported: 5,
  })

  expect(storedOrders()).toHaveLength(1)
  expect(storedOrderLines()).toHaveLength(2)
  expect(storedItems()).toHaveLength(2)

  expect(storedOrders()[0]).toMatchObject({
    orderNo: 'SO1001',
    pickDate: '2026-11-25',
  })
})

test('returns orders with their associated products', async () => {
  const response = await fetch(ordersUrl)
  const body = await response.json()

  expect(response.status).toBe(200)

  expect(body).toMatchObject({
    success: true,
    message: 'Orders retrieved successfully.',
  })

  expect(body.data).toHaveLength(1)

  expect(body.data[0]).toMatchObject({
    orderNo: 'SO1001',
    pickDate: '2026-11-25',
    products: [
      {
        itemNo: '1001',
        description: 'Bolt',
        binCode: 'A-01',
        quantity: 2,
      },
      {
        itemNo: '1002',
        description: 'Nut',
        binCode: 'A-02',
        quantity: 3,
      },
    ],
  })
})

test('names missing columns and keeps the existing data', async () => {
  const { status, body } = await uploadOrders([['Source No.', 'Item No.']])

  expect(status).toBe(400)

  expect(body.message).toContain('Picks.xlsx')

  expect(body.issues).toEqual(
    REQUIRED_COLUMNS.filter(
      (column) => !['Source No.', 'Item No.'].includes(column),
    ).map((column) => ({
      path: 'row 1',
      message: `has no "${column}" column`,
    })),
  )

  expect(storedOrders()).toHaveLength(1)
  expect(storedOrderLines()).toHaveLength(2)
  expect(storedItems()).toHaveLength(2)
})

test('rejects an empty request body', async () => {
  const response = await fetch(`${ordersUrl}?filename=Picks.xlsx`, {
    method: 'POST',
  })

  const body = await response.json()

  expect(response.status).toBe(400)
  expect(body.message).toContain('send the Excel file as the request body.')
  expect(body.issues).toEqual([])

  expect(storedOrders()).toHaveLength(1)
  expect(storedOrderLines()).toHaveLength(2)
})

test('rejects a file with the wrong extension', async () => {
  const response = await fetch(`${ordersUrl}?filename=Picks.csv`, {
    method: 'POST',
    body: new Uint8Array(
      excelFile([
        REQUIRED_COLUMNS,
        [
          '2026-11-25',
          'Sale',
          'MAIN',
          'PICK',
          'A-03',
          '1003',
          'Pin',
          1,
          'SO1002',
          3,
        ],
      ]),
    ),
  })

  const body = await response.json()

  expect(response.status).toBe(400)
  expect(body.message).toContain('the file must be an .xlsx file.')

  expect(storedOrders()).toHaveLength(1)
  expect(storedOrderLines()).toHaveLength(2)
})
