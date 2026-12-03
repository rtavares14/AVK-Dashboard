import { Router } from 'express'
import { warehouseRoutes } from './warehouseRoutes.ts'
import { rackRoutes } from './rackRoutes.ts'
import { forkLiftRoutes } from './forkLiftRoutes.ts'
import { heatmapRoutes } from './heatmapRoute.ts'
import { layoutRoutes } from './layoutRoutes.ts'
import { itemRoutes } from './itemRoutes.ts'
import { binRoutes } from './binRoutes.ts'

export const apiRoutes = Router()

apiRoutes.use('/warehouse', warehouseRoutes)
apiRoutes.use('/racks', rackRoutes)
apiRoutes.use('/forklifts', forkLiftRoutes)
apiRoutes.use('/heatmap', heatmapRoutes)
apiRoutes.use('/layouts', layoutRoutes)
apiRoutes.use('/items', itemRoutes)
apiRoutes.use('/bins', binRoutes)
