import { desc, eq } from 'drizzle-orm'
import { getDatabase } from './database.ts'
import { items, stock } from './schema.ts'

// Keeps each insert well under SQLite's limit on query parameters
const BATCH_SIZE = 1000

export function knownItemNos() {
  return new Set(
    getDatabase()
      .select({ itemNo: items.itemNo })
      .from(items)
      .all()
      .map((item) => item.itemNo),
  )
}

// Importing again on the same day replaces that day's snapshot
export function saveStockSnapshot(
  snapshotDate: string,
  records: { binCode: string; itemNo: string; quantity: number }[],
) {
  getDatabase().transaction((transaction) => {
    transaction.delete(stock).where(eq(stock.snapshotDate, snapshotDate)).run()
    for (let start = 0; start < records.length; start += BATCH_SIZE) {
      transaction
        .insert(stock)
        .values(
          records
            .slice(start, start + BATCH_SIZE)
            .map((record) => ({ ...record, snapshotDate })),
        )
        .run()
    }
  })
}

// The latest snapshot, with each item's value class; empty when none is imported
export function latestStock() {
  const database = getDatabase()
  const latest = database
    .select({ snapshotDate: stock.snapshotDate })
    .from(stock)
    .orderBy(desc(stock.snapshotDate))
    .limit(1)
    .get()
  if (!latest) return { snapshotDate: null, stock: [] }

  return {
    snapshotDate: latest.snapshotDate,
    stock: database
      .select({
        binCode: stock.binCode,
        itemNo: stock.itemNo,
        quantity: stock.quantity,
        valueClass: items.valueClass,
      })
      .from(stock)
      .innerJoin(items, eq(items.itemNo, stock.itemNo))
      .where(eq(stock.snapshotDate, latest.snapshotDate))
      .orderBy(stock.binCode, stock.itemNo)
      .all(),
  }
}
