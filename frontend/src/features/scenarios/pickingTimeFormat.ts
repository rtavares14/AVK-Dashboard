const NO_CHANGE_S = 0.5

const MINUS = '−'

export function formatDuration(seconds: number): string {
  const rounded = Math.round(Math.abs(seconds))
  if (rounded < 60) return `${rounded} s`
  if (rounded < 3600) {
    const minutes = Math.floor(rounded / 60)
    const rest = rounded % 60
    return rest === 0 ? `${minutes} min` : `${minutes} min ${rest} s`
  }
  const totalMinutes = Math.round(rounded / 60)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`
}

export type Trend = 'faster' | 'slower' | 'same'

export function trendOf(differenceS: number): Trend {
  if (Math.abs(differenceS) < NO_CHANGE_S) return 'same'
  return differenceS < 0 ? 'faster' : 'slower'
}

export function formatDifference(differenceS: number): string {
  const trend = trendOf(differenceS)
  if (trend === 'same') return 'no change'
  return `${trend === 'faster' ? MINUS : '+'}${formatDuration(differenceS)}`
}

export function formatPercent(differenceS: number, baselineS: number): string {
  if (trendOf(differenceS) === 'same' || baselineS <= 0) return ''
  const percent = (differenceS / baselineS) * 100
  const sign = percent < 0 ? MINUS : '+'
  const size = Math.abs(percent)
  return size < 0.05 ? `${sign}<0.1 %` : `${sign}${size.toFixed(1)} %`
}

export function formatDistance(metres: number): string {
  const size = Math.abs(metres)
  return size >= 1000
    ? `${(size / 1000).toFixed(2)} km`
    : `${Math.round(size)} m`
}

export function formatDistanceDifference(differenceM: number): string {
  if (Math.abs(differenceM) < 0.5) return 'no change'
  return `${differenceM < 0 ? MINUS : '+'}${formatDistance(differenceM)}`
}

export function formatDay(day: string): string {
  return new Date(`${day}T00:00:00`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}
