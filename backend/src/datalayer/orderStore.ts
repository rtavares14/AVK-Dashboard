import { eq } from 'drizzle-orm'
import { getDatabase } from './database.ts'
import { orderLines, orders } from './schema.ts'

// The orders picked on one day (YYYY-MM-DD)
export function findOrdersOnDate(date: string) {
  return getDatabase()
    .select({ id: orders.id, orderNo: orders.orderNo })
    .from(orders)
    .where(eq(orders.pickDate, date))
    .orderBy(orders.orderNo)
    .all()
}

// The bin of each line of one order; lines without a bin are left out
export function findOrderLineBinCodes(orderId: number) {
  return getDatabase()
    .select({ binCode: orderLines.binCode })
    .from(orderLines)
    .where(eq(orderLines.orderId, orderId))
    .all()
    .flatMap((line) => line.binCode ?? [])
}
