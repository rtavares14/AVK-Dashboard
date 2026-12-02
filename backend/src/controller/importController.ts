import type { Request, Response } from 'express'
import { importWarehouseData } from '../service/orderService.ts'
import { getOrders } from '../datalayer/orderStore.ts'
import {
  parseExcelFile,
  type ParsedExcelFile,
} from '../service/excelParserService.ts'
import { findWarehouseOverview } from '../datalayer/warehouseStore.ts'
import { getDatabase } from '../datalayer/database.ts'

type ExcelFileType = 'bins' | 'items' | 'picks'

const REQUIRED_COLUMNS: Record<ExcelFileType, string[]> = {
  picks: [
    'Registering Date',
    'Entry Type',
    'Location Code',
    'Zone Code',
    'Bin Code',
    'Item No.',
    'Description',
    'Quantity',
    'Source No.',
    'Entry No.',
  ],
  items: ['No.', 'Description', 'Inventory', 'Value Class'],
  bins: [
    'Location Code',
    'Zone Code',
    'Bin Code',
    'Item No.',
    'Quantity (Base)',
  ],
}

function identifyExcelFile(file: ParsedExcelFile): ExcelFileType | null {
  if (file.data.length === 0) {
    return null
  }

  const columns = Object.keys(file.data[0])

  const hasColumns = (fileType: ExcelFileType) =>
    REQUIRED_COLUMNS[fileType].every((column) => columns.includes(column))

  // Check if the pick XSLX-file has all columns correctly.
  if (hasColumns('picks')) {
    return 'picks'
  }

  // Check if the items XSLX-file has all columns correctly.
  if (hasColumns('items')) {
    return 'items'
  }

  // Check if the bins XSLX-file has all columns correctly.
  if (hasColumns('bins')) {
    return 'bins'
  }

  return null
}

export async function getWarehouseDataController(_req: Request, res: Response) {
  try {
    const data = findWarehouseOverview()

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

export async function getOrdersController(_req: Request, res: Response) {
  try {
    const orders = getOrders()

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

function validateExcelColumns(
  file: ParsedExcelFile,
  fileType: ExcelFileType,
): void {
  const columns = Object.keys(file.data[0] ?? {})
  const missingColumns = REQUIRED_COLUMNS[fileType].filter(
    (column) => !columns.includes(column),
  )

  if (missingColumns.length > 0) {
    //If a missing column is found, return an error.
    throw new Error(
      `${file.fileName} is missing required columns: ${missingColumns.join(', ')}`,
    )
  }
}

export async function uploadWarehouseFilesController(
  req: Request,
  res: Response,
) {
  try {
    const uploadedFiles = req.files

    if (!Array.isArray(uploadedFiles) || uploadedFiles.length === 0) {
      // If no file is found, return an 400 error.
      return res.status(400).json({
        success: false,
        message: 'Please upload at least one XSLX-file.',
      })
    }

    const filesByType: Partial<Record<ExcelFileType, ParsedExcelFile>> = {}

    for (const uploadedFile of uploadedFiles) {
      if (!uploadedFile.originalname.toLowerCase().endsWith('.xlsx')) {
        // If a file is uploaded that is not an XSLX, return an 400 error.
        return res.status(400).json({
          success: false,
          message: `${uploadedFile.originalname} is not an .xlsx file.`,
        })
      }

      const parsedFile = parseExcelFile(
        uploadedFile.buffer,
        uploadedFile.originalname,
      )

      const fileType = identifyExcelFile(parsedFile)

      if (!fileType) {
        // If an XSLX-file does not have the correct column headers, throw an 400 error.
        return res.status(400).json({
          success: false,
          message: `Could not identify ${uploadedFile.originalname}. Check that its column headers match the expected Picks, Items, or Bin Contents format.`,
        })
      }

      validateExcelColumns(parsedFile, fileType)

      filesByType[fileType] = parsedFile
    }

    if (!filesByType.picks) {
      return res.status(400).json({
        success: false,
        message: 'A Picks file is required for every import.',
      })
    }

    const db = getDatabase()

    const rowsImported = await importWarehouseData(db, {
      bins: filesByType.bins,
      items: filesByType.items,
      picks: filesByType.picks,
    })

    const importedTypes = Object.keys(filesByType).join(', ')

    return res.status(200).json({
      // If everything goes well, return a 200 code.
      success: true,
      message: `Excel files imported successfully. Imported file types: ${importedTypes}.`,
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
