import { useState } from 'react'
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx'
import { BUTTON_OUTLINE, BUTTON_PRIMARY } from '../../components/styles.ts'
import { SettingsHeader } from './SettingsHeader.tsx'
import { SettingsNav } from './SettingsNav.tsx'
import { ForkliftSection } from './sections/ForkliftSection.tsx'
import { HandlingSection } from './sections/HandlingSection.tsx'
import { HeatMapSection } from './sections/HeatMapSection.tsx'
import { ProductClassesSection } from './sections/ProductClassesSection.tsx'
import { RackLevelsSection } from './sections/RackLevelsSection.tsx'
import { useSettings } from './useSettings.ts'
import { UnknownLocationsSection } from './sections/UnknownLocationsSection.tsx'

const SECTIONS = [
  { id: 'product-classes', label: 'Product classes' },
  { id: 'forklift', label: 'Forklift' },
  { id: 'rack-levels', label: 'Rack levels' },
  { id: 'handling', label: 'Handling & loading dock' },
  { id: 'unknown-locations', label: 'Unknown locations' },
  { id: 'heat-map', label: 'Heat map' },
]

export function SettingsPage() {
  const { settings, change, save, resetToDefaults, canSave, error } =
    useSettings()
  const [confirmReset, setConfirmReset] = useState(false)

  return (
    <div
      data-testid="settings-page"
      className="flex min-h-screen flex-col bg-slate-100 text-slate-900"
    >
      <SettingsHeader />
      <div className="flex flex-1 flex-col lg:flex-row">
        <SettingsNav sections={SECTIONS} />
        <form
          className="flex-1 bg-white px-6 lg:px-8"
          onSubmit={(e) => {
            e.preventDefault()
            void save()
          }}
        >
          {settings && (
            <>
              <ProductClassesSection settings={settings} onChange={change} />
              <ForkliftSection settings={settings} onChange={change} />
              <RackLevelsSection settings={settings} onChange={change} />
              <HandlingSection settings={settings} onChange={change} />
              <UnknownLocationsSection settings={settings} onChange={change} />
              <HeatMapSection settings={settings} onChange={change} />
            </>
          )}
          <footer className="flex flex-wrap items-center gap-3 py-6">
            <p
              role="alert"
              className="mr-auto text-sm whitespace-pre-line text-red-700"
            >
              {error}
            </p>
            <button
              type="button"
              disabled={!canSave}
              onClick={() => setConfirmReset(true)}
              className={BUTTON_OUTLINE}
            >
              Reset to defaults
            </button>
            <a href="#dashboard" className={BUTTON_OUTLINE}>
              Cancel
            </a>
            <button
              type="submit"
              disabled={!canSave}
              className={BUTTON_PRIMARY}
            >
              Save changes
            </button>
          </footer>
          <ConfirmDialog
            open={confirmReset}
            title="Reset to defaults?"
            message="All settings go back to their default values and are saved right away. This cannot be undone."
            confirmLabel="Yes, reset"
            onConfirm={() => {
              setConfirmReset(false)
              void resetToDefaults()
            }}
            onCancel={() => setConfirmReset(false)}
          />
        </form>
      </div>
    </div>
  )
}
