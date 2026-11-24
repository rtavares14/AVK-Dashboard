import type { Request, Response } from 'express'
import { getRacks } from '../service/rackService.ts'

export function getRackList(_req: Request, res: Response) {
  res.json(getRacks())
}
