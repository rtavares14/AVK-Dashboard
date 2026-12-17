import type { Request, Response } from 'express'
import {
  findOrderDays,
  findOrderProductsOnDate,
} from '../datalayer/orderStore.ts'
import { planDayRoutes } from '../service/pickRouteService.ts'
import { importOrdersFile } from '../service/orderService.ts'
import { sendImportFailure, uploadedFileName } from './importResponse.ts'
import { relocationsFor, ScenarioError } from '../service/scenarioService.ts'
import { writeLog } from '../middleware/requestLogger.ts'

function planRoutes(date: string, scenario: unknown) {
  if (scenario === undefined) {
    writeLog('WARN', 'getOrders: Invalid or missing scenario parameter.')
    return planDayRoutes(date)
  }

  if (typeof scenario !== 'string' || !/^\d+$/.test(scenario)) {
    throw new ScenarioError(404, 'There is no such scenario.')
  }

  return planDayRoutes(date, relocationsFor(Number(scenario)))
}

export function getOrders(req: Request, res: Response) {
  const { date, scenario } = req.query

  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    res.status(400).json({
      message: 'Give the day as ?date=YYYY-MM-DD.',
    })
    return
  }

  let routePlan

  try {
    routePlan = planRoutes(date, scenario)
  } catch (error) {
    if (!(error instanceof ScenarioError)) throw error

    res.status(error.status).json({
      message: error.message,
    })
    return
  }

  const productLines = findOrderProductsOnDate(date)

  // Group product lines by their parent order.
  const productsByOrderId = new Map<number, typeof productLines>()

  for (const line of productLines) {
    const existing = productsByOrderId.get(line.orderId) ?? []
    existing.push(line)
    productsByOrderId.set(line.orderId, existing)
  }

  // Add product details to each planned order, following its route sequence.
  res.json({
    ...routePlan,
    orders: routePlan.orders.map((order) => {
      const products = productsByOrderId.get(order.orderId) ?? []

      writeLog('INFO', `getOrders: Retrieved ${products.length} orders.`)

      // Assign each bin its position in the planned route.
      const stopOrder = new Map(
        order.stops.map((stop, index) => [stop.binCode.trim(), index]),
      )

      // Sort product lines so that products from the same bin stay together.
      const sortedProducts = products
        .map((product, originalIndex) => ({
          product,
          originalIndex,
        }))
        .sort((a, b) => {
          const aPosition =
            stopOrder.get(a.product.binCode?.trim() ?? '') ?? Infinity

          const bPosition =
            stopOrder.get(b.product.binCode?.trim() ?? '') ?? Infinity

          return aPosition - bPosition || a.originalIndex - b.originalIndex
        })
        .map(({ product }) => product)

      return {
        ...order,
        products: sortedProducts,
      }
    }),
  })
}

export function getOrderTimes(req: Request, res: Response) {
  const orderId = Number(req.params.orderId)
  const { date, scenario } = req.query

  if (!Number.isInteger(orderId) || orderId <= 0) {
    return res.status(400).json({
      success: false,
      message: 'Invalid order ID.',
    })
  }

  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return res.status(400).json({
      success: false,
      message: 'Give the day as ?date=YYYY-MM-DD.',
    })
  }

  try {
    const routePlan = planDayRoutes(
      date,
      scenario === undefined ? undefined : relocationsFor(Number(scenario)),
    )

    const order = routePlan.orders.find((item) => item.orderId === orderId)

    if (!order) {
      return res.status(404).json({
        success: false,
        message: `Order ${orderId} was not found for ${date}.`,
      })
    }

    const { pickTime } = order

    const times = {
      orderId,
      driveTimeS: pickTime.driveS - pickTime.returnDriveS,
      pickingTimeS: pickTime.levelS + pickTime.handlingS,
      returnTimeS: pickTime.returnDriveS + pickTime.dockS,
      totalTimeS: pickTime.totalS,
    }

    return res.json({
      success: true,
      message: 'Order times estimated successfully.',
      data: times,
    })
  } catch (error) {
    if (error instanceof ScenarioError) {
      writeLog(
        'ERROR',
        `getOrderTimes: Failed to retrieve orders for ${orderId}: ${error instanceof Error ? error.message : String(error)}`,
      )
      return res.status(error.status).json({
        success: false,
        message: error.message,
      })
    }

    console.error('Order time estimation error:', error)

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

  // No ?date= means each order keeps the Registering Date from its own row.
  // With ?date= every order is put on that one day.
  let date: string | undefined
  if (req.query.date !== undefined) {
    const given = req.query.date
    if (typeof given !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(given)) {
      return res.status(400).json({
        message: `Import of ${fileLabel} failed: give the day as ?date=YYYY-MM-DD.`,
        issues: [],
      })
    }
    date = given
  }

  try {
    const result = await importOrdersFile(req.body, date)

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
  } catch (error) {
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

export function getOrderDays(_req: Request, res: Response) {
  res.json({ days: findOrderDays() })
}
