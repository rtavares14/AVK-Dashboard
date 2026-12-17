import { useEffect, useRef, useState } from 'react'
import { apiGet, errorText } from '../../services/apiClient.ts'
import {
  BUTTON_OUTLINE,
  BUTTON_PRIMARY,
  PRIMARY,
} from '../../components/styles.ts'

export type ImportKind = 'orders' | 'layout' | 'items' | 'bins'

const KINDS: Record<ImportKind, { label: string; accept: string }> = {
  orders: { label: 'Orders', accept: '.xlsx' },
  layout: { label: 'Layout', accept: '.json,application/json' },
  items: { label: 'Items', accept: '.xlsx' },
  bins: { label: 'Bins', accept: '.xlsx' },
}
const KIND_ORDER: ImportKind[] = ['orders', 'layout', 'items', 'bins']

// `onImport` uploads the file and returns the success text; `date` is only
// given for orders that should all land on one day.
export function ImportDialog({
  onImport,
}: {
  onImport: (kind: ImportKind, file: File, date?: string) => Promise<string>
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [kind, setKind] = useState<ImportKind | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [date, setDate] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(
    null,
  )

  function open() {
    setKind(null)
    setFile(null)
    setDate(null)
    setResult(null)
    dialog.current?.showModal()
  }

  async function submit() {
    if (!kind || !file) return
    setBusy(true)
    setResult(null)
    try {
      setResult({
        ok: true,
        text: await onImport(kind, file, date ?? undefined),
      })
      setFile(null)
    } catch (importError) {
      setResult({ ok: false, text: errorText(importError) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button type="button" onClick={open} className={BUTTON_PRIMARY}>
        Import
      </button>
      <dialog
        ref={dialog}
        onCancel={(e) => busy && e.preventDefault()}
        className="m-auto w-full max-w-md rounded-2xl p-6 shadow-xl backdrop:bg-slate-900/40"
      >
        {kind === null ? (
          <>
            <h2 className="text-lg font-semibold text-slate-900">
              What do you want to import?
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {KIND_ORDER.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setKind(option)}
                  className={`${BUTTON_OUTLINE} h-16`}
                >
                  {KINDS[option].label}
                </button>
              ))}
            </div>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => dialog.current?.close()}
                className={BUTTON_OUTLINE}
              >
                Cancel
              </button>
            </div>
          </>
        ) : (
          <>
            <h2 className="text-lg font-semibold text-slate-900">
              Import {KINDS[kind].label.toLowerCase()}
            </h2>

            <FileDrop
              accept={KINDS[kind].accept}
              file={file}
              onFile={(chosen) => {
                setFile(chosen)
                setResult(null)
              }}
            />

            {kind === 'orders' && (
              <OrderDayChoice date={date} onChange={setDate} />
            )}

            {result && (
              <p
                role={result.ok ? 'status' : 'alert'}
                className={`mt-4 max-h-40 overflow-y-auto rounded-lg px-3 py-2 text-sm whitespace-pre-line ${
                  result.ok
                    ? 'bg-green-50 text-green-800'
                    : 'bg-red-50 text-red-800'
                }`}
              >
                {result.text}
              </p>
            )}

            <div className="mt-6 flex justify-between gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setKind(null)
                  setFile(null)
                  setDate(null)
                  setResult(null)
                }}
                className={BUTTON_OUTLINE}
              >
                Back
              </button>
              <div className="flex gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => dialog.current?.close()}
                  className={BUTTON_OUTLINE}
                >
                  {result?.ok ? 'Done' : 'Cancel'}
                </button>
                <button
                  type="button"
                  disabled={busy || !file}
                  onClick={() => void submit()}
                  className={BUTTON_PRIMARY}
                >
                  {busy ? 'Importing…' : 'Import'}
                </button>
              </div>
            </div>
          </>
        )}
      </dialog>
    </>
  )
}

