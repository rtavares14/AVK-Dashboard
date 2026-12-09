import { Router } from 'express'
import {
  getSettings,
  resetToDefaults,
  updateSettings,
} from '../controller/settingsController.ts'

export const settingsRoutes = Router()

settingsRoutes.get('/', getSettings)
settingsRoutes.put('/', updateSettings)
settingsRoutes.post('/reset', resetToDefaults)
