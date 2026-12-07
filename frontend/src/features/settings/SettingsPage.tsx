import { useState } from 'react'
import { BUTTON_OUTLINE, BUTTON_PRIMARY } from '../../components/styles.ts'
import { DEFAULT_SETTINGS, type Settings } from './settings.ts'
import { SettingsHeader } from './SettingsHeader.tsx'
import { SettingsNav } from './SettingsNav.tsx'
import { ForkliftSection } from './sections/ForkliftSection.tsx'
import { HandlingSection } from './sections/HandlingSection.tsx'
import { HeatMapSection } from './sections/HeatMapSection.tsx'
import { ProductClassesSection } from './sections/ProductClassesSection.tsx'
import { RackLevelsSection } from './sections/RackLevelsSection.tsx'

const SECTIONS = [
  { id: 'product-classes', label: 'Product classes' },
  { id: 'forklift', label: 'Forklift' },
  { id: 'rack-levels', label: 'Rack levels' },
  { id: 'handling', label: 'Handling & loading dock' },
  { id: 'heat-map', label: 'Heat map' },
]

export function SettingsPage() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const onChange = (changes: Partial<Settings>) =>
    setSettings((current) => ({ ...current, ...changes }))
  const section = { settings, onChange }

  return (
    <div className="flex min-h-screen flex-col bg-slate-100 text-slate-900">
      <SettingsHeader />
      <div className="flex flex-1 flex-col lg:flex-row">
        <SettingsNav sections={SECTIONS} />
        <form
          className="flex-1 bg-white px-6 lg:px-8"
          onSubmit={(e) => e.preventDefault()}
        >
          <ProductClassesSection {...section} />
          <ForkliftSection {...section} />
          <RackLevelsSection {...section} />
          <HandlingSection {...section} />
          <HeatMapSection {...section} />
          <footer className="flex flex-wrap items-center gap-3 py-6">
            <p className="mr-auto text-xs text-slate-500">
              Changes are not saved yet.
            </p>
            <button
              type="button"
              onClick={() => setSettings(DEFAULT_SETTINGS)}
              className={BUTTON_OUTLINE}
            >
              Reset to defaults
            </button>
            <a href="#dashboard" className={BUTTON_OUTLINE}>
              Cancel
            </a>
            {/* shortcut: saving is off until the backend has a settings route */}
            <button type="submit" disabled className={BUTTON_PRIMARY}>
              Save changes
            </button>
          </footer>
        </form>
      </div>
    </div>
  )
}
