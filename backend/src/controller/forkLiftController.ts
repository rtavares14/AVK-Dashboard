import type { Request, Response } from 'express'
import { getForkLifts } from '../service/forkLiftService.ts'

export function getForkLiftList(_req: Request, res: Response) {
  res.json(getForkLifts())
}
