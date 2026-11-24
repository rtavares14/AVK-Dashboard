import type { Request, Response } from 'express'
import { getWarehouseOverview } from '../service/warehouseService.ts'

export function getWarehouse(_req: Request, res: Response) {
  res.json(getWarehouseOverview())
}
