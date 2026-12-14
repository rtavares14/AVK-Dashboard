import type { ReactNode } from 'react'
import type { PlacementEntry } from '../../services/scenarioService.ts'
import type { PlacementStock } from '../../state/usePlacementStock.ts'
import { changeKey, type MoveMode } from '../../state/useScenarios.ts'
import { Arrow, BinChip, ItemChip, SECTION_TITLE } from './chips.tsx'

const PRIMARY =
  'inline-flex h-10 flex-1 items-center justify-center rounded-xl bg-blue-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-950 disabled:cursor-not-allowed disabled:opacity-50'
const SECONDARY =
  'inline-flex h-10 items-center justify-center rounded-xl bg-white px-4 text-sm font-semibold text-slate-800 ring-1 ring-slate-300 transition-colors hover:bg-slate-50'

function pieces(stock: PlacementStock, entry: PlacementEntry) {
  const quantity = stock.get(changeKey(entry.itemNo, entry.binCode))?.quantity
  return quantity == null ? null : `${quantity.toLocaleString('en')} pcs`
}

function PopupHeader({
  tone,
  title,
  subtitle,
  onClose,
}: {
  tone: 'from' | 'to'
  title: ReactNode
  subtitle: ReactNode
  onClose: () => void
}) {
  return (
    <header className="flex items-start gap-2 px-4 pt-3.5">
      <span
        aria-hidden="true"
        className={`mt-1.5 size-2.5 shrink-0 rounded-full ${tone === 'from' ? 'bg-blue-600' : 'bg-emerald-600'}`}
      />
      <div className="min-w-0 flex-1">
        <h3 className="font-semibold">{title}</h3>
        <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
      </div>
      <button
        type="button"
        aria-label="Cancel"
        onClick={onClose}
        className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-800"
      >
        ✕
      </button>
    </header>
  )
}

export function PickedPopup({
  binCode,
  items,
  chosen,
  stock,
  onToggle,
  onToggleAll,
  onClose,
}: {
  binCode: string
  items: PlacementEntry[]
  chosen: string[]
  stock: PlacementStock
  onToggle: (itemNo: string) => void
  onToggleAll: () => void
  onClose: () => void
}) {
  return (
    <div className="pb-3">
      <PopupHeader
        tone="from"
        title={`${binCode} picked`}
        subtitle={
          items.length === 0
            ? 'This bin is empty. Click a bin with items to move.'
            : 'Choose what to move, then click the destination bin.'
        }
        onClose={onClose}
      />
      {items.length > 0 && (
        <div className="mt-3 px-4">
          <div className="flex items-center justify-between">
            <h4 className={SECTION_TITLE}>Items to move</h4>
            {items.length > 1 && (
              <button
                type="button"
                onClick={onToggleAll}
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                {chosen.length === items.length ? 'Select none' : 'Select all'}
              </button>
            )}
          </div>
          <ul className="mt-1.5 max-h-48 space-y-1 overflow-y-auto">
            {items.map((entry) => (
              <li key={entry.itemNo}>
                <label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-1 py-1 hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={chosen.includes(entry.itemNo)}
                    onChange={() => onToggle(entry.itemNo)}
                    className="size-4 accent-blue-700"
                  />
                  <ItemChip itemNo={entry.itemNo} />
                  <span className="ml-auto text-xs whitespace-nowrap text-slate-500">
                    {pieces(stock, entry)}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="mt-2 px-4 text-xs text-slate-400">Esc or ✕ to cancel</p>
    </div>
  )
}

function typeNames(stock: PlacementStock, items: PlacementEntry[]) {
  const classes = [
    ...new Set(
      items.map(
        (entry) =>
          stock.get(changeKey(entry.itemNo, entry.binCode))?.valueClass ?? '–',
      ),
    ),
  ].toSorted()
  return classes.length === 1
    ? `Type ${classes[0]}`
    : `Types ${classes.join(', ')}`
}

export function MovePopup({
  fromBinCode,
  toBinCode,
  moving,
  targetItems,
  stock,
  mode,
  busy,
  onChangeMode,
  onCancel,
  onConfirm,
}: {
  fromBinCode: string
  toBinCode: string
  moving: PlacementEntry[]
  targetItems: PlacementEntry[]
  stock: PlacementStock
  mode: MoveMode
  busy: boolean
  onChangeMode: (mode: MoveMode) => void
  onCancel: () => void
  onConfirm: () => void
}) {
  const occupied = targetItems.length > 0
  const swap = mode === 'swap'
  const subtitle = occupied
    ? `${toBinCode} already holds ${targetItems.length} ${targetItems.length === 1 ? 'item' : 'items'} (${typeNames(stock, targetItems)}).`
    : `${toBinCode} is empty.`

  return (
    <div className="pb-4">
      <PopupHeader
        tone="to"
        title={swap ? `Swap with ${toBinCode}` : `Move to ${toBinCode}`}
        subtitle={subtitle}
        onClose={onCancel}
      />
      <div className="mt-3 flex flex-col gap-3 px-4">
        <div className="flex items-center gap-2">
          <BinChip code={fromBinCode} variant="source" />
          <Arrow symbol={swap ? '⇄' : '→'} />
          <BinChip code={toBinCode} variant="destination" />
        </div>
        <p className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
          Moving
          {moving.length === 1 ? (
            <>
              <ItemChip itemNo={moving[0].itemNo} />
              {pieces(stock, moving[0]) && (
                <span>· {pieces(stock, moving[0])}</span>
              )}
            </>
          ) : (
            <span className="font-semibold text-slate-700">
              {moving.length} items
            </span>
          )}
          {swap && (
            <span>
              · {targetItems.length}{' '}
              {targetItems.length === 1 ? 'item comes' : 'items come'} back
            </span>
          )}
        </p>
        <fieldset className="grid grid-cols-2 rounded-xl bg-slate-100 p-1">
          <legend className="sr-only">Move or swap</legend>
          {(['move', 'swap'] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={mode === option}
              disabled={busy || (option === 'swap' && !occupied)}
              title={
                option === 'swap' && !occupied
                  ? 'An empty bin has nothing to swap'
                  : undefined
              }
              onClick={() => onChangeMode(option)}
              className={`h-8 rounded-lg text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                mode === option
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {option === 'move' ? 'Move' : 'Swap'}
            </button>
          ))}
        </fieldset>
        <p className="text-xs text-slate-500">
          Move adds {moving.length === 1 ? 'it' : 'them'} next to what is there.
          Swap exchanges both bins.
        </p>
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} className={SECONDARY}>
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy || moving.length === 0}
            className={PRIMARY}
          >
            {swap ? 'Confirm swap' : 'Confirm move'}
          </button>
        </div>
      </div>
    </div>
  )
}
