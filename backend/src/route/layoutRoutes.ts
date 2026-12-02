import express, { Router } from 'express'
import { getLayout, importLayout } from '../controller/layoutController.ts'

export const layoutRoutes = Router()

layoutRoutes.get('/', getLayout)
// The file is received as text so that JSON mistakes can be reported by line.
layoutRoutes.post(
  '/',
  express.text({ type: () => true, limit: '5mb' }),
  importLayout,
)
