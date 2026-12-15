import type { ReactNode } from 'react'
import logo from '../assets/avk-logo.svg'

// children are shown on the right, before the settings button
export function DashboardHeader({ children }: { children?: ReactNode }) {
  return (
    <header className="flex h-20 items-center gap-4 border-b border-slate-200 bg-white px-6">
      <a href="#dashboard">
        <img src={logo} alt="AVK" className="h-10 w-auto" />
      </a>
      <div className="border-l border-slate-200 pl-4">
        <h1 className="text-xl font-semibold text-slate-900">
          Warehouse Dashboard
        </h1>
        <p className="text-sm text-slate-500">Magazijn Radeweg</p>
      </div>
      <div className="ml-auto flex min-w-0 items-center gap-5">
        {children}
        <a
          href="#settings"
          aria-label="Settings"
          title="Settings"
          className="shrink-0 rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-6 w-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </a>
      </div>
    </header>
  )
}
