export function DashboardHeader() {
  return (
      <header className="flex h-20 items-center gap-4 border-b border-slate-200 bg-white px-6">
      <span className="text-3xl font-black tracking-tighter text-blue-900 italic">
        AVK
      </span>
        <div className="border-l border-slate-200 pl-4">
          <h1 className="text-xl font-semibold text-slate-900">
            Warehouse Dashboard
          </h1>
          <p className="text-sm text-slate-500">Magazijn Radeweg</p>
        </div>
      </header>
  )
}

const BUTTON =
    'inline-flex h-10 shrink-0 items-center gap-2 rounded-lg px-4 text-sm font-semibold disabled:cursor-not-allowed'

export function LayoutTabs() {
  return (
      <nav
          aria-label="Layouts"
          className="flex h-16 items-center gap-2 overflow-x-auto border-b border-slate-200 bg-white px-6"
      >
      <span
          aria-current="page"
          className="inline-flex h-10 shrink-0 items-center rounded-lg bg-blue-900 px-4 text-sm font-semibold text-white"
      >
        Layout 1 · Current
      </span>
        <button
            type="button"
            disabled
            className={`${BUTTON} text-blue-900 hover:bg-slate-50`}
        >
          <span aria-hidden="true">+</span> New layout
        </button>
        <div className="ml-auto flex gap-2">
          <button
              type="button"
              disabled
              className={`${BUTTON} border border-slate-300 text-slate-900`}
          >
            Compare layouts
          </button>
          <button
              type="button"
              disabled
              className={`${BUTTON} bg-blue-900 text-white`}
          >
            Import layout file
          </button>
        </div>
      </nav>
  )
}
