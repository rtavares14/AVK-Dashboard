// Mirrors the backend Settings row (backend/src/datalayer/schema.ts).
export interface Settings {
  forkliftSpeedMS: number
  levelTimesS: number[]
  handlingTimeS: number
  palletTimeS: number
  dockTimeS: number
  levelHeightM: number
  colourA: string
  colourB: string
  colourC: string
  colourEmpty: string
  colourMixed: string
  heatmapMediumFrom: number
  heatmapHighFrom: number
}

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
