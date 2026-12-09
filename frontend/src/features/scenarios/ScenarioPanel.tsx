import { useMemo, useState, type ReactNode } from 'react'
import type {
  MoveMode,
  SelectionSource,
  SelectionTarget,
} from '../../state/useScenarios.ts'
import type {
  PlacementEntry,
  ScenarioDetail,
  ScenarioMove,
} from '../../services/scenarioService.ts'

const MAX_ROWS = 50
const MAX_EMPTY_BINS = 10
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

function moveGroups(moves: ScenarioMove[]) {
  const groups: ScenarioMove[][] = []
  for (const move of moves) {
    const last = groups.at(-1)
    if (last && last[0].groupId === move.groupId) last.push(move)
    else groups.push([move])
  }
  return groups
}

function isSwapGroup(group: ScenarioMove[]) {
  return (
    group.length === 2 &&
    group[0].itemNo !== group[1].itemNo &&
    group[0].fromBinCode === group[1].toBinCode &&
    group[0].toBinCode === group[1].fromBinCode
  )
}

export function ScenarioPanel({
  layoutReady,
  detail,
  pickingTime,
  sources,
  target,
  pendingBin,
  mode,
  busy,
  onUndo,
  onPickRow,
  onPickTargetBin,
  onConfirmMove,
  onClearSelection,
  onClearTarget,
  onClearPendingBin,
  onCancelPendingBin,
  onPickAllPendingBin,
  onChangeMode,
}: {
  layoutReady: boolean
  detail: ScenarioDetail | null
  pickingTime?: ReactNode
  sources: SelectionSource[]
  target: SelectionTarget | null
  pendingBin: string | null
  mode: MoveMode
  busy: boolean
  onUndo: () => void
  onPickRow: (item: PlacementEntry) => void
  onPickTargetBin: (binCode: string) => void
  onConfirmMove: () => void
  onClearSelection: () => void
  onClearTarget: () => void
  onClearPendingBin: () => void
  onCancelPendingBin: () => void
  onPickAllPendingBin: () => void
  onChangeMode: (mode: MoveMode) => void
}) {
  const [search, setSearch] = useState('')

  const placement = detail?.placement ?? NO_PLACEMENT

  const pendingItems = useMemo(
    () =>
      pendingBin
        ? placement.filter((entry) => entry.binCode === pendingBin)
        : [],
    [placement, pendingBin],
  )

  const targetItems = useMemo(
    () =>
      target
        ? placement.filter((entry) => entry.binCode === target.binCode)
        : [],
    [placement, target],
  )

  const matches = useMemo(() => {
    const needle = search.trim().toLowerCase()
    if (!needle) return null
    return placement.filter(
      (entry) =>
        entry.itemNo.toLowerCase().includes(needle) ||
        entry.binCode.toLowerCase().includes(needle),
    )
  }, [placement, search])

  const emptyBinMatches = useMemo(() => {
    const needle = search.trim().toLowerCase()
    if (!needle || !detail) return []
    return Object.entries(detail.types)
      .filter(
        ([binCode, type]) =>
          type === 'empty' && binCode.toLowerCase().includes(needle),
      )
      .map(([binCode]) => binCode)
      .toSorted((a, b) => a.localeCompare(b, undefined, { numeric: true }))
  }, [detail, search])

  const filtered = useMemo(
    () => (matches ?? placement.slice(0, VISIBLE_ROWS)).slice(0, MAX_ROWS),
    [matches, placement],
  )

  const groups = useMemo(
    () => (detail ? moveGroups(detail.moves) : []),
    [detail],
  )
  const staleCount = groups.filter((group) =>
    group.some((move) => !move.applied),
  ).length

  const chosenPendingCount =
    pendingBin === null
      ? 0
      : pendingItems.filter((entry) =>
          sources.some(
            (source) =>
              source.itemNo === entry.itemNo &&
              source.binCode === entry.binCode,
          ),
        ).length
  const allPendingChosen =
    pendingItems.length > 0 && chosenPendingCount === pendingItems.length

  const sourceBinsList = useMemo(() => {
    const byBin = new Map<string, number>()
    for (const source of sources) {
      byBin.set(source.binCode, (byBin.get(source.binCode) ?? 0) + 1)
    }
    return [...byBin.entries()]
  }, [sources])

  const chooserHidden =
    mode === 'swap' &&
    pendingBin !== null &&
    sources.length > 0 &&
    sources[0].binCode === pendingBin

  if (!layoutReady) {
    return (
      <p className="mt-2 text-sm text-slate-500">Import a layout file first.</p>
    )
  }
  if (!detail) return null

  const { scenario, changes } = detail
  const readOnly = scenario.isBaseline
  const sourceBins = new Set(sources.map((source) => source.binCode))
  const targetSwappedItem = target?.swappedItemNo ?? null

  return (
    <div className="mt-4 flex min-h-0 flex-col gap-5 text-sm">
      {pickingTime}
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
                disabled={busy || groups.length === 0}
                className={BUTTON}
              >
                Undo last move
              </button>
            </div>

            {staleCount > 0 && (
              <output className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900 ring-1 ring-amber-200">
                {staleCount === 1
                  ? '1 move no longer applies'
                  : `${staleCount} moves no longer apply`}
                : the bin contents were imported again and the item is no longer
                in that bin. It is left out of the placement and the picking
                time; undo it to remove it.
              </output>
            )}

            {groups.length === 0 ? (
              <p className="text-slate-500">
                No moves yet. Pick items and a target below, or bins in the
                warehouse view.
              </p>
            ) : (
              <ol className="max-h-44 space-y-1.5 overflow-y-auto pr-0.5">
                {groups.map((group, index) => {
                  const stale = group.some((move) => !move.applied)
                  return (
                    <li
                      key={group[0].groupId}
                      className={`rounded-lg px-2.5 py-1.5 ${
                        stale
                          ? 'bg-amber-50 opacity-80 ring-1 ring-amber-200'
                          : 'bg-slate-50'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`grid size-5 shrink-0 place-items-center rounded-full text-[10px] font-semibold text-white ${
                            stale ? 'bg-amber-500' : 'bg-blue-600'
                          }`}
                        >
                          {index + 1}
                        </span>
                        {isSwapGroup(group) ? (
                          <>
                            <ItemChip itemNo={group[0].itemNo} />
                            <span aria-hidden="true" className="text-slate-400">
                              ⇄
                            </span>
                            <ItemChip itemNo={group[1].itemNo} />
                          </>
                        ) : (
                          <ItemChip itemNo={group[0].itemNo} />
                        )}
                        {group.length > 1 && !isSwapGroup(group) && (
                          <span className="text-xs text-slate-500">
                            +{group.length - 1} more
                          </span>
                        )}
                        {stale && (
                          <span className="ml-auto text-xs font-semibold text-amber-800">
                            No longer applies
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 pl-7">
                        {isSwapGroup(group) ? (
                          <>
                            <BinChip code={group[0].fromBinCode} />
                            <span aria-hidden="true" className="text-slate-400">
                              ⇄
                            </span>
                            <BinChip
                              code={group[0].toBinCode}
                              variant="destination"
                            />
                            <span className="text-xs text-slate-400">
                              swapped
                            </span>
                          </>
                        ) : (
                          group.map((move, moveIndex) => (
                            <span
                              key={move.id}
                              className={`flex flex-wrap items-center gap-1.5 ${
                                moveIndex > 0 ? 'mt-1 w-full' : ''
                              }`}
                            >
                              {moveIndex > 0 && (
                                <ItemChip
                                  itemNo={move.itemNo}
                                  variant="muted"
                                />
                              )}
                              <BinChip code={move.fromBinCode} />
                              <span
                                aria-hidden="true"
                                className="text-slate-400"
                              >
                                →
                              </span>
                              <BinChip
                                code={move.toBinCode}
                                variant="destination"
                              />
                            </span>
                          ))
                        )}
                      </div>
                    </li>
                  )
                })}
              </ol>
            )}
          </section>

          {changes.length > 0 && (
            <section className="flex flex-col gap-2">
              <h3 className={SECTION_TITLE}>
                Compared with &quot;Current setup&quot; ({changes.length}{' '}
                {changes.length === 1 ? 'item' : 'items'} moved)
              </h3>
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

        {!readOnly && sources.length > 0 && (
          <div className="flex flex-col gap-2 rounded-lg bg-blue-50 px-3 py-2.5 ring-1 ring-blue-300">
            <div className="flex flex-wrap items-center gap-1.5">
              {mode === 'swap' ? (
                <>
                  <ItemChip itemNo={sources[0].itemNo} variant="strong" />
                  <span className="text-slate-500">swaps with</span>
                  {target && targetSwappedItem ? (
                    <>
                      <ItemChip itemNo={targetSwappedItem} variant="emerald" />
                      <span className="text-slate-500">in</span>
                      <BinChip code={target.binCode} variant="destination" />
                    </>
                  ) : (
                    <span className="text-slate-500">
                      — pick the item below
                    </span>
                  )}
                </>
              ) : (
                <>
                  <span className="text-slate-500">
                    {sources.length} {sources.length === 1 ? 'item' : 'items'}{' '}
                    from
                  </span>
                  {sourceBinsList.slice(0, 3).map(([binCode, count]) => (
                    <span key={binCode} className="flex items-center gap-1">
                      <BinChip code={binCode} />
                      {count > 1 && (
                        <span className="text-slate-500">×{count}</span>
                      )}
                    </span>
                  ))}
                  {sourceBinsList.length > 3 && (
                    <span className="text-xs text-slate-500">
                      +{sourceBinsList.length - 3} more bins
                    </span>
                  )}
                  {target && (
                    <>
                      <span className="text-slate-500">move</span>
                      <span className="text-slate-500">to</span>
                      <BinChip code={target.binCode} variant="destination" />
                    </>
                  )}
                </>
              )}
            </div>
            {target && mode === 'move' && targetItems.length > 0 && (
              <p className="flex flex-wrap items-center gap-1 text-xs text-slate-500">
                <span>
                  alongside {targetItems.length}{' '}
                  {targetItems.length === 1 ? 'item' : 'items'} already there
                </span>
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <fieldset className="flex items-center gap-1.5">
                <legend className="sr-only">Move or swap</legend>
                {(['move', 'swap'] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={mode === option}
                    disabled={busy}
                    onClick={() => onChangeMode(option)}
                    className={`h-7 rounded-lg px-3 text-xs font-semibold ring-1 transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                      mode === option
                        ? 'bg-blue-600 text-white ring-blue-600'
                        : 'bg-white text-slate-600 ring-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {option === 'move' ? 'Move' : 'Swap'}
                  </button>
                ))}
              </fieldset>
              <div className="flex items-center gap-2">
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
                  disabled={
                    busy ||
                    !target ||
                    (mode === 'swap'
                      ? !targetSwappedItem || sources.length !== 1
                      : sources.length === 0 ||
                        sources.some(
                          (source) => source.binCode === target?.binCode,
                        ))
                  }
                  className={MOVE_BUTTON}
                >
                  {mode === 'swap'
                    ? 'Swap'
                    : `Move${sources.length > 1 ? ` ${sources.length} items` : ''}`}
                </button>
              </div>
            </div>
          </div>
        )}

        {pendingBin && pendingItems.length > 0 && !chooserHidden && (
          <div className="flex flex-col gap-2 rounded-lg bg-blue-50 px-3 py-2.5 ring-1 ring-blue-300">
            <p className="flex flex-wrap items-center gap-1 text-slate-500">
              {mode === 'move' ? (
                <>
                  <span>Which items move from</span>
                  <BinChip code={pendingBin} />
                  <span>? Pick as many as you like.</span>
                </>
              ) : sources.length > 0 ? (
                <>
                  <span>Which item in</span>
                  <BinChip code={pendingBin} variant="destination" />
                  <span>swaps with</span>
                  <ItemChip itemNo={sources[0].itemNo} variant="strong" />
                  <span>?</span>
                </>
              ) : (
                <>
                  <span>Which item moves from</span>
                  <BinChip code={pendingBin} />
                  <span>?</span>
                </>
              )}
            </p>
            {mode === 'move' && (
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500">
                  {chosenPendingCount} of {pendingItems.length} selected
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={onPickAllPendingBin}
                  className="rounded-lg bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-800 ring-1 ring-blue-200 transition-colors hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {allPendingChosen ? 'Deselect all' : 'Select all'}
                </button>
              </div>
            )}
            <div className="flex max-h-52 flex-col gap-1 overflow-y-auto pr-0.5">
              {pendingItems.map((entry, index) => {
                const chosen = sources.some(
                  (source) =>
                    source.itemNo === entry.itemNo &&
                    source.binCode === entry.binCode,
                )
                return (
                  <button
                    key={`${entry.itemNo}-${index}`}
                    type="button"
                    disabled={busy}
                    onClick={() => onPickRow(entry)}
                    className={`w-full rounded-md px-2.5 py-1.5 text-left font-mono text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                      chosen
                        ? 'bg-blue-600 font-semibold text-white ring-1 ring-blue-600'
                        : 'bg-white text-blue-800 ring-1 ring-slate-200 hover:bg-blue-100'
                    }`}
                  >
                    {entry.itemNo}
                  </button>
                )
              })}
            </div>
            <div className="flex items-center justify-end gap-3">
              {mode === 'move' ? (
                <>
                  <button
                    type="button"
                    onClick={onCancelPendingBin}
                    className="text-xs font-semibold text-slate-500 underline"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={onClearPendingBin}
                    className="text-xs font-semibold text-blue-700 underline"
                  >
                    Done
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={onClearPendingBin}
                  className="text-xs font-semibold text-slate-500 underline"
                >
                  Cancel
                </button>
              )}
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
              const isSource = sources.some(
                (source) =>
                  source.itemNo === entry.itemNo &&
                  source.binCode === entry.binCode,
              )
              const isTarget =
                target !== null &&
                entry.binCode === target.binCode &&
                (mode === 'move' || entry.itemNo === targetSwappedItem)
              const isSourceBin = sourceBins.has(entry.binCode)
              return (
                <li key={`${entry.itemNo}-${entry.binCode}-${index}`}>
                  <div
                    className={`flex items-center gap-1 overflow-hidden rounded-lg px-2.5 py-1 ${
                      isSource
                        ? 'bg-blue-100 ring-1 ring-blue-400'
                        : isTarget
                          ? 'bg-emerald-50 ring-1 ring-emerald-400'
                          : ''
                    }`}
                  >
                    <button
                      type="button"
                      disabled={readOnly || busy || isTarget}
                      onClick={() => onPickRow(entry)}
                      title={
                        isSource
                          ? 'Deselect this item'
                          : mode === 'swap'
                            ? sources.length === 0
                              ? 'Swap this item'
                              : 'Swap with this item'
                            : isSourceBin
                              ? 'This bin already has a selected item'
                              : 'Select this item'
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
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={
                        readOnly || busy || sources.length === 0 || isSourceBin
                      }
                      onClick={() => onPickTargetBin(entry.binCode)}
                      title={
                        mode === 'swap'
                          ? `Swap with an item in ${entry.binCode}`
                          : `Move the selected items to ${entry.binCode}`
                      }
                      className="shrink-0 cursor-pointer rounded transition-colors hover:brightness-90 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <BinChip
                        code={entry.binCode}
                        variant={isTarget ? 'destination' : 'neutral'}
                      />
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
                          isSource ? onPickRow(entry) : onClearTarget()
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
            {emptyBinMatches.slice(0, MAX_EMPTY_BINS).map((binCode) => {
              const isTarget = target?.binCode === binCode
              const usable = !readOnly && sources.length > 0 && mode === 'move'
              return (
                <li key={binCode}>
                  <div
                    className={`flex items-center gap-1 rounded-lg px-2.5 py-1 ${
                      isTarget ? 'bg-emerald-50 ring-1 ring-emerald-400' : ''
                    }`}
                  >
                    <span className="flex-1 px-0.5 py-1 text-xs text-slate-400 italic">
                      Empty bin
                    </span>
                    <button
                      type="button"
                      disabled={busy || !usable}
                      onClick={() => onPickTargetBin(binCode)}
                      title={
                        readOnly
                          ? undefined
                          : sources.length === 0
                            ? 'Select an item first'
                            : mode === 'swap'
                              ? 'An empty bin has no item to swap with'
                              : `Move the selected items to ${binCode}`
                      }
                      className="shrink-0 cursor-pointer rounded transition-colors hover:brightness-90 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <BinChip
                        code={binCode}
                        variant={isTarget ? 'destination' : 'neutral'}
                      />
                    </button>
                    {isTarget && (
                      <button
                        type="button"
                        title="Deselect"
                        aria-label="Deselect the target"
                        onClick={onClearTarget}
                        className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-md bg-white/80 text-sm leading-none text-slate-500 ring-1 ring-slate-300 transition-colors hover:bg-white hover:text-slate-800"
                      >
                        ×
                      </button>
                    )}
                  </div>
                </li>
              )
            })}
            {emptyBinMatches.length > MAX_EMPTY_BINS && (
              <li className="px-2.5 py-1 text-xs text-slate-500">
                And {emptyBinMatches.length - MAX_EMPTY_BINS} more empty bins;
                type more of the code to narrow them down.
              </li>
            )}
            {matches !== null &&
              matches.length === 0 &&
              emptyBinMatches.length === 0 && (
                <li className="px-2.5 py-1 text-slate-500">
                  No item or bin matches &quot;{search.trim()}&quot;.
                </li>
              )}
          </ul>
        )}
      </section>
    </div>
  )
}
