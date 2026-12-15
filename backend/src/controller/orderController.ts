import type { Request, Response } from 'express'
import { findOrderProductsOnDate } from '../datalayer/orderStore.ts'
import { planDayRoutes } from '../service/pickRouteService.ts'
import { importOrdersFile } from '../service/orderService.ts'
import { sendImportFailure, uploadedFileName } from './importResponse.ts'
import { writeLog } from '../middleware/requestLogger.ts'
import { planOrderRoute } from '../service/pickRouteService.ts'

export function getOrders(req: Request, res: Response) {
  const date = req.query.date

  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    writeLog('WARN', 'getOrders: Invalid or missing date parameter.')

    res.status(400).json({
      message: 'Give the day as ?date=YYYY-MM-DD.',
    })
    return
  }

  try {
    const routePlan = planDayRoutes(date)
    const productLines = findOrderProductsOnDate(date)

    // Group product lines by their parent order.
    const productsByOrderId = new Map<number, typeof productLines>()

    for (const line of productLines) {
      const existing = productsByOrderId.get(line.orderId) ?? []
      existing.push(line)
      productsByOrderId.set(line.orderId, existing)
    }

    // Add product details to each planned order.
    const orders = routePlan.orders.map((order) => ({
      ...order,
      products: productsByOrderId.get(order.orderId) ?? [],
    }))

    writeLog(
      'INFO',
      `getOrders: Retrieved ${orders.length} orders for ${date}.`,
    )

    res.json({
      ...routePlan,
      orders,
    })
  } catch (error) {
    writeLog(
      'ERROR',
      `getOrders: Failed to retrieve orders for ${date}: ${error instanceof Error ? error.message : String(error)}`,
    )

    res.status(500).json({
      message: 'Failed to retrieve orders.',
    })
  }
}

// Return the estimated times within the order
export function getOrderTimes(req: Request, res: Response) {
  const orderId = Number(req.params.orderId)

  if (!Number.isInteger(orderId) || orderId <= 0) {
    return res.status(400).json({
      success: false,
      message: 'Invalid order ID.',
    })
  }

  try {
    const route = planOrderRoute(orderId)
    return res.json({
      success: true,
      message: 'Order times estimated successfully.',
      data: {
        orderId,
        driveTimeS: route.pickTime.driveS,
        pickingTimeS: route.pickTime.levelS + route.pickTime.handlingS,
        returnTimeS: route.pickTime.dockS,
        totalTimeS: route.pickTime.totalS,
      },
    })
  } catch (error) {
    console.error('Order time estimation error:', error)
    writeLog(
      'ERROR',
      `getOrderTimes: Failed to retrieve orders for ${orderId}: ${error instanceof Error ? error.message : String(error)}`,
    )
    return res.status(500).json({
      success: false,
      message:
        error instanceof Error
          ? error.message
          : 'Failed to estimate order times.',
    })
  }
}

export async function uploadOrders(req: Request, res: Response) {
  const fileLabel = uploadedFileName(req) ?? 'the uploaded Picks file'

  // The body is only a Buffer when the file was sent as raw bytes.
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
    writeLog(
      'WARN',
      `uploadOrders: Import of ${fileLabel} failed: empty or invalid request body.`,
    )
    return res.status(400).json({
      message: `Import of ${fileLabel} failed: send the Excel file as the request body.`,
      issues: [],
    })
  }

  if (!fileLabel.toLowerCase().endsWith('.xlsx')) {
    writeLog(
      'WARN',
      `uploadOrders: Import of ${fileLabel} failed: invalid file extension.`,
    )

    return res.status(400).json({
      message: `Import of ${fileLabel} failed: the file must be an .xlsx file.`,
      issues: [],
    })
  }

  try {
    const result = await importOrdersFile(req.body)

    if (!result.ok) {
      writeLog(
        'WARN',
        `uploadOrders: Import of ${fileLabel} failed validation. ${result.issues.length} issue(s) found.`,
      )
      sendImportFailure(
        res,
        fileLabel,
        result.issues,
        'The orders are unchanged.',
      )
      return null
    }
    writeLog(
      'INFO',
      `uploadOrders: Successfully imported ${result.orderCount} orders and ${result.rowsImported} rows from ${fileLabel}.`,
    )
    return res.status(201).json({
      orderCount: result.orderCount,
      rowsImported: result.rowsImported,
    })
  } catch (error: unknown) {
    console.error('Orders import error:', error)
    writeLog(
      'WARN',
      `uploadOrders: Import of ${fileLabel} failed: ${error instanceof Error ? error.message : String(error)}`,
    )

    return res.status(500).json({
      message:
        error instanceof Error ? error.message : 'Failed to import orders.',
      issues: [],
    })
  }
}
