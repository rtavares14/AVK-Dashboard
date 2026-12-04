import express, { Router } from 'express'
import { importItems } from '../controller/itemController.ts'

export const itemRoutes = Router()

// The Excel file is received as raw bytes
itemRoutes.post(
  '/',
  express.raw({ type: () => true, limit: '20mb' }),
  importItems,
)
