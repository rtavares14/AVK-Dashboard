import { useEffect, useState } from 'react'
import { errorText } from '../../services/apiClient.ts'
import { getSettings, saveSettings } from '../../services/settingsService.ts'
import { DEFAULT_SETTINGS, withDefaults, type Settings } from './settings.ts'

type Status = { ok: boolean; text: string } | null

// Loads the saved settings and keeps the edits until they are saved.
export function useSettings() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  // Saving before the load finishes would overwrite the saved values
  const [loaded, setLoaded] = useState(false)
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState<Status>(null)

  useEffect(() => {
    getSettings().then(
      (stored) => {
        setSettings(withDefaults(stored))
        setLoaded(true)
      },
      (error) =>
        setStatus({
          ok: false,
          text: `Could not load the settings: ${errorText(error)}`,
        }),
    )
  }, [])

  const change = (changes: Partial<Settings>) =>
    setSettings((current) => ({ ...current, ...changes }))

  async function saveAndLeave(values: Settings) {
    setSaving(true)
    try {
      await saveSettings(values)
      // Back to the dashboard, which loads the saved colours again
      location.hash = 'dashboard'
    } catch (error) {
      setStatus({ ok: false, text: errorText(error) })
    } finally {
      setSaving(false)
    }
  }

  return {
    settings,
    change,
    save: () => saveAndLeave(settings),
    resetToDefaults: () => saveAndLeave(DEFAULT_SETTINGS),
    canSave: loaded && !saving,
    status,
  }
}
