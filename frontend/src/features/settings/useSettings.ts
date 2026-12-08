import { useEffect, useState } from 'react'
import { errorText } from '../../services/apiClient.ts'
import {
  getSettings,
  resetSettings,
  saveSettings,
} from '../../services/settingsService.ts'
import type { Settings } from './settings.ts'

// Loads the saved settings and keeps the edits until they are saved.
export function useSettings() {
  // null until loaded, so nothing can be saved over the stored values
  const [settings, setSettings] = useState<Settings | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    getSettings().then(setSettings, (e) =>
      setError(`Could not load the settings: ${errorText(e)}`),
    )
  }, [])

  const change = (changes: Partial<Settings>) =>
    setSettings((current) => current && { ...current, ...changes })

  async function runAndLeave(request: () => Promise<void>) {
    setSaving(true)
    try {
      await request()
      // Back to the dashboard, which loads the saved colours again
      location.hash = 'dashboard'
    } catch (e) {
      setError(errorText(e))
    } finally {
      setSaving(false)
    }
  }

  return {
    settings,
    change,
    save: () => runAndLeave(() => saveSettings(settings!)),
    resetToDefaults: () => runAndLeave(resetSettings),
    canSave: settings !== null && !saving,
    error,
  }
}
