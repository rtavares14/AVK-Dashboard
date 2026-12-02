const BUTTON =
  'inline-flex h-10 shrink-0 items-center gap-2 rounded-lg px-4 text-sm font-semibold disabled:cursor-not-allowed'

export function ScenarioTabs() {
  return (
    <nav aria-label="Scenarios" className="flex flex-1 items-center gap-2">
      <span
        aria-current="page"
        className="inline-flex h-10 shrink-0 items-center rounded-lg bg-blue-900 px-4 text-sm font-semibold text-white"
      >
        Current setup
      </span>
      <button
        type="button"
        disabled
        className={`${BUTTON} text-blue-900 hover:bg-slate-50`}
      >
        <span aria-hidden="true">+</span> New scenario
      </button>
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
