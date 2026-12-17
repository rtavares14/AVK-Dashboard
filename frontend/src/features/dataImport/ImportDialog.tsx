import { useEffect, useRef, useState, type ReactNode } from 'react'
import { apiGet, errorText } from '../../services/apiClient.ts'
import { BUTTON_OUTLINE, BUTTON_PRIMARY } from '../../components/styles.ts'
import chevronIcon from '../../assets/icons/chevron.svg'
import closeIcon from '../../assets/icons/close.svg'
import layoutIcon from '../../assets/icons/layout.svg'
import ordersIcon from '../../assets/icons/orders.svg'
import uploadIcon from '../../assets/icons/upload.svg'

export type ImportKind = 'orders' | 'layout' | 'items' | 'bins'

// The Figma design has no icons for items and bins; these follow ViewSwitch.
function LineIcon({ d }: { d: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  )
}

// Paints a one-colour icon in the text colour; the chevron is also turned for each direction.
function MaskIcon({
  src,
  className = 'size-5',
}: {
  src: string
  className?: string
}) {
  return (
    <span
      aria-hidden
      className={`bg-current ${className}`}
      style={{ mask: `url("${src}") center / contain no-repeat` }}
    />
  )
}

const KINDS: Record<
  ImportKind,
  {
    title: string
    text: string
    hint: string
    note: string
    accept: string
    icon: ReactNode
  }
> = {
  orders: {
    title: 'Import orders',
    text: 'The orders of one day. Used to calculate pick times and draw the routes.',
    hint: 'You pick the day next · .xlsx',
    note: 'Orders are imported per day. Pick the day next, or use the dates in the file.',
    accept: '.xlsx',
    icon: <MaskIcon src={ordersIcon} />,
  },
  layout: {
    title: 'Import layout',
    text: 'The floor plan of the warehouse: racks, bays and levels. Replaces the current one.',
    hint: '.json layout file',
    note: 'A layout is the building itself: where the racks are. A scenario keeps the same layout and only moves products around. Use + New scenario for that.',
    accept: '.json,application/json',
    icon: <MaskIcon src={layoutIcon} />,
  },
  items: {
    title: 'Import items',
    text: 'The item list with the value class of each item.',
    hint: '.xlsx item list',
    note: 'Import items before bins: bin rows with items that are not imported are skipped.',
    accept: '.xlsx',
    icon: (
      <LineIcon d="M21 8 12 3 3 8m18 0-9 5m9-5v8l-9 5m0-8L3 8m9 5v8M3 8v8l9 5" />
    ),
  },
  bins: {
    title: 'Import bins',
    text: 'A stock snapshot: which items are in which bins.',
    hint: '.xlsx bin contents',
    note: 'Rows with quantity 0, bins outside the layout or items that are not imported are skipped.',
    accept: '.xlsx',
    icon: <LineIcon d="M3 3h18v6H3zM5 9v12h14V9M10 13h4" />,
  },
}
const KIND_ORDER: ImportKind[] = ['layout', 'orders', 'items', 'bins']

// 'day' is the first of the two order steps.
type Step = 'choose' | 'day' | 'file'

