import { useState } from 'react'
import type { FormEvent } from 'react'
import type { ScenarioInfo } from '../../services/scenarioService.ts'

export const SCENARIO_NAME_MAX_LENGTH = 30

const NAME = 'max-w-48 truncate'

const BUTTON =
  'inline-flex h-10 shrink-0 items-center gap-2 rounded-lg px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50'

interface Props {
  scenarios: ScenarioInfo[] | null
  activeId: number | null
  busy: boolean
  onSelect: (id: number) => void
  onCreate: (name: string, copyFrom?: number) => Promise<boolean>
}

export function ScenarioTabs({
  scenarios,
  activeId,
  busy,
  onSelect,
  onCreate,
}: Props) {
  const [showForm, setShowForm] = useState(false)
  const [name, setName] = useState('')
  const [copyFrom, setCopyFrom] = useState<number | undefined>(undefined)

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
    <nav aria-label="Scenarios" className="flex flex-1 items-center gap-2">
      {scenarios.map((scenario) =>
        scenario.id === active?.id ? (
          <span
            key={scenario.id}
            aria-current="page"
            title={scenario.name}
            className="inline-flex h-10 shrink-0 items-center rounded-lg bg-blue-900 px-4 text-sm font-semibold text-white"
          >
            <span className={NAME}>{scenario.name}</span>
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
          className={`${BUTTON} text-blue-900 hover:bg-slate-50`}
        >
          <span aria-hidden="true">+</span> New scenario
        </button>
      )}

      <button
        type="button"
        disabled
        className={`${BUTTON} ml-auto border border-slate-300 text-slate-900`}
      >
        Compare scenarios
      </button>
    </nav>
  )
}
