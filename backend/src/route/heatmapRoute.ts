import { Router } from 'express'
import { getHeatmapData } from '../controller/heatmapController.ts'

export const heatmapRoutes = Router()

heatmapRoutes.get('/', getHeatmapData)
