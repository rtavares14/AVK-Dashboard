import { useEffect, useState } from 'react'
import type { LastMove } from '../../state/useScenarios.ts'

const VISIBLE_MS = 8000

export function MoveToast({
  move,
  busy,
  onUndo,
}: {
  move: LastMove
  busy: boolean
  onUndo: () => void
}) {
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), VISIBLE_MS)
    return () => clearTimeout(timer)
  }, [])

  if (!visible) return null

  const text =
    move.mode === 'swap'
      ? `Swapped ${move.fromBinCode} and ${move.toBinCode}`
      : `Moved ${move.itemCount} ${move.itemCount === 1 ? 'item' : 'items'} to ${move.toBinCode}`

  return (
    <output className="absolute bottom-9 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-xl bg-slate-900 py-2 pr-2 pl-4 text-sm font-semibold whitespace-nowrap text-white shadow-lg">
      <span aria-hidden="true">✓</span>
      {text}
      <button
        type="button"
        onClick={onUndo}
        disabled={busy}
        className="rounded-lg bg-white px-3 py-1 text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-100 disabled:opacity-50"
      >
        Undo
      </button>
    </output>
  )
}
