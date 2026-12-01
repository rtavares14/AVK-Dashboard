import cors from 'cors'
import express from 'express'
import { config } from './config/config.ts'
import { openDatabase } from './datalayer/database.ts'
import { migrate } from './datalayer/migrate.ts'
import { requestLogger } from './middleware/requestLogger.ts'
import { apiRoutes } from './route/index.ts'

const db = await openDatabase(config.databasePath)
await migrate(db)

const app = express()

app.use(cors())
app.use(express.json())
app.use(requestLogger)
app.use('/api', apiRoutes)

app.listen(config.port, () => {
  console.log(`Backend listening on http://localhost:${config.port}`)
})
