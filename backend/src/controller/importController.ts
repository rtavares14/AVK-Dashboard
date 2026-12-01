import type { Request, Response } from 'express'
import { getDatabase } from '../datalayer/database.ts'
import { parseExcelFile } from '../service/excelParserService.ts'
import { importWarehouseData, getOrders } from '../service/orderService.ts'
import { getWarehouseOverview } from '../service/warehouseService.ts'

const EXPECTED_FILES = {
  bins: 'Bin Contents List.xlsx',
  items: 'Items - LNS and value class.xlsx',
  picks: 'Picks 16-11..20-11.xlsx',
}

export async function getWarehouseDataController(req: Request, res: Response) {
  try {
    const data = await getWarehouseOverview()

    return res.status(200).json({
      success: true,
      message: 'Warehouse data retrieved successfully.',
      data,
    })
  } catch (error) {
    console.error('Warehouse data retrieval error:', error)

    return res.status(500).json({
      success: false,
      message:
        error instanceof Error
          ? error.message
          : 'Failed to retrieve warehouse data.',
    })
  }
}

export async function getOrdersController(req: Request, res: Response) {
  try {
    const db = getDatabase()
    const orders = await getOrders(db)

    return res.status(200).json({
      success: true,
      message: 'Orders retrieved successfully.',
      data: orders,
    })
  } catch (error) {
    console.error('Order retrieval error:', error)

    return res.status(500).json({
      success: false,
      message:
        error instanceof Error ? error.message : 'Failed to retrieve orders.',
    })
  }
}

export async function uploadWarehouseFilesController(
  req: Request,
  res: Response,
) {
  try {
    const uploadedFiles = req.files

    if (!Array.isArray(uploadedFiles) || uploadedFiles.length !== 3) {
      return res.status(400).json({
        success: false,
        message: 'Please upload all three Excel files.',
      })
    }

    const files = uploadedFiles

    const findFile = (fileName: string) =>
      files.find((file) => file.originalname === fileName)

    const binsFile = findFile(EXPECTED_FILES.bins)
    const itemsFile = findFile(EXPECTED_FILES.items)
    const picksFile = findFile(EXPECTED_FILES.picks)

    if (!binsFile || !itemsFile || !picksFile) {
      return res.status(400).json({
        success: false,
        message: 'One or more uploaded files have an unexpected filename.',
      })
    }

    // parseExcelFile is synchronous, so Promise.all is unnecessary.
    const bins = parseExcelFile(binsFile.buffer, binsFile.originalname)

    const items = parseExcelFile(itemsFile.buffer, itemsFile.originalname)

    const picks = parseExcelFile(picksFile.buffer, picksFile.originalname)

    const db = getDatabase()

    const rowsImported = await importWarehouseData(db, {
      bins,
      items,
      picks,
    })

    return res.status(200).json({
      success: true,
      message: 'Excel files imported into SQLite successfully.',
      rowsImported,
    })
  } catch (error) {
    console.error('Excel upload error:', error)

    return res.status(500).json({
      success: false,
      message:
        error instanceof Error
          ? error.message
          : 'Failed to process Excel files.',
    })
  }
}
