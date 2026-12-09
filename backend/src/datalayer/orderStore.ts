import { desc, eq, isNotNull } from 'drizzle-orm'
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

// The bin and item of each line of one order; lines without a bin are left
// out
export function findOrderBinLines(orderId: number) {
  return getDatabase()
    .select({ binCode: orderLines.binCode, itemNo: orderLines.itemNo })
    .from(orderLines)
    .where(eq(orderLines.orderId, orderId))
    .all()
    .flatMap(({ binCode, itemNo }) => (binCode ? [{ binCode, itemNo }] : []))
}

export function findOrderDays() {
  return getDatabase()
    .selectDistinct({ pickDate: orders.pickDate })
    .from(orders)
    .where(isNotNull(orders.pickDate))
    .orderBy(desc(orders.pickDate))
    .all()
    .flatMap(({ pickDate }) => (pickDate ? [pickDate] : []))
}
