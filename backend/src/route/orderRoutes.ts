import express, { Router } from 'express'
import {
  getOrderDays,
  getOrders,
  getOrderTimes,
  uploadOrders,
} from '../controller/orderController.ts'

export const orderRoutes = Router()

orderRoutes.get('/', getOrders)
orderRoutes.get('/days', getOrderDays)
orderRoutes.get('/:orderId/times', getOrderTimes)
// The Excel file is received as raw bytes.
orderRoutes.post(
  '/',
  express.raw({ type: () => true, limit: '20mb' }),
  uploadOrders,
)
