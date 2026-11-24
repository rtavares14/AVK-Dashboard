import type { Request, Response } from 'express'
import { getHeatmap } from '../service/heatmapService.ts'

export function getHeatmapData(_req: Request, res: Response) {
  res.json(getHeatmap())
}
