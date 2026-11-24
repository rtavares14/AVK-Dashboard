import { Router } from 'express'
import { getWarehouse } from '../controller/warehouseController.ts'

export const warehouseRoutes = Router()

warehouseRoutes.get('/', getWarehouse)
