import { apiGet, apiPut } from './apiClient.ts'

// Mirrors backend/src/model/settings.ts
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

type NullableKey =
  'palletTimeS' | 'levelHeightM' | 'heatmapMediumFrom' | 'heatmapHighFrom'

// The database row: these columns stay empty until the first save
export type StoredSettings = Omit<Settings, NullableKey> & {
  id: number
} & { [K in NullableKey]: number | null }

export function getSettings(): Promise<StoredSettings> {
  return apiGet<StoredSettings>('/settings')
}

export function saveSettings(settings: Settings): Promise<StoredSettings> {
  return apiPut<StoredSettings>('/settings', settings)
}
