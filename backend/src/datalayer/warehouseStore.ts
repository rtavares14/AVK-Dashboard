import { sql } from 'drizzle-orm'
import { getDatabase } from './database.ts'
import { warehouse } from './schema.ts'

export interface WarehouseOverview {
  warehouseName: string
  racks: number
  bins: number
  items: number
}

// Method to return the warehouse overview.
export function findWarehouseOverview(): WarehouseOverview {
  const db = getDatabase()

  const [counts] = db // Return all racks, bins and items from the warehouse.
    .select({
      warehouseName: warehouse.locationCode,
      racks: sql<number>`(SELECT COUNT(*) FROM Rack)`,
      bins: sql<number>`(SELECT COUNT(*) FROM Bin)`,
      items: sql<number>`(SELECT COUNT(*) FROM Item)`,
    })
    .from(warehouse)
    .all()

  return {
    warehouseName: counts?.warehouseName ?? 'Warehouse',
    racks: counts?.racks ?? 0,
    bins: counts?.bins ?? 0,
    items: counts?.items ?? 0,
  }
}
