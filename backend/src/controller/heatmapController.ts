import type { Request, Response } from 'express'
import { getDayHeatmap } from '../service/heatmapService.ts'
import { writeLog } from '../middleware/requestLogger.ts'

// GET /api/heatmap?date=2026-11-20; without a date the last day is used
export function getHeatmapData(req: Request, res: Response) {
  const { date } = req.query
  if (
    date !== undefined &&
    (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date))
  ) {
    res.status(400).json({ message: 'The date must look like 2026-11-20.' })
    return
  }

  try {
    res.json(getDayHeatmap(date))
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    writeLog(
      'ERROR',
      `getHeatmapData: Failed to get heatmap ${date}: ${error instanceof Error ? error.message : String(error)}`,
    )
    res.status(500).json({ message: `Could not build the heat map. ${reason}` })
  }
}
