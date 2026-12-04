import type { AddressInfo } from 'node:net'
import express from 'express'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { utils, write } from 'xlsx'
import { openDatabase, runMigrations } from '../datalayer/database.ts'
import { items } from '../datalayer/schema.ts'
import { itemRoutes } from './itemRoutes.ts'

const database = openDatabase(':memory:')
let itemsUrl: string
let stopServer: () => void

beforeAll(() => {
  runMigrations(database)
  const server = express().use('/api/items', itemRoutes).listen(0)
  const { port } = server.address() as AddressInfo
  itemsUrl = `http://localhost:${port}/api/items`
  stopServer = () => void server.close()
})

afterAll(() => stopServer())

function excelFile(rows: unknown[][]): Buffer {
  const workbook = utils.book_new()
  utils.book_append_sheet(workbook, utils.aoa_to_sheet(rows), 'Items')
  return write(workbook, { type: 'buffer', bookType: 'xlsx' })
}

async function uploadItems(rows: unknown[][]) {
  const response = await fetch(`${itemsUrl}?filename=Items.xlsx`, {
    method: 'POST',
    body: new Uint8Array(excelFile(rows)),
  })
  return { status: response.status, body: await response.json() }
}

function storedClasses() {
  return database
    .select({ itemNo: items.itemNo, valueClass: items.valueClass })
    .from(items)
    .orderBy(items.itemNo)
    .all()
}

test('imports the item numbers and value classes', async () => {
  const { status, body } = await uploadItems([
    ['No.', 'Description', 'Value Class'],
    [1001, 'Bolt', 'A'],
    [' 1002 ', 'Nut', 'b'],
    ['1003', 'Pin', ''],
  ])
  expect(status).toBe(201)
  expect(body).toEqual({ itemCount: 3 })
  expect(storedClasses()).toEqual([
    { itemNo: '1001', valueClass: 'A' },
    { itemNo: '1002', valueClass: 'B' },
    { itemNo: '1003', valueClass: null },
  ])
})

test('updates classes and keeps items missing from the file', async () => {
  await uploadItems([
    ['No.', 'Value Class'],
    ['1001', 'C'],
  ])
  expect(storedClasses()).toEqual([
    { itemNo: '1001', valueClass: 'C' },
    { itemNo: '1002', valueClass: 'B' },
    { itemNo: '1003', valueClass: null },
  ])
})

test('names missing columns and keeps the data', async () => {
  const { status, body } = await uploadItems([['Item', 'Class']])
  expect(status).toBe(400)
  expect(body.message).toContain('Items.xlsx')
  expect(body.issues).toEqual([
    { path: 'row 1', message: 'has no "No." column' },
    { path: 'row 1', message: 'has no "Value Class" column' },
  ])
  expect(storedClasses()).toHaveLength(3)
})

test('names the rows with a missing or repeated item number', async () => {
  const { status, body } = await uploadItems([
    ['No.', 'Value Class'],
    ['2001', 'A'],
    ['', 'B'],
    ['2001', 'C'],
  ])
  expect(status).toBe(400)
  expect(body.issues).toEqual([
    { path: 'row 3', message: 'has no "No."' },
    { path: 'row 4', message: 'repeats item 2001' },
  ])
  expect(storedClasses()).toHaveLength(3)
})
