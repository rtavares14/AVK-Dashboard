import type { Settings } from '../../services/settingsService.ts'

export type { Settings }

// Every section gets the settings and sends back only what it changed.
export interface SectionProps {
  settings: Settings
  onChange: (changes: Partial<Settings>) => void
}
