import express, { Router } from 'express'
import { getBinTypes, importBins } from '../controller/binController.ts'

export const binRoutes = Router()

binRoutes.get('/types', getBinTypes)

// The Excel file is received as raw bytes
binRoutes.post(
  '/',
  express.raw({ type: () => true, limit: '20mb' }),
  importBins,
)
