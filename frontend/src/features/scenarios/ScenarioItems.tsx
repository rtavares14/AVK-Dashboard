import { useMemo, useState } from 'react'
import type { PlacementEntry } from '../../services/scenarioService.ts'
import type { BinPick } from '../../state/useScenarios.ts'
import { BinChip, ItemChip, SECTION_TITLE } from './chips.tsx'

const MAX_ROWS = 50

export function ScenarioItems({
  placement,
  editing,
  source,
  busy,
  onPickItem,
}: {
  placement: PlacementEntry[]
  editing: boolean
  source: BinPick | null
  busy: boolean
  onPickItem: (entry: PlacementEntry) => void
}) {
  const [search, setSearch] = useState('')
  const needle = search.trim().toLowerCase()

  const matches = useMemo(
    () =>
      needle
        ? placement.filter(
            (entry) =>
              entry.itemNo.toLowerCase().includes(needle) ||
              entry.binCode.toLowerCase().includes(needle),
          )
        : placement,
    [placement, needle],
  )
  const rows = matches.slice(0, MAX_ROWS)

  return (
    <section className="flex shrink-0 flex-col gap-2 border-t border-slate-100 pt-4 first:border-t-0 first:pt-0">
      <h3 className={SECTION_TITLE}>Items in this scenario</h3>
      <input
        type="search"
        aria-label="Search items or bins"
        placeholder="Search item or bin"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        className="h-10 appearance-none rounded-xl border border-slate-300 px-3 text-sm transition-colors focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none"
      />
      {placement.length === 0 ? (
        <p className="text-slate-500">Import bin contents first.</p>
      ) : (
        <ul className="max-h-96 space-y-1 overflow-y-auto pr-0.5">
          {rows.map((entry, index) => {
            const picked =
              source?.binCode === entry.binCode &&
              source.itemNos.includes(entry.itemNo)
            return (
              <li key={`${entry.binCode}-${entry.itemNo}-${index}`}>
                <button
                  type="button"
                  data-testid={`scenario-item-${entry.itemNo}`}
                  disabled={!editing || busy}
                  onClick={() => onPickItem(entry)}
                  title={editing ? 'Pick this item to move it' : undefined}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-1.5 py-1 text-left transition-colors disabled:cursor-default ${
                    picked
                      ? 'bg-blue-50 ring-1 ring-blue-300'
                      : 'enabled:hover:bg-slate-50'
                  }`}
                >
                  <ItemChip itemNo={entry.itemNo} />
                  <BinChip
                    code={entry.binCode}
                    variant={picked ? 'source' : 'neutral'}
                  />
                </button>
              </li>
            )
          })}
          {matches.length > MAX_ROWS && (
            <li className="px-1.5 py-1 text-xs text-slate-500">
              Showing {MAX_ROWS} of {matches.length.toLocaleString('en')}.
              Search to narrow them down.
            </li>
          )}
          {matches.length === 0 && (
            <li className="px-1.5 py-1 text-slate-500">
              No item or bin matches &quot;{search.trim()}&quot;.
            </li>
          )}
        </ul>
      )}
    </section>
  )
}
