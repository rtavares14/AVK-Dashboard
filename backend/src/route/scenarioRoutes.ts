import { Router } from 'express'
import {
  getPickingTimes,
  getScenarioDetail,
  listScenarios,
  patchScenario,
  postMove,
  postScenario,
  postUndo,
  removeScenario,
} from '../controller/scenarioController.ts'

export const scenarioRoutes = Router()

scenarioRoutes.get('/', listScenarios)
scenarioRoutes.post('/', postScenario)
scenarioRoutes.get('/:id', getScenarioDetail)
scenarioRoutes.patch('/:id', patchScenario)
scenarioRoutes.delete('/:id', removeScenario)
scenarioRoutes.get('/:id/picking-times', getPickingTimes)
scenarioRoutes.post('/:id/moves', postMove)
scenarioRoutes.post('/:id/undo', postUndo)
