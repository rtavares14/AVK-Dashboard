import express, { Router } from 'express'
import { getBinTypeCounts, importBins } from '../controller/binController.ts'

export const binRoutes = Router()

binRoutes.get('/types', getBinTypeCounts)

// The Excel file is received as raw bytes
binRoutes.post(
  '/',
  express.raw({ type: () => true, limit: '20mb' }),
  importBins,
)