// `onImport` uploads the file and returns the success text; `date` is only
// given for orders that should all land on one day.
export function ImportDialog({
  onImport,
}: {
  onImport: (kind: ImportKind, file: File, date?: string) => Promise<string>
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [step, setStep] = useState<Step>('choose')
  const [kind, setKind] = useState<ImportKind>('layout')
  const [file, setFile] = useState<File | null>(null)
  const [day, setDay] = useState(() => isoDay(new Date()))
  // Use each row's Registering Date instead of `day`
  const [fileDates, setFileDates] = useState(false)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(
    null,
  )

  function open() {
    setStep('choose')
    setFile(null)
    setDay(isoDay(new Date()))
    setFileDates(false)
    setResult(null)
    dialog.current?.showModal()
  }

  function close() {
    if (!busy) dialog.current?.close()
  }

  async function submit() {
    if (!file) return
    setBusy(true)
    setResult(null)
    try {
      setResult({
        ok: true,
        text: await onImport(kind, file, fileDates ? undefined : day),
      })
      setFile(null)
    } catch (importError) {
      setResult({ ok: false, text: errorText(importError) })
    } finally {
      setBusy(false)
    }
  }

  const done = result?.ok === true

  return (
    <>
      <button
        type="button"
        onClick={open}
        className={`${BUTTON_PRIMARY} pr-3.5 hover:bg-blue-800`}
      >
        Import file
        <MaskIcon src={chevronIcon} className="size-4 -rotate-90" />
      </button>
      <dialog
        ref={dialog}
        onCancel={(e) => busy && e.preventDefault()}
        className={`m-auto w-full rounded-2xl p-0 shadow-[0_20px_48px_#0f172940] backdrop:bg-slate-900/40 ${
          step === 'choose' ? 'max-w-[640px]' : 'max-w-[560px]'
        }`}
      >
        <div className="flex flex-col gap-[18px] px-7 py-6">
          {step === 'choose' && (
            <>
              <Header
                title="Import file"
                text="What do you want to import?"
                onClose={close}
              />
              <div
                role="radiogroup"
                aria-label="What to import"
                className="grid grid-cols-1 gap-4 sm:grid-cols-2"
              >
                {KIND_ORDER.map((option) => (
                  <KindOption
                    key={option}
                    kind={option}
                    selected={option === kind}
                    onSelect={() => setKind(option)}
                  />
                ))}
              </div>
              {/* All notes share one cell, so the box keeps the height of the longest. */}
              <div className="grid rounded-[10px] bg-slate-50 px-3.5 py-3 text-[13px] text-slate-500">
                {KIND_ORDER.map((option) => (
                  <p
                    key={option}
                    className={`col-start-1 row-start-1 ${option === kind ? '' : 'invisible'}`}
                  >
                    {KINDS[option].note}
                  </p>
                ))}
              </div>
              <Footer
                back={
                  <button
                    type="button"
                    onClick={close}
                    className={BUTTON_OUTLINE}
                  >
                    Cancel
                  </button>
                }
              >
                <button
                  type="button"
                  onClick={() => setStep(kind === 'orders' ? 'day' : 'file')}
                  className={BUTTON_PRIMARY}
                >
                  Continue
                </button>
              </Footer>
            </>
          )}

          {step === 'day' && (
            <>
              <Header
                eyebrow="STEP 1 OF 2"
                title="Import orders"
                text="Which day are these orders from? Each day is shown and timed separately."
                onClose={close}
              />
              <Progress done={1} />
              <OrderDayChoice
                day={day}
                onDay={setDay}
                fileDates={fileDates}
                onFileDates={setFileDates}
              />
              <Footer
                back={
                  <button
                    type="button"
                    onClick={() => setStep('choose')}
                    className={BUTTON_OUTLINE}
                  >
                    Back
                  </button>
                }
              >
                <button
                  type="button"
                  onClick={() => setStep('file')}
                  className={BUTTON_PRIMARY}
                >
                  Next: add orders
                </button>
              </Footer>
            </>
          )}

          {step === 'file' && (
            <>
              {kind === 'orders' ? (
                <>
                  <Header
                    eyebrow="STEP 2 OF 2"
                    title="Import orders"
                    text="Add the orders picked on this day. Use the order export from your system."
                    onClose={close}
                  />
                  <Progress done={2} />
                  <div className="flex items-center gap-2.5 rounded-[10px] border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-900">
                    <span className="flex-1">
                      {fileDates ? 'Dates from the file' : dayLabel(day)}
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setStep('day')}
                      className="text-[13px] text-blue-600 hover:underline"
                    >
                      Change
                    </button>
                  </div>
                </>
              ) : (
                <Header
                  eyebrow={KINDS[kind].title.toUpperCase()}
                  title={KINDS[kind].title}
                  text={KINDS[kind].text}
                  onClose={close}
                />
              )}

              {file ? (
                <ChosenFile
                  file={file}
                  accept={KINDS[kind].accept}
                  onFile={setFile}
                />
              ) : (
                !done && (
                  <FileDrop
                    accept={KINDS[kind].accept}
                    onFile={(chosen) => {
                      setFile(chosen)
                      setResult(null)
                    }}
                  />
                )
              )}

              {result && (
                <p
                  role={result.ok ? 'status' : 'alert'}
                  className={`max-h-40 overflow-y-auto rounded-[10px] px-3.5 py-3 text-sm whitespace-pre-line ${
                    result.ok
                      ? 'bg-green-100 text-green-800'
                      : 'bg-red-50 text-red-800'
                  }`}
                >
                  {result.text}
                </p>
              )}

              <Footer
                back={
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setFile(null)
                      setResult(null)
                      setStep(kind === 'orders' ? 'day' : 'choose')
                    }}
                    className={BUTTON_OUTLINE}
                  >
                    Back
                  </button>
                }
              >
                {done ? (
                  <button
                    type="button"
                    onClick={close}
                    className={BUTTON_PRIMARY}
                  >
                    Done
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy || !file}
                    onClick={() => void submit()}
                    className={BUTTON_PRIMARY}
                  >
                    {busy ? 'Importing…' : KINDS[kind].title}
                  </button>
                )}
              </Footer>
            </>
          )}
        </div>
      </dialog>
    </>
  )
}

