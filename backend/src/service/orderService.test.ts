import { expect, test } from 'vitest'
import { openDatabase, runMigrations } from '../datalayer/database.ts'
import { orderLines } from '../datalayer/schema.ts'
import { importWarehouseData } from './orderService.ts'

const pick = (entryNo: number, zone: string, bin: string) => ({
  'Entry No.': entryNo,
  'Source No.': 'SO1',
  'Zone Code': zone,
  'Bin Code': bin,
  'Item No.': '1001',
  Quantity: -1,
})

test('keeps PICK lines and lines without a bin, not SHIP or OUT', async () => {
  const database = openDatabase(':memory:')
  runMigrations(database)
  const data = [
    pick(1, 'PICK', 'A-01-1-1'),
    pick(2, 'SHIP', 'SHIP'),
    pick(3, '', ''),
    pick(4, 'PICK', 'OUT'),
  ]

  await importWarehouseData(database, {
    picks: {
      fileName: 'picks.xlsx',
      sheetName: 'Sheet1',
      recordCount: 4,
      data,
    },
  })

  const lines = database.select().from(orderLines).all()
  expect(lines.map((line) => [line.entryNo, line.binCode])).toEqual([
    [1, 'A-01-1-1'],
    [3, null],
  ])
})
