import { describe, expect, it } from 'vitest'
import { groupByBin } from './LocationPopup.tsx'
import type { BinStock } from '../services/binService.ts'

const stock = (rows: [string, string][]): BinStock[] =>
  rows.map(([binCode, itemNo]) => ({
    binCode,
    itemNo,
    quantity: 1,
    valueClass: 'A',
  }))

describe('groupByBin', () => {
  it('groups the stock rows per imported bin', () => {
    const byBin = groupByBin(
      stock([
        ['A-01-1-1', '100'],
        ['A-01-1-2', '200'],
        ['A-01-1-2', '300'],
      ]),
      null,
    )
    expect([...byBin.keys()]).toEqual(['A-01-1-1', 'A-01-1-2'])
    expect(byBin.get('A-01-1-1')?.map((row) => row.itemNo)).toEqual(['100'])
    expect(byBin.get('A-01-1-2')?.map((row) => row.itemNo)).toEqual([
      '200',
      '300',
    ])
  })

  it('uses the scenario placement to move and swap items', () => {
    const byBin = groupByBin(
      stock([
        ['A-01-1-1', '100'],
        ['B-01-1-1', '200'],
      ]),
      [
        { binCode: 'B-01-1-1', itemNo: '100' },
        { binCode: 'A-01-1-1', itemNo: '200' },
      ],
    )
    expect(byBin.get('A-01-1-1')?.map((row) => row.itemNo)).toEqual(['200'])
    expect(byBin.get('B-01-1-1')?.map((row) => row.itemNo)).toEqual(['100'])
  })

  it('ignores a placement that does not line up with the stock rows', () => {
    const rows = stock([
      ['A-01-1-1', '100'],
      ['B-01-1-1', '200'],
    ])
    expect(groupByBin(rows, [{ binCode: 'B-01-1-1', itemNo: '100' }])).toEqual(
      groupByBin(rows, null),
    )

    const byBin = groupByBin(rows, [
      { binCode: 'B-01-1-1', itemNo: '999' },
      { binCode: 'C-01-1-1', itemNo: '200' },
    ])
    expect(byBin.get('A-01-1-1')?.map((row) => row.itemNo)).toEqual(['100'])
    expect(byBin.get('C-01-1-1')?.map((row) => row.itemNo)).toEqual(['200'])
    expect(byBin.has('B-01-1-1')).toBe(false)
  })
})
