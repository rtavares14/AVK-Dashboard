import logo from '../assets/avk-logo.svg'

export function DashboardHeader() {
  return (
    <header className="flex h-20 items-center gap-4 border-b border-slate-200 bg-white px-6">
      <img src={logo} alt="AVK" className="h-10 w-auto" />
      <div className="border-l border-slate-200 pl-4">
        <h1 className="text-xl font-semibold text-slate-900">
          Warehouse Dashboard
        </h1>
        <p className="text-sm text-slate-500">Magazijn Radeweg</p>
      </div>
    </header>
  )
}
