import { sql } from 'drizzle-orm'
import { getDatabase } from './database.ts'
import { items } from './schema.ts'

// Keeps each insert well under SQLite's limit on query parameters
const BATCH_SIZE = 1000

// Items already stored keep their description; items missing from the file
// are kept, since orders and stock point at them.
export function saveItemClasses(
  records: { itemNo: string; valueClass: string | null }[],
) {
  getDatabase().transaction((transaction) => {
    for (let start = 0; start < records.length; start += BATCH_SIZE) {
      transaction
        .insert(items)
        .values(records.slice(start, start + BATCH_SIZE))
        .onConflictDoUpdate({
          target: items.itemNo,
          set: { valueClass: sql`excluded.value_class` },
        })
        .run()
    }
  })
}
