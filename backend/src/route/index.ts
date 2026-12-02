import { Router } from 'express'
import { rackRoutes } from './rackRoutes.ts'
import { forkLiftRoutes } from './forkLiftRoutes.ts'
import { heatmapRoutes } from './heatmapRoute.ts'
import { importRoutes } from './importRoutes.ts'
export const apiRoutes = Router()

apiRoutes.use('/racks', rackRoutes)
apiRoutes.use('/forklifts', forkLiftRoutes)
apiRoutes.use('/heatmap', heatmapRoutes)
apiRoutes.use('/import', importRoutes)
