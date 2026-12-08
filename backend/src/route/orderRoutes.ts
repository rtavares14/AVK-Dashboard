import { Router } from 'express'
import { getOrders } from '../controller/orderController.ts'

export const orderRoutes = Router()

orderRoutes.get('/', getOrders)
