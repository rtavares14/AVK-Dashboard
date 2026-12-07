import type { Request, Response } from 'express'
import { ScenarioError } from '../service/scenarioService.ts'
import {
  createScenario,
  getScenario,
  getScenarioList,
  moveItem,
  undoMove,
} from '../service/scenarioService.ts'

function scenarioId(req: Request): number {
  const id = Number(req.params.id)
  return Number.isInteger(id) ? id : Number.NaN
}

function sendError(res: Response, error: unknown) {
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

export function postMove(req: Request, res: Response) {
  try {
    res.status(201).json(moveItem(scenarioId(req), req.body))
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
