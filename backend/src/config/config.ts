export const config = {
  port: Number(process.env.PORT ?? 3000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  // docker-compose.yml sets this to a file on the sqlite_data volume.
  databasePath: process.env.DATABASE_PATH ?? 'data/avk_warehouse.db',
}
