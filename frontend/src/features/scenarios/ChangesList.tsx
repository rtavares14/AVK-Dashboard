import type {
  PlacementChange,
  ScenarioMove,
} from '../../services/scenarioService.ts'
import { changeKey, type LastMove } from '../../state/useScenarios.ts'
import { Arrow, BinChip, ItemChip, SECTION_TITLE } from './chips.tsx'

function newestFirst(changes: PlacementChange[], moves: ScenarioMove[]) {
  const order = new Map<string, number>()
  moves.forEach((move, index) => {
    if (move.applied) order.set(changeKey(move.itemNo, move.toBinCode), index)
  })
  const rank = (change: PlacementChange) =>
    order.get(changeKey(change.itemNo, change.toBinCode)) ?? -1
  return changes.toSorted((a, b) => rank(b) - rank(a))
}

export function ChangesList({
  changes,
  moves,
  lastMove,
  canEdit,
  busy,
  onRevert,
}: {
  changes: PlacementChange[]
  moves: ScenarioMove[]
  lastMove: LastMove | null
  canEdit: boolean
  busy: boolean
  onRevert: (change: PlacementChange) => void
}) {
  const staleCount = new Set(
    moves.filter((move) => !move.applied).map((move) => move.groupId),
  ).size

  return (
    <section className="flex shrink-0 flex-col gap-2 border-t border-slate-100 pt-4">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className={SECTION_TITLE}>Changes vs current setup</h3>
        {changes.length > 0 && (
          <span className="text-xs text-slate-500">
            {changes.length} {changes.length === 1 ? 'item' : 'items'} moved
          </span>
        )}
      </div>

      {staleCount > 0 && (
        <output className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900 ring-1 ring-amber-200">
          {staleCount === 1
            ? '1 move no longer applies'
            : `${staleCount} moves no longer apply`}
          : the bin contents were imported again and the item is no longer in
          that bin, so it is left out.
        </output>
      )}

      {changes.length === 0 ? (
        <p className="text-slate-500">
          {canEdit
            ? 'No changes yet. Turn on Edit bins and click a bin in the warehouse.'
            : 'This is the current setup of the warehouse.'}
        </p>
      ) : (
        <ul className="max-h-64 space-y-2 overflow-y-auto pr-0.5">
          {newestFirst(changes, moves).map((change) => {
            const recent =
              lastMove?.movedKeys.includes(
                changeKey(change.itemNo, change.toBinCode),
              ) ?? false
            return (
              <li
                key={changeKey(change.itemNo, change.toBinCode)}
                className={`rounded-xl px-3 py-2.5 ring-1 ${
                  recent
                    ? 'bg-emerald-50 ring-emerald-300'
                    : 'bg-slate-50 ring-slate-200'
                }`}
              >
                <div className="flex items-center gap-2">
                  <ItemChip itemNo={change.itemNo} />
                  {recent && (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                      Just now
                    </span>
                  )}
                  {canEdit && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onRevert(change)}
                      title={`Put it back in ${change.fromBinCode}`}
                      className="ml-auto text-xs font-semibold text-blue-700 hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Undo
                    </button>
                  )}
                </div>
                <div className="mt-1.5 flex items-center gap-1.5">
                  <BinChip code={change.fromBinCode} variant="origin" />
                  <Arrow />
                  <BinChip code={change.toBinCode} variant="destination" />
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
