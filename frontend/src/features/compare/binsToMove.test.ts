import { describe, expect, it } from 'vitest'
import { binsToMove } from './binsToMove.ts'

const at = (binCode: string, itemNo: string) => ({ binCode, itemNo })

describe('binsToMove', () => {
  it('is 0 for the same placement in another order', () => {
    expect(
      binsToMove(
        [at('A-01-1-1', 'x'), at('A-01-1-1', 'y')],
        [at('A-01-1-1', 'y'), at('A-01-1-1', 'x')],
      ),
    ).toBe(0)
  })

  it('counts the bin an item left and the bin it went to', () => {
    expect(
      binsToMove(
        [at('A-01-1-1', 'x'), at('A-01-1-2', 'y')],
        [at('A-01-1-3', 'x'), at('A-01-1-2', 'y')],
      ),
    ).toBe(2)
  })

  it('counts a swap as two bins', () => {
    expect(
      binsToMove(
        [at('A-01-1-1', 'x'), at('A-01-1-2', 'y')],
        [at('A-01-1-1', 'y'), at('A-01-1-2', 'x')],
      ),
    ).toBe(2)
  })
})
