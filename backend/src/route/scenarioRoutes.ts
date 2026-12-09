import { Router } from 'express'
import {
  getPickingTimes,
  getScenarioDetail,
  listScenarios,
  postMove,
  postScenario,
  postUndo,
} from '../controller/scenarioController.ts'

export const scenarioRoutes = Router()

scenarioRoutes.get('/', listScenarios)
scenarioRoutes.post('/', postScenario)
scenarioRoutes.get('/:id', getScenarioDetail)
scenarioRoutes.get('/:id/picking-times', getPickingTimes)
scenarioRoutes.post('/:id/moves', postMove)
scenarioRoutes.post('/:id/undo', postUndo)
