// "−1h 2m · −20%": second minus first, green when the second is lower
export function Difference({
  first,
  second,
  amount,
  percent = false,
  same,
}: {
  first: number
  second: number
  /** Shows the difference itself, formatted with this */
  amount?: (value: number) => string
  /** Shows the difference as a percentage of first */
  percent?: boolean
  /** Shown in grey when nothing changed; without it nothing is shown */
  same?: string
}) {
  const diff = second - first
  const percentage = first === 0 ? 0 : Math.round((diff / first) * 100)
  if (Math.abs(diff) < 0.5 && percentage === 0)
    return same === undefined ? null : (
      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-500 tabular-nums">
        {same}
      </span>
    )

  const sign = diff > 0 ? '+' : '−'
  const parts = [
    amount && `${sign}${amount(Math.abs(diff))}`,
    percent && `${sign}${Math.abs(percentage)}%`,
  ].filter(Boolean)

  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
        diff > 0 ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'
      }`}
    >
      {parts.join(' · ')}
    </span>
  )
}
