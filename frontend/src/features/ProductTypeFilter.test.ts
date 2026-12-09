import { expect, test } from 'vitest'
import type { ProductColours } from '../state/productColours.ts'
import { typeColors } from './ProductTypeFilter.tsx'

const colours: ProductColours = {
  A: 'a-colour',
  B: 'b-colour',
  C: 'c-colour',
  empty: 'empty-colour',
  mixed: 'mixed-colour',
}
const color = (id: keyof ProductColours) => colours[id]

test('colours racks and levels by the type their non-empty bins share', () => {
  const colors = typeColors(
    { 'A-01-1-1': 'A', 'A-01-2-1': 'empty', 'A-01-1-2': 'B' },
    null,
    colours,
  )
  expect(colors.get('A-01-1-1')).toBe(color('A'))
  expect(colors.get('A-01-x-1')).toBe(color('A'))
  expect(colors.get('A-01-x-2')).toBe(color('B'))
  expect(colors.get('A-01')).toBe(color('mixed'))
})

test('fades everything the filter does not pick', () => {
  const colors = typeColors({ 'A-01-1-1': 'A', 'A-01-1-2': 'B' }, 'B', colours)
  expect(colors.get('A-01-1-2')).toBe(color('B'))
  expect(colors.get('A-01-1-1')).not.toBe(color('A'))
})
