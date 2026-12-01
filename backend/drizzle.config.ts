import { defineConfig } from 'drizzle-kit'
import { config } from './src/config/config.ts'

export default defineConfig({
  dialect: 'sqlite',
  schema: './src/datalayer/schema.ts',
  out: './migrations',
  dbCredentials: { url: config.databasePath },
})
