import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { drizzle, type NodeSQLiteDatabase } from 'drizzle-orm/node-sqlite'
import { migrate } from 'drizzle-orm/node-sqlite/migrator'

// node:sqlite is built into Node.js, so there is no native package to build.
export type AppDatabase = NodeSQLiteDatabase & { $client: DatabaseSync }

const MIGRATIONS_DIR = fileURLToPath(
  new URL('../../migrations', import.meta.url),
)

let database: AppDatabase | undefined

// Opens the SQLite file at `path`, and creates the file and its folder when
// they do not exist yet. SQLite only checks foreign keys on a connection that
// turns them on.
export function openDatabase(path: string): AppDatabase {
  if (path !== ':memory:') {
    mkdirSync(dirname(path), { recursive: true })
  }
  const client = new DatabaseSync(path, { enableForeignKeyConstraints: true })
  database = drizzle({ client })
  return database
}

// Runs the new migrations in one transaction (Drizzle tracks them in
// __drizzle_migrations).
export function runMigrations(db: AppDatabase): void {
  migrate(db, { migrationsFolder: MIGRATIONS_DIR })
}

// The connection opened at start-up, for the services that need the database.
export function getDatabase(): AppDatabase {
  if (!database) {
    throw new Error('The database is not open yet.')
  }
  return database
}
