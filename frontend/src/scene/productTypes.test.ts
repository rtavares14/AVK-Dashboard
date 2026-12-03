import { describe, expect, it } from 'vitest'
import { levelTypeOf } from './productTypes.ts'

describe('levelTypeOf', () => {
  it('ignores empty bins and mixes only different stocked types', () => {
    expect(levelTypeOf(['A', 'A'])).toBe('A')
    expect(levelTypeOf(['A', 'E', 'E'])).toBe('A')
    expect(levelTypeOf(['E', 'E'])).toBe('E')
    expect(levelTypeOf([])).toBe('E')
    expect(levelTypeOf(['A', 'B', 'E'])).toBe('M')
    expect(levelTypeOf(['M', 'E'])).toBe('M')
  })
})
