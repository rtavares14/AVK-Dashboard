import { Router } from 'express'
import {
  getSettings,
  updateSettings,
} from '../controller/settingsController.ts'

export const settingsRoutes = Router()

settingsRoutes.get('/', getSettings)
settingsRoutes.put('/', updateSettings)
