import { expect, test } from 'vitest'
import { PRODUCT_TYPES, typeColors } from './ProductTypeFilter.tsx'

const color = (id: string) => PRODUCT_TYPES.find((t) => t.id === id)?.color

test('colours racks and levels by the type their non-empty bins share', () => {
  const colors = typeColors(
    { 'A-01-1-1': 'A', 'A-01-2-1': 'empty', 'A-01-1-2': 'B' },
    null,
  )
  expect(colors.get('A-01-1-1')).toBe(color('A'))
  expect(colors.get('A-01-x-1')).toBe(color('A'))
  expect(colors.get('A-01-x-2')).toBe(color('B'))
  expect(colors.get('A-01')).toBe(color('mixed'))
})

test('fades everything the filter does not pick', () => {
  const colors = typeColors({ 'A-01-1-1': 'A', 'A-01-1-2': 'B' }, 'B')
  expect(colors.get('A-01-1-2')).toBe(color('B'))
  expect(colors.get('A-01-1-1')).not.toBe(color('A'))
})