function FileDrop({
  accept,
  file,
  onFile,
}: {
  accept: string
  file: File | null
  onFile: (file: File) => void
}) {
  const [over, setOver] = useState(false)

  return (
    <label
      className={`relative mt-4 flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed px-4 py-8 text-center text-sm focus-within:outline-2 focus-within:outline-blue-600 ${
        over ? 'border-blue-600 bg-blue-50' : 'border-slate-300 text-slate-600'
      }`}
    >
      {file ? (
        <>
          <span className="font-semibold text-slate-900">{file.name}</span>
          <span>
            {(file.size / 1024).toFixed(0)} KB · last changed{' '}
            {new Date(file.lastModified).toLocaleDateString()}
          </span>
          <span className="text-blue-900 underline">Choose another file</span>
        </>
      ) : (
        <>
          <span>Drop the {accept.split(',')[0]} file here</span>
          <span className="text-blue-900 underline">or browse</span>
        </>
      )}
      {/* Covers the whole zone: a file input takes dropped files by itself. */}
      <input
        type="file"
        accept={accept}
        className="absolute inset-0 cursor-pointer opacity-0"
        onDragEnter={() => setOver(true)}
        onDragLeave={() => setOver(false)}
        onDrop={() => setOver(false)}
        onChange={(e) => {
          const chosen = e.target.files?.[0]
          e.target.value = ''
          if (chosen) onFile(chosen)
        }}
      />
    </label>
  )
}

// null = use each row's Registering Date
function OrderDayChoice({
  date,
  onChange,
}: {
  date: string | null
  onChange: (date: string | null) => void
}) {
  const [days, setDays] = useState<Set<string>>(new Set())

  useEffect(() => {
    apiGet<{ days: string[] }>('/orders/days').then(
      (result) => setDays(new Set(result.days)),
      () => setDays(new Set()),
    )
  }, [])

  return (
    <fieldset className="mt-4 text-sm text-slate-800">
      <legend className="font-semibold">Which day?</legend>
      <label className="mt-2 flex items-center gap-2">
        <input
          type="radio"
          checked={date === null}
          onChange={() => onChange(null)}
        />
        Use the dates in the file (Registering Date)
      </label>
      <label className="mt-1 flex items-center gap-2">
        <input
          type="radio"
          checked={date !== null}
          onChange={() => onChange(isoDay(new Date()))}
        />
        Put all orders on one day
      </label>
      {date !== null && (
        <Calendar value={date} marked={days} onChange={onChange} />
      )}
    </fieldset>
  )
}

function isoDay(day: Date) {
  const month = String(day.getMonth() + 1).padStart(2, '0')
  const date = String(day.getDate()).padStart(2, '0')
  return `${day.getFullYear()}-${month}-${date}`
}

// A month grid; days in `marked` already have orders.
function Calendar({
  value,
  marked,
  onChange,
}: {
  value: string
  marked: Set<string>
  onChange: (date: string) => void
}) {
  const [month, setMonth] = useState(
    () => new Date(`${value.slice(0, 7)}-01T00:00:00`),
  )
  const year = month.getFullYear()
  const monthIndex = month.getMonth()
  // Monday first
  const blanks = (new Date(year, monthIndex, 1).getDay() + 6) % 7
  const dayCount = new Date(year, monthIndex + 1, 0).getDate()

  return (
    <div className="mt-3 rounded-xl border border-slate-200 p-3">
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label="Previous month"
          onClick={() => setMonth(new Date(year, monthIndex - 1, 1))}
          className="h-8 w-8 rounded-lg hover:bg-slate-100"
        >
          &#8592;
        </button>
        <span className="font-semibold">
          {month.toLocaleDateString(undefined, {
            month: 'long',
            year: 'numeric',
          })}
        </span>
        <button
          type="button"
          aria-label="Next month"
          onClick={() => setMonth(new Date(year, monthIndex + 1, 1))}
          className="h-8 w-8 rounded-lg hover:bg-slate-100"
        >
          &#8594;
        </button>
      </div>
      <div className="mt-2 grid grid-cols-7 gap-1 text-center text-xs">
        {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((name) => (
          <span key={name} className="text-slate-500">
            {name}
          </span>
        ))}
        {Array.from({ length: blanks }, (_, i) => (
          <span key={`blank-${i}`} />
        ))}
        {Array.from({ length: dayCount }, (_, i) => {
          const day = isoDay(new Date(year, monthIndex, i + 1))
          const hasOrders = marked.has(day)
          return (
            <button
              key={day}
              type="button"
              aria-pressed={day === value}
              aria-label={hasOrders ? `${day}, has orders` : day}
              onClick={() => onChange(day)}
              className={`h-8 rounded-lg ${
                day === value
                  ? PRIMARY
                  : hasOrders
                    ? 'bg-amber-100 font-semibold text-amber-900 hover:bg-amber-200'
                    : 'hover:bg-slate-100'
              }`}
            >
              {i + 1}
            </button>
          )
        })}
      </div>
      <p className="mt-2 flex items-center gap-2 text-xs text-slate-500">
        <span className="inline-block h-3 w-3 rounded bg-amber-100" /> already
        has orders
      </p>
    </div>
  )
}
