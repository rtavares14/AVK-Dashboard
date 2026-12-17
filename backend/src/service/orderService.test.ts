import { expect, test, vi } from 'vitest'
import { utils, write } from 'xlsx'
import { openDatabase, runMigrations } from '../datalayer/database.ts'
import { orderLines, orders } from '../datalayer/schema.ts'
import { importOrdersFile } from './orderService.ts'

const database = vi.hoisted(() => ({
  instance: null as ReturnType<typeof openDatabase> | null,
}))

vi.mock('../datalayer/database.ts', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../datalayer/database.ts')>()

  return {
    ...actual,
  }
})

const pick = (entryNo: number, zone: string, bin: string) => ({
  'Registering Date': '2026-01-15',
  'Entry Type': 'Sale',
  'Location Code': 'MAIN',
  'Zone Code': zone,
  'Bin Code': bin,
  'Item No.': '1001',
  Description: 'Test item',
  Quantity: -1,
  'Source No.': 'SO1',
  'Entry No.': entryNo,
})

test('keeps PICK lines and lines without a bin, not SHIP or OUT', async () => {
  database.instance = openDatabase(':memory:')
  runMigrations(database.instance)

  const data = [
    pick(1, 'PICK', 'A-01-1-1'),
    pick(2, 'SHIP', 'SHIP'),
    pick(3, '', ''),
    pick(4, 'PICK', 'OUT'),
  ]

  const worksheet = utils.json_to_sheet(data)
  const workbook = utils.book_new()
  utils.book_append_sheet(workbook, worksheet, 'Sheet1')

  const content = write(workbook, {
    type: 'buffer',
    bookType: 'xlsx',
  }) as Buffer

  const result = await importOrdersFile(content)

  expect(result.ok).toBe(true)

  if (!result.ok) {
    throw new Error('Import failed')
  }

  const lines = database.instance.select().from(orderLines).all()

  expect(lines.map((line) => [line.entryNo, line.binCode])).toEqual([
    [1, 'A-01-1-1'],
    [3, null],
  ])
})

test('a given date replaces the Registering Date of every order', async () => {
  database.instance = openDatabase(':memory:')
  runMigrations(database.instance)

  const { 'Registering Date': _, ...noDate } = pick(5, 'PICK', 'A-01-1-1')
  const workbook = utils.book_new()
  utils.book_append_sheet(workbook, utils.json_to_sheet([noDate]), 'Sheet1')
  const content = write(workbook, {
    type: 'buffer',
    bookType: 'xlsx',
  }) as Buffer

  expect((await importOrdersFile(content, '2026-03-02')).ok).toBe(true)
  expect(
    database.instance.select({ pickDate: orders.pickDate }).from(orders).all(),
  ).toContainEqual({ pickDate: '2026-03-02' })
})
