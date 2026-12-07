import { useState } from 'react'
import type { FormEvent } from 'react'
import type { ScenarioInfo } from '../../services/scenarioService.ts'

const BUTTON =
  'inline-flex h-10 shrink-0 items-center gap-2 rounded-lg px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50'

interface Props {
  scenarios: ScenarioInfo[] | null
  activeId: number | null
  busy: boolean
  onSelect: (id: number) => void
  onCreate: (name: string, copyFrom?: number) => void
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

  function submit(event: FormEvent) {
    event.preventDefault()
    if (name.trim() === '') return
    onCreate(name.trim(), copyFrom)
    setName('')
    setCopyFrom(undefined)
    setShowForm(false)
  }

  return (
    <nav aria-label="Scenarios" className="flex flex-1 items-center gap-2">
      {scenarios.map((scenario) =>
        scenario.id === active?.id ? (
          <span
            key={scenario.id}
            aria-current="page"
            className="inline-flex h-10 shrink-0 items-center rounded-lg bg-blue-900 px-4 text-sm font-semibold text-white"
          >
            {scenario.name}
          </span>
        ) : (
          <button
            key={scenario.id}
            type="button"
            onClick={() => onSelect(scenario.id)}
            className={`${BUTTON} text-blue-900 hover:bg-slate-50`}
          >
            {scenario.name}
          </button>
        ),
      )}

      {showForm ? (
        <form className="flex shrink-0 items-center gap-2" onSubmit={submit}>
          <input
            aria-label="Scenario name"
            placeholder="Scenario name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="h-10 w-44 rounded-lg border border-slate-300 px-3 text-sm"
          />
          <select
            aria-label="Copy from"
            value={copyFrom ?? ''}
            onChange={(event) =>
              setCopyFrom(
                event.target.value === ''
                  ? undefined
                  : Number(event.target.value),
              )
            }
            className="h-10 rounded-lg border border-slate-300 bg-white px-2 text-sm"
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
            onClick={() => setShowForm(false)}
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
