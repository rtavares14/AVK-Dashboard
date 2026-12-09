import { describe, expect, it } from 'vitest'
import {
  formatDifference,
  formatDistance,
  formatDistanceDifference,
  formatDuration,
  formatPercent,
  trendOf,
} from './pickingTimeFormat.ts'

describe('formatDuration', () => {
  it('shows seconds, minutes and hours at a readable precision', () => {
    expect(formatDuration(0)).toBe('0 s')
    expect(formatDuration(9.4)).toBe('9 s')
    expect(formatDuration(60)).toBe('1 min')
    expect(formatDuration(114)).toBe('1 min 54 s')
    expect(formatDuration(3600)).toBe('1 h')
    expect(formatDuration(9540)).toBe('2 h 39 min')
    expect(formatDuration(7176)).toBe('2 h')
  })

  it('ignores the sign', () => {
    expect(formatDuration(-114)).toBe('1 min 54 s')
  })
})

describe('formatDifference', () => {
  it('signs savings and extra time', () => {
    expect(formatDifference(-114)).toBe('−1 min 54 s')
    expect(formatDifference(10)).toBe('+10 s')
  })

  it('treats rounding noise as no change', () => {
    expect(formatDifference(0.2)).toBe('no change')
    expect(trendOf(-0.2)).toBe('same')
    expect(trendOf(-3)).toBe('faster')
    expect(trendOf(3)).toBe('slower')
  })
})

describe('formatPercent', () => {
  it('gives the difference as a share of "Current setup"', () => {
    expect(formatPercent(-114, 9540)).toBe('−1.2 %')
    expect(formatPercent(954, 9540)).toBe('+10.0 %')
  })

  it('keeps tiny changes visible and leaves out no change', () => {
    expect(formatPercent(1, 9540)).toBe('+<0.1 %')
    expect(formatPercent(0, 9540)).toBe('')
    expect(formatPercent(10, 0)).toBe('')
  })
})

describe('formatDistance', () => {
  it('uses metres up to a kilometre', () => {
    expect(formatDistance(87.4)).toBe('87 m')
    expect(formatDistance(1234.5)).toBe('1.23 km')
    expect(formatDistanceDifference(-120)).toBe('−120 m')
    expect(formatDistanceDifference(0.1)).toBe('no change')
  })
})
