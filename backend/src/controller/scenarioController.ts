import type { Request, Response } from 'express'
import { ScenarioError } from '../service/scenarioService.ts'
import {
  createScenario,
  deleteScenario,
  getScenario,
  getScenarioList,
  getScenarioPickingTimes,
  moveItems,
  renameScenario,
  undoMove,
} from '../service/scenarioService.ts'

function scenarioId(req: Request): number {
  const id = Number(req.params.id)
  return Number.isInteger(id) ? id : Number.NaN
}

export function sendError(res: Response, error: unknown) {
  if (error instanceof ScenarioError) {
    res.status(error.status).json({
      message: error.message,
      issues: error.issues,
    })
    return
  }
  throw error
}

export function listScenarios(_req: Request, res: Response) {
  res.json({ scenarios: getScenarioList() })
}

export function postScenario(req: Request, res: Response) {
  try {
    res.status(201).json(createScenario(req.body))
  } catch (error) {
    sendError(res, error)
  }
}

export function getScenarioDetail(req: Request, res: Response) {
  try {
    res.json(getScenario(scenarioId(req)))
  } catch (error) {
    sendError(res, error)
  }
}

export function patchScenario(req: Request, res: Response) {
  try {
    res.json(renameScenario(scenarioId(req), req.body ?? {}))
  } catch (error) {
    sendError(res, error)
  }
}

export function removeScenario(req: Request, res: Response) {
  try {
    deleteScenario(scenarioId(req))
    res.status(204).end()
  } catch (error) {
    sendError(res, error)
  }
}

export function postMove(req: Request, res: Response) {
  try {
    res.status(201).json(moveItems(scenarioId(req), req.body))
  } catch (error) {
    sendError(res, error)
  }
}

export function postUndo(req: Request, res: Response) {
  try {
    res.json(undoMove(scenarioId(req)))
  } catch (error) {
    sendError(res, error)
  }
}

export function getPickingTimes(req: Request, res: Response) {
  try {
    res.json(getScenarioPickingTimes(scenarioId(req), req.query.date))
  } catch (error) {
    sendError(res, error)
  }
}
