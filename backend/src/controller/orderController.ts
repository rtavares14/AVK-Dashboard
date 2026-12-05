import type { Request, Response } from 'express'
import { findOrders } from '../datalayer/orderStore.ts'
import { importOrdersFile } from '../service/orderService.ts'
import { sendImportFailure, uploadedFileName } from './importResponse.ts'

export function getOrders(_req: Request, res: Response) {
  const orders = findOrders()

  res.json({
    success: true,
    message: 'Orders retrieved successfully.',
    data: orders,
  })
}

export async function uploadOrders(req: Request, res: Response) {
  const fileLabel = uploadedFileName(req) ?? 'the uploaded Picks file'

  // The body is only a Buffer when the file was sent as raw bytes.
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
    return res.status(400).json({
      message: `Import of ${fileLabel} failed: send the Excel file as the request body.`,
      issues: [],
    })
  }

  if (!fileLabel.toLowerCase().endsWith('.xlsx')) {
    return res.status(400).json({
      message: `Import of ${fileLabel} failed: the file must be an .xlsx file.`,
      issues: [],
    })
  }

  try {
    const result = await importOrdersFile(req.body)

    if (!result.ok) {
      sendImportFailure(
        res,
        fileLabel,
        result.issues,
        'The orders are unchanged.',
      )
      return
    }

    return res.status(201).json({
      orderCount: result.orderCount,
      rowsImported: result.rowsImported,
    })
  } catch (error) {
    console.error('Orders import error:', error)

    return res.status(500).json({
      message:
        error instanceof Error ? error.message : 'Failed to import orders.',
      issues: [],
    })
  }
}
