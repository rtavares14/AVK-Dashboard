import type { Request, Response } from 'express'
import { planDayRoutes } from '../service/pickRouteService.ts'

// Every order of one day with its route and estimated pick time
export function getOrders(req: Request, res: Response) {
  const date = req.query.date
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    res.status(400).json({ message: 'Give the day as ?date=YYYY-MM-DD.' })
    return
  }
  res.json(planDayRoutes(date))
}
