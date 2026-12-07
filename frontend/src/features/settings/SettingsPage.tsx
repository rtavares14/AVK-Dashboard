import { DashboardHeader } from '../../layout/DashboardHeader.tsx'
import { Panel } from '../../layout/Panel.tsx'

export function SettingsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-100 text-slate-900">
      <DashboardHeader />
      <main className="mx-auto w-full max-w-3xl p-4 sm:p-6">
        <a
          href="#dashboard"
          className="text-sm font-medium text-blue-700 hover:underline"
        >
          ← Back to dashboard
        </a>
        <Panel
          title="Settings"
          description="Configure the warehouse dashboard."
          className="mt-4"
        />
      </main>
    </div>
  )
}
