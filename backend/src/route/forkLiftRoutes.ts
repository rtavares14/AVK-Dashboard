import { Router } from 'express'
import { getForkLiftList } from '../controller/forkLiftController.ts'

export const forkLiftRoutes = Router()

forkLiftRoutes.get('/', getForkLiftList)
