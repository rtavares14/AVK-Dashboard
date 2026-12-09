import logo from '../../assets/avk-logo.svg'
import { BUTTON_OUTLINE } from '../../components/styles.ts'

export function SettingsHeader() {
  return (
    <header className="flex items-center gap-6 border-b border-slate-200 bg-white px-6 py-4">
      <img src={logo} alt="AVK" className="h-10 w-auto" />
      <div className="border-l border-slate-200 pl-6">
        <h1 className="text-2xl font-semibold text-slate-900">Settings</h1>
        <p className="text-sm text-slate-500">
          Set the colours and the values used to calculate picking time. Changes
          apply to every layout.
        </p>
      </div>
      <a href="#dashboard" className={`${BUTTON_OUTLINE} ml-auto`}>
        ← Back to dashboard
      </a>
    </header>
  )
}
