import { useEffect, useMemo, useState } from 'react'
import { errorText } from '../services/apiClient.ts'
import {
  useProductColours,
  type ProductColours,
} from '../state/productColours.ts'
import { getBinStock, type BinStock } from '../services/binService.ts'
import type { PlacementEntry } from '../services/scenarioService.ts'
import { binsIn, type Detail } from './floorPlan.ts'

export interface Location {
  /** Rack `I-07`, level `I-07-x-3` or bin `A-01-1-4`, as in floorPlan.ts */
  id: string
  detail: Detail
}

interface Props {
  location: Location
  /** Every bin ID in the layout, so empty bins are listed too */
  binIds: string[]
  placement?: PlacementEntry[] | null
  onClose: () => void
}

type Contents =
  | { snapshotDate: string | null; byBin: Map<string, BinStock[]> }
  | { error: string }

// The clicked rack, level or bin and what is stored in it.
export function LocationPopup({ location, binIds, placement, onClose }: Props) {
  const name = locationName(location)
  const bins = binsIn(location.id, location.detail, binIds)
  const contents = useBinContents(placement ?? null)

  return (
    <section
      aria-label={name}
      className="absolute right-3 bottom-8 flex max-h-[70%] w-80 flex-col rounded-xl bg-white text-sm shadow-lg ring-1 ring-slate-200"
    >
      <header className="flex items-start justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <div>
          <h3 className="font-semibold">{name}</h3>
          {contents && 'byBin' in contents && contents.snapshotDate && (
            <Summary bins={bins} byBin={contents.byBin} />
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="rounded-md px-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600"
        >
          ✕
        </button>
      </header>

      <div className="min-h-0 overflow-y-auto px-4 py-2">
        {!contents && <p className="py-1 text-slate-500">Loading…</p>}
        {contents && 'error' in contents && (
          <p role="alert" className="py-1 text-red-700">
            {contents.error}
          </p>
        )}
        {contents && 'byBin' in contents && !contents.snapshotDate && (
          <p className="py-1 text-slate-500">
            No bin contents have been imported yet. Use "Import bins".
          </p>
        )}
        {contents &&
          'byBin' in contents &&
          contents.snapshotDate &&
          bins.map((bin) => (
            <BinContents
              key={bin}
              bin={bin}
              // A single bin already has its code in the title
              showCode={location.detail !== 'bins'}
              stock={contents.byBin.get(bin) ?? []}
            />
          ))}
      </div>

      {contents && 'byBin' in contents && contents.snapshotDate && (
        <p className="border-t border-slate-200 px-4 py-2 text-xs text-slate-500">
          Stock of {contents.snapshotDate}
        </p>
      )}
    </section>
  )
}

// shortcut: loads the whole snapshot (~3k rows) per popup, so it is never stale after an import; cache it if clicks feel slow
interface StockSnapshot {
  snapshotDate: string | null
  stock: BinStock[]
}

type LoadedStock = StockSnapshot | { error: string }

function useBinContents(placement: PlacementEntry[] | null): Contents | null {
  const [loaded, setLoaded] = useState<LoadedStock | null>(null)

  useEffect(() => {
    let current = true
    getBinStock().then(
      (result) => {
        if (current) setLoaded(result)
      },
      (error: unknown) => {
        if (current) {
          setLoaded({
            error: `Could not load the bin contents. ${errorText(error)}`,
          })
        }
      },
    )
    return () => {
      current = false
    }
  }, [])

  return useMemo(() => {
    if (!loaded || 'error' in loaded) return loaded
    return {
      snapshotDate: loaded.snapshotDate,
      byBin: groupByBin(loaded.stock, placement),
    }
  }, [loaded, placement])
}

export function groupByBin(
  stock: BinStock[],
  placement: PlacementEntry[] | null,
): Map<string, BinStock[]> {
  const byBin = new Map<string, BinStock[]>()
  const aligned = placement !== null && placement.length === stock.length
  stock.forEach((row, index) => {
    const entry = aligned ? placement[index] : undefined
    const binCode =
      entry && entry.itemNo === row.itemNo ? entry.binCode : row.binCode
    byBin.set(binCode, [...(byBin.get(binCode) ?? []), row])
  })
  return byBin
}

function Summary({
  bins,
  byBin,
}: {
  bins: string[]
  byBin: Map<string, BinStock[]>
}) {
  const stock = bins.flatMap((bin) => byBin.get(bin) ?? [])
  const empty = bins.filter((bin) => !byBin.has(bin)).length
  const pieces = stock.reduce((sum, { quantity }) => sum + (quantity ?? 0), 0)
  const classes = new Map<string, number>()
  for (const { valueClass } of stock) {
    const key = valueClass ?? '–'
    classes.set(key, (classes.get(key) ?? 0) + 1)
  }
  const classText = [...classes]
    .toSorted(([a], [b]) => a.localeCompare(b))
    .map(([valueClass, count]) => `${count} ${valueClass}`)
    .join(', ')

  return (
    <p className="mt-0.5 text-xs text-slate-500">
      {bins.length} {bins.length === 1 ? 'bin' : 'bins'}, {empty} empty ·{' '}
      {stock.length === 1 ? '1 item' : `${stock.length} different items`},{' '}
      {pieces.toLocaleString('en')} {pieces === 1 ? 'piece' : 'pieces'}
      {classText && ` (${classText})`}
    </p>
  )
}

function BinContents({
  bin,
  showCode,
  stock,
}: {
  bin: string
  showCode: boolean
  stock: BinStock[]
}) {
  const colours = useProductColours()
  return (
    <div className="border-b border-slate-100 py-2 last:border-0">
      {showCode && (
        <p className="font-mono text-xs font-semibold text-slate-700">{bin}</p>
      )}
      {stock.length === 0 ? (
        <p className="text-xs text-slate-400">Empty</p>
      ) : (
        <table className="w-full text-xs">
          <thead className="sr-only">
            <tr>
              <th>Item</th>
              <th>Value class and quantity</th>
            </tr>
          </thead>
          <tbody>
            {stock.map((row) => (
              <tr key={row.itemNo}>
                <td className="py-0.5 font-mono break-all">{row.itemNo}</td>
                <td className="py-0.5 pl-2 text-right align-top">
                  <span
                    title={
                      row.quantity === null ? undefined : String(row.quantity)
                    }
                    // Fits 4 characters; SHORT_QUANTITY keeps every amount at that
                    className={`inline-flex w-15 justify-between gap-1.5 rounded-full px-2 whitespace-nowrap tabular-nums ${classColor(colours, row.valueClass) ? 'text-slate-900' : 'bg-slate-100 text-slate-600'}`}
                    style={{
                      backgroundColor: classColor(colours, row.valueClass),
                    }}
                  >
                    <b>{row.valueClass ?? '–'}</b>
                    {row.quantity === null
                      ? '–'
                      : SHORT_QUANTITY.format(row.quantity)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

// A, B and C use the 3D view's colours; X, U and no class stay grey
function classColor(colours: ProductColours | null, valueClass: string | null) {
  return valueClass === 'A' || valueClass === 'B' || valueClass === 'C'
    ? colours?.[valueClass]
    : undefined
}

// 40204 → 40K, 1500 → 1.5K, 151.5 → 152, 2.4 → 2.4: at most 4 characters
const SHORT_QUANTITY = new Intl.NumberFormat('en', { notation: 'compact' })

function locationName({ id, detail }: Location) {
  if (detail === 'racks') return `Rack ${id}`
  if (detail === 'bins') return `Bin ${id}`
  const [rack, level] = id.split('-x-')
  return `Rack ${rack}, level ${level}`
}
