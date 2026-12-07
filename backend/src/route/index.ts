import { Router } from 'express'
import { rackRoutes } from './rackRoutes.ts'
import { forkLiftRoutes } from './forkLiftRoutes.ts'
import { heatmapRoutes } from './heatmapRoute.ts'
import { layoutRoutes } from './layoutRoutes.ts'
import { itemRoutes } from './itemRoutes.ts'
import { binRoutes } from './binRoutes.ts'
import { importRoutes } from './importRoutes.ts'
import { settingsRoutes } from './settingsRoutes.ts'
import { orderRoutes } from './orderRoutes.ts'
import { scenarioRoutes } from './scenarioRoutes.ts'

export const apiRoutes = Router()

apiRoutes.use('/racks', rackRoutes)
apiRoutes.use('/forklifts', forkLiftRoutes)
apiRoutes.use('/heatmap', heatmapRoutes)
apiRoutes.use('/layouts', layoutRoutes)
apiRoutes.use('/items', itemRoutes)
apiRoutes.use('/bins', binRoutes)
apiRoutes.use('/import', importRoutes)
apiRoutes.use('/settings', settingsRoutes)
apiRoutes.use('/orders', orderRoutes)
apiRoutes.use('/scenarios', scenarioRoutes)
