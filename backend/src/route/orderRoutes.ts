import { Router } from 'express'
import { getOrderDays, getOrders } from '../controller/orderController.ts'

export const orderRoutes = Router()

orderRoutes.get('/', getOrders)
orderRoutes.get('/days', getOrderDays)
