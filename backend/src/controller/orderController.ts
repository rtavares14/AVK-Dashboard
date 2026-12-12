import type { Request, Response } from 'express'
import { findOrderProductsOnDate } from '../datalayer/orderStore.ts'
import { planDayRoutes } from '../service/pickRouteService.ts'
import { importOrdersFile } from '../service/orderService.ts'
import { sendImportFailure, uploadedFileName } from './importResponse.ts'
import { planOrderRoute } from '../service/pickRouteService.ts'

export function getOrders(req: Request, res: Response) {
  const date = req.query.date

  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    res.status(400).json({
      message: 'Give the day as ?date=YYYY-MM-DD.',
    })
    return
  }

  const routePlan = planDayRoutes(date)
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
