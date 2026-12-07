import { eq } from 'drizzle-orm'
import { getDatabase } from './database.ts'
import { settings } from './schema.ts'

export type Settings = typeof settings.$inferSelect

// Row 1 is created by a migration, so it is always there.
export function findSettings(): Settings {
  return getDatabase().select().from(settings).where(eq(settings.id, 1)).get()!
}
