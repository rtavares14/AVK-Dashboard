import { eq, ne, sql } from 'drizzle-orm'
import { getDatabase } from './database.ts'
import { aisles, bins, layouts, racks, rows, warehouse } from './schema.ts'

type LayoutPart<Table extends { $inferInsert: object }> = Omit<
  Table['$inferInsert'],
  'layoutId'
>

export interface LayoutRecords {
  warehouseCode: string
  layout: Omit<typeof layouts.$inferInsert, 'id' | 'warehouseId' | 'isCurrent'>
  aisles: LayoutPart<typeof aisles>[]
  rows: LayoutPart<typeof rows>[]
  racks: LayoutPart<typeof racks>[]
  bins: LayoutPart<typeof bins>[]
}

export type StoredLayout = NonNullable<ReturnType<typeof findCurrentLayout>>

// Sorts rows in the order they were inserted, which is the order of the file
const insertionOrder = sql`rowid`

// A layout with the same name is replaced, but keeps its id
export function saveCurrentLayout(records: LayoutRecords) {
  getDatabase().transaction((transaction) => {
    transaction
      .insert(warehouse)
      .values({ id: 1, locationCode: records.warehouseCode })
      .onConflictDoUpdate({
        target: warehouse.id,
        set: { locationCode: records.warehouseCode },
      })
      .run()

    const layoutRow = { ...records.layout, warehouseId: 1, isCurrent: true }
    const existingLayout = transaction
      .select({ id: layouts.id })
      .from(layouts)
      .where(eq(layouts.name, layoutRow.name))
      .get()

    let layoutId: number
    if (existingLayout) {
      layoutId = existingLayout.id
      transaction.delete(bins).where(eq(bins.layoutId, layoutId)).run()
      transaction.delete(racks).where(eq(racks.layoutId, layoutId)).run()
      transaction.delete(rows).where(eq(rows.layoutId, layoutId)).run()
      transaction.delete(aisles).where(eq(aisles.layoutId, layoutId)).run()
      transaction
        .update(layouts)
        .set(layoutRow)
        .where(eq(layouts.id, layoutId))
        .run()
    } else {
      layoutId = transaction
        .insert(layouts)
        .values(layoutRow)
        .returning({ id: layouts.id })
        .get().id
    }

    transaction
      .update(layouts)
      .set({ isCurrent: false })
      .where(ne(layouts.id, layoutId))
      .run()

    transaction
      .insert(aisles)
      .values(records.aisles.map((aisle) => ({ ...aisle, layoutId })))
      .run()
    transaction
      .insert(rows)
      .values(records.rows.map((row) => ({ ...row, layoutId })))
      .run()
    transaction
      .insert(racks)
      .values(records.racks.map((rack) => ({ ...rack, layoutId })))
      .run()
    transaction
      .insert(bins)
      .values(records.bins.map((bin) => ({ ...bin, layoutId })))
      .run()
  })
}

export function findCurrentLayout() {
  const database = getDatabase()
  const layout = database
    .select()
    .from(layouts)
    .where(eq(layouts.isCurrent, true))
    .get()
  if (!layout) return null

  return {
    layout,
    warehouse: database
      .select()
      .from(warehouse)
      .where(eq(warehouse.id, layout.warehouseId))
      .get(),
    aisles: database
      .select()
      .from(aisles)
      .where(eq(aisles.layoutId, layout.id))
      .orderBy(insertionOrder)
      .all(),
    rows: database
      .select()
      .from(rows)
      .where(eq(rows.layoutId, layout.id))
      .orderBy(insertionOrder)
      .all(),
    racks: database
      .select()
      .from(racks)
      .where(eq(racks.layoutId, layout.id))
      .orderBy(insertionOrder)
      .all(),
    bins: database
      .select()
      .from(bins)
      .where(eq(bins.layoutId, layout.id))
      .all(),
  }
}
