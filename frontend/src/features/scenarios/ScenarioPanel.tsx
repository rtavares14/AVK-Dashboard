import type {
  PlacementChange,
  PlacementEntry,
  ScenarioDetail,
} from '../../services/scenarioService.ts'
import type { BinPick, LastMove } from '../../state/useScenarios.ts'
import { ChangesList } from './ChangesList.tsx'
import { ScenarioItems } from './ScenarioItems.tsx'

export function ScenarioPanel({
  layoutReady,
  detail,
  canEdit,
  editing,
  source,
  lastMove,
  busy,
  onEditingChange,
  onRevert,
  onPickItem,
}: {
  layoutReady: boolean
  detail: ScenarioDetail | null
  canEdit: boolean
  editing: boolean
  source: BinPick | null
  lastMove: LastMove | null
  busy: boolean
  onEditingChange: (editing: boolean) => void
  onRevert: (change: PlacementChange) => void
  onPickItem: (entry: PlacementEntry) => void
}) {
  if (!layoutReady) {
    return (
      <p className="mt-4 text-sm text-slate-500">Import a layout file first.</p>
    )
  }
  if (!detail) return null

  return (
    <div className="mt-4 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto text-sm">
      <EditBinsSwitch
        name={detail.scenario.name}
        canEdit={canEdit}
        editing={editing}
        onChange={onEditingChange}
      />
      <ChangesList
        changes={detail.changes}
        moves={detail.moves}
        lastMove={lastMove}
        canEdit={canEdit}
        busy={busy}
        onRevert={onRevert}
      />
      <ScenarioItems
        placement={detail.placement}
        editing={editing}
        source={source}
        busy={busy}
        onPickItem={onPickItem}
      />
    </div>
  )
}

function EditBinsSwitch({
  name,
  canEdit,
  editing,
  onChange,
}: {
  name: string
  canEdit: boolean
  editing: boolean
  onChange: (editing: boolean) => void
}) {
  const description = !canEdit
    ? `"${name}" is read-only. Create a scenario to move bins.`
    : editing
      ? 'Click a bin in the warehouse, then click where it should go. Move or Swap is chosen in the popup.'
      : "Turn on to move or swap bins by clicking them in the warehouse. Bins can't be changed while this is off."

  return (
    <label
      className={`flex shrink-0 flex-col gap-1.5 rounded-xl p-4 ring-1 transition-colors ${
        editing
          ? 'bg-blue-50/60 ring-2 ring-blue-700 ring-inset'
          : 'bg-white ring-slate-200 ring-inset'
      } ${canEdit ? 'cursor-pointer' : 'cursor-not-allowed opacity-70'}`}
    >
      <span className="flex items-center justify-between gap-3">
        <span className="font-semibold text-slate-900">Edit bins</span>
        <input
          type="checkbox"
          role="switch"
          aria-checked={editing}
          checked={editing}
          disabled={!canEdit}
          onChange={(event) => onChange(event.target.checked)}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className="relative h-6 w-11 shrink-0 rounded-full bg-slate-300 transition-colors peer-checked:bg-blue-600 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-blue-600 after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-5"
        />
      </span>
      <span className="text-xs text-slate-500">{description}</span>
    </label>
  )
}
