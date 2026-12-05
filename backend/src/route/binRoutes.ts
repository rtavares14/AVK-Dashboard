import express, { Router } from 'express'
import {
  getBinStock,
  getBinTypes,
  importBins,
} from '../controller/binController.ts'

export const binRoutes = Router()

binRoutes.get('/types', getBinTypes)
binRoutes.get('/stock', getBinStock)

// The Excel file is received as raw bytes
binRoutes.post(
  '/',
  express.raw({ type: () => true, limit: '20mb' }),
  importBins,
)
