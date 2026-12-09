import type { Request, Response } from 'express'
import { findOrderDays } from '../datalayer/orderStore.ts'
import { planDayRoutes } from '../service/pickRouteService.ts'
import { relocationsFor, ScenarioError } from '../service/scenarioService.ts'

export function getOrders(req: Request, res: Response) {
  const { date, scenario } = req.query
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    res.status(400).json({ message: 'Give the day as ?date=YYYY-MM-DD.' })
    return
  }
  if (scenario === undefined) {
    res.json(planDayRoutes(date))
    return
  }
  try {
    res.json(planDayRoutes(date, relocationsFor(Number(scenario))))
  } catch (error) {
    if (!(error instanceof ScenarioError)) throw error
    res.status(error.status).json({ message: error.message })
  }
}

export function getOrderDays(_req: Request, res: Response) {
  res.json({ days: findOrderDays() })
}
