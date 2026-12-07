import { Router } from 'express'
import {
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
scenarioRoutes.post('/:id/moves', postMove)
scenarioRoutes.post('/:id/undo', postUndo)
