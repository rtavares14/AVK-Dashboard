import { Router } from 'express'
import { getRackList } from '../controller/rackController.ts'

export const rackRoutes = Router()

rackRoutes.get('/', getRackList)
