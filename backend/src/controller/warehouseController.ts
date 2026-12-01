import type { Request, Response } from 'express'
import { getWarehouseOverview } from '../service/warehouseService.ts'

export async function getWarehouse(_req: Request, res: Response) {
  try {
    const data = await getWarehouseOverview()

    res.status(200).json({
      success: true,
      message: 'Warehouse data retrieved successfully.',
      data,
    })
  } catch (error) {
    console.error('Error retrieving warehouse overview:', error)

    res.status(500).json({
      success: false,
      message: 'Failed to retrieve warehouse data.',
    })
  }
}
