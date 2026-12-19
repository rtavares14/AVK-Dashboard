import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import type { ScenarioInfo } from '../../services/scenarioService.ts'
import { ScenarioMenu } from './ScenarioMenu.tsx'
import { SCENARIO_NAME_MAX_LENGTH } from './scenarioName.ts'

const NAME = 'max-w-48 truncate'

const BUTTON =
  'inline-flex h-10 shrink-0 items-center gap-2 rounded-lg px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50'

interface Props {
  scenarios: ScenarioInfo[] | null
  activeId: number | null
  changeCount: number
  busy: boolean
  onSelect: (id: number) => void
  onCreate: (name: string, copyFrom?: number) => Promise<boolean>
  comparing: boolean
  onCompare: () => void
  onRename: (id: number, name: string) => Promise<string | null>
  onDelete: (id: number) => Promise<string | null>
}

export function ScenarioTabs({
  scenarios,
  activeId,
  changeCount,
  busy,
  onSelect,
  onCreate,
  comparing,
  onCompare,
  onRename,
  onDelete,
}: Props) {
  const [showForm, setShowForm] = useState(false)
  const [name, setName] = useState('')
  const [copyFrom, setCopyFrom] = useState<number | undefined>(undefined)
  const { listRef, mask } = useScrollFade()

  if (!scenarios) return null

  const baseline = scenarios.find((scenario) => scenario.isBaseline)
  const active =
    scenarios.find((scenario) => scenario.id === activeId) ?? baseline

  const source = copyFrom ?? baseline?.id

  function close() {
    setName('')
    setCopyFrom(undefined)
    setShowForm(false)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (name.trim() === '' || busy) return
    if (await onCreate(name.trim(), source)) close()
  }

  return (
    <nav
      aria-label="Scenarios"
      className="flex min-w-0 flex-1 items-center gap-2"
    >
      <div
        ref={listRef}
        style={mask}
        className="flex min-w-0 items-center gap-2 overflow-x-auto [scrollbar-width:none]"
      >
        {scenarios.map((scenario) =>
          scenario.id === active?.id && !comparing ? (
            <span
              key={`${scenario.id}-${scenario.name}`}
              aria-current="page"
              ref={scrollIntoView}
              className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-blue-900 pl-4 text-sm font-semibold text-white ${
                scenario.isBaseline ? 'pr-4' : 'pr-1.5'
              }`}
            >
              <span title={scenario.name} className={NAME}>
                {scenario.name}
              </span>
              {!scenario.isBaseline && (
                <ScenarioMenu
                  scenario={scenario}
                  changeCount={changeCount}
                  busy={busy}
                  onRename={(newName) => onRename(scenario.id, newName)}
                  onDelete={() => onDelete(scenario.id)}
                />
              )}
            </span>
          ) : (
            <button
              key={scenario.id}
              type="button"
              onClick={() => onSelect(scenario.id)}
              title={scenario.name}
              className={`${BUTTON} text-blue-900 hover:bg-slate-50`}
            >
              <span className={NAME}>{scenario.name}</span>
            </button>
          ),
        )}
      </div>

      {showForm ? (
        <form
          className="flex shrink-0 items-center gap-2"
          onSubmit={(event) => void submit(event)}
        >
          <input
            aria-label="Scenario name"
            placeholder="Scenario name"
            // oxlint-disable-next-line jsx-a11y/no-autofocus
            autoFocus
            maxLength={SCENARIO_NAME_MAX_LENGTH}
            value={name}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') close()
            }}
            className="h-10 w-72 rounded-lg border border-slate-300 pr-14 pl-3 text-sm focus:outline-2 focus:outline-blue-600"
          />
          <span
            aria-live="polite"
            className={`-ml-14 w-12 shrink-0 text-right text-xs tabular-nums ${
              name.length >= SCENARIO_NAME_MAX_LENGTH
                ? 'font-semibold text-amber-700'
                : 'text-slate-400'
            }`}
          >
            {name.length}/{SCENARIO_NAME_MAX_LENGTH}
          </span>
          <select
            aria-label="Copy from"
            value={source ?? ''}
            onChange={(event) => setCopyFrom(Number(event.target.value))}
            className="h-10 max-w-56 truncate rounded-lg border border-slate-300 bg-white px-2 text-sm"
          >
            {scenarios.map((scenario) => (
              <option key={scenario.id} value={scenario.id}>
                Copy of {scenario.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={busy || name.trim() === ''}
            className={`${BUTTON} bg-blue-900 text-white hover:bg-blue-800`}
          >
            Create
          </button>
          <button
            type="button"
            onClick={close}
            className={`${BUTTON} border border-slate-300 text-slate-900`}
          >
            Cancel
          </button>
        </form>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => setShowForm(true)}
          className={`${BUTTON} text-blue-600 hover:bg-slate-50`}
        >
          <span aria-hidden="true">+</span> New scenario
        </button>
      )}

      <button
        type="button"
        disabled={scenarios.length < 2}
        aria-pressed={comparing}
        onClick={onCompare}
        className={`${BUTTON} ml-auto ${
          comparing
            ? 'bg-blue-900 text-white'
            : 'border border-slate-300 text-slate-900'
        }`}
      >
        Compare scenarios
      </button>
    </nav>
  )
}

const FADE = '3rem'

function useScrollFade() {
  const [edges, setEdges] = useState({ left: false, right: false })

  const listRef = useCallback((list: HTMLDivElement | null) => {
    if (!list) return undefined
    const update = () =>
      setEdges({
        left: list.scrollLeft > 1,
        right: list.scrollLeft + list.clientWidth < list.scrollWidth - 1,
      })
    const scrollSideways = (event: WheelEvent) => {
      if (list.scrollWidth <= list.clientWidth) return
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return
      event.preventDefault()
      list.scrollLeft += event.deltaY
    }
    update()
    const resized = new ResizeObserver(update)
    resized.observe(list)
    const changed = new MutationObserver(update)
    changed.observe(list, { childList: true, subtree: true })
    list.addEventListener('scroll', update)
    list.addEventListener('wheel', scrollSideways, { passive: false })
    return () => {
      resized.disconnect()
      changed.disconnect()
      list.removeEventListener('scroll', update)
      list.removeEventListener('wheel', scrollSideways)
    }
  }, [])

  const start = edges.left ? `transparent, black ${FADE}` : 'black'
  const end = edges.right ? `black calc(100% - ${FADE}), transparent` : 'black'
  const mask =
    edges.left || edges.right
      ? { maskImage: `linear-gradient(to right, ${start}, ${end})` }
      : undefined

  return { listRef, mask }
}

function scrollIntoView(element: HTMLElement | null) {
  element?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}
