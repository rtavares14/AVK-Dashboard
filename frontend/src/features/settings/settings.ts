import type {
  Settings,
  StoredSettings,
} from '../../services/settingsService.ts'

export type { Settings }

// Every section gets the settings and sends back only what it changed.
export interface SectionProps {
  settings: Settings
  onChange: (changes: Partial<Settings>) => void
}

// Same defaults as the settings migration. palletTimeS, levelHeightM and the
// heat map values have no default in the database, so these are placeholders.
export const DEFAULT_SETTINGS: Settings = {
  forkliftSpeedMS: 2,
  levelTimesS: [0, 6, 10, 15, 23, 27, 30, 32],
  handlingTimeS: 15,
  palletTimeS: 45,
  dockTimeS: 45,
  levelHeightM: 1.2,
  colourA: '#93c2b0',
  colourB: '#e3c27d',
  colourC: '#a99ad3',
  colourEmpty: '#c4c9cf',
  colourMixed: '#d99d8b',
  heatmapMediumFrom: 5,
  heatmapHighFrom: 20,
}

// Fills the columns that are still empty and drops the id, which the
// backend does not accept back.
export function withDefaults({ id: _id, ...stored }: StoredSettings): Settings {
  return {
    ...stored,
    palletTimeS: stored.palletTimeS ?? DEFAULT_SETTINGS.palletTimeS,
    levelHeightM: stored.levelHeightM ?? DEFAULT_SETTINGS.levelHeightM,
    heatmapMediumFrom:
      stored.heatmapMediumFrom ?? DEFAULT_SETTINGS.heatmapMediumFrom,
    heatmapHighFrom: stored.heatmapHighFrom ?? DEFAULT_SETTINGS.heatmapHighFrom,
  }
}