function Header({
  eyebrow,
  title,
  text,
  onClose,
}: {
  eyebrow?: string
  title: string
  text: string
  onClose: () => void
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex flex-1 flex-col gap-1.5">
        {eyebrow && (
          <p className="text-xs font-semibold tracking-[0.04em] text-blue-600">
            {eyebrow}
          </p>
        )}
        <h2 className="text-[22px] font-bold text-slate-900">{title}</h2>
        <p className="text-sm text-slate-500">{text}</p>
      </div>
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="rounded hover:bg-slate-100"
      >
        <img src={closeIcon} alt="" width={20} height={20} />
      </button>
    </div>
  )
}

function Footer({ back, children }: { back: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2 border-t border-slate-200 pt-[18px]">
      {back}
      <span className="flex-1" />
      {children}
    </div>
  )
}

function Progress({ done }: { done: 1 | 2 }) {
  return (
    <div className="flex gap-1.5" aria-hidden>
      <span className="h-1 flex-1 rounded-sm bg-blue-600" />
      <span
        className={`h-1 flex-1 rounded-sm ${done === 2 ? 'bg-blue-600' : 'bg-blue-100'}`}
      />
    </div>
  )
}

function KindOption({
  kind,
  selected,
  onSelect,
}: {
  kind: ImportKind
  selected: boolean
  onSelect: () => void
}) {
  const { title, text, hint, icon } = KINDS[kind]
  return (
    <label
      className={`flex cursor-pointer flex-col gap-2.5 rounded-xl border p-[18px] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-blue-600 ${
        selected
          ? 'border-blue-600 bg-blue-50 ring-1 ring-blue-600'
          : 'border-slate-200 bg-white hover:border-slate-300'
      }`}
    >
      <input
        type="radio"
        name="import-kind"
        checked={selected}
        onChange={onSelect}
        className="sr-only"
      />
      <span className="flex items-center justify-between">
        <span
          className={`flex size-10 items-center justify-center rounded-[10px] ${
            selected ? 'bg-blue-600 text-white' : 'bg-slate-100 text-blue-900'
          }`}
        >
          {icon}
        </span>
        <span
          className={`size-[18px] rounded-full bg-white ${
            selected
              ? 'border-[6px] border-blue-600'
              : 'border-[1.5px] border-slate-300'
          }`}
        />
      </span>
      <span className="text-base font-semibold text-slate-900">{title}</span>
      <span className="text-[13px] text-slate-500">{text}</span>
      <span className="text-xs font-medium text-slate-400">{hint}</span>
    </label>
  )
}

// A file input takes dropped files by itself, so it is stretched over its box.
function FileInput({
  label,
  accept,
  onFile,
  onDragChange,
}: {
  label?: string
  accept: string
  onFile: (file: File) => void
  onDragChange?: (over: boolean) => void
}) {
  return (
    <input
      type="file"
      aria-label={label}
      accept={accept}
      className="absolute inset-0 cursor-pointer opacity-0"
      onDragEnter={() => onDragChange?.(true)}
      onDragLeave={() => onDragChange?.(false)}
      onDrop={() => onDragChange?.(false)}
      onChange={(e) => {
        const chosen = e.target.files?.[0]
        // Cleared, so choosing the same file again still counts.
        e.target.value = ''
        if (chosen) onFile(chosen)
      }}
    />
  )
}

function FileDrop({
  accept,
  onFile,
}: {
  accept: string
  onFile: (file: File) => void
}) {
  const [over, setOver] = useState(false)
  const extension = accept.split(',')[0]

  return (
    <label
      className={`relative flex flex-col items-center gap-1.5 rounded-xl border-[1.5px] border-dashed px-4 py-[22px] text-center focus-within:outline-2 focus-within:outline-blue-600 ${
        over ? 'border-blue-600 bg-blue-50' : 'border-slate-300 bg-slate-50'
      }`}
    >
      <img src={uploadIcon} alt="" width={28} height={28} />
      <span className="text-sm font-medium text-slate-900">
        Drop the {extension} file here or{' '}
        <span className="font-semibold text-blue-600">browse</span>
      </span>
      <FileInput accept={accept} onFile={onFile} onDragChange={setOver} />
    </label>
  )
}

function ChosenFile({
  file,
  accept,
  onFile,
}: {
  file: File
  accept: string
  onFile: (file: File) => void
}) {
  const extension = file.name.split('.').pop()?.toUpperCase() ?? ''
  return (
    <div className="flex items-center gap-3 rounded-[10px] border border-slate-200 px-3.5 py-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-green-100 text-[10px] font-bold text-green-600">
        {extension.slice(0, 4)}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-sm font-semibold text-slate-900">
          {file.name}
        </span>
        <span className="text-xs text-slate-500">
          {Math.max(1, Math.round(file.size / 1024))} KB · last changed{' '}
          {new Date(file.lastModified).toLocaleDateString('en-GB')}
        </span>
      </span>
      <span className="relative text-[13px] font-semibold text-blue-600 focus-within:outline-2 focus-within:outline-blue-600 hover:underline">
        Replace
        <FileInput label="Replace file" accept={accept} onFile={onFile} />
      </span>
    </div>
  )
}

