import { Router } from 'express'
import multer from 'multer'
import {
  getWarehouseDataController,
  uploadWarehouseFilesController,
  getOrdersController,
} from '../controller/importController.ts'

export const importRoutes = Router()

const upload = multer({
  storage: multer.memoryStorage(), // Define how files are temporarily stored in memory.
  limits: {
    files: 3, // Only allow three files to be uploaded at once
    fileSize: 25 * 1024 * 1024,
  },
})

importRoutes.get('/', getWarehouseDataController) // API call to get warehouse data
importRoutes.get('/orders', getOrdersController) // API call to return orders from the DB
importRoutes.post(
  '/upload',
  upload.array('files', 3),
  uploadWarehouseFilesController,
) // API call to handle the reading of the XSLX-files
