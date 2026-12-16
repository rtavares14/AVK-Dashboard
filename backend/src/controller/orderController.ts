import type { Request, Response } from 'express'
import {
  findOrderDays,
  findOrderProductsOnDate,
} from '../datalayer/orderStore.ts'
import { byBinCode, planDayRoutes } from '../service/pickRouteService.ts'
import { importOrdersFile } from '../service/orderService.ts'
import { sendImportFailure, uploadedFileName } from './importResponse.ts'
import { planOrderRoute } from '../service/pickRouteService.ts'
import { relocationsFor, ScenarioError } from '../service/scenarioService.ts'
import { loadPlanContext } from '../service/pickRouteService.ts'
import { sendError } from './scenarioController.ts'

function planRoutes(date: string, scenario: unknown) {
  return scenario === undefined
    ? planDayRoutes(date)
    : planDayRoutes(date, relocationsFor(Number(scenario)))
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
    res.status(error.status).json({ message: error.message })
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

  // Add product details to each planned order.
  const orders = routePlan.orders.map((order) => ({
    ...order,
    products: productsByOrderId.get(order.orderId) ?? [],
  }))

  res.json({
    ...routePlan,
    orders,
  })
}

// Return the estimated times within the order
export function getOrderTimes(req: Request, res: Response) {
  try {
    const orderId = Number(req.params.orderId)

    if (!Number.isInteger(orderId) || orderId <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid order ID.',
      })
    }

    const scenario = req.query.scenario

    let route

    if (scenario === undefined) {
      route = planOrderRoute(orderId)
    } else {
      if (typeof scenario !== 'string' || !/^\d+$/.test(scenario)) {
        return res.status(404).json({
          success: false,
          message: 'There is no such scenario.',
        })
      }

      const context = loadPlanContext(relocationsFor(Number(scenario)))

      route = planOrderRoute(orderId, byBinCode, context)
    }

    const { pickTime } = route

    const data = {
      orderId,
      driveTimeS: pickTime.driveS,
      pickingTimeS:
        pickTime.levelS + pickTime.handlingS + pickTime.unknownLocationPickS,
      returnTimeS: pickTime.dockS,
      totalTimeS: pickTime.totalS,
    }

    return res.json({
      success: true,
      message: 'Order times calculated successfully.',
      data,
    })
  } catch (error) {
    return sendError(res, error)
  }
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
      return null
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

export function getOrderDays(_req: Request, res: Response) {
  res.json({ days: findOrderDays() })
}
