import express, { Router } from 'express'
import { getOrders, uploadOrders } from '../controller/orderController.ts'

export const orderRoutes = Router()

orderRoutes.get('/', getOrders)

// The Excel file is received as raw bytes.
orderRoutes.post(
  '/',
  express.raw({ type: () => true, limit: '20mb' }),
  uploadOrders,
)
