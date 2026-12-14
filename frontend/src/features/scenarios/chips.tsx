export const SECTION_TITLE =
  'text-xs font-semibold tracking-wide text-slate-500 uppercase'

export function ItemChip({
  itemNo,
  variant = 'default',
}: {
  itemNo: string
  variant?: 'default' | 'muted' | 'strong' | 'emerald'
}) {
  const styles = {
    default: 'border-blue-200 bg-blue-50 font-semibold text-blue-800',
    muted: 'border-slate-200 bg-slate-50 font-normal text-slate-500',
    strong: 'border-blue-300 bg-blue-100 font-semibold text-blue-900',
    emerald: 'border-emerald-300 bg-emerald-100 font-semibold text-emerald-900',
  }[variant]
  return (
    <span
      className={`shrink-0 rounded-md border px-1.5 py-0.5 font-mono text-xs ${styles}`}
    >
      {itemNo}
    </span>
  )
}

export function BinChip({
  code,
  variant = 'neutral',
}: {
  code: string
  variant?: 'neutral' | 'source' | 'destination' | 'origin'
}) {
  const styles = {
    neutral: 'bg-slate-100 text-slate-700',
    source: 'bg-blue-100 font-semibold text-blue-800',
    destination: 'bg-emerald-100 font-semibold text-emerald-800',
    origin: 'bg-slate-100 text-slate-400 line-through',
  }[variant]
  return (
    <span
      className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-xs ${styles}`}
    >
      {code}
    </span>
  )
}

export function Arrow({ symbol = '→' }: { symbol?: '→' | '⇄' }) {
  return (
    <span aria-hidden="true" className="text-slate-400">
      {symbol}
    </span>
  )
}
