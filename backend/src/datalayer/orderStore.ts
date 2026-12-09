import { desc, eq, isNotNull, max } from 'drizzle-orm'
import { getDatabase } from './database.ts'
import { orderLines, orders, items } from './schema.ts'

// The orders picked on one day (YYYY-MM-DD)
export function findOrdersOnDate(date: string) {
  return getDatabase()
    .select({ id: orders.id, orderNo: orders.orderNo })
    .from(orders)
    .where(eq(orders.pickDate, date))
    .orderBy(orders.orderNo)
    .all()
}

export function findOrderProductsOnDate(date: string) {
  return getDatabase()
    .select({
      orderId: orders.id,
      itemNo: orderLines.itemNo,
      description: items.description,
      quantity: orderLines.quantity,
      binCode: orderLines.binCode,
      valueClass: items.valueClass,
    })
    .from(orders)
    .innerJoin(orderLines, eq(orderLines.orderId, orders.id))
    .innerJoin(items, eq(items.itemNo, orderLines.itemNo))
    .where(eq(orders.pickDate, date))
    .orderBy(orders.orderNo, orderLines.itemNo)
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

// The last day with orders, or null when none have been imported
export function findLatestPickDate() {
  const row = getDatabase()
    .select({ pickDate: max(orders.pickDate) })
    .from(orders)
    .get()
  return row?.pickDate ?? null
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
