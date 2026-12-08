import { eq } from 'drizzle-orm'
import type { SettingsInput } from '../model/settings.ts'
import { getDatabase } from './database.ts'
import { settings } from './schema.ts'

export type Settings = typeof settings.$inferSelect

// Row 1 is created by a migration, so it is always there.
export function findSettings(): Settings {
  return getDatabase().select().from(settings).where(eq(settings.id, 1)).get()!
}

export function saveSettings(values: SettingsInput): Settings {
  return getDatabase()
    .update(settings)
    .set(values)
    .where(eq(settings.id, 1))
    .returning()
    .get()!
}

// A new row 1 gets every value from the column defaults in schema.ts.
export function resetSettings(): Settings {
  return getDatabase().transaction((tx) => {
    tx.delete(settings).where(eq(settings.id, 1)).run()
    return tx.insert(settings).values({ id: 1 }).returning().get()
  })
}
