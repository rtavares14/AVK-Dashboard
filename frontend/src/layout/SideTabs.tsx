export type SideTab = 'orders' | 'scenario'

export function SideTabs({
  value,
  showScenario,
  orderCount,
  onChange,
}: {
  value: SideTab
  showScenario: boolean
  orderCount: number | null
  onChange: (tab: SideTab) => void
}) {
  const tabs: { id: SideTab; label: string; count?: number | null }[] = [
    { id: 'orders', label: 'Orders', count: orderCount },
  ]
  if (showScenario) tabs.push({ id: 'scenario', label: 'Scenario' })

  return (
    <div
      role="tablist"
      aria-label="Side panel"
      className="grid shrink-0 auto-cols-fr grid-flow-col gap-1 rounded-xl bg-slate-100 p-1"
    >
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          id={`side-tab-${tab.id}`}
          data-testid={`side-tab-${tab.id}`}
          aria-selected={value === tab.id}
          aria-controls={`side-panel-${tab.id}`}
          onClick={() => onChange(tab.id)}
          className={`inline-flex h-10 items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-colors ${
            value === tab.id
              ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          {tab.label}
          {tab.count != null && (
            <span className="rounded-full bg-slate-200/80 px-2 text-xs text-slate-700 tabular-nums">
              {tab.count}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}