function isoDay(day: Date) {
  const month = String(day.getMonth() + 1).padStart(2, '0')
  const date = String(day.getDate()).padStart(2, '0')
  return `${day.getFullYear()}-${month}-${date}`
}

// "Fri 20-11-2026"
function dayLabel(iso: string) {
  const [year, month, day] = iso.split('-')
  const weekday = new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', {
    weekday: 'short',
  })
  return `${weekday} ${day}-${month}-${year}`
}

function OrderDayChoice({
  day,
  onDay,
  fileDates,
  onFileDates,
}: {
  day: string
  onDay: (day: string) => void
  fileDates: boolean
  onFileDates: (on: boolean) => void
}) {
  const [days, setDays] = useState<Set<string>>(new Set())

  useEffect(() => {
    apiGet<{ days: string[] }>('/orders/days').then(
      (result) => setDays(new Set(result.days)),
      () => setDays(new Set()),
    )
  }, [])

  const replaces = !fileDates && days.has(day)

  return (
    <>
      <label className="flex items-center gap-2.5 text-sm font-medium text-slate-900">
        <input
          type="checkbox"
          checked={fileDates}
          onChange={(e) => onFileDates(e.target.checked)}
          className="size-[18px] accent-blue-900"
        />
        The file has a date column: use the dates in the file
      </label>
      {/* A disabled fieldset disables every button in the calendar. */}
      <fieldset
        disabled={fileDates}
        className="flex flex-col gap-[18px] disabled:opacity-40"
      >
        <Calendar value={day} marked={days} onChange={onDay} />
        <p className="flex items-center gap-2 text-[13px] text-slate-500">
          <span className="size-1.5 rounded-full bg-blue-600" />
          Day already has orders. Importing again replaces them.
        </p>
      </fieldset>
      <p
        className={`rounded-[10px] px-3.5 py-3 text-sm font-semibold ${
          replaces ? 'bg-amber-50 text-amber-900' : 'bg-blue-50 text-blue-900'
        }`}
      >
        {fileDates
          ? 'Each order goes on the Registering Date in the file.'
          : replaces
            ? `${dayLabel(day)} already has orders. Importing replaces them.`
            : `${dayLabel(day)} · no orders yet`}
      </p>
    </>
  )
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

// Six Monday-first weeks around the month; days in `marked` already have orders.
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
  const blanks = (month.getDay() + 6) % 7
  const cells = Array.from(
    { length: 42 },
    (_, i) => new Date(year, monthIndex, i + 1 - blanks),
  )

  return (
    <div className="flex flex-col gap-1.5 rounded-xl border border-slate-200 px-4 py-3.5">
      <div className="flex items-center gap-2 pb-1.5">
        <button
          type="button"
          aria-label="Previous month"
          onClick={() => setMonth(new Date(year, monthIndex - 1, 1))}
          className="rounded hover:bg-slate-100"
        >
          <MaskIcon src={chevronIcon} className="block size-[18px]" />
        </button>
        <span className="flex-1 text-center text-[15px] font-semibold text-slate-900">
          {month.toLocaleDateString('en-GB', {
            month: 'long',
            year: 'numeric',
          })}
        </span>
        <button
          type="button"
          aria-label="Next month"
          onClick={() => setMonth(new Date(year, monthIndex + 1, 1))}
          className="rounded hover:bg-slate-100"
        >
          <MaskIcon
            src={chevronIcon}
            className="block size-[18px] rotate-180"
          />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((name) => (
          <span key={name} className="text-xs font-medium text-slate-400">
            {name}
          </span>
        ))}
        {cells.map((cell) => {
          const day = isoDay(cell)
          if (cell.getMonth() !== monthIndex) {
            return (
              <span
                key={day}
                className="flex h-[42px] items-center justify-center text-sm font-medium text-slate-400"
              >
                {cell.getDate()}
              </span>
            )
          }
          const selected = day === value
          const hasOrders = marked.has(day)
          return (
            <button
              key={day}
              type="button"
              aria-pressed={selected}
              aria-label={
                hasOrders ? `${dayLabel(day)}, has orders` : dayLabel(day)
              }
              onClick={() => onChange(day)}
              className={`flex h-[42px] flex-col items-center justify-center gap-[3px] rounded-lg text-sm ${
                selected
                  ? 'bg-blue-900 font-semibold text-white'
                  : 'font-medium text-slate-900 hover:bg-slate-100'
              }`}
            >
              {cell.getDate()}
              <span
                className={`size-[5px] rounded-full ${
                  !hasOrders ? '' : selected ? 'bg-white' : 'bg-blue-600'
                }`}
              />
            </button>
          )
        })}
      </div>
    </div>
  )
}
