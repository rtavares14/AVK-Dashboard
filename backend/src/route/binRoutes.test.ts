import type { AddressInfo } from 'node:net'
import express from 'express'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { utils, write } from 'xlsx'
import { openDatabase, runMigrations } from '../datalayer/database.ts'
import { saveItemClasses } from '../datalayer/itemStore.ts'
import { stock } from '../datalayer/schema.ts'
import type { WarehouseLayout } from '../model/warehouseLayout.ts'
import { importLayoutFile } from '../service/layoutService.ts'
import { binRoutes } from './binRoutes.ts'

const database = openDatabase(':memory:')
let binsUrl: string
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
        {
          bay: '01',
          x: 2,
          z: 1,
          width: 1.2,
          depth: 2.7,
          levels: 2,
          positions: 2,
        },
      ],
    },
  ],
}

const header = ['Zone Code', 'Bin Code', 'Item No.', 'Quantity (Base)']

beforeAll(() => {
  runMigrations(database)
  importLayoutFile(JSON.stringify(testLayout), null)
  saveItemClasses([
    { itemNo: '1001', valueClass: 'A' },
    { itemNo: '1002', valueClass: 'B' },
  ])
  const server = express().use('/api/bins', binRoutes).listen(0)
  const { port } = server.address() as AddressInfo
  binsUrl = `http://localhost:${port}/api/bins`
  stopServer = () => void server.close()
})

afterAll(() => stopServer())

async function uploadBins(rows: unknown[][]) {
  const workbook = utils.book_new()
  utils.book_append_sheet(workbook, utils.aoa_to_sheet(rows), 'Bins')
  const file: Buffer = write(workbook, { type: 'buffer', bookType: 'xlsx' })
  const response = await fetch(`${binsUrl}?filename=Bin.xlsx`, {
    method: 'POST',
    body: new Uint8Array(file),
  })
  return { status: response.status, body: await response.json() }
}

function storedStock() {
  return database
    .select({
      binCode: stock.binCode,
      itemNo: stock.itemNo,
      quantity: stock.quantity,
    })
    .from(stock)
    .orderBy(stock.binCode, stock.itemNo)
    .all()
}

test('imports the PICK rows as a snapshot of today', async () => {
  const { status, body } = await uploadBins([
    header,
    ['PICK', 'A-01-1-1', 1001, 12],
    ['pick', ' A-01-2-1 ', '1002', '3'],
    ['BULK', 'X-99-9-9', '1001', 50],
    ['PICK', 'SMIDSE', '1001', 4],
    ['PICK', 'A-01-1-2', '9999', 1],
    ['PICK', 'A-01-2-2', '1001', 0],
  ])
  expect(status).toBe(201)
  expect(body).toEqual({
    stockCount: 2,
    snapshotDate: new Date().toLocaleDateString('sv-SE'),
    skipped: { zeroQuantity: 1, unknownBin: 1, unknownItem: 1 },
  })
  expect(storedStock()).toEqual([
    { binCode: 'A-01-1-1', itemNo: '1001', quantity: 12 },
    { binCode: 'A-01-2-1', itemNo: '1002', quantity: 3 },
  ])
})

test("replaces today's snapshot on a second import", async () => {
  await uploadBins([header, ['PICK', 'A-01-1-2', '1002', 7]])
  expect(storedStock()).toEqual([
    { binCode: 'A-01-1-2', itemNo: '1002', quantity: 7 },
  ])
})

test('gives the product type of every bin', async () => {
  await uploadBins([
    header,
    ['PICK', 'A-01-1-1', '1001', 1],
    ['PICK', 'A-01-1-2', '1001', 1],
    ['PICK', 'A-01-1-2', '1002', 1],
  ])
  const response = await fetch(`${binsUrl}/types`)
  expect(await response.json()).toEqual({
    'A-01-1-1': 'A',
    'A-01-1-2': 'mixed',
    'A-01-2-1': 'empty',
    'A-01-2-2': 'empty',
  })
})

test('names bad quantities and repeats, and keeps the stock', async () => {
  const { status, body } = await uploadBins([
    header,
    ['PICK', 'A-01-1-1', '1001', ''],
    ['PICK', 'A-01-2-2', '1001', 1],
    ['PICK', 'A-01-2-2', '1001', 2],
  ])
  expect(status).toBe(400)
  expect(body.message).toContain('Bin.xlsx')
  expect(body.issues).toEqual([
    { path: 'row 2', message: 'has no number in "Quantity (Base)"' },
    { path: 'row 4', message: 'repeats item 1001 in A-01-2-2' },
  ])
  expect(storedStock()).toHaveLength(3)
})

test('sends the latest snapshot with value classes', async () => {
  await uploadBins([header, ['PICK', 'A-01-1-2', '1002', 7]])
  const response = await fetch(`${binsUrl}/stock`)
  expect(response.status).toBe(200)
  expect(await response.json()).toEqual({
    snapshotDate: new Date().toLocaleDateString('sv-SE'),
    stock: [
      { binCode: 'A-01-1-2', itemNo: '1002', quantity: 7, valueClass: 'B' },
    ],
  })
})
