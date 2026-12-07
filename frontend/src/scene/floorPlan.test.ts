import { describe, expect, it } from 'vitest'
import type { LayoutFile } from '../services/layoutService.ts'
import { autoDetail, binsIn, parseLayout, PALLET } from './floorPlan.ts'

// Two racks along z (like the Radeweg rows): a 3-pallet, 5-level bay and a 4-pallet, 3-level bay, listed 01 first.
const file: LayoutFile = {
  name: 'Test',
  outline: [
    [0, 0],
    [10, 0],
    [10, 10],
    [0, 10],
  ],
  unloading: { x: 5, z: 9 },
  rows: [
    {
      id: 'A',
      racks: [
        { x: 1, z: 5, width: 1.2, depth: 2.7, bay: '01', levels: 5 },
        { x: 1, z: 1.4, width: 1.2, depth: 3.6, bay: '02', levels: 3 },
      ],
    },
  ],
}

describe('parseLayout', () => {
  it('labels back-to-back rows as one pair and lone rows alone', () => {
    const rack = { z: 0, width: 1.2, depth: 3, bay: '01', levels: 2 }
    const { rowLabels } = parseLayout({
      ...file,
      rows: [
        { id: 'B', racks: [{ ...rack, x: 2.2 }] },
        { id: 'A', racks: [{ ...rack, x: 1 }] },
        { id: 'C', racks: [{ ...rack, x: 6 }] },
      ],
    })
    expect(rowLabels.map((l) => l.text)).toEqual(['A · B', 'C'])
    expect(rowLabels[0].position[0]).toBeCloseTo(2.2)
  })

  const { boxes } = parseLayout(file)

  it('creates racks, levels and bins with row-bay-bin-level IDs', () => {
    expect(boxes.racks.map((b) => b.id)).toEqual(['A-01', 'A-02'])
    expect(boxes.levels).toHaveLength(5 + 3)
    expect(boxes.bins).toHaveLength(3 * 5 + 4 * 3)
    expect(boxes.levels[2].id).toBe('A-01-x-3')
    expect(boxes.levels[2].level).toBe(3)
    expect(boxes.bins.find((b) => b.id === 'A-02-4-3')?.level).toBe(3)
    expect(parseLayout(file).maxLevels).toBe(5)
    expect(boxes.bins.map((b) => b.id)).toContain('A-02-4-3')
    expect(boxes.bins.map((b) => b.id)).not.toContain('A-02-4-4')
    expect(new Set(boxes.bins.map((b) => b.id)).size).toBe(boxes.bins.length)
  })

  it('sizes every bin as an EU pallet inside its rack footprint', () => {
    for (const b of boxes.bins) {
      expect([b.size[0], b.size[2]]).toEqual([PALLET.depth, PALLET.width])
      const rack = boxes.racks.find((r) => b.id.startsWith(`${r.id}-`))!
      for (const axis of [0, 2]) {
        expect(
          Math.abs(b.position[axis] - rack.position[axis]) + b.size[axis] / 2,
        ).toBeLessThanOrEqual(rack.size[axis] / 2 + 1e-9)
      }
    }
  })

  it('keeps every rack the same height and splits it over its levels', () => {
    const [a01, a02] = boxes.racks
    expect(a02.size[1]).toBe(a01.size[1])
    // A-02 has 3 levels against A-01's 5, so each of its levels is taller
    const levelOf = (id: string) => boxes.levels.find((b) => b.id === id)!
    expect(levelOf('A-02-x-1').size[1]).toBeGreaterThan(
      levelOf('A-01-x-1').size[1],
    )
    const top = levelOf('A-02-x-3')
    expect(top.position[1] + top.size[1] / 2).toBeLessThanOrEqual(a02.size[1])
  })

  it('uses a given position count', () => {
    const [rack] = file.rows[0].racks
    const { bins } = parseLayout({
      ...file,
      rows: [
        {
          id: 'B',
          racks: [{ ...rack, levels: 2, positions: 2 }],
        },
      ],
    }).boxes
    expect(bins.map((b) => b.id)).toEqual([
      'B-01-1-1',
      'B-01-2-1',
      'B-01-1-2',
      'B-01-2-2',
    ])
  })

  it('stacks levels upward from level 1 at the bottom', () => {
    const ys = boxes.levels.slice(0, 5).map((b) => b.position[1])
    expect(ys).toEqual(ys.toSorted((a, b) => a - b))
  })
})

describe('autoDetail', () => {
  it('goes from racks to levels to bins as you zoom in', () => {
    expect([1, 2, 4].map(autoDetail)).toEqual(['racks', 'levels', 'bins'])
  })
})

describe('binsIn', () => {
  const ids = ['A-01-1-1', 'A-01-1-2', 'A-01-2-1', 'A-01-2-12', 'A-011-1-1']

  it('finds the bins of a rack, a level and a bin', () => {
    expect(binsIn('A-01', 'racks', ids)).toEqual(ids.slice(0, 4))
    expect(binsIn('A-01-x-1', 'levels', ids)).toEqual(['A-01-1-1', 'A-01-2-1'])
    expect(binsIn('A-01-x-2', 'levels', ids)).toEqual(['A-01-1-2'])
    expect(binsIn('A-01-2-1', 'bins', ids)).toEqual(['A-01-2-1'])
  })
})
