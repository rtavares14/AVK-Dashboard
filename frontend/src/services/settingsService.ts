import { apiGet, apiPost, apiPut } from './apiClient.ts'

// Mirrors backend/src/model/settings.ts
export interface Settings {
  forkliftSpeedMS: number
  levelTimesS: number[]
  handlingTimeS: number
  dockTimeS: number
  levelHeightM: number
  colourA: string
  colourB: string
  colourC: string
  colourEmpty: string
  colourMixed: string
  heatmapMediumFrom: number
  heatmapHighFrom: number
  unknownLocationDriveTimeS: number
  unknownLocationReturnTimeS: number
  unknownLocationPickTimeS: number
}

// The backend sends the row id too, but does not accept it back
export async function getSettings(): Promise<Settings> {
  const { id: _id, ...settings } = await apiGet<Settings & { id: number }>(
    '/settings',
  )
  return settings
}

export async function saveSettings(settings: Settings): Promise<void> {
  await apiPut('/settings', settings)
}

// The defaults live in the database
export async function resetSettings(): Promise<void> {
  await apiPost('/settings/reset', {})
}
