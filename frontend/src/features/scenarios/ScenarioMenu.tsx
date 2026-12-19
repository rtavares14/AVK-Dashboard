import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import {
  BUTTON,
  BUTTON_OUTLINE,
  BUTTON_PRIMARY,
} from '../../components/styles.ts'
import type { ScenarioInfo } from '../../services/scenarioService.ts'
import { SCENARIO_NAME_MAX_LENGTH } from './scenarioName.ts'

const MENU_ITEM =
  'flex h-9 w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm font-semibold focus-visible:outline-2 focus-visible:outline-blue-600'

const MENU_GAP_PX = 10

interface Props {
  scenario: ScenarioInfo
  changeCount: number
  busy: boolean
  onRename: (name: string) => Promise<string | null>
  onDelete: () => Promise<string | null>
}

export function ScenarioMenu({
  scenario,
  changeCount,
  busy,
  onRename,
  onDelete,
}: Props) {
  const menuId = useId()
  const tools = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [dialog, setDialog] = useState<'rename' | 'delete' | null>(null)

  useEffect(() => {
    if (!open) return undefined
    const hide = () => menu.current?.hidePopover()
    window.addEventListener('resize', hide)
    window.addEventListener('scroll', hide, true)
    return () => {
      window.removeEventListener('resize', hide)
      window.removeEventListener('scroll', hide, true)
    }
  }, [open])

  function placeMenu() {
    const tab = tools.current?.parentElement?.getBoundingClientRect()
    if (!tab || !menu.current) return
    menu.current.style.left = `${tab.left}px`
    menu.current.style.top = `${tab.bottom + MENU_GAP_PX}px`
  }

  function show(next: 'rename' | 'delete') {
    menu.current?.hidePopover()
    setDialog(next)
  }

  return (
    <>
      <button
        ref={tools}
        type="button"
        popoverTarget={menuId}
        aria-label={`Options for ${scenario.name}`}
        aria-expanded={open}
        title="Scenario options"
        className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md bg-white/15 hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-white"
      >
        <GearIcon />
      </button>
      <div
        ref={menu}
        id={menuId}
        popover="auto"
        onBeforeToggle={placeMenu}
        onToggle={(event) => setOpen(event.newState === 'open')}
        className="fixed inset-auto m-0 w-48 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"
      >
        <button
          type="button"
          disabled={busy}
          onClick={() => show('rename')}
          className={`${MENU_ITEM} text-slate-800 hover:bg-blue-50`}
        >
          <PencilIcon />
          Change name
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => show('delete')}
          className={`${MENU_ITEM} text-rose-600 hover:bg-rose-50`}
        >
          <TrashIcon />
          Delete
        </button>
      </div>
      {dialog === 'rename' && (
        <RenameDialog
          name={scenario.name}
          busy={busy}
          onRename={onRename}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'delete' && (
        <DeleteDialog
          name={scenario.name}
          changeCount={changeCount}
          busy={busy}
          onDelete={onDelete}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  )
}

function RenameDialog({
  name: currentName,
  busy,
  onRename,
  onClose,
}: {
  name: string
  busy: boolean
  onRename: (name: string) => Promise<string | null>
  onClose: () => void
}) {
  const [name, setName] = useState(currentName)
  const [error, setError] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const inputId = useId()
  const errorId = useId()
  const trimmed = name.trim()

  useEffect(() => input.current?.select(), [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (trimmed === '' || busy) return
    const problem = trimmed === currentName ? null : await onRename(trimmed)
    if (problem === null) onClose()
    else setError(problem)
  }

  return (
    <Dialog title="Change scenario name" onClose={onClose}>
      <form onSubmit={(event) => void submit(event)}>
        <label
          htmlFor={inputId}
          className="mt-4 block text-sm font-semibold text-slate-700"
        >
          Scenario name
        </label>
        <input
          ref={input}
          id={inputId}
          maxLength={SCENARIO_NAME_MAX_LENGTH}
          value={name}
          aria-invalid={error !== null}
          aria-describedby={error ? errorId : undefined}
          onChange={(event) => {
            setName(event.target.value)
            setError(null)
          }}
          className="mt-2 h-11 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:outline-2 focus:outline-blue-600"
        />
        {error && <DialogError id={errorId}>{error}</DialogError>}
        <DialogButtons onCancel={onClose}>
          <button
            type="submit"
            disabled={busy || trimmed === ''}
            className={`${BUTTON_PRIMARY} hover:bg-blue-800`}
          >
            Save name
          </button>
        </DialogButtons>
      </form>
    </Dialog>
  )
}

function DeleteDialog({
  name,
  changeCount,
  busy,
  onDelete,
  onClose,
}: {
  name: string
  changeCount: number
  busy: boolean
  onDelete: () => Promise<string | null>
  onClose: () => void
}) {
  const [error, setError] = useState<string | null>(null)

  async function confirm() {
    const problem = await onDelete()
    if (problem === null) onClose()
    else setError(problem)
  }

  const removed =
    changeCount === 0
      ? 'The scenario'
      : `The scenario and its ${changeCount} moved ${changeCount === 1 ? 'item' : 'items'}`

  return (
    <Dialog title={`Delete “${name}”?`} onClose={onClose}>
      <p className="mt-3 text-sm text-slate-500">
        {removed} will be removed. Your current setup stays the same. You can’t
        undo this.
      </p>
      {error && <DialogError>{error}</DialogError>}
      <DialogButtons onCancel={onClose}>
        <button
          type="button"
          disabled={busy}
          onClick={() => void confirm()}
          className={`${BUTTON} bg-rose-600 text-white hover:bg-rose-700`}
        >
          Delete scenario
        </button>
      </DialogButtons>
    </Dialog>
  )
}

function Dialog({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      className="m-auto w-full max-w-md rounded-2xl bg-white p-6 font-normal whitespace-normal text-slate-900 shadow-xl backdrop:bg-slate-900/50"
    >
      <div className="flex items-start justify-between gap-4">
        <h2 id={titleId} className="min-w-0 text-xl font-semibold break-words">
          {title}
        </h2>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="-mt-1 -mr-1 shrink-0 cursor-pointer rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600"
        >
          <CloseIcon />
        </button>
      </div>
      {children}
    </dialog>
  )
}

function DialogButtons({
  onCancel,
  children,
}: {
  onCancel: () => void
  children: ReactNode
}) {
  return (
    <div className="mt-5 flex justify-between gap-3 border-t border-slate-100 pt-5">
      <button type="button" onClick={onCancel} className={BUTTON_OUTLINE}>
        Cancel
      </button>
      {children}
    </div>
  )
}

function DialogError({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p
      id={id}
      role="alert"
      className="mt-2 text-sm font-normal whitespace-pre-line text-red-700"
    >
      {children}
    </p>
  )
}

function Icon({
  className = 'size-4',
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  )
}

function GearIcon() {
  return (
    <Icon>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </Icon>
  )
}

function PencilIcon() {
  return (
    <Icon>
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </Icon>
  )
}

function TrashIcon() {
  return (
    <Icon>
      <path d="M3 6h18" />
      <path d="M8 6V4h8v2" />
      <path d="M19 6l-1 14H6L5 6" />
      <path d="M10 11v5M14 11v5" />
    </Icon>
  )
}

function CloseIcon() {
  return (
    <Icon className="size-5">
      <path d="M18 6 6 18M6 6l12 12" />
    </Icon>
  )
}
