import cors from 'cors'
import express from 'express'
import { config } from './config/config.ts'
import { requestLogger } from './middleware/requestLogger.ts'
import { apiRoutes } from './route/index.ts'
import { loadWarehouseData } from "./service/OrderService.ts";

const app = express()

app.use(cors())
app.use(express.json())
app.use(requestLogger)
app.use('/api', apiRoutes)
loadWarehouseData();
app.listen(config.port, () => {
  console.log(`Backend listening on http://localhost:${config.port}`)
})
