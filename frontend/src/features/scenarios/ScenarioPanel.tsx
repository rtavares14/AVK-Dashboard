import { useMemo, useState } from 'react'
import type {
  SelectionSource,
  SelectionTarget,
} from '../../state/useScenarios.ts'
import type {
  PlacementEntry,
  ScenarioDetail,
} from '../../services/scenarioService.ts'

const MAX_ROWS = 50
const VISIBLE_ROWS = 5
const NO_PLACEMENT: PlacementEntry[] = []

const BUTTON =
  'inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-lg bg-blue-50 px-3 text-xs font-semibold text-blue-800 ring-1 ring-blue-200 transition-colors hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50'

const MOVE_BUTTON =
  'inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-lg bg-emerald-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50'

const SECTION_TITLE =
  'text-xs font-semibold tracking-wide text-slate-500 uppercase'

function ItemChip({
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

function BinChip({
  code,
  variant = 'neutral',
}: {
  code: string
  variant?: 'neutral' | 'destination' | 'origin'
}) {
  const styles = {
    neutral: 'bg-slate-100 text-slate-700',
    destination: 'bg-emerald-100 font-semibold text-emerald-800',
    origin: 'bg-white/70 text-slate-400 line-through',
  }[variant]
  return (
    <span
      className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-xs ${styles}`}
    >
      {code}
    </span>
  )
}

export function ScenarioPanel({
  layoutReady,
  detail,
  source,
  target,
  busy,
  onUndo,
  onPickRow,
  onConfirmMove,
  onClearSelection,
  onClearTarget,
}: {
  layoutReady: boolean
  detail: ScenarioDetail | null
  source: SelectionSource | null
  target: SelectionTarget | null
  busy: boolean
  onUndo: () => void
  onPickRow: (item: PlacementEntry) => void
  onConfirmMove: () => void
  onClearSelection: () => void
  onClearTarget: () => void
}) {
  const [search, setSearch] = useState('')

  const placement = detail?.placement ?? NO_PLACEMENT

  const matches = useMemo(() => {
    const needle = search.trim().toLowerCase()
    if (!needle) return null
    return placement.filter(
      (entry) =>
        entry.itemNo.toLowerCase().includes(needle) ||
        entry.binCode.toLowerCase().includes(needle),
    )
  }, [placement, search])

  const filtered = useMemo(
    () => (matches ?? placement.slice(0, VISIBLE_ROWS)).slice(0, MAX_ROWS),
    [matches, placement],
  )

  if (!layoutReady) {
    return (
      <p className="mt-2 text-sm text-slate-500">Import a layout file first.</p>
    )
  }
  if (!detail) return null

  const { scenario, moves, changes } = detail
  const readOnly = scenario.isBaseline
  const targetSwappedItem =
    target?.swappedItemNo ??
    (target
      ? placement.find((entry) => entry.binCode === target.binCode)?.itemNo
      : undefined)

  return (
    <div className="mt-4 flex min-h-0 flex-col gap-5 text-sm">
      {readOnly ? (
        <p className="text-slate-500">
          &quot;{scenario.name}&quot; is read-only. Create a scenario to move
          items.
        </p>
      ) : (
        <>
          <section className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className={SECTION_TITLE}>Moves, in order</h3>
              <button
                type="button"
                onClick={onUndo}
                disabled={busy || moves.length === 0}
                className={BUTTON}
              >
                Undo last move
              </button>
            </div>

            {moves.length === 0 ? (
              <p className="text-slate-500">
                No moves yet. Pick an item and a target below, or bins in the
                warehouse view.
              </p>
            ) : (
              <ol className="max-h-44 space-y-1.5 overflow-y-auto pr-0.5">
                {moves.map((move, index) => (
                  <li
                    key={move.id}
                    className="rounded-lg bg-slate-50 px-2.5 py-1.5"
                  >
                    <div className="flex items-center gap-2">
                      <span className="grid size-5 shrink-0 place-items-center rounded-full bg-blue-600 text-[10px] font-semibold text-white">
                        {index + 1}
                      </span>
                      <ItemChip itemNo={move.itemNo} />
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 pl-7">
                      <BinChip code={move.fromBinCode} />
                      <span aria-hidden="true" className="text-slate-400">
                        →
                      </span>
                      <BinChip code={move.toBinCode} variant="destination" />
                      <span className="flex flex-wrap items-center gap-1 text-xs text-slate-400">
                        {move.swappedItemNo === null ? (
                          'into an empty bin'
                        ) : (
                          <>
                            <span>swapped with</span>
                            <ItemChip
                              itemNo={move.swappedItemNo}
                              variant="muted"
                            />
                          </>
                        )}
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>

          {changes.length > 0 && (
            <section className="flex flex-col gap-2">
              <h3 className={SECTION_TITLE}>Net result</h3>
              <ul className="max-h-44 space-y-1.5 overflow-y-auto pr-0.5">
                {changes.map((change) => (
                  <li
                    key={`${change.itemNo}-${change.toBinCode}`}
                    className="rounded-lg bg-blue-50 px-2.5 py-1.5 ring-1 ring-blue-100"
                  >
                    <div className="flex items-center gap-2">
                      <ItemChip itemNo={change.itemNo} variant="strong" />
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 pl-1">
                      <BinChip code={change.fromBinCode} variant="origin" />
                      <span aria-hidden="true" className="text-slate-400">
                        →
                      </span>
                      <BinChip code={change.toBinCode} variant="destination" />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <section className="flex min-h-0 flex-col gap-2 border-t border-slate-100 pt-4">
        <h3 className={SECTION_TITLE}>Items in this scenario</h3>

        {!readOnly && source && (
          <div className="flex flex-col gap-2 rounded-lg bg-blue-50 px-3 py-2.5 ring-1 ring-blue-300">
            <div className="flex flex-wrap items-center gap-1.5">
              <ItemChip itemNo={source.itemNo} variant="strong" />
              <span className="text-slate-500">moves from</span>
              <BinChip code={source.binCode} />
              {target ? (
                <>
                  <span aria-hidden="true" className="text-slate-400">
                    →
                  </span>
                  <BinChip code={target.binCode} variant="destination" />
                </>
              ) : (
                <span className="text-slate-500">
                  Pick a target below or a bin in the warehouse view.
                </span>
              )}
            </div>
            {target && (
              <p className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                {targetSwappedItem ? (
                  <>
                    <span>swapping with</span>
                    <ItemChip itemNo={targetSwappedItem} variant="emerald" />
                  </>
                ) : (
                  <span>into an empty bin</span>
                )}
              </p>
            )}
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClearSelection}
                className="text-xs font-semibold text-slate-500 underline"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onConfirmMove}
                disabled={busy || !target}
                className={MOVE_BUTTON}
              >
                Move
              </button>
            </div>
          </div>
        )}

        <input
          type="search"
          aria-label="Search items or bins"
          placeholder="Search item or bin"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="h-9 appearance-none rounded-lg border border-slate-300 px-3 text-sm transition-colors focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none"
        />
        {placement.length === 0 ? (
          <p className="text-slate-500">Import bin contents first.</p>
        ) : (
          <ul className="space-y-1">
            {filtered.map((entry, index) => {
              const isSource =
                source?.itemNo === entry.itemNo &&
                source?.binCode === entry.binCode
              const isTarget =
                target !== null &&
                entry.binCode === target.binCode &&
                entry.itemNo === targetSwappedItem
              const inSourceBin = source?.binCode === entry.binCode
              const inTargetBin =
                target !== null && entry.binCode === target.binCode
              const locked =
                (source !== null && inSourceBin && !isSource) ||
                (source !== null &&
                  target !== null &&
                  !inSourceBin &&
                  !inTargetBin)
              return (
                <li key={`${entry.itemNo}-${entry.binCode}-${index}`}>
                  <div
                    className={`flex items-center gap-1 overflow-hidden rounded-lg px-2.5 py-1 ${
                      isSource
                        ? 'bg-blue-100 ring-1 ring-blue-400'
                        : isTarget
                          ? 'bg-emerald-50 ring-1 ring-emerald-400'
                          : locked
                            ? 'opacity-50'
                            : ''
                    }`}
                  >
                    <button
                      type="button"
                      disabled={
                        readOnly || busy || locked || isSource || isTarget
                      }
                      onClick={() => onPickRow(entry)}
                      title={
                        isSource
                          ? 'Selected item'
                          : isTarget
                            ? 'Selected target'
                            : source && !target && !inSourceBin
                              ? `Move the selected item to ${entry.binCode}`
                              : inTargetBin
                                ? 'Swap with this item'
                                : undefined
                      }
                      className="min-w-0 flex-1 rounded-md px-0.5 py-1 text-left transition-colors hover:bg-slate-100/70 disabled:cursor-not-allowed"
                    >
                      <span className="flex items-center justify-between gap-2">
                        <ItemChip
                          itemNo={entry.itemNo}
                          variant={
                            isSource
                              ? 'strong'
                              : isTarget
                                ? 'emerald'
                                : 'default'
                          }
                        />
                        <BinChip
                          code={entry.binCode}
                          variant={isTarget ? 'destination' : 'neutral'}
                        />
                      </span>
                    </button>
                    {(isSource || isTarget) && (
                      <button
                        type="button"
                        title="Deselect"
                        aria-label={
                          isSource
                            ? 'Deselect the item to move'
                            : 'Deselect the target'
                        }
                        onClick={() =>
                          isSource ? onClearSelection() : onClearTarget()
                        }
                        className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-md bg-white/80 text-sm leading-none text-slate-500 ring-1 ring-slate-300 transition-colors hover:bg-white hover:text-slate-800"
                      >
                        ×
                      </button>
                    )}
                  </div>
                </li>
              )
            })}
            {matches !== null && matches.length > MAX_ROWS && (
              <li className="px-2.5 py-1 text-xs text-slate-500">
                Showing the first {MAX_ROWS} of {matches.length} matches.
              </li>
            )}
          </ul>
        )}
      </section>
    </div>
  )
}
