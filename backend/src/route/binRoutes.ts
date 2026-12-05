import express, { Router } from 'express'
import { getBinStock, importBins } from '../controller/binController.ts'

export const binRoutes = Router()

// The Excel file is received as raw bytes
binRoutes.post(
  '/',
  express.raw({ type: () => true, limit: '20mb' }),
  importBins,
)

binRoutes.get('/stock', getBinStock)
